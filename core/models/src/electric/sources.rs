//! Fontes (16.1, 16.2): fonte de tensão entre os polos, fonte de corrente e
//! potencial para a terra comum. Fontes de tensão com resistência interna de
//! 1 mΩ e vigia de curto-circuito. Falhas (11.1): valor errado de tensão
//! (`U_err`) ou de corrente (`I_err`) no lugar do nominal.

use super::{R_SOURCE, ShortWatch};
use crate::fault::{self, ERROR_MODE};
use sf_system::{Domain, Eval, EventCtx, Model, Phase, Scalar, Spec, View};

const WATCH: ShortWatch = ShortWatch { m0: 0, r0: 0 };

fn watched(s: Spec) -> Spec {
    s.mode("short").mode("short_since").roots(2).phase(Phase::Electrical).time_events()
}

/// Fonte de tensão alternada entre p e n (16.1): u = amplitude · sen(2π · f · t)
/// + deslocamento, com a resistência interna das outras fontes de tensão.
pub struct AcVoltageSource;

impl AcVoltageSource {
    const F: usize = 0;
    const A: usize = 1;
    const OFFSET: usize = 2;

    fn voltage(f: f64, a: f64, offset: f64, t: f64) -> f64 {
        a * (std::f64::consts::TAU * f * t).sin() + offset
    }
}

impl Model for AcVoltageSource {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("p", Domain::Electric)
            .port("n", Domain::Electric)
            .param("frequency", 50.0)
            .param("amplitude", 10.0)
            .param("yOffset", 0.0)
            .output("v")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let u = Self::voltage(e.param(Self::F), e.param(Self::A), e.param(Self::OFFSET), e.t());
        let i = (e.port(0) - e.port(1) - e.source(u)) / R_SOURCE;
        e.set_flow(0, i);
        e.set_flow(1, -i);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = v.port(0) - v.port(1);
    }
}

/// Fonte de tensão constante entre p e n (`v`).
pub struct VoltageSource;

impl VoltageSource {
    /// Tensão: a nominal, ou `U_err` com a falha 1.
    fn volts(p: impl Fn(usize) -> f64) -> f64 {
        if fault::case(p(1)) == 1 { p(2) } else { p(0) }
    }

    fn current<S: Scalar>(u: S, v: f64) -> S {
        (u - v) / R_SOURCE
    }
}

impl Model for VoltageSource {
    fn spec(&self) -> Spec {
        watched(Spec::new().port("p", Domain::Electric).port("n", Domain::Electric).param("v", 12.0).param(ERROR_MODE, 0.0).param("U_err", 0.0))
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let i = Self::current(e.port(0) - e.port(1), e.source(Self::volts(|k| e.param(k))));
        e.set_flow(0, i);
        e.set_flow(1, -i);
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        WATCH.roots(Self::current(v.port(0) - v.port(1), Self::volts(|k| v.param(k))), g);
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        WATCH.event(Self::current(c.port(0) - c.port(1), Self::volts(|k| c.param(k))), c);
    }

    fn next_time_event(&self, v: &View<'_>) -> Option<f64> {
        WATCH.next(v)
    }
}

/// Fonte de corrente constante: `i` sai pelo polo p, com resistência interna
/// `R` em paralelo.
pub struct CurrentSource;

impl Model for CurrentSource {
    fn spec(&self) -> Spec {
        Spec::new().port("p", Domain::Electric).port("n", Domain::Electric).param("i", 1.0).param("R", 1e6).param(ERROR_MODE, 0.0).param("I_err", 0.0)
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let amps = if fault::case(e.param(2)) == 1 { e.param(3) } else { e.param(0) };
        let i = (e.port(0) - e.port(1)) / e.param(1).max(1e-9) - e.source(amps);
        e.set_flow(0, i);
        e.set_flow(1, -i);
    }
}

/// Potencial, conexões 24 V e 0 V, terra (16.1): fonte para a terra comum.
/// Com `switchable` (potencial/terminal), `connToPot` = 0 faz do componente
/// só um ponto de ligação e `switchedOn` = 0 o desliga. Com `faults`, a
/// falha 1 troca o potencial por `U_err`.
pub struct Potential {
    pub port: &'static str,
    pub default: f64,
    pub switchable: bool,
    pub faults: bool,
}

impl Potential {
    const POT: usize = 0;
    const CONN: usize = 1;
    const ON: usize = 2;

    fn active(&self, p: impl Fn(usize) -> f64) -> bool {
        !self.switchable || (p(Self::CONN) != 0.0 && p(Self::ON) != 0.0)
    }

    /// Potencial: o nominal, ou `U_err` com a falha 1.
    fn volts(&self, p: impl Fn(usize) -> f64) -> f64 {
        let base = if self.switchable { 3 } else { 1 };
        if self.faults && fault::case(p(base)) == 1 { p(base + 1) } else { p(Self::POT) }
    }

    fn current<S: Scalar>(&self, e: S, p: impl Fn(usize) -> f64, pot: f64) -> S {
        if self.active(p) { (e - pot) / R_SOURCE } else { S::cst(0.0) }
    }
}

impl Model for Potential {
    fn spec(&self) -> Spec {
        let mut s = Spec::new().port(self.port, Domain::Electric).param("pot", self.default);
        if self.switchable {
            s = s.param("connToPot", 1.0).param("switchedOn", 1.0).output("v");
        }
        if self.faults {
            s = s.param(ERROR_MODE, 0.0).param("U_err", 0.0);
        }
        watched(s)
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let pot = e.source(self.volts(|k| e.param(k)));
        let i = self.current(e.port(0), |k| e.param(k), pot);
        e.set_flow(0, i);
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        WATCH.roots(self.current(v.port(0), |k| v.param(k), self.volts(|k| v.param(k))), g);
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let i = self.current(c.port(0), |k| c.param(k), self.volts(|k| c.param(k)));
        WATCH.event(i, c);
    }

    fn next_time_event(&self, v: &View<'_>) -> Option<f64> {
        WATCH.next(v)
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        if self.switchable {
            out[0] = v.port(0);
        }
    }
}
