//! Fusível (16.3, Modelo proposto): curva reta em log-log entre
//! (10·I_N, t1) e (c1h·I_N, 3600 s), `t(I) = 3600·(I/(c1h·I_N))^β` com
//! `β = ln(t1/3600)/ln(10/c1h)`; dano `dD/dt = 1/t(|i|)` acima de I_N, senão
//! resfria com `−D/60 s`; dispara (abre) com D ≥ 1. Falhas (11.1): 1 fusível
//! queimado (aberto, sem mostrar o disparo), 2 mau contato (`R_err` em série).

use super::G_OPEN;
use crate::fault::{self, ERROR_MODE};
use sf_system::{Domain, Eval, EventCtx, Model, Phase, Scalar, Spec, VarKind, View};

pub struct Fuse;

/// t1 das características da enumeração `TrippingCharacteristic`
/// (UserData = 1 usa o parâmetro): FF, F, M, T, TT.
fn t1_of(characteristic: f64, user: f64) -> f64 {
    match characteristic.round() as i64 {
        2 => 0.002,
        3 => 0.005,
        4 => 0.02,
        5 => 0.1,
        6 => 0.3,
        _ => user,
    }
}

/// Constante de resfriamento do dano (s).
const T_COOL: f64 = 60.0;

impl Fuse {
    const CHAR: usize = 0;
    const I_N: usize = 1;
    const T1: usize = 2;
    const C1H: usize = 3;
    const R: usize = 4;
    const ERR: usize = 5;
    const R_ERR: usize = 6;

    /// Expoente β da curva.
    pub fn beta(t1: f64, c1h: f64) -> f64 {
        (t1 / 3600.0).ln() / (10.0 / c1h).ln()
    }

    /// Tempo de disparo com corrente constante (∞ até I_N).
    pub fn trip_time(i: f64, i_n: f64, t1: f64, c1h: f64) -> f64 {
        if i.abs() <= i_n { f64::INFINITY } else { 3600.0 * (i.abs() / (c1h * i_n)).powf(Self::beta(t1, c1h)) }
    }

    fn curve(p: impl Fn(usize) -> f64) -> (f64, f64, f64) {
        let c1h = p(Self::C1H).max(1.0 + 1e-6);
        (p(Self::I_N).max(1e-9), t1_of(p(Self::CHAR), p(Self::T1)).max(1e-9), c1h)
    }

    /// Condutância: aberta disparado ou queimado; com mau contato, `R + R_err`.
    fn conductance(tripped: bool, p: impl Fn(usize) -> f64) -> f64 {
        match fault::case(p(Self::ERR)) {
            _ if tripped => G_OPEN,
            1 => G_OPEN,
            2 => 1.0 / (p(Self::R).max(1e-9) + p(Self::R_ERR).max(0.0)),
            _ => 1.0 / p(Self::R).max(1e-9),
        }
    }
}

impl Model for Fuse {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("p", Domain::Electric)
            .port("n", Domain::Electric)
            .state("damage", VarKind::Generic)
            .param("tripChar", 4.0)
            .param("I_N", 5.0)
            .param("t1", 0.02)
            .param("c2", 1.5)
            .param("R", 0.01)
            .param(ERROR_MODE, 0.0)
            .param("R_err", 750.0)
            .mode("tripped")
            .roots(1)
            .phase(Phase::Electrical)
            .output("U")
            .output("I")
            .output("P")
            .output("tripped")
            .output("noAnimation")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let u = e.port(0) - e.port(1);
        let tripped = e.mode(0) != 0.0;
        let i = u * Self::conductance(tripped, |k| e.param(k));
        e.set_flow(0, i);
        e.set_flow(1, -i);
        let (i_n, t1, c1h) = Self::curve(|k| e.param(k));
        let d = e.var(0);
        let rate = if !tripped && i.value().abs() > i_n { (i.abs() / (c1h * i_n)).powf(-Self::beta(t1, c1h)) / 3600.0 } else { -(d / T_COOL) };
        e.set_res(0, e.var_dot(0) - rate);
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        g[0] = v.var(0) - 1.0;
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        if c.mode(0) == 0.0 && c.var(0) >= 1.0 {
            c.set_mode(0, 1.0);
            c.state_changed();
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let u = v.port(0) - v.port(1);
        let i = u * Self::conductance(v.mode(0) != 0.0, |k| v.param(k));
        out.copy_from_slice(&[u, i, u * i, v.mode(0), 0.0]);
    }
}
