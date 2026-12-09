//! Relés (16.4): bobina resistiva com limiar (biblioteca geral) ou com dados
//! nominais, atrasos de atracação e de soltura, relés temporizados e relé
//! contador. Estados da enumeração `RelayMode`; a saída S (rótulo) leva o
//! acionamento dos contatos. Falhas do relé com `error_mode` (11.1, Modelo
//! proposto): 1 bobina danificada (aberta), 2 acionado permanentemente, 3 não
//! comuta, 4 não desaciona o contato, 5 curto na bobina (`R_err`, não atraca).

use super::{G_OPEN, due, hysteresis};
use crate::fault::{self, ERROR_MODE};
use sf_system::{Domain, Eval, EventCtx, InitCtx, Model, Phase, Scalar, Spec, View};

/// `RelayMode` do Anexo A.
pub const OFF: f64 = 0.0;
pub const WAIT_ON: f64 = 1.0;
pub const ON: f64 = 2.0;
pub const WAIT_OFF: f64 = 3.0;

/// Que retardo a saída `switchingTimeRel` mostra.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Timing {
    /// Relé comum: sem a saída.
    Plain,
    /// Retardo na ligação.
    DelayOn,
    /// Retardo no desligamento.
    DelayOff,
}

/// Máquina de estados de `RelayMode` com retardos de atracação e de soltura
/// (modos `state` e `due`); devolve o novo estado.
pub fn step_state(c: &mut EventCtx<'_>, state_mode: usize, due_mode: usize, energized: bool, t_on: f64, t_off: f64) -> f64 {
    let t = c.t();
    let mut state = c.mode(state_mode);
    if state == OFF && energized {
        state = WAIT_ON;
        c.set_mode(due_mode, t + t_on);
    } else if state == WAIT_ON && !energized {
        state = OFF;
    } else if state == ON && !energized {
        state = WAIT_OFF;
        c.set_mode(due_mode, t + t_off);
    } else if state == WAIT_OFF && energized {
        state = ON;
    }
    if (state == WAIT_ON || state == WAIT_OFF) && due(t, c.mode(due_mode)) {
        state = if state == WAIT_ON { ON } else { OFF };
    }
    c.set_mode(state_mode, state);
    state
}

/// Instante pendente dos estados de espera.
pub fn waiting(state: f64, at: f64) -> Option<f64> {
    (state == WAIT_ON || state == WAIT_OFF).then_some(at)
}

/// Tempo restante do retardo mostrado (`switchingTimeRel`).
pub fn remaining(timing: Timing, state: f64, at: f64, t: f64, t_on: f64, t_off: f64) -> f64 {
    let left = (at - t).max(0.0);
    match (timing, state) {
        (Timing::DelayOn, x) if x == OFF => t_on,
        (Timing::DelayOn, x) if x == WAIT_ON => left,
        (Timing::DelayOff, x) if x == ON => t_off,
        (Timing::DelayOff, x) if x == WAIT_OFF => left,
        _ => 0.0,
    }
}

/// Relé de uma bobina. Parâmetros pelo nome (as classes variam na ordem e no
/// conjunto): `R` e `vMin` (limiar), ou `U_N`, `P_N`, `ratio_pick_up` e
/// `ratio_drop_out` (dados nominais: R = U_N²/P_N, atraca com 70 % e solta
/// com 30 % de U_N); `onDelayTime`, `offDelayTime` (ausente = imediato) e
/// `actuated` (clique: contatos acionados).
pub struct Relay {
    pub ports: [&'static str; 2],
    pub params: &'static [(&'static str, f64)],
    pub timing: Timing,
}

// Modos.
const STATE: usize = 0;
const ACT: usize = 1;
const DUE: usize = 2;
const ENERGIZED: usize = 3;

impl Relay {
    fn find(&self, name: &str) -> Option<usize> {
        self.params.iter().position(|(n, _)| *n == name)
    }

    fn get(&self, name: &str, p: &impl Fn(usize) -> f64) -> Option<f64> {
        self.find(name).map(p)
    }

    fn resistance(&self, p: &impl Fn(usize) -> f64) -> f64 {
        let r = match self.get("R", p) {
            Some(r) => r,
            None => self.get("U_N", p).unwrap_or(24.0).powi(2) / self.get("P_N", p).unwrap_or(1.5).max(1e-9),
        };
        r.max(1e-6)
    }

    /// (atraca, solta) em |u|.
    fn thresholds(&self, p: &impl Fn(usize) -> f64) -> (f64, f64) {
        match self.get("vMin", p) {
            Some(v) => (v, v),
            None => {
                let un = self.get("U_N", p).unwrap_or(24.0);
                (self.get("ratio_pick_up", p).unwrap_or(0.7) * un, self.get("ratio_drop_out", p).unwrap_or(0.3) * un)
            }
        }
    }

    fn fault(&self, p: &impl Fn(usize) -> f64) -> u32 {
        self.get(ERROR_MODE, p).map_or(0, fault::case)
    }

    /// Condutância da bobina: aberta (1), em curto (5, `R_err`) ou a normal.
    fn conductance(&self, p: &impl Fn(usize) -> f64) -> f64 {
        match self.fault(p) {
            1 => G_OPEN,
            5 => 1.0 / self.get("R_err", p).unwrap_or(1.0).max(1e-6),
            _ => 1.0 / self.resistance(p),
        }
    }

    fn delays(&self, p: &impl Fn(usize) -> f64) -> (f64, f64) {
        (self.get("onDelayTime", p).unwrap_or(0.0).max(0.0), self.get("offDelayTime", p).unwrap_or(0.0).max(0.0))
    }
}

impl Model for Relay {
    fn spec(&self) -> Spec {
        let mut s = Spec::new().port(self.ports[0], Domain::Electric).port(self.ports[1], Domain::Electric).signal_out("S", ACT);
        for (n, d) in self.params {
            s = s.param(*n, *d);
        }
        s = s.mode("state").mode("actuated").mode("due").mode("energized").roots(2).phase(Phase::Electrical).time_events().output("mode");
        if self.timing == Timing::Plain { s } else { s.output("switchingTimeRel") }
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let i = (e.port(0) - e.port(1)) * self.conductance(&|k| e.param(k));
        e.set_flow(0, i);
        e.set_flow(1, -i);
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        let clicked = self.find("actuated").is_some_and(|k| c.param(k) != 0.0);
        c.set_mode(ACT, if clicked { 1.0 } else { 0.0 });
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        let u = (v.port(0) - v.port(1)).abs();
        let (on, off) = self.thresholds(&|k| v.param(k));
        g[0] = u - on;
        g[1] = u - off;
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let p = |k| c.param(k);
        let (on_at, off_at) = self.thresholds(&p);
        let (t_on, t_off) = self.delays(&p);
        let clicked = self.find("actuated").is_some_and(|k| c.param(k) != 0.0);
        let u = c.port(0) - c.port(1);
        let case = self.fault(&p);
        // Bobina aberta ou em curto não atrai a armadura.
        let energized = !matches!(case, 1 | 5) && hysteresis(c.mode(ENERGIZED) != 0.0, u, on_at, off_at);
        c.set_mode(ENERGIZED, if energized { 1.0 } else { 0.0 });

        let state = step_state(c, STATE, DUE, energized, t_on, t_off);

        let normal = clicked || state == ON || state == WAIT_OFF;
        let act = match case {
            2 => true,
            3 => false,
            4 => normal || c.mode(ACT) != 0.0,
            _ => normal,
        };
        if act != (c.mode(ACT) != 0.0) {
            c.set_mode(ACT, if act { 1.0 } else { 0.0 });
            c.state_changed();
        }
    }

    fn next_time_event(&self, v: &View<'_>) -> Option<f64> {
        let s = v.mode(STATE);
        (s == WAIT_ON || s == WAIT_OFF).then(|| v.mode(DUE))
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let s = v.mode(STATE);
        out[0] = s;
        if self.timing != Timing::Plain {
            let (t_on, t_off) = self.delays(&|k| v.param(k));
            let remaining = (v.mode(DUE) - v.t()).max(0.0);
            out[1] = match (self.timing, s) {
                (Timing::DelayOn, x) if x == OFF => t_on,
                (Timing::DelayOn, x) if x == WAIT_ON => remaining,
                (Timing::DelayOff, x) if x == ON => t_off,
                (Timing::DelayOff, x) if x == WAIT_OFF => remaining,
                _ => 0.0,
            };
        }
    }
}

/// Relé contador (16.4): bobina A–B conta as energizações; tensão em C–D
/// repõe a contagem. Atraca ao chegar a `counterStart` (com 0, só conta).
pub struct RelayCounter {
    pub params: &'static [(&'static str, f64)],
}

// Modos do contador.
const C_COUNT: usize = 2;
const C_EN_AB: usize = 3;
const C_EN_CD: usize = 4;

impl RelayCounter {
    fn p(&self, name: &str, get: impl Fn(usize) -> f64) -> f64 {
        let k = self.params.iter().position(|(n, _)| *n == name);
        k.map_or(0.0, get)
    }
}

impl Model for RelayCounter {
    fn spec(&self) -> Spec {
        let mut s = Spec::new()
            .port("A", Domain::Electric)
            .port("B", Domain::Electric)
            .port("C", Domain::Electric)
            .port("D", Domain::Electric)
            .signal_out("S", ACT);
        for (n, d) in self.params {
            s = s.param(*n, *d);
        }
        s.mode("state").mode("actuated").mode("count").mode("enAB").mode("enCD").roots(2).phase(Phase::Electrical).output("mode").output("counter")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let r = self.p("R", |k| e.param(k)).max(1e-6);
        let i_ab = (e.port(0) - e.port(1)) / r;
        let i_cd = (e.port(2) - e.port(3)) / r;
        e.set_flow(0, i_ab);
        e.set_flow(1, -i_ab);
        e.set_flow(2, i_cd);
        e.set_flow(3, -i_cd);
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        let v_min = self.p("vMin", |k| v.param(k));
        g[0] = (v.port(0) - v.port(1)).abs() - v_min;
        g[1] = (v.port(2) - v.port(3)).abs() - v_min;
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let v_min = self.p("vMin", |k| c.param(k));
        let en_ab = (c.port(0) - c.port(1)).abs() >= v_min;
        let en_cd = (c.port(2) - c.port(3)).abs() >= v_min;
        let mut count = c.mode(C_COUNT);
        if en_cd {
            count = 0.0;
        } else if en_ab && c.mode(C_EN_AB) == 0.0 {
            count += 1.0;
        }
        c.set_mode(C_EN_AB, if en_ab { 1.0 } else { 0.0 });
        c.set_mode(C_EN_CD, if en_cd { 1.0 } else { 0.0 });
        c.set_mode(C_COUNT, count);
        let n = self.p("counterStart", |k| c.param(k)).round();
        let on = n > 0.0 && count >= n;
        c.set_mode(STATE, if on { ON } else { OFF });
        let act = on || self.p("actuated", |k| c.param(k)) != 0.0;
        if act != (c.mode(ACT) != 0.0) {
            c.set_mode(ACT, if act { 1.0 } else { 0.0 });
            c.state_changed();
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = v.mode(STATE);
        out[1] = v.mode(C_COUNT);
    }
}
