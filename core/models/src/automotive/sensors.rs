//! Sensores de rotação automotivos (17.4, D135, Modelo proposto): a roda
//! de disparo tem `Z_TEETH` dentes (ou janelas) e gira com `rpm_in`, a
//! partir da posição `phi_in`.

use super::{band, set_flag};
use crate::electric::{G_OPEN, flag, path, set_flows};
use sf_system::{Domain, Eval, EventCtx, InitCtx, Model, Phase, Scalar, Spec, VarKind, View};
use std::f64::consts::TAU;

/// Dentes da roda de disparo.
pub const Z_TEETH: f64 = 4.0;
const P_RPM: usize = 0;
const P_PHI: usize = 1;

fn wheel_angle(phi: f64, phi_in: f64) -> f64 {
    (phi + phi_in).rem_euclid(TAU)
}

/// Sensor Hall (p alimentação, n massa, s sinal): consome `P_N` com `U_N`
/// entre p e n e funciona com pelo menos 4,5 V (desliga com 4 V); a saída
/// s vai a p (janela) ou a n (dente) por 1 kΩ, com `sen(Z·θ) ≥ 0` na janela.
pub struct HallSensor;

const R_OUT: f64 = 1e3;

impl Model for HallSensor {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("p", Domain::Electric)
            .port("n", Domain::Electric)
            .port("s", Domain::Electric)
            .state("phi", VarKind::Angle)
            .param("rpm_in", 0.0)
            .param("phi_in", 0.0)
            .param("U_N", 12.0)
            .param("P_N", 0.1)
            .mode("supplied")
            .mode("high")
            .roots(2)
            .phase(Phase::Electrical)
            .output("w")
            .output("isConnected")
            .output("PIC_phi")
            .output("PIC_WHEEL_phi")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let un = e.param(2).max(1e-3);
        let mut flows = vec![S::cst(0.0); 3];
        path(&mut flows, e, 0, 1, e.param(3).max(0.0) / (un * un));
        let on = e.mode(0) != 0.0;
        let high = e.mode(1) != 0.0;
        path(&mut flows, e, 2, 0, if on && high { 1.0 / R_OUT } else { G_OPEN });
        path(&mut flows, e, 2, 1, if on && !high { 1.0 / R_OUT } else { G_OPEN });
        set_flows(e, &flows);
        e.set_res(0, e.var_dot(0) - e.param(P_RPM));
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_var(0, 0.0);
        c.set_mode(1, flag((Z_TEETH * c.param(P_PHI)).sin() >= 0.0));
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        g[0] = v.port(0) - v.port(1) - if v.mode(0) != 0.0 { 4.0 } else { 4.5 };
        g[1] = (Z_TEETH * (v.var(0) + v.param(P_PHI))).sin();
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let on = band(c.mode(0) != 0.0, c.port(0) - c.port(1), 4.5, 4.0);
        set_flag(c, 0, on);
        // Na raiz, o sentido do giro decide o lado.
        let arg = Z_TEETH * (c.var(0) + c.param(P_PHI));
        let high = if arg.sin().abs() < 1e-6 { arg.cos() * c.param(P_RPM).signum() >= 0.0 } else { arg.sin() >= 0.0 };
        set_flag(c, 1, high);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = v.param(P_RPM);
        out[1] = v.mode(0);
        out[2] = flag(v.mode(0) != 0.0 && v.mode(1) != 0.0);
        out[3] = wheel_angle(v.var(0), v.param(P_PHI));
    }
}

/// Sensor indutivo (de relutância) entre p e n: fonte com resistência
/// interna de 1 kΩ e tensão `K_U·ω·sen(Z·θ)` (2 V de pico a 1000 1/min).
/// `isConnected` indica sinal presente (pico acima de 0,1 V).
pub struct ReluctanceSensor;

const R_COIL: f64 = 1e3;
const K_U: f64 = 2.0 / (1000.0 * TAU / 60.0);

impl Model for ReluctanceSensor {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("p", Domain::Electric)
            .port("n", Domain::Electric)
            .state("phi", VarKind::Angle)
            .param("rpm_in", 0.0)
            .param("phi_in", 0.0)
            .output("w")
            .output("isConnected")
            .output("PIC_phi")
            .output("PIC_WHEEL_phi")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let w = e.param(P_RPM);
        let theta = e.var(0) + e.param(P_PHI);
        let u = (theta * Z_TEETH).sin() * (K_U * w);
        let i = (e.port(0) - e.port(1) - u * e.source(1.0)) / R_COIL;
        e.set_flow(0, i);
        e.set_flow(1, -i);
        e.set_res(0, e.var_dot(0) - w);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let w = v.param(P_RPM);
        let theta = v.var(0) + v.param(P_PHI);
        out[0] = w;
        out[1] = flag((K_U * w).abs() > 0.1);
        out[2] = (Z_TEETH * theta).sin();
        out[3] = theta.rem_euclid(TAU);
    }
}
