//! Registro das classes implementadas: classe do catálogo -> fábrica do
//! modelo. Um arquivo por domínio; `valve_config` lê a configuração do editor
//! de válvulas (5.7), comum à pneumática e à hidráulica.
//!
//! Para ligar uma classe nova: escreva o modelo em `sf-models` e acrescente
//! uma linha `r.register(...)` no arquivo do domínio.

mod automotive;
mod digital;
mod electric;
mod generic;
mod hydraulic;
mod mech;
mod pneumatic;
pub mod valve_config;

use crate::description::ComponentDesc;
use crate::registry::Registry;

pub fn register_all(r: &mut Registry) {
    generic::register(r);
    pneumatic::register(r);
    hydraulic::register(r);
    electric::register(r);
    digital::register(r);
    mech::register(r);
    automotive::register(r);
}

/// Parâmetro em SI da descrição, ou o padrão da classe.
fn param(d: &ComponentDesc, name: &str, default: f64) -> f64 {
    d.params.get(name).copied().unwrap_or(default)
}

/// Parâmetro booleano da descrição (0 ou 1), ou o padrão da classe.
fn flag(d: &ComponentDesc, name: &str, default: bool) -> bool {
    d.params.get(name).map_or(default, |v| *v != 0.0)
}
