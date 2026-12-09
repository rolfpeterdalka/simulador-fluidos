//! Motor DC simples de 24 V (16.9, Modelo proposto): `k = 24 V/ω0`,
//! `R_a = 5 Ω`, sem indutância, `J = 10⁻⁴ kg·m²`;
//! `J·dω/dt = k·i − M_ext`, `i = (u − k·ω)/R_a`. Saída de rotação em rad/s.

use sf_system::{Domain, Eval, Model, Scalar, Spec, VarKind, View};

pub struct SimpleDcMotor;

const U_REF: f64 = 24.0;
const R_A: f64 = 5.0;
const J: f64 = 1e-4;

impl SimpleDcMotor {
    fn k(w0: f64) -> f64 {
        U_REF / w0.max(1e-6)
    }
}

impl Model for SimpleDcMotor {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("p", Domain::Electric)
            .port("n", Domain::Electric)
            .state("w", VarKind::AngularSpeed)
            .param("MExt", 0.0)
            .param("n_noload", 75.0 * std::f64::consts::PI / 30.0)
            .output("rpm")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let k = Self::k(e.param(1));
        let w = e.var(0);
        let i = (e.port(0) - e.port(1) - w * k) / R_A;
        e.set_flow(0, i);
        e.set_flow(1, -i);
        e.set_res(0, e.var_dot(0) * J - (i * k - e.param(0)));
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = v.var(0);
    }
}
