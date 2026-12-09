//! Instrumentos fora do núcleo mínimo (16.8): ohmímetro, wattímetros de dois,
//! três e quatro condutores, medidor de fator de potência, medidor de energia
//! trifásico, cronômetro, sensor de batida e pressostato automotivo.
//!
//! Médias (potência, valores eficazes): dois filtros de primeira ordem em
//! cascata, cada um com `T/2` (Modelo proposto, no lugar da janela de um
//! período: a ondulação de 100 Hz fica abaixo de 0,1 % com T = 0,1 s).

use super::{G_OPEN, flag, path, set_flows, switch_g};
use crate::fault::{self, ERROR_MODE};
use crate::timing::NO_TIME;
use sf_system::{Domain, Eval, EventCtx, InitCtx, Model, Phase, Scalar, Spec, VarKind, View};

/// Caminho de corrente dos wattímetros e medidores (Modelo proposto).
const R_SHUNT: f64 = 1e-3;
/// Caminho de tensão dos wattímetros (Modelo proposto).
const R_VOLTAGE: f64 = 1e6;

// ---------------------------------------------------------------------------
// Ohmímetro

/// Ohmímetro (Anexo A): fonte `v` atrás de `R1` entre p e n; mostra
/// `R = u·R1/(v − u)`. Sem corrente (circuito aberto) ou acima de 100 MΩ,
/// infinito (16.8). Com fonte externa no circuito a leitura não tem sentido.
pub struct Ohmmeter;

/// Acima disso o ohmímetro mostra ∞ (16.8).
const R_INFINITE: f64 = 1e8;

impl Ohmmeter {
    pub fn reading(u: f64, source: f64, r1: f64) -> f64 {
        let d = source - u;
        let r = if d > 0.0 { u * r1 / d } else { f64::INFINITY };
        if (0.0..=R_INFINITE).contains(&r) { r } else { f64::INFINITY }
    }
}

impl Model for Ohmmeter {
    fn spec(&self) -> Spec {
        Spec::new().port("p", Domain::Electric).port("n", Domain::Electric).param("v", 9.0).param("R1", 47_000.0).output("R")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let i = (e.port(0) - e.port(1) - e.param(0)) / e.param(1).max(1.0);
        e.set_flow(0, i);
        e.set_flow(1, -i);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = Self::reading(v.port(0) - v.port(1), v.param(0), v.param(1).max(1.0));
    }
}

// ---------------------------------------------------------------------------
// Wattímetros e medidores de potência

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum PowerKind {
    /// Wattímetro monofásico: corrente I1→I2, tensão U1–U2.
    Single,
    /// Medidor de fator de potência: como o monofásico, só `cos_phi`.
    PowerFactor,
    /// Três condutores: correntes Lkp→Lkn, tensões ao centro artificial.
    ThreeWire,
    /// Quatro condutores: tensões ao neutro N.
    FourWire,
    /// Medidor de energia trifásico: corrente também no neutro Np→Nn; `E` em Wh.
    Energy,
    /// Parte elétrica da bancada de teste: três condutores Lk1→Lk2 medidos
    /// como o de três condutores; M, T e PE isolados; janela `TW`; saídas
    /// P, S, Q, cos φ e as médias da tensão de linha e da corrente.
    Panel,
}

pub struct PowerMeter {
    pub kind: PowerKind,
}

/// Janela do medidor de fator de potência, que não tem o parâmetro `T`.
const T_POWER_FACTOR: f64 = 0.1;

impl PowerMeter {
    fn ports(&self) -> &'static [&'static str] {
        match self.kind {
            PowerKind::Single | PowerKind::PowerFactor => &["I1", "I2", "U1", "U2"],
            PowerKind::ThreeWire => &["L1p", "L2p", "L3p", "L1n", "L2n", "L3n"],
            PowerKind::Panel => &["L11", "L21", "L31", "L12", "L22", "L32", "M", "T", "PE"],
            PowerKind::FourWire => &["L1p", "L2p", "L3p", "L1n", "L2n", "L3n", "N"],
            PowerKind::Energy => &["L1p", "L2p", "L3p", "L1n", "L2n", "L3n", "Np", "Nn"],
        }
    }

    /// Caminhos de corrente (de, para).
    fn shunts(&self) -> &'static [(usize, usize)] {
        match self.kind {
            PowerKind::Single | PowerKind::PowerFactor => &[(0, 1)],
            PowerKind::ThreeWire | PowerKind::FourWire | PowerKind::Panel => &[(0, 3), (1, 4), (2, 5)],
            PowerKind::Energy => &[(0, 3), (1, 4), (2, 5), (6, 7)],
        }
    }

    /// Grandezas instantâneas filtradas: potência e quadrados (tensões, depois correntes).
    fn instant<S: Scalar>(&self, port: impl Fn(usize) -> S) -> Vec<S> {
        let i = |k: usize| (port(k) - port(k + 3)) / R_SHUNT;
        match self.kind {
            PowerKind::Single | PowerKind::PowerFactor => {
                let u = port(2) - port(3);
                let i = (port(0) - port(1)) / R_SHUNT;
                vec![u * i, u * u, i * i]
            }
            PowerKind::ThreeWire | PowerKind::Panel => {
                let mean = (port(0) + port(1) + port(2)) / 3.0;
                let p = (0..3).fold(S::cst(0.0), |acc, k| acc + (port(k) - mean) * i(k));
                let ull = |a: usize, b: usize| (port(a) - port(b)).sq();
                vec![p, ull(0, 1), ull(1, 2), ull(2, 0), i(0).sq(), i(1).sq(), i(2).sq()]
            }
            PowerKind::FourWire => {
                let n = port(6);
                let p = (0..3).fold(S::cst(0.0), |acc, k| acc + (port(k) - n) * i(k));
                vec![p, (port(0) - n).sq(), (port(1) - n).sq(), (port(2) - n).sq(), i(0).sq(), i(1).sq(), i(2).sq()]
            }
            PowerKind::Energy => {
                let n = port(6);
                vec![(0..3).fold(S::cst(0.0), |acc, k| acc + (port(k) - n) * i(k))]
            }
        }
    }

    fn window(&self, param: impl Fn(usize) -> f64) -> f64 {
        match self.kind {
            PowerKind::PowerFactor => T_POWER_FACTOR,
            _ => param(0).max(1e-6),
        }
    }

    /// (P, S, Q, cos φ, eficazes das tensões, eficazes das correntes).
    fn readings(&self, v: &View<'_>) -> (f64, f64, f64, f64, Vec<f64>, Vec<f64>) {
        let m = |k: usize| v.var(2 * k + 1);
        let rms = |k: usize| m(k).max(0.0).sqrt();
        let p = m(0);
        let (u, i): (Vec<f64>, Vec<f64>) = match self.kind {
            PowerKind::Single | PowerKind::PowerFactor => (vec![rms(1)], vec![rms(2)]),
            _ => ((1..=3).map(rms).collect(), (4..=6).map(rms).collect()),
        };
        let s = match self.kind {
            PowerKind::Single | PowerKind::PowerFactor => u[0] * i[0],
            // Três condutores: √3 · média das tensões de linha · média das correntes.
            PowerKind::ThreeWire | PowerKind::Panel => 3f64.sqrt() * u.iter().sum::<f64>() / 3.0 * i.iter().sum::<f64>() / 3.0,
            _ => u.iter().zip(&i).map(|(a, b)| a * b).sum(),
        };
        let q = (s * s - p * p).max(0.0).sqrt();
        let cos = if s > 1e-12 { (p / s).clamp(-1.0, 1.0) } else { 0.0 };
        (p, s, q, cos, u, i)
    }
}

impl Model for PowerMeter {
    fn spec(&self) -> Spec {
        let mut s = Spec::new();
        for n in self.ports() {
            s = s.port(*n, Domain::Electric);
        }
        if self.kind == PowerKind::Energy {
            return s.state("E", VarKind::Generic).output("E");
        }
        match self.kind {
            PowerKind::PowerFactor => {}
            PowerKind::Panel => s = s.param("TW", 0.1),
            _ => s = s.param("T", 0.1),
        }
        let n = self.instant(|_| 0.0).len();
        for k in 0..n {
            s = s.state(format!("m{k}a"), VarKind::Generic).state(format!("m{k}b"), VarKind::Generic);
        }
        let outputs: &[&str] = match self.kind {
            PowerKind::Single => &["P", "S", "Q", "cos_phi", "i_rms", "v_rms"],
            PowerKind::PowerFactor => &["cos_phi"],
            PowerKind::ThreeWire => &["P", "S", "Q", "cos_phi", "U_12", "U_23", "U_31", "I_1", "I_2", "I_3"],
            PowerKind::Panel => &["P", "S", "Q", "cos_phi", "v", "i"],
            _ => &["P", "S", "Q", "cos_phi"],
        };
        outputs.iter().fold(s, |s, o| s.output(*o))
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let ports = self.ports().len();
        let mut flows = vec![S::cst(0.0); ports];
        for &(a, b) in self.shunts() {
            path(&mut flows, e, a, b, 1.0 / R_SHUNT);
        }
        match self.kind {
            PowerKind::Single | PowerKind::PowerFactor => path(&mut flows, e, 2, 3, 1.0 / R_VOLTAGE),
            PowerKind::FourWire => (0..3).for_each(|k| path(&mut flows, e, k, 6, 1.0 / R_VOLTAGE)),
            _ => {}
        }
        set_flows(e, &flows);
        let x = self.instant(|k| e.port(k));
        if self.kind == PowerKind::Energy {
            // Wh.
            e.set_res(0, e.var_dot(0) - x[0] / 3600.0);
            return;
        }
        let tau = 0.5 * self.window(|k| e.param(k));
        for (k, xk) in x.into_iter().enumerate() {
            let (a, b) = (2 * k, 2 * k + 1);
            e.set_res(a, e.var_dot(a) * tau - (xk - e.var(a)));
            e.set_res(b, e.var_dot(b) * tau - (e.var(a) - e.var(b)));
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        if self.kind == PowerKind::Energy {
            out[0] = v.var(0);
            return;
        }
        let (p, s, q, cos, u, i) = self.readings(v);
        match self.kind {
            PowerKind::PowerFactor => out[0] = cos,
            PowerKind::Single => out.copy_from_slice(&[p, s, q, cos, i[0], u[0]]),
            PowerKind::ThreeWire => {
                out[..4].copy_from_slice(&[p, s, q, cos]);
                out[4..7].copy_from_slice(&u);
                out[7..10].copy_from_slice(&i);
            }
            PowerKind::Panel => out.copy_from_slice(&[p, s, q, cos, u.iter().sum::<f64>() / 3.0, i.iter().sum::<f64>() / 3.0]),
            _ => out.copy_from_slice(&[p, s, q, cos]),
        }
    }
}

// ---------------------------------------------------------------------------
// Cronômetro

/// Cronômetro (16.8, Modelo proposto): conta o tempo `runtime` enquanto
/// corre. A alimentação A–B (1 kΩ) habilita as entradas S1 (borda de subida
/// inicia), S2 (borda de subida para) e R (nível alto zera e para), cada uma
/// com 10 kΩ para B e ativa com `U_min`. Os botões do símbolo funcionam sem
/// alimentação: `startOrStopWatchMan` alterna, `resetWatchMan` zera e para.
/// Saída `initP`: 1 enquanto conta.
pub struct Stopwatch;

const SW_R_SUPPLY: f64 = 1000.0;
const SW_R_IN: f64 = 10_000.0;
// Modos.
const SW_RUN: usize = 0;
const SW_S1: usize = 1;
const SW_S2: usize = 2;
const SW_MAN: usize = 3;
const SW_RESET: usize = 4;

impl Model for Stopwatch {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("A", Domain::Electric)
            .port("B", Domain::Electric)
            .port("S1", Domain::Electric)
            .port("S2", Domain::Electric)
            .port("R", Domain::Electric)
            .param("startOrStopWatchMan", 0.0)
            .param("resetWatchMan", 0.0)
            .param("U_min", 15.0)
            .state("runtime", VarKind::Generic)
            .mode("run")
            .mode("s1")
            .mode("s2")
            .mode("man")
            .mode("reset")
            .roots(4)
            .phase(Phase::Electrical)
            .output("initP")
            .output("runtime")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let mut flows = vec![S::cst(0.0); 5];
        path(&mut flows, e, 0, 1, 1.0 / SW_R_SUPPLY);
        for k in 2..5 {
            path(&mut flows, e, k, 1, 1.0 / SW_R_IN);
        }
        set_flows(e, &flows);
        e.set_res(0, e.var_dot(0) - e.mode(SW_RUN));
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        let u_min = v.param(2);
        g[0] = v.port(0) - v.port(1) - u_min;
        for k in 1..4 {
            g[k] = v.port(k + 1) - v.port(1) - u_min;
        }
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let u_min = c.param(2);
        let b = c.port(1);
        let powered = c.port(0) - b >= u_min;
        let high = |k: usize| powered && c.port(k) - b >= u_min;
        let (s1, s2, r) = (high(2), high(3), high(4));
        let man = c.param(0) != 0.0;
        let reset_man = c.param(1) != 0.0;
        let was = c.mode(SW_RUN) != 0.0;
        let mut run = was;
        if s1 && c.mode(SW_S1) == 0.0 {
            run = true;
        }
        if s2 && c.mode(SW_S2) == 0.0 {
            run = false;
        }
        if man && c.mode(SW_MAN) == 0.0 {
            run = !was;
        }
        let reset = r || (reset_man && c.mode(SW_RESET) == 0.0);
        if reset {
            run = false;
            if c.var(0) != 0.0 {
                c.reset_var(0, 0.0);
                c.state_changed();
            }
        }
        c.set_mode(SW_S1, flag(s1));
        c.set_mode(SW_S2, flag(s2));
        c.set_mode(SW_MAN, flag(man));
        c.set_mode(SW_RESET, flag(reset_man));
        if run != was {
            c.set_mode(SW_RUN, flag(run));
            c.state_changed();
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = v.mode(SW_RUN);
        out[1] = v.var(0);
    }
}

// ---------------------------------------------------------------------------
// Sensor de batida

/// Sensor de batida piezoelétrico (Modelo proposto): a cada clique (borda de
/// subida de `knocked`) gera `u = A·e^(−τ/τ_d)·sin(2π f τ)`, τ desde a
/// batida, atrás de 1 kΩ; some depois de 10 τ_d.
pub struct KnockSensor;

const KS_AMPLITUDE: f64 = 1.0;
const KS_FREQUENCY: f64 = 1000.0;
const KS_DECAY: f64 = 3e-3;
const KS_R: f64 = 1000.0;
// Modos.
const KS_AT: usize = 0;
const KS_WAS: usize = 1;

impl KnockSensor {
    pub fn voltage(t: f64, at: f64) -> f64 {
        let tau = t - at;
        if at == NO_TIME || !(0.0..10.0 * KS_DECAY).contains(&tau) {
            return 0.0;
        }
        KS_AMPLITUDE * (-tau / KS_DECAY).exp() * (std::f64::consts::TAU * KS_FREQUENCY * tau).sin()
    }
}

impl Model for KnockSensor {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("p", Domain::Electric)
            .port("n", Domain::Electric)
            .param("knocked", 0.0)
            .mode("at")
            .mode("was")
            .phase(Phase::Electrical)
            .output("v")
            .output("showSpeakerLayer")
            .output("soundWavesLayer")
            .output("PIC_x")
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_mode(KS_AT, NO_TIME);
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let u = Self::voltage(e.t(), e.mode(KS_AT));
        let i = (e.port(0) - e.port(1) - u) / KS_R;
        e.set_flow(0, i);
        e.set_flow(1, -i);
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let knocked = c.param(0) != 0.0;
        if knocked && c.mode(KS_WAS) == 0.0 {
            c.set_mode(KS_AT, c.t());
            c.state_changed();
        }
        c.set_mode(KS_WAS, flag(knocked));
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let at = v.mode(KS_AT);
        out[0] = v.port(0) - v.port(1);
        out[1] = 1.0;
        out[2] = flag(at != NO_TIME && v.t() - at < 10.0 * KS_DECAY);
        out[3] = flag(v.param(0) != 0.0);
    }
}

// ---------------------------------------------------------------------------
// Pressostato automotivo

/// Pressostato automotivo (Anexo A): contato A–B pela pressão `p_in`
/// (controle deslizante). Modelo proposto das funções: limiar (1) liga com
/// p ≥ SP1 e desliga com p < SP1 − HY; janela (2) ativo entre SP1 e SP2,
/// com a histerese HY para fora. Saída NA (1) fecha quando ativo; NF (2),
/// o contrário. Falhas: 1 nunca ativa, 2 sempre ativa, 3 pontos `_err`.
pub struct AutoPressureSwitch;

// Parâmetros.
const PS_P: usize = 0;
const PS_OUTPUT: usize = 1;
const PS_FUNCTION: usize = 2;
const PS_ON: usize = 3;
const PS_ERROR: usize = 6;

impl AutoPressureSwitch {
    pub fn active(was: bool, p: f64, window: bool, sp1: f64, sp2: f64, hy: f64) -> bool {
        if window {
            let (lo, hi) = (sp1.min(sp2), sp1.max(sp2));
            if was { p >= lo - hy && p <= hi + hy } else { p >= lo && p <= hi }
        } else if was {
            p >= sp1 - hy
        } else {
            p >= sp1
        }
    }
}

impl Model for AutoPressureSwitch {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("A", Domain::Electric)
            .port("B", Domain::Electric)
            .param("p_in", 0.0)
            .param("outputFunction", 1.0)
            .param("switchingFunction", 1.0)
            .param("pOn", 3e6)
            .param("pOff", 4e6)
            .param("hyst", 0.0)
            .param(ERROR_MODE, 0.0)
            .param("pOn_err", 3e5)
            .param("pOff_err", 1e6)
            .param("hyst_err", 0.0)
            .mode("active")
            .mode("closed")
            .phase(Phase::Electrical)
            .output("mode")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let g = if e.mode(1) != 0.0 { switch_g(true) } else { G_OPEN };
        let i = (e.port(0) - e.port(1)) * g;
        e.set_flow(0, i);
        e.set_flow(1, -i);
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let case = fault::case(c.param(PS_ERROR));
        let set = if case == 3 { PS_ERROR + 1 } else { PS_ON };
        let was = c.mode(0) != 0.0;
        let window = c.param(PS_FUNCTION).round() == 2.0;
        let active = match case {
            1 => false,
            2 => true,
            _ => Self::active(was, c.param(PS_P), window, c.param(set), c.param(set + 1), c.param(set + 2)),
        };
        let closed = active != (c.param(PS_OUTPUT).round() == 2.0);
        if active != was || closed != (c.mode(1) != 0.0) {
            c.set_mode(0, flag(active));
            c.set_mode(1, flag(closed));
            c.state_changed();
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = v.mode(1);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn leitura_do_ohmimetro() {
        // 47 kΩ medidos com 9 V e 47 kΩ em série: metade da tensão.
        assert!((Ohmmeter::reading(4.5, 9.0, 47e3) - 47e3).abs() < 1e-6);
        assert_eq!(Ohmmeter::reading(9.0, 9.0, 47e3), f64::INFINITY);
        assert_eq!(Ohmmeter::reading(0.0, 9.0, 47e3), 0.0);
    }

    #[test]
    fn funcoes_do_pressostato() {
        let f = AutoPressureSwitch::active;
        assert!(!f(false, 2.9e6, false, 3e6, 4e6, 0.0) && f(false, 3e6, false, 3e6, 4e6, 0.0));
        assert!(f(true, 2.95e6, false, 3e6, 4e6, 1e5) && !f(true, 2.85e6, false, 3e6, 4e6, 1e5));
        assert!(f(false, 3.5e6, true, 3e6, 4e6, 0.0) && !f(false, 4.1e6, true, 3e6, 4e6, 0.0));
    }

    #[test]
    fn batida_amortecida() {
        assert_eq!(KnockSensor::voltage(1.0, NO_TIME), 0.0);
        assert!((KnockSensor::voltage(1.0 + 0.25 / KS_FREQUENCY, 1.0) - (-0.25 / KS_FREQUENCY / KS_DECAY).exp()).abs() < 1e-12);
        assert_eq!(KnockSensor::voltage(1.1, 1.0), 0.0);
    }
}
