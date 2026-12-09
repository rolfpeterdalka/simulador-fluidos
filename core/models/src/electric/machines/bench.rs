//! Bancada de teste de motores e solenoide linear (16.9).

use super::smooth_sign;
use sf_system::{Domain, Eval, Model, Scalar, Spec, View};

/// Bancada de teste (Modelo proposto): carga no eixo MR com inércia J.
/// Desligada, só a inércia. Grandeza controlada: 1 torque passivo
/// (`tau_in`, oposto à rotação), 2 torque ativo (`tau_in` aplicado no
/// sentido positivo), 3 rotação imposta (`rpm_in`) por um regulador
/// proporcional rígido (1000 N·m·s/rad); todos limitados a `tauMax`.
/// Saídas: `minusRpm`, a rotação vista da bancada (−ω), e `tau_active`, o
/// torque que ela aplica.
pub struct EngineTestBench;

/// Ganho do regulador de rotação (N·m·s/rad).
const K_SPEED: f64 = 1000.0;

impl EngineTestBench {
    /// Torque que a bancada absorve do eixo (fluxo do conector), sem a inércia.
    fn load<S: Scalar>(w: S, p: impl Fn(usize) -> f64) -> S {
        if p(0) == 0.0 {
            return S::cst(0.0);
        }
        let max = p(4).max(1e-9);
        let tau_in = p(2).clamp(-max, max);
        match p(1).round() as i32 {
            2 => S::cst(-tau_in),
            3 => ((w - p(3)) * (K_SPEED / max)).tanh() * max,
            _ => smooth_sign(w) * tau_in.abs(),
        }
    }
}

impl Model for EngineTestBench {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("MR", Domain::Rotational)
            .param("isOn", 0.0)
            .param("controlledQuantity", 1.0)
            .param("tau_in", 0.0)
            .param("rpm_in", 0.0)
            .param("tauMax", 100.0)
            .param("J", 1e-4)
            .output("minusRpm")
            .output("tau_active")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let w = e.port(0);
        let load = Self::load(w, |k| e.param(k));
        let flow = e.port_dot(0) * e.param(5).max(1e-9) + load;
        e.set_flow(0, flow);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let w = v.port(0);
        out[0] = -w;
        out[1] = Self::load(w, |k| v.param(k));
    }
}

/// Solenoide linear (16.9): resistor de 20 Ω entre p e n.
pub struct LinearSolenoid;

impl Model for LinearSolenoid {
    fn spec(&self) -> Spec {
        Spec::new().port("p", Domain::Electric).port("n", Domain::Electric).param("R", 20.0).output("v").output("i")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let i = (e.port(0) - e.port(1)) / e.param(0).max(1e-6);
        e.set_flow(0, i);
        e.set_flow(1, -i);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let u = v.port(0) - v.port(1);
        out[0] = u;
        out[1] = u / v.param(0).max(1e-6);
    }
}
