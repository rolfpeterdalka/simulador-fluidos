//! Vazão mássica em restrições pela norma ISO 6358 (14.2): condutância sônica
//! C e razão crítica b, com regularização linear perto de Δp = 0.

use crate::constants::{LPM_PER_GPS, RHO0};
use sf_system::Scalar;

/// Razão crítica de todos os componentes, exceto o silenciador.
pub const B_DEFAULT: f64 = 0.4;
/// Razão crítica do silenciador.
pub const B_SILENCER: f64 = 0.3;
/// Acima desta razão p2/p1 a vazão vira uma reta até zero (Modelo proposto, 14.2).
pub const R_LAM: f64 = 0.999;

/// C em l/(s·bar) para SI, m³/(s·Pa).
pub fn c_to_si(c: f64) -> f64 {
    c * 1e-8
}

/// Fator da elipse do regime subcrítico para a razão r.
fn ellipse(r: f64, b: f64) -> f64 {
    let x = (r - b) / (1.0 - b);
    (1.0 - x * x).max(0.0).sqrt()
}

/// l/min de vazão nominal por unidade de C nas condições nominais
/// (p1 = 0,7 MPa, p2 = 0,6 MPa, b = 0,4): 249,21.
pub fn nominal_factor() -> f64 {
    LPM_PER_GPS * 7.0 * RHO0 * ellipse(6.0 / 7.0, B_DEFAULT)
}

/// l/min de vazão nominal por unidade de C do silenciador (escoamento crítico
/// de 0,7 MPa para a atmosfera): 384,77.
pub fn silencer_factor() -> f64 {
    LPM_PER_GPS * 7.0 * RHO0
}

/// Vazão nominal padrão q_nN (l/min) para C (l/(s·bar)).
pub fn nominal_flow_to_c(q_nn: f64) -> f64 {
    q_nn / nominal_factor()
}

/// Vazão nominal do silenciador (l/min) para C (l/(s·bar)).
pub fn silencer_flow_to_c(q_nn: f64) -> f64 {
    q_nn / silencer_factor()
}

/// Condutância do bocal de resistência mínima (14.8) e dos escapes livres
/// (3.4): C = 20 l/(s·bar), em SI.
pub const C_FREE: f64 = 20e-8;

/// C em SI a partir da vazão nominal padrão em SI (kg/s, como no Anexo A
/// convertido): ṁ nominal = C · 0,7 MPa · ρ0 · elipse(6/7, 0,4).
#[inline]
pub fn c_si_nominal(q_nn_mass: f64) -> f64 {
    q_nn_mass / (7e5 * RHO0 * ellipse(6.0 / 7.0, B_DEFAULT))
}

/// C em SI do silenciador a partir da vazão nominal em kg/s (escoamento crítico de 0,7 MPa).
#[inline]
pub fn c_si_silencer(q_nn_mass: f64) -> f64 {
    q_nn_mass / (7e5 * RHO0)
}

/// C em SI de um consumo crítico medido a 0,6 MPa relativos (gerador de vácuo, 14.12).
#[inline]
pub fn c_si_critical_at_6bar(q_mass: f64) -> f64 {
    q_mass / (7e5 * RHO0)
}

/// ṁ (kg/s) de `pu` para `pd`, com pu ≥ pd (pressões absolutas em Pa).
fn forward<S: Scalar>(c_si: f64, b: f64, pu: S, pd: S) -> S {
    if pu.value() <= 0.0 {
        return S::cst(0.0);
    }
    let k = pu * (c_si * RHO0);
    let r = pd / pu;
    let rv = r.value();
    if rv <= b {
        k
    } else if rv <= R_LAM {
        let x = (r - b) / (1.0 - b);
        k * (-(x * x) + 1.0).sqrt()
    } else {
        k * ((-r + 1.0) * (ellipse(R_LAM, b) / (1.0 - R_LAM)))
    }
}

/// ṁ (kg/s) de 1 para 2, simétrico: negativo quando p2 > p1 (14.2).
pub fn mass_flow<S: Scalar>(c_si: f64, b: f64, p1: S, p2: S) -> S {
    if p1.value() >= p2.value() { forward(c_si, b, p1, p2) } else { -forward(c_si, b, p2, p1) }
}

#[cfg(test)]
mod tests {
    use super::*;
    use sf_system::Dual;

    fn close(a: f64, b: f64, rel: f64) -> bool {
        (a - b).abs() <= rel * b.abs()
    }

    #[test]
    fn conversoes_21_1() {
        assert!(close(nominal_factor(), 249.21, 1e-4), "{}", nominal_factor());
        assert!((nominal_flow_to_c(60.0) - 0.2408).abs() < 5e-5);
        assert!((nominal_flow_to_c(100.0) - 0.4013).abs() < 5e-5);
        assert!((nominal_flow_to_c(500.0) - 2.006).abs() < 5e-4);
        assert!(close(silencer_factor(), 384.76, 1e-4), "{}", silencer_factor());
        assert!((silencer_flow_to_c(2050.0) - 5.328).abs() < 5e-4);
    }

    #[test]
    fn vazao_nominal_volta_ao_valor() {
        let c = nominal_flow_to_c(60.0);
        let m = mass_flow(c_to_si(c), B_DEFAULT, 7e5, 6e5);
        let q = m * 1000.0 * LPM_PER_GPS;
        assert!(close(q, 60.0, 1e-9), "{q}");
    }

    #[test]
    fn critico_nao_depende_de_p2_e_reverso_e_simetrico() {
        let c = c_to_si(1.0);
        let a = mass_flow(c, B_DEFAULT, 7e5, 1e5);
        let b = mass_flow(c, B_DEFAULT, 7e5, 2e5);
        assert_eq!(a, b);
        assert_eq!(mass_flow(c, B_DEFAULT, 1e5, 7e5), -a);
        assert_eq!(mass_flow(c, B_DEFAULT, 3e5, 3e5), 0.0);
    }

    #[test]
    fn regularizacao_continua_e_derivada_finita() {
        let c = c_to_si(1.0);
        let p1 = 5e5;
        let at = |r: f64| mass_flow(c, B_DEFAULT, p1, r * p1);
        let (left, right) = (at(R_LAM - 1e-12), at(R_LAM + 1e-12));
        assert!((left - right).abs() <= 1e-8 * left.abs());
        let d = mass_flow(c, B_DEFAULT, Dual::constant(p1), Dual::new(p1, 1.0)).d;
        assert!(d.is_finite() && d < 0.0);
        let d_rev = mass_flow(c, B_DEFAULT, Dual::constant(p1), Dual::new(p1 * (1.0 + 1e-9), 1.0)).d;
        assert!(close(d_rev, d, 1e-4), "{d} {d_rev}");
    }
}
