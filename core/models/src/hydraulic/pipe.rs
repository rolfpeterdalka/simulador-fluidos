//! Tubo com modelo físico (15.10): perda de Darcy-Weisbach com o fator de
//! atrito de Hagen-Poiseuille (Re < 2300), de Blasius (Re ≥ 4000, liso) ou
//! de Colebrook-White (Re ≥ 4000, rugoso: três iterações a partir da forma
//! de Haaland), interpolado linearmente entre 2300 e 4000 (Modelo
//! proposto). A vazão é variável do modelo, porque Δp(q) é explícita.

use super::restriction::{BAR_MIN2_L2, CLOG_RT, TP, TQ};
use super::{k_of, orifice};
use crate::constants::{NU_OIL, RHO_OIL};
use crate::fault::{self, ERROR_MODE};
use sf_system::{Domain, Eval, Model, Scalar, Spec, VarKind};
use std::f64::consts::{LN_10, PI};

pub const RE_LAMINAR: f64 = 2300.0;
pub const RE_TURBULENT: f64 = 4000.0;

fn log10<S: Scalar>(x: S) -> S {
    x.ln() * (1.0 / LN_10)
}

/// Fator de atrito de Darcy no regime turbulento; `rel` = K/d.
pub fn turbulent<S: Scalar>(re: S, rel: f64) -> S {
    if rel <= 0.0 {
        return re.powf(-0.25) * 0.3164;
    }
    // x = 1/√λ.
    let mut x = log10(S::cst((rel / 3.7).powf(1.11)) + S::cst(6.9) / re) * -1.8;
    for _ in 0..3 {
        x = log10(S::cst(rel / 3.71) + x * 2.51 / re) * -2.0;
    }
    S::cst(1.0) / (x * x)
}

/// Fator de atrito de Darcy pelo número de Reynolds.
pub fn friction<S: Scalar>(re: S, rel: f64) -> S {
    let r = re.value();
    if r < RE_LAMINAR {
        S::cst(64.0) / re
    } else if r >= RE_TURBULENT {
        turbulent(re, rel)
    } else {
        let lo = 64.0 / RE_LAMINAR;
        let hi = turbulent(S::cst(RE_TURBULENT), rel);
        let t = (re - RE_LAMINAR) / (RE_TURBULENT - RE_LAMINAR);
        hi * t + (-t + 1.0) * lo
    }
}

/// Queda de pressão de A para B com a vazão `q` (m³/s, com sinal).
pub fn pressure_drop<S: Scalar>(q: S, l: f64, d: f64, k: f64) -> S {
    let a = PI * d * d / 4.0;
    let w = q / a;
    let re = w.abs() * (d / NU_OIL);
    if re.value() < RE_LAMINAR {
        // Hagen-Poiseuille, escrita sem a divisão por Re (q = 0 incluído).
        return w * (32.0 * NU_OIL * RHO_OIL * l / (d * d));
    }
    friction(re, k / d) * (l / d * RHO_OIL / 2.0) * w * w.abs()
}

/// Tubo com o modelo físico (`model-type` 2).
pub struct Pipe;

impl Model for Pipe {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("A", Domain::Hydraulic)
            .port("B", Domain::Hydraulic)
            .algebraic("q", VarKind::VolumeFlow)
            .param("L", 1.0)
            .param("d", 0.0063)
            .param("K", 0.0)
            .param("rT", 0.08 * BAR_MIN2_L2)
            .param("tq", TQ)
            .param("tp", TP)
            .param(ERROR_MODE, 0.0)
            .param("rT_err", CLOG_RT)
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (l, d, k) = (e.param(0).max(1e-4), e.param(1).max(1e-5), e.param(2).max(0.0));
        let q = e.var(0);
        // Falha 1 (15.10): entupido, resistência simples com o valor de falha no lugar do tubo,
        // na forma do orifício (vazão pela queda), regular em q = 0.
        let dp = e.port(0) - e.port(1);
        if fault::case(e.param(6)) == 1 {
            e.set_res(0, q - orifice(k_of(e.param(7)), dp));
        } else {
            e.set_res(0, dp - pressure_drop(q, l, d, k));
        }
        e.set_flow(0, q);
        e.set_flow(1, -q);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn atrito_continuo_e_conhecido() {
        // Laminar: Hagen-Poiseuille, Δp = 128·η·L·q/(π·d⁴).
        let q = 1.0 / 60_000.0;
        let hp = 128.0 * NU_OIL * RHO_OIL * 1.0 * q / (PI * 0.0063f64.powi(4));
        assert!((pressure_drop(q, 1.0, 0.0063, 0.0) - hp).abs() < 1e-9 * hp);
        // Contínuo nos limites da transição.
        for re in [RE_LAMINAR, RE_TURBULENT] {
            let below: f64 = friction(re - 1e-6, 1e-3);
            let above: f64 = friction(re + 1e-6, 1e-3);
            assert!((below - above).abs() < 1e-6, "{re}: {below} {above}");
        }
        // Colebrook-White: K/d = 0,001 e Re = 10⁵ dá λ ≈ 0,0222.
        let lam: f64 = turbulent(1e5, 1e-3);
        assert!((lam - 0.0222).abs() < 2e-4, "{lam}");
        // Blasius no liso.
        let lam: f64 = turbulent(1e4, 0.0);
        assert!((lam - 0.3164 / 10.0).abs() < 1e-12);
    }
}
