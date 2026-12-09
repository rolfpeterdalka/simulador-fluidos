//! Estimativa dos valores internos das máquinas a partir dos dados de placa
//! (16.9). Funções puras, chamadas na inicialização de cada máquina: a
//! simulação nunca usa os valores internos gravados sem recalculá-los.

use std::f64::consts::{PI, SQRT_2};

/// Valores internos de um motor DC de ímã permanente.
#[derive(Clone, Copy, Debug)]
pub struct DcPm {
    pub k: f64,
    pub r_a: f64,
    pub b_m: f64,
}

/// Bisseção de `f` em (a, b), com f(a) e f(b) de sinais opostos.
fn bisect(f: impl Fn(f64) -> f64, mut a: f64, mut b: f64) -> f64 {
    let fa = f(a);
    for _ in 0..200 {
        let m = 0.5 * (a + b);
        if (f(m) < 0.0) == (fa < 0.0) {
            a = m;
        } else {
            b = m;
        }
    }
    0.5 * (a + b)
}

/// Raiz de `f` em (lo, hi): procura a troca de sinal numa grade logarítmica e refina por bisseção.
fn root(f: impl Fn(f64) -> f64, lo: f64, hi: f64) -> Option<f64> {
    const N: usize = 400;
    let x = |k: usize| lo * (hi / lo).powf(k as f64 / N as f64);
    let mut prev = (x(0), f(x(0)));
    for k in 1..=N {
        let cur = (x(k), f(x(k)));
        if prev.1.is_finite() && cur.1.is_finite() && (prev.1 < 0.0) != (cur.1 < 0.0) {
            return Some(bisect(&f, prev.0, cur.0));
        }
        prev = cur;
    }
    None
}

/// Motor DC de ímã permanente (16.9, 21.8): `U_N = R_a·i_N + k·ω_N`,
/// `P_N = (k·i_N − B_m·ω_N − C_m)·ω_N` e o vazio em `ω0 = (n0/n_N)·ω_N`,
/// resolvido em k por bisseção em (0, U_N/ω_N).
pub fn dc_permanent_magnet(u: f64, i: f64, p: f64, w_n: f64, n0_ratio: f64, c_m: f64) -> DcPm {
    let w0 = n0_ratio * w_n;
    let parts = |k: f64| {
        let r_a = (u - k * w_n) / i;
        let b_m = (k * i - c_m - p / w_n) / w_n;
        (r_a, b_m)
    };
    let f = |k: f64| {
        let (r_a, b_m) = parts(k);
        let i0 = (b_m * w0 + c_m) / k;
        r_a * i0 + k * w0 - u
    };
    let k = root(f, 1e-9 * u / w_n, u / w_n * (1.0 - 1e-12)).unwrap_or(u / w0);
    let (r_a, b_m) = parts(k);
    DcPm { k, r_a: r_a.max(1e-6), b_m: b_m.max(0.0) }
}

/// Valores internos de um motor série (e do universal).
#[derive(Clone, Copy, Debug)]
pub struct DcSeries {
    /// Resistência total (armadura e campo, metade em cada).
    pub r: f64,
    pub l_af: f64,
    pub b_m: f64,
}

/// Motor DC série (Modelo proposto, 16.9): `T_e = L_af·i²`, as mesmas três
/// condições do ímã permanente, resolvidas em L_af.
pub fn dc_series(u: f64, i: f64, p: f64, w_n: f64, n0_ratio: f64, c_m: f64) -> DcSeries {
    let w0 = n0_ratio * w_n;
    let parts = |l: f64| ((u - l * i * w_n) / i, (l * i * i - c_m - p / w_n) / w_n);
    let f = |l: f64| {
        let (r, b_m) = parts(l);
        let load = b_m * w0 + c_m;
        if load <= 0.0 {
            return -u;
        }
        let i0 = (load / l).sqrt();
        r * i0 + l * i0 * w0 - u
    };
    let hi = u / (i * w_n);
    let l_af = root(f, 1e-9 * hi, hi * (1.0 - 1e-12)).unwrap_or(0.5 * hi);
    let (r, b_m) = parts(l_af);
    DcSeries { r: r.max(1e-6), l_af, b_m: b_m.max(0.0) }
}

/// Motor universal (Modelo proposto, 16.9): motor série estimado com a
/// tensão DC equivalente `U_DC = U_AC / (U_AC/U_DC)`; a indutância total
/// vem da queda reativa em AC: `(2πf·L·I)² = U_AC² − U_DC²`.
pub fn universal(u: f64, ac: bool, i: f64, p: f64, w_n: f64, n0_ratio: f64, ratio: f64, f: f64, c_m: f64) -> (DcSeries, f64) {
    let ratio = ratio.max(1.0 + 1e-9);
    let (u_ac, u_dc) = if ac { (u, u / ratio) } else { (u * ratio, u) };
    let s = dc_series(u_dc, i, p, w_n, n0_ratio, c_m);
    let l = (u_ac * u_ac - u_dc * u_dc).max(0.0).sqrt() / (2.0 * PI * f * i);
    (s, l)
}

// ---------------------------------------------------------------------------
// Máquinas de indução

/// Circuito equivalente por fase (valores em ohms na frequência nominal).
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct InductionCircuit {
    pub r_s: f64,
    pub r_r: f64,
    /// X_ls = X_lr.
    pub x_l: f64,
    pub x_m: f64,
    pub b_m: f64,
}

#[derive(Clone, Copy)]
struct C64(f64, f64);

impl C64 {
    fn add(self, o: C64) -> C64 {
        C64(self.0 + o.0, self.1 + o.1)
    }
    fn mul(self, o: C64) -> C64 {
        C64(self.0 * o.0 - self.1 * o.1, self.0 * o.1 + self.1 * o.0)
    }
    fn div(self, o: C64) -> C64 {
        let d = o.0 * o.0 + o.1 * o.1;
        C64((self.0 * o.0 + self.1 * o.1) / d, (self.1 * o.0 - self.0 * o.1) / d)
    }
    fn abs(self) -> f64 {
        self.0.hypot(self.1)
    }
}

/// Regime do circuito equivalente no escorregamento `s`: (|I_s|, cos φ, torque).
/// `phases`: 3 (trifásico) ou 2 (bifásico equilibrado).
pub fn induction_point(c: &InductionCircuit, u: f64, s: f64, w_e: f64, pole_pairs: f64, phases: f64) -> (f64, f64, f64) {
    let zm = C64(0.0, c.x_m);
    let zr = C64(c.r_r / s, c.x_l);
    let par = zm.mul(zr).div(zm.add(zr));
    let z = C64(c.r_s, c.x_l).add(par);
    let i_s = C64(u, 0.0).div(z);
    let i_r = i_s.mul(zm).div(zm.add(zr));
    let torque = phases * pole_pairs * i_r.abs().powi(2) * c.r_r / (s * w_e);
    (i_s.abs(), i_s.0 / i_s.abs(), torque)
}

/// Torque máximo para escorregamentos em (0, 1] (Thévenin).
pub fn induction_breakdown(c: &InductionCircuit, u: f64, w_e: f64, pole_pairs: f64, phases: f64) -> f64 {
    let zm = C64(0.0, c.x_m);
    let zs = C64(c.r_s, c.x_l);
    let sum = zm.add(zs);
    let v_th = C64(u, 0.0).mul(zm).div(sum);
    let z_th = zm.mul(zs).div(sum);
    let s_max = c.r_r / (z_th.0 * z_th.0 + (z_th.1 + c.x_l).powi(2)).sqrt();
    if s_max >= 1.0 {
        return induction_point(c, u, 1.0, w_e, pole_pairs, phases).2;
    }
    phases * pole_pairs * v_th.abs().powi(2) / (2.0 * w_e * (z_th.0 + (z_th.0 * z_th.0 + (z_th.1 + c.x_l).powi(2)).sqrt()))
}

/// Dados de placa de um motor de indução.
#[derive(Clone, Copy, Debug)]
pub struct InductionPlate {
    pub p_n: f64,
    /// Rotação nominal (rad/s).
    pub w_n: f64,
    pub u_phase: f64,
    pub i_phase: f64,
    pub f: f64,
    pub c_m: f64,
    pub phases: f64,
    pub cos_phi: Option<f64>,
    pub t0_tn: Option<f64>,
    pub tb_tn: Option<f64>,
}

/// Pares de polos e escorregamento nominal: `p = piso(60·f/n_N)`, `s_N = 1 − n_N·p/(60·f)`.
pub fn pole_pairs(w_n: f64, f: f64) -> (f64, f64) {
    let n = w_n * 30.0 / PI;
    let p = (60.0 * f / n).floor().max(1.0);
    (p, (1.0 - n * p / (60.0 * f)).max(1e-4))
}

/// Mínimos quadrados não lineares (Levenberg-Marquardt) em `x`, com
/// jacobiano numérico.
fn levenberg_marquardt(residuals: impl Fn(&[f64]) -> Vec<f64>, mut x: Vec<f64>, iterations: usize) -> Vec<f64> {
    let n = x.len();
    let cost = |r: &[f64]| r.iter().map(|v| v * v).sum::<f64>();
    let mut r = residuals(&x);
    let mut c = cost(&r);
    let mut lambda = 1e-3;
    for _ in 0..iterations {
        let m = r.len();
        let mut jac = vec![vec![0.0; n]; m];
        for k in 0..n {
            let h = 1e-6 * x[k].abs().max(1e-3);
            let mut xp = x.clone();
            xp[k] += h;
            let rp = residuals(&xp);
            for i in 0..m {
                jac[i][k] = (rp[i] - r[i]) / h;
            }
        }
        // (JᵀJ + λ·diag(JᵀJ))·δ = −Jᵀr
        let mut a = vec![vec![0.0; n]; n];
        let mut g = vec![0.0; n];
        for i in 0..m {
            for p in 0..n {
                g[p] -= jac[i][p] * r[i];
                for q in 0..n {
                    a[p][q] += jac[i][p] * jac[i][q];
                }
            }
        }
        let mut improved = false;
        for _ in 0..20 {
            let mut aa = a.clone();
            for p in 0..n {
                aa[p][p] += lambda * a[p][p].max(1e-12);
            }
            let Some(delta) = solve(aa, g.clone()) else { break };
            let xn: Vec<f64> = x.iter().zip(&delta).map(|(a, b)| a + b).collect();
            let rn = residuals(&xn);
            let cn = cost(&rn);
            if cn.is_finite() && cn < c {
                x = xn;
                r = rn;
                lambda = (lambda * 0.3).max(1e-12);
                improved = c - cn > 1e-15 * c.max(1e-30);
                c = cn;
                break;
            }
            lambda *= 10.0;
        }
        if !improved {
            break;
        }
    }
    x
}

/// Eliminação de Gauss com pivotamento parcial.
fn solve(mut a: Vec<Vec<f64>>, mut b: Vec<f64>) -> Option<Vec<f64>> {
    let n = b.len();
    for col in 0..n {
        let piv = (col..n).max_by(|&i, &j| a[i][col].abs().total_cmp(&a[j][col].abs()))?;
        if a[piv][col].abs() < 1e-300 {
            return None;
        }
        a.swap(col, piv);
        b.swap(col, piv);
        for row in col + 1..n {
            let f = a[row][col] / a[col][col];
            for k in col..n {
                a[row][k] -= f * a[col][k];
            }
            b[row] -= f * b[col];
        }
    }
    let mut x = vec![0.0; n];
    for row in (0..n).rev() {
        let s: f64 = (row + 1..n).map(|k| a[row][k] * x[k]).sum();
        x[row] = (b[row] - s) / a[row][row];
    }
    Some(x)
}

/// Dispersão mínima: X_l ≥ 3 % de X_m (sem ela o ajuste pode zerar a dispersão,
/// e o modelo dinâmico fica singular).
const X_L_MIN: f64 = 0.03;

/// Motor de indução (16.9, Modelo proposto): R_s, R_r, X_ls = X_lr, X_m e
/// B_m por mínimos quadrados com positividade (parâmetros em logaritmo),
/// pesos maiores para a potência (com a rotação) e os torques; a corrente é
/// a primeira a ceder. Sem cos φ e torques de placa (motor de capacitor),
/// fixa R_s = R_r, X_l = 0,1·X_m e as perdas por atrito em 2 % de P_N.
pub fn induction(plate: &InductionPlate) -> (InductionCircuit, f64) {
    let w_e = 2.0 * PI * plate.f;
    let (p, s_n) = pole_pairs(plate.w_n, plate.f);
    let t_n = plate.p_n / plate.w_n;
    let z_base = plate.u_phase / plate.i_phase;
    let full = plate.cos_phi.is_some();
    let circuit = |x: &[f64]| {
        if full {
            InductionCircuit { r_s: x[0].exp(), r_r: x[1].exp(), x_l: x[3].exp() * (X_L_MIN + x[2].exp()), x_m: x[3].exp(), b_m: x[4].exp() }
        } else {
            let r = x[0].exp();
            let x_m = x[1].exp();
            InductionCircuit { r_s: r, r_r: r, x_l: 0.1 * x_m, x_m, b_m: 0.02 * plate.p_n / (plate.w_n * plate.w_n) }
        }
    };
    let residuals = |x: &[f64]| {
        let c = circuit(x);
        let (i_s, cos, t) = induction_point(&c, plate.u_phase, s_n, w_e, p, plate.phases);
        let power = t * plate.w_n - c.b_m * plate.w_n * plate.w_n - plate.c_m * plate.w_n;
        let mut r = vec![10.0 * (power / plate.p_n - 1.0), i_s / plate.i_phase - 1.0];
        if let Some(cos_n) = plate.cos_phi {
            r.push(3.0 * (cos - cos_n));
        }
        if let Some(k) = plate.t0_tn {
            let (_, _, t1) = induction_point(&c, plate.u_phase, 1.0, w_e, p, plate.phases);
            r.push(5.0 * (t1 / (k * t_n) - 1.0));
        }
        if let Some(k) = plate.tb_tn {
            r.push(5.0 * (induction_breakdown(&c, plate.u_phase, w_e, p, plate.phases) / (k * t_n) - 1.0));
        }
        r
    };
    let x0 = if full {
        vec![(0.05 * z_base).ln(), (0.05 * z_base).ln(), (0.05f64).ln(), (1.5 * z_base).ln(), (0.01 * plate.p_n / plate.w_n.powi(2)).ln()]
    } else {
        vec![(0.05 * z_base).ln(), (1.5 * z_base).ln()]
    };
    let x = levenberg_marquardt(residuals, x0, 500);
    (circuit(&x), p)
}

// ---------------------------------------------------------------------------
// Motor síncrono

/// Valores internos do motor síncrono, com o campo referido ao estator
/// (`i_fd' = n_f·i_f`; transformação de amplitude: R_fd' = (2/3)·R_f/n_f²).
#[derive(Clone, Copy, Debug)]
pub struct Synchronous {
    pub pole_pairs: f64,
    pub r_s: f64,
    pub l_ls: f64,
    pub l_m: f64,
    pub l_lfd: f64,
    pub r_fd: f64,
    pub n_f: f64,
    pub l_lk: f64,
    pub r_k: f64,
    pub b_m: f64,
}

/// Dados de placa de um motor síncrono.
#[derive(Clone, Copy, Debug)]
pub struct SynchronousPlate {
    pub p_n: f64,
    pub w_n: f64,
    pub u_phase: f64,
    pub i_phase: f64,
    pub cos_phi: f64,
    pub f: f64,
    pub u_f_max: f64,
    pub i_f_max: f64,
    pub if_ratio: f64,
    pub c_m: f64,
}

/// Motor síncrono (16.9, ajuste heurístico, Modelo proposto):
/// `p = arredondar(60·f/n_N)`; reatância síncrona de 1 pu (base U/I de
/// fase), 10 % de dispersão; das perdas `3·U·I·cos φ − P_N`, um quarto no
/// cobre do estator e o resto (menos o atrito seco C_m) viscoso; o campo
/// nominal `I_f = (I_fN/I_fmax)·I_fmax` dá a tensão interna da regra
/// fasorial `V = E + (R_s + jX_s)·I` com a corrente adiantada de φ (motor
/// sobre-excitado); amortecedores com constante de tempo de 20 ms.
pub fn synchronous(plate: &SynchronousPlate) -> Synchronous {
    let w_e = 2.0 * PI * plate.f;
    let pole_pairs = (60.0 * plate.f / (plate.w_n * 30.0 / PI)).round().max(1.0);
    let z_base = plate.u_phase / plate.i_phase;
    let l_s = z_base / w_e;
    let (l_ls, l_m) = (0.1 * l_s, 0.9 * l_s);
    let losses = 3.0 * plate.u_phase * plate.i_phase * plate.cos_phi - plate.p_n;
    let copper = 3.0 * plate.i_phase * plate.i_phase;
    let r_s = (0.25 * losses / copper).max(0.005 * z_base);
    let b_m = ((losses - copper * r_s - plate.c_m * plate.w_n) / (plate.w_n * plate.w_n)).max(0.0);
    let phi = plate.cos_phi.clamp(0.0, 1.0).acos();
    let i = C64(plate.i_phase * phi.cos(), plate.i_phase * phi.sin());
    let e = C64(plate.u_phase, 0.0).add(C64(-1.0, 0.0).mul(C64(r_s, w_e * l_s).mul(i)));
    let i_f = (plate.if_ratio * plate.i_f_max).max(1e-6);
    let mutual = SQRT_2 * e.abs() / (w_e * i_f);
    let n_f = mutual / l_m;
    let r_f = plate.u_f_max / plate.i_f_max.max(1e-9);
    let l_lk = 0.05 * l_m;
    Synchronous { pole_pairs, r_s, l_ls, l_m, l_lfd: 0.1 * l_m, r_fd: 2.0 / 3.0 * r_f / (n_f * n_f), n_f, l_lk, r_k: (l_lk + l_m) / 0.02, b_m }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// 21.8: 220 V, 1,8 A, 0,3 kW, 2000 1/min, n0/n_N = 1,1.
    #[test]
    fn motor_dc_de_ima_permanente() {
        let m = dc_permanent_magnet(220.0, 1.8, 300.0, 2000.0 * PI / 30.0, 1.1, 0.01);
        assert!((m.k - 0.937941).abs() < 1e-6, "k {}", m.k);
        assert!((m.r_a - 13.0878).abs() < 1e-4, "R_a {}", m.r_a);
        assert!((m.b_m - 0.00117408).abs() < 1e-8, "B_m {}", m.b_m);
    }

    #[test]
    fn motor_serie_cumpre_as_tres_condicoes() {
        let (u, i, p, w, n0, c) = (220.0, 1.9, 300.0, 2000.0 * PI / 30.0, 1.7, 0.01);
        let m = dc_series(u, i, p, w, n0, c);
        assert!((m.r * i + m.l_af * i * w - u).abs() < 1e-6);
        assert!(((m.l_af * i * i - m.b_m * w - c) * w - p).abs() < 1e-6);
        let i0 = ((m.b_m * n0 * w + c) / m.l_af).sqrt();
        assert!((m.r * i0 + m.l_af * i0 * n0 * w - u).abs() < 1e-6);
    }

    /// Placa padrão do assíncrono trifásico: o ajuste chega perto de todos os dados.
    #[test]
    fn assincrono_pela_placa() {
        let plate = InductionPlate {
            p_n: 250.0,
            w_n: 1350.0 * PI / 30.0,
            u_phase: 400.0,
            i_phase: 0.77,
            f: 50.0,
            c_m: 0.1,
            phases: 3.0,
            cos_phi: Some(0.78),
            t0_tn: Some(1.35),
            tb_tn: Some(1.58),
        };
        let (c, p) = induction(&plate);
        assert_eq!(p, 2.0);
        let (i_s, cos, t) = induction_point(&c, 400.0, 0.1, 100.0 * PI, p, 3.0);
        let power = t * plate.w_n - c.b_m * plate.w_n.powi(2) - 0.1 * plate.w_n;
        assert!((power / 250.0 - 1.0).abs() < 0.01, "P {power}");
        assert!((cos - 0.78).abs() < 0.03, "cos {cos}");
        assert!((i_s / 0.77 - 1.0).abs() < 0.15, "I {i_s}");
        let t_n = 250.0 / plate.w_n;
        let (_, _, t1) = induction_point(&c, 400.0, 1.0, 100.0 * PI, p, 3.0);
        assert!((t1 / t_n - 1.35).abs() < 0.1, "T0 {}", t1 / t_n);
        let tb = induction_breakdown(&c, 400.0, 100.0 * PI, p, 3.0);
        assert!((tb / t_n - 1.58).abs() < 0.1, "TB {}", tb / t_n);
    }
}
