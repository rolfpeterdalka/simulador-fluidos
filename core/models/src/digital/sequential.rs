//! Monoestável e contador de 4 bits (17.1); trocam a saída sem o atraso
//! sorteado.

use super::{Levels, Logic};
use crate::timing::{NO_TIME, due, pending};

/// Monoestável: borda de subida (ou de descida, entrada invertida) em I dá
/// um pulso de `delayTime` em Q1 (Q2 = não Q1). Não redisparável: bordas
/// durante o pulso são ignoradas; redisparável: recomeçam o tempo.
pub struct Monoflop {
    pub inverted_input: bool,
}

impl Logic for Monoflop {
    fn inputs(&self) -> &'static [&'static str] {
        &["I"]
    }
    fn outputs(&self) -> &'static [&'static str] {
        &["Q1", "Q2"]
    }
    /// Fim do pulso.
    fn memory(&self) -> usize {
        1
    }
    fn init(&self, _p: &dyn Fn(&str) -> f64, mem: &mut [f64]) {
        mem[0] = NO_TIME;
    }
    fn eval(&self, x: &Levels, p: &dyn Fn(&str) -> f64, pre: &[f64], mem: &mut [f64], out: &mut [bool]) {
        let trigger = if self.inverted_input { x.falling(0) } else { x.rising(0) };
        let mut end = pre[0];
        if due(x.t, end) {
            end = NO_TIME;
        }
        if trigger && (end == NO_TIME || p("retriggerable") != 0.0) {
            end = x.t + p("delayTime").max(0.0);
        }
        mem[0] = end;
        out[0] = end != NO_TIME;
        out[1] = !out[0];
    }
    fn next_event(&self, mem: &[f64]) -> Option<f64> {
        pending(mem[0])
    }
}

/// Contador de 4 bits: cada borda de subida em C soma 1, módulo 16; I alto
/// zera e bloqueia (Modelo proposto). Saídas Q0 (bit menos significativo) a Q3.
pub struct Counter4;

impl Logic for Counter4 {
    fn inputs(&self) -> &'static [&'static str] {
        &["C", "I"]
    }
    fn outputs(&self) -> &'static [&'static str] {
        &["Q0", "Q1", "Q2", "Q3"]
    }
    fn memory(&self) -> usize {
        1
    }
    fn eval(&self, x: &Levels, _p: &dyn Fn(&str) -> f64, pre: &[f64], mem: &mut [f64], out: &mut [bool]) {
        let count = if x.now[1] {
            0
        } else if x.rising(0) {
            (pre[0] as u32 + 1) % 16
        } else {
            pre[0] as u32
        };
        mem[0] = f64::from(count);
        for (bit, o) in out[..4].iter_mut().enumerate() {
            *o = count >> bit & 1 == 1;
        }
    }
}
