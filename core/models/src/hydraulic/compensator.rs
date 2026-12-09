//! Válvulas de balanço de pressões (15.7, Modelo proposto): compensadoras de
//! 2 vias com duas tomadas (X contra XS), compensadoras de load sensing (a
//! montante, a jusante e de centro aberto), 2/2 pilotada normalmente aberta,
//! válvulas cartucho de abertura e de fechamento, contrabalanço e válvula
//! prioritária LS. Em todas, `x = clamp((Δp_controle − p0)/dpEnd, 0, 1)`
//! (abre) ou `clamp((p0 − Δp_controle)/dpEnd, 0, 1)` (fecha) e
//! `q = x·k·√Δp`, com `k = 1/√R_H`. Os pilotos não consomem óleo.

use super::check::DP_FREE;
use super::{k_of, orifice};
use crate::laws::{closing, opening};
use sf_system::{Domain, Eval, Model, Scalar, Spec, View};

const H: Domain = Domain::Hydraulic;

/// Compensadora de 2 vias com tomadas X e XS (B, A, X, XS): a de fechamento
/// (NA) fecha com `p_X − p_XS` acima de p0; a de abertura (NF) abre.
pub struct TwoWayCompensator {
    pub opener: bool,
}

impl TwoWayCompensator {
    fn opening<S: Scalar>(&self, px: S, pxs: S, p0: f64, dp: f64) -> S {
        if self.opener { opening(px - pxs, p0, dp) } else { closing(px - pxs, p0, dp) }
    }
}

impl Model for TwoWayCompensator {
    fn spec(&self) -> Spec {
        Spec::new().port("B", H).port("A", H).port("X", H).port("XS", H).param("p0", 1e6).param("dpEnd", 2e5).param("rT", 3.6e13).output("PIC_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let x = self.opening(e.port(2), e.port(3), e.param(0), e.param(1));
        let q = x * orifice(k_of(e.param(2)), e.port(0) - e.port(1));
        e.set_flow(0, q);
        e.set_flow(1, -q);
        e.set_flow(2, S::cst(0.0));
        e.set_flow(3, S::cst(0.0));
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = self.opening(v.port(2), v.port(3), v.param(0), v.param(1));
    }
}

/// 2/2 pilotada normalmente aberta (C1, C2, C3): passagem C1–C2 que fecha
/// com `p_C3 − p_C2` acima de p0 (câmara da mola ligada a C2); vazamento
/// laminar do êmbolo de pilotagem entre C3 e C2.
pub struct PilotedNormallyOpen;

impl Model for PilotedNormallyOpen {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("C1", H)
            .port("C2", H)
            .port("C3", H)
            .param("p0", 2.8e5)
            .param("dpEnd", 4e4)
            .param("rT", 1.3032e12)
            .param("GLeak", 0.0)
            .output("PIC_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (p1, p2, p3) = (e.port(0), e.port(1), e.port(2));
        let x = closing(p3 - p2, e.param(0), e.param(1));
        let q = x * orifice(k_of(e.param(2)), p1 - p2);
        let leak = (p3 - p2) * e.param(3);
        e.set_flow(0, q);
        e.set_flow(1, -q - leak);
        e.set_flow(2, leak);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = closing(v.port(2) - v.port(1), v.param(0), v.param(1));
    }
}

/// Compensadoras de load sensing com piloto X (o sinal de carga).
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum LsKind {
    /// A montante (A, P, X): P→A fecha com `p_A − p_X` acima de p0, o que
    /// mantém constante a queda no orifício de medição depois de A.
    Upstream,
    /// A jusante (A, P, X): P→A abre com `p_P − p_X` acima de p0 (X é o maior
    /// sinal de carga, a mola é fraca).
    Downstream,
    /// Centro aberto (P, T, X): desvio P→T abre com `p_P − p_X` acima de p0.
    OpenCentre,
}

pub struct LsCompensator {
    pub kind: LsKind,
}

impl LsCompensator {
    /// (entrada, saída, piloto) em índices de conector.
    fn ports(&self) -> (usize, usize) {
        match self.kind {
            LsKind::OpenCentre => (0, 1),
            _ => (1, 0),
        }
    }

    fn opening<S: Scalar>(&self, p_in: S, p_out: S, px: S, p0: f64, dp: f64) -> S {
        match self.kind {
            LsKind::Upstream => closing(p_out - px, p0, dp),
            LsKind::Downstream | LsKind::OpenCentre => opening(p_in - px, p0, dp),
        }
    }
}

impl Model for LsCompensator {
    fn spec(&self) -> Spec {
        let s = match self.kind {
            LsKind::OpenCentre => Spec::new().port("P", H).port("T", H),
            _ => Spec::new().port("A", H).port("P", H),
        };
        let (p0, dp, rt) = match self.kind {
            LsKind::Upstream => (4e5, 1.5e5, 0.06),
            LsKind::Downstream => (2e4, 1.8e4, 0.058),
            LsKind::OpenCentre => (4e5, 1.5e5, 0.058),
        };
        s.port("X", H).param("p0", p0).param("dpEnd", dp).param("rT", rt * 3.6e14).output("PIC_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (i, o) = self.ports();
        let (p_in, p_out) = (e.port(i), e.port(o));
        let x = self.opening(p_in, p_out, e.port(2), e.param(0), e.param(1));
        let q = x * orifice(k_of(e.param(2)), p_in - p_out);
        e.set_flow(i, q);
        e.set_flow(o, -q);
        e.set_flow(2, S::cst(0.0));
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let (i, o) = self.ports();
        out[0] = self.opening(v.port(i), v.port(o), v.port(2), v.param(0), v.param(1));
    }
}

/// Válvulas cartucho (X, A, B), assento entre A e B com curso máximo
/// (`maxStroke`, fração).
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum CartridgeKind {
    /// Fechamento: normalmente aberta, fecha com `p_X − p_A` acima de p0.
    Closer,
    /// Abertura com duas áreas: abre com
    /// `(p_A·A_A + p_B·A_B − p_X·(A_A + A_B))/A_A` acima de p0.
    Opener,
    /// Abertura com a área A só (relação 1:1): abre com `p_A − p_X` acima de p0.
    OpenerSingle,
}

pub struct Cartridge {
    pub kind: CartridgeKind,
}

impl Cartridge {
    const MAX_STROKE: usize = 2;
    const RT: usize = 3;

    fn opening<S: Scalar>(&self, px: S, pa: S, pb: S, v: &impl Fn(usize) -> f64) -> S {
        let (p0, dp) = (v(0), v(1));
        let x = match self.kind {
            CartridgeKind::Closer => closing(px - pa, p0, dp),
            CartridgeKind::Opener => {
                let (a_a, a_b) = (v(4).max(1e-9), v(5).max(0.0));
                opening((pa * a_a + pb * a_b - px * (a_a + a_b)) / a_a, p0, dp)
            }
            CartridgeKind::OpenerSingle => opening(pa - px, p0, dp),
        };
        x * v(Self::MAX_STROKE).clamp(0.0, 1.0)
    }
}

impl Model for Cartridge {
    fn spec(&self) -> Spec {
        let dp = if self.kind == CartridgeKind::OpenerSingle { 3e5 } else { 5e4 };
        let s = Spec::new().port("X", H).port("A", H).port("B", H).param("p0", 5e5).param("dpEnd", dp).param("maxStroke", 1.0).param("rT", 3.6e12);
        let s = match self.kind {
            CartridgeKind::Closer => s,
            CartridgeKind::Opener => s.param("A_A", 6e-4).param("A_B", 3e-4),
            CartridgeKind::OpenerSingle => s.param("A_A", 6e-4),
        };
        s.output("state").output("PIC_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (px, pa, pb) = (e.port(0), e.port(1), e.port(2));
        let x = self.opening(px, pa, pb, &|i| e.param(i));
        let q = x * orifice(k_of(e.param(Self::RT)), pa - pb);
        e.set_flow(0, S::cst(0.0));
        e.set_flow(1, q);
        e.set_flow(2, -q);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let x = self.opening(v.port(0), v.port(1), v.port(2), &|i| v.param(i));
        out[0] = x;
        out[1] = x;
    }
}

/// Contrabalanço (P, T, X; 15.7): P→T abre com
/// `p_P − p_T + ratio·p_X` (X relativa) acima de p0; retenção livre de T
/// para P; vazamento laminar P–T.
pub struct Counterbalance {
    pub p_atm: f64,
}

impl Counterbalance {
    fn openings<S: Scalar>(&self, pp: S, pt: S, px: S, v: &impl Fn(usize) -> f64) -> (S, S) {
        let x = opening(pp - pt + (px - self.p_atm) * v(3), v(0), v(1));
        (x, opening(pt - pp, 0.0, DP_FREE))
    }
}

impl Model for Counterbalance {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("P", H)
            .port("T", H)
            .port("X", H)
            .param("p0", 3e6)
            .param("dpEnd", 1e6)
            .param("rT_cb", 3.6e13)
            .param("ratio", 3.0)
            .param("rT_cv", 3.6e13)
            .param("GLeak", 0.0)
            .output("PIC_PV_x")
            .output("PIC_CV_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (pp, pt, px) = (e.port(0), e.port(1), e.port(2));
        let (x, x_cv) = self.openings(pp, pt, px, &|i| e.param(i));
        let dp = pp - pt;
        let q = x * orifice(k_of(e.param(2)), dp) + x_cv * orifice(k_of(e.param(4)), dp) + dp * e.param(5);
        e.set_flow(0, q);
        e.set_flow(1, -q);
        e.set_flow(2, S::cst(0.0));
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let (x, x_cv) = self.openings(v.port(0), v.port(1), v.port(2), &|i| v.param(i));
        out[0] = x;
        out[1] = x_cv;
    }
}

/// Prioritária LS dinâmica (CF, EF, LS, P): o carretel `s = clamp((p_CF −
/// p_LS − p0)/dpEnd, 0, 1)` divide P entre CF (aberta `1 − s`) e EF (aberta
/// `s`); a vazão dinâmica de sinal vai de CF para LS pelo orifício rT_L e
/// de LS para EF pelo rT_R.
pub struct PriorityLs;

impl Model for PriorityLs {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("CF", H)
            .port("EF", H)
            .port("LS", H)
            .port("P", H)
            .param("p0", 8e5)
            .param("dpEnd", 2.4e5)
            .param("rT_CF", 0.9 * 3.6e14)
            .param("rT_EF", 0.9 * 3.6e14)
            .param("rT_L", 10.0 * 3.6e14)
            .param("rT_R", 1450.0 * 3.6e14)
            .output("PIC_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (cf, ef, ls, p) = (e.port(0), e.port(1), e.port(2), e.port(3));
        let s = opening(cf - ls, e.param(0), e.param(1));
        let q_cf = (-s + 1.0) * orifice(k_of(e.param(2)), p - cf);
        let q_ef = s * orifice(k_of(e.param(3)), p - ef);
        let q_l = orifice(k_of(e.param(4)), cf - ls);
        let q_r = orifice(k_of(e.param(5)), ls - ef);
        e.set_flow(0, -q_cf + q_l);
        e.set_flow(1, -q_ef - q_r);
        e.set_flow(2, -q_l + q_r);
        e.set_flow(3, q_cf + q_ef);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = opening(v.port(0) - v.port(2), v.param(0), v.param(1));
    }
}
