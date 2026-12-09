//! Módulos de esteira (17.3 Animações, D136, Modelo proposto).
//!
//! A esteira anda com a rotação do motor: `v = ω/(2π)/r·dpr` (relação de
//! transmissão `r`, distância por volta `dpr`). O clique (`mouseDown`) põe
//! uma peça no começo da esteira, ou tira a peça parada no fim ou na calha.
//! Os sensores são saídas de 24 V por 100 Ω enquanto a peça está na faixa
//! deles; desligados, ficam abertos.
//!
//! - Módulo com separador (ConveyorModule): o motor é o eixo MRI; BG1 no
//!   começo, BG2 no fim da esteira, BG3 na calha. A bobina MB (48 Ω para a
//!   massa, liga com 12 V e solta com 6 V) gira o separador, que desvia
//!   para a calha a peça que chega a ele.
//! - Módulos simples (ConveyorModule2 e 3, iguais no modelo): o motor é
//!   interno, alimentado por QAI (48 Ω, 3000 1/min com 24 V); BG1 no
//!   começo e BG2 no fim.

use crate::electric::{G_OPEN, flag};
use sf_system::{Domain, Eval, EventCtx, InitCtx, Model, Phase, Scalar, Spec, VarKind, View};
use std::f64::consts::{PI, TAU};

/// Posições ao longo da esteira (m): peça nova, faixa de BG1, separador,
/// começo da faixa de BG2 e fim.
const X_PLACE: f64 = 0.02;
const BG1: (f64, f64) = (0.01, 0.04);
const X_FLAP: f64 = 0.15;
const BG2_FROM: f64 = 0.27;
const X_END: f64 = 0.30;
/// Calha do separador: fim e começo da faixa de BG3 (m).
const Y_END: f64 = 0.06;
const BG3_FROM: f64 = 0.05;
/// Passo das marcas da correia no símbolo (m).
const PITCH: f64 = 0.02;
const U_SENSOR: f64 = 24.0;
const R_SENSOR: f64 = 100.0;
const R_COIL: f64 = 48.0;
const W_MOTOR: f64 = 3000.0 * PI / 30.0;
const J_BELT: f64 = 1e-4;
const B_BELT: f64 = 1e-4;
const EPS: f64 = 1e-6;
/// Avanço da posição usado para decidir os sensores nas bordas das faixas.
const PROBE: f64 = 1e-7;

pub struct Conveyor {
    /// Com separador e motor externo (MRI); sem, motor interno por QAI.
    pub separator: bool,
}

// Estados.
const X: usize = 0;
const Y: usize = 1;
const SB: usize = 2;
// Parâmetros.
const P_MOUSE: usize = 0;
const P_RATIO: usize = 1;
const P_DPR: usize = 2;
// Modos.
const PRESENT: usize = 0;
const LANE: usize = 1;
const END: usize = 2;
const START: usize = 3;
const FLAP: usize = 4;
const MOUSE: usize = 5;
const FWD: usize = 6;
const SENSORS: usize = 7;

impl Conveyor {
    fn sensors(&self) -> usize {
        if self.separator { 3 } else { 2 }
    }

    /// Porta do motor: MRI (eixo) ou QAI (tensão).
    fn motor(&self) -> usize {
        if self.separator { 4 } else { 2 }
    }

    /// Velocidade da correia a partir do valor do conector do motor.
    fn belt(&self, motor: f64, p: impl Fn(usize) -> f64) -> f64 {
        let w = if self.separator { motor } else { motor / U_SENSOR * W_MOTOR };
        w / TAU / p(P_RATIO).max(1e-6) * p(P_DPR)
    }

    fn moving_x(m: &impl Fn(usize) -> f64) -> bool {
        let fwd = m(FWD) != 0.0;
        m(PRESENT) != 0.0 && m(LANE) == 0.0 && !(m(END) != 0.0 && fwd) && !(m(START) != 0.0 && !fwd)
    }

    /// Estado dos sensores para a posição da peça, olhada um pouco à frente
    /// no sentido do movimento (o evento cai exatamente na borda da faixa).
    fn sensor_states(m: impl Fn(usize) -> f64, x: f64, y: f64) -> [bool; 3] {
        let on_belt = m(PRESENT) != 0.0 && m(LANE) == 0.0;
        let dx = if Self::moving_x(&m) { if m(FWD) != 0.0 { PROBE } else { -PROBE } } else { 0.0 };
        let dy = if m(PRESENT) != 0.0 && m(LANE) == 1.0 { PROBE } else { 0.0 };
        let (x, y) = (x + dx, y + dy);
        [on_belt && x > BG1.0 && x < BG1.1, on_belt && x > BG2_FROM, m(PRESENT) != 0.0 && m(LANE) != 0.0 && y > BG3_FROM]
    }
}

impl Model for Conveyor {
    fn spec(&self) -> Spec {
        let mut s = Spec::new().port("BG1", Domain::Electric).port("BG2", Domain::Electric);
        s = if self.separator {
            s.port("BG3", Domain::Electric).port("MB", Domain::Electric).port("MRI", Domain::Rotational)
        } else {
            s.port("QAI", Domain::Electric)
        };
        s = s
            .state("x", VarKind::Position)
            .state("y", VarKind::Position)
            .state("belt", VarKind::Position)
            .param("mouseDown", 0.0)
            .param("motor_transition_ratio", 100.0)
            .param("belt_dist_per_rev", 0.05)
            .mode("present")
            .mode("lane")
            .mode("end")
            .mode("start")
            .mode("flap")
            .mode("mouse")
            .mode("fwd");
        for k in 1..=3 {
            s = s.mode(format!("bg{k}"));
        }
        s = s.roots(10).phase(Phase::Mechanical).output("BG1_on").output("BG2_on");
        if self.separator {
            s.output("BG3_on").output("PIC_X_WP").output("PIC_Y_WP").output("PIC_PHI_SEP").output("PIC_X_B")
        } else {
            s.output("PIC_X_WP").output("PIC_Y_WP").output("PIC_X_B").output("x_wp")
        }
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let motor = self.motor();
        let vb = if self.separator {
            e.port(motor) / TAU / e.param(P_RATIO).max(1e-6) * e.param(P_DPR)
        } else {
            e.port(motor) * (W_MOTOR / U_SENSOR / TAU / e.param(P_RATIO).max(1e-6) * e.param(P_DPR))
        };
        let mx = Self::moving_x(&|i| e.mode(i));
        let sideways = e.mode(PRESENT) != 0.0 && e.mode(LANE) == 1.0;
        let dir = if e.mode(FWD) != 0.0 { 1.0 } else { -1.0 };
        e.set_res(X, e.var_dot(X) - if mx { vb } else { S::cst(0.0) });
        e.set_res(Y, e.var_dot(Y) - if sideways { vb * dir } else { S::cst(0.0) });
        e.set_res(SB, e.var_dot(SB) - vb);
        for k in 0..self.sensors() {
            let i = if e.mode(SENSORS + k) != 0.0 { (e.port(k) - e.source(U_SENSOR)) / R_SENSOR } else { e.port(k) * G_OPEN };
            e.set_flow(k, i);
        }
        if self.separator {
            e.set_flow(3, e.port(3) / R_COIL);
            e.set_flow(motor, e.port_dot(motor) * J_BELT + e.port(motor) * B_BELT);
        } else {
            e.set_flow(motor, e.port(motor) / R_COIL);
        }
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_var(X, X_PLACE);
        c.set_mode(FWD, 1.0);
        c.set_mode(MOUSE, c.param(P_MOUSE));
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        let (x, y) = (v.var(X), v.var(Y));
        g[0] = x - BG1.0;
        g[1] = x - BG1.1;
        // Raízes desligadas (1) nos modos em que a peça está parada na marca.
        let lane = v.mode(LANE);
        g[2] = if self.separator && lane == 0.0 { x - X_FLAP } else { 1.0 };
        g[3] = if v.mode(END) == 0.0 { x - X_END } else { 1.0 };
        g[4] = if v.mode(START) == 0.0 { x } else { 1.0 };
        g[5] = if self.separator && lane == 1.0 { y - Y_END } else { 1.0 };
        g[6] = if self.separator { y - BG3_FROM } else { 1.0 };
        g[7] = self.belt(v.port(self.motor()), |i| v.param(i));
        g[8] = if self.separator { v.port(3) - if v.mode(FLAP) != 0.0 { 6.0 } else { 12.0 } } else { 1.0 };
        g[9] = x - BG2_FROM;
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let mut changed = false;
        let mut set = |c: &mut EventCtx<'_>, m: usize, v: f64| {
            if c.mode(m) != v {
                c.set_mode(m, v);
                changed = true;
            }
        };
        let (mut xn, mut yn) = (c.var(X), c.var(Y));
        // Clique: põe uma peça ou tira a peça parada.
        let mouse = c.param(P_MOUSE);
        if mouse != 0.0 && c.mode(MOUSE) == 0.0 {
            if c.mode(PRESENT) == 0.0 {
                set(c, PRESENT, 1.0);
                set(c, LANE, 0.0);
                set(c, END, 0.0);
                set(c, START, 0.0);
                c.reset_var(X, X_PLACE);
                xn = X_PLACE;
                c.state_changed();
                c.reset_var(Y, 0.0);
                yn = 0.0;
                c.state_changed();
            } else if c.mode(END) != 0.0 || c.mode(LANE) == 2.0 {
                set(c, PRESENT, 0.0);
                set(c, LANE, 0.0);
                set(c, END, 0.0);
                c.reset_var(X, X_PLACE);
                xn = X_PLACE;
                c.state_changed();
                c.reset_var(Y, 0.0);
                yn = 0.0;
                c.state_changed();
            }
        }
        set(c, MOUSE, mouse);
        let vb = self.belt(c.port(self.motor()), |i| c.param(i));
        if vb.abs() > EPS {
            set(c, FWD, flag(vb > 0.0));
        }
        if self.separator {
            let u = c.port(3);
            let on = if c.mode(FLAP) != 0.0 { u > 6.0 } else { u >= 12.0 };
            set(c, FLAP, flag(on));
        }
        let fwd = c.mode(FWD) != 0.0;
        let (x, y) = (xn, yn);
        if c.mode(PRESENT) != 0.0 && c.mode(LANE) == 0.0 {
            if fwd && x >= X_END - EPS && c.mode(END) == 0.0 {
                set(c, END, 1.0);
                c.reset_var(X, X_END);
                xn = X_END;
                c.state_changed();
            } else if !fwd && c.mode(END) != 0.0 {
                set(c, END, 0.0);
            }
            if !fwd && x <= EPS && c.mode(START) == 0.0 {
                set(c, START, 1.0);
                c.reset_var(X, 0.0);
                xn = 0.0;
                c.state_changed();
            } else if fwd && c.mode(START) != 0.0 {
                set(c, START, 0.0);
            }
            if self.separator && fwd && c.mode(FLAP) != 0.0 && (x - X_FLAP).abs() < 1e-4 {
                set(c, LANE, 1.0);
                c.reset_var(X, X_FLAP);
                xn = X_FLAP;
                c.state_changed();
            }
        }
        if c.mode(PRESENT) != 0.0 && c.mode(LANE) == 1.0 && y >= Y_END - EPS {
            set(c, LANE, 2.0);
            c.reset_var(Y, Y_END);
            yn = Y_END;
            c.state_changed();
        }
        let states = Self::sensor_states(|i| c.mode(i), xn, yn);
        for k in 0..self.sensors() {
            set(c, SENSORS + k, flag(states[k]));
        }
        if changed {
            c.state_changed();
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let n = self.sensors();
        for k in 0..n {
            out[k] = v.mode(SENSORS + k);
        }
        let present = v.mode(PRESENT) != 0.0;
        let x_rel = if present { v.var(X) / X_END } else { -1.0 };
        let y_rel = if present { v.var(Y) / Y_END } else { 0.0 };
        let belt = (v.var(SB) / PITCH).rem_euclid(1.0);
        if self.separator {
            out[3] = x_rel;
            out[4] = y_rel;
            out[5] = v.mode(FLAP);
            out[6] = belt;
        } else {
            out[2] = x_rel;
            out[3] = y_rel;
            out[4] = belt;
            out[5] = if present { v.var(X) } else { 0.0 };
        }
    }
}
