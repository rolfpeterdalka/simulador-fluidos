//! Atuadores rotativos pneumáticos (14.11): motor pneumático e atuador
//! semi-rotativo com batentes e sensores de fim de curso.
//!
//! `M = V/(2π)·(p1 − p2)`, `I·ω̇ = M − M_ext − f·ω`,
//! `ṁ1 = 0,5·V·p/(2π·R·T0)·ω` com a pressão do lado de entrada, `ṁ2 = −ṁ1`.

use crate::constants::{G, R_AIR, T0};
use crate::laws::clamp;
use crate::mech::{Marks, mark_state};
use sf_system::{Domain, Eval, EventCtx, InitCtx, Model, Phase, Scalar, Spec, VarKind, View};
use std::f64::consts::PI;

/// ṁ que entra pelo conector A (sai por B) com rotação ω.
fn mass_through<S: Scalar>(vol: f64, pa: S, pb: S, w: S) -> S {
    let p_in = if w.value() >= 0.0 { pa } else { pb };
    p_in * w * (0.5 * vol / (2.0 * PI * R_AIR * T0))
}

/// Motor pneumático: estado ω.
pub struct AirMotor {
    /// Padrões da classe: deslocamento (m³) e atrito (N·m·s/rad).
    pub displacement: f64,
    pub friction: f64,
}

impl Model for AirMotor {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("A", Domain::Pneumatic)
            .port("B", Domain::Pneumatic)
            .state("w", VarKind::AngularSpeed)
            .param("M_ext", 0.0)
            .param("displacement", self.displacement)
            .param("f", self.friction)
            .param("I", 1e-4)
            .output("rpm")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (pa, pb, w) = (e.port(0), e.port(1), e.var(0));
        let (m_ext, vol, f, inertia) = (e.param(0), e.param(1), e.param(2), e.param(3).max(1e-9));
        let torque = (pa - pb) * (vol / (2.0 * PI)) - m_ext - w * f;
        e.set_res(0, e.var_dot(0) * inertia - torque);
        let m = mass_through(vol, pa, pb, w);
        e.set_flow(0, m);
        e.set_flow(1, -m);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = v.var(0);
    }
}

const FREE: f64 = 0.0;
const STOP0: f64 = 2.0;
const STOP_MAX: f64 = 3.0;
const DX: f64 = 1e-9;
/// Torque mínimo para sair de um batente (N·m).
const TORQUE_EPS: f64 = 1e-6;
/// Meia largura mínima das faixas dos sensores angulares: 0,5° (Modelo proposto, como 10.3).
pub const MIN_HALF_BAND_ANGLE: f64 = 0.5 * PI / 180.0;

/// Atuador semi-rotativo: estados φ e ω, batentes em 0 e xMax (14.10),
/// sensores nas faixas [xk1, xk2]. Variante 2 (D127): deslocamento pelo
/// torque a 6 bar, `V = 2π·M_6bar/0,6 MPa`, três sensores e massa m_ext no
/// braço r; com eixo horizontal, a gravidade dá `−m·g·r·cos(θ0 + φ)`, com
/// θ0 pela posição da massa em φ = 0 (direita 0, em cima 90°, esquerda
/// 180°, embaixo 270°), e a inércia soma m·r².
pub struct SemiRotary {
    pub v2: bool,
    /// Versão hidráulica (15.14, D133): conectores hidráulicos e vazão
    /// `q = V/(2π)·ω`.
    pub hydraulic: bool,
}

impl SemiRotary {
    const M_EXT: usize = 0;
    const X_MAX: usize = 1;
    const X_START: usize = 2;
    const VOL: usize = 3;
    const F: usize = 4;
    const I: usize = 5;
    // Variante 2.
    const AXIS: usize = 6;
    const MASS_POS: usize = 7;
    const MASS: usize = 8;
    const R: usize = 9;

    fn n_marks(&self) -> usize {
        if self.v2 { 3 } else { 2 }
    }

    fn first_mark(&self) -> usize {
        if self.v2 { 10 } else { 6 }
    }

    fn motion(&self) -> usize {
        self.n_marks()
    }

    fn marks(&self, v: &impl Fn(usize) -> f64) -> Marks {
        let first = self.first_mark();
        Marks::from_params(self.n_marks(), |k, j| v(first + 2 * k + j), MIN_HALF_BAND_ANGLE)
    }

    fn displacement(&self, p: &impl Fn(usize) -> f64) -> f64 {
        if self.v2 { 2.0 * PI * p(Self::VOL) / 6e5 } else { p(Self::VOL) }
    }

    fn inertia(&self, p: &impl Fn(usize) -> f64) -> f64 {
        let extra = if self.v2 { p(Self::MASS).max(0.0) * p(Self::R).powi(2) } else { 0.0 };
        (p(Self::I) + extra).max(1e-9)
    }

    /// Torque da gravidade sobre a massa do braço (variante 2, eixo horizontal).
    fn gravity<S: Scalar>(&self, p: &impl Fn(usize) -> f64, phi: S) -> S {
        if !self.v2 || p(Self::AXIS).round() == 6.0 {
            return S::cst(0.0);
        }
        let theta0 = match p(Self::MASS_POS).round() as i32 {
            2 => 0.0,
            3 => 0.5 * PI,
            4 => 1.5 * PI,
            _ => PI,
        };
        (phi + theta0).cos() * (-p(Self::MASS).max(0.0) * G * p(Self::R))
    }

    fn torque(&self, p: &impl Fn(usize) -> f64, pa: f64, pb: f64, phi: f64) -> f64 {
        (pa - pb) * self.displacement(p) / (2.0 * PI) - p(Self::M_EXT) + self.gravity(p, phi)
    }
}

impl Model for SemiRotary {
    fn spec(&self) -> Spec {
        let d = if self.hydraulic { Domain::Hydraulic } else { Domain::Pneumatic };
        let mut s = Spec::new().port("A", d).port("B", d);
        for k in 0..self.n_marks() {
            s = s.signal_out(format!("S{}", k + 1), k);
        }
        s = s.state("phi", VarKind::Angle).state("w", VarKind::AngularSpeed).param("M_ext", 0.0).param("xMax", PI).param("xStart", 0.0);
        s = if self.v2 {
            s.param("M_6bar", 2.0)
                .param("f", 0.1)
                .param("I", 1e-4)
                .param("axisOrientation", 5.0)
                .param("massPosition", 1.0)
                .param("m_ext", 0.0)
                .param("r", 0.01)
        } else {
            s.param("vol", 1e-4).param("f", 0.1).param("I", 1e-4)
        };
        let ends: [(f64, f64); 3] = [(0.0, 0.0), (PI, PI), (-PI / 180.0, -PI / 180.0)];
        for (k, (a, b)) in ends.iter().take(self.n_marks()).enumerate() {
            s = s.param(format!("x{}1", k + 1), *a).param(format!("x{}2", k + 1), *b);
        }
        for k in 0..self.n_marks() {
            s = s.mode(format!("s{}", k + 1));
        }
        s.mode("motion").roots(4 + 2 * self.n_marks()).phase(Phase::Mechanical).output("PIC_x").output("x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (pa, pb, phi, w) = (e.port(0), e.port(1), e.var(0), e.var(1));
        let p = |i| e.param(i);
        let vol = self.displacement(&p);
        let inertia = self.inertia(&p);
        let gravity = self.gravity(&p, phi);
        let (m_ext, f) = (p(Self::M_EXT), p(Self::F));
        e.set_res(0, e.var_dot(0) - w);
        let accel = e.var_dot(1) * inertia;
        if e.mode(self.motion()) == FREE {
            let torque = (pa - pb) * (vol / (2.0 * PI)) - m_ext + gravity - w * f;
            e.set_res(1, accel - torque);
        } else {
            e.set_res(1, accel);
        }
        let m = if self.hydraulic { w * (vol / (2.0 * PI)) } else { mass_through(vol, pa, pb, w) };
        e.set_flow(0, m);
        e.set_flow(1, -m);
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        let x_max = c.param(Self::X_MAX).max(1e-6);
        let x0 = c.param(Self::X_START).clamp(0.0, x_max);
        c.set_var(0, x0);
        c.set_var(1, 0.0);
        let motion = if x0 <= 0.0 {
            STOP0
        } else if x0 >= x_max {
            STOP_MAX
        } else {
            FREE
        };
        c.set_mode(self.motion(), motion);
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        let p = |i| v.param(i);
        let (phi, motion) = (v.var(0), v.mode(self.motion()));
        let x_max = p(Self::X_MAX);
        let torque = self.torque(&p, v.port(0), v.port(1), phi);
        let free = motion == FREE;
        g[0] = if free { phi + DX } else { 1.0 };
        g[1] = if free { x_max - phi + DX } else { 1.0 };
        // Folga pequena: o torque que parte de zero ainda cruza a raiz.
        g[2] = if motion == STOP0 { torque - TORQUE_EPS } else { -1.0 };
        g[3] = if motion == STOP_MAX { -torque - TORQUE_EPS } else { -1.0 };
        self.marks(&p).roots(phi, &mut g[4..4 + 2 * self.n_marks()]);
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let p = |i| c.param(i);
        let (phi, w) = (c.var(0), c.var(1));
        let x_max = p(Self::X_MAX);
        let torque = self.torque(&p, c.port(0), c.port(1), phi);
        let marks = self.marks(&p);
        let motion = c.mode(self.motion());
        if motion == FREE {
            if phi < 0.0 || (phi <= 0.0 && w < 0.0) {
                c.set_mode(self.motion(), STOP0);
                c.reset_var(0, 0.0);
                c.reset_var(1, 0.0);
                c.state_changed();
            } else if phi > x_max || (phi >= x_max && w > 0.0) {
                c.set_mode(self.motion(), STOP_MAX);
                c.reset_var(0, x_max);
                c.reset_var(1, 0.0);
                c.state_changed();
            }
        } else if (motion == STOP0 && torque > TORQUE_EPS) || (motion == STOP_MAX && torque < -TORQUE_EPS) {
            c.set_mode(self.motion(), FREE);
        }
        for k in 0..self.n_marks() {
            let new = mark_state(&marks, k, phi, c.mode(k));
            if new != c.mode(k) {
                c.set_mode(k, new);
                c.state_changed();
            }
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = v.var(0) / v.param(Self::X_MAX).max(1e-6);
        out[1] = v.var(0);
    }
}

/// Motor pneumático com exaustão intermediária (14.11, D127): característica
/// linear de torque pelo ponto nominal (p_N, n_N, M_N) e pela rotação em
/// vazio n0 = (n0/n_N)·n_N: `M_s = M_N·k/(k − 1)`, `V = 2π·M_s/p_N`,
/// `f = M_s/(k·ω_N)`. O ar que entra pelo lado pressurizado sai metade pela
/// exaustão EX e metade pelo outro conector (a parte de EX cai a zero quando
/// EX chega à pressão de entrada). Carga: passiva (`M_ext·tanh(ω/0,5)`,
/// contra o movimento) ou ativa (constante); o modo velocidade, sem grandeza
/// de velocidade entre os parâmetros, vale como ativo. S dá
/// `pulsesPerRevolution` pulsos por volta (meio período ligado).
pub struct MidExhaustMotor;

impl MidExhaustMotor {
    const M_EXT: usize = 0;
    const KIND: usize = 1;
    const I: usize = 2;
    const PPR: usize = 3;
    const P_N: usize = 4;
    const W_N: usize = 5;
    const M_N: usize = 6;
    const K0: usize = 7;

    /// (deslocamento, atrito viscoso) da característica nominal.
    fn characteristic(p: &impl Fn(usize) -> f64) -> (f64, f64) {
        let k = p(Self::K0).max(1.01);
        let m_s = p(Self::M_N).max(0.0) * k / (k - 1.0);
        (2.0 * PI * m_s / p(Self::P_N).max(1e3), m_s / (k * p(Self::W_N).max(1e-3)))
    }

    fn load<S: Scalar>(p: &impl Fn(usize) -> f64, w: S) -> S {
        if p(Self::KIND).round() == 1.0 { (w * 2.0).tanh() * p(Self::M_EXT) } else { S::cst(p(Self::M_EXT)) }
    }
}

impl Model for MidExhaustMotor {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("A", Domain::Pneumatic)
            .port("B", Domain::Pneumatic)
            .port("EX", Domain::Pneumatic)
            .signal_out("S", 0)
            .state("phi", VarKind::Angle)
            .state("w", VarKind::AngularSpeed)
            .param("M_ext", 0.0)
            .param("torqueType", 1.0)
            .param("I", 0.002)
            .param("pulsesPerRevolution", 1.0)
            .param("p_N", 3e5)
            .param("rpm_N", 975.0 * PI / 30.0)
            .param("M_N", 0.62)
            .param("n0_nN", 2.0)
            .mode("pulse")
            .roots(1)
            .phase(Phase::Mechanical)
            .output("rpm")
            .output("M_ext_act")
            .output("PIC_phi")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (pa, pb, pex, w) = (e.port(0), e.port(1), e.port(2), e.var(1));
        let p = |i| e.param(i);
        let (vol, f) = Self::characteristic(&p);
        let load = Self::load(&p, w);
        let inertia = p(Self::I).max(1e-9);
        e.set_res(0, e.var_dot(0) - w);
        e.set_res(1, e.var_dot(1) * inertia - ((pa - pb) * (vol / (2.0 * PI)) - load - w * f));
        let m = mass_through(vol, pa, pb, w);
        let p_in = if w.value() >= 0.0 { pa } else { pb };
        let share = clamp((p_in - pex) * 1e-4, 0.0, 1.0) * 0.5;
        let ex = m.abs() * share;
        // m > 0: entra por A; sai por B e EX. m < 0: entra por B; sai por A e EX.
        if w.value() >= 0.0 {
            e.set_flow(0, m);
            e.set_flow(1, -(m - ex));
        } else {
            e.set_flow(0, m + ex);
            e.set_flow(1, -m);
        }
        e.set_flow(2, -ex);
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_var(0, 0.0);
        c.set_var(1, 0.0);
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        g[0] = (v.var(0) * v.param(Self::PPR).round()).sin();
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let n = c.param(Self::PPR).round();
        let on = if n >= 1.0 && (c.var(0) * n).sin() > 0.0 { 1.0 } else { 0.0 };
        if on != c.mode(0) {
            c.set_mode(0, on);
            c.state_changed();
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let p = |i| v.param(i);
        out[0] = v.var(1);
        out[1] = Self::load(&p, v.var(1));
        out[2] = v.var(0);
    }
}
