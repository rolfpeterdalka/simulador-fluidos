//! Retenções (14.6): sem mola, com mola, pilotada para abrir ou para fechar,
//! e a reguladora de fluxo unidirecional (estrangulador em paralelo com
//! retenção, 14.5). Sentido livre: do conector B (rótulo 1) para A (rótulo 2).

use super::iso6358::c_si_nominal;
use super::{DP_BALL, flow};
use crate::fault::{ERROR_MODE, check_opening};
use crate::laws::{clamp, opening};
use sf_system::{Domain, Eval, Model, Scalar, Spec, View};

/// Retenção de B para A: x = clamp((p_B − p_A − p0)/dp, 0, 1).
/// Sem mola, p0 = 0 e dp = 0,005 MPa (Modelo proposto, 14.6).
pub struct CheckValve {
    pub spring: bool,
}

impl CheckValve {
    fn settings(&self, p: impl Fn(usize) -> f64) -> (f64, f64, f64) {
        if self.spring { (p(0), p(1), p(2)) } else { (0.0, DP_BALL, p(0)) }
    }
}

impl Model for CheckValve {
    fn spec(&self) -> Spec {
        let mut s = Spec::new().port("B", Domain::Pneumatic).port("A", Domain::Pneumatic);
        if self.spring {
            s = s.param("p0", 1e5).param("dpEnd", 5e4);
        }
        s.param("qNN", 136.0 / 46405.0).output("PIC_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (p0, dp, q) = self.settings(|i| e.param(i));
        let (pb, pa) = (e.port(0), e.port(1));
        let m = opening(pb - pa, p0, dp) * flow(c_si_nominal(q), pb, pa);
        e.set_flow(0, m);
        e.set_flow(1, -m);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let (p0, dp, _) = self.settings(|i| v.param(i));
        out[0] = opening(v.port(0) - v.port(1), p0, dp);
    }
}

/// Retenção pilotada (14.6). Para abrir: no sentido bloqueado abre quando
/// `p_X·ratio ≥ p_A + p0` (pressões relativas), x = máximo das aberturas.
/// Para fechar (Modelo proposto): a abertura livre é multiplicada por
/// `clamp((p_B − ratio·p_X)/dp, 0, 1)`, que zera quando `ratio·p_X ≥ p_B`.
pub struct PilotCheck {
    pub p_atm: f64,
    pub to_open: bool,
    pub spring: bool,
}

impl PilotCheck {
    /// (p0, dp, ratio, qNN)
    fn settings(&self, p: impl Fn(usize) -> f64) -> (f64, f64, f64, f64) {
        if self.spring { (p(0), p(1), p(2), p(3)) } else { (0.0, DP_BALL, p(0), p(1)) }
    }

    fn x<S: Scalar>(&self, pb: S, pa: S, px: S, p0: f64, dp: f64, ratio: f64) -> S {
        let free = opening(pb - pa, p0, dp);
        let (pb_rel, pa_rel, px_rel) = (pb - self.p_atm, pa - self.p_atm, px - self.p_atm);
        if self.to_open { free.max(opening(px_rel * ratio - pa_rel, p0, dp)) } else { free * clamp((pb_rel - px_rel * ratio) / dp, 0.0, 1.0) }
    }
}

impl Model for PilotCheck {
    fn spec(&self) -> Spec {
        let mut s = Spec::new().port("B", Domain::Pneumatic).port("A", Domain::Pneumatic).port("X", Domain::Pneumatic);
        if self.spring {
            s = s.param("p0", 1e5).param("dpEnd", 5e4);
        }
        s.param("ratio", 3.3).param("qNN", 108.0 / 46405.0).output("PIC_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (p0, dp, ratio, q) = self.settings(|i| e.param(i));
        let (pb, pa, px) = (e.port(0), e.port(1), e.port(2));
        let m = self.x(pb, pa, px, p0, dp, ratio) * flow(c_si_nominal(q), pb, pa);
        e.set_flow(0, m);
        e.set_flow(1, -m);
        e.set_flow(2, S::cst(0.0));
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let (p0, dp, ratio, _) = self.settings(|i| v.param(i));
        out[0] = self.x(v.port(0), v.port(1), v.port(2), p0, dp, ratio);
    }
}

/// Reguladora de fluxo unidirecional (14.5): estrangulador (nível · q_nN_n)
/// nos dois sentidos, em paralelo com retenção sem mola (q_nN_cv) livre de B para A.
pub struct ThrottleCheck;

impl Model for ThrottleCheck {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("B", Domain::Pneumatic)
            .port("A", Domain::Pneumatic)
            .param("level", 1.0)
            .param("qNN_n", 85.0 / 46405.0)
            .param("qNN_cv", 110.0 / 46405.0)
            .param(ERROR_MODE, 0.0)
            .output("PIC_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (pb, pa) = (e.port(0), e.port(1));
        let level = e.param(0).clamp(0.0, 1.0);
        let throttle = flow(c_si_nominal(e.param(1)) * level, pb, pa);
        let check = check_opening(e.param(3), opening(pb - pa, 0.0, DP_BALL)) * flow(c_si_nominal(e.param(2)), pb, pa);
        let m = throttle + check;
        e.set_flow(0, m);
        e.set_flow(1, -m);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = opening(v.port(0) - v.port(1), 0.0, DP_BALL);
    }
}
