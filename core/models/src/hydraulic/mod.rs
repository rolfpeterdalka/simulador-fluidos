//! Hidráulica (seção 15). Um arquivo por família de componentes; a lei de
//! orifício e o amolecimento do nó perto da pressão de vapor ficam aqui.
//!
//! Convenções: pressões absolutas nos nós (o tanque fica em p_atm), vazão
//! volumétrica em m³/s positiva entrando no componente, saídas de pressão em
//! Pa relativos. Resistências R_H em Pa·s²/m⁶ (o catálogo já vem em SI).

pub mod accumulator;
pub mod actuators;
pub mod check;
pub mod compensator;
pub mod cylinder;
pub mod directional;
pub mod flow_control;
pub mod fluid;
pub mod motor;
pub mod pipe;
pub mod pressure;
pub mod proportional;
pub mod pumps;
pub mod restriction;
pub mod sensors;
pub mod supply;

use crate::constants::{BULK_MODULUS_TESTS, P_VAPOR_OIL_REL};
use crate::laws::clamp;
use sf_system::Scalar;

/// Abaixo desta diferença de pressão a lei de orifício vira reta (15.2).
pub const DP_LAM: f64 = 1000.0;

/// Compliância de uma câmara interna de 1 cm³ (Modelo proposto, D131): as
/// pressões internas das válvulas pilotadas e das divisoras ficam como
/// estados, o que mantém o cálculo estável quando as vazões param.
pub const C_CHAMBER: f64 = 1e-6 / BULK_MODULUS_TESTS;

/// Faixa de amolecimento do nó acima da pressão de vapor (15.3).
pub const DP_VAPOR: f64 = 5e4;

/// Menor fator do módulo efetivo perto da pressão de vapor (15.3).
pub const BULK_FLOOR: f64 = 1e-6;

/// Faixa de regulação das fontes com pressão máxima: 0,5 % (15.4), mínimo 1 kPa.
pub fn regulation_band(p_max: f64) -> f64 {
    (0.005 * p_max.abs()).max(1e3)
}

/// Condutância de orifício k = 1/√R_H.
pub fn k_of(r_h: f64) -> f64 {
    1.0 / r_h.max(1.0).sqrt()
}

/// Lei turbulenta q = k·sinal(Δp)·√|Δp|, reta abaixo de `DP_LAM` (15.2).
pub fn orifice<S: Scalar>(k: f64, dp: S) -> S {
    if dp.value().abs() >= DP_LAM { dp * k / dp.abs().sqrt() } else { dp * (k / DP_LAM.sqrt()) }
}

/// Lei de orifício com condutância variável `k` (abertura já aplicada).
pub fn orifice_k<S: Scalar>(k: S, dp: S) -> S {
    if dp.value().abs() >= DP_LAM { k * dp / dp.abs().sqrt() } else { k * dp / DP_LAM.sqrt() }
}

/// Fator do módulo efetivo E_ef/E' com a pressão relativa (15.3):
/// `clamp((p − p_vap)/Δp_c, 10⁻⁶, 1)`.
pub fn bulk_factor<S: Scalar>(p_rel: S) -> S {
    clamp((p_rel - P_VAPOR_OIL_REL) / DP_VAPOR, BULK_FLOOR, 1.0)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn orificio_continuo_e_simetrico() {
        let k = k_of(3.6e13);
        assert!((orifice(k, 1e6_f64) - k * 1e3).abs() < 1e-15);
        assert!((orifice(k, -1e6_f64) + k * 1e3).abs() < 1e-15);
        let (a, b) = (orifice(k, DP_LAM * (1.0 - 1e-12)), orifice(k, DP_LAM));
        assert!((a - b).abs() < 1e-15);
        assert_eq!(orifice(k, 0.0_f64), 0.0);
    }

    #[test]
    fn amolecimento_perto_da_pressao_de_vapor() {
        assert_eq!(bulk_factor(0.0_f64), 1.0);
        assert_eq!(bulk_factor(P_VAPOR_OIL_REL), BULK_FLOOR);
        assert!((bulk_factor(P_VAPOR_OIL_REL + 2.5e4) - 0.5).abs() < 1e-12);
    }
}
