//! Válvulas de esfera e membrana (14.6, 14.14, Modelo proposto): alternadora
//! (OU), simultaneidade (E) e escape rápido. Posição da esfera
//! `s = clamp((p1 − p2)/0,005 MPa, −1, 1)`.

use super::iso6358::c_si_nominal;
use super::{DP_BALL, flow};
use crate::laws::{clamp, positive};
use sf_system::{Domain, Eval, Model, Scalar, Spec, View};

/// Alternadora (OU) e simultaneidade (E): entradas C1 e C3, saída C2.
/// OU liga a saída à entrada de maior pressão; E, à de menor.
pub struct BallValve {
    pub and: bool,
    /// q_nN padrão da classe, em kg/s.
    pub q_nn: f64,
}

impl Model for BallValve {
    fn spec(&self) -> Spec {
        Spec::new().port("C1", Domain::Pneumatic).port("C2", Domain::Pneumatic).port("C3", Domain::Pneumatic).param("qNN", self.q_nn).output("PIC_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (p1, p2, p3) = (e.port(0), e.port(1), e.port(2));
        let c = c_si_nominal(e.param(0));
        let s = clamp((p1 - p3) / DP_BALL, -1.0, 1.0);
        let (w1, w3) = if self.and { ((-s + 1.0) * 0.5, (s + 1.0) * 0.5) } else { ((s + 1.0) * 0.5, (-s + 1.0) * 0.5) };
        let m1 = w1 * flow(c, p1, p2);
        let m3 = w3 * flow(c, p3, p2);
        e.set_flow(0, m1);
        e.set_flow(1, -m1 - m3);
        e.set_flow(2, m3);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = clamp((v.port(0) - v.port(2)) / DP_BALL, -1.0, 1.0);
    }
}

/// Escape rápido (14.14): 1→2 com C12·max(s, 0); escape 2→3 (atmosfera) com C23·max(−s, 0).
pub struct QuickExhaust {
    pub p_atm: f64,
}

impl Model for QuickExhaust {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("C1", Domain::Pneumatic)
            .port("C2", Domain::Pneumatic)
            .param("q12NN", 300.0 / 46405.0)
            .param("q23NN", 550.0 / 46405.0)
            .output("PIC_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (p1, p2) = (e.port(0), e.port(1));
        let s = clamp((p1 - p2) / DP_BALL, -1.0, 1.0);
        let m12 = positive(s) * flow(c_si_nominal(e.param(0)), p1, p2);
        let m23 = positive(-s) * flow(c_si_nominal(e.param(1)), p2, S::cst(self.p_atm));
        e.set_flow(0, m12);
        e.set_flow(1, -m12 + m23);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = clamp((v.port(0) - v.port(1)) / DP_BALL, -1.0, 1.0);
    }
}

/// Sensor de baixa pressão (sensor de anel, D127, Modelo proposto): o jato
/// alimentado em A sangra para a atmosfera (q_nN 20 l/min). Com o objeto
/// presente (parâmetro `object`, só do modelo, alternado pelo clique), o
/// jato refletido alimenta B por q_nN 5 l/min; B sangra para a atmosfera por
/// q_nN 5 l/min, de modo que sem objeto fica sem pressão. O sinal é fraco:
/// serve para o amplificador de baixa pressão.
pub struct RingSensor {
    pub p_atm: f64,
}

impl RingSensor {
    const Q_JET: f64 = 20.0 / 46405.0;
    const Q_SIGNAL: f64 = 5.0 / 46405.0;
}

impl Model for RingSensor {
    fn spec(&self) -> Spec {
        // Saída `object` (só do modelo): o símbolo mostra a peça diante do jato.
        Spec::new().port("A", Domain::Pneumatic).port("B", Domain::Pneumatic).param("object", 0.0).output("object")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (a, b) = (e.port(0), e.port(1));
        let atm = S::cst(self.p_atm);
        let jet = flow(c_si_nominal(Self::Q_JET), a, atm);
        let c = c_si_nominal(Self::Q_SIGNAL);
        let reflected = if e.param(0) >= 0.5 { flow(c, a, b) } else { S::cst(0.0) };
        let bleed = flow(c, b, atm);
        e.set_flow(0, jet + reflected);
        e.set_flow(1, bleed - reflected);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = v.param(0);
    }
}
