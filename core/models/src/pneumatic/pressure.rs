//! Válvulas de pressão (14.6, 14.14): redutoras (2 vias e com alívio),
//! compensadoras normalmente fechada (que, com X na entrada, faz a função de
//! alívio) e normalmente aberta, e válvula de sequência.

use super::iso6358::c_si_nominal;
use super::{DP_BALL, flow, hysteresis};
use crate::laws::{clamp, closing, opening};
use sf_system::{Domain, Eval, EventCtx, Model, Phase, Scalar, Spec, View};

/// Redutora de pressão de B (entrada, rótulo 1) para A (saída, rótulo 2):
/// x = clamp((p0 − p_A,rel)/dp, 0, 1). Com alívio (3 vias, Modelo proposto),
/// o escape de A para a atmosfera abre com `p_A,rel − p0` na mesma faixa.
pub struct Reducer {
    pub p_atm: f64,
    pub relieving: bool,
    /// Ident da faixa de regulagem na classe (`dp1` ou `dpEnd`).
    pub dp_name: &'static str,
    /// Tem a saída `p` (com manômetro).
    pub manometer: bool,
}

impl Model for Reducer {
    fn spec(&self) -> Spec {
        let mut s = Spec::new()
            .port("B", Domain::Pneumatic)
            .port("A", Domain::Pneumatic)
            .param("p0", 4e5)
            .param(self.dp_name, 5e4)
            .param("qNN", 300.0 / 46405.0);
        if self.manometer {
            s = s.output("p");
        }
        s.output("PIC_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (pb, pa) = (e.port(0), e.port(1));
        let (p0, dp, c) = (e.param(0), e.param(1), c_si_nominal(e.param(2)));
        let pa_rel = pa - self.p_atm;
        let m_in = closing(pa_rel, p0, dp) * flow(c, pb, pa);
        let m_relief = if self.relieving { opening(pa_rel, p0, dp) * flow(c, pa, S::cst(self.p_atm)) } else { S::cst(0.0) };
        e.set_flow(0, m_in);
        e.set_flow(1, -m_in + m_relief);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let pa_rel = v.port(1) - self.p_atm;
        let x = closing(pa_rel, v.param(0), v.param(1));
        if self.manometer {
            out[0] = pa_rel;
            out[1] = x;
        } else {
            out[0] = x;
        }
    }
}

/// Compensadora de pressão (14.6): caminho B–A controlado por p_X − p_XS.
/// Normalmente fechada (`opener`) abre com a diferença acima de p0;
/// normalmente aberta fecha com ela.
pub struct Compensator {
    pub opener: bool,
}

impl Compensator {
    fn x<S: Scalar>(&self, ctrl: S, p0: f64, dp: f64) -> S {
        if self.opener { opening(ctrl, p0, dp) } else { closing(ctrl, p0, dp) }
    }
}

impl Model for Compensator {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("B", Domain::Pneumatic)
            .port("A", Domain::Pneumatic)
            .port("X", Domain::Pneumatic)
            .port("XS", Domain::Pneumatic)
            .param("p0", 4e5)
            .param("dpEnd", 5e4)
            .param("qNN", 300.0 / 46405.0)
            .output("PIC_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (pb, pa) = (e.port(0), e.port(1));
        let x = self.x(e.port(2) - e.port(3), e.param(0), e.param(1));
        let m = x * flow(c_si_nominal(e.param(2)), pb, pa);
        e.set_flow(0, m);
        e.set_flow(1, -m);
        e.set_flow(2, S::cst(0.0));
        e.set_flow(3, S::cst(0.0));
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = self.x(v.port(2) - v.port(3), v.param(0), v.param(1));
    }
}

/// Válvula de sequência (14.14): a parte de pressão, pilotada por C12, comuta
/// uma 3/2 (C1 alimentação, C2 saída, escape interno) ao passar de p0, com
/// histerese de 0,005 MPa (Modelo proposto) e mudança de estado.
pub struct SequenceValve {
    pub p_atm: f64,
}

impl SequenceValve {
    const C2: usize = 0;
    const C12: usize = 1;
    const C1: usize = 2;
    const OPEN: usize = 0;
}

impl Model for SequenceValve {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("C2", Domain::Pneumatic)
            .port("C12", Domain::Pneumatic)
            .port("C1", Domain::Pneumatic)
            .param("p0", 3e5)
            .param("qNN", 100.0 / 46405.0)
            .mode("open")
            .roots(2)
            .phase(Phase::Mechanical)
            .output("PIC_DV_x")
            .output("PIC_PV_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (p1, p2) = (e.port(Self::C1), e.port(Self::C2));
        let c = c_si_nominal(e.param(1));
        let open = e.mode(Self::OPEN);
        let m12 = flow(c, p1, p2) * open;
        let m23 = flow(c, p2, S::cst(self.p_atm)) * (1.0 - open);
        e.set_flow(Self::C1, m12);
        e.set_flow(Self::C2, -m12 + m23);
        e.set_flow(Self::C12, S::cst(0.0));
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        let p = v.port(Self::C12) - self.p_atm;
        g[0] = p - v.param(0);
        g[1] = p - (v.param(0) - DP_BALL);
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let p = c.port(Self::C12) - self.p_atm;
        let p0 = c.param(0);
        let open = hysteresis(c.mode(Self::OPEN) != 0.0, p, p0, p0 - DP_BALL);
        let m = if open { 1.0 } else { 0.0 };
        if m != c.mode(Self::OPEN) {
            c.set_mode(Self::OPEN, m);
            c.state_changed();
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let p = v.port(Self::C12) - self.p_atm;
        out[0] = v.mode(Self::OPEN);
        out[1] = clamp((p - (v.param(0) - DP_BALL)) / DP_BALL, 0.0, 1.0);
    }
}
