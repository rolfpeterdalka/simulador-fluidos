//! Cilindro hidráulico configurável (15.13): equações de 14.10 com vazões
//! volumétricas e atrito de Stribeck do êmbolo
//! `F_F(v) = sinal(v)·[F_M + (F_B − F_M)·exp(−|v|/v_M)] + F_V·v`.
//!
//! Câmaras: sem amortecimento, a câmara é o nó do conector, e o fluxo do
//! conector inclui `A·v` e a compressibilidade do volume `A·x` com o módulo
//! efetivo (15.3). Com amortecimento, a câmara tem pressão própria, ligada ao
//! conector por um orifício que, na zona de amortecimento, só deixa sair óleo
//! com a condutância reduzida (Modelo proposto).

use super::restriction::BAR_MIN2_L2;
use super::{bulk_factor, k_of, orifice};
use crate::constants::{G, V_NODE_HYDRAULIC};
use crate::fault::{self, ERROR_MODE};
use crate::piston::{self, FREE, Motion, Slots};
use sf_system::{Domain, Eval, EventCtx, InitCtx, Model, Phase, Scalar, Spec, VarKind, View};
use std::f64::consts::PI;

/// Estrutura escolhida no editor do cilindro (5.7) e nos parâmetros booleanos.
#[derive(Clone, Debug, PartialEq)]
pub struct HydCylinderConfig {
    pub port_a: bool,
    pub port_b: bool,
    pub rod_left: bool,
    pub rod_right: bool,
    pub spring_left: bool,
    pub spring_right: bool,
    pub damp_left: bool,
    pub damp_right: bool,
    pub auto_friction: bool,
    pub auto_mass: bool,
}

impl Default for HydCylinderConfig {
    fn default() -> Self {
        Self {
            port_a: true,
            port_b: true,
            rod_left: false,
            rod_right: true,
            spring_left: false,
            spring_right: false,
            damp_left: false,
            damp_right: false,
            auto_friction: true,
            auto_mass: true,
        }
    }
}

/// Índices dos parâmetros, na ordem do Anexo A.
pub mod p {
    pub const D_PISTON: usize = 0;
    pub const D_ROD: usize = 1;
    pub const X_MAX: usize = 4;
    pub const X_START: usize = 5;
    pub const F_EXTERN: usize = 6;
    pub const ALPHA: usize = 7;
    pub const USE_F_CONST: usize = 11;
    pub const G_LEAK: usize = 16;
    pub const M_CYL: usize = 17;
    pub const M_EXT: usize = 18;
    pub const MU_B: usize = 19;
    pub const F_B: usize = 20;
    pub const F_M: usize = 21;
    pub const V_M: usize = 24;
    pub const F_V: usize = 25;
    pub const MU_M: usize = 26;
    pub const PS_MIN: usize = 29;
    pub const PS_MAX: usize = 30;
    pub const LEN_DAMP: usize = 33;
    /// Falhas (11.1): 1 vazamento interno (`GLeak_err` somado), 2 atrito viscoso `Fv_err` somado.
    pub const ERR: usize = 34;
    pub const G_LEAK_ERR: usize = 35;
    pub const FV_ERR: usize = 36;
}

mod md {
    pub const MOTION: usize = 0;
    pub const DIR: usize = 1;
    pub const ZONE_L: usize = 2;
    pub const ZONE_R: usize = 3;
}

/// Diâmetro de referência do ajuste automático de massa e atrito.
const D_REF: f64 = 0.016;
/// Orifício entre conector e câmara amortecida, aberto (Modelo proposto).
const R_DAMP_OPEN: f64 = 0.01 * BAR_MIN2_L2;
/// Fração da condutância na saída dentro da zona de amortecimento.
pub const KAPPA_DAMP: f64 = 0.02;

const X: usize = 0;
const V: usize = 1;
const SLOTS: Slots = Slots { mode: md::MOTION, dir: md::DIR, x: X, v: V };

pub struct HydCylinder {
    p_atm: f64,
    bulk: f64,
    cfg: HydCylinderConfig,
    a: Option<usize>,
    b: Option<usize>,
    m: usize,
    pc1: Option<usize>,
    pc2: Option<usize>,
    lam: usize,
}

struct Geo {
    a1: f64,
    a2: f64,
    x_max: f64,
    mass: f64,
    kf: f64,
}

struct Forces<S> {
    drive: S,
    stat: S,
    pressure: S,
    spring: S,
}

impl HydCylinder {
    pub fn new(p_atm: f64, bulk: f64, cfg: HydCylinderConfig) -> Self {
        let mut np = 0;
        let mut next = |on: bool| {
            on.then(|| {
                np += 1;
                np - 1
            })
        };
        let a = next(cfg.port_a);
        let b = next(cfg.port_b);
        let m = np;
        let mut nv = 2;
        let mut var = |on: bool| {
            on.then(|| {
                nv += 1;
                nv - 1
            })
        };
        let pc1 = var(cfg.port_a && cfg.damp_left);
        let pc2 = var(cfg.port_b && cfg.damp_right);
        let lam = nv;
        Self { p_atm, bulk: bulk.max(1.0), cfg, a, b, m, pc1, pc2, lam }
    }

    fn geo(&self, p: impl Fn(usize) -> f64) -> Geo {
        let d = p(p::D_PISTON).max(1e-4);
        let dr = p(p::D_ROD).clamp(0.0, 0.99 * d);
        let a_full = PI * d * d / 4.0;
        let a_ring = PI * (d * d - dr * dr) / 4.0;
        let x_max = p(p::X_MAX).max(1e-4);
        let scale = d / D_REF;
        let m_cyl = if self.cfg.auto_mass { p(p::M_CYL) * scale * scale * (x_max + 0.05) / 0.25 } else { p(p::M_CYL) };
        Geo {
            a1: if self.cfg.rod_left { a_ring } else { a_full },
            a2: if self.cfg.rod_right { a_ring } else { a_full },
            x_max,
            mass: (m_cyl + p(p::M_EXT)).max(1e-6),
            kf: if self.cfg.auto_friction { scale } else { 1.0 },
        }
    }

    fn chamber_pressures<S: Scalar>(&self, port: impl Fn(usize) -> S, var: impl Fn(usize) -> S) -> (S, S) {
        let atm = S::cst(self.p_atm);
        let p1 = match (self.pc1, self.a) {
            (Some(v), _) => var(v),
            (None, Some(i)) => port(i),
            _ => atm,
        };
        let p2 = match (self.pc2, self.b) {
            (Some(v), _) => var(v),
            (None, Some(i)) => port(i),
            _ => atm,
        };
        (p1, p2)
    }

    fn forces<S: Scalar>(&self, g: &Geo, p: impl Fn(usize) -> f64, x: S, p1: S, p2: S) -> Forces<S> {
        let pressure = (p1 - self.p_atm) * g.a1 - (p2 - self.p_atm) * g.a2;
        let alpha = p(p::ALPHA);
        let weight = g.mass * G * alpha.sin();
        let cos_a = alpha.cos().abs();
        let external = if p(p::USE_F_CONST) != 0.0 { p(p::F_EXTERN) } else { 0.0 };
        let (ps_min, ps_max) = (p(p::PS_MIN), p(p::PS_MAX));
        let ps = |u: S| u * ((ps_max - ps_min) / g.x_max) + ps_min;
        let mut spring = S::cst(0.0);
        if self.cfg.spring_right {
            spring += ps(x) * g.a1;
        }
        if self.cfg.spring_left {
            spring -= ps(-x + g.x_max) * g.a2;
        }
        let stat = g.kf * p(p::F_B) + p(p::MU_B) * p(p::M_EXT) * G * cos_a;
        let drive = pressure - weight - external - spring;
        Forces { drive, stat: S::cst(stat), pressure, spring }
    }

    /// Atrito de deslizamento no sentido `dir` com a velocidade v (15.13).
    fn sliding<S: Scalar>(&self, g: &Geo, p: impl Fn(usize) -> f64, v: S, dir: f64) -> S {
        let (f_b, f_m, v_m) = (p(p::F_B), p(p::F_M), p(p::V_M).max(1e-9));
        let stribeck = (-(v * dir) / v_m).exp() * (f_b - f_m) + f_m;
        let load = p(p::MU_M) * p(p::M_EXT) * G * p(p::ALPHA).cos().abs();
        let extra = if fault::case(p(p::ERR)) == 2 { p(p::FV_ERR).max(0.0) } else { 0.0 };
        (stribeck * g.kf + load) * dir + v * (p(p::F_V) * g.kf + extra)
    }

    /// Fluxo do conector para a câmara amortecida.
    fn damped_inflow<S: Scalar>(port: S, chamber: S, in_zone: bool) -> S {
        let k = k_of(R_DAMP_OPEN) * if in_zone && port.value() < chamber.value() { KAPPA_DAMP } else { 1.0 };
        orifice(k, port - chamber)
    }
}

impl Model for HydCylinder {
    fn spec(&self) -> Spec {
        let mut s = Spec::new();
        if self.a.is_some() {
            s = s.port("A", Domain::Hydraulic);
        }
        if self.b.is_some() {
            s = s.port("B", Domain::Hydraulic);
        }
        s = s.port("M", Domain::Position).state("x", VarKind::Position).state("v", VarKind::Velocity);
        if self.pc1.is_some() {
            s = s.state("p1", VarKind::Pressure);
        }
        if self.pc2.is_some() {
            s = s.state("p2", VarKind::Pressure);
        }
        // Canal oculto M#1: o curso, para os codificadores de deslocamento (D126).
        s.algebraic("F_M", VarKind::Force)
            .algebraic("F_M1", VarKind::Force)
            .port("M#1", Domain::Position)
            .param("d_piston", 0.016)
            .param("d_rod", 0.01)
            .param("A_piston", 2.0106e-4)
            .param("A_ring", 1.2252e-4)
            .param("xMax", 0.2)
            .param("xStart", 0.0)
            .param("F_extern_const", 0.0)
            .param("alpha", 0.0)
            .param("connector_left", 1.0)
            .param("connector_right", 1.0)
            .param("cylNumber", 1.0)
            .param("use_F_const", 1.0)
            .param("auto_friction", 1.0)
            .param("auto_mass", 1.0)
            .param("rod_left", 0.0)
            .param("rod_right", 1.0)
            .param("GLeak", 0.0)
            .param("m_cyl", 0.3)
            .param("m_ext", 0.0)
            .param("mu_B_ext", 0.0)
            .param("F_B", 65.0)
            .param("F_M", 55.0)
            .param("tv", 0.1)
            .param("tf", 80.0)
            .param("v_M", 0.01)
            .param("F_V", 215.0)
            .param("mu_M_ext", 0.0)
            .param("spring_left", 0.0)
            .param("spring_right", 0.0)
            .param("p_spring_min", 4e5)
            .param("p_spring_max", 1e6)
            .param("damping_left", 0.0)
            .param("damping_right", 0.0)
            .param("len_damp", 0.01)
            .param(ERROR_MODE, 0.0)
            .param("GLeak_err", 0.035 * 1e-3 / 60.0 / 1e5)
            .param("Fv_err", 1e4)
            .mode("motion")
            .mode("dir")
            .mode("zoneL")
            .mode("zoneR")
            .roots(piston::ROOTS + 2)
            .phase(Phase::Mechanical)
            .output("x")
            .output("v")
            .output("a")
            .output("F")
            .output("F_spring")
            .output("PIC_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let g = self.geo(|i| e.param(i));
        let (x, v) = (e.var(X), e.var(V));
        let (p1, p2) = self.chamber_pressures(|i| e.port(i), |i| e.var(i));
        let dir = e.mode(md::DIR);
        let f = self.forces(&g, |i| e.param(i), x, p1, p2);
        e.set_res(X, e.var_dot(X) - v);
        let inertia = e.var_dot(V) * g.mass;
        if e.mode(md::MOTION) == FREE {
            // Força vinda do conector mecânico (junta rígida, D136): a reação λ do nó M.
            e.set_res(V, inertia - (f.drive + e.var(self.lam) - self.sliding(&g, |i| e.param(i), v, dir)));
        } else {
            e.set_res(V, inertia);
        }

        let g_err = if fault::case(e.param(p::ERR)) == 1 { e.param(p::G_LEAK_ERR).max(0.0) } else { 0.0 };
        let leak = (p1 - p2) * (e.param(p::G_LEAK) + g_err);
        // Câmara 1 (lado do êmbolo, x = 0 recuado): volume A1·x.
        if let Some(ia) = self.a {
            let vol = x * g.a1;
            match self.pc1 {
                Some(iv) => {
                    let pc = e.var(iv);
                    let q_in = Self::damped_inflow(e.port(ia), pc, e.mode(md::ZONE_L) != 0.0);
                    e.set_flow(ia, q_in);
                    let cap = (vol + V_NODE_HYDRAULIC) / (bulk_factor(pc - self.p_atm) * self.bulk);
                    e.set_res(iv, cap * e.var_dot(iv) + v * g.a1 + leak - q_in);
                }
                None => {
                    let cap = vol / (bulk_factor(p1 - self.p_atm) * self.bulk);
                    e.set_flow(ia, cap * e.port_dot(ia) + v * g.a1 + leak);
                }
            }
        }
        // Câmara 2 (lado da haste): volume A2·(x_max − x).
        if let Some(ib) = self.b {
            let vol = (-x + g.x_max) * g.a2;
            match self.pc2 {
                Some(iv) => {
                    let pc = e.var(iv);
                    let q_in = Self::damped_inflow(e.port(ib), pc, e.mode(md::ZONE_R) != 0.0);
                    e.set_flow(ib, q_in);
                    let cap = (vol + V_NODE_HYDRAULIC) / (bulk_factor(pc - self.p_atm) * self.bulk);
                    e.set_res(iv, cap * e.var_dot(iv) - v * g.a2 - leak - q_in);
                }
                None => {
                    let cap = vol / (bulk_factor(p2 - self.p_atm) * self.bulk);
                    e.set_flow(ib, cap * e.port_dot(ib) - v * g.a2 - leak);
                }
            }
        }
        // Régua: o nó M recebe a posição da haste.
        e.set_flow(self.m, e.var(self.lam));
        e.set_res(self.lam, e.port(self.m) - x);
        let stroke = S::cst(e.param(p::X_MAX).max(1e-4));
        e.set_flow(self.m + 1, e.var(self.lam + 1));
        e.set_res(self.lam + 1, e.port(self.m + 1) - stroke);
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        let x_max = c.param(p::X_MAX).max(1e-4);
        let x0 = c.param(p::X_START).clamp(0.0, x_max);
        let len = c.param(p::LEN_DAMP);
        c.set_mode(md::MOTION, piston::initial_mode(x0, x_max));
        c.set_mode(md::DIR, 1.0);
        c.set_mode(md::ZONE_L, if self.cfg.damp_left && x0 < len { 1.0 } else { 0.0 });
        c.set_mode(md::ZONE_R, if self.cfg.damp_right && x0 > x_max - len { 1.0 } else { 0.0 });
        c.set_var(X, x0);
        c.set_var(V, 0.0);
        for iv in [self.pc1, self.pc2].into_iter().flatten() {
            c.set_var(iv, self.p_atm);
        }
        c.set_var(self.lam, 0.0);
        c.set_var(self.lam + 1, 0.0);
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        let geo = self.geo(|i| v.param(i));
        let x = v.var(X);
        let (p1, p2) = self.chamber_pressures(|i| v.port(i), |i| v.var(i));
        let f = self.forces(&geo, |i| v.param(i), x, p1, p2);
        let m = Motion {
            mode: v.mode(md::MOTION),
            dir: v.mode(md::DIR),
            x,
            v: v.var(V),
            x_max: geo.x_max,
            drive: f.drive + v.var(self.lam),
            stat: f.stat,
        };
        piston::roots(&m, g);
        let len = v.param(p::LEN_DAMP);
        g[piston::ROOTS] = if self.cfg.damp_left { x - len } else { 1.0 };
        g[piston::ROOTS + 1] = if self.cfg.damp_right { x - (geo.x_max - len) } else { 1.0 };
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let geo = self.geo(|i| c.param(i));
        let x = c.var(X);
        let (p1, p2) = self.chamber_pressures(|i| c.port(i), |i| c.var(i));
        let f = self.forces(&geo, |i| c.param(i), x, p1, p2);
        let m = Motion {
            mode: c.mode(md::MOTION),
            dir: c.mode(md::DIR),
            x,
            v: c.var(V),
            x_max: geo.x_max,
            drive: f.drive + c.var(self.lam),
            stat: f.stat,
        };
        piston::event(c, SLOTS, &m);
        let len = c.param(p::LEN_DAMP);
        c.set_mode(md::ZONE_L, if self.cfg.damp_left && x < len { 1.0 } else { 0.0 });
        c.set_mode(md::ZONE_R, if self.cfg.damp_right && x > geo.x_max - len { 1.0 } else { 0.0 });
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let geo = self.geo(|i| v.param(i));
        let x = v.var(X);
        let (p1, p2) = self.chamber_pressures(|i| v.port(i), |i| v.var(i));
        let f = self.forces(&geo, |i| v.param(i), x, p1, p2);
        out[0] = x;
        out[1] = v.var(V);
        out[2] = v.var_dot(V);
        out[3] = f.pressure;
        out[4] = f.spring;
        out[5] = x / geo.x_max;
    }
}
