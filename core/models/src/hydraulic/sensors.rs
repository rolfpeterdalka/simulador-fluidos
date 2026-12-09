//! Sensores hidráulicos (15.15). Manômetros e pressostatos ficam em
//! `crate::gauge`; aqui o medidor de vazão: restrição `rT` e volume acumulado.

use super::{k_of, orifice};
use sf_system::{Domain, Eval, Model, Scalar, Spec, VarKind, View};

pub struct Flowmeter;

impl Model for Flowmeter {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("A", Domain::Hydraulic)
            .port("B", Domain::Hydraulic)
            .state("vol", VarKind::Generic)
            .param("rT", 0.001 * super::restriction::BAR_MIN2_L2)
            .output("q")
            .output("vol")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let q = orifice(k_of(e.param(0)), e.port(0) - e.port(1));
        e.set_flow(0, q);
        e.set_flow(1, -q);
        e.set_res(0, e.var_dot(0) - q);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = orifice(k_of(v.param(0)), v.port(0) - v.port(1));
        out[1] = v.var(0);
    }
}

/// Termômetro (15.15, D133): a temperatura do fluido da página (constante,
/// sem modelo térmico), a viscosidade de Walther do fluido padrão e a
/// massa específica do óleo.
pub struct Thermometer {
    /// Temperatura do fluido em K.
    pub t: f64,
}

impl Model for Thermometer {
    fn spec(&self) -> Spec {
        Spec::new().port("A", Domain::Hydraulic).output("T").output("nu").output("rho")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        e.set_flow(0, S::cst(0.0));
    }

    fn outputs(&self, _v: &View<'_>, out: &mut [f64]) {
        out[0] = self.t;
        out[1] = super::fluid::Walther::page_default().nu(self.t - 273.15) * 1e-6;
        out[2] = crate::constants::RHO_OIL;
    }
}
