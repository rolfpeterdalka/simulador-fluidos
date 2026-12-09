//! Retenções hidráulicas (15.6, 15.7): passagem livre de B para A, abertura
//! `x = clamp((p_B − p_A − p0)/dpEnd, 0, 1)` e `q = x·k·√Δp`. Sem mola,
//! p0 = 0 e dpEnd = 0,01 MPa (Modelo proposto).

use super::restriction::{BAR_MIN2_L2, TP, TQ};
use super::{k_of, orifice};
use crate::fault::{ERROR_MODE, check_opening};
use crate::laws::{clamp, opening, positive};
use sf_system::{Domain, Eval, Model, Scalar, Spec, View};

/// Faixa de abertura das retenções sem mola.
pub const DP_FREE: f64 = 1e4;

/// Pressão de abertura e faixa: dos parâmetros 0 e 1 com mola, fixas sem.
fn spring_band(spring: bool, p: &impl Fn(usize) -> f64) -> (f64, f64, usize) {
    if spring { (p(0), p(1), 2) } else { (0.0, DP_FREE, 0) }
}

/// Retenção simples ou com mola: B (entrada), A (saída).
pub struct CheckValve {
    pub spring: bool,
}

impl CheckValve {
    fn opening<S: Scalar>(&self, pb: S, pa: S, p: &impl Fn(usize) -> f64) -> (S, usize) {
        let (p0, dp, first) = spring_band(self.spring, p);
        (opening(pb - pa, p0, dp), first)
    }
}

impl Model for CheckValve {
    fn spec(&self) -> Spec {
        let mut s = Spec::new().port("B", Domain::Hydraulic).port("A", Domain::Hydraulic);
        if self.spring {
            s = s.param("p0", 6e5).param("dpEnd", 8.64e5);
        }
        s.param("rT", 0.09 * BAR_MIN2_L2).param("tq", TQ).param("tp", TP).output("PIC_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (pb, pa) = (e.port(0), e.port(1));
        let (x, i_rt) = self.opening(pb, pa, &|i| e.param(i));
        let q = x * orifice(k_of(e.param(i_rt)), pb - pa);
        e.set_flow(0, q);
        e.set_flow(1, -q);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = self.opening(v.port(0), v.port(1), &|i| v.param(i)).0;
    }
}

/// Retenção pilotada (15.7): B, A e piloto X. Para abrir: no sentido
/// bloqueado abre com `p_X·ratio − p_A ≥ p0`; para fechar: a passagem livre
/// fecha quando `ratio·p_X` alcança `p_B` (pressões relativas).
pub struct PilotCheck {
    pub p_atm: f64,
    pub to_open: bool,
    pub spring: bool,
}

impl PilotCheck {
    fn opening<S: Scalar>(&self, pb: S, pa: S, px: S, p: &impl Fn(usize) -> f64) -> (S, usize) {
        let (p0, dp, first) = spring_band(self.spring, p);
        let ratio = p(first + 1);
        let free = opening(pb - pa, p0, dp);
        let (pb_r, pa_r, px_r) = (pb - self.p_atm, pa - self.p_atm, px - self.p_atm);
        let x = if self.to_open { free.max(opening(px_r * ratio - pa_r, p0, dp)) } else { free * clamp((pb_r - px_r * ratio) / dp, 0.0, 1.0) };
        (x, first)
    }
}

impl Model for PilotCheck {
    fn spec(&self) -> Spec {
        let mut s = Spec::new().port("B", Domain::Hydraulic).port("A", Domain::Hydraulic).port("X", Domain::Hydraulic);
        if self.spring {
            s = s.param("p0", 2e5).param("dpEnd", 8.64e5);
        }
        s.param("rT", 0.093 * BAR_MIN2_L2).param("ratio", 3.3).param("tq", TQ).param("tp", TP).output("PIC_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (pb, pa, px) = (e.port(0), e.port(1), e.port(2));
        let (x, i_rt) = self.opening(pb, pa, px, &|i| e.param(i));
        let q = x * orifice(k_of(e.param(i_rt)), pb - pa);
        e.set_flow(0, q);
        e.set_flow(1, -q);
        e.set_flow(2, S::cst(0.0));
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = self.opening(v.port(0), v.port(1), v.port(2), &|i| v.param(i)).0;
    }
}

/// Reguladora de fluxo unidirecional (15.6): estrangulador ajustável em
/// paralelo com retenção de passagem livre de B para A.
pub struct ThrottleCheck;

impl Model for ThrottleCheck {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("B", Domain::Hydraulic)
            .port("A", Domain::Hydraulic)
            .param("level", 1.0)
            .param("rT_orifice", 0.07 * BAR_MIN2_L2)
            .param("rT_cv", 0.05 * BAR_MIN2_L2)
            .param("tq", TQ)
            .param("tp", TP)
            .param(ERROR_MODE, 0.0)
            .output("PIC_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let dp = e.port(0) - e.port(1);
        let level = e.param(0).clamp(0.0, 1.0);
        let x = check_opening(e.param(5), opening(dp, 0.0, DP_FREE));
        let q = orifice(k_of(e.param(1)) * level, dp) + x * orifice(k_of(e.param(2)), dp);
        e.set_flow(0, q);
        e.set_flow(1, -q);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = opening(v.port(0) - v.port(1), 0.0, DP_FREE);
    }
}

/// Retenção pilotada para abrir com dreno externo (A, B, X, Y; Modelo
/// proposto): passagem livre de A para B; o êmbolo de pilotagem (área
/// `ratio` vezes a do assento) fica entre X e o dreno Y, de modo que
/// `x = clamp((ratio·(p_X − p_Y) + p_A − p_B − p0)/dpEnd, 0, 1)`.
pub struct VentedPilotCheck;

impl VentedPilotCheck {
    fn opening<S: Scalar>(pa: S, pb: S, px: S, py: S, v: &impl Fn(usize) -> f64) -> S {
        opening((px - py) * v(3) + pa - pb, v(0), v(1))
    }
}

impl Model for VentedPilotCheck {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("A", Domain::Hydraulic)
            .port("B", Domain::Hydraulic)
            .port("X", Domain::Hydraulic)
            .port("Y", Domain::Hydraulic)
            .param("p0", 5e5)
            .param("dpEnd", 5e5)
            .param("rT", 0.01 * BAR_MIN2_L2)
            .param("ratio", 3.0)
            .output("PIC_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (pa, pb) = (e.port(0), e.port(1));
        let x = Self::opening(pa, pb, e.port(2), e.port(3), &|i| e.param(i));
        let q = x * orifice(k_of(e.param(2)), pa - pb);
        e.set_flow(0, q);
        e.set_flow(1, -q);
        e.set_flow(2, S::cst(0.0));
        e.set_flow(3, S::cst(0.0));
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = Self::opening(v.port(0), v.port(1), v.port(2), v.port(3), &|i| v.param(i));
    }
}

/// Retenção geminada desbloqueável (A1, A2, B1, B2; 15.7): passagem livre
/// A1→B1 e A2→B2; cada uma abre no sentido bloqueado pela pressão da outra
/// entrada, como a retenção pilotada para abrir (A2 pilota a 1, A1 a 2).
/// Com mola (02), p0 e a faixa da retenção pilotada com mola.
pub struct DoublePilotCheck {
    pub p_atm: f64,
    pub spring: bool,
}

/// Faixa das retenções pilotadas com mola.
const DP_SPRING: f64 = 8.64e5;

impl DoublePilotCheck {
    /// Abertura da retenção de `a` (entrada) para `b` (carga), pilotada por `x`.
    fn opening<S: Scalar>(&self, a: S, b: S, x: S, v: &impl Fn(usize) -> f64) -> S {
        let (p0, dp, ratio) = if self.spring { (v(0), DP_SPRING, v(2)) } else { (0.0, DP_FREE, v(1)) };
        let pilot = (x - self.p_atm) * ratio - (b - self.p_atm);
        opening(a - b, p0, dp).max(opening(pilot, p0, dp))
    }

    fn rt(&self) -> usize {
        if self.spring { 1 } else { 0 }
    }
}

impl Model for DoublePilotCheck {
    fn spec(&self) -> Spec {
        let mut s = Spec::new();
        for p in ["A1", "A2", "B1", "B2"] {
            s = s.port(p, Domain::Hydraulic);
        }
        if self.spring {
            s = s.param("p0", 2e5);
        }
        s.param("rT", 0.093 * BAR_MIN2_L2).param("ratio", 3.3).output("PIC_CV1_x").output("PIC_CV2_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let p: Vec<S> = (0..4).map(|i| e.port(i)).collect();
        let v = |i| e.param(i);
        let k = k_of(v(self.rt()));
        let q1 = self.opening(p[0], p[2], p[1], &v) * orifice(k, p[0] - p[2]);
        let q2 = self.opening(p[1], p[3], p[0], &v) * orifice(k, p[1] - p[3]);
        e.set_flow(0, q1);
        e.set_flow(1, q2);
        e.set_flow(2, -q1);
        e.set_flow(3, -q2);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let p: Vec<f64> = (0..4).map(|i| v.port(i)).collect();
        let r = |i| v.param(i);
        out[0] = self.opening(p[0], p[2], p[1], &r);
        out[1] = self.opening(p[1], p[3], p[0], &r);
    }
}

/// Posição da esfera das válvulas de duas entradas (Modelo proposto):
/// `s = clamp(0,5 + (p_1 − p_2)/(2·Δp), 0, 1)` com Δp = `DP_FREE`.
pub(super) fn ball<S: Scalar>(p1: S, p2: S) -> S {
    clamp((p1 - p2) / (2.0 * DP_FREE) + 0.5, 0.0, 1.0)
}

/// Válvula alternadora (A1, A2, B): a saída B fica ligada à entrada de
/// maior pressão (aberta `s` para A1 e `1 − s` para A2); a passagem aberta
/// vale nos dois sentidos. PIC_x = 1 com a esfera no assento de A1.
pub struct HydShuttle;

impl Model for HydShuttle {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("A1", Domain::Hydraulic)
            .port("A2", Domain::Hydraulic)
            .port("B", Domain::Hydraulic)
            .param("rT", 0.09 * BAR_MIN2_L2)
            .output("PIC_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (a1, a2, b) = (e.port(0), e.port(1), e.port(2));
        let (s, k) = (ball(a1, a2), k_of(e.param(0)));
        let q1 = s * orifice(k, a1 - b);
        let q2 = (-s + 1.0) * orifice(k, a2 - b);
        e.set_flow(0, q1);
        e.set_flow(1, q2);
        e.set_flow(2, -q1 - q2);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = 1.0 - ball(v.port(0), v.port(1));
    }
}

/// Válvula de simultaneidade (C1, C2, C3): C1 e C3 entradas, C2 saída ligada
/// à entrada de menor pressão. PIC_x = 1 com o carretel no assento de C1.
pub struct HydTwoPressure;

impl Model for HydTwoPressure {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("C1", Domain::Hydraulic)
            .port("C2", Domain::Hydraulic)
            .port("C3", Domain::Hydraulic)
            .param("rT", 0.09 * BAR_MIN2_L2)
            .output("PIC_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (c1, c2, c3) = (e.port(0), e.port(1), e.port(2));
        let (s, k) = (ball(c1, c3), k_of(e.param(0)));
        let q1 = (-s + 1.0) * orifice(k, c1 - c2);
        let q3 = s * orifice(k, c3 - c2);
        e.set_flow(0, q1);
        e.set_flow(1, -q1 - q3);
        e.set_flow(2, q3);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = ball(v.port(0), v.port(2));
    }
}

/// Válvula de descarga com limitadora (A, B, T; Modelo proposto): o
/// carretel de 3 posições anda com `p_A − p_B` contra as molas de
/// centragem (p0_fv, faixa `DP_FLUSH`) e liga a linha de menor pressão à
/// limitadora (p0_prv, faixa `DP_FLUSH`) e daí a T. Carretel e limitadora
/// em série: `k = k1·k2/√(k1² + k2²)`; a limitadora lê a pressão da linha.
pub struct FlushValve;

/// Faixas do carretel e da limitadora da válvula de descarga.
const DP_FLUSH: f64 = 1e5;

impl FlushValve {
    /// Posição do carretel em [−1, 1]: positiva com p_A maior (B drena).
    fn spool<S: Scalar>(pa: S, pb: S, p0: f64) -> S {
        opening(pa - pb, p0, DP_FLUSH) - opening(pb - pa, p0, DP_FLUSH)
    }

    /// Vazão de uma linha a T pelo carretel aberto `x` e pela limitadora.
    fn drain<S: Scalar>(x: S, p: S, pt: S, v: &impl Fn(usize) -> f64) -> S {
        let x_prv = opening(p - pt, v(2), DP_FLUSH);
        let (k1, k2) = (x * k_of(v(1)), x_prv * k_of(v(3)));
        let k = k1 * k2 / (k1 * k1 + k2 * k2 + 1e-30).sqrt();
        let dp = p - pt;
        if dp.value().abs() >= super::DP_LAM { k * dp / dp.abs().sqrt() } else { k * dp / super::DP_LAM.sqrt() }
    }
}

impl Model for FlushValve {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("A", Domain::Hydraulic)
            .port("B", Domain::Hydraulic)
            .port("T", Domain::Hydraulic)
            .param("p0_fv", 2.5e5)
            .param("rT_fv", 0.08 * BAR_MIN2_L2)
            .param("p0_prv", 5e5)
            .param("rT_prv", 0.08 * BAR_MIN2_L2)
            .output("PIC_DV_x")
            .output("PIC_DV_xn")
            .output("PIC_DV_xp")
            .output("PIC_PV_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (pa, pb, pt) = (e.port(0), e.port(1), e.port(2));
        let v = |i| e.param(i);
        let y = Self::spool(pa, pb, v(0));
        let qa = Self::drain(positive(-y), pa, pt, &v);
        let qb = Self::drain(positive(y), pb, pt, &v);
        e.set_flow(0, qa);
        e.set_flow(1, qb);
        e.set_flow(2, -qa - qb);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let (pa, pb, pt) = (v.port(0), v.port(1), v.port(2));
        let y = Self::spool(pa, pb, v.param(0));
        out[0] = y;
        out[1] = (-y).max(0.0);
        out[2] = y.max(0.0);
        let low = if y > 0.0 { pb } else { pa };
        out[3] = if y == 0.0 { 0.0 } else { opening(low - pt, v.param(2), DP_FLUSH) };
    }
}
