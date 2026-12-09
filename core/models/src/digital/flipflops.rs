//! Flip-flops com pinos elétricos (17.1). A memória é Q1; as saídas são
//! (Q1, Q2 = não Q1), salvo nas combinações proibidas, em que as duas ficam
//! iguais. Soltar ao mesmo tempo as duas entradas de uma combinação proibida
//! é uma corrida: o resultado sai do sorteio da partida (`T_var`).
//! Bordas de subida, salvo o mestre-escravo (descida). Entradas com barra
//! (ativas em nível baixo) estão indicadas em cada tipo.

use super::{Levels, Logic};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum FfKind {
    /// S, R ativos em alto (NÃO-OU): S = R = 1 deixa Q1 = Q2 = 0.
    Rs,
    /// S̄, R̄ ativos em baixo (NÃO-E): os dois em 0 deixam Q1 = Q2 = 1.
    RsInverted,
    /// S, R, C: RS habilitado pelo nível de C.
    RsSync,
    /// D, C: transparente com C alto.
    DLatch,
    /// D, C.
    DEdge,
    /// D, C, CLR (CLR ativo em alto, prevalece).
    DClear,
    /// D, C, C̄LR, S̄ET (ativos em baixo; os dois juntos deixam Q1 = Q2 = 1).
    DClearSetInverted,
    /// J, K, C.
    Jk,
    /// J, K̄, C.
    JkInvertedK,
    /// J, K, C: mestre-escravo, a saída troca na descida de C.
    JkMasterSlave,
    /// T: troca a cada borda.
    T,
    /// T, R (R ativo em alto).
    TReset,
    /// T, R̄.
    TResetInverted,
    /// T, S̄.
    TSetInverted,
    /// S̄, C, D, R̄ (circuito integrado com dois flip-flops D).
    DPresetClear,
    /// J, C, K̄, R̄, S̄ (circuito integrado com dois flip-flops J-K̄).
    JkPresetClear,
}

pub struct FlipFlop {
    pub kind: FfKind,
    pub inputs: &'static [&'static str],
    pub outputs: &'static [&'static str],
}

/// (Q1 nova, saídas forçadas iguais)
type Next = (bool, Option<bool>);

/// RS com S e R já ativos em alto. `forced`: nível das duas saídas com S e R ativos.
fn rs(s: bool, r: bool, s0: bool, r0: bool, q: bool, tie: bool, forced: bool) -> Next {
    match (s, r) {
        (true, true) => (q, Some(forced)),
        (true, false) => (true, None),
        (false, true) => (false, None),
        (false, false) if s0 && r0 => (tie, None),
        (false, false) => (q, None),
    }
}

/// J-K na borda, com os níveis de antes dela.
fn jk(j: bool, k: bool, q: bool) -> bool {
    match (j, k) {
        (false, false) => q,
        (true, false) => true,
        (false, true) => false,
        (true, true) => !q,
    }
}

/// Entradas assíncronas S̄ e R̄ de circuito integrado.
fn preset_clear(s_bar: bool, r_bar: bool, q: bool) -> Option<Next> {
    match (!s_bar, !r_bar) {
        (true, true) => Some((q, Some(true))),
        (true, false) => Some((true, None)),
        (false, true) => Some((false, None)),
        (false, false) => None,
    }
}

impl FlipFlop {
    pub fn next(&self, x: &Levels, q: bool) -> Next {
        let (n, b) = (&x.now, &x.before);
        let hold = (q, None);
        match self.kind {
            FfKind::Rs => rs(n[0], n[1], b[0], b[1], q, x.tie, false),
            FfKind::RsInverted => rs(!n[0], !n[1], !b[0], !b[1], q, x.tie, true),
            FfKind::RsSync => rs(n[0] && n[2], n[1] && n[2], b[0] && b[2], b[1] && b[2], q, x.tie, false),
            FfKind::DLatch => {
                if n[1] {
                    (n[0], None)
                } else {
                    hold
                }
            }
            FfKind::DEdge => {
                if x.rising(1) {
                    (b[0], None)
                } else {
                    hold
                }
            }
            FfKind::DClear => {
                if n[2] {
                    (false, None)
                } else if x.rising(1) {
                    (b[0], None)
                } else {
                    hold
                }
            }
            FfKind::DClearSetInverted => match (!n[2], !n[3]) {
                (true, true) => (q, Some(true)),
                (true, false) => (false, None),
                (false, true) => (true, None),
                (false, false) if x.rising(1) => (b[0], None),
                (false, false) => hold,
            },
            FfKind::Jk if x.rising(2) => (jk(b[0], b[1], q), None),
            FfKind::JkInvertedK if x.rising(2) => (jk(b[0], !b[1], q), None),
            FfKind::JkMasterSlave if x.falling(2) => (jk(b[0], b[1], q), None),
            FfKind::Jk | FfKind::JkInvertedK | FfKind::JkMasterSlave => hold,
            FfKind::T => (if x.rising(0) { !q } else { q }, None),
            FfKind::TReset | FfKind::TResetInverted => {
                let reset = if self.kind == FfKind::TReset { n[1] } else { !n[1] };
                if reset { (false, None) } else { (if x.rising(0) { !q } else { q }, None) }
            }
            FfKind::TSetInverted => {
                if !n[1] {
                    (true, None)
                } else {
                    (if x.rising(0) { !q } else { q }, None)
                }
            }
            FfKind::DPresetClear => preset_clear(n[0], n[3], q).unwrap_or(if x.rising(1) { (b[2], None) } else { hold }),
            FfKind::JkPresetClear => preset_clear(n[4], n[3], q).unwrap_or(if x.rising(1) { (jk(b[0], !b[2], q), None) } else { hold }),
        }
    }
}

impl Logic for FlipFlop {
    fn inputs(&self) -> &'static [&'static str] {
        self.inputs
    }
    fn outputs(&self) -> &'static [&'static str] {
        self.outputs
    }
    fn memory(&self) -> usize {
        1
    }
    fn delayed(&self) -> bool {
        true
    }
    fn init(&self, p: &dyn Fn(&str) -> f64, mem: &mut [f64]) {
        if self.outputs[0] == "Q1" {
            mem[0] = if p("Q1_start_value") != 0.0 { 1.0 } else { 0.0 };
        }
    }
    fn eval(&self, x: &Levels, _p: &dyn Fn(&str) -> f64, pre: &[f64], mem: &mut [f64], out: &mut [bool]) {
        let (q, forced) = self.next(x, pre[0] != 0.0);
        mem[0] = if q { 1.0 } else { 0.0 };
        (out[0], out[1]) = match forced {
            Some(v) => (v, v),
            None => (q, !q),
        };
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::digital::MAX_PINS;

    fn levels(now: &[bool], before: &[bool], tie: bool) -> Levels {
        let mut x = Levels { now: [false; MAX_PINS], before: [false; MAX_PINS], t: 0.0, tie };
        x.now[..now.len()].copy_from_slice(now);
        x.before[..before.len()].copy_from_slice(before);
        x
    }

    fn ff(kind: FfKind) -> FlipFlop {
        FlipFlop { kind, inputs: &[], outputs: &["Q1", "Q2"] }
    }

    #[test]
    fn rs_proibido_e_corrida() {
        let f = ff(FfKind::Rs);
        assert_eq!(f.next(&levels(&[true, false], &[false, false], false), false), (true, None));
        assert_eq!(f.next(&levels(&[true, true], &[true, false], false), true), (true, Some(false)));
        // Soltos juntos: o sorteio decide.
        assert_eq!(f.next(&levels(&[false, false], &[true, true], true), false), (true, None));
        assert_eq!(f.next(&levels(&[false, false], &[true, true], false), true), (false, None));
        // Soltos um depois do outro: o último a ficar ativo vale.
        assert_eq!(f.next(&levels(&[false, false], &[false, true], true), false), (false, None));
        let g = ff(FfKind::RsInverted);
        assert_eq!(g.next(&levels(&[false, false], &[true, true], false), false), (false, Some(true)));
    }

    #[test]
    fn d_le_o_dado_de_antes_da_borda() {
        let f = ff(FfKind::DEdge);
        // D sobe junto com C: vale o D de antes.
        assert_eq!(f.next(&levels(&[true, true], &[false, false], false), false), (false, None));
        assert_eq!(f.next(&levels(&[false, true], &[true, false], false), false), (true, None));
        assert_eq!(f.next(&levels(&[true, true], &[true, true], false), false), (false, None));
        let l = ff(FfKind::DLatch);
        assert_eq!(l.next(&levels(&[true, true], &[false, true], false), false), (true, None));
    }

    #[test]
    fn jk_e_t_alternam() {
        let f = ff(FfKind::Jk);
        assert_eq!(f.next(&levels(&[true, true, true], &[true, true, false], false), true), (false, None));
        assert_eq!(f.next(&levels(&[true, false, true], &[true, false, false], false), false), (true, None));
        let ms = ff(FfKind::JkMasterSlave);
        assert_eq!(ms.next(&levels(&[true, true, true], &[true, true, false], false), true), (true, None));
        assert_eq!(ms.next(&levels(&[true, true, false], &[true, true, true], false), true), (false, None));
        let t = ff(FfKind::T);
        assert_eq!(t.next(&levels(&[true], &[false], false), true), (false, None));
        let ic = FlipFlop { kind: FfKind::JkPresetClear, inputs: &[], outputs: &["Q", "QINV"] };
        // J = 1, K̄ = 0 (K = 1): alterna.
        assert_eq!(ic.next(&levels(&[true, true, false, true, true], &[true, false, false, true, true], false), true), (false, None));
        // S̄ e R̄ em 0: as duas saídas em 1.
        assert_eq!(ic.next(&levels(&[false, false, false, false, false], &[false; 5], false), false), (false, Some(true)));
    }
}
