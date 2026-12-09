//! Contatos e chaves (10.1, 10.2, 16.4, 16.5): contatos acionados por rótulo,
//! chaves manuais (origem do rótulo para os contatos acoplados) e sensores de
//! proximidade de três fios.

use super::{G_OPEN, due, switch_g};
use crate::fault::{self, ERROR_MODE};
use sf_system::{Domain, Eval, EventCtx, InitCtx, Model, Phase, Scalar, Spec, View};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ContactKind {
    /// Fechador: A–B conduz acionado.
    Make,
    /// Abridor: A–B conduz em repouso.
    Break,
    /// Comutador: A comum, A–B em repouso, A–C acionado.
    Changeover,
}

/// Contato ou chave manual. O contato é acionado pela entrada S (bobina,
/// régua de distância, chave manual, pressostato) ou pelo clique
/// (`actuated`); a chave manual só pelo clique, e leva o estado ao rótulo S.
pub struct Contact {
    pub kind: ContactKind,
    /// Chave manual: S é saída (origem do rótulo).
    pub manual: bool,
    /// Parâmetros da classe (ident, padrão), na ordem do Anexo A.
    pub params: &'static [(&'static str, f64)],
    /// Saídas da classe: `mode`, `signal`, `signal_12`, `signal_14`.
    pub outputs: &'static [&'static str],
}

/// Parâmetros dos contatos simples.
pub const CONTACT_PARAMS: &[(&str, f64)] = &[("switch-type", 0.0), ("actuated", 0.0), ("idle-actuated", 0.0)];
/// Parâmetros das chaves manuais.
pub const MANUAL_PARAMS: &[(&str, f64)] = &[("actuated", 0.0)];
/// Chaves manuais com falhas (11.1): 1 curto-circuito (A–B sempre conduz),
/// 2 corrente interrompida (A–B nunca conduz); o rótulo S segue o clique.
pub const MANUAL_FAULT_PARAMS: &[(&str, f64)] = &[("actuated", 0.0), (ERROR_MODE, 0.0)];

impl Contact {
    /// Clique (`actuated`), nas classes que o têm.
    fn clicked(&self, p: impl Fn(usize) -> f64) -> bool {
        self.params.iter().position(|(n, _)| *n == "actuated").is_some_and(|k| p(k) != 0.0)
    }

    /// (A–B, A–C) conduzindo.
    fn paths(&self, actuated: bool) -> (bool, bool) {
        match self.kind {
            ContactKind::Make => (actuated, false),
            ContactKind::Break => (!actuated, false),
            ContactKind::Changeover => (!actuated, actuated),
        }
    }

    /// Caminhos que conduzem de fato, com a falha da chave (curto ou interrompida em A–B).
    fn conducting(&self, actuated: bool, p: impl Fn(usize) -> f64) -> (bool, bool) {
        let (ab, ac) = self.paths(actuated);
        let case = self.params.iter().position(|(n, _)| *n == ERROR_MODE).map_or(0, |k| fault::case(p(k)));
        match case {
            1 => (true, ac),
            2 => (false, ac),
            _ => (ab, ac),
        }
    }

    fn wanted(&self, c: &EventCtx<'_>) -> bool {
        let clicked = self.clicked(|k| c.param(k));
        if self.manual { clicked } else { clicked || c.signal(0) != 0.0 }
    }
}

impl Model for Contact {
    fn spec(&self) -> Spec {
        let mut s = Spec::new().port("A", Domain::Electric).port("B", Domain::Electric);
        if self.kind == ContactKind::Changeover {
            s = s.port("C", Domain::Electric);
        }
        s = if self.manual { s.signal_out("S", 0) } else { s.signal_in("S") };
        for (n, d) in self.params {
            s = s.param(*n, *d);
        }
        s = s.mode("actuated").phase(Phase::Electrical);
        for o in self.outputs {
            s = s.output(*o);
        }
        s
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (ab, ac) = self.conducting(e.mode(0) != 0.0, |k| e.param(k));
        let i_ab = (e.port(0) - e.port(1)) * switch_g(ab);
        e.set_flow(1, -i_ab);
        let mut i_a = i_ab;
        if self.kind == ContactKind::Changeover {
            let i_ac = (e.port(0) - e.port(2)) * switch_g(ac);
            e.set_flow(2, -i_ac);
            i_a += i_ac;
        }
        e.set_flow(0, i_a);
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        let on = self.clicked(|k| c.param(k));
        c.set_mode(0, if on { 1.0 } else { 0.0 });
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let on = self.wanted(c);
        if on != (c.mode(0) != 0.0) {
            c.set_mode(0, if on { 1.0 } else { 0.0 });
            c.state_changed();
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let actuated = v.mode(0) != 0.0;
        let (ab, ac) = self.paths(actuated);
        let b = |x: bool| if x { 1.0 } else { 0.0 };
        for (k, o) in self.outputs.iter().enumerate() {
            out[k] = match *o {
                "signal_12" => b(ab),
                "signal_14" => b(ac),
                _ => b(actuated),
            };
        }
    }
}

/// Sensor de proximidade de três fios (16.5, Modelo proposto): A positivo,
/// B negativo, C saída. Consome a corrente em vazio (resistor
/// `24 V / i_idle` entre A e B); ativo e alimentado (u_AB ≥ vMin), liga a
/// saída ao positivo (PNP) ou ao negativo (NPN) por 1 Ω, depois do tempo de
/// comutação. Acionado pela régua de distância (S) ou pelo clique.
pub struct ProximitySensor {
    /// Classe com os parâmetros elétricos (senão, os padrões fixos).
    pub full: bool,
}

/// Resistência da saída ativa (16.5).
const R_OUT: f64 = 1.0;

impl ProximitySensor {
    const FULL: [(&'static str, f64); 6] =
        [("onOffDelaySwitch", 1e-3), ("vMin", 10.0), ("i_idle", 0.032), ("switchingOutput", 1.0), ("outputFunction", 1.0), ("actuated", 0.0)];
    // Modos.
    const ON: usize = 0;
    const TARGET: usize = 1;
    const AT: usize = 2;

    /// Parâmetro pelo nome, com o padrão fixo nas classes sem parâmetros elétricos.
    fn p(&self, name: &str, get: impl Fn(usize) -> f64) -> f64 {
        let k = Self::FULL.iter().position(|(n, _)| *n == name).unwrap();
        if self.full {
            get(k)
        } else if name == "actuated" {
            get(0)
        } else {
            Self::FULL[k].1
        }
    }

    fn target(&self, c: &EventCtx<'_>) -> bool {
        let p = |n: &str| self.p(n, |k| c.param(k));
        let detected = c.signal(0) != 0.0 || p("actuated") != 0.0;
        let active = detected != (p("outputFunction") == 2.0);
        active && c.port(0) - c.port(1) >= p("vMin")
    }
}

impl Model for ProximitySensor {
    fn spec(&self) -> Spec {
        let mut s = Spec::new().port("A", Domain::Electric).port("B", Domain::Electric).port("C", Domain::Electric).signal_in("S");
        if self.full {
            for (n, d) in Self::FULL {
                s = s.param(n, d);
            }
        } else {
            s = s.param("actuated", 0.0);
        }
        s = s.mode("on").mode("target").mode("at").roots(1).phase(Phase::Electrical).time_events();
        if self.full { s.output("onP").output("mode") } else { s.output("mode") }
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let p = |n: &str| self.p(n, |k| e.param(k));
        let r_idle = 24.0 / p("i_idle").max(1e-9);
        let i_idle = (e.port(0) - e.port(1)) / r_idle;
        let g_out = if e.mode(Self::ON) != 0.0 { 1.0 / R_OUT } else { G_OPEN };
        let pnp = p("switchingOutput") != 2.0;
        let rail = if pnp { 0 } else { 1 };
        let i_out = (e.port(2) - e.port(rail)) * g_out;
        e.set_flow(2, i_out);
        if pnp {
            e.set_flow(0, i_idle - i_out);
            e.set_flow(1, -i_idle);
        } else {
            e.set_flow(0, i_idle);
            e.set_flow(1, -i_idle - i_out);
        }
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        g[0] = v.port(0) - v.port(1) - self.p("vMin", |k| v.param(k));
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let target = self.target(c);
        let delay = self.p("onOffDelaySwitch", |k| c.param(k));
        if target != (c.mode(Self::TARGET) != 0.0) {
            c.set_mode(Self::TARGET, if target { 1.0 } else { 0.0 });
            c.set_mode(Self::AT, c.t() + delay.max(0.0));
        }
        let on = c.mode(Self::ON) != 0.0;
        if target != on && due(c.t(), c.mode(Self::AT)) {
            c.set_mode(Self::ON, if target { 1.0 } else { 0.0 });
            c.state_changed();
        }
    }

    fn next_time_event(&self, v: &View<'_>) -> Option<f64> {
        (v.mode(Self::TARGET) != v.mode(Self::ON)).then(|| v.mode(Self::AT))
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out.fill(v.mode(Self::ON));
    }
}
