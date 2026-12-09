//! Registradores de deslocamento de 8 bits (17.1, Modelo proposto). O
//! conteúdo fica num byte da memória (bit k = estágio k); trocam a saída sem
//! o atraso sorteado. R alto zera e bloqueia, sem esperar o relógio. Na borda
//! de subida de C as entradas de dados valem o nível de antes da borda; o
//! deslocamento leva o estágio k ao k + 1.

use super::{Levels, Logic};

const STAGES: [&str; 9] = ["s0", "s1", "s2", "s3", "s4", "s5", "s6", "s7", "byte"];

fn stage(k: usize, mem: &[f64]) -> f64 {
    let byte = mem[0] as u32;
    if k == 8 { f64::from(byte) } else { f64::from(byte >> k & 1) }
}

/// Entrada paralela e saída série: com M alto a borda de C carrega I0 a I7;
/// com M baixo desloca (o estágio 0 recebe 0). Saída Q7 = estágio 7.
pub struct ShiftPiso;

impl Logic for ShiftPiso {
    fn inputs(&self) -> &'static [&'static str] {
        &["I0", "I1", "I2", "I3", "I4", "I5", "I6", "I7", "M", "C", "R"]
    }
    fn outputs(&self) -> &'static [&'static str] {
        &["Q7"]
    }
    fn memory(&self) -> usize {
        1
    }
    fn eval(&self, x: &Levels, _p: &dyn Fn(&str) -> f64, pre: &[f64], mem: &mut [f64], out: &mut [bool]) {
        let mut byte = pre[0] as u32;
        if x.now[10] {
            byte = 0;
        } else if x.rising(9) {
            byte = if x.before[8] { (0..8).filter(|&k| x.before[k]).map(|k| 1u32 << k).sum() } else { byte << 1 & 0xFF };
        }
        mem[0] = f64::from(byte);
        out[0] = byte >> 7 & 1 == 1;
    }
    fn values(&self) -> &'static [&'static str] {
        &STAGES
    }
    fn value(&self, k: usize, mem: &[f64]) -> f64 {
        stage(k, mem)
    }
}

/// Entrada série e saída paralela: a borda de C desloca e põe I0 no estágio
/// 0. Saídas Q0 a Q7 = estágios 0 a 7.
pub struct ShiftSipo;

impl Logic for ShiftSipo {
    fn inputs(&self) -> &'static [&'static str] {
        &["C", "R", "I0"]
    }
    fn outputs(&self) -> &'static [&'static str] {
        &["Q0", "Q1", "Q2", "Q3", "Q4", "Q5", "Q6", "Q7"]
    }
    fn memory(&self) -> usize {
        1
    }
    fn eval(&self, x: &Levels, _p: &dyn Fn(&str) -> f64, pre: &[f64], mem: &mut [f64], out: &mut [bool]) {
        let mut byte = pre[0] as u32;
        if x.now[1] {
            byte = 0;
        } else if x.rising(0) {
            byte = (byte << 1 & 0xFF) | u32::from(x.before[2]);
        }
        mem[0] = f64::from(byte);
        for (k, o) in out[..8].iter_mut().enumerate() {
            *o = byte >> k & 1 == 1;
        }
    }
    fn values(&self) -> &'static [&'static str] {
        &STAGES
    }
    fn value(&self, k: usize, mem: &[f64]) -> f64 {
        stage(k, mem)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn levels(now: &[bool], before: &[bool]) -> Levels {
        let mut x = Levels { now: [false; 16], before: [false; 16], t: 0.0, tie: true };
        x.now[..now.len()].copy_from_slice(now);
        x.before[..before.len()].copy_from_slice(before);
        x
    }

    #[test]
    fn sipo_desloca_o_dado_de_antes_da_borda() {
        let p = |_: &str| 0.0;
        let mut mem = [0.0];
        let mut out = [false; 16];
        // Borda de C com I0 alto antes da borda e baixo depois: entra 1.
        ShiftSipo.eval(&levels(&[true, false, false], &[false, false, true]), &p, &[0.0], &mut mem, &mut out);
        assert_eq!(mem[0], 1.0);
        let pre = mem;
        ShiftSipo.eval(&levels(&[true, false, false], &[false, false, false]), &p, &pre, &mut mem, &mut out);
        assert_eq!(mem[0], 2.0);
        assert!(out[1] && !out[0]);
    }

    #[test]
    fn piso_carrega_e_desloca_ate_q7() {
        let p = |_: &str| 0.0;
        let mut mem = [0.0];
        let mut out = [false; 16];
        let mut before = [false; 11];
        before[0] = true; // I0
        before[8] = true; // M: carregar
        let mut now = before;
        now[9] = true; // borda de C
        ShiftPiso.eval(&levels(&now, &before), &p, &[0.0], &mut mem, &mut out);
        assert_eq!(mem[0], 1.0);
        let mut pre = mem;
        let mut shift_now = [false; 11];
        shift_now[9] = true;
        for _ in 0..7 {
            ShiftPiso.eval(&levels(&shift_now, &[false; 11]), &p, &pre, &mut mem, &mut out);
            pre = mem;
        }
        assert_eq!(mem[0], 128.0);
        assert!(out[0]);
    }
}
