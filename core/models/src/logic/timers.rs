//! Blocos de tempo do módulo lógico (17.2): retardos, relés de passagem,
//! geradores de pulsos, temporizador e gatilho de frequência. Todos os
//! instantes são eventos de tempo exatos.

use super::{high, level, read};
use crate::timing::{NO_TIME, due, pending};
use sf_system::{Eval, EventCtx, InitCtx, Model, Phase, Scalar, Spec, View};

/// Retardo na ligação e/ou no desligamento: Q segue Trg depois do tempo do
/// sentido da troca (sem parâmetro, na hora); uma troca de volta antes do fim
/// cancela. R (I2, quando existe) zera tempo e saída.
pub struct Delay {
    /// Entrada Trg ("I" ou "I1").
    pub trigger: &'static str,
    /// Tem R em I2.
    pub reset: bool,
    pub params: &'static [(&'static str, f64)],
    /// Índices em `params` dos tempos de ligar e de desligar.
    pub on: Option<usize>,
    pub off: Option<usize>,
}

// Modos dos blocos de tempo com uma saída.
const Q: usize = 0;
const DUE: usize = 1;
const TRG: usize = 2;

impl Model for Delay {
    fn spec(&self) -> Spec {
        let mut s = Spec::new().signal_in(self.trigger);
        if self.reset {
            s = s.signal_in("I2");
        }
        s = s.signal_out("Q", Q);
        for (n, d) in self.params {
            s = s.param(*n, *d);
        }
        s.mode("Q").mode("due").mode("trg").phase(Phase::Logic).time_events().output("switchingTimeRel")
    }

    fn residual<S: Scalar>(&self, _e: &mut Eval<'_, S>) {}

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_mode(DUE, NO_TIME);
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let (trg, before) = read(c, 0, TRG);
        let (q0, at0, t) = (high(c.pre(Q)), c.pre(DUE), c.t());
        let delay = |k: Option<usize>| k.map_or(0.0, |k| c.param(k).max(0.0));
        let (mut q, mut at) = if self.reset && high(c.signal(1)) {
            (false, NO_TIME)
        } else if trg == q0 {
            (q0, NO_TIME)
        } else {
            let d = delay(if trg { self.on } else { self.off });
            if d == 0.0 {
                (trg, NO_TIME)
            } else if trg != before {
                (q0, t + d)
            } else {
                (q0, at0)
            }
        };
        if due(t, at) {
            (q, at) = (trg, NO_TIME);
        }
        c.set_mode(Q, level(q));
        c.set_mode(DUE, at);
    }

    fn next_time_event(&self, v: &View<'_>) -> Option<f64> {
        pending(v.mode(DUE))
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = pending(v.mode(DUE)).map_or(0.0, |at| (at - v.t()).max(0.0));
    }
}

/// Retardo na ligação com memória: a borda de subida de Trg (I1) inicia o
/// tempo e Q sobe no fim; outras trocas de Trg não contam; só R (I2) zera.
pub struct RetentiveOnDelay;

impl Model for RetentiveOnDelay {
    fn spec(&self) -> Spec {
        Spec::new()
            .signal_in("I1")
            .signal_in("I2")
            .signal_out("Q", Q)
            .param("delay", 3.0)
            .mode("Q")
            .mode("due")
            .mode("trg")
            .phase(Phase::Logic)
            .time_events()
            .output("switchingTimeRel")
    }

    fn residual<S: Scalar>(&self, _e: &mut Eval<'_, S>) {}

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_mode(DUE, NO_TIME);
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let (trg, before) = read(c, 0, TRG);
        let t = c.t();
        let (mut q, mut at) = (high(c.pre(Q)), c.pre(DUE));
        if high(c.signal(1)) {
            (q, at) = (false, NO_TIME);
        } else if trg && !before && !q && at == NO_TIME {
            at = t + c.param(0).max(0.0);
        }
        if due(t, at) {
            (q, at) = (true, NO_TIME);
        }
        c.set_mode(Q, level(q));
        c.set_mode(DUE, at);
    }

    fn next_time_event(&self, v: &View<'_>) -> Option<f64> {
        pending(v.mode(DUE))
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = pending(v.mode(DUE)).map_or(0.0, |at| (at - v.t()).max(0.0));
    }
}

/// Relé de passagem: Q sobe com a borda de Trg e desce no fim de `delay`.
/// Por nível (`edge` falso), desce também quando Trg desce antes; por borda,
/// uma nova borda antes do fim recomeça o tempo.
pub struct Pulse {
    pub edge: bool,
}

impl Model for Pulse {
    fn spec(&self) -> Spec {
        Spec::new()
            .signal_in("I")
            .signal_out("Q", Q)
            .param("delay", 3.0)
            .mode("Q")
            .mode("due")
            .mode("trg")
            .phase(Phase::Logic)
            .time_events()
            .output("switchingTimeRel")
    }

    fn residual<S: Scalar>(&self, _e: &mut Eval<'_, S>) {}

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_mode(DUE, NO_TIME);
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let (trg, before) = read(c, 0, TRG);
        let t = c.t();
        let (mut q, mut at) = if !self.edge && !trg {
            (false, NO_TIME)
        } else if trg && !before {
            (true, t + c.param(0).max(0.0))
        } else {
            (high(c.pre(Q)), c.pre(DUE))
        };
        if due(t, at) {
            (q, at) = (false, NO_TIME);
        }
        c.set_mode(Q, level(q));
        c.set_mode(DUE, at);
    }

    fn next_time_event(&self, v: &View<'_>) -> Option<f64> {
        pending(v.mode(DUE))
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = pending(v.mode(DUE)).map_or(0.0, |at| (at - v.t()).max(0.0));
    }
}

/// Gerador de pulsos simétrico: com En (I) alto, Q começa alto e alterna a
/// cada `delay`; com En baixo, Q fica baixo.
pub struct ClockGenerator;

/// Modo do início da fase atual dos geradores.
const LAST: usize = 1;

impl Model for ClockGenerator {
    fn spec(&self) -> Spec {
        Spec::new().signal_in("I").signal_out("Q", Q).param("delay", 0.5).mode("Q").mode("last").phase(Phase::Logic).time_events()
    }

    fn residual<S: Scalar>(&self, _e: &mut Eval<'_, S>) {}

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_mode(LAST, NO_TIME);
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let (t, last, q) = (c.t(), c.pre(LAST), high(c.pre(Q)));
        let (q, last) = if !high(c.signal(0)) {
            (false, NO_TIME)
        } else if last == NO_TIME {
            (true, t)
        } else if due(t, last + c.param(0).max(1e-9)) {
            (!q, t)
        } else {
            (q, last)
        };
        c.set_mode(Q, level(q));
        c.set_mode(LAST, last);
    }

    fn next_time_event(&self, v: &View<'_>) -> Option<f64> {
        pending(v.mode(LAST)).map(|last| last + v.param(0).max(1e-9))
    }
}

/// Gerador de pulsos assíncrono: com En (I1) alto, pulso de `delayOn` e pausa
/// de `delayOff`, começando pelo pulso; INV (I2) inverte a saída só com En alto.
pub struct PulseGenerator;

const PHASE: usize = 2;

impl PulseGenerator {
    fn duration(v_phase: f64, p: impl Fn(usize) -> f64) -> f64 {
        p(if high(v_phase) { 0 } else { 1 }).max(1e-9)
    }
}

impl Model for PulseGenerator {
    fn spec(&self) -> Spec {
        Spec::new()
            .signal_in("I1")
            .signal_in("I2")
            .signal_out("Q", Q)
            .param("delayOn", 3.0)
            .param("delayOff", 1.0)
            .mode("Q")
            .mode("last")
            .mode("phase")
            .phase(Phase::Logic)
            .time_events()
    }

    fn residual<S: Scalar>(&self, _e: &mut Eval<'_, S>) {}

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_mode(LAST, NO_TIME);
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let (t, last, phase) = (c.t(), c.pre(LAST), c.pre(PHASE));
        let en = high(c.signal(0));
        let (phase, last) = if !en {
            (0.0, NO_TIME)
        } else if last == NO_TIME {
            (1.0, t)
        } else if due(t, last + Self::duration(phase, |k| c.param(k))) {
            (1.0 - phase, t)
        } else {
            (phase, last)
        };
        c.set_mode(PHASE, phase);
        c.set_mode(LAST, last);
        c.set_mode(Q, level(en && (high(phase) != high(c.signal(1)))));
    }

    fn next_time_event(&self, v: &View<'_>) -> Option<f64> {
        pending(v.mode(LAST)).map(|last| last + Self::duration(v.mode(PHASE), |k| v.param(k)))
    }
}

/// Temporizador: Q alto de `onTime` a `offTime` e, com repetição, de novo a
/// cada `repetitionTime`. `BITMASK` (Modelo proposto): bit 0 liga, bit 1
/// desliga, bit 2 repete; 7 usa os três.
pub struct TimeSwitch;

const IDX: usize = 1;

impl TimeSwitch {
    /// Instante da troca de índice `idx` (pares ligam, ímpares desligam).
    fn boundary(idx: f64, p: impl Fn(usize) -> f64) -> Option<f64> {
        let mask = p(3).round() as i64;
        let (on, off, rep) = (p(0), p(1), p(2).max(1e-9));
        let odd = idx as i64 % 2 == 1;
        if mask & 1 == 0 || (odd && mask & 2 == 0) || (mask & 4 == 0 && idx >= 2.0) {
            return None;
        }
        Some((idx / 2.0).floor() * rep + if odd { off } else { on })
    }
}

impl Model for TimeSwitch {
    fn spec(&self) -> Spec {
        Spec::new()
            .signal_out("Q", Q)
            .param("onTime", 10.0)
            .param("offTime", 30.0)
            .param("repetitionTime", 60.0)
            .param("BITMASK", 7.0)
            .mode("Q")
            .mode("idx")
            .phase(Phase::Logic)
            .time_events()
            .output("switchingTimeRel")
    }

    fn residual<S: Scalar>(&self, _e: &mut Eval<'_, S>) {}

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let mut idx = c.pre(IDX);
        while Self::boundary(idx, |k| c.param(k)).is_some_and(|b| due(c.t(), b)) {
            idx += 1.0;
        }
        c.set_mode(IDX, idx);
        c.set_mode(Q, level(idx as i64 % 2 == 1));
    }

    fn next_time_event(&self, v: &View<'_>) -> Option<f64> {
        Self::boundary(v.mode(IDX), |k| v.param(k))
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = Self::boundary(v.mode(IDX), |k| v.param(k)).map_or(0.0, |b| (b - v.t()).max(0.0));
    }
}

/// Gatilho de frequência: conta as bordas de subida em Fre (I) em cada
/// intervalo de `gateTime` a partir da partida; no fim do intervalo, Q sobe
/// com frequência acima de `TH` e desce com frequência até `TL`.
pub struct FrequencyTrigger;

const COUNT: usize = 1;
const END: usize = 2;
const FRE: usize = 3;

impl Model for FrequencyTrigger {
    fn spec(&self) -> Spec {
        Spec::new()
            .signal_in("I")
            .signal_out("Q", Q)
            .param("TH", 6.0)
            .param("TL", 2.0)
            .param("gateTime", 5.0)
            .mode("Q")
            .mode("count")
            .mode("end")
            .mode("fre")
            .phase(Phase::Logic)
            .time_events()
    }

    fn residual<S: Scalar>(&self, _e: &mut Eval<'_, S>) {}

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_mode(END, c.param(2).max(1e-9));
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let (fre, before) = read(c, 0, FRE);
        let (t, gate) = (c.t(), c.param(2).max(1e-9));
        let (mut n, mut q, mut end) = (c.pre(COUNT), high(c.pre(Q)), c.pre(END));
        if due(t, end) {
            let f = n / gate;
            if f > c.param(0) {
                q = true;
            } else if f <= c.param(1) {
                q = false;
            }
            n = 0.0;
            while due(t, end) {
                end += gate;
            }
        }
        if fre && !before {
            n += 1.0;
        }
        c.set_mode(COUNT, n);
        c.set_mode(END, end);
        c.set_mode(Q, level(q));
    }

    fn next_time_event(&self, v: &View<'_>) -> Option<f64> {
        Some(v.mode(END))
    }
}
