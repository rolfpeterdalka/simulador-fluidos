//! Atuadores hidráulicos especiais (15.13, D133, Modelo proposto):
//! cilindros de dupla função, unidades de carga e intensificador de pressão.
//!
//! Os êmbolos usam as equações de 15.13 com o atrito de Stribeck suavizado
//! (`tanh(v/V_S)` no lugar do sinal) e os batentes e o contato entre êmbolos
//! por penalidade rígida amortecida, como a cadeia de êmbolos pneumática
//! (D127). As câmaras são os nós dos conectores, com a compressibilidade do
//! volume da câmara (15.3).

use super::{bulk_factor, k_of, orifice_k};
use crate::constants::G;
use crate::hydraulic::check::DP_FREE;
use crate::laws::{clamp, opening};
use sf_system::{Domain, Eval, EventCtx, InitCtx, Model, Phase, Scalar, Spec, VarKind, View};
use std::f64::consts::PI;

/// Rigidez e amortecimento dos batentes e contatos: 10 kN aprofundam 10 µm.
const K_STOP: f64 = 1e9;
const C_STOP: f64 = 1e5;
/// Velocidade de suavização do atrito de Coulomb (0,1 mm/s).
const V_S: f64 = 1e-4;
/// Velocidade de Stribeck dos cilindros de dupla função (15.13).
const V_M: f64 = 0.01;
/// Diâmetro de referência do ajuste automático do atrito (como 15.13).
const D_REF: f64 = 0.016;

pub(crate) fn area(d: f64) -> f64 {
    PI * d * d / 4.0
}

/// Força de contato (≥ 0) quando a folga `gap` fica negativa.
pub(crate) fn stop<S: Scalar>(gap: S, rate: S) -> S {
    if gap.value() < 0.0 { (gap * -K_STOP - rate * C_STOP).max(S::cst(0.0)) } else { S::cst(0.0) }
}

/// Atrito de Stribeck suavizado: `tanh(v/V_S)·[F_C + (F_B − F_C)·exp(−|v|/v_M)] + F_V·v`.
fn stribeck<S: Scalar>(v: S, f_b: f64, f_c: f64, f_v: f64, v_m: f64) -> S {
    let peak = (-v.abs() / v_m.max(1e-9)).exp() * (f_b - f_c) + f_c;
    (v / V_S).tanh() * peak + v * f_v
}

/// Fluxo que entra numa câmara de área `a`, volume `vol` e pressão absoluta `p`.
pub(crate) fn chamber<S: Scalar>(a: f64, rate: S, vol: S, p: S, p_dot: S, p_atm: f64, bulk: f64) -> S {
    rate * a + vol.max(S::cst(0.0)) / (bulk_factor(p - p_atm) * bulk) * p_dot
}

/// Índices dos parâmetros de um êmbolo do cilindro de dupla função.
struct Piston {
    d: usize,
    rod_l: Option<usize>,
    rod_r: Option<usize>,
    start: usize,
    max: usize,
    min: Option<usize>,
    m: usize,
    auto: usize,
    f_b: usize,
    f_c: usize,
    f_v: usize,
    len_damp: usize,
    f_v_damp: usize,
    f_ext: Option<usize>,
}

/// Geometria de um êmbolo: áreas à esquerda e à direita, curso e ajuste do atrito.
struct Geo {
    a_l: f64,
    a_r: f64,
    lo: f64,
    hi: f64,
    mass: f64,
    kf: f64,
}

/// Cilindro de dupla função (D133, Modelo proposto): dois êmbolos num tubo,
/// C1 atrás do êmbolo 1, C2 entre os êmbolos e C3 na frente do êmbolo 2. O
/// êmbolo 2 não passa para trás do 1 (o 1 empurra o 2 pela face ou pela
/// haste de empurrar). Hastes por variante: 01 só a do êmbolo 2 para fora
/// (direita); 02 a do êmbolo 1 para dentro de C2; 03 as do êmbolo 1 nos dois
/// lados; 04 a do êmbolo 1 para fora pela esquerda e a do 2 pela direita,
/// cada uma com a sua força externa. T (TL, TR) são os drenos das gaxetas,
/// sem vazamento; M leva a posição do êmbolo 2. Nas posições finais de cada
/// êmbolo, dentro de `len_damp`, o atrito viscoso cresce `F_V_damp` no
/// sentido do batente.
pub struct DualCylinder {
    pub p_atm: f64,
    pub bulk: f64,
    variant: u8,
    params: Vec<(&'static str, f64)>,
    pistons: [Piston; 2],
    alpha: usize,
}

impl DualCylinder {
    pub fn new(variant: u8, p_atm: f64, bulk: f64) -> Self {
        let mut v: Vec<(&'static str, f64)> = Vec::new();
        if variant == 4 {
            v.push(("F_ext1", 0.0));
        }
        v.extend([("F_ext", 0.0), ("alpha", 0.0), ("d1_piston_left", 0.06)]);
        match variant {
            2 => v.push(("d1_rod_right", 0.03)),
            3 => v.extend([("d1_rod_left", 0.03), ("d1_rod_right", 0.03)]),
            4 => v.push(("d1_rod_left", 0.03)),
            _ => {}
        }
        v.extend([
            ("xStart1", 0.0),
            ("x1_max", 0.3),
            ("m1", 1.0),
            ("auto_friction1", 1.0),
            ("F_B1", 65.0),
            ("F_C1", 55.0),
            ("fvfr1", 215.0),
            ("len_damp1", 0.0),
            ("F_V_damp1", 1e4),
            ("d2_piston_left", 0.06),
        ]);
        if variant == 1 || variant == 4 {
            v.push(("d2_rod_right", 0.03));
        }
        v.extend([
            ("xStart", 0.0),
            ("x2_min", 0.0),
            ("xMax", 0.3),
            ("m2", 2.0),
            ("auto_friction2", 1.0),
            ("F_B2", 65.0),
            ("F_C2", 55.0),
            ("fvfr2", 215.0),
            ("len_damp2", 0.0),
            ("F_V_damp2", 1e4),
        ]);
        let ix = |name: &str| v.iter().position(|(n, _)| *n == name);
        let at = |name: &str| ix(name).expect("parâmetro do cilindro de dupla função");
        let p1 = Piston {
            d: at("d1_piston_left"),
            rod_l: ix("d1_rod_left"),
            rod_r: ix("d1_rod_right"),
            start: at("xStart1"),
            max: at("x1_max"),
            min: None,
            m: at("m1"),
            auto: at("auto_friction1"),
            f_b: at("F_B1"),
            f_c: at("F_C1"),
            f_v: at("fvfr1"),
            len_damp: at("len_damp1"),
            f_v_damp: at("F_V_damp1"),
            f_ext: ix("F_ext1"),
        };
        let p2 = Piston {
            d: at("d2_piston_left"),
            rod_l: None,
            rod_r: ix("d2_rod_right"),
            start: at("xStart"),
            max: at("xMax"),
            min: ix("x2_min"),
            m: at("m2"),
            auto: at("auto_friction2"),
            f_b: at("F_B2"),
            f_c: at("F_C2"),
            f_v: at("fvfr2"),
            len_damp: at("len_damp2"),
            f_v_damp: at("F_V_damp2"),
            f_ext: ix("F_ext"),
        };
        let alpha = at("alpha");
        Self { p_atm, bulk: bulk.max(1.0), variant, params: v, pistons: [p1, p2], alpha }
    }

    fn drains(&self) -> &'static [&'static str] {
        if self.variant >= 3 { &["TL", "TR"] } else { &["T"] }
    }

    fn port_m(&self) -> usize {
        3 + self.drains().len()
    }

    fn geo(&self, k: usize, p: &impl Fn(usize) -> f64) -> Geo {
        let pi = &self.pistons[k];
        let d = p(pi.d).max(1e-4);
        let rod = |i: Option<usize>| i.map_or(0.0, |i| area(p(i).clamp(0.0, 0.99 * d)));
        let hi = p(pi.max).max(1e-4);
        let lo = pi.min.map_or(0.0, |i| p(i).clamp(0.0, hi));
        Geo {
            a_l: area(d) - rod(pi.rod_l),
            a_r: area(d) - rod(pi.rod_r),
            lo,
            hi,
            mass: p(pi.m).max(1e-3),
            kf: if p(pi.auto) != 0.0 { d / D_REF } else { 1.0 },
        }
    }

    /// Força motora do êmbolo k sem os contatos: pressões, atrito, amortecimento, carga e peso.
    fn force<S: Scalar>(&self, k: usize, g: &Geo, p: &impl Fn(usize) -> f64, pl: S, pr: S, x: S, v: S) -> S {
        let pi = &self.pistons[k];
        let fric = stribeck(v, p(pi.f_b) * g.kf, p(pi.f_c) * g.kf, p(pi.f_v) * g.kf, V_M);
        let len = p(pi.len_damp);
        let near = len > 0.0 && ((x.value() - g.lo < len && v.value() < 0.0) || (g.hi - x.value() < len && v.value() > 0.0));
        let damp = if near { v * p(pi.f_v_damp) } else { S::cst(0.0) };
        let ext = pi.f_ext.map_or(0.0, p);
        pl * g.a_l - pr * g.a_r - fric - damp - ext - g.mass * G * p(self.alpha).sin()
    }
}

impl Model for DualCylinder {
    fn spec(&self) -> Spec {
        let mut s = Spec::new().port("C1", Domain::Hydraulic).port("C2", Domain::Hydraulic).port("C3", Domain::Hydraulic);
        for t in self.drains() {
            s = s.port(*t, Domain::Hydraulic);
        }
        s = s.port("M", Domain::Position);
        s = s.state("x1", VarKind::Position).state("x2", VarKind::Position).state("v1", VarKind::Velocity).state("v2", VarKind::Velocity);
        s = s.algebraic("F_M", VarKind::Force).algebraic("F_M1", VarKind::Force).port("M#1", Domain::Position);
        for (name, value) in &self.params {
            s = s.param(*name, *value);
        }
        s.output("x1").output("v1").output("a1").output("x2").output("v2").output("a2").output("PIC_x1").output("PIC_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let p = |i| e.param(i);
        let (g1, g2) = (self.geo(0, &p), self.geo(1, &p));
        let (x1, x2, v1, v2) = (e.var(0), e.var(1), e.var(2), e.var(3));
        let pr: Vec<S> = (0..3).map(|j| e.port(j) - self.p_atm).collect();
        let mut f1 = self.force(0, &g1, &p, pr[0], pr[1], x1, v1);
        let mut f2 = self.force(1, &g2, &p, pr[1], pr[2], x2, v2);
        f1 += stop(x1 - g1.lo, v1) - stop(-x1 + g1.hi, -v1);
        f2 += stop(x2 - g2.lo, v2) - stop(-x2 + g2.hi, -v2);
        let contact = stop(x2 - x1, v2 - v1);
        f1 -= contact;
        f2 += contact;
        e.set_res(0, e.var_dot(0) - v1);
        e.set_res(1, e.var_dot(1) - v2);
        e.set_res(2, e.var_dot(2) * g1.mass - f1);
        e.set_res(3, e.var_dot(3) * g2.mass - f2);
        let (atm, bulk) = (self.p_atm, self.bulk);
        let q1 = chamber(g1.a_l, v1, x1 * g1.a_l, e.port(0), e.port_dot(0), atm, bulk);
        let q2 = chamber(1.0, v2 * g2.a_l - v1 * g1.a_r, x2 * g2.a_l - x1 * g1.a_r, e.port(1), e.port_dot(1), atm, bulk);
        let q3 = chamber(g2.a_r, -v2, (-x2 + g2.hi) * g2.a_r, e.port(2), e.port_dot(2), atm, bulk);
        e.set_flow(0, q1);
        e.set_flow(1, q2);
        e.set_flow(2, q3);
        for t in 0..self.drains().len() {
            e.set_flow(3 + t, S::cst(0.0));
        }
        let pm = self.port_m();
        e.set_flow(pm, e.var(4));
        e.set_res(4, e.port(pm) - x2);
        e.set_flow(pm + 1, e.var(5));
        e.set_res(5, e.port(pm + 1) - g2.hi);
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        let p = |i| c.param(i);
        let (g1, g2) = (self.geo(0, &p), self.geo(1, &p));
        let x1 = p(self.pistons[0].start).clamp(g1.lo, g1.hi);
        let x2 = p(self.pistons[1].start).clamp(g2.lo.max(x1), g2.hi.max(x1));
        for (i, value) in [x1, x2, 0.0, 0.0, 0.0, 0.0].into_iter().enumerate() {
            c.set_var(i, value);
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let hi = self.geo(1, &|i| v.param(i)).hi;
        out[0] = v.var(0);
        out[1] = v.var(2);
        out[2] = v.var_dot(2);
        out[3] = v.var(1);
        out[4] = v.var(3);
        out[5] = v.var_dot(3);
        out[6] = v.var(0) / hi;
        out[7] = v.var(1) / hi;
    }
}

/// Unidade de carga (simulador de carga de cilindro, D133, Modelo proposto):
/// cilindro de haste simples cuja câmara do êmbolo é o nó de A11 e a da haste
/// o de A21. Na versão com válvulas, A12 liga à câmara 1 por uma retenção
/// (CV1, enchimento livre) e por uma válvula de alívio (PV1, a saída só
/// passa acima de `p0_prv`), e A22 à câmara 2 do mesmo modo (CV2, PV2): o
/// cilindro ligado por A12 e A22 anda contra a carga equivalente a `p0_prv`
/// na câmara que esvazia. Sem válvulas, A12 e A22 são segundos conectores das
/// câmaras.
pub struct LoadingUnit {
    pub p_atm: f64,
    pub bulk: f64,
    pub valves: bool,
}

impl LoadingUnit {
    const D: usize = 0;
    const D_ROD: usize = 1;
    const X_START: usize = 2;
    const X_MAX: usize = 3;
    const ALPHA: usize = 4;
    const M: usize = 5;

    /// Índice de v_M; F_V, F_M e F_B seguem.
    fn i_vm(&self) -> usize {
        if self.valves { 10 } else { 6 }
    }

    /// (abertura da alívio, abertura da retenção, vazão do conector externo para a câmara).
    fn valve<S: Scalar>(&self, p: &impl Fn(usize) -> f64, chamber: S, outer: S) -> (S, S, S) {
        let (k_pv, p0, dp_end, k_cv) = (k_of(p(6)), p(7), p(8), k_of(p(9)));
        let pv = opening(chamber - outer, p0, dp_end);
        let cv = opening(outer - chamber, 0.0, DP_FREE);
        let q = orifice_k(cv * k_cv, outer - chamber) - orifice_k(pv * k_pv, chamber - outer);
        (pv, cv, q)
    }
}

impl Model for LoadingUnit {
    fn spec(&self) -> Spec {
        let mut s = Spec::new()
            .port("A11", Domain::Hydraulic)
            .port("A12", Domain::Hydraulic)
            .port("A21", Domain::Hydraulic)
            .port("A22", Domain::Hydraulic)
            .state("x", VarKind::Position)
            .state("v", VarKind::Velocity)
            .param("d_piston", 0.016)
            .param("d_rod", 0.01)
            .param("xStart", 0.0)
            .param("xMax", 0.2)
            .param("alpha", 0.0)
            .param("m", 0.6);
        if self.valves {
            s = s
                .param("rT_prv", 0.09 * super::restriction::BAR_MIN2_L2)
                .param("p0_prv", 1.2e7)
                .param("dpEnd_prv", 3.53e6)
                .param("rT_cv", 0.07 * super::restriction::BAR_MIN2_L2);
        }
        s = s.param("v_M", 0.01).param("F_V", 215.0).param("F_M", 55.0).param("F_B", 65.0).output("PIC_x");
        if self.valves {
            s = s.output("PIC_PV1_x").output("PIC_PV2_x").output("PIC_CV1_x").output("PIC_CV2_x");
        }
        s.output("x").output("v").output("a")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let values: Vec<f64> = (0..self.i_vm() + 4).map(|i| e.param(i)).collect();
        let p = |i: usize| values[i];
        let d = p(Self::D).max(1e-4);
        let (a1, a2) = (area(d), area(d) - area(p(Self::D_ROD).clamp(0.0, 0.99 * d)));
        let x_max = p(Self::X_MAX).max(1e-4);
        let (x, v) = (e.var(0), e.var(1));
        let (p1, p2) = (e.port(0), e.port(2));
        let iv = self.i_vm();
        let fric = stribeck(v, p(iv + 3), p(iv + 2), p(iv + 1), p(iv));
        let mass = p(Self::M).max(1e-3);
        let force = (p1 - self.p_atm) * a1 - (p2 - self.p_atm) * a2 - fric - mass * G * p(Self::ALPHA).sin() + stop(x, v) - stop(-x + x_max, -v);
        e.set_res(0, e.var_dot(0) - v);
        e.set_res(1, e.var_dot(1) * mass - force);
        let (atm, bulk) = (self.p_atm, self.bulk);
        let mut q1 = chamber(a1, v, x * a1, p1, e.port_dot(0), atm, bulk);
        let mut q2 = chamber(a2, -v, (-x + x_max) * a2, p2, e.port_dot(2), atm, bulk);
        if self.valves {
            let (_, _, f1) = self.valve(&p, p1, e.port(1));
            let (_, _, f2) = self.valve(&p, p2, e.port(3));
            q1 -= f1;
            q2 -= f2;
            e.set_flow(1, f1);
            e.set_flow(3, f2);
        } else {
            e.set_flow(1, S::cst(0.0));
            e.set_flow(3, S::cst(0.0));
        }
        e.set_flow(0, q1);
        e.set_flow(2, q2);
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_var(0, c.param(Self::X_START).clamp(0.0, c.param(Self::X_MAX).max(1e-4)));
        c.set_var(1, 0.0);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let p = |i| v.param(i);
        out[0] = v.var(0) / p(Self::X_MAX).max(1e-4);
        let mut i = 1;
        if self.valves {
            let (pv1, cv1, _) = self.valve(&p, v.port(0), v.port(1));
            let (pv2, cv2, _) = self.valve(&p, v.port(2), v.port(3));
            out[1..5].copy_from_slice(&[pv1, pv2, cv1, cv2]);
            i = 5;
        }
        out[i] = v.var(0);
        out[i + 1] = v.var(1);
        out[i + 2] = v.var_dot(1);
    }
}

/// Faixa de pressão em que a vazão intensificada cai a zero (10 bar).
const DP_INT: f64 = 1e6;
/// Queda na passagem direta IN → H com a vazão máxima de entrada (10 bar).
const DP_DIRECT: f64 = 1e6;
/// Volume da câmara de alta pressão por curso (5 cm³), só para a animação.
const V_STROKE: f64 = 5e-6;

/// Intensificador de pressão oscilante (15.13, D133, Modelo proposto).
/// Enquanto H está abaixo de IN, o óleo passa direto pela retenção CV3 (até
/// `q_max_lo` com 10 bar de queda). O êmbolo oscilante entrega em H
/// `q_ref_hi·clamp((p_stall − p_H)/10 bar, 0, 1)`, com a pressão de parada
/// `p_stall = p_R + ratio·min(p_IN − p_R, p_max_lo)` (em regime,
/// `p_saída = p_entrada·ratio`), enche a câmara de alta por IN (CV1) e
/// descarrega o êmbolo de baixa em R (`ratio` vezes a vazão de H); o
/// vazamento `GLeak` vai de IN a R. A posição do êmbolo (PIC_CYL_x) e a
/// válvula de inversão (PIC_DV_x) seguem a vazão de alta.
pub struct Intensifier;

impl Intensifier {
    /// (vazão direta IN → H, vazão de alta, abertura de CV3).
    fn flows<S: Scalar>(p: &impl Fn(usize) -> f64, p_in: S, p_r: S, p_h: S) -> (S, S, S) {
        let (ratio, p_max, q_max, q_ref) = (p(0).max(1.0), p(2), p(3), p(4));
        let cv3 = opening(p_in - p_h, 0.0, DP_FREE);
        let direct = orifice_k(cv3 * (q_max / DP_DIRECT.sqrt()), p_in - p_h);
        let drive = (p_in - p_r).min(S::cst(p_max)).max(S::cst(0.0));
        let stall = p_r + drive * ratio;
        let q_hi = clamp((stall - p_h) / DP_INT, 0.0, 1.0) * q_ref;
        (direct, q_hi, cv3)
    }
}

impl Model for Intensifier {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("IN", Domain::Hydraulic)
            .port("R", Domain::Hydraulic)
            .port("H", Domain::Hydraulic)
            .state("s", VarKind::Generic)
            .param("ratio", 2.0)
            .param("GLeak", 0.05 / 60000.0 / 1e5)
            .param("p_max_lo", 1.25e7)
            .param("q_max_lo", 14.0 / 60000.0)
            .param("q_ref_hi", 1.3 / 60000.0)
            .mode("dir")
            .roots(1)
            .phase(Phase::Mechanical)
            .output("PIC_CYL_x")
            .output("PIC_DV_x")
            .output("PIC_CV1_x")
            .output("PIC_CV2_x")
            .output("PIC_CV3_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let p = |i| e.param(i);
        let (p_in, p_r, p_h) = (e.port(0), e.port(1), e.port(2));
        let (direct, q_hi, _) = Self::flows(&p, p_in, p_r, p_h);
        let ratio = p(0).max(1.0);
        let leak = (p_in - p_r) * p(1);
        e.set_flow(0, direct + q_hi * (1.0 + ratio) + leak);
        e.set_flow(1, -(q_hi * ratio + leak));
        e.set_flow(2, -(direct + q_hi));
        let dir = if e.mode(0) == 1.0 { 1.0 } else { -1.0 };
        e.set_res(0, e.var_dot(0) - q_hi * (dir / V_STROKE));
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_var(0, 0.0);
        c.set_mode(0, 1.0);
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        g[0] = if v.mode(0) == 1.0 { 1.0 - v.var(0) } else { v.var(0) };
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let s = c.var(0);
        let dir = c.mode(0);
        if (dir == 1.0 && s >= 1.0) || (dir != 1.0 && s <= 0.0) {
            c.set_mode(0, if dir == 1.0 { 0.0 } else { 1.0 });
            c.reset_var(0, s.clamp(0.0, 1.0));
            c.state_changed();
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let p = |i| v.param(i);
        let (_, q_hi, cv3) = Self::flows(&p, v.port(0), v.port(1), v.port(2));
        let run = (q_hi / p(4).max(1e-12)).clamp(0.0, 1.0);
        let fwd = v.mode(0) == 1.0;
        out[0] = v.var(0).clamp(0.0, 1.0);
        out[1] = v.mode(0);
        out[2] = if fwd { 0.0 } else { run };
        out[3] = if fwd { run } else { 0.0 };
        out[4] = cv3;
    }
}
