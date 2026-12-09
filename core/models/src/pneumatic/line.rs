//! Linha pneumática longa (14.9), modelo empírico pelo comprimento e pelo
//! diâmetro interno (Modelo proposto, D101): elemento ISO 6358 com a
//! condutância e a razão crítica do tubo. O volume do tubo vai para os nós
//! das pontas (a fábrica soma metade em cada um).

use super::flow;
use super::iso6358::c_si_nominal;
use super::iso6358::mass_flow;
use super::restriction::CLOG_QNN;
use crate::constants::{R_AIR, RHO0, T0};
use crate::fault::{self, ERROR_MODE};
use sf_system::{Domain, Eval, Model, Scalar, Spec};
use std::f64::consts::PI;

/// Fator de atrito de Darcy do tubo (turbulento liso típico).
pub const LAMBDA: f64 = 0.025;
/// Perda na saída do tubo, em alturas dinâmicas.
pub const ZETA: f64 = 1.0;

/// Condutância sônica (SI) e razão crítica do tubo de comprimento `l` e
/// diâmetro `d`. `C = A·√(1−b) / (ρ0·√(R·T0)·√(ζ + λ·L/d))` dá, para Δp
/// pequeno, a mesma vazão da perda de Darcy-Weisbach; `b = 0,5/(1 + λ·L/(2d))`
/// cai com o comprimento, como nos tubos longos.
pub fn tube_element(l: f64, d: f64) -> (f64, f64) {
    let a = PI * d * d / 4.0;
    let ratio = LAMBDA * l / d;
    let b = 0.5 / (1.0 + ratio / 2.0);
    let c = a * (1.0 - b).sqrt() / (RHO0 * (R_AIR * T0).sqrt() * (ZETA + ratio).sqrt());
    (c, b)
}

/// Volume interno do tubo.
pub fn tube_volume(l: f64, d: f64) -> f64 {
    PI * d * d / 4.0 * l
}

/// Linha longa com o modelo empírico (`model-type` 2).
pub struct LongLine {
    /// q_nN padrão da classe (kg/s), declarado para a janela de propriedades.
    pub q_nn: f64,
}

impl Model for LongLine {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("A", Domain::Pneumatic)
            .port("B", Domain::Pneumatic)
            .param("L", 0.5)
            .param("d", 0.0025)
            .param("qNN", self.q_nn)
            .param(ERROR_MODE, 0.0)
            .param("qNN_err", CLOG_QNN)
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        // Falha 1 (14.9): entupida, resistência simples com o q_nN de falha.
        let m = if fault::case(e.param(3)) == 1 {
            flow(c_si_nominal(e.param(4)), e.port(0), e.port(1))
        } else {
            let (c, b) = tube_element(e.param(0).max(1e-4), e.param(1).max(1e-5));
            mass_flow(c, b, e.port(0), e.port(1))
        };
        e.set_flow(0, m);
        e.set_flow(1, -m);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn tubo_curto_e_longo() {
        // Tubo curto: perto de um orifício (b perto de 0,5, C ≈ 2·10⁻³·A).
        let (c, b) = tube_element(1e-4, 0.004);
        let a = PI * 0.004 * 0.004 / 4.0;
        assert!((b - 0.5).abs() < 1e-3);
        assert!((c / a - 2.05e-3).abs() < 2e-5, "{}", c / a);
        // Mais longo: menos condutância e razão crítica menor.
        let (c2, b2) = tube_element(0.5, 0.0025);
        let (c3, b3) = tube_element(5.0, 0.0025);
        assert!(c3 < c2 && b3 < b2 && b3 > 0.0);
    }
}
