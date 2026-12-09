//! Máquinas elétricas (16.9): eixo comum, estimativa pela placa e modelos
//! DC, de indução, síncrono, bancada de teste e solenoide linear.
//!
//! Equação mecânica comum no conector rotacional MR (rotação ω do nó, torque
//! entrando no componente):
//! `J·dω/dt = T_e − B_m·ω − (C_m + τ_ext)·s(ω) − τ_carga`, com o sinal
//! suavizado `s(ω) = tanh(ω/0,1 rad/s)` (14.2). O torque externo é carga
//! passiva, oposta à rotação (Modelo proposto).

pub mod bench;
pub mod dc;
pub mod estimate;
pub mod induction;
pub mod synchronous;

use sf_system::{EventCtx, Scalar, View};

/// Rotação de suavização do sinal do atrito seco e da carga (rad/s).
pub const W_SMOOTH: f64 = 0.1;
/// Janela da rotação média (`rpm_mean`).
pub const T_MEAN: f64 = 0.1;

pub fn smooth_sign<S: Scalar>(w: S) -> S {
    (w / W_SMOOTH).tanh()
}

/// Torque que a carga do conector MR recebe do componente com rotor de
/// inércia `j` e torque eletromagnético `te` (fluxo do conector MR).
pub fn shaft_flow<S: Scalar>(w: S, w_dot: S, j: f64, b_m: f64, c_m: f64, tau_ext: f64, te: S) -> S {
    w_dot * j - te + w * b_m + smooth_sign(w) * (c_m + tau_ext)
}

/// Potência mecânica entregue no eixo.
pub fn output_power(w: f64, te: f64, b_m: f64, c_m: f64) -> f64 {
    w * (te - b_m * w - c_m * smooth_sign(w))
}

/// Sentido de rotação (enumeração `RotationDirection`: 1 esquerda, 2 direita).
pub fn direction(v: f64) -> f64 {
    if v.round() == 1.0 { -1.0 } else { 1.0 }
}

/// Aviso de sobrevelocidade (16.9, Modelo proposto): acima de `rpm_max` o
/// componente avisa uma vez; o modo `mode` guarda se está acima.
pub struct OverSpeed {
    pub mode: usize,
    pub root: usize,
}

impl OverSpeed {
    pub fn roots(&self, w: f64, w_max: f64, g: &mut [f64]) {
        g[self.root] = w.abs() - w_max;
    }

    pub fn event(&self, w: f64, w_max: f64, c: &mut EventCtx<'_>) {
        let over = w.abs() > w_max;
        if over != (c.mode(self.mode) != 0.0) {
            c.set_mode(self.mode, if over { 1.0 } else { 0.0 });
            if over {
                c.warn(format!("rotação acima do máximo ({:.0} 1/min)", w_max * 30.0 / std::f64::consts::PI));
            }
        }
    }
}

/// Ângulo para a animação (PIC_phi), em [0, 2π).
pub fn picture_angle(v: &View<'_>, var: usize) -> f64 {
    v.var(var).rem_euclid(std::f64::consts::TAU)
}
