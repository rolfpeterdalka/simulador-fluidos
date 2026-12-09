//! Integrador de DAE implícitas `F(t, z, ż) = 0` (seção 18): BDF de ordem 1 a
//! 5 e passo variável, Newton modificado com LU esparsa, localização de
//! cruzamentos de zero e estado inicial consistente.
//!
//! Este crate não conhece componentes nem circuitos: só o trait [`Dae`].

pub mod bdf;
pub mod dae;
pub mod dual;
pub mod error;
pub mod history;
pub mod init;
pub mod linear;
pub mod norm;
pub mod options;
pub mod roots;
pub mod scalar;

pub use bdf::{Integrator, Stats, StepResult};
pub use dae::{Dae, JacobianKind, Pattern, VarInfo};
pub use dual::Dual;
pub use error::SolverError;
pub use init::InitMethod;
pub use options::Options;
pub use scalar::Scalar;
