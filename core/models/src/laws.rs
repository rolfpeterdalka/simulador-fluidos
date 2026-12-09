//! Leis auxiliares genéricas no escalar, comuns aos domínios: saturações,
//! aberturas contra mola (14.6, 15.7) e curvas lineares por partes.

use sf_system::Scalar;

/// x limitado a [lo, hi]; fora da faixa a derivada é nula.
#[inline]
pub fn clamp<S: Scalar>(x: S, lo: f64, hi: f64) -> S {
    let v = x.value();
    if v <= lo {
        S::cst(lo)
    } else if v >= hi {
        S::cst(hi)
    } else {
        x
    }
}

/// max(x, 0).
#[inline]
pub fn positive<S: Scalar>(x: S) -> S {
    if x.value() > 0.0 { x } else { S::cst(0.0) }
}

/// Abertura contra mola (14.6): `clamp((ctrl − p0) / dp, 0, 1)`.
#[inline]
pub fn opening<S: Scalar>(ctrl: S, p0: f64, dp: f64) -> S {
    clamp((ctrl - p0) / dp.max(1e-9), 0.0, 1.0)
}

/// Abertura de válvula que fecha com a pressão (redutoras): `clamp((p0 − ctrl) / dp, 0, 1)`.
#[inline]
pub fn closing<S: Scalar>(ctrl: S, p0: f64, dp: f64) -> S {
    clamp((-ctrl + p0) / dp.max(1e-9), 0.0, 1.0)
}

/// Curva linear por partes em pares (x, y) ordenados por x; constante fora das pontas.
pub fn piecewise<S: Scalar>(points: &[(f64, f64)], x: S) -> S {
    let Some(&(x_first, y_first)) = points.first() else {
        return S::cst(0.0);
    };
    let v = x.value();
    if v <= x_first {
        return S::cst(y_first);
    }
    for w in points.windows(2) {
        let ((x0, y0), (x1, y1)) = (w[0], w[1]);
        if v <= x1 {
            return if x1 > x0 { (x - x0) * ((y1 - y0) / (x1 - x0)) + y0 } else { S::cst(y1) };
        }
    }
    S::cst(points[points.len() - 1].1)
}

/// Lê pares "{x1, y1, x2, y2, ...}" (perfis de força, 14.10), com fatores de escala.
pub fn parse_pairs(text: &str, sx: f64, sy: f64) -> Result<Vec<(f64, f64)>, String> {
    let inner = text.trim().trim_start_matches('{').trim_end_matches('}');
    let nums: Vec<f64> = inner
        .split([',', ';'])
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(|s| s.parse::<f64>().map_err(|_| format!("número inválido no perfil: {s}")))
        .collect::<Result<_, _>>()?;
    if !nums.len().is_multiple_of(2) {
        return Err(format!("perfil com número ímpar de valores: {text}"));
    }
    let mut pts: Vec<(f64, f64)> = nums.chunks(2).map(|c| (c[0] * sx, c[1] * sy)).collect();
    pts.sort_by(|a, b| a.0.total_cmp(&b.0));
    Ok(pts)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn perfil_interpola_e_satura() {
        let p = parse_pairs("{0, 0, 100, 50}", 1e-3, 1.0).unwrap();
        assert_eq!(p, vec![(0.0, 0.0), (0.1, 50.0)]);
        assert_eq!(piecewise(&p, 0.05), 25.0);
        assert_eq!(piecewise(&p, 0.2), 50.0);
        assert_eq!(piecewise(&p, -1.0), 0.0);
        assert!(parse_pairs("{1, 2, 3}", 1.0, 1.0).is_err());
    }

    #[test]
    fn aberturas() {
        assert_eq!(opening(1.5e5, 1e5, 5e4), 1.0);
        assert_eq!(opening(1.25e5, 1e5, 5e4), 0.5);
        assert_eq!(closing(3.75e5, 4e5, 5e4), 0.5);
        assert_eq!(clamp(-2.0, -1.0, 1.0), -1.0);
    }
}
