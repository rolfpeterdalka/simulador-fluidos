//! Animações de freio (17.4, D135, Modelo proposto): freios a disco de
//! pinça fixa e flutuante, freio a tambor, freio de pé simples e cilindro
//! mestre tandem com servofreio a vácuo. Os êmbolos têm massa, amortecimento
//! e batentes por penalidade, como os atuadores especiais (D133); as
//! câmaras usam a compressibilidade do óleo (15.3).
//!
//! Pastilha e sapata: folga de um quarto do curso máximo vencida contra a
//! retração da vedação (1 bar), depois a rigidez da pastilha leva o êmbolo
//! ao curso máximo com 100 bar.

use crate::electric::flag;
use crate::hydraulic::actuators::{area, chamber, stop};
use crate::laws::clamp;
use sf_system::{Domain, Eval, Model, Scalar, Spec, VarKind, View};
use std::f64::consts::TAU;

/// Volume morto de cada câmara (1 cm³).
const V_DEAD: f64 = 1e-6;
/// Condutância da passagem até o conector de sangria B (6 l/min com 1 bar).
const G_BLEED: f64 = 1e-9;
/// Vazão acima da qual a sangria aparece no símbolo.
const Q_VENT: f64 = 1e-7;
/// Pressão que vence a folga e pressão que leva ao curso máximo.
const P_GAP: f64 = 1e5;
const P_FULL: f64 = 1e7;
/// Furo de compensação do cilindro mestre: aberto abaixo de 1,5 mm de curso.
const X_COMP: f64 = 1.5e-3;
const G_COMP: f64 = 1e-8;

/// Rigidezes da vedação (por êmbolo) e da pastilha, e a folga.
struct Pad {
    a: f64,
    gap: f64,
    k_seal: f64,
    k_pad: f64,
    c: f64,
    m: f64,
    x_max: f64,
}

impl Pad {
    fn new(d: f64, x_max: f64, m: f64) -> Self {
        let a = area(d.max(1e-4));
        let x_max = x_max.max(1e-5);
        let gap = 0.25 * x_max;
        let k_pad = (P_FULL - P_GAP) * a / (x_max - gap);
        Self { a, gap, k_seal: P_GAP * a / gap, k_pad, c: 1.4 * (k_pad * m.max(1e-3)).sqrt(), m: m.max(1e-3), x_max }
    }

    fn contact<S: Scalar>(&self, x: S) -> S {
        (x - self.gap).max(S::cst(0.0)) * self.k_pad
    }
}

/// Freio a disco (A entrada, B sangria): `K` êmbolos de diâmetro `d_piston`.
/// Pinça fixa: K/2 êmbolos de cada lado, `F_U = μ·K·F_p`; pinça flutuante:
/// os K êmbolos num lado e a reação pela pinça, `F_U = 2·μ·K·F_p`
/// (`F_p` = força de contato de um êmbolo).
pub struct DiscBrake {
    pub floating: bool,
    pub p_atm: f64,
    pub bulk: f64,
}

const K: usize = 0;
const D: usize = 1;
const X_MAX: usize = 2;
const M_CYL: usize = 3;
const MU: usize = 4;

impl DiscBrake {
    fn pad(p: impl Fn(usize) -> f64) -> Pad {
        Pad::new(p(D), p(X_MAX), p(M_CYL))
    }

    fn force(&self, pad: &Pad, n: f64, mu: f64, x: f64) -> f64 {
        let f = pad.contact(x);
        if self.floating { 2.0 * mu * n * f } else { mu * n * f }
    }
}

impl Model for DiscBrake {
    fn spec(&self) -> Spec {
        let s = Spec::new()
            .port("A", Domain::Hydraulic)
            .port("B", Domain::Hydraulic)
            .state("x", VarKind::Position)
            .state("v", VarKind::Velocity)
            .param("K", 2.0)
            .param("d_piston", 0.05)
            .param("xMax", 0.002)
            .param("m_cyl", 0.5)
            .param("mu", 0.45)
            .param("r_w", 0.08)
            .output("x")
            .output("F_U");
        let s = if self.floating { s.output("PIC_calliper") } else { s };
        s.output("PIC_piston").output("PIC_ventilation")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let pad = Self::pad(|i| e.param(i));
        let n = e.param(K).round().max(1.0);
        let (x, v) = (e.var(0), e.var(1));
        let p = e.port(0);
        let drive = (p - self.p_atm) * pad.a - x * pad.k_seal - pad.contact(x) - v * pad.c;
        let stops = stop(x, v) - stop(-x + pad.x_max, -v);
        e.set_res(0, e.var_dot(0) - v);
        e.set_res(1, e.var_dot(1) * pad.m - (drive + stops));
        let q_bleed = (p - e.port(1)) * G_BLEED;
        let vol = x * (n * pad.a) + V_DEAD;
        e.set_flow(0, chamber(n * pad.a, v, vol, p, e.port_dot(0), self.p_atm, self.bulk) + q_bleed);
        e.set_flow(1, -q_bleed);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let pad = Self::pad(|i| v.param(i));
        let x = v.var(0);
        let rel = (x / pad.x_max).clamp(0.0, 1.0);
        out[0] = x;
        out[1] = self.force(&pad, v.param(K).round().max(1.0), v.param(MU), x);
        let mut k = 2;
        if self.floating {
            out[k] = rel / 2.0;
            k += 1;
        }
        out[k] = rel;
        out[k + 1] = flag(((v.port(0) - v.port(1)) * G_BLEED).abs() > Q_VENT);
    }
}

/// Freio a tambor (A entrada, B sangria): cilindro de roda com dois êmbolos
/// opostos contra as molas de retorno das sapatas (2 bar até encostar),
/// `F_U = C·F_s`. O tambor gira uma volta por segundo livre e para com
/// `F_U` ≥ 2 kN (`PIC_drum`).
pub struct DrumBrake {
    pub p_atm: f64,
    pub bulk: f64,
}

const DRUM_STOP: f64 = 2000.0;

impl DrumBrake {
    const D: usize = 0;
    const X_MAX: usize = 1;
    const M: usize = 2;
    const C: usize = 3;

    fn pad(p: impl Fn(usize) -> f64) -> Pad {
        Pad::new(p(Self::D), p(Self::X_MAX), p(Self::M))
    }

    fn force<S: Scalar>(pad: &Pad, c: f64, x: S) -> S {
        pad.contact(x) * c
    }
}

impl Model for DrumBrake {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("A", Domain::Hydraulic)
            .port("B", Domain::Hydraulic)
            .state("x", VarKind::Position)
            .state("v", VarKind::Velocity)
            .state("phi", VarKind::Angle)
            .param("d_piston", 0.02)
            .param("xMax", 0.002)
            .param("m_cyl", 0.2)
            .param("C", 3.3)
            .param("r_w", 0.2)
            .output("x")
            .output("F_U")
            .output("PIC_piston")
            .output("PIC_drum")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let pad = Self::pad(|i| e.param(i));
        let (x, v) = (e.var(0), e.var(1));
        let p = e.port(0);
        let preload = P_GAP * pad.a;
        let drive = (p - self.p_atm) * pad.a - x * pad.k_seal - preload - pad.contact(x) - v * pad.c;
        let stops = stop(x, v) - stop(-x + pad.x_max, -v);
        e.set_res(0, e.var_dot(0) - v);
        e.set_res(1, e.var_dot(1) * pad.m - (drive + stops));
        let f_u = Self::force(&pad, e.param(Self::C), x);
        e.set_res(2, e.var_dot(2) - clamp(-f_u / DRUM_STOP + 1.0, 0.0, 1.0) * TAU);
        let q_bleed = (p - e.port(1)) * G_BLEED;
        let vol = x * (2.0 * pad.a) + V_DEAD;
        e.set_flow(0, chamber(2.0 * pad.a, v, vol, p, e.port_dot(0), self.p_atm, self.bulk) + q_bleed);
        e.set_flow(1, -q_bleed);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let pad = Self::pad(|i| v.param(i));
        let x = v.var(0);
        out[0] = x;
        out[1] = Self::force(&pad, v.param(Self::C), x);
        out[2] = (x / pad.x_max).clamp(0.0, 1.0);
        out[3] = v.var(2).rem_euclid(TAU);
    }
}

/// Mola de retorno do pedal e do êmbolo do cilindro mestre: pré-carga e rigidez.
const SPRING_F0: f64 = 30.0;
const SPRING_K: f64 = 500.0;
/// Massa do pedal e do êmbolo referida ao êmbolo, e o amortecimento.
const M_PEDAL: f64 = 0.5;
const C_PEDAL: f64 = 300.0;

/// Abertura do furo de compensação (1 com o êmbolo recuado, 0 a partir de `X_COMP`).
fn compensation<S: Scalar>(x: S) -> S {
    clamp(-x / X_COMP + 1.0, 0.0, 1.0)
}

/// Freio de pé simples: o pedal (`F_P`, alavanca `r1/r2`) empurra o êmbolo
/// do cilindro mestre (`d_piston`, curso `xMax`), que manda o óleo por A;
/// recuado, o furo de compensação liga a câmara ao reservatório.
pub struct FootBrake {
    pub p_atm: f64,
    pub bulk: f64,
}

impl FootBrake {
    const F_P: usize = 0;
    const D: usize = 1;
    const X_MAX: usize = 2;
    const R1: usize = 3;
    const R2: usize = 4;

    fn f_mc(p: impl Fn(usize) -> f64) -> f64 {
        p(Self::F_P).max(0.0) * p(Self::R1) / p(Self::R2).max(1e-6)
    }
}

impl Model for FootBrake {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("A", Domain::Hydraulic)
            .state("x", VarKind::Position)
            .state("v", VarKind::Velocity)
            .param("F_P", 0.0)
            .param("d_piston", 0.0254)
            .param("xMax", 0.08)
            .param("r1", 0.25)
            .param("r2", 0.05)
            .output("F_MC")
            .output("x")
            .output("PIC_pedal")
            .output("PIC_piston")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let a = area(e.param(Self::D).max(1e-4));
        let x_max = e.param(Self::X_MAX).max(1e-4);
        let (x, v) = (e.var(0), e.var(1));
        let p = e.port(0);
        let spring = x * SPRING_K + SPRING_F0;
        let drive = -(p - self.p_atm) * a - spring - v * C_PEDAL + Self::f_mc(|i| e.param(i));
        e.set_res(0, e.var_dot(0) - v);
        e.set_res(1, e.var_dot(1) * M_PEDAL - (drive + stop(x, v) - stop(-x + x_max, -v)));
        let vol = (-x + x_max) * a + V_DEAD;
        let comp = (p - self.p_atm) * G_COMP * compensation(x);
        e.set_flow(0, chamber(a, -v, vol, p, e.port_dot(0), self.p_atm, self.bulk) + comp);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let rel = (v.var(0) / v.param(Self::X_MAX).max(1e-4)).clamp(0.0, 1.0);
        out[0] = Self::f_mc(|i| v.param(i));
        out[1] = v.var(0);
        out[2] = rel;
        out[3] = rel;
    }
}

/// Freio de pé com servofreio a vácuo e cilindro mestre tandem: a força do
/// pedal vezes `r1/r2` e o ganho `i_pn` empurra o êmbolo primário (C1); o
/// secundário (C2) flutua entre as câmaras. Cada câmara tem metade do curso
/// `xMax1`; molas: 40 N + 2 N/mm entre os êmbolos e 60 N + 3 N/mm atrás do
/// secundário.
pub struct TandemBrake {
    pub p_atm: f64,
    pub bulk: f64,
}

impl TandemBrake {
    const F_P: usize = 0;
    const R1: usize = 1;
    const R2: usize = 2;
    const GAIN: usize = 3;
    const D: usize = 4;
    const X_MAX: usize = 5;

    fn f_in(p: impl Fn(usize) -> f64) -> f64 {
        p(Self::F_P).max(0.0) * p(Self::R1) / p(Self::R2).max(1e-6) * p(Self::GAIN).max(0.0)
    }
}

impl Model for TandemBrake {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("C1", Domain::Hydraulic)
            .port("C2", Domain::Hydraulic)
            .state("x1", VarKind::Position)
            .state("v1", VarKind::Velocity)
            .state("x2", VarKind::Position)
            .state("v2", VarKind::Velocity)
            .param("F_P", 0.0)
            .param("r1", 0.25)
            .param("r2", 0.05)
            .param("i_pn", 2.5)
            .param("d1", 0.025)
            .param("xMax1", 0.1)
            .output("F_MC")
            .output("x1")
            .output("x2")
            .output("PIC_pedal")
            .output("PIC_piston1")
            .output("PIC_spring1")
            .output("PIC_piston2")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let a = area(e.param(Self::D).max(1e-4));
        let l0 = e.param(Self::X_MAX).max(1e-4) / 2.0;
        let (x1, v1, x2, v2) = (e.var(0), e.var(1), e.var(2), e.var(3));
        let (p1, p2) = (e.port(0) - self.p_atm, e.port(1) - self.p_atm);
        let s1 = (x1 - x2) * 2000.0 + 40.0;
        let s2 = x2 * 3000.0 + 60.0;
        let full1 = stop(-(x1 - x2) + l0, -(v1 - v2));
        let f1 = -p1 * a - s1 - v1 * C_PEDAL + stop(x1, v1) - full1 + Self::f_in(|i| e.param(i));
        let f2 = p1 * a + s1 - p2 * a - s2 - v2 * C_PEDAL + stop(x2, v2) - stop(-x2 + l0, -v2) + full1;
        e.set_res(0, e.var_dot(0) - v1);
        e.set_res(1, e.var_dot(1) * M_PEDAL - f1);
        e.set_res(2, e.var_dot(2) - v2);
        e.set_res(3, e.var_dot(3) * M_PEDAL - f2);
        let vol1 = (-(x1 - x2) + l0) * a + V_DEAD;
        let vol2 = (-x2 + l0) * a + V_DEAD;
        let q1 = chamber(a, -(v1 - v2), vol1, e.port(0), e.port_dot(0), self.p_atm, self.bulk) + p1 * G_COMP * compensation(x1);
        let q2 = chamber(a, -v2, vol2, e.port(1), e.port_dot(1), self.p_atm, self.bulk) + p2 * G_COMP * compensation(x2);
        e.set_flow(0, q1);
        e.set_flow(1, q2);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let x_max = v.param(Self::X_MAX).max(1e-4);
        let (x1, x2) = (v.var(0), v.var(2));
        out[0] = Self::f_in(|i| v.param(i));
        out[1] = x1;
        out[2] = x2;
        out[3] = (x1 / x_max).clamp(0.0, 1.0);
        out[4] = out[3];
        out[5] = ((x1 - x2) / (x_max / 2.0)).clamp(0.0, 1.0);
        out[6] = (x2 / x_max).clamp(0.0, 1.0);
    }
}
