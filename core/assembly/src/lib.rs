//! Montagem do modelo (8.2, passos 3 a 9): a interface entrega uma
//! [`CircuitDesc`] (componentes com parâmetros já em SI, ligações entre
//! conectores, saídas observadas); daqui sai o `System` pronto para o `Runner`.
//!
//! - `description`: o formato de entrada (JSON).
//! - `registry` e `classes`: classe do catálogo -> fábrica do modelo. Para
//!   ligar uma classe nova, registre a fábrica em `classes`.
//! - `env`: ambiente da página e regras de nó (capacitância, valor inicial).
//! - `netlist`: união dos conectores ligados em nós e redes digitais.
//! - `build`: monta tudo e produz o relatório.

mod build;
mod classes;
mod description;
mod env;
mod netlist;
mod registry;

pub use build::{Assembly, AssemblyError, ComponentInfo, Report, assemble};
pub use description::{CircuitDesc, ComponentDesc, ObserveDesc, SimOptionsDesc};
pub use env::{Env, NodeRule};
pub use registry::{Factory, Instance, Registry};
