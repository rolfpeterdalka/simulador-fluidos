//! Transistores de efeito de campo (16.6): JFET e MOSFET pelo modelo
//! quadrático clássico (nível 1), simétrico em dreno e fonte. Canal P com
//! tensões e correntes de sinal trocado (o limiar do canal P é dado no
//! próprio sentido: positivo no JFET P, negativo no MOSFET P).

use super::G_OPEN;
use super::diodes::junction;
use super::semiconductor::{Diode, V_T};
use sf_system::{Domain, Eval, Model, Scalar, Spec};

/// Corrente de saturação das junções de gatilho do JFET (Modelo proposto).
const IS_GATE: f64 = 1e-14;

pub struct Fet {
    pub p_channel: bool,
    /// JFET (junções de gatilho, parâmetros no diálogo) ou MOSFET (gatilho
    /// isolado, diodo de corpo, parâmetros fixos da classe).
    pub jfet: bool,
    /// (limiar, β, λ).
    pub defaults: [f64; 3],
}

impl Fet {
    /// JFET canal N e P (padrões do Anexo A).
    pub const NJFET: [f64; 3] = [-3.0, 0.001304, 0.00225];
    pub const PJFET: [f64; 3] = [2.5, 0.001271, 0.04];
    /// MOSFET de potência canal N (Modelo proposto): limiar 3 V, β 1 A/V²
    /// (cerca de 0,07 Ω com 10 V no gatilho).
    pub const BUZ10: [f64; 3] = [3.0, 1.0, 0.01];
    /// MOSFET de sinal canal P (Modelo proposto): limiar −2 V, β 4,5 mA/V²
    /// (cerca de 14 Ω com −10 V no gatilho).
    pub const BS250: [f64; 3] = [-2.0, 0.0045, 0.02];

    fn law(&self, p: impl Fn(usize) -> f64) -> (f64, f64, f64) {
        let d = if self.jfet { [p(0), p(1), p(2)] } else { self.defaults };
        let s = if self.p_channel { -1.0 } else { 1.0 };
        (s * d[0], d[1].max(0.0), d[2].max(0.0))
    }
}

/// Canal N com u_DS ≥ 0 (Shichman-Hodges).
fn channel<S: Scalar>(vgs: S, vds: S, vto: f64, beta: f64, lambda: f64) -> S {
    let vov = vgs - vto;
    if vov.value() <= 0.0 {
        return S::cst(0.0);
    }
    let clm = vds * lambda + 1.0;
    if vds.value() < vov.value() { (vov * 2.0 - vds) * vds * clm * beta } else { vov.sq() * clm * beta }
}

/// Corrente de dreno (entra no dreno) do canal N equivalente.
pub fn drain_current<S: Scalar>(vgs: S, vds: S, vto: f64, beta: f64, lambda: f64) -> S {
    let i = if vds.value() < 0.0 { -channel(vgs - vds, -vds, vto, beta, lambda) } else { channel(vgs, vds, vto, beta, lambda) };
    i + vds * G_OPEN
}

impl Model for Fet {
    fn spec(&self) -> Spec {
        let s = Spec::new().port("D", Domain::Electric).port("G", Domain::Electric).port("S", Domain::Electric);
        if !self.jfet {
            return s;
        }
        let d = self.defaults;
        s.param("vt0", d[0]).param("beta", d[1]).param("lambda", d[2])
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let sg = if self.p_channel { -1.0 } else { 1.0 };
        let (vto, beta, lambda) = self.law(|k| e.param(k));
        let (vd, vg, vs) = (e.port(0) * sg, e.port(1) * sg, e.port(2) * sg);
        let id = drain_current(vg - vs, vd - vs, vto, beta, lambda);
        let (mut fd, mut fg, mut fs) = (id, S::cst(0.0), -id);
        if self.jfet {
            // Junções gatilho-fonte e gatilho-dreno.
            let (igs, igd) = (junction(vg - vs, V_T, IS_GATE), junction(vg - vd, V_T, IS_GATE));
            fg = igs + igd;
            fs -= igs;
            fd -= igd;
        } else {
            // Diodo de corpo da fonte para o dreno.
            let d = Diode::STANDARD;
            let ib = junction(vs - vd, Diode::n_vt(d[1], d[2], d[3], d[4]), d[4]);
            fs += ib;
            fd -= ib;
        }
        e.set_flow(0, fd * sg);
        e.set_flow(1, fg * sg);
        e.set_flow(2, fs * sg);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn regioes_do_nivel_1() {
        // JFET N: corte, saturação e linear; simetria em dreno e fonte.
        let (vto, b, l) = (-3.0, 0.001304, 0.0);
        assert_eq!(drain_current(-3.5, 5.0, vto, b, l) - 5.0 * G_OPEN, 0.0);
        let sat: f64 = drain_current(0.0, 10.0, vto, b, l);
        assert!((sat - b * 9.0).abs() < 1e-9);
        let lin: f64 = drain_current(0.0, 1.0, vto, b, l);
        assert!((lin - b * (6.0 - 1.0)).abs() < 1e-9);
        let rev: f64 = drain_current(-1.0, -1.0, vto, b, l);
        assert!((rev + lin).abs() < 1e-9);
    }
}
