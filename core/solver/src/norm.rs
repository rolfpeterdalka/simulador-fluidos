//! Pesos e normas de erro (18.4).

/// `w_i = 1 / (rtol·|z_i| + atol_i)`.
pub fn error_weights(z: &[f64], rtol: f64, atol: &[f64], w: &mut [f64]) {
    for i in 0..z.len() {
        w[i] = 1.0 / (rtol * z[i].abs() + atol[i]);
    }
}

/// Norma RMS ponderada; com máscara, só entram as posições marcadas.
pub fn wrms(v: &[f64], w: &[f64], mask: Option<&[bool]>) -> f64 {
    let mut acc = 0.0;
    let mut count = 0usize;
    for i in 0..v.len() {
        if mask.is_none_or(|m| m[i]) {
            let e = v[i] * w[i];
            acc += e * e;
            count += 1;
        }
    }
    if count == 0 { 0.0 } else { (acc / count as f64).sqrt() }
}

pub fn norm2(v: &[f64]) -> f64 {
    v.iter().map(|x| x * x).sum::<f64>().sqrt()
}
