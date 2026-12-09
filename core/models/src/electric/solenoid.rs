//! Solenoide de válvula (16.4): resistor R entre A e B, energizado com
//! |u| ≥ vMin; o sinal E aciona o lado da válvula ligado por rótulo (3.5, 10.1).

use sf_system::{Domain, Eval, EventCtx, Model, Phase, Scalar, Spec, View};

pub struct ValveSolenoid;

impl ValveSolenoid {
    const R: usize = 0;
    const V_MIN: usize = 1;
}

impl Model for ValveSolenoid {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("A", Domain::Electric)
            .port("B", Domain::Electric)
            .signal_out("E", 0)
            .param("R", 90.0)
            .param("vMin", 20.0)
            .param("actuated", 0.0)
            .mode("energized")
            .roots(2)
            .phase(Phase::Electrical)
            .output("mode")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let i = (e.port(0) - e.port(1)) / e.param(Self::R).max(1e-9);
        e.set_flow(0, i);
        e.set_flow(1, -i);
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        let u = v.port(0) - v.port(1);
        g[0] = u - v.param(Self::V_MIN);
        g[1] = -u - v.param(Self::V_MIN);
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let u = c.port(0) - c.port(1);
        let on = if u.abs() >= c.param(Self::V_MIN) { 1.0 } else { 0.0 };
        if on != c.mode(0) {
            c.set_mode(0, on);
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = v.mode(0);
    }
}
