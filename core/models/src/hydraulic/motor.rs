//! Motor hidráulico (15.14): `I·ω' = V/(2π)·(p1 − p2) − M_ext − f·ω`,
//! `q1 = V/(2π)·ω + G·(p1 − p2)`, `q2 = −q1`. Também o motor com sensor
//! óptico e o medidor de vazão de engrenagens (D133).

use crate::label;
use sf_system::{Domain, Eval, EventCtx, InitCtx, Model, Phase, Scalar, Spec, VarKind, View};
use std::f64::consts::PI;

pub struct HydMotor {
    /// Vazamento padrão da classe (m³/(s·Pa)).
    pub leak: f64,
    /// Deslocamento padrão da classe (m³).
    pub displacement: f64,
}

impl HydMotor {
    fn flow<S: Scalar>(pa: S, pb: S, w: S, vd: f64, g: f64) -> S {
        w * (vd / (2.0 * PI)) + (pa - pb) * g
    }
}

impl Model for HydMotor {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("A", Domain::Hydraulic)
            .port("B", Domain::Hydraulic)
            .state("w", VarKind::AngularSpeed)
            .param("M_ext", 0.0)
            .param("displacement", self.displacement)
            .param("f", 0.0108)
            .param("I", 1e-4)
            .param("GLeak", self.leak)
            .output("q")
            .output("rpm")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (pa, pb, w) = (e.port(0), e.port(1), e.var(0));
        let (m_ext, vd, f, inertia, g) = (e.param(0), e.param(1), e.param(2), e.param(3).max(1e-9), e.param(4));
        e.set_res(0, e.var_dot(0) * inertia - ((pa - pb) * (vd / (2.0 * PI)) - m_ext - w * f));
        let q = Self::flow(pa, pb, w, vd, g);
        e.set_flow(0, q);
        e.set_flow(1, -q);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = Self::flow(v.port(0), v.port(1), v.var(0), v.param(1), v.param(4));
        out[1] = v.var(0);
    }
}

/// Vazamento de 0,0126 l/(min·bar) em m³/(s·Pa).
const LEAK_0126: f64 = 0.0126 / 60000.0 / 1e5;

/// Pulsos do sensor óptico: `n` por volta, meio período ligado.
fn pulse_root(phi: f64, n: f64) -> f64 {
    (phi * n.round()).sin()
}

fn pulse_event(c: &mut EventCtx<'_>, phi: f64, n: f64, mode: usize) {
    let n = n.round();
    let on = if n >= 1.0 && (phi * n).sin() > 0.0 { 1.0 } else { 0.0 };
    if on != c.mode(mode) {
        c.set_mode(mode, on);
        c.state_changed();
    }
}

/// Motor hidráulico com sensor óptico (15.14, D133): o motor de 15.14 com o
/// ângulo φ; a carga é passiva (`M_ext·tanh(2ω)`, contra o movimento) ou
/// ativa (constante; o modo velocidade vale como ativo, como no motor
/// pneumático de D127); S dá `pulsesPerRevolution` pulsos por volta.
pub struct PulseMotor;

impl PulseMotor {
    fn load<S: Scalar>(m_ext: f64, kind: f64, w: S) -> S {
        if kind.round() == 1.0 { (w * 2.0).tanh() * m_ext } else { S::cst(m_ext) }
    }
}

impl Model for PulseMotor {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("A", Domain::Hydraulic)
            .port("B", Domain::Hydraulic)
            .signal_out("S", 0)
            .state("phi", VarKind::Angle)
            .state("w", VarKind::AngularSpeed)
            .param("M_ext", 0.0)
            .param("torqueType", 1.0)
            .param("displacement", 8.2e-6)
            .param("f", 0.0108)
            .param("I", 1e-4)
            .param("GLeak", LEAK_0126)
            .param("pulsesPerRevolution", 3.0)
            .mode("pulse")
            .roots(1)
            .phase(Phase::Mechanical)
            .output("q")
            .output("rpm")
            .output("M_ext_act")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (pa, pb, w) = (e.port(0), e.port(1), e.var(1));
        let (vd, f, inertia, g) = (e.param(2), e.param(3), e.param(4).max(1e-9), e.param(5));
        let load = Self::load(e.param(0), e.param(1), w);
        e.set_res(0, e.var_dot(0) - w);
        e.set_res(1, e.var_dot(1) * inertia - ((pa - pb) * (vd / (2.0 * PI)) - load - w * f));
        let q = HydMotor::flow(pa, pb, w, vd, g);
        e.set_flow(0, q);
        e.set_flow(1, -q);
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_var(0, 0.0);
        c.set_var(1, 0.0);
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        g[0] = pulse_root(v.var(0), v.param(6));
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let (phi, n) = (c.var(0), c.param(6));
        pulse_event(c, phi, n, 0);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = HydMotor::flow(v.port(0), v.port(1), v.var(1), v.param(2), v.param(5));
        out[1] = v.var(1);
        out[2] = Self::load(v.param(0), v.param(1), v.var(1));
    }
}

/// Medidor de vazão de engrenagens (15.15, D133): rotor como o motor de
/// 15.14 sem carga; mostra a rotação, o volume acumulado e a vazão; o rótulo
/// X leva a tensão `linear(q, q_start, q_end, U_start, U_end)` (`mode` 0
/// ignora o sentido) e S os pulsos por volta.
pub struct GearFlowmeter;

impl GearFlowmeter {
    fn voltage<S: Scalar>(q: S, p: &impl Fn(usize) -> f64) -> S {
        let q = if p(5).round() == 0.0 { q.abs() } else { q };
        label::linear(q, p(6), p(7), p(8), p(9))
    }
}

impl Model for GearFlowmeter {
    fn spec(&self) -> Spec {
        let s = Spec::new()
            .port("A", Domain::Hydraulic)
            .port("B", Domain::Hydraulic)
            .port("X", Domain::Signal)
            .signal_out("S", 0)
            .state("phi", VarKind::Angle)
            .state("w", VarKind::AngularSpeed)
            .state("vol", VarKind::Generic)
            .param("displacement", 8.2e-6)
            .param("f", 0.0108)
            .param("I", 1e-4)
            .param("GLeak", LEAK_0126)
            .param("pulsesPerRevolution", 3.0)
            .param("mode", 1.0)
            .param("q_start", 0.0)
            .param("q_end", 10.0 / 60000.0)
            .param("U_start", 0.0)
            .param("U_end", 10.0);
        label::multipliers(s, "X", 1).mode("pulse").roots(1).phase(Phase::Mechanical).output("rpm").output("vol").output("q_in").output("U_out")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (pa, pb, w) = (e.port(0), e.port(1), e.var(1));
        let (vd, f, inertia, g) = (e.param(0), e.param(1), e.param(2).max(1e-9), e.param(3));
        e.set_res(0, e.var_dot(0) - w);
        e.set_res(1, e.var_dot(1) * inertia - ((pa - pb) * (vd / (2.0 * PI)) - w * f));
        let q = HydMotor::flow(pa, pb, w, vd, g);
        e.set_res(2, e.var_dot(2) - q);
        e.set_flow(0, q);
        e.set_flow(1, -q);
        let p: Vec<f64> = (0..10).map(|i| e.param(i)).collect();
        let u = Self::voltage(q, &|i| p[i]);
        label::drive(e, 2, 3, u);
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        for i in 0..3 {
            c.set_var(i, 0.0);
        }
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        g[0] = pulse_root(v.var(0), v.param(4));
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let (phi, n) = (c.var(0), c.param(4));
        pulse_event(c, phi, n, 0);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let q = HydMotor::flow(v.port(0), v.port(1), v.var(1), v.param(0), v.param(3));
        out[0] = v.var(1);
        out[1] = v.var(2);
        out[2] = q;
        out[3] = Self::voltage(q, &|i| v.param(i));
    }
}
