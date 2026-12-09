//! Chaves e proteções fora do núcleo mínimo (16.5): chaves com repique,
//! chaves de várias posições e polos, disjuntores (térmico e magnético),
//! disjuntor de motor, relé de proteção do motor, dispositivo diferencial
//! residual, termostatos, plugue e soquete e relé de segurança.

use super::contacts::ContactKind;
use super::generators::T_MEAN_SQUARE;
use super::{R_CLOSED, due, flag, path, set_flows, switch_g};
use crate::fault::{self, ERROR_MODE};
use crate::timing::{NO_TIME, pending};
use sf_system::{Domain, Eval, EventCtx, InitCtx, Model, Phase, Scalar, Spec, VarKind, View};

fn find(params: &[(&str, f64)], name: &str) -> Option<usize> {
    params.iter().position(|(n, _)| *n == name)
}

// ---------------------------------------------------------------------------
// Chave com repique

/// Chave com repique (16.5, Modelo proposto): ao comutar, o contato abre e
/// fecha entre `minNumOfBouncing` e `maxNumOfBouncing` vezes (número
/// sorteado) com intervalos sorteados de 0,2 a 1 ms antes de assentar.
/// Acionada pelo clique ou, no fechador, pelo rótulo S.
pub struct Bouncing {
    pub kind: ContactKind,
}

// Modos.
const B_ACTUAL: usize = 0;
const B_TARGET: usize = 1;
const B_LEFT: usize = 2;
const B_DUE: usize = 3;
const B_SEED: usize = 4;

const BOUNCE_MIN: f64 = 2e-4;
const BOUNCE_MAX: f64 = 1e-3;

/// Gerador congruente linear guardado num modo: devolve (novo estado, u ∈ [0, 1)).
fn lcg(seed: f64) -> (f64, f64) {
    let next = (seed * 1_103_515_245.0 + 12_345.0).rem_euclid(2_147_483_648.0);
    (next, next / 2_147_483_648.0)
}

impl Bouncing {
    fn has_signal(&self) -> bool {
        self.kind == ContactKind::Make
    }

    fn paths(&self, actuated: bool) -> (bool, bool) {
        match self.kind {
            ContactKind::Make => (actuated, false),
            ContactKind::Break => (!actuated, false),
            ContactKind::Changeover => (!actuated, actuated),
        }
    }

    fn random(c: &mut EventCtx<'_>) -> f64 {
        let (seed, u) = lcg(c.mode(B_SEED));
        c.set_mode(B_SEED, seed);
        u
    }
}

impl Model for Bouncing {
    fn spec(&self) -> Spec {
        let mut s = Spec::new().port("A", Domain::Electric).port("B", Domain::Electric);
        if self.kind == ContactKind::Changeover {
            s = s.port("C", Domain::Electric);
        }
        if self.has_signal() {
            s = s.signal_in("S");
        }
        s.param("actuated", 0.0)
            .param("minNumOfBouncing", 2.0)
            .param("maxNumOfBouncing", 5.0)
            .mode("actual")
            .mode("target")
            .mode("left")
            .mode("due")
            .mode("seed")
            .phase(Phase::Electrical)
            .time_events()
            .output("modeOut")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (ab, ac) = self.paths(e.mode(B_ACTUAL) != 0.0);
        let mut flows = vec![S::cst(0.0); if self.kind == ContactKind::Changeover { 3 } else { 2 }];
        path(&mut flows, e, 0, 1, switch_g(ab));
        if self.kind == ContactKind::Changeover {
            path(&mut flows, e, 0, 2, switch_g(ac));
        }
        set_flows(e, &flows);
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        let on = flag(c.param(0) != 0.0);
        c.set_mode(B_ACTUAL, on);
        c.set_mode(B_TARGET, on);
        c.set_mode(B_DUE, NO_TIME);
        let seed = (c.random() * 2_147_483_648.0).floor();
        c.set_mode(B_SEED, seed);
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let t = c.t();
        let wanted = c.param(0) != 0.0 || (self.has_signal() && c.signal(0) != 0.0);
        let mut actual = c.mode(B_ACTUAL) != 0.0;
        let mut left = c.mode(B_LEFT);
        if wanted != (c.mode(B_TARGET) != 0.0) {
            c.set_mode(B_TARGET, flag(wanted));
            let (lo, hi) = (c.param(1).max(0.0).round(), c.param(2).max(0.0).round());
            let u = Self::random(c);
            let n = (lo + (u * (hi.max(lo) - lo + 1.0)).floor()).min(hi.max(lo));
            left = 2.0 * n + flag(actual != wanted);
            c.set_mode(B_DUE, t);
        }
        if left > 0.0 && due(t, c.mode(B_DUE)) {
            actual = !actual;
            left -= 1.0;
            let dt = BOUNCE_MIN + Self::random(c) * (BOUNCE_MAX - BOUNCE_MIN);
            c.set_mode(B_DUE, if left > 0.0 { t + dt } else { NO_TIME });
        }
        c.set_mode(B_LEFT, left);
        if actual != (c.mode(B_ACTUAL) != 0.0) {
            c.set_mode(B_ACTUAL, flag(actual));
            c.state_changed();
        }
    }

    fn next_time_event(&self, v: &View<'_>) -> Option<f64> {
        if v.mode(B_LEFT) > 0.0 { pending(v.mode(B_DUE)) } else { None }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = v.mode(B_ACTUAL);
    }
}

// ---------------------------------------------------------------------------
// Chaves de posições

/// Origem da posição de uma chave de várias posições.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Selector {
    /// Booleano `actuated` (clique): posição 1 em repouso, 2 acionada; S é saída.
    Manual,
    /// Como `Manual`, sem rótulo.
    ManualNoLabel,
    /// Acionada pelo rótulo S (entrada) ou pelo clique.
    Label,
    /// Inteiro `pos` (1 a n).
    Position,
}

/// Chave de várias posições e polos: cada caminho (a, b, máscara) conduz nas
/// posições com o bit (posição − 1) ligado.
pub struct PositionSwitch {
    pub ports: &'static [&'static str],
    pub paths: &'static [(usize, usize, u8)],
    pub params: &'static [(&'static str, f64)],
    pub selector: Selector,
    pub outputs: &'static [&'static str],
}

const P_POS: usize = 0;

impl PositionSwitch {
    fn position(&self, p: &impl Fn(usize) -> f64, signal: bool) -> f64 {
        match self.selector {
            Selector::Position => find(self.params, "pos").map_or(1.0, p).round().max(1.0),
            _ => {
                let clicked = find(self.params, "actuated").is_some_and(|k| p(k) != 0.0);
                if clicked || signal { 2.0 } else { 1.0 }
            }
        }
    }
}

impl Model for PositionSwitch {
    fn spec(&self) -> Spec {
        let mut s = Spec::new();
        for n in self.ports {
            s = s.port(*n, Domain::Electric);
        }
        s = match self.selector {
            Selector::Manual => s.signal_out("S", 1),
            Selector::Label => s.signal_in("S"),
            _ => s,
        };
        for (n, d) in self.params {
            s = s.param(*n, *d);
        }
        s = s.mode("pos").mode("actuated").phase(Phase::Electrical);
        for o in self.outputs {
            s = s.output(*o);
        }
        s
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let bit = 1u8 << ((e.mode(P_POS).max(1.0) as u32 - 1).min(7));
        let mut flows = vec![S::cst(0.0); self.ports.len()];
        for &(a, b, mask) in self.paths {
            path(&mut flows, e, a, b, switch_g(mask & bit != 0));
        }
        set_flows(e, &flows);
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        let pos = self.position(&|k| c.param(k), false);
        c.set_mode(P_POS, pos);
        c.set_mode(1, flag(pos > 1.0));
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let signal = self.selector == Selector::Label && c.signal(0) != 0.0;
        let pos = self.position(&|k| c.param(k), signal);
        if pos != c.mode(P_POS) {
            c.set_mode(P_POS, pos);
            c.set_mode(1, flag(pos > 1.0));
            c.state_changed();
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out.fill(flag(v.mode(P_POS) > 1.0));
    }
}

// ---------------------------------------------------------------------------
// Disjuntores e relé de proteção do motor

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum BreakerKind {
    /// Disjuntor de linha (característica B ou C, ponto de disparo do usuário).
    Line,
    /// Disjuntor de motor: térmico a partir de 1,2·I_N, 1,5·I_N em 120 s, magnético com 7,2·I_N.
    Motor,
    /// Relé de proteção do motor: térmico como o de motor; os polos sempre
    /// conduzem e o disparo vai ao rótulo S.
    ProtectionRelay,
}

/// Disjuntor (16.5): modelo térmico por polo
/// `τ·dθ/dt = θ_N·(i/I_N)² − θ`, dispara com θ ≥ θ_disparo = T_disparo −
/// T_amb; magnético com |i| ≥ k·I_N. Sobrecarga num polo abre todos. Fecha
/// sozinho ao iniciar; o clique (`lever`, pulsante) abre o fechado e fecha
/// o aberto (de novo dispara se a causa continua).
pub struct Breaker {
    pub kind: BreakerKind,
    pub poles: usize,
    pub params: &'static [(&'static str, f64)],
    pub ambient: f64,
    /// Saída S (contatos auxiliares por rótulo).
    pub label: bool,
}

pub const BREAKER: &[(&str, f64)] =
    &[("tripping_Charachteristic", 0.0), ("ratedCurrent", 4.0), ("I1_Factor", 2.0), ("t1", 30.0), ("T_trip", 353.15), ("lever", 0.0)];
pub const BREAKER3: &[(&str, f64)] =
    &[("tripping_Charachteristic", 0.0), ("ratedCurrent", 10.0), ("I1_Factor", 2.0), ("t1", 30.0), ("T_trip", 353.15), ("lever", 0.0)];
pub const MOTOR_BREAKER: &[(&str, f64)] = &[("ratedCurrent", 0.5), ("T_trip", 353.15), ("lever", 0.0)];
pub const PROTECTION_RELAY: &[(&str, f64)] = &[("actuated", 0.0), ("ratedCurrent", 1.0), ("T_trip", 353.15)];

// Modos.
const K_CLOSED: usize = 0;
const K_TRIPPED: usize = 1;
const K_LEVER: usize = 2;

/// Disjuntor de linha: não dispara abaixo de 1,13·I_N; de motor, de 1,2·I_N.
const K_LINE: f64 = 1.13;
const K_MOTOR: f64 = 1.2;
/// Ponto de disparo do térmico de motor (Modelo proposto): 1,5·I_N em 120 s.
const MOTOR_K1: f64 = 1.5;
const MOTOR_T1: f64 = 120.0;
const MOTOR_MAGNETIC: f64 = 7.2;

impl Breaker {
    fn get(&self, name: &str, p: &impl Fn(usize) -> f64) -> f64 {
        find(self.params, name).map_or(0.0, p)
    }

    /// (I_N, θ_N, τ, θ_disparo, k magnético).
    pub fn thermal(&self, p: &impl Fn(usize) -> f64) -> (f64, f64, f64, f64, f64) {
        let i_n = self.get("ratedCurrent", p).max(1e-6);
        let theta_trip = (self.get("T_trip", p) - self.ambient).max(1.0);
        let (k_min, k1, t1, magnetic) = match self.kind {
            BreakerKind::Line => {
                let mag = if self.get("tripping_Charachteristic", p) >= 1.0 { 5.0 } else { 3.0 };
                (K_LINE, self.get("I1_Factor", p).max(K_LINE * 1.001), self.get("t1", p).max(1e-3), mag)
            }
            BreakerKind::Motor => (K_MOTOR, MOTOR_K1, MOTOR_T1, MOTOR_MAGNETIC),
            BreakerKind::ProtectionRelay => (K_MOTOR, MOTOR_K1, MOTOR_T1, f64::INFINITY),
        };
        let theta_n = theta_trip / (k_min * k_min);
        let tau = -t1 / (1.0 - theta_trip / (theta_n * k1 * k1)).ln();
        (i_n, theta_n, tau, theta_trip, magnetic)
    }

    fn closed(&self, mode: f64) -> bool {
        self.kind == BreakerKind::ProtectionRelay || mode != 0.0
    }

    /// Corrente do polo k (de 2k para 2k + 1).
    fn current(&self, port: impl Fn(usize) -> f64, closed: bool, k: usize) -> f64 {
        (port(2 * k) - port(2 * k + 1)) * switch_g(closed)
    }

    fn lever_param(&self) -> &'static str {
        if self.kind == BreakerKind::ProtectionRelay { "actuated" } else { "lever" }
    }
}

impl Model for Breaker {
    fn spec(&self) -> Spec {
        let mut s = Spec::new();
        for k in 1..=2 * self.poles {
            s = s.port(format!("C{k}"), Domain::Electric);
        }
        if self.label {
            let source = if self.kind == BreakerKind::ProtectionRelay { K_TRIPPED } else { K_CLOSED };
            s = s.signal_out("S", source);
        }
        for (n, d) in self.params {
            s = s.param(*n, *d);
        }
        for k in 0..self.poles {
            s = s.state(format!("theta{}", k + 1), VarKind::Generic);
        }
        s = s.mode("closed").mode("tripped").mode("lever").roots(2 * self.poles).phase(Phase::Electrical);
        s = s.output(if self.kind == BreakerKind::ProtectionRelay { "mode" } else { "switchOperatingMode" });
        if self.poles == 1 {
            s.output("circuitBreakerSimpleBase.T")
        } else {
            (1..=self.poles).fold(s, |s, k| s.output(format!("circuitBreakerPhase{k}.T")))
        }
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (i_n, theta_n, tau, _, _) = self.thermal(&|k| e.param(k));
        let g = switch_g(self.closed(e.mode(K_CLOSED)));
        for k in 0..self.poles {
            let i = (e.port(2 * k) - e.port(2 * k + 1)) * g;
            e.set_flow(2 * k, i);
            e.set_flow(2 * k + 1, -i);
            let x = i / i_n;
            e.set_res(k, e.var_dot(k) * tau - (x * x * theta_n - e.var(k)));
        }
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_mode(K_CLOSED, 1.0);
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        let (i_n, _, _, theta_trip, magnetic) = self.thermal(&|k| v.param(k));
        let closed = self.closed(v.mode(K_CLOSED));
        for k in 0..self.poles {
            g[2 * k] = v.var(k) - theta_trip;
            let i = self.current(|j| v.port(j), closed, k);
            g[2 * k + 1] = if magnetic.is_finite() { i.abs() - magnetic * i_n } else { -1.0 };
        }
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let (i_n, _, _, theta_trip, magnetic) = self.thermal(&|k| c.param(k));
        let closed = self.closed(c.mode(K_CLOSED));
        let hot = (0..self.poles).any(|k| c.var(k) >= theta_trip * (1.0 - 1e-9));
        let overcurrent = (0..self.poles).any(|k| self.current(|j| c.port(j), closed, k).abs() >= magnetic * i_n * (1.0 - 1e-6));
        let lever = c.param(find(self.params, self.lever_param()).unwrap_or(0)) != 0.0;
        let pressed = lever && c.mode(K_LEVER) == 0.0;
        c.set_mode(K_LEVER, flag(lever));
        let (mut is_closed, mut tripped) = (c.mode(K_CLOSED) != 0.0, c.mode(K_TRIPPED) != 0.0);
        if self.kind == BreakerKind::ProtectionRelay {
            if hot && !tripped {
                tripped = true;
            } else if pressed && !hot {
                tripped = false;
            }
        } else if is_closed && (hot || overcurrent) {
            is_closed = false;
            tripped = true;
        } else if pressed {
            if is_closed {
                is_closed = false;
            } else if !hot {
                is_closed = true;
            }
            tripped = false;
        }
        if is_closed != (c.mode(K_CLOSED) != 0.0) || tripped != (c.mode(K_TRIPPED) != 0.0) {
            c.set_mode(K_CLOSED, flag(is_closed));
            c.set_mode(K_TRIPPED, flag(tripped));
            c.state_changed();
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = if self.kind == BreakerKind::ProtectionRelay {
            v.mode(K_TRIPPED)
        } else if v.mode(K_CLOSED) != 0.0 {
            1.0
        } else if v.mode(K_TRIPPED) != 0.0 {
            2.0
        } else {
            0.0
        };
        for k in 0..self.poles {
            out[1 + k] = self.ambient + v.var(k);
        }
    }
}

// ---------------------------------------------------------------------------
// Dispositivo diferencial residual

/// Dispositivo diferencial residual (16.5): dispara quando o valor eficaz da
/// soma das correntes dos polos (dois filtros de meio período sobre i²)
/// passa de I_Δn. Polos A1–A2, (B1–B2, C1–C2,) D1–D2. Falhas: 1 não
/// dispara, 2 sempre dispara. Religa pelo clique (`lever`), como o disjuntor.
pub struct Rcd {
    pub poles: usize,
}

// Estados: ms1, ms2.
const R_CLOSED_MODE: usize = 0;
const R_TRIPPED: usize = 1;
const R_LEVER: usize = 2;

impl Rcd {
    fn names(&self) -> &'static [&'static str] {
        if self.poles == 2 { &["A1", "A2", "D1", "D2"] } else { &["A1", "A2", "B1", "B2", "C1", "C2", "D1", "D2"] }
    }

    fn filter(p: &impl Fn(usize) -> f64) -> f64 {
        T_MEAN_SQUARE * 50.0 / p(2).max(1.0)
    }
}

impl Model for Rcd {
    fn spec(&self) -> Spec {
        let mut s = Spec::new();
        for n in self.names() {
            s = s.port(*n, Domain::Electric);
        }
        s.param("switchType", 1.0)
            .param("I_Dn", 0.03)
            .param("f", 50.0)
            .param(ERROR_MODE, 0.0)
            .param("lever", 0.0)
            .state("ms1", VarKind::Generic)
            .state("ms2", VarKind::Generic)
            .mode("closed")
            .mode("tripped")
            .mode("lever")
            .roots(1)
            .phase(Phase::Electrical)
            .output("switchOperatingMode")
            .output("iR")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let g = switch_g(e.mode(R_CLOSED_MODE) != 0.0);
        let mut sum = S::cst(0.0);
        for k in 0..self.poles {
            let i = (e.port(2 * k) - e.port(2 * k + 1)) * g;
            e.set_flow(2 * k, i);
            e.set_flow(2 * k + 1, -i);
            sum += i;
        }
        let tf = Self::filter(&|k| e.param(k));
        e.set_res(0, e.var_dot(0) * tf - (sum * sum - e.var(0)));
        e.set_res(1, e.var_dot(1) * tf - (e.var(0) - e.var(1)));
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        let always = fault::case(c.param(3)) == 2;
        c.set_mode(R_CLOSED_MODE, flag(!always));
        c.set_mode(R_TRIPPED, flag(always));
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        g[0] = v.var(1).max(0.0).sqrt() - v.param(1);
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let case = fault::case(c.param(3));
        let leaking = case != 1 && (case == 2 || c.var(1).max(0.0).sqrt() >= c.param(1) * (1.0 - 1e-9));
        let lever = c.param(4) != 0.0;
        let pressed = lever && c.mode(R_LEVER) == 0.0;
        c.set_mode(R_LEVER, flag(lever));
        let (mut closed, mut tripped) = (c.mode(R_CLOSED_MODE) != 0.0, c.mode(R_TRIPPED) != 0.0);
        if closed && leaking {
            closed = false;
            tripped = true;
        } else if pressed {
            closed = !closed && case != 2;
            tripped = case == 2;
        }
        if closed != (c.mode(R_CLOSED_MODE) != 0.0) || tripped != (c.mode(R_TRIPPED) != 0.0) {
            c.set_mode(R_CLOSED_MODE, flag(closed));
            c.set_mode(R_TRIPPED, flag(tripped));
            c.state_changed();
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = if v.mode(R_CLOSED_MODE) != 0.0 {
            1.0
        } else if v.mode(R_TRIPPED) != 0.0 {
            2.0
        } else {
            0.0
        };
        out[1] = v.var(1).max(0.0).sqrt();
    }
}

// ---------------------------------------------------------------------------
// Termostatos

/// Termostato (16.5): liga com T_env ≥ T_0 e desliga com T_env ≤ T_0 − hyst
/// (a histerese é uma diferença: o padrão do Anexo A, 273,15 K, é 0 °C).
/// Fechador, abridor ou dois estágios (C1–C2 no primeiro, C1–C3 no segundo,
/// fechadores). Escala de −40 °C a 140 °C.
pub struct Thermostat {
    pub stages: usize,
    pub make: bool,
}

const SCALE_MIN: f64 = 233.15;
const SCALE_MAX: f64 = 413.15;
const KELVIN: f64 = 273.15;

impl Thermostat {
    /// (limiar, histerese) do estágio k.
    fn stage(p: &impl Fn(usize) -> f64, k: usize) -> (f64, f64) {
        (p(1 + 2 * k), (p(2 + 2 * k) - KELVIN).max(0.0))
    }

    fn scale(t: f64) -> f64 {
        ((t - SCALE_MIN) / (SCALE_MAX - SCALE_MIN)).clamp(0.0, 1.0)
    }
}

impl Model for Thermostat {
    fn spec(&self) -> Spec {
        let mut s = if self.stages == 1 {
            Spec::new().port("A", Domain::Electric).port("B", Domain::Electric).param("T_env", 295.15).param("T_0", 313.15).param("hyst", KELVIN)
        } else {
            Spec::new()
                .port("C1", Domain::Electric)
                .port("C2", Domain::Electric)
                .port("C3", Domain::Electric)
                .param("T_env", 295.15)
                .param("T_01", 333.15)
                .param("hyst1", KELVIN)
                .param("T_02", 373.15)
                .param("hyst2", KELVIN)
        };
        s = s.mode("on1").mode("on2").phase(Phase::Electrical);
        if self.stages == 1 {
            s.output("mode").output("showScale").output("PIC_x_a").output("PIC_x_th")
        } else {
            s.output("mode1").output("mode2").output("showScale").output("PIC_x_a").output("PIC_x_th1").output("PIC_x_th2")
        }
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let on1 = e.mode(0) != 0.0;
        let mut flows = vec![S::cst(0.0); self.stages + 1];
        if self.stages == 1 {
            path(&mut flows, e, 0, 1, switch_g(on1 == self.make));
        } else {
            path(&mut flows, e, 0, 1, switch_g(on1));
            path(&mut flows, e, 0, 2, switch_g(e.mode(1) != 0.0));
        }
        set_flows(e, &flows);
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let t_env = c.param(0);
        for k in 0..self.stages {
            let (t0, hyst) = Self::stage(&|j| c.param(j), k);
            let was = c.mode(k) != 0.0;
            let on = if was { t_env > t0 - hyst } else { t_env >= t0 };
            if on != was {
                c.set_mode(k, flag(on));
                c.state_changed();
            }
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let p = |k| v.param(k);
        let n = self.stages;
        for k in 0..n {
            out[k] = v.mode(k);
        }
        out[n] = 1.0;
        out[n + 1] = Self::scale(p(0));
        for k in 0..n {
            out[n + 2 + k] = Self::scale(Self::stage(&p, k).0);
        }
    }
}

// ---------------------------------------------------------------------------
// Plugue e soquete

/// Plugue e soquete: A–B fechado com o plugue (`pluggedIn`, clique com
/// trava). Falhas: 1 corrente interrompida, 2 resistência `R_err` em série,
/// 3 curto de A para a terra.
pub struct PlugAndSocket;

impl Model for PlugAndSocket {
    fn spec(&self) -> Spec {
        Spec::new().port("A", Domain::Electric).port("B", Domain::Electric).param("pluggedIn", 1.0).param(ERROR_MODE, 0.0).param("R_err", 100.0)
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let plugged = e.param(0) != 0.0;
        let case = fault::case(e.param(1));
        let g = match case {
            1 => switch_g(false),
            2 if plugged => 1.0 / e.param(2).max(1e-6),
            _ => switch_g(plugged),
        };
        let i = (e.port(0) - e.port(1)) * g;
        let to_earth = if case == 3 { e.port(0) / R_CLOSED } else { S::cst(0.0) };
        e.set_flow(0, i + to_earth);
        e.set_flow(1, -i);
    }
}

// ---------------------------------------------------------------------------
// Relé de segurança

/// Relé de segurança de dois canais (Modelo proposto): alimentação A1–A2
/// (1 kΩ, ligada com |u| ≥ vMin); S11 e S21 saem do positivo por 100 Ω;
/// S12, S22 e S34 são entradas (10 kΩ para A2) ativas com metade de vMin.
/// Com os dois canais fechados, K1 e K2 atracam: na hora (modo 0, partida
/// automática) ou na borda de subida de S34 (modo 1, partida manual). K1/K2
/// fecham C1–C2, C3–C4, C5–C6, abrem C7–C8 e ligam Y32 ao positivo por 10 Ω.
pub struct SafetyRelay;

// Conectores.
const SR_A1: usize = 0;
const SR_A2: usize = 1;
const SR_S11: usize = 2;
const SR_S12: usize = 3;
const SR_S21: usize = 4;
const SR_S22: usize = 5;
const SR_S34: usize = 10;
const SR_Y32: usize = 15;
/// (a, b, fechador) dos contatos.
const SR_CONTACTS: [(usize, usize, bool); 4] = [(6, 11, true), (7, 12, true), (8, 13, true), (9, 14, false)];
// Modos.
const SR_K: usize = 0;
const SR_START: usize = 1;

const SR_R_SUPPLY: f64 = 1000.0;
const SR_R_OUT: f64 = 100.0;
const SR_R_IN: f64 = 10_000.0;
const SR_R_Y: f64 = 10.0;

impl SafetyRelay {
    /// (alimentado, canal 1, canal 2, partida).
    fn inputs(port: impl Fn(usize) -> f64, v_min: f64) -> (bool, bool, bool, bool) {
        let a2 = port(SR_A2);
        let level = 0.5 * v_min;
        ((port(SR_A1) - a2).abs() >= v_min, port(SR_S12) - a2 >= level, port(SR_S22) - a2 >= level, port(SR_S34) - a2 >= level)
    }
}

impl Model for SafetyRelay {
    fn spec(&self) -> Spec {
        let mut s = Spec::new();
        for n in ["A1", "A2", "S11", "S12", "S21", "S22", "C1", "C3", "C5", "C7", "S34", "C2", "C4", "C6", "C8", "Y32"] {
            s = s.port(n, Domain::Electric);
        }
        s.param("vMin", 21.6)
            .param("operatingMode", 0.0)
            .mode("k")
            .mode("start")
            .roots(4)
            .phase(Phase::Electrical)
            .output("modeK1")
            .output("modeK2")
            .output("mode")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let k = e.mode(SR_K) != 0.0;
        let mut flows = vec![S::cst(0.0); 16];
        path(&mut flows, e, SR_A1, SR_A2, 1.0 / SR_R_SUPPLY);
        path(&mut flows, e, SR_A1, SR_S11, 1.0 / SR_R_OUT);
        path(&mut flows, e, SR_A1, SR_S21, 1.0 / SR_R_OUT);
        for input in [SR_S12, SR_S22, SR_S34] {
            path(&mut flows, e, input, SR_A2, 1.0 / SR_R_IN);
        }
        for (a, b, make) in SR_CONTACTS {
            path(&mut flows, e, a, b, switch_g(k == make));
        }
        path(&mut flows, e, SR_A1, SR_Y32, if k { 1.0 / SR_R_Y } else { switch_g(false) });
        set_flows(e, &flows);
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        let v_min = v.param(0);
        let a2 = v.port(SR_A2);
        g[0] = (v.port(SR_A1) - a2).abs() - v_min;
        g[1] = v.port(SR_S12) - a2 - 0.5 * v_min;
        g[2] = v.port(SR_S22) - a2 - 0.5 * v_min;
        g[3] = v.port(SR_S34) - a2 - 0.5 * v_min;
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let (supplied, ch1, ch2, start) = Self::inputs(|k| c.port(k), c.param(0));
        let ready = supplied && ch1 && ch2;
        let was = c.mode(SR_K) != 0.0;
        let manual = c.param(1).round() == 1.0;
        let rising = start && c.mode(SR_START) == 0.0;
        c.set_mode(SR_START, flag(start));
        let k = ready && (was || !manual || rising);
        if k != was {
            c.set_mode(SR_K, flag(k));
            c.state_changed();
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out.fill(v.mode(SR_K));
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// 21.10: B 4 A a 20 °C: θ_N = 46,99 K, τ = 78,0 s; motor 0,5 A: τ = 117,5 s.
    #[test]
    fn constantes_termicas_dos_disjuntores() {
        let line = Breaker { kind: BreakerKind::Line, poles: 1, params: BREAKER, ambient: 293.15, label: false };
        let d: Vec<f64> = BREAKER.iter().map(|x| x.1).collect();
        let (_, theta_n, tau, theta_trip, mag) = line.thermal(&|k| d[k]);
        assert!((theta_n - 46.99).abs() < 0.01 && (tau - 78.0).abs() < 0.05 && theta_trip == 60.0 && mag == 3.0);
        let motor = Breaker { kind: BreakerKind::Motor, poles: 3, params: MOTOR_BREAKER, ambient: 293.15, label: true };
        let d: Vec<f64> = MOTOR_BREAKER.iter().map(|x| x.1).collect();
        let (_, _, tau, _, mag) = motor.thermal(&|k| d[k]);
        assert!((tau - 117.5).abs() < 0.05 && mag == 7.2);
    }
}
