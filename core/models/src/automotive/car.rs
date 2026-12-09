//! Carro de passeio (17.4, D135, Modelo proposto): animação com dinâmica
//! longitudinal, quatro rodas com escorregamento, câmbio automático,
//! lâmpadas e sinais para as unidades de controle.
//!
//! - Veículo de 1200 kg, carga igual nas rodas, raio `R_WHEEL`; tração
//!   dianteira com `F = 4000 N·acc·(1 − |v|/v_max)` (50 m/s à frente, 8 m/s
//!   em ré) com o motor ligado e uma marcha; resistência `0,4·v² + 150 N`.
//! - Pneu: `μ(s) = sen(1,9·atan(10·s))` (fórmula empírica de forma pública),
//!   `s = (ω·R − v)/max(|v|, 1 m/s)`; roda com J = 1 kg·m².
//! - Freio: torque máximo de 1200 N·m nas dianteiras e 800 N·m nas
//!   traseiras com o pedal todo; a pressão de cada roda segue o pedal com
//!   τ = 50 ms e cai a zero com a válvula do ABS da roda energizada (B_xx
//!   acima de 6 V, 6 Ω para a massa).
//! - Sinais (1 kΩ): W_xx velocidade da roda e CD a do veículo, 0,05 V por
//!   km/h; RD_E a rotação do motor, 1 V por 1000 1/min.
//! - Lâmpadas para a massa (12 V): indicadoras 2 W, farol baixo e neblina
//!   55 W, lanternas 5 W, freio 21 W; o brilho é `(u/12 V)²`.

use super::{R_WHEEL, V_PER_KMH, V_PER_RPM, band, set_flag};
use crate::constants::G;
use crate::electric::flag;
use sf_system::{Domain, Eval, EventCtx, Model, Phase, Scalar, Spec, VarKind, View};
use std::f64::consts::TAU;

const MASS: f64 = 1200.0;
const F_MAX: f64 = 4000.0;
const V_MAX: f64 = 50.0;
const V_MAX_REVERSE: f64 = 8.0;
const J_WHEEL: f64 = 1.0;
const B_WHEEL: f64 = 0.5;
const V_EPS: f64 = 1.0;
const W_EPS: f64 = 0.5;
const T_BRAKE: [f64; 4] = [1200.0, 1200.0, 800.0, 800.0];
const TAU_BRAKE: f64 = 0.05;
const R_SIGNAL: f64 = 1e3;
const R_VALVE: f64 = 6.0;
const U_LAMP: f64 = 12.0;
/// Marchas: limites de subida (km/h) e rotação por km/h.
const SHIFT_UP: [f64; 4] = [15.0, 30.0, 50.0, 80.0];
const SHIFT_HYST: f64 = 3.0;
const RPM_PER_KMH: [f64; 5] = [120.0, 70.0, 45.0, 33.0, 26.0];
const RPM_IDLE: f64 = 800.0;
const RPM_MAX: f64 = 6500.0;

const PORTS: [&str; 22] = [
    "B_FL", "B_FR", "B_RL", "B_RR", "W_FL", "W_FR", "W_RL", "W_RR", "RD_E", "IL_ABS", "IL_OP", "IL_LB", "IL_FOG_F", "LB_L", "LB_R", "FOG_LT_L",
    "FOG_LT_R", "R_LT_L", "R_LT_R", "BRK_LT_L", "BRK_LT_R", "CD",
];
const RD_E: usize = 8;
const CD: usize = 21;
/// Lâmpadas (conector, potência nominal).
const LAMPS: [(usize, f64); 12] =
    [(9, 2.0), (10, 2.0), (11, 2.0), (12, 2.0), (13, 55.0), (14, 55.0), (15, 55.0), (16, 55.0), (17, 5.0), (18, 5.0), (19, 21.0), (20, 21.0)];

// Estados.
const V: usize = 0;
const W: usize = 1;
const PB: usize = 5;
const DIST: usize = 9;
const TH: usize = 10;
// Parâmetros.
const P_ON: usize = 0;
const P_MODE: usize = 1;
const P_ACC: usize = 2;
const P_BRK: usize = 3;
// Modos: válvulas do ABS (0..3) e marcha (4).
const M_GEAR: usize = 4;

pub struct Car;

/// Coeficiente de atrito do pneu.
fn mu<S: Scalar>(s: S) -> S {
    ((s * 10.0).atan() * 1.9).sin()
}

fn slip<S: Scalar>(w: S, v: S) -> S {
    let den = if v.value().abs() > V_EPS { v.abs() } else { S::cst(V_EPS) };
    (w * R_WHEEL - v) / den
}

fn drive_mode(p: f64) -> f64 {
    p.round().clamp(-1.0, 1.0)
}

/// Marcha (−1 ré, 0 neutro, 1 a 5) para a velocidade em km/h e a marcha atual.
fn next_gear(mode: f64, kmh: f64, gear: f64) -> f64 {
    if mode < 0.0 {
        return -1.0;
    }
    if mode == 0.0 {
        return 0.0;
    }
    let mut g = gear.clamp(1.0, 5.0) as usize;
    while g < 5 && kmh >= SHIFT_UP[g - 1] {
        g += 1;
    }
    while g > 1 && kmh < SHIFT_UP[g - 2] - SHIFT_HYST {
        g -= 1;
    }
    g as f64
}

fn engine_rpm(on: bool, gear: f64, kmh: f64, acc: f64) -> f64 {
    if !on {
        return 0.0;
    }
    let rpm = match gear {
        g if g >= 1.0 => RPM_IDLE.max(kmh * RPM_PER_KMH[g as usize - 1]),
        g if g < 0.0 => RPM_IDLE.max(kmh * RPM_PER_KMH[0]),
        _ => RPM_IDLE + 5200.0 * acc,
    };
    rpm.min(RPM_MAX)
}

impl Model for Car {
    fn spec(&self) -> Spec {
        let mut s = Spec::new();
        for n in PORTS {
            s = s.port(n, Domain::Electric);
        }
        s = s.state("v", VarKind::Velocity);
        for k in 0..4 {
            s = s.state(format!("w{k}"), VarKind::AngularSpeed);
        }
        for k in 0..4 {
            s = s.state(format!("pb{k}"), VarKind::Generic);
        }
        s = s.state("dist", VarKind::Position);
        for k in 0..4 {
            s = s.state(format!("theta{k}"), VarKind::Angle);
        }
        s = s.param("startEngine", 0.0).param("driveMode", 0.0).param("acceleratorPedal", 0.0).param("brakePedal", 0.0);
        for k in 0..4 {
            s = s.mode(format!("abs{k}"));
        }
        s = s.mode("gear").roots(6).phase(Phase::Electrical);
        for o in [
            "rpm",
            "v",
            "gear",
            "slip_FL",
            "slip_FR",
            "slip_RL",
            "slip_RR",
            "v_wheel_FL",
            "v_wheel_FR",
            "v_wheel_RL",
            "v_wheel_RR",
            "indicator_oil_pressure",
            "indicator_ABS",
            "indicator_lowbeam",
            "indicator_foglight_F",
            "light_LB_L",
            "light_LB_R",
            "light_FOG_LT_L",
            "light_FOG_LT_R",
            "light_REAR_LT_L",
            "light_REAR_LT_R",
            "light_BRK_LT_L",
            "light_BRK_LT_R",
            "light_startEngine",
            "PIC_lane",
            "PIC_wheelFL",
            "PIC_wheelFR",
            "PIC_wheelRL",
            "PIC_wheelRR",
            "PIC_speed",
            "PIC_rpm",
            "PIC_gear_lever",
        ] {
            s = s.output(o);
        }
        s
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let on = e.param(P_ON) >= 0.5;
        let mode = drive_mode(e.param(P_MODE));
        let acc = e.param(P_ACC).clamp(0.0, 1.0);
        let brk = e.param(P_BRK).clamp(0.0, 1.0);
        let v = e.var(V);
        let v_lim = if mode < 0.0 { V_MAX_REVERSE } else { V_MAX };
        let push = if on && mode != 0.0 { (-(v.abs()) / v_lim + 1.0).max(S::cst(0.0)) * (F_MAX * acc * mode) } else { S::cst(0.0) };
        let mut traction = S::cst(0.0);
        let normal = MASS * G / 4.0;
        for k in 0..4 {
            let w = e.var(W + k);
            let fx = mu(slip(w, v)) * normal;
            traction += fx;
            let drive = if k < 2 { push * (0.5 * R_WHEEL) } else { S::cst(0.0) };
            let brake = (w / W_EPS).tanh() * e.var(PB + k) * T_BRAKE[k];
            e.set_res(W + k, e.var_dot(W + k) * J_WHEEL - (drive - brake - fx * R_WHEEL - w * B_WHEEL));
            let target = if e.mode(k) != 0.0 { 0.0 } else { brk };
            e.set_res(PB + k, e.var_dot(PB + k) * TAU_BRAKE - (-e.var(PB + k) + target));
            e.set_res(TH + k, e.var_dot(TH + k) - w);
        }
        let resist = v * v.abs() * 0.4 + (v / 0.1).tanh() * 150.0;
        e.set_res(V, e.var_dot(V) * MASS - (traction - resist));
        e.set_res(DIST, e.var_dot(DIST) - v);

        // Conectores elétricos.
        for k in 0..4 {
            e.set_flow(k, e.port(k) / R_VALVE);
            let kmh = (e.var(W + k) * (R_WHEEL * 3.6)).abs();
            e.set_flow(4 + k, (e.port(4 + k) - kmh * e.source(V_PER_KMH)) / R_SIGNAL);
        }
        let kmh = v.abs() * 3.6;
        let rpm = engine_rpm(on, e.mode(M_GEAR), kmh.value(), acc);
        e.set_flow(RD_E, (e.port(RD_E) - e.source(rpm * V_PER_RPM)) / R_SIGNAL);
        e.set_flow(CD, (e.port(CD) - kmh * e.source(V_PER_KMH)) / R_SIGNAL);
        for (k, p) in LAMPS {
            e.set_flow(k, e.port(k) * (p / (U_LAMP * U_LAMP)));
        }
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        for k in 0..4 {
            g[k] = v.port(k) - if v.mode(k) != 0.0 { 4.0 } else { 6.0 };
        }
        let kmh = v.var(V).abs() * 3.6;
        let gear = v.mode(M_GEAR);
        if gear >= 1.0 {
            let gi = gear as usize;
            g[4] = if gi < 5 { kmh - SHIFT_UP[gi - 1] } else { 1.0 };
            g[5] = if gi > 1 { kmh - (SHIFT_UP[gi - 2] - SHIFT_HYST) } else { 1.0 };
        } else {
            g[4] = 1.0;
            g[5] = 1.0;
        }
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        for k in 0..4 {
            let open = band(c.mode(k) != 0.0, c.port(k), 6.0, 4.0);
            set_flag(c, k, open);
        }
        let kmh = c.var(V).abs() * 3.6;
        let gear = next_gear(drive_mode(c.param(P_MODE)), kmh, c.mode(M_GEAR));
        if gear != c.mode(M_GEAR) {
            c.set_mode(M_GEAR, gear);
            c.state_changed();
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let on = v.param(P_ON) >= 0.5;
        let speed = v.var(V);
        let kmh = speed.abs() * 3.6;
        let gear = v.mode(M_GEAR);
        let rpm = engine_rpm(on, gear, kmh, v.param(P_ACC).clamp(0.0, 1.0));
        out[0] = rpm * TAU / 60.0;
        out[1] = speed;
        out[2] = gear;
        for k in 0..4 {
            let w = v.var(W + k);
            out[3 + k] = slip(w, speed);
            out[7 + k] = w * R_WHEEL;
        }
        for (j, (k, _)) in LAMPS.iter().enumerate() {
            out[11 + j] = (v.port(*k) / U_LAMP).powi(2).min(1.0);
        }
        out[23] = flag(on);
        out[24] = (v.var(DIST) / 2.0).rem_euclid(1.0);
        for k in 0..4 {
            out[25 + k] = v.var(TH + k).rem_euclid(TAU);
        }
        out[29] = (kmh / 200.0).clamp(0.0, 1.0);
        out[30] = (rpm / 7000.0).clamp(0.0, 1.0);
        out[31] = drive_mode(v.param(P_MODE));
    }
}
