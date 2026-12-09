//! Sensores e instrumentos pneumáticos (14.16). Manômetros e pressostatos
//! são comuns aos domínios e ficam em `crate::gauge`; aqui fica o medidor de
//! vazão (vazão normal).

use super::flow;
use super::iso6358::c_si_nominal;
use crate::constants::RHO_N;
use sf_system::{Domain, Eval, Model, Scalar, Spec, VarKind, View};

pub use crate::gauge::{Manometer, PressureSwitch, Sensing};

/// Medidor de vazão (14.16): restrição de q_nN alto entre A e B; saídas
/// vazão mássica de A para B e volume normal acumulado.
pub struct Flowmeter;

impl Model for Flowmeter {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("A", Domain::Pneumatic)
            .port("B", Domain::Pneumatic)
            .state("vol", VarKind::Generic)
            .param("qNN", 2000.0 / 46405.0)
            .output("m_dot")
            .output("vol")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let m = flow(c_si_nominal(e.param(0)), e.port(0), e.port(1));
        e.set_flow(0, m);
        e.set_flow(1, -m);
        e.set_res(0, e.var_dot(0) - m / RHO_N);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = flow(c_si_nominal(v.param(0)), v.port(0), v.port(1));
        out[1] = v.var(0);
    }
}
