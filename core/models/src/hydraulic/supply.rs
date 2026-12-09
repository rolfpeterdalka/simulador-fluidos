//! Alimentação hidráulica (15.4, 15.1): grupo simplificado, bomba de
//! deslocamento fixo, grupo de acionamento com válvula de alívio interna,
//! tanque, e o amolecimento de cada nó perto da pressão de vapor (15.3).

use super::{DP_VAPOR, bulk_factor, k_of, orifice, regulation_band};
use crate::constants::P_VAPOR_OIL_REL;
use crate::laws::{clamp, opening};
use sf_system::{Domain, Eval, Model, Scalar, Spec, View};
use std::f64::consts::PI;

/// Condutância interna do tanque (m³/(s·Pa)), 600 l/(min·bar): 2 l/min geram
/// 33 Pa. Fonte de pressão quase ideal (Modelo proposto, como as fontes
/// elétricas de 16.1), para que tanques no mesmo nó não fiquem redundantes.
pub const G_TANK: f64 = 1e-6;

/// Enchimento da bomba pela sucção (Modelo proposto, 15.3/15.4): cai a zero
/// quando a pressão da sucção chega à de vapor; a bomba com sucção bloqueada
/// perde vazão e a sucção para em p_vap.
pub(super) fn suction_fill<S: Scalar>(pb_rel: S) -> S {
    clamp((pb_rel - P_VAPOR_OIL_REL) / DP_VAPOR, 0.0, 1.0)
}

/// Grupo simplificado (15.4): `q = q0·clamp((p_max − p)/Δp_r, 0, 1) − G·p`,
/// com tanque interno.
pub struct SimpleSource {
    pub p_atm: f64,
}

impl SimpleSource {
    fn delivery<S: Scalar>(&self, p: S, q0: f64, p_max: f64, gl: f64) -> S {
        let p_rel = p - self.p_atm;
        clamp((-p_rel + p_max) / regulation_band(p_max), 0.0, 1.0) * q0.max(0.0) - p_rel * gl
    }
}

impl Model for SimpleSource {
    fn spec(&self) -> Spec {
        Spec::new().port("A", Domain::Hydraulic).param("q0", 2.0 / 60_000.0).param("p0", 6e6).param("GL", 0.0).output("q").output("p")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let q = self.delivery(e.port(0), e.param(0), e.param(1), e.param(2));
        e.set_flow(0, -q);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = self.delivery(v.port(0), v.param(0), v.param(1), v.param(2));
        out[1] = v.port(0) - self.p_atm;
    }
}

/// Bomba de deslocamento fixo (15.4): de B (sucção) para A (pressão),
/// `q = n·V_d/(2π)` até perto de p_max, com a redução do grupo simplificado;
/// vazamento interno de A para B. Sucção bloqueada: a pressão cai até a de
/// vapor (amolecimento do nó).
pub struct Pump {
    pub p_atm: f64,
    /// Deslocamento variável (D134): `flowRateRatio` multiplica a vazão.
    pub variable: bool,
}

impl Pump {
    fn delivery<S: Scalar>(&self, pa: S, pb: S, v: impl Fn(usize) -> f64) -> S {
        let o = usize::from(self.variable);
        let ratio = if self.variable { v(2).clamp(0.0, 1.0) } else { 1.0 };
        let (n, vd, p_max, gl) = (v(0), v(1), v(2 + o), v(3 + o));
        let geo = (n * vd / (2.0 * PI)).max(0.0) * ratio;
        let fill = suction_fill(pb - self.p_atm);
        clamp((-pa + self.p_atm + p_max) / regulation_band(p_max), 0.0, 1.0) * fill * geo - (pa - pb) * gl
    }
}

impl Model for Pump {
    fn spec(&self) -> Spec {
        let s = Spec::new()
            .port("A", Domain::Hydraulic)
            .port("B", Domain::Hydraulic)
            .param("rpm", 1320.0 * 2.0 * PI / 60.0)
            .param("displacement", 1.6e-6);
        let s = if self.variable { s.param("flowRateRatio", 1.0) } else { s };
        s.param("pMax", 6e6).param("GL", 0.0).output("q").output("p")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let q = self.delivery(e.port(0), e.port(1), |i| e.param(i));
        e.set_flow(0, -q);
        e.set_flow(1, q);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = self.delivery(v.port(0), v.port(1), |i| v.param(i));
        out[1] = v.port(0) - self.p_atm;
    }
}

/// Grupo de acionamento (15.4): bomba `n·V_d − G·p_P` com tanque interno,
/// válvula de alívio interna de P para o tanque (abertura p0, faixa dpEnd,
/// R_H rT) e conector de tanque T.
pub struct PumpUnit {
    pub p_atm: f64,
}

impl PumpUnit {
    const P0: usize = 0;
    const DP_END: usize = 1;
    const RT: usize = 2;
    const RPM: usize = 5;
    const DISP: usize = 6;
    const GL: usize = 7;

    fn pump<S: Scalar>(&self, p_rel: S, v: &impl Fn(usize) -> f64) -> S {
        -(p_rel * v(Self::GL)) + (v(Self::RPM) * v(Self::DISP) / (2.0 * PI)).max(0.0)
    }

    fn relief<S: Scalar>(&self, p_rel: S, v: &impl Fn(usize) -> f64) -> (S, S) {
        let x = opening(p_rel, v(Self::P0), v(Self::DP_END));
        (x, x * orifice(k_of(v(Self::RT)), p_rel))
    }
}

impl Model for PumpUnit {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("P", Domain::Hydraulic)
            .port("T", Domain::Hydraulic)
            .param("p0", 6e6)
            .param("dpEnd", 1e6)
            .param("rT", 0.1 * 3.6e14)
            .param("tq", 20.0 / 60_000.0)
            .param("tp", 40e6)
            .param("rpm", 1450.0 * 2.0 * PI / 60.0)
            .param("displacement", 1.6e-6)
            .param("GL", 0.002 / 60_000.0 / 1e5)
            .output("p")
            .output("q0")
            .output("PIC_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let p_rel = e.port(0) - self.p_atm;
        let v = |i| e.param(i);
        let (_, q_relief) = self.relief(p_rel, &v);
        let q = self.pump(p_rel, &v);
        e.set_flow(0, q_relief - q);
        // Tanque interno.
        e.set_flow(1, (e.port(1) - self.p_atm) * G_TANK);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let p_rel = v.port(0) - self.p_atm;
        let r = |i| v.param(i);
        out[0] = p_rel;
        out[1] = self.pump(p_rel, &r);
        out[2] = self.relief(p_rel, &r).0;
    }
}

/// Tanque (15.1): pressão relativa zero e capacidade infinita, pela
/// condutância `G_TANK` para a atmosfera.
pub struct Tank {
    pub p_atm: f64,
}

impl Model for Tank {
    fn spec(&self) -> Spec {
        Spec::new().port("A", Domain::Hydraulic)
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        e.set_flow(0, (e.port(0) - self.p_atm) * G_TANK);
    }
}

/// Amolecimento do nó (15.3): ligado pela montagem a cada nó hidráulico, soma
/// à capacitância do nó `V/E'·(1/fator − 1)`, de modo que o nó inteiro tenha o
/// módulo efetivo `E'·fator` perto da pressão de vapor.
pub struct NodeCompliance {
    pub p_atm: f64,
    pub bulk: f64,
    pub volume: f64,
}

impl Model for NodeCompliance {
    fn spec(&self) -> Spec {
        Spec::new().port("A", Domain::Hydraulic)
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let f = bulk_factor(e.port(0) - self.p_atm);
        let extra = (S::cst(1.0) / f - 1.0) * (self.volume / self.bulk.max(1.0));
        e.set_flow(0, extra * e.port_dot(0));
    }
}
