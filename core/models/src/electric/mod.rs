//! Elétrica (seção 16). Um arquivo por família de componentes. Potenciais em
//! V e correntes em A, positivas entrando no componente (16.1).

pub mod analog_io;
pub mod cards;
pub mod contacts;
pub mod control;
pub mod diodes;
pub mod fets;
pub mod fuse;
pub mod generators;
pub mod instruments;
pub mod io_ports;
pub mod lamps;
pub mod machines;
pub mod meters;
pub mod motor;
pub mod opamp;
pub mod passive;
pub mod relay;
pub mod relay_units;
pub mod semiconductor;
pub mod solenoid;
pub mod sources;
pub mod special;
pub mod switches;
pub mod thyristors;

use sf_system::{Eval, EventCtx, Scalar, View};

/// Resistência interna das fontes ideais (16.1, Modelo proposto).
pub const R_SOURCE: f64 = 1e-3;
/// Contato fechado (16.4, Modelo proposto).
pub const R_CLOSED: f64 = 1e-3;
/// Contato aberto: condutância (16.4).
pub const G_OPEN: f64 = 1e-12;
/// Curto-circuito (16.1): corrente acima de 1000 A por mais de 1 ms.
pub const I_SHORT: f64 = 1000.0;
pub const T_SHORT: f64 = 1e-3;

/// Condutância de uma chave fechada ou aberta.
pub fn switch_g(closed: bool) -> f64 {
    if closed { 1.0 / R_CLOSED } else { G_OPEN }
}

pub use crate::timing::due;

/// Booleano como valor de modo ou de saída.
pub fn flag(b: bool) -> f64 {
    if b { 1.0 } else { 0.0 }
}

/// Caminho de condutância `g` entre dois conectores, somando às correntes já calculadas.
pub fn path<S: Scalar>(flows: &mut [S], e: &Eval<'_, S>, a: usize, b: usize, g: f64) {
    let i = (e.port(a) - e.port(b)) * g;
    flows[a] += i;
    flows[b] -= i;
}

/// Grava as correntes de todos os conectores.
pub fn set_flows<S: Scalar>(e: &mut Eval<'_, S>, flows: &[S]) {
    for (k, f) in flows.iter().enumerate() {
        e.set_flow(k, *f);
    }
}

/// Exponencial com continuação reta acima de `x_lim`, com a mesma derivada
/// (junções de semicondutores, 16.6).
pub fn exp_lim<S: Scalar>(x: S, x_lim: f64) -> S {
    if x.value() <= x_lim { x.exp() } else { (x - x_lim + 1.0) * x_lim.exp() }
}

/// Vigia de curto-circuito das fontes (16.1): modos `[acima, desde]` a partir
/// de `m0` e cruzamentos `r0` e `r0 + 1`. Acima de 1000 A por mais de 1 ms,
/// avisa e para (8.8).
pub struct ShortWatch {
    pub m0: usize,
    pub r0: usize,
}

impl ShortWatch {
    pub fn roots(&self, i: f64, g: &mut [f64]) {
        g[self.r0] = i - I_SHORT;
        g[self.r0 + 1] = -i - I_SHORT;
    }

    pub fn event(&self, i: f64, c: &mut EventCtx<'_>) {
        let over = i.abs() > I_SHORT;
        let was = c.mode(self.m0) != 0.0;
        if over && !was {
            c.set_mode(self.m0, 1.0);
            c.set_mode(self.m0 + 1, c.t());
        } else if !over && was {
            c.set_mode(self.m0, 0.0);
        } else if over && due(c.t(), c.mode(self.m0 + 1) + T_SHORT) {
            c.fault(format!("curto-circuito: {:.0} A por mais de 1 ms", i.abs()));
        }
    }

    pub fn next(&self, v: &View<'_>) -> Option<f64> {
        (v.mode(self.m0) != 0.0).then(|| v.mode(self.m0 + 1) + T_SHORT)
    }
}

/// Comparador com histerese: liga com |u| ≥ `on`, desliga com |u| ≤ `off`.
pub fn hysteresis(was: bool, u: f64, on: f64, off: f64) -> bool {
    if was { u.abs() > off } else { u.abs() >= on }
}
