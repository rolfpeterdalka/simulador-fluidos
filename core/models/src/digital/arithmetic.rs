//! Somadores (17.1): meio somador, somador completo e somador de 4 bits.
//! Combinacionais, trocam a saída sem o atraso sorteado.

use super::{Levels, Logic};

/// Meio somador: S = A ⊕ B, C = A·B.
pub struct HalfAdder;

impl Logic for HalfAdder {
    fn inputs(&self) -> &'static [&'static str] {
        &["A", "B"]
    }
    fn outputs(&self) -> &'static [&'static str] {
        &["S", "C"]
    }
    fn eval(&self, x: &Levels, _p: &dyn Fn(&str) -> f64, _pre: &[f64], _mem: &mut [f64], out: &mut [bool]) {
        let (a, b) = (x.now[0], x.now[1]);
        out[0] = a ^ b;
        out[1] = a && b;
    }
}

/// Somador completo: S = A ⊕ B ⊕ CI, CO = maioria(A, B, CI).
pub struct FullAdder;

impl Logic for FullAdder {
    fn inputs(&self) -> &'static [&'static str] {
        &["A", "B", "CI"]
    }
    fn outputs(&self) -> &'static [&'static str] {
        &["S", "CO"]
    }
    fn eval(&self, x: &Levels, _p: &dyn Fn(&str) -> f64, _pre: &[f64], _mem: &mut [f64], out: &mut [bool]) {
        let sum = u8::from(x.now[0]) + u8::from(x.now[1]) + u8::from(x.now[2]);
        out[0] = sum & 1 == 1;
        out[1] = sum >= 2;
    }
}

/// Somador de 4 bits: S = P + Q + CI, com P0 e Q0 os bits menos
/// significativos; CO é o quinto bit.
pub struct Adder4;

impl Logic for Adder4 {
    fn inputs(&self) -> &'static [&'static str] {
        &["CI", "P0", "P1", "P2", "P3", "Q0", "Q1", "Q2", "Q3"]
    }
    fn outputs(&self) -> &'static [&'static str] {
        &["S0", "S1", "S2", "S3", "CO"]
    }
    fn eval(&self, x: &Levels, _p: &dyn Fn(&str) -> f64, _pre: &[f64], _mem: &mut [f64], out: &mut [bool]) {
        let word = |first: usize| (0..4).filter(|&k| x.now[first + k]).map(|k| 1u32 << k).sum::<u32>();
        let sum = word(1) + word(5) + u32::from(x.now[0]);
        for (bit, o) in out[..5].iter_mut().enumerate() {
            *o = sum >> bit & 1 == 1;
        }
    }
}
