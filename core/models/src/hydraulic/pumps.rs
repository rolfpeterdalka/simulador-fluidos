//! Bombas e unidades de alimentação fora do núcleo mínimo (15.4, 15.5,
//! D134, Modelo proposto): acumulador com bloco de segurança, grupos Load
//! Sensing, bomba de óleo de dois estágios, bomba de pistão pneumática,
//! bloco de bomba, bomba/motor reversível, bomba proporcional, bomba de
//! retorno dupla, direção hidráulica e bombas de palhetas compensadas.
//!
//! Bombas: `q = ε·n·V/(2π)` de sucção para pressão, com a redução perto da
//! pressão máxima do grupo simplificado (15.4) e o enchimento pela sucção.

use super::accumulator::G_INLET;
use super::restriction::BAR_MIN2_L2;
use super::supply::{G_TANK, suction_fill};
use super::{C_CHAMBER, k_of, orifice, orifice_k, regulation_band};
use crate::hydraulic::check::DP_FREE;
use crate::hydraulic::proportional::read_signals;
use crate::laws::{clamp, opening, positive};
use sf_system::{Domain, Eval, EventCtx, InitCtx, Model, Phase, Scalar, Spec, VarKind, View};
use std::f64::consts::PI;

/// Vazão geométrica `n·V/(2π)` (≥ 0).
fn geometric(n: f64, v: f64) -> f64 {
    (n * v / (2.0 * PI)).max(0.0)
}

/// Fator da redução perto da pressão máxima (15.4).
fn limit<S: Scalar>(p_rel: S, p_max: f64) -> S {
    clamp((-p_rel + p_max) / regulation_band(p_max), 0.0, 1.0)
}

/// Válvula de alívio de `p_rel` (relativa à saída): (abertura, vazão).
fn relief<S: Scalar>(dp: S, p0: f64, dp_end: f64, k: f64) -> (S, S) {
    let x = opening(dp, p0, dp_end);
    (x, orifice_k(x * k, dp))
}

/// Tanque interno nos conectores `ports`.
fn tanks<S: Scalar>(e: &mut Eval<'_, S>, ports: std::ops::Range<usize>, p_atm: f64) {
    for i in ports {
        let q = (e.port(i) - p_atm) * G_TANK;
        e.set_flow(i, q);
    }
}

// ---------------------------------------------------------------------------
// Acumulador com bloco de segurança

/// Resistência das válvulas de esfera do bloco: 0,01 bar·min²/l².
const R_BALL: f64 = 0.01 * BAR_MIN2_L2;
/// Válvula de segurança: R_H 0,05 bar·min²/l², faixa 10 bar.
const R_SAFETY: f64 = 0.05 * BAR_MIN2_L2;
const DP_SAFETY: f64 = 1e6;
/// Volume interno do bloco: 10 cm³.
const C_BLOCK: f64 = 10.0 * C_CHAMBER;
/// Expoente politrópico do gás do acumulador (como 15.5).
const GAS_N: f64 = 1.4;

/// Acumulador de diafragma com bloco de segurança (15.5, D134): o
/// acumulador de 15.5 num bloco com válvula de esfera de três posições
/// (`x`: 1 descarga para T com P bloqueado, 2 operação com P aberto, 3 tudo
/// bloqueado) e válvula de segurança do bloco para T em `p0_prv`. A pressão
/// do bloco é um estado (10 cm³).
pub struct AccumulatorBlock {
    pub p_atm: f64,
    /// Variante FS4: conectores na ordem T, P.
    pub fs4: bool,
}

impl AccumulatorBlock {
    const X: usize = 0;
    const P0_PRV: usize = 1;
    const P0: usize = 2;
    const V0: usize = 3;
    const EMPTY: usize = 0;

    fn ports(&self) -> (usize, usize) {
        if self.fs4 { (1, 0) } else { (0, 1) }
    }

    fn gas<S: Scalar>(&self, vf: S, p: &impl Fn(usize) -> f64) -> S {
        let v0 = p(Self::V0).max(1e-9);
        let pre = p(Self::P0).max(0.0) + self.p_atm;
        (S::cst(v0) / (-vf.min(S::cst(0.999 * v0)) + v0)).powf(GAS_N) * pre
    }

    /// (P → bloco, bloco → T pela esfera, abertura e vazão da segurança).
    fn flows<S: Scalar>(&self, p: &impl Fn(usize) -> f64, pp: S, pt: S, pi: S) -> (S, S, S, S) {
        let sel = p(Self::X).round();
        let k = k_of(R_BALL);
        let q_p = if sel == 2.0 { orifice(k, pp - pi) } else { S::cst(0.0) };
        let q_t = if sel == 1.0 { orifice(k, pi - pt) } else { S::cst(0.0) };
        let (x, q_r) = relief(pi - pt, p(Self::P0_PRV), DP_SAFETY, k_of(R_SAFETY));
        (q_p, q_t, x, q_r)
    }
}

impl Model for AccumulatorBlock {
    fn spec(&self) -> Spec {
        let s = if self.fs4 {
            Spec::new().port("T", Domain::Hydraulic).port("P", Domain::Hydraulic)
        } else {
            Spec::new().port("P", Domain::Hydraulic).port("T", Domain::Hydraulic)
        };
        s.state("p_block", VarKind::Pressure)
            .state("Vf", VarKind::Generic)
            .param("x", 2.0)
            .param("p0_prv", 8e6)
            .param("p0_accu", 1e6)
            .param("V0", 3.2e-4)
            .mode("empty")
            .roots(2)
            .phase(Phase::Mechanical)
            .output("p")
            .output("Vf")
            .output("PIC_DV_x")
            .output("PIC_PV_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (ip, it) = self.ports();
        let (pi, vf) = (e.var(0), e.var(1));
        let values: Vec<f64> = (0..4).map(|i| e.param(i)).collect();
        let p = |i: usize| values[i];
        let (q_p, q_t, _, q_r) = self.flows(&p, e.port(ip), e.port(it), pi);
        let q_a = if e.mode(Self::EMPTY) != 0.0 { S::cst(0.0) } else { (pi - self.gas(vf, &p)) * G_INLET };
        e.set_res(0, e.var_dot(0) * C_BLOCK - (q_p - q_t - q_r - q_a));
        e.set_res(1, e.var_dot(1) - q_a);
        e.set_flow(ip, q_p);
        e.set_flow(it, -(q_t + q_r));
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_var(0, self.p_atm);
        c.set_var(1, 0.0);
        c.set_mode(Self::EMPTY, 1.0);
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        let empty = v.mode(Self::EMPTY) != 0.0;
        g[0] = if empty { v.var(0) - self.p_atm - v.param(Self::P0) } else { -1.0 };
        g[1] = if empty { 1.0 } else { v.var(1) + 1e-12 };
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        // A raiz cai exatamente na pré-carga: a comparação inclui a igualdade.
        let p_rel = c.var(0) - self.p_atm;
        let p0 = c.param(Self::P0);
        if c.mode(Self::EMPTY) != 0.0 {
            if p_rel >= p0 {
                c.set_mode(Self::EMPTY, 0.0);
                c.state_changed();
            }
        } else if c.var(1) <= 0.0 && p_rel < p0 {
            c.set_mode(Self::EMPTY, 1.0);
            c.reset_var(1, 0.0);
            c.state_changed();
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let (ip, it) = self.ports();
        let p = |i| v.param(i);
        let (_, _, x, _) = self.flows(&p, v.port(ip), v.port(it), v.var(0));
        out[0] = v.var(0) - self.p_atm;
        out[1] = v.var(1);
        out[2] = (p(Self::X).round().clamp(1.0, 3.0) - 1.0) / 2.0;
        out[3] = x;
    }
}

// ---------------------------------------------------------------------------
// Grupos de acionamento Load Sensing

/// Sangria do sinal LS do grupo 2 (como `rT_LS` do grupo 1): 2400 bar·min²/l².
const R_LS_BLEED: f64 = 2400.0;

/// Grupo de acionamento com bomba variável Load Sensing (P1) e bomba fixa
/// (P2), tanque interno nos conectores T1..T6 (15.4, D134). O regulador LS
/// leva o deslocamento a `ε* = clamp((p_LS + p0 + Δ − p1)/Δ, 0, 1)`, com a
/// faixa Δ (`dpEnd` em bar no grupo 1, `p_reg` no 2), por um atraso de
/// primeira ordem `T_PT1`; o conector LS sangra para o tanque por `rT_LS`.
/// Grupo 1: válvulas de alívio nas duas saídas. Grupo 2: corte de pressão da
/// bomba variável em `pMax` (`clamp((pMax − p1)/p_reg, 0, 1)`) e alívio só na
/// fixa. Os parâmetros sem unidade do catálogo ficam nas unidades de exibição:
/// R_H em bar·min²/l² e faixas em bar.
pub struct LsPowerPack {
    pub p_atm: f64,
    pub v2: bool,
}

/// Índices dos parâmetros por variante.
struct LsIdx {
    rpm: usize,
    v_vp: usize,
    v_fp: usize,
    gl_vp: usize,
    gl_fp: usize,
    p0: usize,
    tau: usize,
}

impl LsPowerPack {
    fn idx(&self) -> LsIdx {
        if self.v2 {
            LsIdx { rpm: 0, v_vp: 1, gl_vp: 2, v_fp: 3, gl_fp: 4, p0: 5, tau: 11 }
        } else {
            LsIdx { rpm: 0, v_vp: 3, v_fp: 4, p0: 5, gl_vp: 6, gl_fp: 7, tau: 14 }
        }
    }

    /// (ε* do LS, ε* do corte de pressão).
    fn targets<S: Scalar>(&self, p: &impl Fn(usize) -> f64, p1: S, pls: S) -> (S, S) {
        let i = self.idx();
        let band = if self.v2 { p(7).max(1e3) } else { (p(8) * 1e5).max(1e3) };
        let ls = clamp((pls + p(i.p0) + band - p1) / band, 0.0, 1.0);
        let cut = if self.v2 { clamp((-p1 + p(6)) / p(7).max(1e3), 0.0, 1.0) } else { S::cst(1.0) };
        (ls, cut)
    }

    /// Válvulas de alívio: (P1, P2), cada uma (abertura, vazão).
    fn reliefs<S: Scalar>(&self, p: &impl Fn(usize) -> f64, p1: S, p2: S) -> ((S, S), (S, S)) {
        let rv = |dp: S, p0: f64, rt: f64, dp_end: f64| relief(dp, p0, dp_end * 1e5, k_of(rt * BAR_MIN2_L2));
        if self.v2 { ((S::cst(0.0), S::cst(0.0)), rv(p2, p(8), p(9), p(10))) } else { (rv(p1, p(1), p(12), p(13)), rv(p2, p(2), p(10), p(11))) }
    }

    fn pumps<S: Scalar>(&self, p: &impl Fn(usize) -> f64, eps: S, p1: S, p2: S) -> (S, S) {
        let i = self.idx();
        let n = p(i.rpm);
        (eps * geometric(n, p(i.v_vp)) - p1 * p(i.gl_vp), S::cst(geometric(n, p(i.v_fp))) - p2 * p(i.gl_fp))
    }

    fn n_params(&self) -> usize {
        if self.v2 { 12 } else { 15 }
    }
}

impl Model for LsPowerPack {
    fn spec(&self) -> Spec {
        let mut s = Spec::new().port("LS", Domain::Hydraulic).port("P1", Domain::Hydraulic).port("P2", Domain::Hydraulic);
        for k in 1..=6 {
            s = s.port(format!("T{k}"), Domain::Hydraulic);
        }
        s = s.state("eps", VarKind::Generic);
        let rpm = |n: f64| n * 2.0 * PI / 60.0;
        let lpm_bar = 1.0 / 60_000.0 / 1e5;
        s = if self.v2 {
            s.param("rpm", rpm(950.0))
                .param("displacementVP", 5.3684e-6)
                .param("GL_VP", 0.0075 * lpm_bar)
                .param("displacementFP", 4.7368e-6)
                .param("GL_FP", 0.01375 * lpm_bar)
                .param("p0", 1.05e6)
                .param("pMax", 6e6)
                .param("p_reg", 1e5)
                .param("p0_prv", 5e6)
                .param("rT_prv", 0.08)
                .param("dpEnd_prv", 35.0)
                .param("T_PT1", 0.02)
        } else {
            s.param("rpm", rpm(910.0))
                .param("p0_prvLS", 5e6)
                .param("p0_prvFixed", 5e6)
                .param("displacementVP", 5.6044e-6)
                .param("displacementFP", 4.5055e-6)
                .param("p0", 1.17e6)
                .param("GL_VP", 0.028333 * lpm_bar)
                .param("GL_FP", 0.003333 * lpm_bar)
                .param("dpEnd", 0.8)
                .param("rT_LS", 2400.0)
                .param("rT_prvFixed", 0.08)
                .param("dpEnd_prvFixed", 35.0)
                .param("rT_prvLS", 0.08)
                .param("dpEnd_prvLS", 35.0)
                .param("T_PT1", 0.02)
        };
        s = if self.v2 {
            s.output("PIC_PV2_x").output("PIC_DV_x").output("PIC_DV2_x").output("PIC_CYL_x")
        } else {
            s.output("PIC_PV1_x").output("PIC_PV2_x").output("PIC_DV_x").output("PIC_PUMP1_x")
        };
        s.output("p1").output("p2").output("q1").output("q2")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let values: Vec<f64> = (0..self.n_params()).map(|i| e.param(i)).collect();
        let p = |i: usize| values[i];
        let atm = self.p_atm;
        let (pls, p1, p2) = (e.port(0) - atm, e.port(1) - atm, e.port(2) - atm);
        let eps = e.var(0);
        let (ls, cut) = self.targets(&p, p1, pls);
        let tau = p(self.idx().tau).max(1e-4);
        e.set_res(0, e.var_dot(0) * tau - (ls.min(cut) - eps));
        let ((_, q_r1), (_, q_r2)) = self.reliefs(&p, p1, p2);
        let (q1, q2) = self.pumps(&p, eps, p1, p2);
        let r_ls = if self.v2 { R_LS_BLEED } else { p(9) };
        e.set_flow(0, orifice(k_of(r_ls * BAR_MIN2_L2), pls));
        e.set_flow(1, q_r1 - q1);
        e.set_flow(2, q_r2 - q2);
        tanks(e, 3..9, atm);
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_var(0, 1.0);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let p = |i| v.param(i);
        let atm = self.p_atm;
        let (pls, p1, p2) = (v.port(0) - atm, v.port(1) - atm, v.port(2) - atm);
        let (ls, cut) = self.targets(&p, p1, pls);
        let ((x1, _), (x2, _)) = self.reliefs(&p, p1, p2);
        let eps = v.var(0);
        let (q1, q2) = self.pumps(&p, eps, p1, p2);
        let head = if self.v2 { [x2, 1.0 - ls, 1.0 - cut, eps] } else { [x1, x2, 1.0 - ls, eps] };
        out[..4].copy_from_slice(&head);
        out[4..8].copy_from_slice(&[p1, p2, q1, q2]);
    }
}

// ---------------------------------------------------------------------------
// Bomba de óleo de dois estágios

/// Deslocamento máximo da bomba de óleo: 20 cm³/volta.
const OIL_V: f64 = 20e-6;
/// Pressão equivalente da mola do anel de regulação: 4 bar; faixa 0,5 bar.
const OIL_SPRING: f64 = 4e5;
const OIL_BAND: f64 = 5e4;
/// Vazamento interno para RD: 0,01 l/(min·bar).
const OIL_LEAK: f64 = 0.01 / 60_000.0 / 1e5;
/// Atraso do anel de regulação: 20 ms.
const OIL_TAU: f64 = 0.02;

/// Bomba de óleo de palhetas de dois estágios (D134, Modelo proposto):
/// aspira de T e entrega em P com `n = rpm_in`; o anel de regulação reduz o
/// deslocamento quando a pressão das câmaras de controle C1 e C2 (soma)
/// passa a mola de 4 bar: com só C1 na galeria, a pressão fica em 4 bar;
/// com C1 e C2, em 2 bar. C1 e C2 só medem a pressão; o vazamento interno
/// vai para RD.
pub struct OilPump2Stage {
    pub p_atm: f64,
}

impl OilPump2Stage {
    fn target<S: Scalar>(&self, c1: S, c2: S) -> S {
        clamp((-(c1 + c2 - self.p_atm * 2.0) + OIL_SPRING + OIL_BAND) / OIL_BAND, 0.0, 1.0)
    }
}

impl Model for OilPump2Stage {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("T", Domain::Hydraulic)
            .port("P", Domain::Hydraulic)
            .port("C1", Domain::Hydraulic)
            .port("C2", Domain::Hydraulic)
            .port("RD", Domain::Hydraulic)
            .state("x", VarKind::Generic)
            .state("phi", VarKind::Angle)
            .param("rpm_in", 0.0)
            .output("rpm")
            .output("PIC_x")
            .output("PIC_phi")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let n = e.param(0);
        let x = e.var(0);
        let target = self.target(e.port(2), e.port(3));
        e.set_res(0, e.var_dot(0) * OIL_TAU - (target - x));
        e.set_res(1, e.var_dot(1) - n);
        let fill = suction_fill(e.port(0) - self.p_atm);
        let q = x * fill * geometric(n, OIL_V);
        let leak = (e.port(1) - e.port(4)) * OIL_LEAK;
        e.set_flow(0, q);
        e.set_flow(1, leak - q);
        e.set_flow(2, S::cst(0.0));
        e.set_flow(3, S::cst(0.0));
        e.set_flow(4, -leak);
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_var(0, 1.0);
        c.set_var(1, 0.0);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = v.param(0);
        out[1] = v.var(0);
        out[2] = v.var(1);
    }
}

// ---------------------------------------------------------------------------
// Bomba de pistão pneumática

/// Velocidade máxima do êmbolo (0,2 m/s) e faixa de pressão em que a
/// velocidade cai a zero (10 bar no óleo).
const PP_V_MAX: f64 = 0.2;
const PP_BAND: f64 = 1e6;
/// Ar: constante do gás e temperatura de referência para a massa específica.
const R_AIR: f64 = crate::constants::R_AIR;
const T0: f64 = crate::constants::T0;
/// Alívio depois da ruptura: P2 descarrega em S por 0,01 bar·min²/l².
const R_BURST: f64 = 0.01 * BAR_MIN2_L2;

/// Bomba de pistão acionada a ar, oscilante (D134, Modelo proposto): o ar
/// de P1 empurra o êmbolo de ar (área `ratio_1_to` vezes a do êmbolo de
/// óleo, `a = V_max/xMax`) no curso de pressão, que entrega óleo em P2 com
/// velocidade `v_max·clamp((ratio·p1 − p2)/10 bar, 0, 1)`; no retorno o ar
/// sai por P4 e o óleo entra por S. O curso vai até
/// `xMax_restricted_rel·xMax`. Acima de `p_burst` em P2 a linha rompe
/// (`isBurst`, até reiniciar) e P2 descarrega em S.
pub struct AirPistonPump {
    pub p_atm: f64,
}

impl AirPistonPump {
    const REL: usize = 0;
    const V: usize = 1;
    const RATIO: usize = 2;
    const P_BURST: usize = 3;
    const X_MAX: usize = 4;
    const DIR: usize = 0;
    const BURST: usize = 1;

    fn stroke(p: &impl Fn(usize) -> f64) -> f64 {
        (p(Self::REL).clamp(1e-3, 1.0) * p(Self::X_MAX)).max(1e-5)
    }

    /// Velocidade do êmbolo (> 0 no curso de pressão).
    fn speed<S: Scalar>(&self, p: &impl Fn(usize) -> f64, fwd: bool, p1: S, p2: S) -> S {
        let air = p1 - self.p_atm;
        if fwd { clamp((air * p(Self::RATIO) - (p2 - self.p_atm)) / PP_BAND, 0.0, 1.0) * PP_V_MAX } else { clamp(air / 1e5, 0.0, 1.0) * -PP_V_MAX }
    }
}

impl Model for AirPistonPump {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("P1", Domain::Pneumatic)
            .port("P4", Domain::Pneumatic)
            .port("S", Domain::Hydraulic)
            .port("P2", Domain::Hydraulic)
            .state("y", VarKind::Position)
            .param("xMax_restricted_rel", 1.0)
            .param("V_max", 5e-7)
            .param("ratio_1_to", 28.0)
            .param("p_burst", 1.6e7)
            .param("xMax", 0.05)
            .mode("dir")
            .mode("burst")
            .roots(2)
            .phase(Phase::Mechanical)
            .output("PIC_CV_x")
            .output("PIC_CYL_x")
            .output("isBurst")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let values: Vec<f64> = (0..5).map(|i| e.param(i)).collect();
        let p = |i: usize| values[i];
        let fwd = e.mode(Self::DIR) == 1.0;
        let (p1, p4, ps, p2) = (e.port(0), e.port(1), e.port(2), e.port(3));
        let v = self.speed(&p, fwd, p1, p2);
        e.set_res(0, e.var_dot(0) - v);
        let a = p(Self::V) / p(Self::X_MAX).max(1e-5);
        let air = a * p(Self::RATIO);
        let rho = |pa: S| pa / (R_AIR * T0);
        // Ar: entra por P1 no curso de pressão e sai por P4 no retorno.
        if fwd {
            e.set_flow(0, rho(p1) * v * air);
            e.set_flow(1, S::cst(0.0));
        } else {
            e.set_flow(0, S::cst(0.0));
            e.set_flow(1, rho(p1.max(p4)) * v * air);
        }
        let q = v * a;
        let burst = if e.mode(Self::BURST) == 1.0 { orifice(k_of(R_BURST), p2 - ps) } else { S::cst(0.0) };
        if fwd {
            e.set_flow(2, -burst);
            e.set_flow(3, burst - q);
        } else {
            e.set_flow(2, -q - burst);
            e.set_flow(3, burst);
        }
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_var(0, 0.0);
        c.set_mode(Self::DIR, 1.0);
        c.set_mode(Self::BURST, 0.0);
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        let stroke = Self::stroke(&|i| v.param(i));
        g[0] = if v.mode(Self::DIR) == 1.0 { stroke - v.var(0) } else { v.var(0) };
        g[1] = if v.mode(Self::BURST) == 1.0 { -1.0 } else { v.param(Self::P_BURST) - (v.port(3) - self.p_atm) };
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let stroke = Self::stroke(&|i| c.param(i));
        let y = c.var(0);
        let fwd = c.mode(Self::DIR) == 1.0;
        if (fwd && y >= stroke) || (!fwd && y <= 0.0) {
            c.set_mode(Self::DIR, if fwd { 0.0 } else { 1.0 });
            c.reset_var(0, y.clamp(0.0, stroke));
            c.state_changed();
        }
        if c.mode(Self::BURST) == 0.0 && c.port(3) - self.p_atm >= c.param(Self::P_BURST) {
            c.set_mode(Self::BURST, 1.0);
            c.state_changed();
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let p = |i| v.param(i);
        let fwd = v.mode(Self::DIR) == 1.0;
        let speed = self.speed(&p, fwd, v.port(0), v.port(3));
        out[0] = if fwd { speed / PP_V_MAX } else { 0.0 };
        out[1] = v.var(0) / p(Self::X_MAX).max(1e-5);
        out[2] = v.mode(Self::BURST);
    }
}

// ---------------------------------------------------------------------------
// Bloco de bomba FS4

/// Bloco de bomba (15.4, D134): o grupo simplificado de 15.4 com tanque
/// interno nos conectores T e Ts; PIC_x é a parte da vazão desviada pela
/// limitação de pressão.
pub struct PumpBlockFs4 {
    pub p_atm: f64,
}

impl PumpBlockFs4 {
    fn cut<S: Scalar>(&self, p: S, p_max: f64) -> S {
        limit(p - self.p_atm, p_max)
    }
}

impl Model for PumpBlockFs4 {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("P", Domain::Hydraulic)
            .port("T", Domain::Hydraulic)
            .port("Ts", Domain::Hydraulic)
            .param("q0", 2.0 / 60_000.0)
            .param("p0", 6e6)
            .param("GL", 0.0)
            .output("PIC_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let p_rel = e.port(0) - self.p_atm;
        let q = self.cut(e.port(0), e.param(1)) * e.param(0).max(0.0) - p_rel * e.param(2);
        e.set_flow(0, -q);
        tanks(e, 1..3, self.p_atm);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = 1.0 - self.cut(v.port(0), v.param(1));
    }
}

// ---------------------------------------------------------------------------
// Bomba/motor reversível

/// Atraso da rotação imposta no modo bomba: 50 ms.
const PM_TAU: f64 = 0.05;

/// Bomba/motor reversível de deslocamento variável com dreno externo (15.4,
/// 15.14, D134). Modo 1 (bomba): a rotação segue `rpm_in` (atraso de 50 ms) e
/// `ε·V·n/(2π)` sai por A (rotação positiva) ou B, com a redução perto de
/// `pMax` na saída. Modo 2 (motor): o motor de 15.14 com deslocamento `ε·V`,
/// alimentado por A para a rotação positiva. Vazamento de A e de B para L.
pub struct PumpMotor {
    pub p_atm: f64,
}

impl PumpMotor {
    const MODE: usize = 0;
    const RPM: usize = 1;
    const RATIO: usize = 2;
    const P_MAX: usize = 3;
    const V: usize = 4;
    const GL: usize = 5;
    const M_EXT: usize = 6;
    const F: usize = 7;
    const I: usize = 8;

    fn pump(p: &impl Fn(usize) -> f64) -> bool {
        p(Self::MODE).round() != 2.0
    }

    /// Vazão que entra por A (sai por B).
    fn flow<S: Scalar>(&self, p: &impl Fn(usize) -> f64, w: S, pa: S, pb: S) -> S {
        let q = w * (p(Self::RATIO).clamp(0.0, 1.0) * p(Self::V) / (2.0 * PI));
        if !Self::pump(p) {
            return q;
        }
        let out = if w.value() >= 0.0 { pa } else { pb };
        -(q * limit(out - self.p_atm, p(Self::P_MAX)))
    }
}

impl Model for PumpMotor {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("A", Domain::Hydraulic)
            .port("B", Domain::Hydraulic)
            .port("L", Domain::Hydraulic)
            .state("phi", VarKind::Angle)
            .state("w", VarKind::AngularSpeed)
            .param("mode", 1.0)
            .param("rpm_in", 1450.0 * 2.0 * PI / 60.0)
            .param("flowRateRatio", 1.0)
            .param("pMax", 1.6e7)
            .param("V", 8e-6)
            .param("GL", 0.01 / 60_000.0 / 1e5)
            .param("M_ext", 0.0)
            .param("f", 0.0108)
            .param("I", 1e-4)
            .output("q")
            .output("rpm")
            .output("dir")
            .output("modeOut")
            .output("PIC_phi")
            .output("PIC_flowRateRatio")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let values: Vec<f64> = (0..9).map(|i| e.param(i)).collect();
        let p = |i: usize| values[i];
        let (pa, pb, pl, w) = (e.port(0), e.port(1), e.port(2), e.var(1));
        e.set_res(0, e.var_dot(0) - w);
        if Self::pump(&p) {
            e.set_res(1, e.var_dot(1) * PM_TAU - (S::cst(p(Self::RPM)) - w));
        } else {
            let disp = p(Self::RATIO).clamp(0.0, 1.0) * p(Self::V) / (2.0 * PI);
            let torque = (pa - pb) * disp - p(Self::M_EXT) - w * p(Self::F);
            e.set_res(1, e.var_dot(1) * p(Self::I).max(1e-9) - torque);
        }
        let q = self.flow(&p, w, pa, pb);
        let (la, lb) = ((pa - pl) * p(Self::GL), (pb - pl) * p(Self::GL));
        e.set_flow(0, q + la);
        e.set_flow(1, -q + lb);
        e.set_flow(2, -(la + lb));
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_var(0, 0.0);
        c.set_var(1, 0.0);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let p = |i| v.param(i);
        let w = v.var(1);
        out[0] = p(Self::RATIO).clamp(0.0, 1.0) * p(Self::V) * w / (2.0 * PI);
        out[1] = w;
        out[2] = if w > 1e-3 {
            1.0
        } else if w < -1e-3 {
            -1.0
        } else {
            0.0
        };
        out[3] = p(Self::MODE).round();
        out[4] = v.var(0);
        out[5] = p(Self::RATIO);
    }
}

// ---------------------------------------------------------------------------
// Bomba proporcional

/// Bomba proporcional (15.4, D134): o sinal S (corrente relativa 0 a 1)
/// ajusta a vazão relativa entre `flowRatioStart` e `flowRatioEnd` com a
/// rotação `rpmEnd` (modo 0, FlowRatioControl) ou a rotação entre
/// `rpmStart` e `rpmEnd` com a vazão relativa `flowRatioEnd` (modo 1,
/// SpeedControl); de B para A como a bomba de 15.4.
pub struct ProportionalPump {
    pub p_atm: f64,
}

impl ProportionalPump {
    /// (rotação, vazão relativa) com o sinal `u`.
    fn setting(p: &impl Fn(usize) -> f64, u: f64) -> (f64, f64) {
        let u = u.clamp(0.0, 1.0);
        let lerp = |a: f64, b: f64| a + (b - a) * u;
        if p(0).round() == 1.0 { (lerp(p(2), p(3)), p(5)) } else { (p(3), lerp(p(4), p(5))) }
    }

    fn delivery<S: Scalar>(&self, p: &impl Fn(usize) -> f64, u: f64, pa: S, pb: S) -> S {
        let (n, ratio) = Self::setting(p, u);
        limit(pa - self.p_atm, p(6)) * suction_fill(pb - self.p_atm) * (ratio.clamp(0.0, 1.0) * geometric(n, p(1))) - (pa - pb) * p(7)
    }
}

impl Model for ProportionalPump {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("A", Domain::Hydraulic)
            .port("B", Domain::Hydraulic)
            .signal_in("S")
            .mode("i")
            .param("modeOfControl", 0.0)
            .param("displacement", 1.6e-6)
            .param("rpmStart", 0.0)
            .param("rpmEnd", 1320.0 * 2.0 * PI / 60.0)
            .param("flowRatioStart", 0.0)
            .param("flowRatioEnd", 1.0)
            .param("pMax", 6e6)
            .param("GL", 0.0)
            .phase(Phase::Mechanical)
            .output("q_out")
            .output("rpmA")
            .output("flowRateRatio")
            .output("PIC_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let values: Vec<f64> = (0..8).map(|i| e.param(i)).collect();
        let u = e.mode(0);
        let q = self.delivery(&|i: usize| values[i], u, e.port(0), e.port(1));
        e.set_flow(0, -q);
        e.set_flow(1, q);
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        read_signals(c, 1);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let p = |i| v.param(i);
        let u = v.mode(0);
        let (n, ratio) = Self::setting(&p, u);
        out[0] = self.delivery(&p, u, v.port(0), v.port(1));
        out[1] = n;
        out[2] = ratio;
        out[3] = ratio;
    }
}

// ---------------------------------------------------------------------------
// Bomba de retorno dupla

/// Inércia do eixo da bomba de retorno e ganho do acionamento próprio.
const RP_J: f64 = 1e-3;
const RP_K: f64 = 10.0;

/// Bomba de retorno dupla (D134, Modelo proposto): dois elementos iguais no
/// mesmo eixo, de TL para PL e de TR para PR, cada um como a bomba de 15.4.
/// O eixo é o conector rotativo MRI (o eixo de um motor ligado a ele); com
/// `rpm_in > 0` um acionamento próprio leva o eixo a `rpm_in` (torque
/// `10 N·m·s/rad·(rpm_in − ω)`), com `rpm_in = 0` só o motor ligado gira a bomba.
pub struct ReturnPump {
    pub p_atm: f64,
}

impl ReturnPump {
    /// Vazões dos dois elementos com a rotação `w`.
    fn flows<S: Scalar>(&self, p: &impl Fn(usize) -> f64, w: S, pl: S, pr: S) -> (S, S) {
        let geo = positive(w) * (p(1) / (2.0 * PI));
        (geo * limit(pl - self.p_atm, p(2)), geo * limit(pr - self.p_atm, p(2)))
    }
}

impl Model for ReturnPump {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("PL", Domain::Hydraulic)
            .port("TL", Domain::Hydraulic)
            .port("PR", Domain::Hydraulic)
            .port("TR", Domain::Hydraulic)
            .port("MRI", Domain::Rotational)
            .state("phi", VarKind::Angle)
            .param("rpm_in", 1320.0 * 2.0 * PI / 60.0)
            .param("V", 1.6e-6)
            .param("pMax", 2e7)
            .param("GL", 0.0)
            .output("rpm")
            .output("showRotationLayer")
            .output("PIC_phi")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let values: Vec<f64> = (0..4).map(|i| e.param(i)).collect();
        let p = |i: usize| values[i];
        let w = e.port(4);
        let (pl, tl, pr, tr) = (e.port(0), e.port(1), e.port(2), e.port(3));
        let (ql, qr) = self.flows(&p, w, pl, pr);
        let (ll, lr) = ((pl - tl) * p(3), (pr - tr) * p(3));
        e.set_flow(0, ll - ql);
        e.set_flow(1, ql - ll);
        e.set_flow(2, lr - qr);
        e.set_flow(3, qr - lr);
        let load = ((pl - tl) + (pr - tr)) * (p(1) / (2.0 * PI));
        let drive = if p(0) > 0.0 { (-w + p(0)) * RP_K } else { S::cst(0.0) };
        e.set_flow(4, e.port_dot(4) * RP_J + load - drive);
        e.set_res(0, e.var_dot(0) - w);
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_var(0, 0.0);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let w = v.port(4);
        out[0] = w;
        out[1] = if w.abs() > 0.1 { 1.0 } else { 0.0 };
        out[2] = v.var(0);
    }
}

// ---------------------------------------------------------------------------
// Direção hidráulica

/// Condutância do canal de P para E no centro aberto, em fração da do carretel.
const STEER_E: f64 = 1.0;

/// Direção hidráulica (unidade de direção com motor dosador, D134, Modelo
/// proposto): a roda fica no ângulo `xStep` (limitado a `revolutionMax`
/// voltas para cada lado); o carretel desloca `d = clamp((θ − φ)/dMax, −1, 1)`
/// em relação ao motor dosador (φ) e abre, com R_H `rT` no curso todo, P → L
/// e R → T (d > 0) ou P → R e L → T (d < 0); o óleo que vai a L ou R passa
/// pelo dosador (`φ' = 2π·q/V`), que alcança a roda e fecha o carretel. No
/// centro, P passa para E (centro aberto com saída de vazão excedente) e se
/// fecha com o curso. A variante 1 tem a retenção na entrada P. `M_user` e
/// `M_userMax` (direção de emergência a braço) ficam sem efeito.
pub struct SteeringUnit {
    pub v2: bool,
}

impl SteeringUnit {
    const RT: usize = 0;
    const V: usize = 1;
    const REV_MAX: usize = 2;
    const D_MAX: usize = 3;
    const X_STEP: usize = 5;

    fn wheel(p: &impl Fn(usize) -> f64) -> f64 {
        let lim = p(Self::REV_MAX).abs() * 2.0 * PI;
        p(Self::X_STEP).clamp(-lim, lim)
    }

    fn deflection<S: Scalar>(p: &impl Fn(usize) -> f64, phi: S) -> S {
        clamp((-phi + Self::wheel(p)) / p(Self::D_MAX).max(1e-3), -1.0, 1.0)
    }

    /// (P → L, P → R, R → T, L → T, P → E, abertura da retenção).
    fn flows<S: Scalar>(&self, p: &impl Fn(usize) -> f64, d: S, ports: [S; 5]) -> [S; 6] {
        let [pp, pe, pt, pl, pr] = ports;
        let k = k_of(p(Self::RT));
        let (dp, dn) = (positive(d), positive(-d));
        let p_work = if d.value() >= 0.0 { pl } else { pr };
        let cv = if self.v2 { S::cst(1.0) } else { opening(pp - p_work, 0.0, DP_FREE) };
        [
            orifice_k(dp * cv * k, pp - pl),
            orifice_k(dn * cv * k, pp - pr),
            orifice_k(dp * k, pr - pt),
            orifice_k(dn * k, pl - pt),
            orifice_k((-d.abs() + 1.0) * (k * STEER_E), pp - pe),
            cv,
        ]
    }
}

impl Model for SteeringUnit {
    fn spec(&self) -> Spec {
        let s = Spec::new()
            .port("P", Domain::Hydraulic)
            .port("E", Domain::Hydraulic)
            .port("T", Domain::Hydraulic)
            .port("L", Domain::Hydraulic)
            .port("R", Domain::Hydraulic)
            .state("phi", VarKind::Angle)
            .param("rT", 0.1 * BAR_MIN2_L2)
            .param("displacement", 3.2e-5)
            .param("revolutionMax", 2.0)
            .param("dMax", 0.183)
            .param("M_user", 0.0)
            .param("xStep", 0.0)
            .param("M_userMax", 10.0);
        if self.v2 {
            s.output("n").output("CTRL_x").output("PIC_d")
        } else {
            s.output("PIC_DV_x").output("PIC_DV_xn").output("PIC_DV_xp").output("PIC_CV_x").output("FEEDBACK").output("n").output("CTRL_x")
        }
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let values: Vec<f64> = (0..7).map(|i| e.param(i)).collect();
        let p = |i: usize| values[i];
        let phi = e.var(0);
        let d = Self::deflection(&p, phi);
        let ports = [e.port(0), e.port(1), e.port(2), e.port(3), e.port(4)];
        let [pl, pr, rt, lt, pe, _] = self.flows(&p, d, ports);
        e.set_res(0, e.var_dot(0) - (pl - pr) * (2.0 * PI / p(Self::V).max(1e-9)));
        e.set_flow(0, pl + pr + pe);
        e.set_flow(1, -pe);
        e.set_flow(2, -(rt + lt));
        e.set_flow(3, lt - pl);
        e.set_flow(4, rt - pr);
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_var(0, 0.0);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let p = |i| v.param(i);
        let phi = v.var(0);
        let d = Self::deflection(&p, phi);
        let full = (p(Self::REV_MAX).abs() * 2.0 * PI).max(1e-6);
        let n = Self::wheel(&p) / (2.0 * PI);
        let ctrl = Self::wheel(&p) / full;
        if self.v2 {
            out[..3].copy_from_slice(&[n, ctrl, d]);
        } else {
            let ports = [v.port(0), v.port(1), v.port(2), v.port(3), v.port(4)];
            let cv = self.flows(&p, d, ports)[5];
            out[..7].copy_from_slice(&[d, (-d).max(0.0), d.max(0.0), cv, phi / full, n, ctrl]);
        }
    }
}

// ---------------------------------------------------------------------------
// Bomba de palhetas compensada

/// Bomba de palhetas de deslocamento variável com compensador de pressão
/// pilotado (15.4, D134): o deslocamento relativo segue
/// `ε* = clamp((p0 + p_reg − p)/p_reg, 0, 1)` com o tempo de controle
/// `t_ctr`; vazão `ε·min(n·V/(2π), q_max)` de S para P; vazamento
/// `q_L·p/p_max` de P para o dreno L. Variante 2: PIC_DV_x é a abertura da
/// válvula piloto (`1 − ε*`).
pub struct VanePump {
    pub p_atm: f64,
    pub v2: bool,
}

impl VanePump {
    fn target<S: Scalar>(&self, p: &impl Fn(usize) -> f64, pp: S) -> S {
        let reg = p(1).max(1e3);
        clamp((-(pp - self.p_atm) + p(0) + reg) / reg, 0.0, 1.0)
    }

    /// (vazão geométrica, vazamento).
    fn flows<S: Scalar>(&self, p: &impl Fn(usize) -> f64, eps: S, pp: S, ps: S) -> (S, S) {
        let q = eps * suction_fill(ps - self.p_atm) * geometric(p(3), p(4)).min(p(2).max(0.0));
        (q, (pp - self.p_atm) * (p(6) / p(5).max(1e3)))
    }
}

impl Model for VanePump {
    fn spec(&self) -> Spec {
        let s = Spec::new()
            .port("P", Domain::Hydraulic)
            .port("S", Domain::Hydraulic)
            .port("L", Domain::Hydraulic)
            .state("eps", VarKind::Generic)
            .param("p0", 3e6)
            .param("p_reg", 5e5)
            .param("q_max", 21.0 / 60_000.0)
            .param("rpm", 1450.0 * 2.0 * PI / 60.0)
            .param("V", 1.4e-5)
            .param("p_max", 1.6e7)
            .param("q_L", 2.7 / 60_000.0)
            .param("t_ctr", 0.1)
            .output("q_out")
            .output("p");
        if self.v2 { s.output("PIC_PUMP_x").output("PIC_DV_x") } else { s.output("PIC_x") }
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let values: Vec<f64> = (0..8).map(|i| e.param(i)).collect();
        let p = |i: usize| values[i];
        let (pp, ps) = (e.port(0), e.port(1));
        let eps = e.var(0);
        let target = self.target(&p, pp);
        e.set_res(0, e.var_dot(0) * p(7).max(1e-4) - (target - eps));
        let (q, leak) = self.flows(&p, eps, pp, ps);
        e.set_flow(0, leak - q);
        e.set_flow(1, q);
        e.set_flow(2, -leak);
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_var(0, 1.0);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let p = |i| v.param(i);
        let (pp, eps) = (v.port(0), v.var(0));
        let (q, leak) = self.flows(&p, eps, pp, v.port(1));
        out[0] = q - leak;
        out[1] = pp - self.p_atm;
        out[2] = eps;
        if self.v2 {
            out[3] = 1.0 - self.target(&p, pp);
        }
    }
}
