//! Entradas, saídas e o próprio módulo lógico (17.2). Fora do módulo, a
//! entrada e a saída têm conector elétrico próprio; dentro dele, esse
//! conector fica ligado ao terminal numerado do módulo (a ligação é feita
//! pela descrição do circuito, como qualquer outra).

use super::{high, level};
use crate::electric::{G_OPEN, R_SOURCE, ShortWatch};
use sf_system::{Domain, Eval, EventCtx, InitCtx, Model, Phase, Scalar, Spec, View};

/// Limiar das entradas do módulo lógico (17.2).
pub const V_INPUT: f64 = 10.0;
/// Tensão das saídas altas (17.2).
pub const V_OUTPUT: f64 = 24.0;

/// Entrada: alta com mais de 10 V no conector A ou com `mode` ativo
/// (clique). Sinal para os blocos em B, C e D (Modelo proposto).
pub struct Input;

impl Model for Input {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("A", Domain::Electric)
            .signal_out("B", 0)
            .signal_out("C", 0)
            .signal_out("D", 0)
            .param("mode", 0.0)
            .param("location", 0.0)
            .param("actuated", 0.0)
            .mode("level")
            .roots(1)
            .phase(Phase::Logic)
            .output("Q_Value")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        e.set_flow(0, S::cst(0.0));
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_mode(0, level(c.param(0) != 0.0));
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        g[0] = v.port(0) - V_INPUT;
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let on = c.port(0) > V_INPUT || c.param(0) != 0.0;
        c.set_mode(0, level(on));
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = v.mode(0);
    }
}

/// Saída: com I alto, 24 V no conector A (fonte com a resistência interna
/// das fontes e a detecção de curto de 16.1); com I baixo, aberto. B e C são
/// o mesmo conector (ligados pela montagem); Q repete I para outros blocos.
pub struct Output;

const SHORT: ShortWatch = ShortWatch { m0: 1, r0: 0 };

impl Output {
    fn current<S: Scalar>(on: bool, u: S) -> S {
        if on { (u - V_OUTPUT) / R_SOURCE } else { u * G_OPEN }
    }
}

impl Model for Output {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("A", Domain::Electric)
            .port("B", Domain::Electric)
            .port("C", Domain::Electric)
            .signal_in("I")
            .signal_out("Q", 0)
            .param("location", 0.0)
            .mode("level")
            .mode("short")
            .mode("short_since")
            .roots(2)
            .phase(Phase::Logic)
            .time_events()
            .output("Q_Value")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let i = Self::current(high(e.mode(0)), e.port(0));
        e.set_flow(0, i);
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        SHORT.roots(Self::current(high(v.mode(0)), v.port(0)), g);
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let on = high(c.signal(0));
        if on != high(c.mode(0)) {
            c.set_mode(0, level(on));
            c.state_changed();
        }
        SHORT.event(Self::current(on, c.port(0)), c);
    }

    fn next_time_event(&self, v: &View<'_>) -> Option<f64> {
        SHORT.next(v)
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = v.mode(0);
    }
}

/// Módulo lógico: consumo da alimentação por `R` entre p e n; terminais de
/// entrada I0… e de saída O0… sem corrente própria (as entradas e saídas
/// internas ligadas a eles é que leem e impõem tensão).
pub struct Module {
    /// Número de entradas e de saídas: 6, 8 ou 16 (0: só a alimentação).
    pub terminals: usize,
}

impl Model for Module {
    fn spec(&self) -> Spec {
        let mut s = Spec::new();
        for k in 0..self.terminals {
            s = s.port(format!("I{k}"), Domain::Electric);
        }
        for k in 0..self.terminals {
            s = s.port(format!("O{k}"), Domain::Electric);
        }
        s.port("p", Domain::Electric).port("n", Domain::Electric).param("R", 250.0)
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (p, n) = (2 * self.terminals, 2 * self.terminals + 1);
        let i = (e.port(p) - e.port(n)) / e.param(0).max(1e-9);
        e.set_flow(p, i);
        e.set_flow(n, -i);
    }
}
