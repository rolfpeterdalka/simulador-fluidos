//! Chave hexadecimal e mostradores de 7 segmentos (17.1, Modelo proposto).
//!
//! - Chave hexadecimal: o valor `byte` (0 a F, ajustável na simulação) nas
//!   saídas Q0 (bit menos significativo) a Q3, por fonte de Thévenin; a
//!   saída `byte` (só no modelo) leva o valor ao símbolo.
//! - Mostrador de 10 pinos: por segmento, A a G e DP acendem os segmentos a
//!   a g e o ponto; com BCD alto e SEG baixo, A (bit 0) a D (bit 3) são o
//!   código, decodificado em 0 a 9 e A a F, e o ponto continua direto.
//! - Mostrador de 5 pinos: I0 (bit 0) a I3 são o código; com BCD alto os
//!   códigos acima de 9 apagam o mostrador, com BCD baixo mostram A a F.
//!
//! Os mostradores não têm saída elétrica: as entradas só são lidas (sem
//! corrente, 17.1) e os segmentos vão para o símbolo; `initP` é 1 com algum
//! segmento aceso.

use super::{Levels, Logic};
use sf_system::{Domain, Eval, Model, Scalar, Spec, View};

/// Segmentos de 0 a F (bit 0 = a, …, bit 6 = g).
const DIGITS: [u32; 16] = [0x3F, 0x06, 0x5B, 0x4F, 0x66, 0x6D, 0x7D, 0x07, 0x7F, 0x6F, 0x77, 0x7C, 0x39, 0x5E, 0x79, 0x71];
/// Bit do ponto decimal na memória.
const DP: u32 = 1 << 7;

fn code(x: &Levels, first: usize) -> usize {
    (0..4).filter(|&k| x.now[first + k]).map(|k| 1usize << k).sum()
}

fn segment(mask: f64, k: usize) -> f64 {
    f64::from(mask as u32 >> k & 1)
}

/// Mostrador de 10 pinos (por segmento ou com decodificador).
pub struct SevenSegment;

impl Logic for SevenSegment {
    fn inputs(&self) -> &'static [&'static str] {
        &["A", "B", "C", "D", "E", "F", "G", "DP", "BCD", "SEG"]
    }
    fn outputs(&self) -> &'static [&'static str] {
        &[]
    }
    fn memory(&self) -> usize {
        1
    }
    fn eval(&self, x: &Levels, _p: &dyn Fn(&str) -> f64, _pre: &[f64], mem: &mut [f64], _out: &mut [bool]) {
        let decoded = x.now[8] && !x.now[9];
        let segments = if decoded { DIGITS[code(x, 0)] } else { (0..7).filter(|&k| x.now[k]).map(|k| 1u32 << k).sum() };
        mem[0] = f64::from(segments | if x.now[7] { DP } else { 0 });
    }
    fn values(&self) -> &'static [&'static str] {
        &["a", "b", "c", "d", "e", "f", "g", "dp", "initP"]
    }
    fn value(&self, k: usize, mem: &[f64]) -> f64 {
        if k == 8 { f64::from(u8::from(mem[0] != 0.0)) } else { segment(mem[0], k) }
    }
}

/// Mostrador de 5 pinos (código de 4 bits).
pub struct SevenSegmentCode;

impl Logic for SevenSegmentCode {
    fn inputs(&self) -> &'static [&'static str] {
        &["I0", "I1", "I2", "I3", "BCD"]
    }
    fn outputs(&self) -> &'static [&'static str] {
        &[]
    }
    fn memory(&self) -> usize {
        1
    }
    fn eval(&self, x: &Levels, _p: &dyn Fn(&str) -> f64, _pre: &[f64], mem: &mut [f64], _out: &mut [bool]) {
        let n = code(x, 0);
        mem[0] = if x.now[4] && n > 9 { 0.0 } else { f64::from(DIGITS[n]) };
    }
    fn values(&self) -> &'static [&'static str] {
        &["initP", "a", "b", "c", "d", "e", "f", "g"]
    }
    fn value(&self, k: usize, mem: &[f64]) -> f64 {
        if k == 0 { f64::from(u8::from(mem[0] != 0.0)) } else { segment(mem[0], k - 1) }
    }
}

/// Chave hexadecimal: Q0 a Q3 com os bits de `byte`.
pub struct HexSwitch;

const H_BYTE: usize = 0;
const H_LO: usize = 1;
const H_HI: usize = 2;
const H_R: usize = 3;

impl Model for HexSwitch {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("Q0", Domain::Electric)
            .port("Q1", Domain::Electric)
            .port("Q2", Domain::Electric)
            .port("Q3", Domain::Electric)
            .param("byte", 0.0)
            .param("v_out_lo", 0.0)
            .param("v_out_hi", 5.0)
            .param("R_out", 1.0)
            .output("byte")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let n = e.param(H_BYTE).round().clamp(0.0, 15.0) as u32;
        let (lo, hi, r) = (e.param(H_LO), e.param(H_HI), e.param(H_R).max(1e-6));
        for k in 0..4 {
            let v = if n >> k & 1 == 1 { hi } else { lo };
            e.set_flow(k, (e.port(k) - v) / r);
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = v.param(H_BYTE).round().clamp(0.0, 15.0);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn levels(now: &[bool]) -> Levels {
        let mut x = Levels { now: [false; 16], before: [false; 16], t: 0.0, tie: true };
        x.now[..now.len()].copy_from_slice(now);
        x
    }

    #[test]
    fn decodificador_e_modo_bcd() {
        let p = |_: &str| 0.0;
        let mut mem = [0.0];
        // 12 com BCD baixo: "C" (a, d, e, f).
        SevenSegmentCode.eval(&levels(&[false, false, true, true, false]), &p, &[0.0], &mut mem, &mut []);
        assert_eq!(mem[0], f64::from(0x39));
        // 12 com BCD alto: apagado.
        SevenSegmentCode.eval(&levels(&[false, false, true, true, true]), &p, &[0.0], &mut mem, &mut []);
        assert_eq!(mem[0], 0.0);
        assert_eq!(SevenSegmentCode.value(0, &mem), 0.0);
        // Dez pinos com BCD: 3 em A e B, mais o ponto.
        let mut x = [false; 10];
        x[0] = true;
        x[1] = true;
        x[7] = true;
        x[8] = true;
        SevenSegment.eval(&levels(&x), &p, &[0.0], &mut mem, &mut []);
        assert_eq!(mem[0], f64::from(0x4F | DP));
        assert_eq!(SevenSegment.value(7, &mem), 1.0);
        assert_eq!(SevenSegment.value(8, &mem), 1.0);
    }
}
