//! Cilindro pneumático configurável (14.10): equilíbrio de forças com
//! pressões relativas, atrito do êmbolo e da carga com aderência e
//! deslizamento por eventos, batentes inelásticos, mola, amortecimento de fim
//! de curso, vazamento interno e câmaras de volume variável.
//!
//! Câmaras: sem amortecimento, a câmara é o próprio nó do conector, e o fluxo
//! do conector inclui `A·(x·ṗ + p·v)/(R·T0)` (volume variável, 14.3). Com
//! amortecimento, a câmara tem pressão própria ligada ao conector por uma
//! restrição que, na zona de amortecimento, só deixa sair ar com C·κ.
//! O conector M (régua) recebe a posição da haste.

use super::iso6358::{B_DEFAULT, mass_flow};
use crate::constants::{G, R_AIR, T0, V_NODE_PNEUMATIC};
use crate::fault::{self, ERROR_MODE};
use crate::laws::piecewise;
use crate::piston::{self, FREE, Motion, Slots};
use sf_system::{Domain, Eval, EventCtx, InitCtx, Model, Phase, Scalar, Spec, VarKind, View};
use std::f64::consts::PI;

/// Estrutura escolhida no editor do cilindro (5.7) e nos parâmetros booleanos.
#[derive(Clone, Debug, PartialEq)]
pub struct CylinderConfig {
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
    /// Perfis de força externa (x em m, F em N) no avanço e no retorno.
    pub profile_ex: Vec<(f64, f64)>,
    pub profile_re: Vec<(f64, f64)>,
}

impl Default for CylinderConfig {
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
            profile_ex: Vec::new(),
            profile_re: Vec::new(),
        }
    }
}

/// Índices dos parâmetros, na ordem do Anexo A.
pub mod p {
    pub const D_PISTON: usize = 0;
    pub const D_ROD: usize = 1;
    pub const X_MAX: usize = 4;
    pub const F_EXTERN: usize = 5;
    pub const ALPHA: usize = 6;
    pub const USE_F_CONST: usize = 10;
    pub const X_START: usize = 15;
    pub const G_LEAK: usize = 16;
    pub const M_CYL: usize = 17;
    pub const M_EXT: usize = 18;
    pub const MU_B: usize = 19;
    pub const MU_M: usize = 20;
    pub const DP_REF: usize = 22;
    pub const V_REF: usize = 23;
    pub const F_REF: usize = 24;
    pub const F_STAT: usize = 25;
    pub const PS_MIN: usize = 28;
    pub const PS_MAX: usize = 29;
    pub const LEN_DAMP: usize = 32;
    /// Falhas (11.1): 1 vazamento interno, 2 vazamento da câmara A para a
    /// atmosfera, 3 da câmara B, todos com `GLeak_err`; 4 atrito viscoso `Fv_err` somado.
    pub const ERR: usize = 33;
    pub const G_LEAK_ERR: usize = 34;
    pub const FV_ERR: usize = 35;
}

/// Modos do movimento.
mod md {
    pub const MOTION: usize = 0;
    pub const DIR: usize = 1;
    pub const ZONE_L: usize = 2;
    pub const ZONE_R: usize = 3;
}

/// Fator κ do amortecimento fixo (14.10, Modelo proposto).
pub const KAPPA_FIXED: f64 = 0.1;
const X: usize = 0;
const V: usize = 1;
const SLOTS: Slots = Slots { mode: md::MOTION, dir: md::DIR, x: X, v: V };

pub struct Cylinder {
    p_atm: f64,
    cfg: CylinderConfig,
    a: Option<usize>,
    b: Option<usize>,
    m: usize,
    pc1: Option<usize>,
    pc2: Option<usize>,
    lam: usize,
}

/// Grandezas derivadas dos parâmetros (f64).
struct Geo {
    a1: f64,
    a2: f64,
    a_full: f64,
    x_max: f64,
    mass: f64,
    f_stat: f64,
    f_ref: f64,
}

/// Forças num instante (genéricas no escalar).
struct Forces<S> {
    /// Soma das forças sem atrito, positiva no sentido do avanço.
    drive: S,
    /// Limiar de aderência (arranque do êmbolo + atrito estático da carga).
    stat: S,
    /// Atrito de deslizamento de Coulomb (sem sinal) e coeficiente viscoso.
    coulomb: S,
    viscous: S,
    pressure: S,
    spring: S,
}

impl Cylinder {
    pub fn new(p_atm: f64, cfg: CylinderConfig) -> Self {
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
        Self { p_atm, cfg, a, b, m, pc1, pc2, lam }
    }

    fn geo(&self, p: impl Fn(usize) -> f64) -> Geo {
        let d = p(p::D_PISTON).max(1e-4);
        let dr = p(p::D_ROD).clamp(0.0, 0.99 * d);
        let a_full = PI * d * d / 4.0;
        let a_ring = PI * (d * d - dr * dr) / 4.0;
        let x_max = p(p::X_MAX).max(1e-4);
        let scale = d / 0.02;
        let m_cyl = if self.cfg.auto_mass { p(p::M_CYL) * scale * scale * (x_max + 0.05) / 0.25 } else { p(p::M_CYL) };
        let kf = if self.cfg.auto_friction { scale } else { 1.0 };
        Geo {
            a1: if self.cfg.rod_left { a_ring } else { a_full },
            a2: if self.cfg.rod_right { a_ring } else { a_full },
            a_full,
            x_max,
            mass: (m_cyl + p(p::M_EXT)).max(1e-6),
            f_stat: p(p::F_STAT) * kf,
            f_ref: p(p::F_REF) * kf,
        }
    }

    /// Pressões absolutas das câmaras: estado próprio, nó do conector ou atmosfera.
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

    fn forces<S: Scalar>(&self, g: &Geo, p: impl Fn(usize) -> f64, x: S, p1: S, p2: S, dir: f64) -> Forces<S> {
        let (p1r, p2r) = (p1 - self.p_atm, p2 - self.p_atm);
        let pressure = p1r * g.a1 - p2r * g.a2;
        let alpha = p(p::ALPHA);
        let (sin_a, cos_a) = (alpha.sin(), alpha.cos().abs());
        let weight = g.mass * G * sin_a;
        let external = if p(p::USE_F_CONST) != 0.0 {
            S::cst(p(p::F_EXTERN))
        } else {
            piecewise(if dir >= 0.0 { &self.cfg.profile_ex } else { &self.cfg.profile_re }, x)
        };
        let (ps_min, ps_max) = (p(p::PS_MIN), p(p::PS_MAX));
        let ps = |u: S| u * ((ps_max - ps_min) / g.x_max) + ps_min;
        let mut spring = S::cst(0.0);
        if self.cfg.spring_right {
            spring += ps(x) * g.a1;
        }
        if self.cfg.spring_left {
            spring -= ps(-x + g.x_max) * g.a2;
        }
        let dp_ref = p(p::DP_REF).max(1.0);
        let phi = p1r.max(p2r).max(S::cst(0.1 * dp_ref)) / dp_ref;
        let m_ext = p(p::M_EXT);
        let f_cyl = phi * g.f_stat;
        let stat = f_cyl + p(p::MU_B) * m_ext * G * cos_a;
        let coulomb = f_cyl + p(p::MU_M) * m_ext * G * cos_a;
        let extra = if fault::case(p(p::ERR)) == 4 { p(p::FV_ERR).max(0.0) } else { 0.0 };
        let viscous = phi * ((g.f_ref - g.f_stat).max(0.0) / p(p::V_REF).max(1e-6)) + extra;
        let drive = pressure - weight - external - spring;
        Forces { drive, stat, coulomb, viscous, pressure, spring }
    }

    /// Condutância entre conector e câmara amortecida (Modelo proposto):
    /// orifício de área efetiva A_êmbolo/40, C ≈ S/5.
    fn c_port(g: &Geo) -> f64 {
        g.a_full * 5e-5
    }
}

impl Model for Cylinder {
    fn spec(&self) -> Spec {
        let mut s = Spec::new();
        if self.a.is_some() {
            s = s.port("A", Domain::Pneumatic);
        }
        if self.b.is_some() {
            s = s.port("B", Domain::Pneumatic);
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
            .param("d_piston", 0.02)
            .param("d_rod", 0.008)
            .param("A_piston", 2.0106e-4)
            .param("A_ring", 1.2252e-4)
            .param("xMax", 0.2)
            .param("F_extern_const", 0.0)
            .param("alpha", 0.0)
            .param("connector_left", 1.0)
            .param("connector_right", 1.0)
            .param("cylNumber", 1.0)
            .param("use_F_const", 0.0)
            .param("auto_friction", 1.0)
            .param("auto_mass", 1.0)
            .param("rod_left", 0.0)
            .param("rod_right", 1.0)
            .param("xStart", 0.0)
            .param("GLeak", 0.0)
            .param("m_cyl", 0.3)
            .param("m_ext", 0.0)
            .param("mu_B_ext", 0.15)
            .param("mu_M_ext", 0.1)
            .param("v_crit", 0.01)
            .param("dp_ref", 6e5)
            .param("v_ref", 1.0)
            .param("F_ref", 120.0)
            .param("F_stat", 12.0)
            .param("spring_left", 0.0)
            .param("spring_right", 0.0)
            .param("p_spring_min", 5e4)
            .param("p_spring_max", 1e5)
            .param("damping_left", 0.0)
            .param("damping_right", 0.0)
            .param("len_damp", 0.01)
            .param(ERROR_MODE, 0.0)
            .param("GLeak_err", 1.0 / 46405.0 / 1e5)
            .param("Fv_err", 1e4)
            .mode("motion")
            .mode("dir")
            .mode("zoneL")
            .mode("zoneR")
            .roots(7)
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
        let motion = e.mode(md::MOTION);
        let dir = e.mode(md::DIR);
        let f = self.forces(&g, |i| e.param(i), x, p1, p2, dir);
        e.set_res(X, e.var_dot(X) - v);
        let inertia = e.var_dot(V) * g.mass;
        if motion == FREE {
            // Força vinda do conector mecânico (junta rígida, D136): a reação λ do nó M.
            e.set_res(V, inertia - (f.drive + e.var(self.lam) - f.coulomb * dir - f.viscous * v));
        } else {
            e.set_res(V, inertia);
        }

        let rt = R_AIR * T0;
        let case = fault::case(e.param(p::ERR));
        let g_err = e.param(p::G_LEAK_ERR).max(0.0);
        let leak = (p1 - p2) * (e.param(p::G_LEAK) + if case == 1 { g_err } else { 0.0 });
        // Vazamentos de falha das câmaras para a atmosfera.
        let leak_a = (p1 - self.p_atm) * if case == 2 { g_err } else { 0.0 };
        let leak_b = (p2 - self.p_atm) * if case == 3 { g_err } else { 0.0 };
        let c_port = Self::c_port(&g);
        // Câmara 1 (lado do êmbolo, x = 0 recuado).
        if let Some(ia) = self.a {
            let pa = e.port(ia);
            if let Some(iv) = self.pc1 {
                let pc = e.var(iv);
                let k = if pa.value() >= pc.value() || e.mode(md::ZONE_L) == 0.0 { 1.0 } else { KAPPA_FIXED };
                let m_in = mass_flow(c_port * k, B_DEFAULT, pa, pc);
                e.set_flow(ia, m_in);
                let vol = x * g.a1 + V_NODE_PNEUMATIC;
                e.set_res(iv, (vol * e.var_dot(iv) + pc * v * g.a1) / rt - (m_in - leak - leak_a));
            } else {
                e.set_flow(ia, (x * e.port_dot(ia) + pa * v) * (g.a1 / rt) + leak + leak_a);
            }
        }
        // Câmara 2 (lado da haste).
        if let Some(ib) = self.b {
            let pb = e.port(ib);
            let stroke_left = -x + g.x_max;
            if let Some(iv) = self.pc2 {
                let pc = e.var(iv);
                let k = if pb.value() >= pc.value() || e.mode(md::ZONE_R) == 0.0 { 1.0 } else { KAPPA_FIXED };
                let m_in = mass_flow(c_port * k, B_DEFAULT, pb, pc);
                e.set_flow(ib, m_in);
                let vol = stroke_left * g.a2 + V_NODE_PNEUMATIC;
                e.set_res(iv, (vol * e.var_dot(iv) - pc * v * g.a2) / rt - (m_in + leak - leak_b));
            } else {
                e.set_flow(ib, (stroke_left * e.port_dot(ib) - pb * v) * (g.a2 / rt) - leak + leak_b);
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
        let (x, vel) = (v.var(X), v.var(V));
        let (p1, p2) = self.chamber_pressures(|i| v.port(i), |i| v.var(i));
        let motion = v.mode(md::MOTION);
        let dir = v.mode(md::DIR);
        let f = self.forces(&geo, |i| v.param(i), x, p1, p2, dir);
        piston::roots(&Motion { mode: motion, dir, x, v: vel, x_max: geo.x_max, drive: f.drive + v.var(self.lam), stat: f.stat }, g);
        let len = v.param(p::LEN_DAMP);
        g[5] = if self.cfg.damp_left { x - len } else { 1.0 };
        g[6] = if self.cfg.damp_right { x - (geo.x_max - len) } else { 1.0 };
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let geo = self.geo(|i| c.param(i));
        let (x, vel) = (c.var(X), c.var(V));
        let (p1, p2) = self.chamber_pressures(|i| c.port(i), |i| c.var(i));
        let motion = c.mode(md::MOTION);
        let dir = c.mode(md::DIR);
        let f = self.forces(&geo, |i| c.param(i), x, p1, p2, dir);
        piston::event(c, SLOTS, &Motion { mode: motion, dir, x, v: vel, x_max: geo.x_max, drive: f.drive + c.var(self.lam), stat: f.stat });
        let len = c.param(p::LEN_DAMP);
        let zl = self.cfg.damp_left && x < len;
        let zr = self.cfg.damp_right && x > geo.x_max - len;
        c.set_mode(md::ZONE_L, if zl { 1.0 } else { 0.0 });
        c.set_mode(md::ZONE_R, if zr { 1.0 } else { 0.0 });
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let geo = self.geo(|i| v.param(i));
        let x = v.var(X);
        let (p1, p2) = self.chamber_pressures(|i| v.port(i), |i| v.var(i));
        let f = self.forces(&geo, |i| v.param(i), x, p1, p2, v.mode(md::DIR));
        out[0] = x;
        out[1] = v.var(V);
        out[2] = v.var_dot(V);
        out[3] = f.pressure;
        out[4] = f.spring;
        out[5] = x / geo.x_max;
    }
}
