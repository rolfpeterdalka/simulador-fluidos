//! Músculo pneumático (14.13, D127, Modelo proposto) e as variantes com um
//! e dois cilindros de dupla ação ligados à mesma barra de acoplamento.
//!
//! `h_max(p) = 0,25·L0·clamp(p_rel/0,6 MPa, 0, 1)`,
//! `F = F_6bar·p_rel/0,6 MPa·max(1 − h/h_max, 0)`,
//! `V(h) = (π·D²/4)·L0·(1 + 1,5·h/(0,25·L0))`.

use crate::constants::{G, R_AIR, T0};
use crate::mech::{MIN_HALF_BAND, Marks, mark_state};
use sf_system::{Domain, Eval, EventCtx, InitCtx, Model, Phase, Scalar, Spec, VarKind, View};
use std::f64::consts::PI;

const K_STOP: f64 = 1e7;
const C_STOP: f64 = 2e3;
const M_END: f64 = 0.05;
const M_PISTON: f64 = 0.1;
/// Amortecimento interno do músculo (Modelo proposto): acima do crítico com
/// a ponta sem carga, para a contração não passar de h_max.
const C_VISCOUS: f64 = 150.0;
const L_DEAD: f64 = 5e-4;
const MARKS: usize = 6;

fn stop<S: Scalar>(gap: S, rate: S) -> S {
    if gap.value() < 0.0 { (gap * -K_STOP - rate * C_STOP).max(S::cst(0.0)) } else { S::cst(0.0) }
}

/// Diâmetro nominal (m) e força a 6 bar (N) pelo tipo: 1 a 3 família A,
/// 4 a 6 família B, com 10, 20 e 40 mm (forças típicas de catálogo; a
/// família B usa as mesmas).
fn muscle_type(t: f64) -> (f64, f64) {
    match ((t.round() as i64 - 1).rem_euclid(3)) as usize {
        1 => (0.02, 1500.0),
        2 => (0.04, 6000.0),
        _ => (0.01, 630.0),
    }
}

/// Músculo com `cylinders` cilindros (0, 1 ou 2) na barra de acoplamento. A
/// coordenada x é a contração h (positiva encurtando); cada cilindro avança
/// com a barra: extensão `e = xStart + x`, em [0, xMax].
pub struct FluidicMuscle {
    pub p_atm: f64,
    pub cylinders: usize,
}

mod p {
    pub const F_EXT: usize = 0;
    pub const M_EXT: usize = 1;
    pub const MU_M: usize = 3;
    pub const ALPHA: usize = 4;
    pub const TYPE: usize = 5;
    pub const LEN: usize = 6;
    pub const D_PISTON: usize = 7;
    pub const D_ROD: usize = 8;
    pub const X_MAX: usize = 9;
    pub const X_START: usize = 10;
}

impl FluidicMuscle {
    fn first_mark(&self) -> usize {
        if self.cylinders == 0 { 7 } else { 12 }
    }

    fn marks(&self, v: &impl Fn(usize) -> f64) -> Marks {
        let first = self.first_mark();
        Marks::from_params(MARKS, |k, j| v(first + 2 * k + j), MIN_HALF_BAND)
    }

    /// Índice do conector do músculo.
    fn port_muscle(&self) -> usize {
        2 * self.cylinders
    }

    fn mass(&self, par: &impl Fn(usize) -> f64) -> f64 {
        M_END + par(p::M_EXT).max(0.0) + M_PISTON * self.cylinders as f64
    }
}

impl Model for FluidicMuscle {
    fn spec(&self) -> Spec {
        let mut s = Spec::new();
        match self.cylinders {
            0 => s = s.port("A", Domain::Pneumatic),
            1 => s = s.port("AC", Domain::Pneumatic).port("BC", Domain::Pneumatic).port("AM", Domain::Pneumatic),
            _ => {
                s = s
                    .port("AC", Domain::Pneumatic)
                    .port("BC", Domain::Pneumatic)
                    .port("AC2", Domain::Pneumatic)
                    .port("BC2", Domain::Pneumatic)
                    .port("AM", Domain::Pneumatic);
            }
        }
        for k in 0..MARKS {
            s = s.signal_out(format!("S{}", k + 1), k);
        }
        s = s.state("x", VarKind::Position).state("v", VarKind::Velocity);
        s = s
            .param("F_extern_const", 0.0)
            .param("m_ext", 0.0)
            .param("mu_B_ext", 0.0)
            .param("mu_M_ext", 0.0)
            .param("alpha", 0.0)
            .param("muscleType", 1.0)
            .param("len", 0.25);
        if self.cylinders > 0 {
            s = s.param("d_piston", 0.02).param("d_rod", 0.008).param("xMax", 0.2).param("xStart", 0.0).param("len_damp", 0.01);
        }
        for k in 1..=MARKS {
            s = s.param(format!("x{k}1"), -1e-3).param(format!("x{k}2"), -1e-3);
        }
        for k in 1..=MARKS {
            s = s.mode(format!("s{k}"));
        }
        s = s.roots(2 * MARKS).phase(Phase::Mechanical).output("h").output("x").output("v").output("a");
        if self.cylinders == 0 { s.output("PIC_x") } else { s.output("PIC_CYL_x").output("PIC_MUS_x").output("PIC_COUP_x") }
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let par = |i| e.param(i);
        let (x, v) = (e.var(0), e.var(1));
        let (d, f6) = muscle_type(par(p::TYPE));
        let l0 = par(p::LEN).max(1e-3);
        let a_m = PI * d * d / 4.0;
        let pm = e.port(self.port_muscle());
        let pr = (pm - self.p_atm).max(S::cst(0.0));
        let h_max = (pr * (0.25 * l0 / 6e5)).min(S::cst(0.25 * l0)).max(S::cst(1e-6));
        let pull = pr * (f6 / 6e5) * (-(x / h_max) + 1.0).max(S::cst(0.0));
        // Estiramento elástico: força de 6 bar a 5 % de L0.
        let stretch = if x.value() < 0.0 { x * -(f6 / (0.05 * l0)) } else { S::cst(0.0) };
        let mut force = pull + stretch + stop(x + 0.05 * l0, v) - stop(-x + 0.25 * l0, -v);
        let mass = self.mass(&par);
        let (alpha, m_ext) = (par(p::ALPHA), par(p::M_EXT).max(0.0));
        force -= S::cst(par(p::F_EXT) + mass * G * alpha.sin());
        force -= (v * 100.0).tanh() * (par(p::MU_M) * m_ext * G * alpha.cos().abs()) + v * C_VISCOUS;
        // Cilindros na barra.
        if self.cylinders > 0 {
            let a_p = PI * par(p::D_PISTON).powi(2) / 4.0;
            let a_r = (a_p - PI * par(p::D_ROD).powi(2) / 4.0).max(1e-8);
            let x_max = par(p::X_MAX).max(1e-4);
            let ext = x + par(p::X_START);
            force += stop(ext, v) - stop(-ext + x_max, -v);
            for c in 0..self.cylinders {
                let (ia, ib) = (2 * c, 2 * c + 1);
                let (pa, pb) = (e.port(ia), e.port(ib));
                force += (pa - self.p_atm) * a_p - (pb - self.p_atm) * a_r;
                let la = ext.max(S::cst(0.0)) + L_DEAD;
                let lb = (-ext + x_max).max(S::cst(0.0)) + L_DEAD;
                let rt = R_AIR * T0;
                let ma = (la * e.port_dot(ia) + pa * v) * (a_p / rt);
                let mb = (lb * e.port_dot(ib) - pb * v) * (a_r / rt);
                e.set_flow(ia, ma);
                e.set_flow(ib, mb);
            }
        }
        e.set_res(0, e.var_dot(0) - v);
        e.set_res(1, e.var_dot(1) * mass - force);
        // Volume do músculo: A·(L0 + 6·h).
        let vol = (x * 6.0 + l0).max(S::cst(L_DEAD)) * a_m;
        let flow = (vol * e.port_dot(self.port_muscle()) + pm * v * (6.0 * a_m)) * (1.0 / (R_AIR * T0));
        e.set_flow(self.port_muscle(), flow);
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_var(0, 0.0);
        c.set_var(1, 0.0);
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        self.marks(&|i| v.param(i)).roots(v.var(0), g);
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let marks = self.marks(&|i| c.param(i));
        let x = c.var(0);
        for k in 0..MARKS {
            let new = mark_state(&marks, k, x, c.mode(k));
            if new != c.mode(k) {
                c.set_mode(k, new);
                c.state_changed();
            }
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let l0 = v.param(p::LEN).max(1e-3);
        let x = v.var(0);
        out[0] = x / l0;
        out[1] = x;
        out[2] = v.var(1);
        // Aceleração pelas forças não está disponível na vista: fica a última derivada.
        out[3] = v.var_dot(1);
        let muscle = x / (0.25 * l0);
        if self.cylinders == 0 {
            out[4] = muscle;
        } else {
            let x_max = v.param(p::X_MAX).max(1e-4);
            out[4] = (x + v.param(p::X_START)) / x_max;
            out[5] = muscle;
            out[6] = muscle;
        }
    }
}
