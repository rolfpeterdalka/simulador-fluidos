//! Lâmpadas e sinalizadores (16.3): lâmpada indicadora e sinalizador sonoro
//! da biblioteca geral (resistor com tensão mínima) e lâmpada universal com
//! filamento térmico.

use super::{G_OPEN, R_CLOSED};
use crate::fault::{self, ERROR_MODE};
use sf_system::{Domain, Eval, EventCtx, Model, Phase, Scalar, Spec, VarKind, View};

/// Lâmpada indicadora ou sinalizador sonoro: resistor `R`, ativo com
/// |u| ≥ `vMin`. A lâmpada tem a saída de rótulo AI (indicação).
pub struct Indicator {
    pub lamp: bool,
    pub params: &'static [(&'static str, f64)],
}

pub const LIGHT_PARAMS: &[(&str, f64)] = &[("R", 193.5), ("constantResistance", 1.0), ("vMin", 5.0), ("sig_color", 65_535.0)];
pub const BUZZER_PARAMS: &[(&str, f64)] = &[("R", 100.0), ("vMin", 5.0), ("actuated", 0.0)];

impl Indicator {
    fn p(&self, name: &str, get: impl Fn(usize) -> f64) -> f64 {
        get(self.params.iter().position(|(n, _)| *n == name).unwrap())
    }
}

impl Model for Indicator {
    fn spec(&self) -> Spec {
        let mut s = Spec::new().port("p", Domain::Electric).port("n", Domain::Electric);
        if self.lamp {
            s = s.signal_out("AI", 0);
        }
        for (n, d) in self.params {
            s = s.param(*n, *d);
        }
        s = s.mode("on").roots(2).phase(Phase::Electrical);
        if self.lamp {
            s.output("v").output("i").output("lossPower").output("brightness").output("mode")
        } else {
            s.output("mode").output("v").output("i").output("lossPower")
        }
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let i = (e.port(0) - e.port(1)) / self.p("R", |k| e.param(k)).max(1e-9);
        e.set_flow(0, i);
        e.set_flow(1, -i);
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        let (u, v_min) = (v.port(0) - v.port(1), self.p("vMin", |k| v.param(k)));
        g[0] = u - v_min;
        g[1] = -u - v_min;
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let on = (c.port(0) - c.port(1)).abs() >= self.p("vMin", |k| c.param(k));
        if on != (c.mode(0) != 0.0) {
            c.set_mode(0, if on { 1.0 } else { 0.0 });
            c.state_changed();
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let u = v.port(0) - v.port(1);
        let i = u / self.p("R", |k| v.param(k)).max(1e-9);
        let on = v.mode(0);
        if self.lamp {
            out.copy_from_slice(&[u, i, u * i, on, on]);
        } else {
            out.copy_from_slice(&[on, u, i, u * i]);
        }
    }
}

/// Lâmpada universal (16.3): `R_quente = U_N²/P_N`. Modelo dependente da
/// temperatura (padrão; `modelType` 0 = simples, resistência constante):
/// `τ·dθ/dt = min(P/P_N, 1,5) − θ`, `R = R_quente·(r + (1 − r)·min(θ, 1))`,
/// brilho `min(θ, 1)`, com τ = 50 ms e r = R_fria/R_quente. A saída de rótulo
/// AI fica ativa com brilho a partir de 50 % (Modelo proposto).
///
/// Falhas (11.1, Modelo proposto): 1 filamento queimado (aberto); 2 potência
/// errada (`P_N_err` no lugar de P_N); 3 curto-circuito (1 mΩ em paralelo,
/// apagada); 4 tensão errada (`U_N_err` no lugar de U_N); 5 mau contato
/// (`Rs_err` em série); 6 corrente residual pelo condutor de proteção
/// (`Rrc_err` do polo p à terra comum).
pub struct UniversalLamp {
    pub params: &'static [(&'static str, f64)],
}

pub const UNIVERSAL_PARAMS: &[(&str, f64)] = &[
    ("sig_color", 65_535.0),
    ("modelType", 1.0),
    ("U_N", 12.0),
    ("P_N", 5.0),
    ("ratio_c_w", 0.1),
    (ERROR_MODE, 0.0),
    ("P_N_err", 1.0),
    ("U_N_err", 30.0),
    ("Rs_err", 50.0),
];
pub const UNIVERSAL2_PARAMS: &[(&str, f64)] = &[
    ("sig_color", 65_535.0),
    ("U_N", 230.0),
    ("P_N", 50.0),
    (ERROR_MODE, 0.0),
    ("P_N_err", 1.0),
    ("U_N_err", 30.0),
    ("Rs_err", 50.0),
    ("Rrc_err", 1.0),
];

/// Constante de tempo do filamento (16.3).
const TAU: f64 = 0.05;
/// Brilho que ativa a saída AI.
const LIT: f64 = 0.5;

/// Correntes da lâmpada: de p para n, do polo p à terra e a potência no filamento.
struct Currents<S> {
    i: S,
    i_pe: S,
    p_fil: S,
}

impl UniversalLamp {
    fn p(&self, name: &str, get: impl Fn(usize) -> f64, default: f64) -> f64 {
        self.params.iter().position(|(n, _)| *n == name).map_or(default, get)
    }

    fn fault(&self, get: impl Fn(usize) -> f64) -> u32 {
        fault::case(self.p(ERROR_MODE, get, 0.0))
    }

    /// (R_quente, r, P_N, térmico), com a tensão ou a potência de falha.
    fn data(&self, get: impl Fn(usize) -> f64 + Copy) -> (f64, f64, f64, bool) {
        let case = self.fault(get);
        let un = if case == 4 { self.p("U_N_err", get, 30.0) } else { self.p("U_N", get, 12.0) };
        let pn = (if case == 2 { self.p("P_N_err", get, 1.0) } else { self.p("P_N", get, 5.0) }).max(1e-9);
        let thermal = self.p("modelType", get, 1.0) != 0.0;
        ((un * un / pn).max(1e-6), self.p("ratio_c_w", get, 0.1).clamp(1e-3, 1.0), pn, thermal)
    }

    /// Resistência do filamento.
    fn resistance<S: Scalar>(&self, theta: S, get: impl Fn(usize) -> f64 + Copy) -> S {
        let (r_hot, r, _, thermal) = self.data(get);
        if thermal { (theta.min(S::cst(1.0)).max(S::cst(0.0)) * (1.0 - r) + r) * r_hot } else { S::cst(r_hot) }
    }

    fn currents<S: Scalar>(&self, vp: S, vn: S, theta: S, get: impl Fn(usize) -> f64 + Copy) -> Currents<S> {
        let u = vp - vn;
        let zero = S::cst(0.0);
        let case = self.fault(get);
        let (i, p_fil) = match case {
            1 => (u * G_OPEN, zero),
            3 => (u / R_CLOSED, zero),
            5 => {
                let r = self.resistance(theta, get);
                let i = u / (r + self.p("Rs_err", get, 50.0).max(0.0));
                (i, i * i * r)
            }
            _ => {
                let i = u / self.resistance(theta, get);
                (i, u * i)
            }
        };
        let i_pe = if case == 6 { vp / self.p("Rrc_err", get, 1.0).max(1e-6) } else { zero };
        Currents { i, i_pe, p_fil }
    }

    /// Brilho: pela temperatura, ou pela potência no modelo simples.
    fn glow(&self, vp: f64, vn: f64, theta: f64, get: impl Fn(usize) -> f64 + Copy) -> f64 {
        let (_, _, pn, thermal) = self.data(get);
        if thermal { theta.clamp(0.0, 1.0) } else { (self.currents(vp, vn, theta, get).p_fil / pn).clamp(0.0, 1.0) }
    }
}

impl Model for UniversalLamp {
    fn spec(&self) -> Spec {
        let mut s = Spec::new().port("p", Domain::Electric).port("n", Domain::Electric).signal_out("AI", 0);
        for (n, d) in self.params {
            s = s.param(*n, *d);
        }
        s.state("theta", VarKind::Generic)
            .mode("lit")
            .roots(1)
            .phase(Phase::Electrical)
            .output("brightness")
            .output("U")
            .output("R")
            .output("I")
            .output("P")
            .output("indicatorHalo")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let get = |k| e.param(k);
        let (_, _, pn, _) = self.data(get);
        let theta = e.var(0);
        let c = self.currents(e.port(0), e.port(1), theta, get);
        e.set_flow(0, c.i + c.i_pe);
        e.set_flow(1, -c.i);
        let load = (c.p_fil / pn).min(S::cst(1.5));
        e.set_res(0, e.var_dot(0) * TAU - (load - theta));
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        g[0] = self.glow(v.port(0), v.port(1), v.var(0), |k| v.param(k)) - LIT;
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let lit = self.glow(c.port(0), c.port(1), c.var(0), |k| c.param(k)) >= LIT;
        if lit != (c.mode(0) != 0.0) {
            c.set_mode(0, if lit { 1.0 } else { 0.0 });
            c.state_changed();
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let get = |k| v.param(k);
        let u = v.port(0) - v.port(1);
        let c = self.currents(v.port(0), v.port(1), v.var(0), get);
        let r = match self.fault(get) {
            1 => 1.0 / G_OPEN,
            3 => R_CLOSED,
            5 => self.resistance(v.var(0), get) + self.p("Rs_err", get, 50.0).max(0.0),
            _ => self.resistance(v.var(0), get),
        };
        let b = self.glow(v.port(0), v.port(1), v.var(0), get);
        out.copy_from_slice(&[b, u, r, c.i, u * c.i, b]);
    }
}
