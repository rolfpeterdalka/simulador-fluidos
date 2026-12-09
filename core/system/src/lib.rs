//! Sistema global montado a partir de componentes (18.1).
//!
//! - Cada componente implementa [`Model`]: resíduos locais genéricos no
//!   escalar (f64 ou dual), cruzamentos, eventos por fase e saídas.
//! - O [`Builder`] liga componentes a nós e monta o padrão de esparsidade.
//! - O [`System`] implementa o `Dae` do solver; o [`Runner`] faz partida,
//!   integração, iteração de eventos, comandos, saídas e instantâneos.
//!
//! Para criar um componente novo: um tipo que implementa [`Model`] (ver
//! sf-models). Nada aqui precisa mudar.

mod builder;
mod component;
mod domain;
mod eval;
mod outputs;
mod runner;
mod spec;
mod system;

pub use builder::{BuildError, Builder, CompId, NetId, NodeId};
pub use component::{Component, Model};
pub use domain::{Domain, PHASES, Phase, VarKind};
pub use eval::{Eval, EventCtx, InitCtx, View};
pub use outputs::SampleBuffer;
pub use runner::{RunError, RunOptions, Runner, Snapshot, Stop};
pub use sf_solver::{Dual, Options as SolverOptions, Scalar, Stats};
pub use spec::{ParamSpec, PortSpec, SignalDir, SignalSpec, Spec, VarSpec};
pub use system::{Owner, System};
