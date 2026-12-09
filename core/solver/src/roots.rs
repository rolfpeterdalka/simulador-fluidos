//! Localização do primeiro cruzamento de zero no intervalo de um passo
//! (regula falsi de Illinois sobre o interpolante, 18.2).

#[inline]
pub fn sign(v: f64) -> i8 {
    if v > 0.0 {
        1
    } else if v < 0.0 {
        -1
    } else {
        0
    }
}

/// Houve cruzamento: o sinal anterior era definido e mudou (ou o valor zerou).
#[inline]
pub fn crossed(prev_sign: i8, new: f64) -> bool {
    prev_sign != 0 && sign(new) != prev_sign
}

#[derive(Clone, Debug, PartialEq)]
pub struct Found {
    /// Instante logo após o cruzamento (extremo direito do intervalo final).
    pub t: f64,
    pub which: Vec<usize>,
}

/// Procura o primeiro cruzamento em (t_lo, t_hi]. `signs` diz quais funções
/// estão ativas (sinal definido em t_lo); `eval` calcula todas as g em t.
pub fn locate(t_lo: f64, g_lo: &[f64], signs: &[i8], t_hi: f64, g_hi: &[f64], tol: f64, mut eval: impl FnMut(f64, &mut [f64])) -> Found {
    let n = g_lo.len();
    let (mut a, mut b) = (t_lo, t_hi);
    let mut ga = g_lo.to_vec();
    let mut gb = g_hi.to_vec();
    let mut gm = vec![0.0; n];
    let changed = |x: &[f64], y: &[f64], i: usize| signs[i] != 0 && sign(y[i]) != sign(x[i]);
    let (mut alpha, mut side_prev) = (1.0, 0u8);
    for _ in 0..200 {
        if b - a <= tol {
            break;
        }
        let mut frac: f64 = 0.0;
        for i in 0..n {
            if changed(&ga, &gb, i) {
                let den = gb[i] - alpha * ga[i];
                let f = if den != 0.0 { (gb[i] / den).abs() } else { 0.5 };
                frac = frac.max(f.min(1.0));
            }
        }
        let mut tm = b - frac * (b - a);
        let margin = 0.5 * tol;
        tm = tm.clamp(a + margin, b - margin);
        eval(tm, &mut gm);
        let side = if (0..n).any(|i| changed(&ga, &gm, i)) {
            b = tm;
            gb.copy_from_slice(&gm);
            1
        } else {
            a = tm;
            ga.copy_from_slice(&gm);
            2
        };
        alpha = if side == side_prev { if side == 2 { alpha * 2.0 } else { alpha * 0.5 } } else { 1.0 };
        side_prev = side;
    }
    let which = (0..n).filter(|&i| changed(&ga, &gb, i)).collect();
    Found { t: b, which }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn acha_o_primeiro_de_dois_cruzamentos() {
        // g0 cruza em 0.3, g1 em 0.7: deve sair 0.3.
        let g = |t: f64, out: &mut [f64]| {
            out[0] = (t - 0.3) * (1.0 + t);
            out[1] = t * t - 0.49;
        };
        let (mut lo, mut hi) = (vec![0.0; 2], vec![0.0; 2]);
        g(0.0, &mut lo);
        g(1.0, &mut hi);
        let signs: Vec<i8> = lo.iter().map(|&v| sign(v)).collect();
        let f = locate(0.0, &lo, &signs, 1.0, &hi, 1e-12, g);
        assert!((f.t - 0.3).abs() < 1e-11, "{}", f.t);
        assert_eq!(f.which, vec![0]);
    }
}
