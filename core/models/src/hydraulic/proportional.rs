//! Válvulas hidráulicas contínuas (15.12) e solenoides de 2/2 vias (15.11),
//! D132.
//!
//! As contínuas comandadas pelo amplificador proporcional (16.10) leem a
//! corrente relativa `i/i_max` pelos sinais dos rótulos (Y1, Y2 ou S); a
//! válvula de controle com regulação de posição lê a tensão do rótulo
//! analógico S (−10 a 10 V) e o canal S#1 da eletrônica alimentada, como a
//! válvula proporcional pneumática (14.15). As alavancas e o joystick usam
//! os parâmetros de simulação de posição (fração de −1 a 1).

use super::check::{DP_FREE, ball};
use super::restriction::BAR_MIN2_L2;
use super::{k_of, orifice, orifice_k};
use crate::label;
use crate::laws::{clamp, closing, opening, positive};
use crate::timing::TimedSpool;
use sf_system::{Domain, Eval, EventCtx, InitCtx, Model, Phase, Scalar, Spec, VarKind, View};

/// Vazamento de l/(min·bar) em m³/(s·Pa).
const L_MIN_BAR: f64 = 1.0 / 60000.0 / 1e5;

/// Abertura de uma borda com a sobreposição `lap` (15.12): `clamp((x − o)/(1 − o), 0, 1)`.
fn edge_open<S: Scalar>(x: S, lap: f64) -> S {
    clamp((x - lap) * (1.0 / (1.0 - lap).max(1e-6)), 0.0, 1.0)
}

/// Vazão de uma borda aberta `e`: retangular `B·e·√Δp` ou triangular
/// `B·e²·√Δp`, mais o vazamento laminar `G·Δp` da parte fechada.
fn notch<S: Scalar>(e: S, triangular: bool, k: f64, g: f64, dp: S) -> S {
    let w = if triangular { e * e } else { e };
    w * orifice(k, dp) + dp * ((S::cst(1.0) - e) * g)
}

/// Copia os sinais de entrada 0..n para os modos 0..n (correntes relativas).
pub(super) fn read_signals(c: &mut EventCtx<'_>, n: usize) {
    let mut changed = false;
    for k in 0..n {
        let v = c.signal(k);
        if v != c.mode(k) {
            c.set_mode(k, v);
            changed = true;
        }
    }
    if changed {
        c.state_changed();
    }
}

/// Condutância de duas restrições em série: `k₁k₂/√(k₁² + k₂²)`.
fn series<S: Scalar>(k1: S, k2: f64) -> S {
    k1 * k2 / (k1 * k1 + k2 * k2 + 1e-30).sqrt()
}

// ---------------------------------------------------------------------------
// Direcionais 4/3 contínuas

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Continuous43 {
    /// Proporcional com amplificador de dois canais: bobinas Y1 e Y2.
    Proportional,
    /// Controle com regulação de posição integrada: rótulo S de −10 a 10 V.
    Control,
    /// Proporcional com sobreposições separadas nas bordas de P e de T.
    SplitLap,
}

/// Válvula direcional contínua 4/3 (15.12): `x` segue o comando por atraso
/// de primeira ordem; x > 0 abre P→A e B→T, x < 0 P→B e A→T, cada borda com
/// a sobreposição, a forma e o vazamento. Comando: `i_Y1 − i_Y2` (bobinas)
/// ou `U/10 V` (regulação de posição; sem a eletrônica alimentada, centro).
pub struct ContinuousValve43 {
    pub kind: Continuous43,
}

impl ContinuousValve43 {
    fn split(&self) -> bool {
        self.kind == Continuous43::SplitLap
    }

    fn tau(&self) -> f64 {
        if self.kind == Continuous43::Control { 4e-3 } else { 1e-2 }
    }
}

impl Model for ContinuousValve43 {
    fn spec(&self) -> Spec {
        let mut s = Spec::new();
        for n in ["P", "T", "A", "B"] {
            s = s.port(n, Domain::Hydraulic);
        }
        let (r_t, lap, notch, g) = match self.kind {
            Continuous43::Proportional => (3.2, 0.25, 2.0, 0.001),
            Continuous43::Control => (1.4, 0.0, 1.0, 0.00026),
            Continuous43::SplitLap => (0.045, 0.0, 2.0, 0.0016),
        };
        s = match self.kind {
            Continuous43::Control => label::hidden(s.port("S", Domain::Signal), "S", 2).mode("enabled"),
            _ => s.signal_in("Y1").signal_in("Y2").mode("i1").mode("i2"),
        };
        s = s.param("rT", r_t * BAR_MIN2_L2);
        s = if self.split() { s.param("lap_P", lap).param("lap_T", -0.2) } else { s.param("lap", lap) };
        s.param("notchType", notch)
            .param("GLeak", g * L_MIN_BAR)
            .state("x", VarKind::Spool)
            .phase(Phase::Mechanical)
            .output("PIC_x")
            .output("PIC_xn")
            .output("PIC_xp")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let target = if self.kind == Continuous43::Control {
            let u = label::listen(e, 4);
            let _ = label::listen(e, 5);
            if e.mode(0) != 0.0 { clamp(u * 0.1, -1.0, 1.0) } else { S::cst(0.0) }
        } else {
            S::cst((e.mode(0) - e.mode(1)).clamp(-1.0, 1.0))
        };
        let x = e.var(0);
        e.set_res(0, e.var_dot(0) - (target - x) / self.tau());
        let n = usize::from(self.split());
        let k = k_of(e.param(0));
        let (lp, lt) = (e.param(1), e.param(1 + n));
        let tri = e.param(2 + n).round() == 2.0;
        let g = e.param(3 + n);
        let (pp, pt, pa, pb) = (e.port(0), e.port(1), e.port(2), e.port(3));
        let q_pa = notch(edge_open(x, lp), tri, k, g, pp - pa);
        let q_pb = notch(edge_open(-x, lp), tri, k, g, pp - pb);
        let q_at = notch(edge_open(-x, lt), tri, k, g, pa - pt);
        let q_bt = notch(edge_open(x, lt), tri, k, g, pb - pt);
        e.set_flow(0, q_pa + q_pb);
        e.set_flow(1, -(q_at + q_bt));
        e.set_flow(2, q_at - q_pa);
        e.set_flow(3, q_bt - q_pb);
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_var(0, 0.0);
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        if self.kind == Continuous43::Control {
            let on = if c.port(5) >= 0.5 { 1.0 } else { 0.0 };
            if on != c.mode(0) {
                c.set_mode(0, on);
                c.state_changed();
            }
        } else {
            read_signals(c, 2);
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let x = v.var(0);
        out[0] = x;
        out[1] = (-x).max(0.0);
        out[2] = x.max(0.0);
    }
}

/// Estrangulador proporcional (15.12): uma borda A–B aberta pela corrente
/// relativa do amplificador (rótulo S), com atraso de 10 ms.
pub struct ProportionalThrottle;

impl Model for ProportionalThrottle {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("A", Domain::Hydraulic)
            .port("B", Domain::Hydraulic)
            .signal_in("S")
            .mode("i")
            .param("rT", 0.1 * BAR_MIN2_L2)
            .param("lap", 0.0)
            .param("notchType", 2.0)
            .param("GLeak", 0.0)
            .state("x", VarKind::Spool)
            .phase(Phase::Mechanical)
            .output("PIC_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let x = e.var(0);
        e.set_res(0, e.var_dot(0) - (S::cst(e.mode(0).clamp(0.0, 1.0)) - x) / 1e-2);
        let tri = e.param(2).round() == 2.0;
        let q = notch(edge_open(x, e.param(1)), tri, k_of(e.param(0)), e.param(3), e.port(0) - e.port(1));
        e.set_flow(0, q);
        e.set_flow(1, -q);
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_var(0, 0.0);
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        read_signals(c, 1);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = v.var(0);
    }
}

// ---------------------------------------------------------------------------
// Válvulas de pressão proporcionais

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum PropPressure {
    /// Alívio A→B (A, B, S).
    Relief,
    /// Alívio com piloto proporcional; ajuste relativo ao dreno Y (A, B, Y, S).
    ReliefPiloted,
    /// Redutora pilotada B→A; ajuste relativo a X (B, A, X, S).
    ReducerPiloted,
    /// Redutora de 3 vias P→A, escape A→T (P, A, T, S).
    Reducer3Way,
}

/// Válvulas de pressão proporcionais (15.12): pressão de ajuste linear na
/// corrente relativa, `p_start + (p_end − p_start)·i` (a de 3 vias começa em
/// `I_min_rel`), com as leis de abertura de 15.7: alívio
/// `opening(Δp, p_aj, dpEnd)`, redutora `closing(p_A − p_ref, p_aj, dpEnd)`;
/// na de 3 vias o escape A→T abre de `p_aj + p_tr` em `p_reg`. Pilotadas:
/// estágio piloto ideal, vazão do piloto desprezada (Modelo proposto).
pub struct ProportionalPressure {
    pub kind: PropPressure,
}

impl ProportionalPressure {
    /// Pressão de ajuste pela corrente relativa.
    fn set_point(&self, i: f64, p: impl Fn(usize) -> f64) -> f64 {
        let i = i.clamp(0.0, 1.0);
        if self.kind == PropPressure::Reducer3Way {
            let i_min = p(2).clamp(0.0, 0.999);
            p(0) + (p(1) - p(0)) * ((i - i_min) / (1.0 - i_min)).clamp(0.0, 1.0)
        } else {
            p(0) + (p(1) - p(0)) * i
        }
    }

    /// Sinal S: último conector (índice no espaço dos sinais é 0).
    fn n_ports(&self) -> usize {
        if self.kind == PropPressure::Relief { 2 } else { 3 }
    }
}

impl Model for ProportionalPressure {
    fn spec(&self) -> Spec {
        let names: &[&str] = match self.kind {
            PropPressure::Relief => &["A", "B"],
            PropPressure::ReliefPiloted => &["A", "B", "Y"],
            PropPressure::ReducerPiloted => &["B", "A", "X"],
            PropPressure::Reducer3Way => &["P", "A", "T"],
        };
        let mut s = Spec::new();
        for n in names {
            s = s.port(*n, Domain::Hydraulic);
        }
        s = s.signal_in("S").mode("i");
        let r = BAR_MIN2_L2;
        s = match self.kind {
            PropPressure::Relief => s.param("p_start", 0.0).param("p_end", 1e7).param("dpEnd", 2e6).param("rT", 0.1 * r),
            PropPressure::ReliefPiloted => s.param("p_start", 0.0).param("p_end", 1e7).param("dpEnd_main", 2e6).param("rT_main", 0.05 * r),
            PropPressure::ReducerPiloted => s.param("p_start", 0.0).param("p_end", 3e6).param("dpEnd_main", 1e5).param("rT_main", 0.05 * r),
            PropPressure::Reducer3Way => {
                s.param("p_min", 0.0).param("p_max", 1.1e7).param("I_min_rel", 0.1).param("rT", 0.0625 * r).param("p_reg", 2e6).param("p_tr", 4e5)
            }
        };
        let first = if self.kind == PropPressure::Reducer3Way { "p_set" } else { "p0_total" };
        s.phase(Phase::Mechanical).output(first).output("PIC_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let set = self.set_point(e.mode(0), |k| e.param(k));
        let (p0, p1, p2) = (e.port(0), e.port(1), if self.n_ports() == 3 { e.port(2) } else { S::cst(0.0) });
        match self.kind {
            PropPressure::Relief | PropPressure::ReliefPiloted => {
                let reference = if self.kind == PropPressure::Relief { p1 } else { p2 };
                let q = opening(p0 - reference, set, e.param(2)) * orifice(k_of(e.param(3)), p0 - p1);
                e.set_flow(0, q);
                e.set_flow(1, -q);
                if self.kind == PropPressure::ReliefPiloted {
                    e.set_flow(2, S::cst(0.0));
                }
            }
            PropPressure::ReducerPiloted => {
                // B (0) entrada, A (1) saída, X (2) referência.
                let q = closing(p1 - p2, set, e.param(2)) * orifice(k_of(e.param(3)), p0 - p1);
                e.set_flow(0, q);
                e.set_flow(1, -q);
                e.set_flow(2, S::cst(0.0));
            }
            PropPressure::Reducer3Way => {
                // P (0), A (1), T (2).
                let (k, reg, tr) = (k_of(e.param(3)), e.param(4).max(1.0), e.param(5));
                let d = p1 - p2;
                let q_in = closing(d, set, reg) * orifice(k, p0 - p1);
                let q_out = opening(d, set + tr, reg) * orifice(k, p1 - p2);
                e.set_flow(0, q_in);
                e.set_flow(1, q_out - q_in);
                e.set_flow(2, -q_out);
            }
        }
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        read_signals(c, 1);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let set = self.set_point(v.mode(0), |k| v.param(k));
        out[0] = set;
        let (p0, p1) = (v.port(0), v.port(1));
        out[1] = match self.kind {
            PropPressure::Relief => opening(p0 - p1, set, v.param(2)),
            PropPressure::ReliefPiloted => opening(p0 - v.port(2), set, v.param(2)),
            PropPressure::ReducerPiloted => closing(p1 - v.port(2), set, v.param(2)),
            PropPressure::Reducer3Way => {
                let (d, reg) = (p1 - v.port(2), v.param(4).max(1.0));
                closing(d, set, reg) - opening(d, set + v.param(5), reg)
            }
        };
    }
}

// ---------------------------------------------------------------------------
// Solenoides de 2/2 vias

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Solenoid22 {
    /// Normalmente fechada.
    Closed,
    /// Normalmente fechada com retenção em paralelo, livre de C2 para C1.
    ClosedCheck,
    /// Normalmente aberta com retenção em paralelo, livre de C2 para C1.
    OpenCheck,
}

/// Válvula solenoide de 2/2 vias (15.11, Modelo proposto): carretel de duas
/// posições com os atrasos de 14.7, comandado pelo sinal do rótulo Y;
/// `posNoWanted` 1 pede a posição acionada e 2 a de repouso. Nas variantes
/// com retenção, a passagem C2→C1 abre com `opening(p₂ − p₁, p0, dpEnd)`.
/// PIC_x = 1 acionada; posNo = 2 − PIC_x.
pub struct SolenoidValve22 {
    pub kind: Solenoid22,
}

impl SolenoidValve22 {
    const SPOOL: TimedSpool = TimedSpool { base: 0 };

    fn has_check(&self) -> bool {
        self.kind != Solenoid22::Closed
    }

    /// Índice de onDelay.
    fn delays(&self) -> usize {
        if self.has_check() { 5 } else { 2 }
    }
}

impl Model for SolenoidValve22 {
    fn spec(&self) -> Spec {
        let mut s = Spec::new()
            .port("C1", Domain::Hydraulic)
            .port("C2", Domain::Hydraulic)
            .signal_in("Y")
            .param("posNoWanted", 0.0)
            .param("rT", 7.76e-4 * BAR_MIN2_L2);
        if self.has_check() {
            s = s.param("p0", 3.5e5).param("dpEnd", 5e4).param("rT_cv", 5.54e-4 * BAR_MIN2_L2);
        }
        s = s.param("onDelay", 0.02).param("offDelay", 0.03);
        s = TimedSpool::modes(s, "").phase(Phase::Mechanical).time_events().output("PIC_x");
        if self.has_check() { s.output("PIC_CV_x").output("posNo") } else { s.output("posNo") }
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let actuated = e.mode(0) != 0.0;
        let open = if self.kind == Solenoid22::OpenCheck { !actuated } else { actuated };
        let dp = e.port(0) - e.port(1);
        let mut q = if open { orifice(k_of(e.param(1)), dp) } else { S::cst(0.0) };
        if self.has_check() {
            q -= opening(-dp, e.param(2), e.param(3)) * orifice(k_of(e.param(4)), -dp);
        }
        e.set_flow(0, q);
        e.set_flow(1, -q);
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        Self::SPOOL.init(c);
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let cmd = match c.param(0).round() as i64 {
            1 => true,
            2 => false,
            _ => c.signal(0) >= 0.5,
        };
        let d = self.delays();
        let (on, off) = (c.param(d), c.param(d + 1));
        Self::SPOOL.update(c, cmd, on, off);
    }

    fn next_time_event(&self, v: &View<'_>) -> Option<f64> {
        Self::SPOOL.next(v)
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let x = v.mode(0);
        out[0] = x;
        if self.has_check() {
            out[1] = opening(v.port(1) - v.port(0), v.param(2), v.param(3));
            out[2] = 2.0 - x;
        } else {
            out[1] = 2.0 - x;
        }
    }
}

// ---------------------------------------------------------------------------
// Hidráulica móbil: alavanca 6/3, bloco LS e joystick

/// Válvula manual proporcional 6/3 de centro aberto (Modelo proposto): o
/// carretel segue a alavanca `xStep` com constante de tempo `T_2`; o canal
/// de centro aberto P1→T1 fecha com |x|; P2 alimenta A (x > 0) ou B (x < 0)
/// pela retenção de carga em série (`rT_CV`), e a outra via volta a T2.
pub struct HandLever63;

impl HandLever63 {
    // Conectores na ordem do catálogo.
    const A: usize = 0;
    const T1: usize = 1;
    const B: usize = 2;
    const P2: usize = 3;
    const P1: usize = 4;
    const T2: usize = 5;
}

impl Model for HandLever63 {
    fn spec(&self) -> Spec {
        let r = BAR_MIN2_L2;
        let mut s = Spec::new();
        for n in ["A", "T1", "B", "P2", "P1", "T2"] {
            s = s.port(n, Domain::Hydraulic);
        }
        s.param("xStep", 0.0)
            .param("rT_P1_T1", 0.045 * r)
            .param("rT_P2_AB", 0.051 * r)
            .param("rT_T2_AB", 0.0362 * r)
            .param("GLeak", 5e-6 * L_MIN_BAR)
            .param("rT_CV", 0.01 * r)
            .param("T_2", 0.1)
            .state("x", VarKind::Spool)
            .output("PIC_DV_x")
            .output("PIC_DV_xn")
            .output("PIC_DV_xp")
            .output("PIC_CV_x")
            .output("CTRL_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let x = e.var(0);
        let cmd = e.param(0).clamp(-1.0, 1.0);
        e.set_res(0, e.var_dot(0) - (S::cst(cmd) - x) / e.param(6).max(1e-3));
        let (k1, k2, k3, g, kcv) = (k_of(e.param(1)), k_of(e.param(2)), k_of(e.param(3)), e.param(4), k_of(e.param(5)));
        let p = |i: usize| e.port(i);
        let (pa, pt1, pb, pp2, pp1, pt2) = (p(Self::A), p(Self::T1), p(Self::B), p(Self::P2), p(Self::P1), p(Self::T2));
        let (xp, xn) = (positive(x), positive(-x));
        let q_bypass = notch(clamp(S::cst(1.0) - x.abs(), 0.0, 1.0), false, k1, g, pp1 - pt1);
        // P2 → retenção → borda de medição; a retenção não deixa voltar.
        let feed = |w: S, pl: S| orifice_k(series(w * k2, kcv), pp2 - pl) * opening(pp2 - pl, 0.0, DP_FREE) + (pp2 - pl) * g;
        let q_pa = feed(xp, pa);
        let q_pb = feed(xn, pb);
        let q_bt = notch(xp, false, k3, g, pb - pt2);
        let q_at = notch(xn, false, k3, g, pa - pt2);
        e.set_flow(Self::P1, q_bypass);
        e.set_flow(Self::T1, -q_bypass);
        e.set_flow(Self::P2, q_pa + q_pb);
        e.set_flow(Self::A, q_at - q_pa);
        e.set_flow(Self::B, q_bt - q_pb);
        e.set_flow(Self::T2, -(q_at + q_bt));
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_var(0, 0.0);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let x = v.var(0);
        out[0] = x;
        out[1] = (-x).max(0.0);
        out[2] = x.max(0.0);
        let load = if x >= 0.0 { v.port(Self::A) } else { v.port(Self::B) };
        out[3] = if x.abs() > 1e-3 { opening(v.port(Self::P2) - load, 0.0, DP_FREE) } else { 0.0 };
        out[4] = v.param(0).clamp(-1.0, 1.0);
    }
}

/// Bloco de controle Load Sensing de duas seções (Modelo proposto). Cada
/// carretel vai a `xStep + s(C) − s(D)`, com `s(p) = clamp((p − pS_min)/
/// (pS_max − pS_min), 0, 1)` nas pressões de pilotagem relativas; a
/// compensadora individual mantém `p0_pc` na borda de medição (vazão
/// `min(série(k_pc, x·k_PAB)·√Δp, x·k_PAB·√p0_pc)`, sem retorno), e a outra
/// via volta a T. A maior pressão de carga vai ao conector LS pelas
/// alternadoras (`rT_SV`); com o carretel no centro a carga da seção é T.
pub struct MobileBlockLs {
    pub p_atm: f64,
}

/// Saturação rápida do sinal de carga com a posição do carretel.
const LS_GAIN: f64 = 20.0;

impl MobileBlockLs {
    const LS: usize = 0;
    const P: usize = 1;
    const T: usize = 2;
    /// C, D, A, B da seção k a partir de 3 + 4k.
    fn section(k: usize) -> [usize; 4] {
        let b = 3 + 4 * k;
        [b, b + 1, b + 2, b + 3]
    }

    fn pilot<S: Scalar>(&self, p: S, lo: f64, hi: f64) -> S {
        clamp((p - self.p_atm - lo) / (hi - lo).max(1.0), 0.0, 1.0)
    }
}

impl Model for MobileBlockLs {
    fn spec(&self) -> Spec {
        let r = BAR_MIN2_L2;
        let mut s = Spec::new();
        for n in ["LS", "P", "T", "C1", "D1", "A1", "B1", "C2", "D2", "A2", "B2"] {
            s = s.port(n, Domain::Hydraulic);
        }
        s = s
            .param("rT_PAB", 0.1 * r)
            .param("rT_TAB", 0.21 * r)
            .param("pS_min", 2e5)
            .param("pS_max", 1.5e6)
            .param("p0_pc", 1.05e6)
            .param("rT_pc", 0.2 * r)
            .param("rT_SV", 0.08 * r)
            .param("xStepLeft", 0.0)
            .param("xStepRight", 0.0);
        for k in 1..=2 {
            s = s.output(format!("PIC_DV{k}_x")).output(format!("PIC_DV{k}_xn")).output(format!("PIC_DV{k}_xp"));
        }
        s.output("PIC_PV1_x").output("PIC_PV2_x").output("PIC_SV1_x").output("PIC_SV2_x").output("CTRL_xLeft").output("CTRL_xRight")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (k_pab, k_tab, lo, hi, p0_pc, k_pc, k_sv) =
            (k_of(e.param(0)), k_of(e.param(1)), e.param(2), e.param(3), e.param(4), k_of(e.param(5)), k_of(e.param(6)));
        let (pp, pt, pls) = (e.port(Self::P), e.port(Self::T), e.port(Self::LS));
        let mut f: [S; 11] = [S::cst(0.0); 11];
        let mut loads = [S::cst(0.0); 2];
        let mut weights = [[S::cst(0.0); 2]; 2];
        for k in 0..2 {
            let [c, d, a, b] = Self::section(k);
            let (pa, pb) = (e.port(a), e.port(b));
            let x = clamp(self.pilot(e.port(c), lo, hi) - self.pilot(e.port(d), lo, hi) + e.param(7 + k), -1.0, 1.0);
            let (xp, xn) = (positive(x), positive(-x));
            // Compensadora + borda de medição, sem retorno para P.
            let feed = |w: S, pl: S| {
                let full = orifice_k(series(w * k_pab, k_pc), pp - pl);
                let limit = w * (k_pab * p0_pc.sqrt());
                positive(full - positive(full - limit))
            };
            let (q_pa, q_pb) = (feed(xp, pa), feed(xn, pb));
            let q_bt = orifice_k(xp * k_tab, pb - pt);
            let q_at = orifice_k(xn * k_tab, pa - pt);
            f[Self::P] += q_pa + q_pb;
            f[a] += q_at - q_pa;
            f[b] += q_bt - q_pb;
            f[Self::T] -= q_at + q_bt;
            f[c] = S::cst(0.0);
            f[d] = S::cst(0.0);
            let (ea, eb) = (clamp(x * LS_GAIN, 0.0, 1.0), clamp(-x * LS_GAIN, 0.0, 1.0));
            loads[k] = pt + ea * (pa - pt) + eb * (pb - pt);
            weights[k] = [ea, eb];
        }
        // Alternadoras: a maior carga vai a LS; a vazão de LS sai pela via da seção.
        let s1 = ball(loads[0], loads[1]);
        let l_max = loads[1] + positive(loads[0] - loads[1]);
        let q_ls = orifice(k_sv, pls - l_max);
        f[Self::LS] += q_ls;
        for (k, share) in [s1, S::cst(1.0) - s1].into_iter().enumerate() {
            let [_, _, a, b] = Self::section(k);
            let [ea, eb] = weights[k];
            let q = q_ls * share;
            f[a] -= q * ea;
            f[b] -= q * eb;
            f[Self::T] -= q * (S::cst(1.0) - ea - eb);
        }
        for (i, q) in f.into_iter().enumerate() {
            e.set_flow(i, q);
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let (lo, hi, p0_pc) = (v.param(2), v.param(3), v.param(4));
        let (k_pab, k_pc) = (k_of(v.param(0)), k_of(v.param(5)));
        let pp = v.port(Self::P);
        let mut loads = [v.port(Self::T); 2];
        for k in 0..2 {
            let [c, d, a, b] = Self::section(k);
            let x = (self.pilot(v.port(c), lo, hi) - self.pilot(v.port(d), lo, hi) + v.param(7 + k)).clamp(-1.0, 1.0);
            out[3 * k] = x;
            out[3 * k + 1] = (-x).max(0.0);
            out[3 * k + 2] = x.max(0.0);
            let pl = if x > 0.0 {
                v.port(a)
            } else if x < 0.0 {
                v.port(b)
            } else {
                v.port(Self::T)
            };
            loads[k] = pl;
            // Abertura da compensadora que deixa p0_pc na borda de medição.
            let avail = pp - pl;
            out[6 + k] = if x == 0.0 || avail <= 0.0 {
                0.0
            } else if avail <= p0_pc {
                1.0
            } else {
                (x.abs() * k_pab * p0_pc.sqrt() / ((avail - p0_pc).sqrt() * k_pc)).clamp(0.0, 1.0)
            };
            out[10 + k] = v.param(7 + k).clamp(-1.0, 1.0);
        }
        let s1 = ball(loads[0], loads[1]);
        out[8] = s1;
        out[9] = 1.0 - s1;
    }
}

/// Joystick de pilotagem 2×2 canais (Modelo proposto): quatro redutoras de
/// 3 vias de P para X11/X12 (alavanca esquerda +/−) e X21/X22 (direita),
/// com ajuste `pMax·max(±pos, 0)` relativo a T, faixa de 0,05 MPa e
/// R_H de 1 bar·min²/l² por borda. As saídas `adjustment…Ani…` animam as
/// alavancas: posição, parte positiva, marca positiva, parte negativa,
/// marca negativa.
pub struct PilotJoystick;

const JOY_DP: f64 = 5e4;
const JOY_RT: f64 = BAR_MIN2_L2;

impl PilotJoystick {
    /// Ajuste de cada canal X11, X12, X21, X22.
    fn set_points(p: impl Fn(usize) -> f64) -> [f64; 4] {
        let (l, r, p_max) = (p(0).clamp(-1.0, 1.0), p(1).clamp(-1.0, 1.0), p(2));
        [p_max * l.max(0.0), p_max * (-l).max(0.0), p_max * r.max(0.0), p_max * (-r).max(0.0)]
    }
}

impl Model for PilotJoystick {
    fn spec(&self) -> Spec {
        let mut s = Spec::new();
        for n in ["P", "T", "X11", "X12", "X21", "X22"] {
            s = s.port(n, Domain::Hydraulic);
        }
        s = s.param("adjustmentLeft", 0.0).param("adjustmentRight", 0.0).param("pMax", 1.5e6);
        for (side, n) in [("Left", "1"), ("Right", "2")] {
            for suffix in ["", "1", "11", "2", "21"] {
                s = s.output(format!("adjustment{side}Ani{n}{suffix}"));
            }
        }
        s.output("PIC_PV1_x").output("PIC_PV2_x").output("PIC_PV3_x").output("PIC_PV4_x").output("PIC_CV_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let set = Self::set_points(|k| e.param(k));
        let (pp, pt) = (e.port(0), e.port(1));
        let k = k_of(JOY_RT);
        let (mut fp, mut ft) = (S::cst(0.0), S::cst(0.0));
        for (j, sp) in set.into_iter().enumerate() {
            let px = e.port(2 + j);
            let d = px - pt;
            let q_in = closing(d, sp, JOY_DP) * orifice(k, pp - px);
            let q_out = opening(d, sp, JOY_DP) * orifice(k, px - pt);
            e.set_flow(2 + j, q_out - q_in);
            fp += q_in;
            ft -= q_out;
        }
        e.set_flow(0, fp);
        e.set_flow(1, ft);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        for (i, pos) in [v.param(0), v.param(1)].into_iter().enumerate() {
            let pos = pos.clamp(-1.0, 1.0);
            let o = &mut out[5 * i..5 * i + 5];
            o[0] = pos;
            o[1] = pos.max(0.0);
            o[2] = if pos > 0.0 { 1.0 } else { 0.0 };
            o[3] = (-pos).max(0.0);
            o[4] = if pos < 0.0 { 1.0 } else { 0.0 };
        }
        let set = Self::set_points(|k| v.param(k));
        let pt = v.port(1);
        for (j, sp) in set.into_iter().enumerate() {
            let d = v.port(2 + j) - pt;
            out[10 + j] = closing(d, sp, JOY_DP) - opening(d, sp, JOY_DP);
        }
        out[14] = opening(v.port(0) - pt, 0.0, DP_FREE);
    }
}
