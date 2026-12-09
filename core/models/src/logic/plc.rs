//! CLP-GRAFCET (12.7): terminais de alimentação `p` e `n`, entradas `I0…`
//! e saídas `Q0…`. O GRAFCET ligado roda fora do núcleo (no laço da
//! simulação, isolado): lê as saídas `in0…` e escreve os parâmetros
//! `out0…`, que existem só no modelo (Modelo proposto, D108).
//!
//! - Alimentado com `p − n` de pelo menos 17 V; sem alimentação as entradas
//!   valem 0 e as saídas ficam abertas.
//! - Entrada digital: 1 com pelo menos 17 V em relação a `n`. Analógica
//!   (`AnalogIn…`): a tensão em relação a `n`. Corrente de entrada
//!   desprezível (Modelo proposto).
//! - Saída digital: valor diferente de 0 gera 24 V em relação a `n`;
//!   analógica (`AnalogOut…`): a tensão igual ao valor. A corrente sai de
//!   `p` (chave do lado positivo), com a resistência interna das fontes e a
//!   detecção de curto de 16.1.
//! - Consumo próprio: 250 Ω entre `p` e `n`, como o módulo lógico (D81).
//! - E/S do GRAFCET sem alimentação (`GrafcetIO_FS4`): sem `p` e `n`, sempre
//!   alimentada, entradas e saídas em relação à terra (Modelo proposto, D121).

use super::io::V_OUTPUT;
use super::level;
use crate::electric::{G_OPEN, R_SOURCE, ShortWatch};
use sf_system::{Domain, Eval, EventCtx, InitCtx, Model, Phase, Scalar, Spec, View};

/// Limiar das entradas e da alimentação (12.7).
pub const V_THRESHOLD: f64 = 17.0;
/// Consumo da alimentação (Modelo proposto, igual ao módulo lógico).
const R_SUPPLY: f64 = 250.0;

pub struct GrafcetPlc {
    /// Canais de entrada e de saída: 8, 16 ou 32.
    pub channels: usize,
    /// Terminais de alimentação `p` e `n`.
    pub supplied: bool,
}

impl GrafcetPlc {
    const P: usize = 0;
    const N: usize = 1;
    fn first(&self) -> usize {
        if self.supplied { 2 } else { 0 }
    }
    fn input(&self, k: usize) -> usize {
        self.first() + k
    }
    fn output(&self, k: usize) -> usize {
        self.first() + self.channels + k
    }
    /// Potencial de referência: `n`, ou a terra sem alimentação.
    fn un(&self, port: impl Fn(usize) -> f64) -> f64 {
        if self.supplied { port(Self::N) } else { 0.0 }
    }
    /// Parâmetros `AnalogIn…` e `AnalogOut…`: só no CLP alimentado.
    fn analog_in(&self, k: usize) -> Option<usize> {
        self.supplied.then_some(k)
    }
    fn analog_out(&self, k: usize) -> Option<usize> {
        self.supplied.then_some(self.channels + k)
    }
    fn value(&self, k: usize) -> usize {
        if self.supplied { 2 * self.channels + k } else { k }
    }
    fn is_set(p: impl Fn(usize) -> f64, idx: Option<usize>) -> bool {
        idx.is_some_and(|i| p(i) != 0.0)
    }
    /// Modos: 0 alimentado, 1 + k nível da entrada k, depois dois por saída (curto).
    fn short(&self, k: usize) -> ShortWatch {
        let m = 1 + self.channels + 2 * k;
        ShortWatch { m0: m, r0: m }
    }
    /// Tensão imposta pela saída k, ou nenhuma (aberta).
    fn target(&self, powered: bool, analog: bool, value: f64) -> Option<f64> {
        if !powered {
            return None;
        }
        if analog { Some(value) } else { (value != 0.0).then_some(V_OUTPUT) }
    }
    fn current<S: Scalar>(target: Option<f64>, u: S) -> S {
        match target {
            Some(v) => (u - S::cst(v)) / R_SOURCE,
            None => u * G_OPEN,
        }
    }
    fn levels(&self, c: &mut EventCtx<'_>) -> bool {
        let un = self.un(|k| c.port(k));
        let powered = !self.supplied || c.port(Self::P) - un >= V_THRESHOLD;
        let mut changed = level(powered) != c.mode(0);
        c.set_mode(0, level(powered));
        for k in 0..self.channels {
            let on = powered && !Self::is_set(|i| c.param(i), self.analog_in(k)) && c.port(self.input(k)) - un >= V_THRESHOLD;
            changed |= level(on) != c.mode(1 + k);
            c.set_mode(1 + k, level(on));
        }
        changed
    }
}

impl Model for GrafcetPlc {
    fn spec(&self) -> Spec {
        let n = self.channels;
        let mut s = Spec::new();
        if self.supplied {
            s = s.port("p", Domain::Electric).port("n", Domain::Electric);
        }
        for k in 0..n {
            s = s.port(format!("I{k}"), Domain::Electric);
        }
        for k in 0..n {
            s = s.port(format!("Q{k}"), Domain::Electric);
        }
        if self.supplied {
            for k in 0..n {
                s = s.param(format!("AnalogIn{k}"), 0.0);
            }
            for k in 0..n {
                s = s.param(format!("AnalogOut{k}"), 0.0);
            }
        }
        for k in 0..n {
            s = s.param(format!("out{k}"), 0.0);
        }
        if self.supplied {
            s = s.param("state", 0.0);
        }
        s = s.mode("powered");
        for k in 0..n {
            s = s.mode(format!("in{k}"));
        }
        for k in 0..n {
            s = s.mode(format!("short{k}")).mode(format!("short_since{k}"));
        }
        s = s.roots(1 + 3 * n).phase(Phase::Electrical).time_events();
        for k in 0..n {
            s = s.output(format!("in{k}"));
        }
        s
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let un = if self.supplied { e.port(Self::N) } else { S::cst(0.0) };
        let supply = if self.supplied { (e.port(Self::P) - un) / R_SUPPLY } else { S::cst(0.0) };
        let mut ip = supply;
        let mut in_ = -supply;
        let powered = e.mode(0) != 0.0;
        for k in 0..self.channels {
            let i = (e.port(self.input(k)) - un) * G_OPEN;
            e.set_flow(self.input(k), i);
            in_ -= i;
            let target = self.target(powered, Self::is_set(|i| e.param(i), self.analog_out(k)), e.param(self.value(k)));
            let i = Self::current(target, e.port(self.output(k)) - un);
            e.set_flow(self.output(k), i);
            // Saída ligada: a corrente vem de p; aberta, o vazamento volta por n.
            if target.is_some() { ip -= i } else { in_ -= i }
        }
        if self.supplied {
            e.set_flow(Self::P, ip);
            e.set_flow(Self::N, in_);
        }
    }

    /// Parte desligado: a iteração de eventos da partida lê as tensões.
    fn init(&self, c: &mut InitCtx<'_>) {
        for m in 0..=self.channels {
            c.set_mode(m, 0.0);
        }
        if !self.supplied {
            c.set_mode(0, 1.0);
        }
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        let un = self.un(|k| v.port(k));
        g[0] = if self.supplied { v.port(Self::P) - un - V_THRESHOLD } else { 1.0 };
        let powered = v.mode(0) != 0.0;
        for k in 0..self.channels {
            g[1 + k] = v.port(self.input(k)) - un - V_THRESHOLD;
            let target = self.target(powered, Self::is_set(|i| v.param(i), self.analog_out(k)), v.param(self.value(k)));
            let i = Self::current(target, v.port(self.output(k)) - un);
            self.short(k).roots(i, g);
        }
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        if self.levels(c) {
            c.state_changed();
        }
        let powered = c.mode(0) != 0.0;
        let un = self.un(|k| c.port(k));
        for k in 0..self.channels {
            let target = self.target(powered, Self::is_set(|i| c.param(i), self.analog_out(k)), c.param(self.value(k)));
            let i = Self::current(target, c.port(self.output(k)) - un);
            self.short(k).event(i, c);
        }
    }

    fn next_time_event(&self, v: &View<'_>) -> Option<f64> {
        (0..self.channels).filter_map(|k| self.short(k).next(v)).reduce(f64::min)
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let powered = v.mode(0) != 0.0;
        let un = self.un(|k| v.port(k));
        for k in 0..self.channels {
            out[k] =
                if Self::is_set(|i| v.param(i), self.analog_in(k)) { if powered { v.port(self.input(k)) - un } else { 0.0 } } else { v.mode(1 + k) };
        }
    }
}
