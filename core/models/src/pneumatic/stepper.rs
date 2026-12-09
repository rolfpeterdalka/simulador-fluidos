//! Módulos passo a passo e sequenciador compacto (14.14, D128, Modelo
//! proposto): cadeia de memórias (válvula de impulso) com porta E na saída
//! para o passo seguinte e porta OU na reposição.
//!
//! Conectores do módulo: C1 Yn (liberação do passo anterior), C2 Zn
//! (reposição do anterior, ligado à saída A), C3 P e C4 L (alimentação e
//! linha de partida, que passam para C7 e C8 do lado do passo seguinte), C5
//! Yn+1 (liberação do seguinte: memória E condição), C6 Zn+1 (reposição
//! vinda do seguinte), C9 A (saída do passo) e C10 X (condição do passo).
//! Tipo A: repõe com Zn+1 ou L (L manda). Tipo B (primeiro passo): liga com
//! Yn ou L (L manda) e repõe com Zn+1.

use super::iso6358::c_si_nominal;
use super::{flow, hysteresis};
use sf_system::{Domain, Eval, EventCtx, InitCtx, Model, Phase, Scalar, Spec, View};

/// Pilotagem: liga com 0,1 MPa relativa, desliga abaixo de 0,05 MPa.
const ON: f64 = 1e5;
const OFF: f64 = 5e4;

fn port_pin(i: usize) -> usize {
    i - 1
}

/// Saídas de animação do catálogo por variante.
const A_OUTPUTS: &[&str] = &[
    "PIC_DV1_x",
    "PIC_DV2_x",
    "PIC_SV_x",
    "indMode",
    "L1_p",
    "L2_p",
    "L3_p",
    "L4_p",
    "L5_p",
    "L6_p",
    "L7_p",
    "L8_p",
    "L9_p",
    "L10_p",
    "La_p",
    "Lb_p",
    "Lc_p",
    "Ld_p",
    "Le_p",
    "Lf_p",
    "Lg_p",
    "L1_q",
    "L3_q",
    "L4_q",
    "L5_q",
    "L6_q",
    "L8_q",
    "L9_q",
    "La_q",
    "Lb_q",
    "Ld_q",
    "Lf_q",
];
const B_OUTPUTS: &[&str] = &[
    "PIC_DV1_x",
    "PIC_DV2_x",
    "PIC_SV_x",
    "indMode",
    "L1_p",
    "L2_p",
    "L3_p",
    "L4_p",
    "L5_p",
    "L6_p",
    "L7_p",
    "L8_p",
    "L9_p",
    "L10_p",
    "La_p",
    "Lb_p",
    "Lc_p",
    "Ld_p",
    "Le_p",
    "Lf_p",
    "Lg_p",
    "Lh_p",
    "L1_q",
    "L3_q",
    "L4_q",
    "L5_q",
    "L6_q",
    "L8_q",
    "L9_q",
    "La_q",
    "Lb_q",
    "Lc_q",
    "Le_q",
    "Lg_q",
];
const A_FS4_OUTPUTS: &[&str] = &["PIC_DV1_x", "PIC_DV2_x", "PIC_SV_x", "indMode", "Le_p", "posNo1", "posNo2", "posNo3"];
const B_FS4_OUTPUTS: &[&str] = &["PIC_DV1_x", "PIC_DV2_x", "PIC_SV_x", "indMode", "Lf_p", "posNo1", "posNo2", "posNo3"];

/// Módulo passo a passo tipo A ou B.
pub struct StepModule {
    pub p_atm: f64,
    pub first: bool,
    pub fs4: bool,
}

mod md {
    pub const MEMORY: usize = 0;
    pub const AND: usize = 1;
    pub const YN: usize = 2;
    pub const ZN1: usize = 3;
    pub const L: usize = 4;
    pub const X: usize = 5;
}

/// Conectores (índice 0) dos pilotos lidos: Yn, Zn+1, L, X.
const PILOTS: [usize; 4] = [0, 5, 3, 9];
const P: usize = 2;
const YN1: usize = 4;
const A: usize = 8;

impl StepModule {
    fn outputs_list(&self) -> &'static [&'static str] {
        match (self.first, self.fs4) {
            (false, false) => A_OUTPUTS,
            (true, false) => B_OUTPUTS,
            (false, true) => A_FS4_OUTPUTS,
            (true, true) => B_FS4_OUTPUTS,
        }
    }

    /// Porta OU da variante: reposição (A) ou ligação (B) com a linha L.
    fn or_gate(&self, c: &impl Fn(usize) -> f64) -> bool {
        if self.first { c(md::YN) != 0.0 || c(md::L) != 0.0 } else { c(md::ZN1) != 0.0 || c(md::L) != 0.0 }
    }

    /// Vazões (para dentro) em P, A e Yn+1 com a memória e a porta E.
    fn flows<S: Scalar>(&self, c_si: f64, port: impl Fn(usize) -> S, memory: bool, and: bool) -> (S, S, S) {
        let atm = S::cst(self.p_atm);
        let (pa, py) = (port(A), port(YN1));
        let ma = if memory { flow(c_si, port(P), pa) } else { -flow(c_si, pa, atm) };
        let my = if and { flow(c_si, port(P), py) } else { -flow(c_si, py, atm) };
        let supply = if memory { ma } else { S::cst(0.0) } + if and { my } else { S::cst(0.0) };
        (supply, -ma, -my)
    }
}

impl Model for StepModule {
    fn spec(&self) -> Spec {
        let mut s = Spec::new();
        for k in 1..=10 {
            s = s.port(format!("C{k}"), Domain::Pneumatic);
        }
        s = s
            .param("posNoWanted", 0.0)
            .param("initialPosNo", if self.first && !self.fs4 { 1.0 } else { 2.0 })
            .param("qNN", 60.0 / 46405.0)
            .param("sig_color", 65535.0);
        for m in ["memory", "and", "yn", "zn1", "l", "x"] {
            s = s.mode(m);
        }
        s = s.roots(8).phase(Phase::Mechanical);
        for o in self.outputs_list() {
            s = s.output(*o);
        }
        s
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let c_si = c_si_nominal(e.param(self.q_index()));
        let memory = e.mode(md::MEMORY) != 0.0;
        let and = e.mode(md::AND) != 0.0;
        let (supply, a_in, y_in) = self.flows(c_si, |i| e.port(i), memory, and);
        for i in 0..10 {
            e.set_flow(i, S::cst(0.0));
        }
        e.set_flow(P, supply);
        e.set_flow(A, a_in);
        e.set_flow(YN1, y_in);
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        let set = c.param(self.q_index() - 1).round() == 1.0;
        c.set_mode(md::MEMORY, if set { 1.0 } else { 0.0 });
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        for (k, &i) in PILOTS.iter().enumerate() {
            let p = v.port(i) - self.p_atm;
            g[2 * k] = p - ON;
            g[2 * k + 1] = p - OFF;
        }
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let mut changed = false;
        for (k, &i) in PILOTS.iter().enumerate() {
            let p = c.port(i) - self.p_atm;
            let on = hysteresis(c.mode(md::YN + k) != 0.0, p, ON, OFF);
            let m = if on { 1.0 } else { 0.0 };
            if m != c.mode(md::YN + k) {
                c.set_mode(md::YN + k, m);
                changed = true;
            }
        }
        let wanted = c.param(self.q_index() - 2).round();
        let modes = |i| c.mode(i);
        let or = self.or_gate(&modes);
        let (set, reset) = if self.first {
            (or || wanted == 1.0, c.mode(md::ZN1) != 0.0 || wanted == 2.0)
        } else {
            (c.mode(md::YN) != 0.0 || wanted == 1.0, or || wanted == 2.0)
        };
        let l = c.mode(md::L) != 0.0;
        let old = c.mode(md::MEMORY) != 0.0;
        // L manda; com as duas pilotagens sem L, a memória fica.
        let memory = if l {
            self.first
        } else if set && !reset {
            true
        } else if reset && !set {
            false
        } else {
            old
        };
        let and = memory && c.mode(md::X) != 0.0;
        for (i, on) in [(md::MEMORY, memory), (md::AND, and)] {
            let m = if on { 1.0 } else { 0.0 };
            if m != c.mode(i) {
                c.set_mode(i, m);
                changed = true;
            }
        }
        if changed {
            c.state_changed();
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let c_si = c_si_nominal(v.param(self.q_index()));
        let memory = v.mode(md::MEMORY) != 0.0;
        let and = v.mode(md::AND) != 0.0;
        let (supply, a_in, y_in) = self.flows(c_si, |i| v.port(i), memory, and);
        let modes = |i| v.mode(i);
        let or = self.or_gate(&modes);
        let rel = |i: usize| v.port(i) - self.p_atm;
        // Linhas internas: a pilotagem de ligar, de repor, saída da memória,
        // saída E, alimentação, L, condição X e Zn.
        let internal_p = [
            if self.first { rel(3).max(rel(0)) } else { rel(0) },
            if self.first { rel(5) } else { rel(5).max(rel(3)) },
            rel(A),
            rel(YN1),
            rel(P),
            rel(3),
            rel(9),
            rel(1),
        ];
        let internal_q = [0.0, 0.0, -a_in, -y_in, supply, 0.0, 0.0, 0.0];
        let port_q = |k: usize| match port_pin(k) {
            P => supply,
            A => a_in,
            YN1 => y_in,
            _ => 0.0,
        };
        for (o, name) in out.iter_mut().zip(self.outputs_list()) {
            *o = match *name {
                "PIC_DV1_x" | "indMode" => v.mode(md::MEMORY),
                "PIC_DV2_x" => v.mode(md::AND),
                "PIC_SV_x" => {
                    if or {
                        1.0
                    } else {
                        0.0
                    }
                }
                "posNo1" => 1.0 + v.mode(md::MEMORY),
                "posNo2" => 1.0 + v.mode(md::AND),
                "posNo3" => 1.0 + if or { 1.0 } else { 0.0 },
                n => {
                    let (line, kind) = n[1..].split_once('_').unwrap_or(("", ""));
                    match (line.parse::<usize>(), kind) {
                        (Ok(k), "p") => rel(port_pin(k)),
                        (Ok(k), _) => port_q(k),
                        (Err(_), _) => {
                            let i = (line.as_bytes().first().copied().unwrap_or(b'a') - b'a') as usize;
                            if kind == "p" { internal_p.get(i).copied().unwrap_or(0.0) } else { internal_q.get(i).copied().unwrap_or(0.0) }
                        }
                    }
                }
            };
        }
    }
}

impl StepModule {
    /// Índice de qNN (posNoWanted e initialPosNo vêm antes).
    fn q_index(&self) -> usize {
        2
    }
}

/// Sequenciador compacto de 12 passos (D128): A1..A12 saídas, X1..X12
/// condições, P alimentação, L partida (liga o passo 1 e repõe os outros),
/// AUTO (com pressão, o último passo volta ao primeiro) e MAN (com pressão,
/// segura a cadeia: não avança). O passo k + 1 liga quando o passo k está
/// ativo há pelo menos 5 ms (tempo de comutação) e X_k tem pressão. Passos
/// não usados se pulam ligando A_k a X_k.
pub struct Sequencer {
    pub p_atm: f64,
}

const STEPS: usize = 12;
const T_SWITCH: f64 = 5e-3;

impl Sequencer {
    const P: usize = 2 * STEPS;
    const MAN: usize = 2 * STEPS + 1;
    const AUTO: usize = 2 * STEPS + 2;
    const L: usize = 2 * STEPS + 3;
    // Modos: memória dos passos, instante de ligação, pilotagens X, MAN, AUTO, L.
    const AT: usize = STEPS;
    const XS: usize = 2 * STEPS;
    const PILOTS: usize = 3 * STEPS;
    const C_SI: f64 = 60.0 / 46405.0;

    fn pilot_port(k: usize) -> usize {
        if k < STEPS { STEPS + k } else { Self::MAN + (k - STEPS) }
    }
}

impl Model for Sequencer {
    fn spec(&self) -> Spec {
        let mut s = Spec::new();
        for k in 1..=STEPS {
            s = s.port(format!("A{k}"), Domain::Pneumatic);
        }
        for k in 1..=STEPS {
            s = s.port(format!("X{k}"), Domain::Pneumatic);
        }
        s = s.port("P", Domain::Pneumatic).port("MAN", Domain::Pneumatic).port("AUTO", Domain::Pneumatic).port("L", Domain::Pneumatic);
        for k in 1..=STEPS {
            s = s.mode(format!("step{k}"));
        }
        for k in 1..=STEPS {
            s = s.mode(format!("at{k}"));
        }
        for k in 1..=STEPS {
            s = s.mode(format!("x{k}"));
        }
        s.mode("man").mode("auto").mode("l").roots(2 * (STEPS + 3)).phase(Phase::Mechanical).time_events()
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let c_si = c_si_nominal(Self::C_SI);
        let atm = S::cst(self.p_atm);
        let mut supply = S::cst(0.0);
        for k in 0..STEPS {
            let pa = e.port(k);
            let m = if e.mode(k) != 0.0 {
                let m = flow(c_si, e.port(Self::P), pa);
                supply += m;
                -m
            } else {
                flow(c_si, pa, atm)
            };
            e.set_flow(k, m);
            e.set_flow(STEPS + k, S::cst(0.0));
        }
        e.set_flow(Self::P, supply);
        for i in [Self::MAN, Self::AUTO, Self::L] {
            e.set_flow(i, S::cst(0.0));
        }
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_mode(0, 1.0);
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        for k in 0..STEPS + 3 {
            let p = v.port(Self::pilot_port(k)) - self.p_atm;
            g[2 * k] = p - ON;
            g[2 * k + 1] = p - OFF;
        }
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let mut changed = false;
        for k in 0..STEPS + 3 {
            let slot = if k < STEPS { Self::XS + k } else { Self::PILOTS + (k - STEPS) };
            let p = c.port(Self::pilot_port(k)) - self.p_atm;
            let m = if hysteresis(c.mode(slot) != 0.0, p, ON, OFF) { 1.0 } else { 0.0 };
            if m != c.mode(slot) {
                c.set_mode(slot, m);
                changed = true;
            }
        }
        let (man, auto, l) = (c.mode(Self::PILOTS) != 0.0, c.mode(Self::PILOTS + 1) != 0.0, c.mode(Self::PILOTS + 2) != 0.0);
        let t = c.t();
        let old: Vec<bool> = (0..STEPS).map(|k| c.mode(k) != 0.0).collect();
        let mut new = old.clone();
        if l {
            for (k, s) in new.iter_mut().enumerate() {
                *s = k == 0;
            }
        } else if !man {
            for k in 0..STEPS {
                let ready = old[k] && c.mode(Self::XS + k) != 0.0 && t >= c.mode(Self::AT + k) + T_SWITCH - 1e-12;
                let next = (k + 1) % STEPS;
                if ready && (next != 0 || auto) {
                    new[k] = false;
                    new[next] = true;
                }
            }
        }
        for k in 0..STEPS {
            if new[k] != old[k] {
                c.set_mode(k, if new[k] { 1.0 } else { 0.0 });
                if new[k] {
                    c.set_mode(Self::AT + k, t);
                }
                changed = true;
            }
        }
        if changed {
            c.state_changed();
        }
    }

    fn next_time_event(&self, v: &View<'_>) -> Option<f64> {
        (0..STEPS)
            .filter(|&k| v.mode(k) != 0.0 && v.mode(Self::XS + k) != 0.0)
            .map(|k| v.mode(Self::AT + k) + T_SWITCH)
            .filter(|&t| t > v.t())
            .reduce(f64::min)
    }
}
