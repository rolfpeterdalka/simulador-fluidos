//! Elementos genéricos (testes do núcleo e base de componentes simples).

use crate::description::ComponentDesc;
use crate::registry::{Instance, Registry};
use sf_models::generic::{Capacitor, EffortSource, FixedEffort, FlowSource, Resistor};
use sf_system::Domain;

/// Domínio dos elementos genéricos: opção `domain`, padrão elétrico.
fn domain_of(d: &ComponentDesc) -> Result<Domain, String> {
    match d.options.get("domain") {
        None => Ok(Domain::Electric),
        Some(s) => Domain::parse(s).ok_or_else(|| format!("domínio desconhecido: {s}")),
    }
}

pub fn register(r: &mut Registry) {
    r.register("Generic.Resistor", |d, _| Ok(Instance::new(Resistor { domain: domain_of(d)? })));
    r.register("Generic.Capacitor", |d, _| Ok(Instance::new(Capacitor { domain: domain_of(d)? })));
    r.register("Generic.EffortSource", |d, _| Ok(Instance::new(EffortSource { domain: domain_of(d)? })));
    r.register("Generic.FlowSource", |d, _| Ok(Instance::new(FlowSource { domain: domain_of(d)? })));
    r.register("Generic.FixedEffort", |d, _| Ok(Instance::new(FixedEffort { domain: domain_of(d)? })));
}
