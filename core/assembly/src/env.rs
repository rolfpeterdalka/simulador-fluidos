use crate::description::SimOptionsDesc;
use sf_models::constants::{J_NODE_MIN, R_AIR, T0, V_NODE_HYDRAULIC, V_NODE_PNEUMATIC};
use sf_system::Domain;

/// Condutância mínima dos nós elétricos (S).
pub const GMIN: f64 = 1e-12;

/// Ambiente da página em SI, visto pelas fábricas e pelas regras de nó.
#[derive(Clone, Debug)]
pub struct Env {
    pub atmospheric_pressure: f64,
    pub ambient_temperature: f64,
    pub bulk_modulus: f64,
}

impl Env {
    pub fn from_options(o: &SimOptionsDesc) -> Self {
        Self { atmospheric_pressure: o.atmospheric_pressure, ambient_temperature: o.ambient_temperature, bulk_modulus: o.bulk_modulus }
    }

    /// Volume mínimo do nó do domínio (3.2).
    pub fn default_volume(domain: Domain) -> f64 {
        match domain {
            Domain::Pneumatic => V_NODE_PNEUMATIC,
            Domain::Hydraulic => V_NODE_HYDRAULIC,
            Domain::Rotational => J_NODE_MIN,
            _ => 0.0,
        }
    }

    /// Regra do nó (3.3, 14.3, 18.3): `own_volume` é a soma dos volumes
    /// próprios dos componentes ligados; vale o maior entre ela e o volume padrão.
    pub fn node_rule(&self, domain: Domain, own_volume: f64) -> NodeRule {
        let v = own_volume.max(Self::default_volume(domain));
        match domain {
            Domain::Pneumatic => NodeRule { cap: v / (R_AIR * T0), shunt: 0.0, initial: self.atmospheric_pressure },
            Domain::Hydraulic => NodeRule { cap: v / self.bulk_modulus, shunt: 0.0, initial: self.atmospheric_pressure },
            Domain::Electric => NodeRule { cap: 0.0, shunt: GMIN, initial: 0.0 },
            Domain::Thermal => NodeRule { cap: 0.0, shunt: 0.0, initial: self.ambient_temperature },
            Domain::Rotational => NodeRule { cap: v, shunt: 0.0, initial: 0.0 },
            Domain::Mechanical => NodeRule { cap: 0.0, shunt: 0.0, initial: 0.0 },
            // Condutância mínima: uma régua solta fica em zero em vez de indeterminada.
            Domain::Position | Domain::Signal => NodeRule { cap: 0.0, shunt: GMIN, initial: 0.0 },
        }
    }

    /// Conectores livres deste domínio geram o aviso de conector aberto (3.4).
    pub fn warns_open(domain: Domain) -> bool {
        matches!(domain, Domain::Pneumatic | Domain::Hydraulic | Domain::Electric)
    }
}

/// Termos próprios do nó: `cap·ė + shunt·e` na soma dos fluxos, e o valor inicial.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct NodeRule {
    pub cap: f64,
    pub shunt: f64,
    pub initial: f64,
}
