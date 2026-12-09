//! Amplificador operacional (16.7, Modelo proposto):
//!
//! ```text
//! U_max = LIM_p·US_p ;  U_min = LIM_n·US_n
//! alvo = V0·(U_p − U_n + U_off)
//! linear (modelType 0): U_int = clamp(alvo, U_min, U_max)
//! não linear (1, padrão): U_int = U_meio + U_meia·tanh((alvo − U_meio)/U_meia)
//! dU_o/dt = (U_int − U_o)/T                       (classes com T)
//! dU_o/dt = SR·tanh((U_int − U_o)/(SR·T_SR))       (classes com SR)
//! ```
//!
//! Saída: fonte U_o atrás de R_out (referência 0 V); entradas: R_in entre
//! in_p e in_n. Com pinos de alimentação, US_p e US_n são os potenciais de
//! VMax e VMin, que só fornecem os limites (sem corrente). A taxa de variação
//! é a saturação suave de uma resposta de constante `T_SR`.

use super::G_OPEN;
use sf_system::{Domain, Eval, Model, Scalar, Spec, VarKind, View};

/// Constante de tempo das classes com taxa de variação (Modelo proposto).
pub const T_SR: f64 = 1e-6;

pub struct OpAmp {
    pub params: &'static [(&'static str, f64)],
    pub supply_pins: bool,
}

pub const OPAMP: &[(&str, f64)] = &[
    ("modelType", 1.0),
    ("Slope", 1e4),
    ("R_in", 1e6),
    ("R_out", 100.0),
    ("v_max", 12.0),
    ("v_min", -12.0),
    ("outputControlLimit_max", 0.92),
    ("outputControlLimit_min", 0.8300000000000001),
    ("T", 1e-4),
];
pub const OPAMP2: &[(&str, f64)] = &[
    ("modelType", 1.0),
    ("Slope", 1e4),
    ("R_in", 1e6),
    ("R_out", 10.0),
    ("outputControlLimit_max", 0.92),
    ("outputControlLimit_min", 0.8300000000000001),
    ("T", 1e-4),
];
pub const OPAMP3: &[(&str, f64)] = &[
    ("modelType", 1.0),
    ("Slope", 2e5),
    ("R_in", 6.3e6),
    ("R_out", 10.0),
    ("v_max", 15.0),
    ("v_min", -15.0),
    ("outputControlLimit_max", 0.92),
    ("outputControlLimit_min", 0.8300000000000001),
    ("U_off", 0.0),
    ("SR", 5e5),
];
pub const OPAMP4: &[(&str, f64)] = &[
    ("modelType", 1.0),
    ("Slope", 2e5),
    ("R_in", 6.3e6),
    ("R_out", 10.0),
    ("outputControlLimit_max", 0.92),
    ("outputControlLimit_min", 0.8300000000000001),
    ("U_off", 0.0),
    ("SR", 5e5),
];

// Conectores.
const IN_P: usize = 0;
const IN_N: usize = 1;
const OUT: usize = 2;
const V_MAX: usize = 3;
const V_MIN: usize = 4;

impl OpAmp {
    fn get(&self, name: &str, p: &impl Fn(usize) -> f64) -> Option<f64> {
        self.params.iter().position(|(n, _)| *n == name).map(p)
    }

    fn val(&self, name: &str, p: &impl Fn(usize) -> f64) -> f64 {
        self.get(name, p).unwrap_or(0.0)
    }

    /// Tensão interna U_int pelas entradas e limites.
    fn internal<S: Scalar>(&self, up: S, un: S, us: (S, S), p: &impl Fn(usize) -> f64) -> S {
        let u_max = us.0 * self.val("outputControlLimit_max", p);
        let u_min = us.1 * self.val("outputControlLimit_min", p);
        let target = (up - un + self.val("U_off", p)) * self.val("Slope", p);
        if self.val("modelType", p) == 0.0 {
            return target.max(u_min).min(u_max);
        }
        let mid = (u_max + u_min) * 0.5;
        let half = ((u_max - u_min) * 0.5).max(S::cst(1e-6));
        mid + half * ((target - mid) / half).tanh()
    }

    fn supply<S: Scalar>(&self, port: impl Fn(usize) -> S, p: &impl Fn(usize) -> f64) -> (S, S) {
        if self.supply_pins { (port(V_MAX), port(V_MIN)) } else { (S::cst(self.val("v_max", p)), S::cst(self.val("v_min", p))) }
    }
}

impl Model for OpAmp {
    fn spec(&self) -> Spec {
        let mut s = Spec::new().port("in_p", Domain::Electric).port("in_n", Domain::Electric).port("out", Domain::Electric);
        if self.supply_pins {
            s = s.port("VMax", Domain::Electric).port("VMin", Domain::Electric);
        }
        s = s.state("u_o", VarKind::Potential);
        for (n, d) in self.params {
            s = s.param(*n, *d);
        }
        s.output("v_in").output("v_out")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let p = |k| e.param(k);
        let (up, un, vo, uo) = (e.port(IN_P), e.port(IN_N), e.port(OUT), e.var(0));
        let us = self.supply(|k| e.port(k), &p);
        let u_int = self.internal(up, un, us, &p);
        let r_in = self.val("R_in", &p).max(1e-3);
        let r_out = self.val("R_out", &p).max(1e-6);
        let res = match self.get("SR", &p) {
            Some(sr) => {
                let sr = sr.max(1.0);
                e.var_dot(0) - ((u_int - uo) / (sr * T_SR)).tanh() * sr
            }
            None => e.var_dot(0) * self.val("T", &p).max(1e-9) - (u_int - uo),
        };
        let i_in = (up - un) / r_in;
        let i_out = (vo - uo) / r_out;
        e.set_res(0, res);
        e.set_flow(IN_P, i_in);
        e.set_flow(IN_N, -i_in);
        e.set_flow(OUT, i_out);
        if self.supply_pins {
            let leak = (e.port(V_MAX) - e.port(V_MIN)) * G_OPEN;
            e.set_flow(V_MAX, leak);
            e.set_flow(V_MIN, -leak);
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = v.port(IN_N) - v.port(IN_P);
        out[1] = v.port(OUT);
    }
}
