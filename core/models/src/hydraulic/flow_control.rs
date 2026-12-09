//! Válvulas de controle de fluxo com compensação (15.8).
//!
//! Duas vias: compensador a montante (fecha) em série com o orifício de
//! medição `R_m = p0/q0²`; o compensador mantém `p2 − p3` em p0, e a vazão
//! fica em q0. A pressão entre os dois é uma variável algébrica (balanço de
//! vazões). No sentido inverso o compensador fica aberto.
//!
//! Três vias: orifício de medição A→B e compensador A→C que abre com
//! `(p_A − p_B) − p0`: o excesso vai para C.

use super::restriction::{BAR_MIN2_L2, TP, TQ};
use super::{C_CHAMBER, k_of, orifice, orifice_k};
use crate::fault::{self, ERROR_MODE, check_opening};
use crate::hydraulic::check::DP_FREE;
use crate::laws::{clamp, closing, opening};
use sf_system::{Domain, Eval, InitCtx, Model, Scalar, Spec, VarKind, View};

/// Condutância do orifício de medição: `R_m = p0/q0²` ⇒ `k = q0/√p0`.
fn metering(q0: f64, p0: f64) -> f64 {
    q0.max(0.0) / p0.max(1.0).sqrt()
}

/// Duas vias, com ou sem retenção de retorno livre (2Way02).
pub struct FlowControl2Way {
    pub p_atm: f64,
    /// Retenção em paralelo, livre da saída para a entrada (parâmetro `rT_cv`).
    pub check: bool,
}

impl FlowControl2Way {
    const Q0: usize = 0;
    const P0: usize = 1;
    const DP_END: usize = 2;
    const RT: usize = 3;
    const RT_CV: usize = 4;

    /// Abertura do compensador; no sentido inverso, aberto.
    fn compensator<S: Scalar>(&self, p_in: S, p_mid: S, p_out: S, v: &impl Fn(usize) -> f64) -> S {
        if p_in.value() >= p_out.value() { closing(p_mid - p_out, v(Self::P0), v(Self::DP_END)) } else { S::cst(1.0) }
    }
}

impl Model for FlowControl2Way {
    fn spec(&self) -> Spec {
        let s = if self.check {
            Spec::new()
                .port("A", Domain::Hydraulic)
                .port("B", Domain::Hydraulic)
                .param("q0", 1.0 / 60_000.0)
                .param("p0", 4.5e5)
                .param("dpEnd", 5e4)
                .param("rT", 0.4 * BAR_MIN2_L2)
                .param("rT_cv", 0.08 * BAR_MIN2_L2)
        } else {
            Spec::new()
                .port("P", Domain::Hydraulic)
                .port("A", Domain::Hydraulic)
                .param("q0", 1.0 / 60_000.0)
                .param("p0", 6e5)
                .param("dpEnd", 5e4)
                .param("rT", 0.3 * BAR_MIN2_L2)
        };
        let s = s.param("tq", TQ).param("tp", TP).param(ERROR_MODE, 0.0).algebraic("p_mid", VarKind::Pressure);
        if self.check { s.output("PIC_x") } else { s }
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (p_in, p_out, p_mid) = (e.port(0), e.port(1), e.var(0));
        let rt_cv = if self.check { e.param(Self::RT_CV) } else { 0.0 };
        let par = [e.param(Self::Q0), e.param(Self::P0), e.param(Self::DP_END), e.param(Self::RT), rt_cv];
        let v = |i: usize| par[i];
        // Falhas (11.1): sem retenção, 1 compensador sem função; com retenção, 1 e 2
        // na retenção e 3 compensador sem função (x = 1 sempre, 15.8).
        let case = fault::case(e.param(if self.check { 7 } else { 6 }));
        let dead = case == if self.check { 3 } else { 1 };
        let x = if dead { S::cst(1.0) } else { self.compensator(p_in, p_mid, p_out, &v) };
        let q_c = x * orifice(k_of(v(Self::RT)), p_in - p_mid);
        let q_m = orifice(metering(v(Self::Q0), v(Self::P0)), p_mid - p_out);
        e.set_res(0, q_c - q_m);
        let mut q = q_c;
        if self.check {
            let dp = p_out - p_in;
            q -= check_opening(if case <= 2 { f64::from(case) } else { 0.0 }, opening(dp, 0.0, DP_FREE)) * orifice(k_of(v(Self::RT_CV)), dp);
        }
        e.set_flow(0, q);
        e.set_flow(1, -q);
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_var(0, self.p_atm);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        if self.check {
            out[0] = self.compensator(v.port(0), v.var(0), v.port(1), &|i| v.param(i));
        }
    }
}

/// Três vias (FlowControlValve3Way01): A entrada, B saída regulada, C excesso.
pub struct FlowControl3Way;

impl Model for FlowControl3Way {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("A", Domain::Hydraulic)
            .port("B", Domain::Hydraulic)
            .port("C", Domain::Hydraulic)
            .param("q0", 1.0 / 60_000.0)
            .param("p0", 5e5)
            .param("dpEnd", 5e4)
            .param("rT", 0.4 * BAR_MIN2_L2)
            .param("tq", TQ)
            .param("tp", TP)
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (pa, pb, pc) = (e.port(0), e.port(1), e.port(2));
        let q_m = orifice(metering(e.param(0), e.param(1)), pa - pb);
        let q_c = opening(pa - pb, e.param(1), e.param(2)) * orifice(k_of(e.param(3)), pa - pc);
        e.set_flow(0, q_m + q_c);
        e.set_flow(1, -q_m);
        e.set_flow(2, -q_c);
    }
}

/// Constante de tempo do carretel sem mola da divisora-combinadora e ganho
/// do retorno dos batentes (Modelo proposto).
const SPOOL_T: f64 = 0.01;
const SPOOL_RETURN: f64 = 100.0;
/// Diferença de pressão (P contra os nós de medição) em que o sentido do
/// carretel passa de dividir a combinar (Modelo proposto).
const DP_DIRECTION: f64 = 1e3;
/// Trecho final do curso do carretel em que abrem as válvulas de fim de curso.
const SYNC_BAND: f64 = 0.01;

/// Faixa do carretel da divisora simples (15.8).
const DP_DIVIDER: f64 = 1e4;

/// Divisora de fluxo (A, B, P; 15.8): orifícios iguais de P para os nós 1 e
/// 2 e um carretel com duas bordas, `k_A = k_pc·clamp(0,5 + (p1 − p2)/(2·Δp_s), 0, 1)`
/// e `k_B` com o sinal trocado, que se move até p1 = p2.
pub struct FlowDivider {
    pub p_atm: f64,
}

impl Model for FlowDivider {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("A", Domain::Hydraulic)
            .port("B", Domain::Hydraulic)
            .port("P", Domain::Hydraulic)
            .param("rT_pc", 0.375 * BAR_MIN2_L2)
            .param("rT_or", 0.537 * BAR_MIN2_L2)
            .algebraic("p1", VarKind::Pressure)
            .algebraic("p2", VarKind::Pressure)
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (pa, pb, pp, p1, p2) = (e.port(0), e.port(1), e.port(2), e.var(0), e.var(1));
        let (k_pc, k_or) = (k_of(e.param(0)), k_of(e.param(1)));
        let u = (p1 - p2) / (2.0 * DP_DIVIDER);
        let q_a = orifice_k(clamp(u + 0.5, 0.0, 1.0) * k_pc, p1 - pa);
        let q_b = orifice_k(clamp(-u + 0.5, 0.0, 1.0) * k_pc, p2 - pb);
        let (q1, q2) = (orifice(k_or, pp - p1), orifice(k_or, pp - p2));
        e.set_res(0, q1 - q_a);
        e.set_res(1, q2 - q_b);
        e.set_flow(0, -q_a);
        e.set_flow(1, -q_b);
        e.set_flow(2, q1 + q2);
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_var(0, self.p_atm);
        c.set_var(1, self.p_atm);
    }
}

/// Divisora-combinadora (A, B, P; 15.8, Modelo proposto): orifícios de
/// medição na relação `r` (`k_1 = 2r/(1 + r)·k`, `k_2 = 2/(1 + r)·k`), bordas
/// do carretel `k·clamp(0,5 ± s, 0, 1)` e vazamento laminar A–B. O carretel
/// não tem mola: anda com `T_S·ṡ = d·(p1 − p2)/(2·dpEnd)` até p1 = p2, com
/// `d` de +1 (dividindo de P) a −1 (combinando para P) numa faixa de 1 kPa,
/// e retorno rápido quando passa dos batentes (±0,5). A de sincronização acrescenta as válvulas de fim de curso:
/// passagens P–A e P–B que abrem com o carretel no batente que fecha o
/// ramo (último 1 % do curso), para esse ramo chegar ao fim quando o outro
/// para.
pub struct DividerCombiner {
    pub p_atm: f64,
    pub sync: bool,
}

impl Model for DividerCombiner {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("A", Domain::Hydraulic)
            .port("B", Domain::Hydraulic)
            .port("P", Domain::Hydraulic)
            .param("rT", 0.01 * BAR_MIN2_L2)
            .param("GLeak", 0.0)
            .param("r", 1.0)
            .param("dpEnd", 2.5e4)
            .state("s", VarKind::Spool)
            .state("p1", VarKind::Pressure)
            .state("p2", VarKind::Pressure)
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (pa, pb, pp, s, p1, p2) = (e.port(0), e.port(1), e.port(2), e.var(0), e.var(1), e.var(2));
        let (k, g, r, dp) = (k_of(e.param(0)), e.param(1), e.param(2).max(1e-3), e.param(3).max(1.0));
        // Sentido suave: +1 dividindo de P, −1 combinando para P, 0 parado.
        let dir = clamp((pp * 2.0 - p1 - p2) / (2.0 * DP_DIRECTION), -1.0, 1.0);
        let u = (p1 - p2) * dir / (2.0 * dp);
        e.set_res(0, e.var_dot(0) * SPOOL_T - u + (s - clamp(s, -0.5, 0.5)) * SPOOL_RETURN);
        let q_a = orifice_k(clamp(s + 0.5, 0.0, 1.0) * k, p1 - pa);
        let q_b = orifice_k(clamp(-s + 0.5, 0.0, 1.0) * k, p2 - pb);
        let q1 = orifice(k * 2.0 * r / (1.0 + r), pp - p1);
        let q2 = orifice(k * 2.0 / (1.0 + r), pp - p2);
        e.set_res(1, e.var_dot(1) * C_CHAMBER - (q1 - q_a));
        e.set_res(2, e.var_dot(2) * C_CHAMBER - (q2 - q_b));
        let leak = (pa - pb) * g;
        let (mut s_a, mut s_b) = (S::cst(0.0), S::cst(0.0));
        if self.sync {
            s_a = opening(-s, 0.5 - SYNC_BAND, SYNC_BAND) * orifice(k, pp - pa);
            s_b = opening(s, 0.5 - SYNC_BAND, SYNC_BAND) * orifice(k, pp - pb);
        }
        e.set_flow(0, -q_a + leak - s_a);
        e.set_flow(1, -q_b - leak - s_b);
        e.set_flow(2, q1 + q2 + s_a + s_b);
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_var(0, 0.0);
        c.set_var(1, self.p_atm);
        c.set_var(2, self.p_atm);
    }
}
