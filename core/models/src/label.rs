//! Rótulos analógicos (D125): conectores do domínio de sinal. A fonte impõe o
//! valor do nó por um multiplicador (como o cilindro no nó de posição); os
//! leitores não carregam o nó, e sem fonte o nó fica em 0. Um rótulo leva
//! vários valores por canais ocultos `X#k`, declarados no fim da lista de
//! conectores: a montagem liga o canal k de todos os componentes cujo
//! conector principal está na mesma rede.

use crate::laws::clamp;
use sf_system::{Domain, Eval, Scalar, Spec, VarKind};

/// Barramento dos sensores com display (metade fluida para a elétrica).
pub mod bus {
    /// Tensão da saída analógica.
    pub const U: usize = 0;
    /// Estado da saída comutada A (1) e B (2), já com NA ou NF.
    pub const A: usize = 1;
    pub const B: usize = 2;
    /// Tensão mínima de alimentação e corrente em vazio da metade elétrica.
    pub const V_MIN: usize = 3;
    pub const I_IDLE: usize = 4;
    pub const LEN: usize = 5;
}

/// Nome do canal `k` do rótulo `base` (o canal 0 é o próprio rótulo).
pub fn channel(base: &str, k: usize) -> String {
    if k == 0 { base.to_string() } else { format!("{base}#{k}") }
}

/// Declara os canais ocultos 1..n do rótulo `base` (chamar no fim dos conectores).
pub fn hidden(mut s: Spec, base: &str, n: usize) -> Spec {
    for k in 1..n {
        s = s.port(channel(base, k), Domain::Signal);
    }
    s
}

/// Declara os n multiplicadores da fonte do rótulo `base` (variáveis algébricas).
pub fn multipliers(mut s: Spec, base: &str, n: usize) -> Spec {
    for k in 0..n {
        s = s.algebraic(format!("lambda_{base}{k}"), VarKind::Current);
    }
    s
}

/// Fonte: impõe `value` no conector `port` pelo multiplicador `lam`.
pub fn drive<S: Scalar>(e: &mut Eval<'_, S>, port: usize, lam: usize, value: S) {
    let l = e.var(lam);
    e.set_flow(port, l);
    let r = e.port(port) - value;
    e.set_res(lam, r);
}

/// Leitor: valor do conector, sem carga.
pub fn listen<S: Scalar>(e: &mut Eval<'_, S>, port: usize) -> S {
    e.set_flow(port, S::cst(0.0));
    e.port(port)
}

/// Reta de dois pontos limitada às pontas (14.16):
/// `y1 + (y2 − y1)·clamp((x − x1)/(x2 − x1), 0, 1)`.
pub fn linear<S: Scalar>(x: S, x1: f64, x2: f64, y1: f64, y2: f64) -> S {
    let span = if (x2 - x1).abs() < 1e-30 { 1e-30 } else { x2 - x1 };
    clamp((x - x1) / span, 0.0, 1.0) * (y2 - y1) + y1
}

/// Saída comutada dos sensores com display e conversores (14.16, D121):
/// função limiar (1) ativa com x ≥ SP1 e desativa com x < SP1 − HY; janela
/// (2) ativa entre SP1 e SP2 com a histerese HY para fora. NA (1) segue o
/// estado ativo; NF (2) o inverte.
#[derive(Clone, Copy, Debug)]
pub struct Switching {
    pub output: f64,
    pub function: f64,
    pub sp1: f64,
    pub sp2: f64,
    pub hyst: f64,
}

impl Switching {
    /// Lê os cinco parâmetros a partir de `first`: função de saída, função de
    /// comutação, SP1, SP2 e histerese (a ordem do Anexo A).
    pub fn at(p: impl Fn(usize) -> f64, first: usize) -> Self {
        Self { output: p(first), function: p(first + 1), sp1: p(first + 2), sp2: p(first + 3), hyst: p(first + 4).max(0.0) }
    }

    pub fn active(&self, was: bool, x: f64) -> bool {
        if self.function.round() == 2.0 {
            let (lo, hi) = (self.sp1.min(self.sp2), self.sp1.max(self.sp2));
            if was { x >= lo - self.hyst && x <= hi + self.hyst } else { x >= lo && x <= hi }
        } else if was {
            x >= self.sp1 - self.hyst
        } else {
            x >= self.sp1
        }
    }

    /// Saída com NA ou NF.
    pub fn output(&self, active: bool) -> bool {
        active != (self.output.round() == 2.0)
    }

    /// Seis funções de raiz cobrem as bordas das duas funções.
    pub const ROOTS: usize = 6;

    pub fn roots(&self, x: f64, g: &mut [f64]) {
        let (a, b, h) = (self.sp1, self.sp2, self.hyst);
        g[0] = x - a;
        g[1] = x - b;
        g[2] = x - (a - h);
        g[3] = x - (b - h);
        g[4] = x - (a + h);
        g[5] = x - (b + h);
    }
}
