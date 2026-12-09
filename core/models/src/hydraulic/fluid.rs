//! Propriedades do óleo (15.1, 15.10): viscosidade pela equação de Walther,
//! `log10(log10(ν + 0,7)) = A − B·log10(T)`, com ν em mm²/s e T em K,
//! ajustada por dois pontos (40 °C e 100 °C).

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Walther {
    pub a: f64,
    pub b: f64,
}

const KELVIN: f64 = 273.15;

fn ww(nu: f64) -> f64 {
    (nu + 0.7).log10().log10()
}

impl Walther {
    /// Constantes pelos dois pontos (ν em mm²/s, temperaturas em °C).
    pub fn from_points(nu1: f64, t1_c: f64, nu2: f64, t2_c: f64) -> Self {
        let (x1, x2) = ((t1_c + KELVIN).log10(), (t2_c + KELVIN).log10());
        let b = (ww(nu1) - ww(nu2)) / (x2 - x1);
        Self { a: ww(nu1) + b * x1, b }
    }

    /// Fluido padrão da página: 22 mm²/s a 40 °C e 4,4 mm²/s a 100 °C.
    pub fn page_default() -> Self {
        Self::from_points(22.0, 40.0, 4.4, 100.0)
    }

    /// Viscosidade cinemática em mm²/s na temperatura em °C.
    pub fn nu(&self, t_c: f64) -> f64 {
        10f64.powf(10f64.powf(self.a - self.b * (t_c + KELVIN).log10())) - 0.7
    }
}
