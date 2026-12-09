//! Voltímetro e amperímetro (16.8): resistência interna entre os terminais
//! (a medição carrega o circuito). Valor eficaz e componente contínua por
//! filtros de primeira ordem com a constante `T` (Modelo proposto, no lugar
//! da janela deslizante). Osciloscópio (9.4): só a entrada do canal 1.

use sf_system::{Domain, Eval, Model, Scalar, Spec, VarKind, View};

pub struct Meter {
    /// Amperímetro (mede a corrente); senão voltímetro.
    pub ammeter: bool,
}

impl Meter {
    const RMS: usize = 0;
    const T: usize = 1;
    const R: usize = 2;

    fn reading<S: Scalar>(&self, u: S, r: f64) -> S {
        if self.ammeter { u / r } else { u }
    }
}

impl Model for Meter {
    fn spec(&self) -> Spec {
        let (r, out, dc) = if self.ammeter { (1e-3, "i", "i_dc") } else { (1e6, "v", "v_dc") };
        Spec::new()
            .port("p", Domain::Electric)
            .port("n", Domain::Electric)
            .state("mean", VarKind::Generic)
            .state("square", VarKind::Generic)
            .param("rms", 0.0)
            .param("T", 0.1)
            .param("R", r)
            .output(out)
            .output(dc)
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let r = e.param(Self::R).max(1e-9);
        let u = e.port(0) - e.port(1);
        let i = u / r;
        e.set_flow(0, i);
        e.set_flow(1, -i);
        let y = self.reading(u, r);
        let t = e.param(Self::T).max(1e-6);
        e.set_res(0, e.var_dot(0) * t - (y - e.var(0)));
        e.set_res(1, e.var_dot(1) * t - (y * y - e.var(1)));
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let y = self.reading(v.port(0) - v.port(1), v.param(Self::R).max(1e-9));
        out[0] = if v.param(Self::RMS) != 0.0 { v.var(1).max(0.0).sqrt() } else { y };
        out[1] = v.var(0);
    }
}

/// Osciloscópio (9.4): entrada do canal 1 entre p e n, com a resistência de
/// entrada `R` (10 MΩ). Saídas: `v`, a tensão medida (p − n), e `vn`, o
/// potencial do borne n. Os canais 2 a 4, o disparo e a tela ficam na interface.
pub struct Oscilloscope;

impl Model for Oscilloscope {
    fn spec(&self) -> Spec {
        Spec::new().port("p", Domain::Electric).port("n", Domain::Electric).param("R", 1e7).output("v").output("vn")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let i = (e.port(0) - e.port(1)) / e.param(0).max(1e-3);
        e.set_flow(0, i);
        e.set_flow(1, -i);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = v.port(0) - v.port(1);
        out[1] = v.port(1);
    }
}
