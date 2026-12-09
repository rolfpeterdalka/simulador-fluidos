//! Pneumática (seção 14). Pressões absolutas nos nós; vazões mássicas
//! positivas entrando no componente (3.1). Parâmetros de pressão do Anexo A
//! e saídas de pressão são relativos à pressão atmosférica da página (14.1),
//! por isso cada modelo guarda `p_atm`.
//!
//! - `iso6358`: vazão em restrições (14.2), usada por todos os demais.
//! - um arquivo por família de componentes.

pub mod check;
pub mod cylinder;
pub mod directional;
pub mod groups;
pub mod iso6358;
pub mod line;
pub mod logic;
pub mod multi_cylinder;
pub mod muscle;
pub mod pressure;
pub mod proportional;
pub mod restriction;
pub mod rotary;
pub mod sensors;
pub mod stepper;
pub mod supply;
pub mod terminal;
pub mod timing;
pub mod vacuum;

use iso6358::{B_DEFAULT, mass_flow};
use sf_system::Scalar;

/// Faixa das esferas e membranas sem mola (retenção sem mola, alternadora,
/// simultaneidade, escape rápido): 0,005 MPa (14.6, 14.14, Modelo proposto).
pub const DP_BALL: f64 = 5e3;

/// Limiar de sinais pneumáticos (temporizador, contador): 0,2 MPa relativos,
/// com histerese de 0,05 MPa (14.14).
pub const SIGNAL_ON: f64 = 2e5;
pub const SIGNAL_OFF: f64 = 1.5e5;

/// ṁ de 1 para 2 por uma restrição de condutância `c_si` com b = 0,4 (14.2).
#[inline]
pub fn flow<S: Scalar>(c_si: f64, p1: S, p2: S) -> S {
    mass_flow(c_si, B_DEFAULT, p1, p2)
}

/// Novo estado de um sinal com histerese: liga em `on`, desliga abaixo de `off`.
#[inline]
pub fn hysteresis(active: bool, value: f64, on: f64, off: f64) -> bool {
    if active { value >= off } else { value >= on }
}
