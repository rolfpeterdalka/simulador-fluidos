//! Blocos combinacionais, com borda, constantes, marcador e memórias do
//! módulo lógico (17.2).

use super::{high, level, read};
use crate::digital::gates::GateKind;
use crate::timing::{CYCLE, NO_TIME, due, pending};
use sf_system::{Eval, EventCtx, InitCtx, Model, Phase, Scalar, Spec, View};

/// Porta de blocos (E, NÃO-E, OU, NÃO-OU, OU exclusivo, NÃO).
pub struct Gate {
    pub kind: GateKind,
    pub inputs: &'static [&'static str],
}

impl Gate {
    fn free(&self) -> f64 {
        if matches!(self.kind, GateKind::And | GateKind::Nand) { 1.0 } else { 0.0 }
    }
}

impl Model for Gate {
    fn spec(&self) -> Spec {
        let mut s = Spec::new();
        for i in self.inputs {
            s = s.signal_in_free(*i, self.free());
        }
        s.signal_out("Q", 0).mode("Q").phase(Phase::Logic)
    }

    fn residual<S: Scalar>(&self, _e: &mut Eval<'_, S>) {}

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let mut x = [false; 4];
        for (k, v) in x[..self.inputs.len()].iter_mut().enumerate() {
            *v = high(c.signal(k));
        }
        c.set_mode(0, level(self.kind.apply(&x[..self.inputs.len()])));
    }
}

/// E e NÃO-E com borda: pulso de um ciclo quando todas as entradas ficam
/// altas e alguma estava baixa no ciclo anterior (E), ou quando alguma fica
/// baixa e todas estavam altas (NÃO-E).
pub struct EdgeGate {
    pub nand: bool,
}

const EDGE_INPUTS: [&str; 3] = ["I1", "I2", "I3"];

impl Model for EdgeGate {
    fn spec(&self) -> Spec {
        let mut s = Spec::new();
        for i in EDGE_INPUTS {
            s = s.signal_in_free(i, 1.0);
        }
        s.signal_out("Q", 0).mode("Q").mode("due").mode("l1").mode("l2").mode("l3").phase(Phase::Logic).time_events()
    }

    fn residual<S: Scalar>(&self, _e: &mut Eval<'_, S>) {}

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_mode(1, NO_TIME);
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let (mut now, mut before) = ([false; 3], [false; 3]);
        for k in 0..3 {
            (now[k], before[k]) = read(c, k, 2 + k);
        }
        let q = if self.nand { now.iter().any(|&v| !v) && before.iter().all(|&v| v) } else { now.iter().all(|&v| v) && before.iter().any(|&v| !v) };
        c.set_mode(0, level(q));
        // O próximo ciclo encerra o pulso.
        c.set_mode(1, if q { c.t() + CYCLE } else { NO_TIME });
    }

    fn next_time_event(&self, v: &View<'_>) -> Option<f64> {
        pending(v.mode(1))
    }
}

/// Nível alto ou baixo constante.
pub struct Constant {
    pub high: bool,
}

impl Model for Constant {
    fn spec(&self) -> Spec {
        Spec::new().signal_out("Q", 0).mode("Q")
    }

    fn residual<S: Scalar>(&self, _e: &mut Eval<'_, S>) {}

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_mode(0, level(self.high));
    }
}

/// Marcador (armazenamento): repete a entrada um ciclo depois, partindo de
/// `startValue`; fecha laços de realimentação com o valor do ciclo anterior.
pub struct Marker;

impl Model for Marker {
    fn spec(&self) -> Spec {
        Spec::new()
            .signal_in("I")
            .signal_out("Q", 0)
            .param("startValue", 0.0)
            .mode("Q")
            .mode("due")
            .phase(Phase::Logic)
            .time_events()
            .output("Q_Value")
    }

    fn residual<S: Scalar>(&self, _e: &mut Eval<'_, S>) {}

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_mode(0, level(c.param(0) != 0.0));
        c.set_mode(1, NO_TIME);
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let (target, q) = (high(c.signal(0)), high(c.pre(0)));
        let at = c.pre(1);
        if target == q {
            c.set_mode(1, NO_TIME);
        } else if at == NO_TIME {
            c.set_mode(1, c.t() + CYCLE);
        } else if due(c.t(), at) {
            c.set_mode(0, level(target));
            c.set_mode(1, NO_TIME);
        }
    }

    fn next_time_event(&self, v: &View<'_>) -> Option<f64> {
        pending(v.mode(1))
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = v.mode(0);
    }
}

/// Auto-retenção: S liga, R desliga (R prevalece).
pub struct Latch;

impl Model for Latch {
    fn spec(&self) -> Spec {
        Spec::new().signal_in("I1").signal_in("I2").signal_out("Q", 0).mode("Q").phase(Phase::Logic)
    }

    fn residual<S: Scalar>(&self, _e: &mut Eval<'_, S>) {}

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let (s, r) = (high(c.signal(0)), high(c.signal(1)));
        let q = !r && (s || high(c.pre(0)));
        c.set_mode(0, level(q));
    }
}

/// Relé de impulso: cada borda de subida em Trg (I1) alterna Q; R (I2) zera.
pub struct ImpulseRelay;

impl Model for ImpulseRelay {
    fn spec(&self) -> Spec {
        Spec::new().signal_in("I1").signal_in("I2").signal_out("Q", 0).mode("Q").mode("trg").phase(Phase::Logic)
    }

    fn residual<S: Scalar>(&self, _e: &mut Eval<'_, S>) {}

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let (trg, before) = read(c, 0, 1);
        let q = high(c.pre(0));
        let q = if high(c.signal(1)) {
            false
        } else if trg && !before {
            !q
        } else {
            q
        };
        c.set_mode(0, level(q));
    }
}

/// Contador crescente e decrescente: R (I1) alto zera e bloqueia; cada borda
/// de subida em Cnt (I2) soma 1, ou subtrai com Dir (I3) alto, sem passar
/// de 0; Q alto com contagem ≥ `counterEnd`.
pub struct UpDownCounter;

impl Model for UpDownCounter {
    fn spec(&self) -> Spec {
        Spec::new()
            .signal_in("I1")
            .signal_in("I2")
            .signal_in("I3")
            .signal_out("Q", 0)
            .param("counterEnd", 5.0)
            .mode("Q")
            .mode("count")
            .mode("cnt")
            .phase(Phase::Logic)
            .output("counter")
    }

    fn residual<S: Scalar>(&self, _e: &mut Eval<'_, S>) {}

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let (cnt, before) = read(c, 1, 2);
        let mut n = c.pre(1);
        if high(c.signal(0)) {
            n = 0.0;
        } else if cnt && !before {
            n = if high(c.signal(2)) { (n - 1.0).max(0.0) } else { n + 1.0 };
        }
        c.set_mode(1, n);
        c.set_mode(0, level(n >= c.param(0).round()));
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = v.mode(1);
    }
}
