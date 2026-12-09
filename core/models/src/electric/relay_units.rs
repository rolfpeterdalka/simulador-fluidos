//! Relés fora do núcleo mínimo (16.4, Modelo proposto): bobinas AC pelo
//! valor eficaz, relé de impulso AC, relés com contato próprio e bobina
//! indutiva (automotivos e injetor), temporizadores de três pinos, relé de
//! duas bobinas, relé de pisca alerta, relé de intervalo do limpador e
//! limitador de corrente de partida.

use super::generators::T_MEAN_SQUARE;
use super::relay::{OFF, ON, Timing, WAIT_OFF, remaining, step_state, waiting};
use super::{G_OPEN, R_CLOSED, due, flag, hysteresis, switch_g};
use crate::fault::{self, ERROR_MODE};
use crate::timing::{NO_TIME, pending};
use sf_system::{Domain, Eval, EventCtx, InitCtx, Model, Phase, Scalar, Spec, VarKind, View};

/// Atrasos mecânicos dos relés sem retardo ajustável (16.4).
const T_PICK_UP: f64 = 0.01;
const T_DROP_OUT: f64 = 0.008;
/// Limiares de atracação e de soltura em fração de U_N (16.4).
const PICK_UP: f64 = 0.7;
const DROP_OUT: f64 = 0.3;

fn by_name(params: &[(&str, f64)], name: &str, p: &impl Fn(usize) -> f64) -> Option<f64> {
    params.iter().position(|(n, _)| *n == name).map(p)
}

fn add_params(mut s: Spec, params: &[(&'static str, f64)]) -> Spec {
    for (n, d) in params {
        s = s.param(*n, *d);
    }
    s
}

/// Contato entre dois conectores.
fn contact<S: Scalar>(e: &mut Eval<'_, S>, a: usize, b: usize, closed: bool) {
    let i = (e.port(a) - e.port(b)) * switch_g(closed);
    e.set_flow(a, i);
    e.set_flow(b, -i);
}

/// Resistor entre dois conectores.
fn resistor<S: Scalar>(e: &mut Eval<'_, S>, a: usize, b: usize, r: f64) {
    let i = (e.port(a) - e.port(b)) / r.max(1e-9);
    e.set_flow(a, i);
    e.set_flow(b, -i);
}

// ---------------------------------------------------------------------------
// Bobinas AC

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum AcKind {
    /// Bobina com saída S para os contatos por rótulo.
    Coil,
    /// Relé de impulso: cada energização alterna o estado.
    Pulse,
    /// Relé com retardo no desligamento e contato fechador próprio C3–C4.
    DelayOffContact,
}

/// Bobina AC (16.4): R–L em série com `Z = U_N²/S_N`, `R = Z·cos φ_N`,
/// `L = Z·sen φ_N/(2π·f_N)`; energizada pelo valor eficaz da tensão (dois
/// filtros de 10 ms sobre u², como a fonte AC/DC) com 70 % e 30 % de U_N.
pub struct AcRelay {
    pub kind: AcKind,
    pub ports: &'static [&'static str],
    pub params: &'static [(&'static str, f64)],
    pub timing: Timing,
}

pub const AC_COIL: &[(&str, f64)] = &[("U_N", 230.0), ("S_N", 15.0), ("cos_phi_N", 0.35), ("f_N", 50.0), ("actuated", 0.0)];
pub const AC_COIL_OFF: &[(&str, f64)] =
    &[("offDelayTime", 5.0), ("U_N", 230.0), ("S_N", 15.0), ("cos_phi_N", 0.35), ("f_N", 50.0), ("actuated", 0.0)];
pub const AC_COIL_ON: &[(&str, f64)] = &[("onDelayTime", 5.0), ("U_N", 230.0), ("S_N", 15.0), ("cos_phi_N", 0.35), ("f_N", 50.0), ("actuated", 0.0)];
pub const AC_PULSE: &[(&str, f64)] = &[("U_N", 230.0), ("S_N", 15.0), ("cos_phi_N", 0.35), ("f_N", 50.0)];
pub const AC_DELAY_OFF: &[(&str, f64)] = &[("U_N", 230.0), ("S_N", 15.0), ("cos_phi_N", 0.35), ("f_N", 50.0), ("offDelayTime", 5.0)];

// Modos das bobinas AC.
const STATE: usize = 0;
const ACT: usize = 1;
const DUE: usize = 2;
const ENERGIZED: usize = 3;

impl AcRelay {
    fn get(&self, name: &str, p: &impl Fn(usize) -> f64) -> f64 {
        by_name(self.params, name, p).unwrap_or(0.0)
    }

    /// (R, L) da bobina.
    fn impedance(&self, p: &impl Fn(usize) -> f64) -> (f64, f64) {
        let un = self.get("U_N", p);
        let z = un * un / self.get("S_N", p).max(1e-9);
        let cos = self.get("cos_phi_N", p).clamp(0.0, 1.0);
        let l = z * (1.0 - cos * cos).sqrt() / (std::f64::consts::TAU * self.get("f_N", p).max(1e-3));
        ((z * cos).max(1e-3), l.max(1e-9))
    }

    /// Índices da bobina: (lado positivo, lado negativo).
    fn coil(&self) -> (usize, usize) {
        if self.kind == AcKind::DelayOffContact { (1, 0) } else { (0, 1) }
    }

    fn delays(&self, p: &impl Fn(usize) -> f64) -> (f64, f64) {
        match self.timing {
            Timing::Plain => (T_PICK_UP, T_DROP_OUT),
            Timing::DelayOn => (self.get("onDelayTime", p).max(0.0), 0.0),
            Timing::DelayOff => (0.0, self.get("offDelayTime", p).max(0.0)),
        }
    }

    fn rms(v: &impl Fn(usize) -> f64) -> f64 {
        v(2).max(0.0).sqrt()
    }
}

impl Model for AcRelay {
    fn spec(&self) -> Spec {
        let mut s = Spec::new();
        for n in self.ports {
            s = s.port(*n, Domain::Electric);
        }
        if self.kind == AcKind::Coil {
            s = s.signal_out("S", ACT);
        }
        s = add_params(s, self.params)
            .state("i", VarKind::Current)
            .state("ms1", VarKind::Generic)
            .state("ms2", VarKind::Generic)
            .mode("state")
            .mode("actuated")
            .mode("due")
            .mode("energized")
            .roots(2)
            .phase(Phase::Electrical)
            .time_events()
            .output("mode");
        if self.kind != AcKind::DelayOffContact {
            s = s.output("R").output("L");
        }
        if self.timing != Timing::Plain { s.output("switchingTimeRel") } else { s }
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (r, l) = self.impedance(&|k| e.param(k));
        let (a, b) = self.coil();
        let u = e.port(a) - e.port(b);
        let i = e.var(0);
        e.set_res(0, e.var_dot(0) * l + i * r - u);
        e.set_res(1, e.var_dot(1) * T_MEAN_SQUARE - (u * u - e.var(1)));
        e.set_res(2, e.var_dot(2) * T_MEAN_SQUARE - (e.var(1) - e.var(2)));
        e.set_flow(a, i);
        e.set_flow(b, -i);
        if self.ports.len() == 4 {
            let closed = e.mode(ACT) != 0.0;
            contact(e, 2, 3, closed);
        }
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        let clicked = by_name(self.params, "actuated", &|k| c.param(k)).is_some_and(|x| x != 0.0);
        c.set_mode(ACT, flag(clicked));
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        let un = self.get("U_N", &|k| v.param(k));
        let rms = Self::rms(&|k| v.var(k));
        g[0] = rms - PICK_UP * un;
        g[1] = rms - DROP_OUT * un;
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let p = |k| c.param(k);
        let un = self.get("U_N", &p);
        let (t_on, t_off) = self.delays(&p);
        let clicked = by_name(self.params, "actuated", &p).is_some_and(|x| x != 0.0);
        let was = c.mode(ENERGIZED) != 0.0;
        let energized = hysteresis(was, Self::rms(&|k| c.var(k)), PICK_UP * un, DROP_OUT * un);
        c.set_mode(ENERGIZED, flag(energized));
        let act = if self.kind == AcKind::Pulse {
            let mut act = c.mode(ACT) != 0.0;
            if energized && !was {
                act = !act;
            }
            c.set_mode(STATE, if act { ON } else { OFF });
            act
        } else {
            let state = step_state(c, STATE, DUE, energized, t_on, t_off);
            clicked || state == ON || state == WAIT_OFF
        };
        if act != (c.mode(ACT) != 0.0) {
            c.set_mode(ACT, flag(act));
            c.state_changed();
        }
    }

    fn next_time_event(&self, v: &View<'_>) -> Option<f64> {
        waiting(v.mode(STATE), v.mode(DUE))
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let p = |k| v.param(k);
        out[0] = v.mode(STATE);
        let mut k = 1;
        if self.kind != AcKind::DelayOffContact {
            let (r, l) = self.impedance(&p);
            out[1] = r;
            out[2] = l;
            k = 3;
        }
        if self.timing != Timing::Plain {
            let (t_on, t_off) = self.delays(&p);
            out[k] = remaining(self.timing, v.mode(STATE), v.mode(DUE), v.t(), t_on, t_off);
        }
    }
}

// ---------------------------------------------------------------------------
// Bobina indutiva com dados nominais e contato próprio (automotivos, injetor)

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum OwnContact {
    /// Injetor: só a bobina.
    None,
    /// C3–C4 fecha acionado.
    Make,
    /// C3–C4 abre acionado.
    Break,
    /// C3 comum: C3–C4 acionado, C3–C5 em repouso.
    Changeover,
}

/// Bobina R–L (`L = τ·R`) com R = U_N²/P_N (relés) ou U_N/I_N (injetor);
/// atraca com 70 % e solta com 30 % da corrente nominal, de modo que o atraso
/// vem da constante de tempo. Falhas dos relés como em `Relay` (1 bobina
/// aberta, 2 acionado sempre, 3 não comuta, 4 não desaciona, 5 curto na
/// bobina com `R_err`, não atraca).
pub struct CoilRelay {
    pub contact: OwnContact,
}

// Modos da bobina indutiva.
const C_STATE: usize = 0;
const C_ACT: usize = 1;
const C_DUE: usize = 2;
const C_ENERGIZED: usize = 3;

impl CoilRelay {
    fn injector(&self) -> bool {
        self.contact == OwnContact::None
    }

    /// (R, L, I_N, falha).
    fn coil(&self, p: &impl Fn(usize) -> f64) -> (f64, f64, f64, u32) {
        let un = p(0);
        let r = if self.injector() { un / p(1).max(1e-9) } else { un * un / p(1).max(1e-9) }.max(1e-6);
        let case = if self.injector() { 0 } else { fault::case(p(3)) };
        let r_eff = match case {
            1 => 1.0 / G_OPEN,
            5 => p(4).max(1e-6),
            _ => r,
        };
        (r_eff, (p(2) * r).max(1e-9), un / r, case)
    }
}

impl Model for CoilRelay {
    fn spec(&self) -> Spec {
        let mut s = if self.injector() {
            Spec::new().port("p", Domain::Electric).port("n", Domain::Electric).param("U_N", 12.0).param("I_N", 0.125)
        } else {
            let mut s = Spec::new();
            let n = if self.contact == OwnContact::Changeover { 5 } else { 4 };
            for name in ["C1", "C2", "C3", "C4", "C5"].into_iter().take(n) {
                s = s.port(name, Domain::Electric);
            }
            s.param("U_N", 12.0).param("P_N", 1.5)
        };
        s = s.param("tau", 0.0025);
        if !self.injector() {
            s = s.param(ERROR_MODE, 0.0).param("R_err", 1.0);
        }
        s.state("i", VarKind::Current)
            .mode("state")
            .mode("actuated")
            .mode("due")
            .mode("energized")
            .roots(2)
            .phase(Phase::Electrical)
            .output("mode")
            .output("i")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (r, l, _, _) = self.coil(&|k| e.param(k));
        let i = e.var(0);
        e.set_res(0, e.var_dot(0) * l + i * r - (e.port(0) - e.port(1)));
        e.set_flow(0, i);
        e.set_flow(1, -i);
        let act = e.mode(C_ACT) != 0.0;
        match self.contact {
            OwnContact::None => {}
            OwnContact::Make => contact(e, 2, 3, act),
            OwnContact::Break => contact(e, 2, 3, !act),
            OwnContact::Changeover => {
                let (i4, i5) = ((e.port(2) - e.port(3)) * switch_g(act), (e.port(2) - e.port(4)) * switch_g(!act));
                e.set_flow(2, i4 + i5);
                e.set_flow(3, -i4);
                e.set_flow(4, -i5);
            }
        }
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        let (_, _, i_n, _) = self.coil(&|k| v.param(k));
        g[0] = v.var(0).abs() - PICK_UP * i_n;
        g[1] = v.var(0).abs() - DROP_OUT * i_n;
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let (_, _, i_n, case) = self.coil(&|k| c.param(k));
        let energized = case != 5 && hysteresis(c.mode(C_ENERGIZED) != 0.0, c.var(0), PICK_UP * i_n, DROP_OUT * i_n);
        c.set_mode(C_ENERGIZED, flag(energized));
        let state = step_state(c, C_STATE, C_DUE, energized, 0.0, 0.0);
        let normal = state == ON;
        let act = match case {
            2 => true,
            3 => false,
            4 => normal || c.mode(C_ACT) != 0.0,
            _ => normal,
        };
        if act != (c.mode(C_ACT) != 0.0) {
            c.set_mode(C_ACT, flag(act));
            c.state_changed();
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = v.mode(C_STATE);
        out[1] = v.var(0);
    }
}

// ---------------------------------------------------------------------------
// Temporizador de três pinos

/// Relé temporizado de três pinos (Modelo proposto): alimentação A1–A2
/// (R = U_N²/P_N, ligada com 70 % e desligada com 30 % de U_N) e entrada de
/// comando B1–A2 (10·R, mesmos limiares). Retardo na ativação: atraca depois
/// do tempo com alimentação e comando; retardo na desativação: atraca com o
/// comando e solta depois do tempo sem ele. Sem alimentação solta na hora.
pub struct Timer3 {
    pub timing: Timing,
    pub params: &'static [(&'static str, f64)],
}

pub const TIMER3_OFF: &[(&str, f64)] = &[("U_N", 24.0), ("offDelayTime", 5.0), ("P_N", 1.5), ("actuated", 0.0)];
pub const TIMER3_ON: &[(&str, f64)] = &[("U_N", 24.0), ("onDelayTime", 5.0), ("P_N", 1.5), ("actuated", 0.0)];

// Modos do temporizador.
const T_STATE: usize = 0;
const T_ACT: usize = 1;
const T_DUE: usize = 2;
const T_SUPPLIED: usize = 3;
const T_COMMAND: usize = 4;

impl Timer3 {
    fn get(&self, name: &str, p: &impl Fn(usize) -> f64) -> f64 {
        by_name(self.params, name, p).unwrap_or(0.0)
    }

    fn resistance(&self, p: &impl Fn(usize) -> f64) -> f64 {
        let un = self.get("U_N", p);
        (un * un / self.get("P_N", p).max(1e-9)).max(1e-3)
    }

    fn delays(&self, p: &impl Fn(usize) -> f64) -> (f64, f64) {
        match self.timing {
            Timing::DelayOn => (self.get("onDelayTime", p).max(0.0), 0.0),
            _ => (0.0, self.get("offDelayTime", p).max(0.0)),
        }
    }
}

impl Model for Timer3 {
    fn spec(&self) -> Spec {
        let s = Spec::new().port("A1", Domain::Electric).port("A2", Domain::Electric).port("B1", Domain::Electric).signal_out("S", T_ACT);
        add_params(s, self.params)
            .mode("state")
            .mode("actuated")
            .mode("due")
            .mode("supplied")
            .mode("command")
            .roots(4)
            .phase(Phase::Electrical)
            .time_events()
            .output("mode")
            .output("switchingTimeRel")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let r = self.resistance(&|k| e.param(k));
        let i_a = (e.port(0) - e.port(1)) / r;
        let i_b = (e.port(2) - e.port(1)) / (10.0 * r);
        e.set_flow(0, i_a);
        e.set_flow(2, i_b);
        e.set_flow(1, -i_a - i_b);
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        let clicked = self.get("actuated", &|k| c.param(k)) != 0.0;
        c.set_mode(T_ACT, flag(clicked));
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        let un = self.get("U_N", &|k| v.param(k));
        let (ua, ub) = ((v.port(0) - v.port(1)).abs(), (v.port(2) - v.port(1)).abs());
        g.copy_from_slice(&[ua - PICK_UP * un, ua - DROP_OUT * un, ub - PICK_UP * un, ub - DROP_OUT * un]);
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let p = |k| c.param(k);
        let un = self.get("U_N", &p);
        let (t_on, t_off) = self.delays(&p);
        let clicked = self.get("actuated", &p) != 0.0;
        let supplied = hysteresis(c.mode(T_SUPPLIED) != 0.0, c.port(0) - c.port(1), PICK_UP * un, DROP_OUT * un);
        let command = hysteresis(c.mode(T_COMMAND) != 0.0, c.port(2) - c.port(1), PICK_UP * un, DROP_OUT * un);
        c.set_mode(T_SUPPLIED, flag(supplied));
        c.set_mode(T_COMMAND, flag(command));
        let mut state = step_state(c, T_STATE, T_DUE, supplied && command, t_on, t_off);
        if !supplied && state != OFF {
            state = OFF;
            c.set_mode(T_STATE, OFF);
        }
        let act = clicked || state == ON || state == WAIT_OFF;
        if act != (c.mode(T_ACT) != 0.0) {
            c.set_mode(T_ACT, flag(act));
            c.state_changed();
        }
    }

    fn next_time_event(&self, v: &View<'_>) -> Option<f64> {
        waiting(v.mode(T_STATE), v.mode(T_DUE))
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let (t_on, t_off) = self.delays(&|k| v.param(k));
        out[0] = v.mode(T_STATE);
        out[1] = remaining(self.timing, v.mode(T_STATE), v.mode(T_DUE), v.t(), t_on, t_off);
    }
}

// ---------------------------------------------------------------------------
// Relé de duas bobinas

/// Relé biestável de duas bobinas (Modelo proposto): A1–A2 liga e B1–B2
/// desliga, cada bobina de 550 Ω energizada com 20 V (as do relé da
/// biblioteca geral); com as duas energizadas mantém o estado.
pub struct Relay2Coils;

const R2_R: f64 = 550.0;
const R2_V_MIN: f64 = 20.0;
const R2_ACT: usize = 0;

impl Model for Relay2Coils {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("A1", Domain::Electric)
            .port("A2", Domain::Electric)
            .port("B1", Domain::Electric)
            .port("B2", Domain::Electric)
            .signal_out("S", R2_ACT)
            .param("actuated", 0.0)
            .mode("actuated")
            .roots(2)
            .phase(Phase::Electrical)
            .output("mode")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        resistor(e, 0, 1, R2_R);
        resistor(e, 2, 3, R2_R);
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        let clicked = c.param(0) != 0.0;
        c.set_mode(R2_ACT, flag(clicked));
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        g[0] = (v.port(0) - v.port(1)).abs() - R2_V_MIN;
        g[1] = (v.port(2) - v.port(3)).abs() - R2_V_MIN;
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let set = (c.port(0) - c.port(1)).abs() >= R2_V_MIN;
        let reset = (c.port(2) - c.port(3)).abs() >= R2_V_MIN;
        let act = c.mode(R2_ACT) != 0.0;
        let new = if set && !reset {
            true
        } else if reset && !set {
            false
        } else {
            act
        };
        if new != act {
            c.set_mode(R2_ACT, flag(new));
            c.state_changed();
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = if v.mode(R2_ACT) != 0.0 { ON } else { OFF };
    }
}

// ---------------------------------------------------------------------------
// Relé de pisca alerta

/// Relé de pisca alerta (16.4): eletrônica de R = U_N²/P_N entre 49 e 31;
/// alimentado (|u| ≥ 50 % de U_N, solta abaixo de 40 %) liga 49–49a e
/// alterna com a frequência f, tempo ligado igual ao desligado. Falhas: 1
/// sem função (49a fica desligado), 2 frequência errada (`f_err`). A
/// eletrônica segura a alimentação por `T_HOLD` depois de uma queda (Modelo
/// proposto): com 49a em curto o pisca oscila em vez de travar a iteração.
pub struct FlasherUnit;

// Modos do pisca.
const F_SUPPLIED: usize = 0;
const F_CLOSED: usize = 1;
const F_DUE: usize = 2;
const F_LOST: usize = 3;

/// Retenção da eletrônica do pisca depois de uma queda da alimentação (s).
const T_HOLD: f64 = 0.02;

const SUPPLY_ON: f64 = 0.5;
const SUPPLY_OFF: f64 = 0.4;

impl FlasherUnit {
    fn half_period(p: &impl Fn(usize) -> f64) -> f64 {
        let f = if fault::case(p(3)) == 2 { p(4) } else { p(0) };
        0.5 / f.max(1e-3)
    }
}

impl Model for FlasherUnit {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("P49", Domain::Electric)
            .port("P49a", Domain::Electric)
            .port("P31", Domain::Electric)
            .param("f", 1.5)
            .param("U_N", 12.0)
            .param("P_N", 1.0)
            .param(ERROR_MODE, 0.0)
            .param("f_err", 3.0)
            .mode("supplied")
            .mode("closed")
            .mode("due")
            .mode("lost")
            .roots(2)
            .phase(Phase::Electrical)
            .time_events()
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let un = e.param(1);
        let closed = e.mode(F_CLOSED) != 0.0;
        // 49 recebe as duas correntes: soma das contribuições.
        let i_el = (e.port(0) - e.port(2)) / (un * un / e.param(2).max(1e-9)).max(1e-9);
        let i_sw = (e.port(0) - e.port(1)) * switch_g(closed);
        e.set_flow(0, i_el + i_sw);
        e.set_flow(1, -i_sw);
        e.set_flow(2, -i_el);
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        let (u, un) = ((v.port(0) - v.port(2)).abs(), v.param(1));
        g[0] = u - SUPPLY_ON * un;
        g[1] = u - SUPPLY_OFF * un;
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let t = c.t();
        let un = c.param(1);
        let was = c.mode(F_SUPPLIED) != 0.0;
        let mut supplied = hysteresis(was, c.port(0) - c.port(2), SUPPLY_ON * un, SUPPLY_OFF * un);
        if supplied {
            c.set_mode(F_LOST, NO_TIME);
        } else if was {
            let lost = c.mode(F_LOST);
            if lost == NO_TIME {
                c.set_mode(F_LOST, t + T_HOLD);
                supplied = true;
            } else if due(t, lost) {
                c.set_mode(F_LOST, NO_TIME);
            } else {
                supplied = true;
            }
        }
        c.set_mode(F_SUPPLIED, flag(supplied));
        let half = Self::half_period(&|k| c.param(k));
        let mut closed = c.mode(F_CLOSED) != 0.0;
        if !supplied {
            closed = false;
            c.set_mode(F_DUE, NO_TIME);
        } else if !was {
            closed = true;
            c.set_mode(F_DUE, t + half);
        } else if due(t, c.mode(F_DUE)) {
            closed = !closed;
            c.set_mode(F_DUE, t + half);
        }
        if fault::case(c.param(3)) == 1 {
            closed = false;
        }
        if closed != (c.mode(F_CLOSED) != 0.0) {
            c.set_mode(F_CLOSED, flag(closed));
            c.state_changed();
        }
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_mode(F_LOST, NO_TIME);
    }

    fn next_time_event(&self, v: &View<'_>) -> Option<f64> {
        [pending(v.mode(F_DUE)), pending(v.mode(F_LOST))].into_iter().flatten().reduce(f64::min)
    }
}

// ---------------------------------------------------------------------------
// Relé de intervalo do limpador

/// Relé de intervalo do limpador (Modelo proposto): eletrônica de
/// R = U_N²/P_N entre 15 e 31; entradas I (intervalo) e T (toque) ativas com
/// 50 % de U_N (10 kΩ para 31). Contato comutador: acionado liga 53M a 15;
/// em repouso liga 53M a 53S (o motor completa o ciclo pelo contato de
/// estacionamento). Com I: aciona por 0,5 s a cada período 1/f, a partir da
/// ativação; com T: acionado enquanto ativa. Falhas: 1 não comuta, 2 acionado
/// sempre, 3 frequência errada (`f_err`).
pub struct WiperRelay;

// Conectores.
const W_I: usize = 0;
const W_T: usize = 1;
const W_15: usize = 2;
const W_31: usize = 3;
const W_53M: usize = 4;
const W_53S: usize = 5;
// Modos.
const W_ACT: usize = 0;
const W_INTERVAL: usize = 1;
const W_PULSE: usize = 2;
const W_DUE: usize = 3;

pub const T_WIPE: f64 = 0.5;
const R_INPUT: f64 = 10_000.0;

impl Model for WiperRelay {
    fn spec(&self) -> Spec {
        let mut s = Spec::new();
        for n in ["PI", "PT", "P15", "P31", "P53M", "P53S"] {
            s = s.port(n, Domain::Electric);
        }
        s.param("U_N", 12.0)
            .param("P_N", 1.0)
            .param("f", 0.2)
            .param(ERROR_MODE, 0.0)
            .param("f_err", 1.0)
            .mode("actuated")
            .mode("interval")
            .mode("pulse")
            .mode("due")
            .roots(3)
            .phase(Phase::Electrical)
            .time_events()
            .output("mode")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let un = e.param(0);
        let r_el = (un * un / e.param(1).max(1e-9)).max(1e-3);
        let act = e.mode(W_ACT) != 0.0;
        let i_el = (e.port(W_15) - e.port(W_31)) / r_el;
        let i_i = (e.port(W_I) - e.port(W_31)) / R_INPUT;
        let i_t = (e.port(W_T) - e.port(W_31)) / R_INPUT;
        let i_run = (e.port(W_15) - e.port(W_53M)) * switch_g(act);
        let i_park = (e.port(W_53S) - e.port(W_53M)) * switch_g(!act);
        e.set_flow(W_I, i_i);
        e.set_flow(W_T, i_t);
        e.set_flow(W_15, i_el + i_run);
        e.set_flow(W_31, -i_el - i_i - i_t);
        e.set_flow(W_53M, -i_run - i_park);
        e.set_flow(W_53S, i_park);
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        let level = SUPPLY_ON * v.param(0);
        let g31 = v.port(W_31);
        g[0] = (v.port(W_15) - g31).abs() - level;
        g[1] = (v.port(W_I) - g31).abs() - level;
        g[2] = (v.port(W_T) - g31).abs() - level;
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let t = c.t();
        let level = SUPPLY_ON * c.param(0);
        let g31 = c.port(W_31);
        let supplied = (c.port(W_15) - g31).abs() >= level;
        let interval = supplied && (c.port(W_I) - g31).abs() >= level;
        let touch = supplied && (c.port(W_T) - g31).abs() >= level;
        let case = fault::case(c.param(3));
        let f = if case == 3 { c.param(4) } else { c.param(2) };
        let period = 1.0 / f.max(1e-3);
        let wipe = T_WIPE.min(0.5 * period);
        let mut pulse = c.mode(W_PULSE) != 0.0;
        if !interval {
            pulse = false;
            c.set_mode(W_DUE, NO_TIME);
        } else if c.mode(W_INTERVAL) == 0.0 {
            pulse = true;
            c.set_mode(W_DUE, t + wipe);
        } else if due(t, c.mode(W_DUE)) {
            pulse = !pulse;
            c.set_mode(W_DUE, t + if pulse { wipe } else { period - wipe });
        }
        c.set_mode(W_INTERVAL, flag(interval));
        c.set_mode(W_PULSE, flag(pulse));
        let act = match case {
            1 => false,
            2 => true,
            _ => touch || pulse,
        };
        if act != (c.mode(W_ACT) != 0.0) {
            c.set_mode(W_ACT, flag(act));
            c.state_changed();
        }
    }

    fn next_time_event(&self, v: &View<'_>) -> Option<f64> {
        pending(v.mode(W_DUE))
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = v.mode(W_ACT);
    }
}

// ---------------------------------------------------------------------------
// Limitador de corrente de partida

/// Limitador de corrente de partida (16.4, Modelo proposto): o caminho pL–nL
/// conduz como contato fechado até a corrente `iLimit`
/// (`i = I_lim·tanh(u/(I_lim·R_fechado))`). Quando a corrente passa de 1 %
/// de `iLimit` (o circuito foi ligado), limita durante `maxLimitingTime` e
/// depois se desvia (contato fechado); com a corrente abaixo de 1 % volta a
/// esperar. O contato pC–nC fecha enquanto limita (saída `active`).
pub struct StartingCurrentLimiter;

// Estados.
const L_IDLE: f64 = 0.0;
const L_ACTIVE: f64 = 1.0;
const L_BYPASS: f64 = 2.0;
// Modos.
const L_STATE: usize = 0;
const L_DUE: usize = 1;

impl StartingCurrentLimiter {
    fn current<S: Scalar>(u: S, bypass: bool, i_lim: f64) -> S {
        if bypass { u / R_CLOSED } else { (u / (i_lim * R_CLOSED)).tanh() * i_lim }
    }
}

impl Model for StartingCurrentLimiter {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("pL", Domain::Electric)
            .port("nL", Domain::Electric)
            .port("pC", Domain::Electric)
            .port("nC", Domain::Electric)
            .param("maxLimitingTime", 0.00005)
            .param("iLimit", 2.0)
            .mode("state")
            .mode("due")
            .roots(1)
            .phase(Phase::Electrical)
            .time_events()
            .output("active")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let state = e.mode(L_STATE);
        let i = Self::current(e.port(0) - e.port(1), state == L_BYPASS, e.param(1).max(1e-6));
        e.set_flow(0, i);
        e.set_flow(1, -i);
        contact(e, 2, 3, state == L_ACTIVE);
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        let i_lim = v.param(1).max(1e-6);
        let i = Self::current(v.port(0) - v.port(1), v.mode(L_STATE) == L_BYPASS, i_lim);
        g[0] = i.abs() - 0.01 * i_lim;
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let t = c.t();
        let i_lim = c.param(1).max(1e-6);
        let state = c.mode(L_STATE);
        let flowing = Self::current(c.port(0) - c.port(1), state == L_BYPASS, i_lim).abs() >= 0.01 * i_lim;
        let new = if !flowing {
            L_IDLE
        } else if state == L_IDLE {
            c.set_mode(L_DUE, t + c.param(0).max(0.0));
            L_ACTIVE
        } else if state == L_ACTIVE && due(t, c.mode(L_DUE)) {
            L_BYPASS
        } else {
            state
        };
        if new != state {
            c.set_mode(L_STATE, new);
            c.state_changed();
        }
    }

    fn next_time_event(&self, v: &View<'_>) -> Option<f64> {
        (v.mode(L_STATE) == L_ACTIVE).then(|| v.mode(L_DUE))
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = flag(v.mode(L_STATE) == L_ACTIVE);
    }
}
