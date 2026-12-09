//! Temporizador e contador pneumáticos (14.14). Sinais com limiar de
//! 0,2 MPa relativos e histerese de 0,05 MPa.

use super::iso6358::c_si_nominal;
use super::{SIGNAL_OFF, SIGNAL_ON, flow, hysteresis};
use sf_system::{Domain, Eval, EventCtx, InitCtx, Model, Phase, Scalar, Spec, View};

/// Temporizador pneumático: válvula 3/2 (C1 alimentação, C2 saída, C3 escape)
/// que comuta `delayTime` depois de o sinal de comando ficar ativo; sem sinal
/// volta e o retardo recomeça (Modelo proposto: recomeço imediato).
/// Normalmente fechado (Timer1): o sinal é a pressão em C1. Normalmente
/// aberto (Timer2): o sinal é a pressão em PL.
pub struct Timer {
    pub p_atm: f64,
    pub normally_open: bool,
}

impl Timer {
    const C2: usize = 0;
    const C1: usize = 1;
    const SIGNAL: usize = 0;
    const T_START: usize = 1;
    const SWITCHED: usize = 2;

    fn c3(&self) -> usize {
        if self.normally_open { 3 } else { 2 }
    }

    fn control(&self) -> usize {
        if self.normally_open { 2 } else { Self::C1 }
    }

    /// Caminho 1→2 aberto.
    fn passes(&self, switched: bool) -> bool {
        switched != self.normally_open
    }
}

impl Model for Timer {
    fn spec(&self) -> Spec {
        let mut s = Spec::new().port("C2", Domain::Pneumatic).port("C1", Domain::Pneumatic);
        if self.normally_open {
            s = s.port("PL", Domain::Pneumatic);
        }
        s.port("C3", Domain::Pneumatic)
            .param("delayTime", 3.0)
            .param("qNN", 50.0 / 46405.0)
            .mode("signal")
            .mode("t_start")
            .mode("switched")
            .roots(2)
            .phase(Phase::Mechanical)
            .time_events()
            .output("switchingTimeRel")
            .output("posNo")
            .output("PIC_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let c = c_si_nominal(e.param(1));
        let (p1, p2, p3) = (e.port(Self::C1), e.port(Self::C2), e.port(self.c3()));
        let open12 = self.passes(e.mode(Self::SWITCHED) != 0.0);
        let (m12, m23) = if open12 { (flow(c, p1, p2), S::cst(0.0)) } else { (S::cst(0.0), flow(c, p2, p3)) };
        e.set_flow(Self::C1, m12);
        e.set_flow(Self::C2, -m12 + m23);
        e.set_flow(self.c3(), -m23);
        if self.normally_open {
            e.set_flow(2, S::cst(0.0));
        }
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_mode(Self::T_START, 0.0);
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        let p = v.port(self.control()) - self.p_atm;
        g[0] = p - SIGNAL_ON;
        g[1] = p - SIGNAL_OFF;
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let p = c.port(self.control()) - self.p_atm;
        let was = c.mode(Self::SIGNAL) != 0.0;
        let active = hysteresis(was, p, SIGNAL_ON, SIGNAL_OFF);
        if active && !was {
            c.set_mode(Self::SIGNAL, 1.0);
            c.set_mode(Self::T_START, c.t());
        } else if !active && was {
            c.set_mode(Self::SIGNAL, 0.0);
            if c.mode(Self::SWITCHED) != 0.0 {
                c.set_mode(Self::SWITCHED, 0.0);
                c.state_changed();
            }
        }
        let due = c.mode(Self::T_START) + c.param(0);
        if c.mode(Self::SIGNAL) != 0.0 && c.mode(Self::SWITCHED) == 0.0 && c.t() >= due - 1e-12 * due.abs().max(1.0) {
            c.set_mode(Self::SWITCHED, 1.0);
            c.state_changed();
        }
    }

    fn next_time_event(&self, v: &View<'_>) -> Option<f64> {
        (v.mode(Self::SIGNAL) != 0.0 && v.mode(Self::SWITCHED) == 0.0).then(|| v.mode(Self::T_START) + v.param(0))
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let (signal, switched) = (v.mode(Self::SIGNAL) != 0.0, v.mode(Self::SWITCHED) != 0.0);
        let delay = v.param(0);
        out[0] = if switched {
            0.0
        } else if signal {
            (v.mode(Self::T_START) + delay - v.t()).max(0.0)
        } else {
            delay
        };
        out[1] = if switched { 2.0 } else { 1.0 };
        out[2] = if switched { 1.0 } else { 0.0 };
    }
}

/// Contador pneumático (14.14): C1 alimentação, C2 saída, C3 sinal de
/// contagem (12), C4 reposição (10). Conta para trás a cada borda de subida
/// em C3; em zero libera 1→2 até ser reposto por C4 ou pela entrada `mode`
/// (clique). Escape interno para a atmosfera.
pub struct Counter {
    pub p_atm: f64,
}

impl Counter {
    const C1: usize = 0;
    const C2: usize = 1;
    const C3: usize = 2;
    const C4: usize = 3;
    const P_CLICK: usize = 0;
    const P_END: usize = 1;
    const COUNT: usize = 0;
    const S12: usize = 1;
    const S10: usize = 2;
    const RELEASED: usize = 3;
}

impl Model for Counter {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("C1", Domain::Pneumatic)
            .port("C2", Domain::Pneumatic)
            .port("C3", Domain::Pneumatic)
            .port("C4", Domain::Pneumatic)
            .param("mode", 0.0)
            .param("counterEnd", 3.0)
            .param("qNN", 60.0 / 46405.0)
            .mode("count")
            .mode("s12")
            .mode("s10")
            .mode("released")
            .roots(4)
            .phase(Phase::Mechanical)
            .output("counterOut")
            .output("PIC_mode")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let c = c_si_nominal(e.param(2));
        let (p1, p2) = (e.port(Self::C1), e.port(Self::C2));
        let (m12, m23) = if e.mode(Self::RELEASED) != 0.0 { (flow(c, p1, p2), S::cst(0.0)) } else { (S::cst(0.0), flow(c, p2, S::cst(self.p_atm))) };
        e.set_flow(Self::C1, m12);
        e.set_flow(Self::C2, -m12 + m23);
        e.set_flow(Self::C3, S::cst(0.0));
        e.set_flow(Self::C4, S::cst(0.0));
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        let n = c.param(Self::P_END).round().max(0.0);
        c.set_mode(Self::COUNT, n);
        c.set_mode(Self::RELEASED, if n <= 0.0 { 1.0 } else { 0.0 });
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        let p12 = v.port(Self::C3) - self.p_atm;
        let p10 = v.port(Self::C4) - self.p_atm;
        g[0] = p12 - SIGNAL_ON;
        g[1] = p12 - SIGNAL_OFF;
        g[2] = p10 - SIGNAL_ON;
        g[3] = p10 - SIGNAL_OFF;
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let p12 = c.port(Self::C3) - self.p_atm;
        let p10 = c.port(Self::C4) - self.p_atm;
        let s12_old = c.mode(Self::S12) != 0.0;
        let s12 = hysteresis(s12_old, p12, SIGNAL_ON, SIGNAL_OFF);
        let s10 = hysteresis(c.mode(Self::S10) != 0.0, p10, SIGNAL_ON, SIGNAL_OFF);
        c.set_mode(Self::S12, if s12 { 1.0 } else { 0.0 });
        c.set_mode(Self::S10, if s10 { 1.0 } else { 0.0 });
        let released_old = c.mode(Self::RELEASED);
        if s10 || c.param(Self::P_CLICK) != 0.0 {
            let n = c.param(Self::P_END).round().max(0.0);
            c.set_mode(Self::COUNT, n);
            c.set_mode(Self::RELEASED, if n <= 0.0 { 1.0 } else { 0.0 });
        } else if s12 && !s12_old && c.mode(Self::COUNT) > 0.0 {
            let n = c.mode(Self::COUNT) - 1.0;
            c.set_mode(Self::COUNT, n);
            if n <= 0.0 {
                c.set_mode(Self::RELEASED, 1.0);
            }
        }
        if c.mode(Self::RELEASED) != released_old {
            c.state_changed();
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = v.mode(Self::COUNT);
        out[1] = v.mode(Self::RELEASED);
    }
}
