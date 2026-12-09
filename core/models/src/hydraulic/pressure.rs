//! Válvulas de pressão hidráulicas (15.7, 15.9): alívio direta (com e sem
//! retenção de reposição), alívio pilotada, redutora de 2 vias, regulador de
//! 3 vias (direta e pilotada), sequência, alívio balanceado, bidirecional e
//! anticavitação com golpe. Abertura `x = clamp((Δp_controle − p0)/dpEnd, 0, 1)`
//! e `q = x·k_max·√Δp`.

use super::restriction::{BAR_MIN2_L2, TP, TQ};
use super::{C_CHAMBER, k_of, orifice};
use crate::constants::RHO_OIL;
use crate::fault::{self, ERROR_MODE, check_opening};
use crate::hydraulic::check::DP_FREE;
use crate::laws::{closing, opening};
use sf_system::{Domain, Eval, InitCtx, Model, Scalar, Spec, VarKind, View};
use std::f64::consts::PI;

/// Alívio direta (PressureReliefValve01): P, T.
pub struct Relief;

impl Model for Relief {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("P", Domain::Hydraulic)
            .port("T", Domain::Hydraulic)
            .param("p0", 3e6)
            .param("dpEnd", 3.8e6)
            .param("rT", 0.17 * BAR_MIN2_L2)
            .param("tq", TQ)
            .param("tp", TP)
            .param(ERROR_MODE, 0.0)
            .param("offset_err", 0.0)
            .param("slope_err", 0.5)
            .output("PIC_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let dp = e.port(0) - e.port(1);
        let (p0, p_end) = scaled_setting(e.param(0), e.param(1), fault::case(e.param(5)) == 1, e.param(7), e.param(6));
        let q = opening(dp, p0, p_end) * orifice(k_of(e.param(2)), dp);
        e.set_flow(0, q);
        e.set_flow(1, -q);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let (p0, p_end) = scaled_setting(v.param(0), v.param(1), fault::case(v.param(5)) == 1, v.param(7), v.param(6));
        out[0] = opening(v.port(0) - v.port(1), p0, p_end);
    }
}

/// Pressão de abertura e faixa de regulagem `dpEnd` (14.6); com a falha de
/// escala linear (15.9), a de abertura vira `slope·p0 + offset` e a faixa
/// fica a mesma.
fn scaled_setting(p0: f64, dp_end: f64, scaled: bool, slope: f64, offset: f64) -> (f64, f64) {
    (if scaled { fault::linear_scale(p0, slope, offset) } else { p0 }, dp_end)
}

/// Alívio direta com retenção de reposição de T para P (PressureReliefValve02,
/// Modelo proposto).
pub struct ReliefCheck;

impl Model for ReliefCheck {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("P", Domain::Hydraulic)
            .port("T", Domain::Hydraulic)
            .param("p0_prv", 3e6)
            .param("dpEnd_prv", 3.5e6)
            .param("rT_prv", 0.08 * BAR_MIN2_L2)
            .param("rT_cv", 0.06 * BAR_MIN2_L2)
            .param("tq", TQ)
            .param("tp", TP)
            .param(ERROR_MODE, 0.0)
            .param("offset_err", 0.0)
            .param("slope_err", 0.5)
            .output("PIC_PV_x")
            .output("PIC_CV_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let dp = e.port(0) - e.port(1);
        let case = fault::case(e.param(6));
        let (p0, p_end) = scaled_setting(e.param(0), e.param(1), case == 3, e.param(8), e.param(7));
        let relief = opening(dp, p0, p_end) * orifice(k_of(e.param(2)), dp);
        let refill = check_opening(if case <= 2 { e.param(6) } else { 0.0 }, opening(-dp, 0.0, DP_FREE)) * orifice(k_of(e.param(3)), dp);
        let q = relief + refill;
        e.set_flow(0, q);
        e.set_flow(1, -q);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let dp = v.port(0) - v.port(1);
        let (p0, p_end) = scaled_setting(v.param(0), v.param(1), fault::case(v.param(6)) == 3, v.param(8), v.param(7));
        out[0] = opening(dp, p0, p_end);
        out[1] = opening(-dp, 0.0, DP_FREE);
    }
}

/// Variantes da alívio pilotada (15.9).
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum PilotedKind {
    /// A (P), B (T); câmara D interna; piloto drena em T.
    Internal,
    /// A (P), B (T), X: a câmara D é o conector X (comando remoto).
    Remote,
    /// P, X, T, Y: câmara D em X, piloto drena em Y; orifício pelo diâmetro.
    Drained,
}

/// Alívio pilotada (15.9): estágio principal entre P e T, orifício de P para
/// a câmara D, estágio piloto de D para o dreno. Principal abre com
/// `p_P − p_D` acima de 0,05 MPa (faixa 0,05 MPa) nas variantes sem esses
/// parâmetros.
pub struct PilotedRelief {
    pub p_atm: f64,
    pub kind: PilotedKind,
}

/// Principal das variantes sem parâmetros próprios (15.9, Modelo proposto).
const MAIN_P0: f64 = 5e4;
const MAIN_DP: f64 = 5e4;

/// Vazões internas num instante.
struct Flows<S> {
    main: S,
    orifice: S,
    pilot: S,
    leak: S,
    x_main: S,
}

impl PilotedRelief {
    /// (P, T, D, dreno do piloto) em índices de conector; D interno = None.
    fn ports(&self) -> (usize, usize, Option<usize>, usize) {
        match self.kind {
            PilotedKind::Internal => (0, 1, None, 1),
            PilotedKind::Remote => (0, 1, Some(2), 1),
            PilotedKind::Drained => (0, 2, Some(1), 3),
        }
    }

    fn flows<S: Scalar>(&self, pp: S, pt: S, pd: S, py: S, v: &impl Fn(usize) -> f64) -> Flows<S> {
        let (pilot_open, k_pilot, k_main, k_or, x_main, leak_pilot, leak_main) = match self.kind {
            PilotedKind::Internal | PilotedKind::Remote => {
                (opening(pd - py, v(0), v(1)), k_of(v(3)), k_of(v(2)), k_of(v(4)), opening(pp - pd, MAIN_P0, MAIN_DP), 0.0, v(5))
            }
            PilotedKind::Drained => {
                let (d, alpha) = (v(8), v(9));
                (
                    opening(pd - py, v(0), v(2)),
                    k_of(v(1)),
                    k_of(v(5)),
                    alpha * PI * d * d / 4.0 * (2.0 / RHO_OIL).sqrt(),
                    opening(pp - pd, v(4), v(6)),
                    v(3),
                    v(7),
                )
            }
        };
        Flows {
            main: x_main * orifice(k_main, pp - pt),
            orifice: orifice(k_or, pp - pd),
            pilot: pilot_open * orifice(k_pilot, pd - py) + (pd - py) * leak_pilot,
            leak: (pp - pt) * leak_main,
            x_main,
        }
    }
}

impl Model for PilotedRelief {
    fn spec(&self) -> Spec {
        let s = Spec::new();
        match self.kind {
            PilotedKind::Internal | PilotedKind::Remote => {
                let mut s = s.port("A", Domain::Hydraulic).port("B", Domain::Hydraulic);
                if self.kind == PilotedKind::Remote {
                    s = s.port("X", Domain::Hydraulic);
                } else {
                    s = s.algebraic("p_D", VarKind::Pressure);
                }
                s.param("p0_pilot", 3.5e6)
                    .param("dpEnd_pilot", 3.5e6)
                    .param("rT_main", 0.08 * BAR_MIN2_L2)
                    .param("rT_pilot", 0.08 * BAR_MIN2_L2)
                    .param("rT_or", 55.0 * BAR_MIN2_L2)
                    .param("GLeak", 0.0)
                    .output("PIC_x")
            }
            PilotedKind::Drained => s
                .port("P", Domain::Hydraulic)
                .port("X", Domain::Hydraulic)
                .port("T", Domain::Hydraulic)
                .port("Y", Domain::Hydraulic)
                .param("p0_pilot", 1e6)
                .param("rT_pilot", BAR_MIN2_L2)
                .param("dpEnd_pilot", 1e5)
                .param("GLeak_pilot", 0.0)
                .param("p0_main", 5.5e5)
                .param("rT_main", 0.3 * BAR_MIN2_L2)
                .param("dpEnd_main", 7e5)
                .param("GLeak_main", 0.0)
                .param("d_or", 5e-4)
                .param("alpha_d_or", 0.72)
                .output("PIC_x"),
        }
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (ip, it, id, iy) = self.ports();
        let pd = id.map_or_else(|| e.var(0), |i| e.port(i));
        let f = self.flows(e.port(ip), e.port(it), pd, e.port(iy), &|i| e.param(i));
        let mut q_t = -(f.main + f.leak);
        if iy == it {
            q_t -= f.pilot;
        } else {
            e.set_flow(iy, -f.pilot);
        }
        e.set_flow(ip, f.main + f.leak + f.orifice);
        e.set_flow(it, q_t);
        match id {
            Some(i) => e.set_flow(i, f.pilot - f.orifice),
            None => e.set_res(0, f.orifice - f.pilot),
        }
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        if self.kind == PilotedKind::Internal {
            c.set_var(0, self.p_atm);
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let (ip, it, id, iy) = self.ports();
        let pd = id.map_or_else(|| v.var(0), |i| v.port(i));
        out[0] = self.flows(v.port(ip), v.port(it), pd, v.port(iy), &|i| v.param(i)).x_main;
    }
}

/// Redutora de pressão de 2 vias (15.7): B (entrada), A (saída), fecha com
/// `p0 − p_A`.
pub struct Reducer {
    pub p_atm: f64,
}

impl Model for Reducer {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("B", Domain::Hydraulic)
            .port("A", Domain::Hydraulic)
            .param("p0", 1e6)
            .param("dpEnd", 2e5)
            .param("rT", 0.1 * BAR_MIN2_L2)
            .param("tq", TQ)
            .param("tp", TP)
            .output("PIC_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (pb, pa) = (e.port(0), e.port(1));
        let x = closing(pa - self.p_atm, e.param(0), e.param(1));
        let q = x * orifice(k_of(e.param(2)), pb - pa);
        e.set_flow(0, q);
        e.set_flow(1, -q);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = closing(v.port(1) - self.p_atm, v.param(0), v.param(1));
    }
}

/// Regulador de pressão de 3 vias (15.7): alimentação P→A como a redutora e
/// escape A→T com `p_A − p0`; PIC_x de −1 (escape) a 1 (alimentação).
pub struct Regulator3Way {
    pub p_atm: f64,
}

impl Model for Regulator3Way {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("A", Domain::Hydraulic)
            .port("P", Domain::Hydraulic)
            .port("T", Domain::Hydraulic)
            .param("p0", 3e6)
            .param("dp1", 1.9e6)
            .param("rT", 0.1 * BAR_MIN2_L2)
            .param("tq", TQ)
            .param("tp", TP)
            .output("PIC_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (pa, pp, pt) = (e.port(0), e.port(1), e.port(2));
        let pa_r = pa - self.p_atm;
        let k = k_of(e.param(2));
        let q_in = closing(pa_r, e.param(0), e.param(1)) * orifice(k, pp - pa);
        let q_out = opening(pa_r, e.param(0), e.param(1)) * orifice(k, pa - pt);
        e.set_flow(0, q_out - q_in);
        e.set_flow(1, q_in);
        e.set_flow(2, -q_out);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let pa_r = v.port(0) - self.p_atm;
        out[0] = closing(pa_r, v.param(0), v.param(1)) - opening(pa_r, v.param(0), v.param(1));
    }
}

/// Válvula de sequência (15.7): P→A abre com a maior entre as pressões de P e
/// do piloto externo X (relativas) acima de p0 (Modelo proposto: X livre fica
/// fechado na atmosfera, e a válvula se comporta como de pilotagem interna).
pub struct Sequence {
    pub p_atm: f64,
    /// Ordem dos conectores da classe.
    pub ports: [&'static str; 3],
    /// A classe tem `rT`; sem ele, R_H de 0,1 bar·min²/l².
    pub with_rt: bool,
}

impl Sequence {
    const RT_DEFAULT: f64 = 0.1 * BAR_MIN2_L2;

    fn index(&self, name: &str) -> usize {
        self.ports.iter().position(|p| *p == name).unwrap_or(0)
    }

    fn opening<S: Scalar>(&self, pp: S, px: S, p0: f64, dp: f64) -> S {
        opening((pp - self.p_atm).max(px - self.p_atm), p0, dp)
    }
}

impl Model for Sequence {
    fn spec(&self) -> Spec {
        let mut s = Spec::new();
        for p in self.ports {
            s = s.port(p, Domain::Hydraulic);
        }
        s = s.param("p0", 3e6).param("dpEnd", 7e5);
        if self.with_rt {
            s = s.param("rT", Self::RT_DEFAULT);
        }
        s.param("tq", TQ).param("tp", TP).output("PIC_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (ip, ia, ix) = (self.index("P"), self.index("A"), self.index("X"));
        let (pp, pa, px) = (e.port(ip), e.port(ia), e.port(ix));
        let r = if self.with_rt { e.param(2) } else { Self::RT_DEFAULT };
        let q = self.opening(pp, px, e.param(0), e.param(1)) * orifice(k_of(r), pp - pa);
        e.set_flow(ip, q);
        e.set_flow(ia, -q);
        e.set_flow(ix, S::cst(0.0));
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = self.opening(v.port(self.index("P")), v.port(self.index("X")), v.param(0), v.param(1));
    }
}

/// Regulador de pressão balanceado (P, T; 15.7, Modelo proposto): alívio
/// P→T com retenção de reposição T→P, sem falhas.
pub struct BalancedRelief;

impl Model for BalancedRelief {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("P", Domain::Hydraulic)
            .port("T", Domain::Hydraulic)
            .param("p0_prv", 3e6)
            .param("dpEnd_prv", 3.5e6)
            .param("rT_prv", 0.09 * BAR_MIN2_L2)
            .param("rT_cv", 0.7 * BAR_MIN2_L2)
            .output("PIC_PV_x")
            .output("PIC_CV_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let dp = e.port(0) - e.port(1);
        let relief = opening(dp, e.param(0), e.param(1)) * orifice(k_of(e.param(2)), dp);
        let refill = opening(-dp, 0.0, DP_FREE) * orifice(k_of(e.param(3)), dp);
        e.set_flow(0, relief + refill);
        e.set_flow(1, -(relief + refill));
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let dp = v.port(0) - v.port(1);
        out[0] = opening(dp, v.param(0), v.param(1));
        out[1] = opening(-dp, 0.0, DP_FREE);
    }
}

/// Alívio bidirecional (A, B; 15.7): duas válvulas de alívio iguais em
/// sentidos opostos e vazamento laminar A–B.
pub struct BiDirectionalRelief;

impl BiDirectionalRelief {
    fn opening<S: Scalar>(dp: S, p0: f64, band: f64) -> S {
        opening(dp, p0, band) + opening(-dp, p0, band)
    }
}

impl Model for BiDirectionalRelief {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("A", Domain::Hydraulic)
            .port("B", Domain::Hydraulic)
            .param("p0", 1e7)
            .param("dpEnd", 2.3e6)
            .param("rT", 0.16 * BAR_MIN2_L2)
            .param("GLeak", 0.0)
            .output("PIC_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let dp = e.port(0) - e.port(1);
        let q = Self::opening(dp, e.param(0), e.param(1)) * orifice(k_of(e.param(2)), dp) + dp * e.param(3);
        e.set_flow(0, q);
        e.set_flow(1, -q);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = Self::opening(v.port(0) - v.port(1), v.param(0), v.param(1));
    }
}

/// Válvula anticavitação e de golpe (A1, A2, B1, B2, T; 15.7): A1–A2 e
/// B1–B2 são passagens (pontes da montagem); alívio de cada linha para T e
/// retenção de reposição de T para cada linha.
pub struct ShockAntiCavitation;

impl Model for ShockAntiCavitation {
    fn spec(&self) -> Spec {
        let mut s = Spec::new();
        for p in ["A1", "A2", "B1", "B2", "T"] {
            s = s.port(p, Domain::Hydraulic);
        }
        s.param("p0_prvA", 3e6)
            .param("dpEndA", 3.8e6)
            .param("rT_prvA", 0.08 * BAR_MIN2_L2)
            .param("p0_prvB", 3e6)
            .param("dpEndB", 3.8e6)
            .param("rT_prvB", 0.08 * BAR_MIN2_L2)
            .param("rT_cv", 0.06 * BAR_MIN2_L2)
            .output("PIC_PV1_x")
            .output("PIC_PV2_x")
            .output("PIC_CV1_x")
            .output("PIC_CV2_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let pt = e.port(4);
        let k_cv = k_of(e.param(6));
        let mut q_t = S::cst(0.0);
        for (port, first) in [(0, 0), (2, 3)] {
            let dp = e.port(port) - pt;
            let q = opening(dp, e.param(first), e.param(first + 1)) * orifice(k_of(e.param(first + 2)), dp)
                + opening(-dp, 0.0, DP_FREE) * orifice(k_cv, dp);
            e.set_flow(port, q);
            q_t += q;
        }
        e.set_flow(1, S::cst(0.0));
        e.set_flow(3, S::cst(0.0));
        e.set_flow(4, -q_t);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let (da, db) = (v.port(0) - v.port(4), v.port(2) - v.port(4));
        out[0] = opening(da, v.param(0), v.param(1));
        out[1] = opening(db, v.param(3), v.param(4));
        out[2] = opening(-da, 0.0, DP_FREE);
        out[3] = opening(-db, 0.0, DP_FREE);
    }
}

/// Redutora de 3 vias pilotada (A, P, T; 15.9, Modelo proposto): orifício
/// de A para a câmara D (`q = α·π·d²/4·√(2Δp/ρ)`), piloto de D para T que
/// abre com `p_D − p_T` acima de p0_pilot. Estágio principal com
/// `Δ = p_A − p_D`: P→A toda aberta até p0_main e fechando em p_reg_main;
/// A→T abrindo em p_reg_main a partir de `p0_main + p_reg_main + p_tr_main`;
/// vazamentos laminares do piloto (D→T) e do principal (A→T).
pub struct PilotedReducer3Way {
    pub p_atm: f64,
}

impl PilotedReducer3Way {
    const P0_PILOT: usize = 0;
    const RT_PILOT: usize = 1;
    const DP_PILOT: usize = 2;
    const G_PILOT: usize = 3;
    const P0_MAIN: usize = 4;
    const RT_MAIN: usize = 5;
    const G_MAIN: usize = 6;
    const P_REG: usize = 7;
    const P_TR: usize = 8;
    const D_OR: usize = 9;
    const ALPHA: usize = 10;

    /// Aberturas P→A e A→T do estágio principal.
    fn main<S: Scalar>(pa: S, pd: S, v: &impl Fn(usize) -> f64) -> (S, S) {
        let (reg, d) = (v(Self::P_REG).max(1.0), pa - pd);
        let close = v(Self::P0_MAIN) + reg;
        (closing(d, close, reg), opening(d, close + v(Self::P_TR), reg))
    }

    /// Condutância do orifício de A para D (lei turbulenta, k em m³/(s·√Pa)).
    fn k_orifice(v: &impl Fn(usize) -> f64) -> f64 {
        let d = v(Self::D_OR);
        v(Self::ALPHA) * PI * d * d / 4.0 * (2.0 / RHO_OIL).sqrt()
    }
}

impl Model for PilotedReducer3Way {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("A", Domain::Hydraulic)
            .port("P", Domain::Hydraulic)
            .port("T", Domain::Hydraulic)
            .param("p0_pilot", 1e6)
            .param("rT_pilot", 0.1 * BAR_MIN2_L2)
            .param("dpEnd_pilot", 1e5)
            .param("GLeak_pilot", 0.0)
            .param("p0_main", 1e5)
            .param("rT_main", 0.15 * BAR_MIN2_L2)
            .param("GLeak_main", 0.0)
            .param("p_reg_main", 5e5)
            .param("p_tr_main", 0.0)
            .param("d_or", 5e-4)
            .param("alpha_d_or", 0.72)
            .state("p_D", VarKind::Pressure)
            .output("PIC_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (pa, pp, pt, pd) = (e.port(0), e.port(1), e.port(2), e.var(0));
        let par: Vec<f64> = (0..11).map(|i| e.param(i)).collect();
        let v = |i: usize| par[i];
        let q_or = orifice(Self::k_orifice(&v), pa - pd);
        let x_p = opening(pd - pt, v(Self::P0_PILOT), v(Self::DP_PILOT));
        let q_pilot = x_p * orifice(k_of(v(Self::RT_PILOT)), pd - pt) + (pd - pt) * v(Self::G_PILOT);
        e.set_res(0, e.var_dot(0) * C_CHAMBER - (q_or - q_pilot));
        let (x_pa, x_at) = Self::main(pa, pd, &v);
        let k = k_of(v(Self::RT_MAIN));
        let q_pa = x_pa * orifice(k, pp - pa);
        let q_at = x_at * orifice(k, pa - pt) + (pa - pt) * v(Self::G_MAIN);
        e.set_flow(0, -q_pa + q_at + q_or);
        e.set_flow(1, q_pa);
        e.set_flow(2, -q_at - q_pilot);
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_var(0, self.p_atm);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let (x_pa, x_at) = Self::main(v.port(0), v.var(0), &|i| v.param(i));
        out[0] = x_pa - x_at;
    }
}
