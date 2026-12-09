//! Modelos de falha (11.1, Modelo proposto): o parâmetro `error_mode` escolhe
//! a falha da classe pelo índice da lista do Anexo A (0 = livre de falhas).
//! É um parâmetro como os outros: vem da configuração de falha ativa (11.2),
//! e o reparo (11.3) o volta a 0 durante a simulação. Cada modelo com falhas
//! o declara junto com os parâmetros de falha da classe (`*_err`), com os
//! padrões do Anexo A em SI.

/// Parâmetro que escolhe a falha.
pub const ERROR_MODE: &str = "error_mode";

/// Índice da falha a partir do valor do parâmetro; ilegível ou negativo, 0.
pub fn case(v: f64) -> u32 {
    if v.is_finite() && v >= 0.5 { v.round().min(f64::from(u32::MAX)) as u32 } else { 0 }
}

/// Abertura de uma retenção com as falhas 1 (sempre fechada) e 2 (sempre
/// aberta) da classe, pelo valor de `error_mode`; as outras não a mudam.
pub fn check_opening<S: sf_system::Scalar>(error_mode: f64, normal: S) -> S {
    match case(error_mode) {
        1 => S::cst(0.0),
        2 => S::cst(1.0),
        _ => normal,
    }
}

/// Valor nominal trocado pela escala linear de falha: `slope·u + offset` (14, 15).
pub fn linear_scale(u: f64, slope: f64, offset: f64) -> f64 {
    slope * u + offset
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn indice_arredonda_e_ignora_lixo() {
        assert_eq!(case(0.0), 0);
        assert_eq!(case(2.0), 2);
        assert_eq!(case(2.4), 2);
        assert_eq!(case(-3.0), 0);
        assert_eq!(case(f64::NAN), 0);
        assert_eq!(linear_scale(3e6, 0.5, 0.0), 1.5e6);
    }
}
