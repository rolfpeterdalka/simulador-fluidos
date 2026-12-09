//! Cartões de controle (16.10): comparador, controlador PID, controlador de
//! estados, amplificadores proporcionais de 1 e 2 canais e softstarter.
//!
//! Regras comuns: alimentação entre SP e SN pela resistência `R`; abaixo de
//! `vMin` a saída fica em zero. Entradas em relação a SN, com 1 MΩ (Modelo
//! proposto); saídas de tensão com a resistência interna das fontes.

use super::{R_SOURCE, due, flag, hysteresis};
use crate::timing::{NO_TIME, pending};
use sf_system::{Domain, Eval, EventCtx, InitCtx, Model, Phase, Scalar, Spec, VarKind, View};

/// Impedância das entradas dos cartões (Ω).
const R_INPUT: f64 = 1e6;
/// Constante dos filtros das derivadas do PID e do controlador de estados (s).
const T_FILTER: f64 = 1e-3;

/// Faixa da saída dos controladores: 0 simétrica (−10 a 10 V), 1 positiva (0 a 10 V).
fn output_range(mode: f64) -> (f64, f64) {
    if mode.round() == 1.0 { (0.0, 10.0) } else { (-10.0, 10.0) }
}

fn supply_flows<S: Scalar>(e: &mut Eval<'_, S>, sp: usize, sn: usize, r: f64, others: S) {
    let i = (e.port(sp) - e.port(sn)) / r.max(1e-9);
    e.set_flow(sp, i);
    e.set_flow(sn, -i - others);
}

// ---------------------------------------------------------------------------
// Comparador

/// Comparador (16.10, 21.7): liga com U − SN ≥ vSet + hyst/2, desliga com
/// U − SN < vSet − hyst/2; sem alimentação (`vMin`, 13 V) fica desligado. O
/// estado vai pelo rótulo S aos contatos acoplados.
pub struct ComparatorCard;

const C_SET: usize = 0;
const C_HYST: usize = 1;
const C_VMIN: usize = 2;
const C_R: usize = 3;

impl Model for ComparatorCard {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("SP", Domain::Electric)
            .port("SN", Domain::Electric)
            .port("U", Domain::Electric)
            .param("vSet", 5.0)
            .param("hyst", 0.0)
            .param("vMin", 13.0)
            .param("R", 100.0)
            .mode("supplied")
            .mode("state")
            .signal_out("S", 1)
            .roots(3)
            .phase(Phase::Electrical)
            .output("U_in")
            .output("state")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let i_u = (e.port(2) - e.port(1)) / R_INPUT;
        e.set_flow(2, i_u);
        let r = e.param(C_R);
        supply_flows(e, 0, 1, r, i_u);
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        let (set, h) = (v.param(C_SET), 0.5 * v.param(C_HYST));
        let u = v.port(2) - v.port(1);
        g[0] = v.port(0) - v.port(1) - v.param(C_VMIN);
        g[1] = u - (set + h);
        g[2] = u - (set - h);
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let supplied = c.port(0) - c.port(1) >= c.param(C_VMIN);
        c.set_mode(0, flag(supplied));
        let (set, h) = (c.param(C_SET), 0.5 * c.param(C_HYST));
        let u = c.port(2) - c.port(1);
        let was = c.mode(1) != 0.0;
        let on = supplied && if was { u >= set - h } else { u >= set + h };
        // Com histerese nula: desliga só abaixo do valor nominal.
        let on = on && !(was && h == 0.0 && u < set);
        if on != was {
            c.set_mode(1, flag(on));
            c.state_changed();
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = v.port(2) - v.port(1);
        out[1] = v.mode(1);
    }
}

// ---------------------------------------------------------------------------
// PID e controlador de estados

/// Controlador PID (16.10): `y = offset + KP·e + KI·∫e + KD·de/dt`, com
/// e = W − X; derivada filtrada (1 ms) e integral congelada enquanto y
/// satura (Modelo proposto); saída Y em relação a SN, limitada à faixa.
pub struct PidCard;

/// Controlador de estados (16.10): `y = offset + ganho·(Kx·(W − X) −
/// Kv·dX/dt − Ka·d²X/dt²)`, derivadas filtradas com 1 ms (Modelo proposto).
pub struct StateController;

/// Partes comuns: portas SP, SN, W, X, Y; parâmetros `outputMode`, ganhos,
/// `yOffset`, `vMin`, `R` (os ganhos entre `outputMode` e `yOffset`).
trait Card {
    const GAINS: &'static [(&'static str, f64)];
    const OUTPUTS: [&'static str; 4];
    /// Comando sem limite e resíduos dos estados (0 e 1).
    fn command<S: Scalar>(e: &mut Eval<'_, S>, err: S, x: S, gain: impl Fn(usize) -> f64, saturated: Option<f64>) -> S;
    /// Comando a partir dos estados, sem derivadas (para as saídas).
    fn command_view(v: &View<'_>, err: f64, x: f64, gain: impl Fn(usize) -> f64) -> f64;
}

const K_MODE: usize = 0;
const fn k_offset<C: Card>() -> usize {
    1 + C::GAINS.len()
}

fn card_spec<C: Card>() -> Spec {
    let mut s = Spec::new();
    for p in ["SP", "SN", "W", "X", "Y"] {
        s = s.port(p, Domain::Electric);
    }
    s = s.param("outputMode", 0.0);
    for (n, d) in C::GAINS {
        s = s.param(*n, *d);
    }
    s = s.param("yOffset", 0.0).param("vMin", 21.6).param("R", 100.0);
    s = s.state("s0", VarKind::Generic).state("s1", VarKind::Generic).mode("supplied").roots(1).phase(Phase::Electrical);
    C::OUTPUTS.iter().fold(s, |s, o| s.output(*o))
}

fn card_residual<C: Card, S: Scalar>(e: &mut Eval<'_, S>) {
    let sn = e.port(1);
    let (w, x) = (e.port(2) - sn, e.port(3) - sn);
    let off = k_offset::<C>();
    let (lo, hi) = output_range(e.param(K_MODE));
    let offset = e.param(off);
    let gains: Vec<f64> = (0..C::GAINS.len()).map(|k| e.param(1 + k)).collect();
    // Comando provisório para decidir o congelamento da integral (só valores).
    let err = w - x;
    let probe = C::command(e, err, x, |k| gains[k], None).value() + offset;
    let saturated = if probe >= hi {
        Some(1.0)
    } else if probe <= lo {
        Some(-1.0)
    } else {
        None
    };
    let raw = C::command(e, err, x, |k| gains[k], saturated) + offset;
    let supplied = e.mode(0) != 0.0;
    let y = if supplied { raw.min(S::cst(hi)).max(S::cst(lo)) } else { S::cst(0.0) };
    let i_y = (e.port(4) - sn - y) / R_SOURCE;
    e.set_flow(4, i_y);
    let (i_w, i_x) = ((e.port(2) - sn) / R_INPUT, (e.port(3) - sn) / R_INPUT);
    e.set_flow(2, i_w);
    e.set_flow(3, i_x);
    let r = e.param(off + 2);
    supply_flows(e, 0, 1, r, i_w + i_x + i_y);
}

fn card_outputs<C: Card>(v: &View<'_>, out: &mut [f64]) {
    let sn = v.port(1);
    let (w, x) = (v.port(2) - sn, v.port(3) - sn);
    let off = k_offset::<C>();
    let (lo, hi) = output_range(v.param(K_MODE));
    let y = if v.mode(0) != 0.0 { (C::command_view(v, w - x, x, |k| v.param(1 + k)) + v.param(off)).clamp(lo, hi) } else { 0.0 };
    out.copy_from_slice(&[w, x, w - x, y]);
}

fn card_roots<C: Card>(v: &View<'_>, g: &mut [f64]) {
    g[0] = v.port(0) - v.port(1) - v.param(k_offset::<C>() + 1);
}

fn card_event<C: Card>(c: &mut EventCtx<'_>) {
    let supplied = c.port(0) - c.port(1) >= c.param(k_offset::<C>() + 1);
    if supplied != (c.mode(0) != 0.0) {
        c.set_mode(0, flag(supplied));
        c.state_changed();
    }
}

impl Card for PidCard {
    const GAINS: &'static [(&'static str, f64)] = &[("KP", 1.0), ("KI", 0.0), ("KD", 0.0)];
    const OUTPUTS: [&'static str; 4] = ["w", "x", "e", "y"];

    /// Estados: integral do erro (0) e erro filtrado (1).
    fn command<S: Scalar>(e: &mut Eval<'_, S>, err: S, _x: S, gain: impl Fn(usize) -> f64, saturated: Option<f64>) -> S {
        let (kp, ki, kd) = (gain(0), gain(1), gain(2));
        let frozen = saturated.is_some_and(|s| s * err.value() * ki > 0.0);
        e.set_res(0, e.var_dot(0) - if frozen { S::cst(0.0) } else { err });
        e.set_res(1, e.var_dot(1) * T_FILTER - (err - e.var(1)));
        err * kp + e.var(0) * ki + (err - e.var(1)) * (kd / T_FILTER)
    }

    fn command_view(v: &View<'_>, err: f64, _x: f64, gain: impl Fn(usize) -> f64) -> f64 {
        err * gain(0) + v.var(0) * gain(1) + (err - v.var(1)) * (gain(2) / T_FILTER)
    }
}

impl Card for StateController {
    const GAINS: &'static [(&'static str, f64)] = &[("Kx", 1.0), ("Kv", 0.0), ("Ka", 0.0), ("gain", 1.0)];
    const OUTPUTS: [&'static str; 4] = ["vW", "vX", "e", "y"];

    /// Estados: X filtrado (0) e velocidade filtrada (1).
    fn command<S: Scalar>(e: &mut Eval<'_, S>, err: S, x: S, gain: impl Fn(usize) -> f64, _saturated: Option<f64>) -> S {
        let vel = (x - e.var(0)) * (1.0 / T_FILTER);
        let acc = (vel - e.var(1)) * (1.0 / T_FILTER);
        e.set_res(0, e.var_dot(0) * T_FILTER - (x - e.var(0)));
        e.set_res(1, e.var_dot(1) * T_FILTER - (vel - e.var(1)));
        (err * gain(0) - vel * gain(1) - acc * gain(2)) * gain(3)
    }

    fn command_view(v: &View<'_>, err: f64, x: f64, gain: impl Fn(usize) -> f64) -> f64 {
        let vel = (x - v.var(0)) / T_FILTER;
        let acc = (vel - v.var(1)) / T_FILTER;
        (err * gain(0) - vel * gain(1) - acc * gain(2)) * gain(3)
    }
}

macro_rules! card_model {
    ($t:ty) => {
        impl Model for $t {
            fn spec(&self) -> Spec {
                card_spec::<$t>()
            }
            fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
                card_residual::<$t, S>(e)
            }
            fn roots(&self, v: &View<'_>, g: &mut [f64]) {
                card_roots::<$t>(v, g)
            }
            fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
                card_event::<$t>(c)
            }
            fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
                card_outputs::<$t>(v, out)
            }
        }
    };
}

card_model!(PidCard);
card_model!(StateController);

// ---------------------------------------------------------------------------
// Amplificadores proporcionais

/// Amplificador proporcional (16.10): a tensão U − SN (0 a 10 V; com 2
/// canais, −10 a 10 V) vira a corrente da bobina da válvula acoplada pelo
/// rótulo A (positiva) ou B (negativa):
/// `i = i_salto + (i_max − i_salto)·|u|/10 V`, nula com |u| < 0,05 V.
/// O sinal do rótulo leva a corrente relativa `i/iOutMax` (a corrente
/// máxima se ajusta à válvula acoplada, 16.10), atualizada quando muda mais
/// de 0,2 % (Modelo proposto, quantização para os sinais de evento; D132).
pub struct PropAmplifier {
    pub channels: usize,
}

const PA_IMAX: usize = 0;
const PA_JUMP: usize = 1;
const PA_R: usize = 2;
const PA_VMIN: usize = 3;
const U_DEAD: f64 = 0.05;
const QUANTUM: f64 = 0.002;

impl PropAmplifier {
    /// Correntes relativas alvo (A, B).
    fn targets(&self, supplied: bool, u: f64, p: impl Fn(usize) -> f64) -> [f64; 2] {
        if !supplied || u.abs() < U_DEAD || (self.channels == 1 && u < 0.0) {
            return [0.0; 2];
        }
        let jump = p(PA_JUMP);
        let i = jump + (1.0 - jump) * (u.abs() / 10.0).min(1.0);
        if u > 0.0 { [i, 0.0] } else { [0.0, i] }
    }
}

impl Model for PropAmplifier {
    fn spec(&self) -> Spec {
        let mut s = Spec::new()
            .port("SP", Domain::Electric)
            .port("SN", Domain::Electric)
            .port("U", Domain::Electric)
            .param("iOutMax", 0.1)
            .param("jumpCurrentRel", 0.0)
            .param("R", 100.0)
            .param("vMin", 20.0)
            .mode("supplied")
            .mode("iA")
            .mode("iB")
            .signal_out("A", 1);
        if self.channels == 2 {
            s = s.signal_out("B", 2);
        }
        s = s.roots(3).phase(Phase::Electrical).output("U_in");
        if self.channels == 2 { s.output("i_outA").output("i_outB") } else { s.output("i_out") }
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let i_u = (e.port(2) - e.port(1)) / R_INPUT;
        e.set_flow(2, i_u);
        let r = e.param(PA_R);
        supply_flows(e, 0, 1, r, i_u);
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        g[0] = v.port(0) - v.port(1) - v.param(PA_VMIN);
        let t = self.targets(v.mode(0) != 0.0, v.port(2) - v.port(1), |k| v.param(k));
        g[1] = (t[0] - v.mode(1)).abs() - QUANTUM;
        g[2] = (t[1] - v.mode(2)).abs() - QUANTUM;
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let supplied = c.port(0) - c.port(1) >= c.param(PA_VMIN);
        c.set_mode(0, flag(supplied));
        let t = self.targets(supplied, c.port(2) - c.port(1), |k| c.param(k));
        for (k, i) in t.into_iter().enumerate() {
            if (i - c.mode(1 + k)).abs() >= QUANTUM || (i == 0.0) != (c.mode(1 + k) == 0.0) {
                c.set_mode(1 + k, i);
            }
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = v.port(2) - v.port(1);
        let max = v.param(PA_IMAX);
        out[1] = v.mode(1) * max;
        if self.channels == 2 {
            out[2] = v.mode(2) * max;
        }
    }
}

// ---------------------------------------------------------------------------
// Softstarter

/// Unidade de controle do softstarter (Modelo proposto): alimentada entre A1 e
/// A2 (R = U_N²/P_N; liga com 70 % de U_N, solta com 30 %), parte com a
/// entrada S (50 % de U_N em relação a A2, 10 kΩ) ou com o clique
/// (`actuated`): a tensão relativa U sobe de `U_0` a 1 em `T_r`. Modo: 0
/// parado, 1 em rampa, 2 em plena tensão; o modo vai pelo rótulo Ud à parte
/// de potência.
pub struct SoftstarterSupply;

const SS_UN: usize = 0;
const SS_PN: usize = 1;
const SS_U0: usize = 2;
const SS_TR: usize = 3;
const SS_ACT: usize = 4;
// Modos.
const SS_SUPPLIED: usize = 0;
const SS_MODE: usize = 1;
const SS_START: usize = 2;
const SS_R_INPUT: f64 = 10_000.0;

impl Model for SoftstarterSupply {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("A1", Domain::Electric)
            .port("A2", Domain::Electric)
            .port("S", Domain::Electric)
            .param("U_N", 24.0)
            .param("P_N", 19.0)
            .param("U_0", 0.7)
            .param("T_r", 5.0)
            .param("actuated", 0.0)
            .mode("supplied")
            .mode("mode")
            .mode("start")
            .signal_out("Ud", SS_MODE)
            .roots(3)
            .phase(Phase::Electrical)
            .time_events()
            .output("mode")
            .output("U")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let un = e.param(SS_UN);
        let r = (un * un / e.param(SS_PN).max(1e-9)).max(1e-9);
        let i_s = (e.port(2) - e.port(1)) / SS_R_INPUT;
        e.set_flow(2, i_s);
        supply_flows(e, 0, 1, r, i_s);
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_mode(SS_START, NO_TIME);
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        let un = v.param(SS_UN);
        let u = (v.port(0) - v.port(1)).abs();
        g[0] = u - 0.7 * un;
        g[1] = u - 0.3 * un;
        g[2] = v.port(2) - v.port(1) - 0.5 * un;
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let (un, t) = (c.param(SS_UN), c.t());
        let supplied = hysteresis(c.mode(SS_SUPPLIED) != 0.0, c.port(0) - c.port(1), 0.7 * un, 0.3 * un);
        c.set_mode(SS_SUPPLIED, flag(supplied));
        let run = supplied && (c.param(SS_ACT) != 0.0 || c.port(2) - c.port(1) >= 0.5 * un);
        let mode = if !run {
            c.set_mode(SS_START, NO_TIME);
            0.0
        } else {
            if c.mode(SS_START) == NO_TIME {
                c.set_mode(SS_START, t);
            }
            if due(t, c.mode(SS_START) + c.param(SS_TR)) { 2.0 } else { 1.0 }
        };
        if mode != c.mode(SS_MODE) {
            c.set_mode(SS_MODE, mode);
            c.state_changed();
        }
    }

    fn next_time_event(&self, v: &View<'_>) -> Option<f64> {
        (v.mode(SS_MODE) == 1.0).then(|| pending(v.mode(SS_START)).map(|s| s + v.param(SS_TR))).flatten()
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let mode = v.mode(SS_MODE);
        let u0 = v.param(SS_U0).clamp(0.0, 1.0);
        out[0] = mode;
        out[1] = match mode as i64 {
            0 => 0.0,
            1 => (u0 + (1.0 - u0) * (v.t() - v.mode(SS_START)) / v.param(SS_TR).max(1e-9)).min(1.0),
            _ => 1.0,
        };
    }
}

/// Parte de potência do softstarter de duas fases: segue o modo da unidade de
/// controle pelo rótulo Ud.
pub struct SoftstarterPower;

impl Model for SoftstarterPower {
    fn spec(&self) -> Spec {
        Spec::new().signal_in("Ud").mode("mode").phase(Phase::Electrical).output("mode")
    }

    fn residual<S: Scalar>(&self, _e: &mut Eval<'_, S>) {}

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let m = c.signal(0);
        if m != c.mode(0) {
            c.set_mode(0, m);
            c.state_changed();
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = v.mode(0);
    }
}
