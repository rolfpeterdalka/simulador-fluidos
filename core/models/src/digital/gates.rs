//! Portas lógicas com pinos elétricos (17.1): E, OU, NÃO-E, NÃO-OU, OU
//! exclusivo, inversora e disparador Schmitt inversor (a inversora com
//! limiares de 2,1 V e 2,4 V).

use super::{Levels, Logic};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum GateKind {
    And,
    Or,
    Nand,
    Nor,
    Xor,
    Not,
}

pub struct Gate {
    pub kind: GateKind,
    pub inputs: &'static [&'static str],
}

impl GateKind {
    pub fn apply(self, x: &[bool]) -> bool {
        match self {
            Self::And => x.iter().all(|&v| v),
            Self::Or => x.iter().any(|&v| v),
            Self::Nand => !x.iter().all(|&v| v),
            Self::Nor => !x.iter().any(|&v| v),
            Self::Xor => x.iter().filter(|&&v| v).count() % 2 == 1,
            Self::Not => !x[0],
        }
    }
}

impl Logic for Gate {
    fn inputs(&self) -> &'static [&'static str] {
        self.inputs
    }
    fn outputs(&self) -> &'static [&'static str] {
        &["Q"]
    }
    /// Atraso sorteado nas portas que o têm (17.1): todas menos E e OU.
    fn delayed(&self) -> bool {
        !matches!(self.kind, GateKind::And | GateKind::Or)
    }
    fn eval(&self, x: &Levels, _p: &dyn Fn(&str) -> f64, _pre: &[f64], _mem: &mut [f64], out: &mut [bool]) {
        out[0] = self.kind.apply(&x.now[..self.inputs.len()]);
    }
}

#[cfg(test)]
mod tests {
    use super::GateKind::*;

    #[test]
    fn tabelas_verdade() {
        let rows = [[false, false], [false, true], [true, false], [true, true]];
        let table = |k: super::GateKind| rows.map(|r| k.apply(&r));
        assert_eq!(table(And), [false, false, false, true]);
        assert_eq!(table(Or), [false, true, true, true]);
        assert_eq!(table(Nand), [true, true, true, false]);
        assert_eq!(table(Nor), [true, false, false, false]);
        assert_eq!(table(Xor), [false, true, true, false]);
        assert!(Not.apply(&[false]) && !Not.apply(&[true]));
        assert!(And.apply(&[true, true, true, true]) && !And.apply(&[true, true, false, true]));
    }
}
