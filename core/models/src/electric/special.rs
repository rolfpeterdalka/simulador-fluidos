//! Resistores especiais e grupos (16.3, 16.5): LDR, termistores (linear,
//! Steinhart-Hart e PTC), VDR, sensor de massa de ar de filme quente, sensor
//! de pressão resistivo, transformador, pessoa, potenciômetro duplo, grupos
//! de lâmpada com LDR ou fotodiodo, lâmpada de dois filamentos e indicador
//! intermitente.

use super::{G_OPEN, R_CLOSED, exp_lim};
use crate::fault::{self, ERROR_MODE};
use sf_system::{Domain, Eval, EventCtx, InitCtx, Model, Phase, Scalar, Spec, VarKind, View};

/// Zero absoluto em °C.
pub const KELVIN: f64 = 273.15;

/// Corrente de um resistor de duas pontas com a condutância dada.
fn two_pole<S: Scalar>(e: &mut Eval<'_, S>, p: usize, n: usize, i: S) {
    e.set_flow(p, i);
    e.set_flow(n, -i);
}

/// Os `n` primeiros parâmetros copiados (para ler sem prender o contexto).
fn params<const N: usize, S: Copy>(e: &Eval<'_, S>, n: usize) -> [f64; N] {
    let mut out = [0.0; N];
    for (k, o) in out.iter_mut().enumerate().take(n) {
        *o = e.param(k);
    }
    out
}

/// Resistência entre dois limites pela fração `x` (0 a 1), interpolada em
/// escala logarítmica: `R = R0·(R1/R0)^x`.
pub fn log_between(r0: f64, r1: f64, x: f64) -> f64 {
    let (r0, r1) = (r0.max(1e-9), r1.max(1e-9));
    r0 * (r1 / r0).powf(x.clamp(0.0, 1.0))
}

/// Resistor dependente da luz (16.3, Modelo proposto):
/// `R = R_max·(R_min/R_max)^I`, com a intensidade I de 0 a 1.
pub struct Ldr;

impl Ldr {
    fn r(p: impl Fn(usize) -> f64) -> f64 {
        log_between(p(2), p(1), p(0))
    }
}

impl Model for Ldr {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("p", Domain::Electric)
            .port("n", Domain::Electric)
            .param("lightIntensity", 0.0)
            .param("R_min", 183.0)
            .param("R_max", 34_324.0)
            .output("v")
            .output("i")
            .output("lossPower")
            .output("R")
            .output("indicatorHalo")
            .output("PIC_Halo")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let i = (e.port(0) - e.port(1)) / Self::r(|k| e.param(k));
        two_pole(e, 0, 1, i);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let r = Self::r(|k| v.param(k));
        let u = v.port(0) - v.port(1);
        let light = v.param(0).clamp(0.0, 1.0);
        out.copy_from_slice(&[u, u / r, u * u / r, r, light, light]);
    }
}

/// Termistor de modelo linear (16.3): `R = R_ref·(1 + α·(T − T_ref))` (no
/// mínimo 1 % de R_ref) e `C_th·dT/dt = u·i − G·(T − T_amb)`, com a
/// temperatura ambiente da página.
pub struct LinearThermistor {
    pub ambient: f64,
}

impl LinearThermistor {
    fn r<S: Scalar>(t: S, p: impl Fn(usize) -> f64) -> S {
        ((t - p(4)) * p(1) + 1.0).max(S::cst(0.01)) * p(0).max(1e-9)
    }
}

impl Model for LinearThermistor {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("p", Domain::Electric)
            .port("n", Domain::Electric)
            .state("T", VarKind::Temperature)
            .param("R_ref", 5208.0)
            .param("alpha", -0.007)
            .param("C", 0.01)
            .param("G", 0.01)
            .param("T_ref", 296.15)
            .output("Q_env")
            .output("R")
            .output("v")
            .output("i")
            .output("lossPower")
            .output("T")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let u = e.port(0) - e.port(1);
        let t = e.var(0);
        let i = u / Self::r(t, |k| e.param(k));
        two_pole(e, 0, 1, i);
        e.set_res(0, e.var_dot(0) * e.param(2).max(1e-9) - (u * i - (t - self.ambient) * e.param(3)));
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_var(0, self.ambient);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let t = v.var(0);
        let r = Self::r(t, |k| v.param(k));
        let u = v.port(0) - v.port(1);
        out.copy_from_slice(&[(t - self.ambient) * v.param(3), r, u, u / r, u * u / r, t]);
    }
}

/// Coeficientes de Steinhart-Hart `1/T = a + b·ln R + c·(ln R)² + d·(ln R)³`
/// pelos quatro pontos (T em K), por eliminação de Gauss com pivô parcial.
pub fn steinhart_hart(points: [(f64, f64); 4]) -> [f64; 4] {
    let mut m = [[0.0; 5]; 4];
    for (row, (t, r)) in m.iter_mut().zip(points) {
        let x = r.max(1e-9).ln();
        *row = [1.0, x, x * x, x * x * x, 1.0 / t];
    }
    for col in 0..4 {
        let pivot = (col..4).max_by(|&a, &b| m[a][col].abs().total_cmp(&m[b][col].abs())).unwrap();
        m.swap(col, pivot);
        for row in 0..4 {
            if row != col {
                let f = m[row][col] / m[col][col];
                for k in col..5 {
                    m[row][k] -= f * m[col][k];
                }
            }
        }
    }
    [0, 1, 2, 3].map(|k| m[k][4] / m[k][k])
}

/// Resistência de Steinhart-Hart na temperatura `t` (K), pelo ln R entre
/// 10⁻³ e 10¹⁰ Ω (bisseção; a curva é monótona nos termistores reais).
pub fn steinhart_r(c: [f64; 4], t: f64) -> f64 {
    let f = |x: f64| c[0] + c[1] * x + c[2] * x * x + c[3] * x * x * x - 1.0 / t;
    let (mut lo, mut hi) = ((1e-3f64).ln(), (1e10f64).ln());
    let rising = f(hi) > f(lo);
    for _ in 0..200 {
        let mid = 0.5 * (lo + hi);
        if (f(mid) > 0.0) == rising {
            hi = mid;
        } else {
            lo = mid;
        }
    }
    (0.5 * (lo + hi)).exp()
}

/// Termistor de característica não linear (16.3): NTC de Steinhart-Hart
/// pelos pontos (−40, 0, 20, 120 °C; R1 a R4) ou PTC pelos pontos (T_0,
/// R_0), (T_C, R_C) e (T_1, R_1), com ln R linear em T entre eles e fora
/// deles (Modelo proposto). Aquecimento próprio:
/// `τ·δ·dT/dt = u·i − δ·(T − T_env)`; `T_env` ajustável na simulação.
pub struct Thermistor {
    pub ptc: bool,
}

/// Temperaturas dos pontos do NTC (16.3).
const NTC_POINTS: [f64; 4] = [-40.0 + KELVIN, KELVIN, 20.0 + KELVIN, 120.0 + KELVIN];
/// Escala do símbolo (faixa de `T_env`).
const SCALE: (f64, f64) = (-40.0 + KELVIN, 140.0 + KELVIN);

impl Thermistor {
    /// ln R na temperatura `t` (variável algébrica `x` do NTC).
    fn ptc_ln_r<S: Scalar>(t: S, p: impl Fn(usize) -> f64) -> S {
        let pts = [(p(1), p(2)), (p(3), p(4)), (p(5), p(6))];
        let k = if t.value() < pts[1].0 { 0 } else { 1 };
        let ((t0, r0), (t1, r1)) = (pts[k], pts[k + 1]);
        let slope = (r1.max(1e-9).ln() - r0.max(1e-9).ln()) / (t1 - t0).abs().max(1e-6) * (t1 - t0).signum();
        (t - t0) * slope + r0.max(1e-9).ln()
    }

    fn coefficients(p: impl Fn(usize) -> f64) -> [f64; 4] {
        steinhart_hart([0, 1, 2, 3].map(|k| (NTC_POINTS[k], p(1 + k))))
    }

    fn tau_delta(&self, p: impl Fn(usize) -> f64) -> (f64, f64) {
        if self.ptc { (p(7), p(8)) } else { (p(5), p(6)) }
    }

    /// Resistência (o NTC pela variável x = ln R).
    fn r<S: Scalar>(&self, t: S, x: S, p: impl Fn(usize) -> f64) -> S {
        (if self.ptc { Self::ptc_ln_r(t, p) } else { x }).min(S::cst(23.0)).exp()
    }
}

impl Model for Thermistor {
    fn spec(&self) -> Spec {
        let s =
            Spec::new().port("p", Domain::Electric).port("n", Domain::Electric).state("T", VarKind::Temperature).algebraic("lnR", VarKind::Generic);
        let s = s.param("T_env", 295.15);
        let s = if self.ptc {
            s.param("T_0", 233.15)
                .param("R_0", 105.0)
                .param("T_C", 293.15)
                .param("R_C", 63.0)
                .param("T_1", 353.15)
                .param("R_1", 22_000.0)
                .param("tau", 5.0)
                .param("delta", 0.00075)
        } else {
            s.param("R1", 147_560.0).param("R2", 15_040.0).param("R3", 5855.0).param("R4", 187.9).param("tau", 15.0).param("delta", 0.0156)
        };
        s.output("T_env2").output("T").output("R").output("U").output("I").output("P").output("showScale").output("PIC_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let pv: [f64; 9] = params(e, if self.ptc { 9 } else { 7 });
        let p = |k: usize| pv[k];
        let (t, x) = (e.var(0), e.var(1));
        if self.ptc {
            e.set_res(1, x - Self::ptc_ln_r(t, p));
        } else {
            let c = Self::coefficients(p);
            e.set_res(1, x * c[1] + x * x * c[2] + x * x * x * c[3] + c[0] - S::cst(1.0) / t);
        }
        let u = e.port(0) - e.port(1);
        let i = u / self.r(t, x, p);
        two_pole(e, 0, 1, i);
        let (tau, delta) = self.tau_delta(p);
        let delta = delta.max(1e-9);
        e.set_res(0, e.var_dot(0) * (tau.max(1e-6) * delta) - (u * i - (t - e.param(0)) * delta));
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        let t = c.param(0);
        c.set_var(0, t);
        let p = |k| c.param(k);
        let x = if self.ptc { Self::ptc_ln_r(t, p) } else { steinhart_r(Self::coefficients(p), t).ln() };
        c.set_var(1, x);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let t = v.var(0);
        let r = self.r(t, v.var(1), |k| v.param(k));
        let u = v.port(0) - v.port(1);
        let scale = ((v.param(0) - SCALE.0) / (SCALE.1 - SCALE.0)).clamp(0.0, 1.0);
        out.copy_from_slice(&[v.param(0), t, r, u, u / r, u * u / r, 1.0, scale]);
    }
}

/// Resistor dependente de tensão (16.3): lei do varistor `u = C·i^β`, ou
/// `i = sinal(u)·(|u|/C)^(1/β)` (o Modelo proposto i = k·u·|u|^(α−1) com
/// α = 1/β e os parâmetros da classe), com reta acima de 10⁴ A e a
/// condutância mínima em paralelo.
pub struct Vdr;

/// Corrente a partir da qual a lei do varistor continua em reta.
const VDR_I_LIM: f64 = 1e4;

impl Vdr {
    fn current<S: Scalar>(u: S, p: impl Fn(usize) -> f64) -> S {
        let (beta, c) = (p(0).max(1e-3), p(1).max(1e-9));
        let a = u.abs() / c;
        let law = if a.value() < 1e-12 { S::cst(0.0) } else { exp_lim(a.ln() / beta, VDR_I_LIM.ln()) };
        let sign = if u.value() < 0.0 { -1.0 } else { 1.0 };
        law * sign + u * G_OPEN
    }
}

impl Model for Vdr {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("p", Domain::Electric)
            .port("n", Domain::Electric)
            .param("beta", 0.049_469_338_327_212_21)
            .param("C", 26.951_295_678_755_116)
            .output("R")
            .output("v")
            .output("i")
            .output("lossPower")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let i = Self::current(e.port(0) - e.port(1), |k| e.param(k));
        two_pole(e, 0, 1, i);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let u = v.port(0) - v.port(1);
        let i = Self::current(u, |k| v.param(k));
        let r = if i.abs() > 0.0 { u / i } else { 1.0 / G_OPEN };
        out.copy_from_slice(&[r, u, i, u * i]);
    }
}

/// Sensor de massa de ar de filme quente (Modelo proposto): filme de platina
/// `R = 100 Ω·(1 + 0,0039·(T − T_amb))`, aquecido pela própria corrente e
/// resfriado pelo ar: `C·dT/dt = u·i − G·(1 + 20·√fluxo)·(T − T_amb)`, com
/// C = 2 mJ/K e G = 2 mW/K.
pub struct HotFilm {
    pub ambient: f64,
}

const HFM_R0: f64 = 100.0;
const HFM_ALPHA: f64 = 0.0039;
const HFM_C: f64 = 0.002;
const HFM_G: f64 = 0.002;

impl HotFilm {
    fn r<S: Scalar>(&self, t: S) -> S {
        ((t - self.ambient) * HFM_ALPHA + 1.0).max(S::cst(0.1)) * HFM_R0
    }
}

impl Model for HotFilm {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("p", Domain::Electric)
            .port("n", Domain::Electric)
            .state("T", VarKind::Temperature)
            .param("airflow", 0.0)
            .output("T")
            .output("R")
            .output("U")
            .output("I")
            .output("P")
            .output("showSimLayers")
            .output("PIC_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let u = e.port(0) - e.port(1);
        let t = e.var(0);
        let i = u / self.r(t);
        two_pole(e, 0, 1, i);
        let g = HFM_G * (1.0 + 20.0 * e.param(0).clamp(0.0, 1.0).sqrt());
        e.set_res(0, e.var_dot(0) * HFM_C - (u * i - (t - self.ambient) * g));
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_var(0, self.ambient);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let t = v.var(0);
        let r = self.r(t);
        let u = v.port(0) - v.port(1);
        out.copy_from_slice(&[t, r, u, u / r, u * u / r, 1.0, v.param(0).clamp(0.0, 1.0)]);
    }
}

/// Sensor de pressão resistivo (Modelo proposto): a força F sobre a área A
/// dá a pressão; a resistência vai de R1 (F_min) a R2 (F_max) em escala
/// logarítmica.
pub struct ForceSensor;

impl ForceSensor {
    /// Fração da força na faixa.
    fn x(p: impl Fn(usize) -> f64) -> f64 {
        ((p(0) - p(1)) / (p(2) - p(1)).max(1e-9)).clamp(0.0, 1.0)
    }

    fn r(p: impl Fn(usize) -> f64 + Copy) -> f64 {
        log_between(p(3), p(4), Self::x(p))
    }
}

impl Model for ForceSensor {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("p", Domain::Electric)
            .port("n", Domain::Electric)
            .param("F", 0.0)
            .param("F_min", 0.0)
            .param("F_max", 1.0)
            .param("R1", 900_000.0)
            .param("R2", 11_100.0)
            .param("A", 2.5e-5)
            .output("p_out")
            .output("R")
            .output("U")
            .output("I")
            .output("P")
            .output("showSimLayers")
            .output("PIC_y")
            .output("PIC_ys")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let i = (e.port(0) - e.port(1)) / Self::r(|k| e.param(k));
        two_pole(e, 0, 1, i);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let p = |k| v.param(k);
        let r = Self::r(p);
        let u = v.port(0) - v.port(1);
        let x = Self::x(p);
        out.copy_from_slice(&[p(0) / p(5).max(1e-12), r, u, u / r, u * u / r, 1.0, x, x]);
    }
}

/// Transformador (16.3, Modelo proposto): dois enrolamentos acoplados,
/// `L2 = L1·(n2/n1)²`, `M = k·√(L1·L2)` (k até 0,9999), resistências R1 e R2:
/// `u1 = R1·i1 + L1·di1/dt + M·di2/dt`, `u2 = R2·i2 + M·di1/dt + L2·di2/dt`.
/// A classe com PE não tem resistências (1 mΩ) e o PE fica sem corrente.
pub struct Transformer {
    pub pe: bool,
}

impl Transformer {
    /// (L1, L2, M, R1, R2)
    fn data(&self, p: impl Fn(usize) -> f64) -> (f64, f64, f64, f64, f64) {
        let l1 = p(0).max(1e-9);
        let ratio = p(2).max(1e-9) / p(1).max(1e-9);
        let l2 = l1 * ratio * ratio;
        let m = p(3).clamp(0.0, 0.9999) * (l1 * l2).sqrt();
        let (r1, r2) = if self.pe { (R_CLOSED, R_CLOSED) } else { (p(4).max(1e-9), p(5).max(1e-9)) };
        (l1, l2, m, r1, r2)
    }
}

impl Model for Transformer {
    fn spec(&self) -> Spec {
        let mut s = Spec::new().port("p1", Domain::Electric).port("n1", Domain::Electric).port("p2", Domain::Electric).port("n2", Domain::Electric);
        if self.pe {
            s = s.port("PE", Domain::Electric);
        }
        s = s.state("i1", VarKind::Current).state("i2", VarKind::Current).param("L1", 0.595).param("nc1", 600.0).param("nc2", 200.0).param("k", 0.9);
        if !self.pe {
            s = s.param("R1", 0.01).param("R2", 0.01);
        }
        s.output("v1").output("v2").output("i1").output("i2")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (l1, l2, m, r1, r2) = self.data(|k| e.param(k));
        let (i1, i2) = (e.var(0), e.var(1));
        let (d1, d2) = (e.var_dot(0), e.var_dot(1));
        e.set_res(0, i1 * r1 + d1 * l1 + d2 * m - (e.port(0) - e.port(1)));
        e.set_res(1, i2 * r2 + d1 * m + d2 * l2 - (e.port(2) - e.port(3)));
        two_pole(e, 0, 1, i1);
        two_pole(e, 2, 3, i2);
        if self.pe {
            e.set_flow(4, S::cst(0.0));
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out.copy_from_slice(&[v.port(0) - v.port(1), v.port(2) - v.port(3), v.var(0), v.var(1)]);
    }
}

/// Pessoa (16.5, Modelo proposto): quatro membros de 500 Ω até o tronco
/// (1000 Ω entre duas pontas quaisquer). Saídas: a corrente pelo corpo (a
/// que entra pelos membros) e o nível de perigo pelo valor eficaz (filtro de
/// 20 ms): 0 nada, 1 perceptível, 2 não se consegue soltar, 3 risco de
/// fibrilação; limites em AC 0,5, 10 e 30 mA, em DC 2, 25 e 140 mA.
pub struct Human;

const LIMB: f64 = 500.0;
const T_BODY: f64 = 0.02;
const AC_LIMITS: [f64; 3] = [0.5e-3, 10e-3, 30e-3];
const DC_LIMITS: [f64; 3] = [2e-3, 25e-3, 140e-3];

impl Human {
    /// Corrente que entra pelo membro k, com o tronco no potencial `body`.
    fn body<S: Scalar>(x: [S; 4]) -> S {
        (x[0] + x[1] + x[2] + x[3]) * 0.25
    }

    fn through(x: [f64; 4]) -> f64 {
        let b = Self::body(x);
        x.iter().map(|&v| ((v - b) / LIMB).max(0.0)).sum()
    }
}

impl Model for Human {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("AL", Domain::Electric)
            .port("AR", Domain::Electric)
            .port("LL", Domain::Electric)
            .port("LR", Domain::Electric)
            .state("ms", VarKind::Generic)
            .param("use_AC_limits", 1.0)
            .output("i")
            .output("color")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let x = [e.port(0), e.port(1), e.port(2), e.port(3)];
        let b = Self::body(x);
        let mut through = S::cst(0.0);
        for (k, v) in x.into_iter().enumerate() {
            let i = (v - b) / LIMB;
            e.set_flow(k, i);
            through += i.max(S::cst(0.0));
        }
        e.set_res(0, e.var_dot(0) * T_BODY - (through * through - e.var(0)));
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let i = Self::through([v.port(0), v.port(1), v.port(2), v.port(3)]);
        let rms = v.var(0).max(0.0).sqrt();
        let limits = if v.param(0) != 0.0 { AC_LIMITS } else { DC_LIMITS };
        out[0] = i;
        out[1] = limits.iter().filter(|&&l| rms >= l).count() as f64;
    }
}

/// Potenciômetro duplo (16.3): dois potenciômetros com o mesmo cursor.
pub struct DoublePotentiometer;

impl DoublePotentiometer {
    fn halves(s: f64, r: f64, r_min: f64) -> (f64, f64) {
        let s = s.clamp(0.0, 1.0);
        let (r, r_min) = (r.max(0.0), r_min.max(1e-9));
        ((s * r).max(r_min), ((1.0 - s) * r).max(r_min))
    }
}

impl Model for DoublePotentiometer {
    fn spec(&self) -> Spec {
        let mut s = Spec::new();
        for port in ["p1", "n1", "d1", "p2", "n2", "d2"] {
            s = s.port(port, Domain::Electric);
        }
        s.param("position", 0.0).param("R1", 1000.0).param("R1min", 1e-6).param("R2", 1000.0).param("R2min", 1e-6).output("PIC_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let s = e.param(0);
        for (k, (r, r_min)) in [(e.param(1), e.param(2)), (e.param(3), e.param(4))].into_iter().enumerate() {
            let (r1, r2) = Self::halves(s, r, r_min);
            let (p, n, d) = (3 * k, 3 * k + 1, 3 * k + 2);
            let i1 = (e.port(p) - e.port(d)) / r1;
            let i2 = (e.port(d) - e.port(n)) / r2;
            e.set_flow(p, i1);
            e.set_flow(n, -i2);
            e.set_flow(d, i2 - i1);
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = v.param(0).clamp(0.0, 1.0);
    }
}

/// Filamento de lâmpada (16.3): `R_quente = U_N²/P_N`,
/// `τ·dθ/dt = min(P/P_N, 1,5) − θ` (τ = 50 ms),
/// `R = R_quente·(r + (1 − r)·min(θ, 1))`, brilho `min(θ, 1)`; no modelo
/// simples, resistência constante e brilho pela potência.
#[derive(Clone, Copy)]
pub struct Filament {
    pub u_n: f64,
    pub p_n: f64,
    pub ratio: f64,
    pub thermal: bool,
}

const TAU_FILAMENT: f64 = 0.05;

impl Filament {
    fn r_hot(&self) -> f64 {
        (self.u_n * self.u_n / self.p_n.max(1e-9)).max(1e-6)
    }

    pub fn r<S: Scalar>(&self, theta: S) -> S {
        if self.thermal {
            let r = self.ratio.clamp(1e-3, 1.0);
            (theta.min(S::cst(1.0)).max(S::cst(0.0)) * (1.0 - r) + r) * self.r_hot()
        } else {
            S::cst(self.r_hot())
        }
    }

    /// Resíduo do estado θ com a potência no filamento.
    pub fn theta_res<S: Scalar>(&self, theta: S, theta_dot: S, power: S) -> S {
        theta_dot * TAU_FILAMENT - ((power / self.p_n.max(1e-9)).min(S::cst(1.5)) - theta)
    }

    pub fn brightness(&self, theta: f64, power: f64) -> f64 {
        if self.thermal { theta.clamp(0.0, 1.0) } else { (power / self.p_n.max(1e-9)).clamp(0.0, 1.0) }
    }
}

/// Grupo de lâmpada com LDR ou fotodiodo (Modelo proposto): lâmpada entre p1
/// e n1; a luz que chega ao sensor (entre p2 e n2) é o brilho vezes
/// `1 − c` (c: anteparo, ajustável na simulação). LDR:
/// `R = R_max·(R_min/R_max)^luz`. Fotodiodo (anodo p2): diodo com corrente
/// de escuro `ID` em paralelo com a fonte `ISC·luz`.
pub struct LampGroup {
    pub photodiode: bool,
}

/// Tensão térmica do fotodiodo (16.6, 20 °C).
const V_T: f64 = 0.02585;

impl LampGroup {
    fn filament(p: impl Fn(usize) -> f64) -> Filament {
        Filament { u_n: p(1), p_n: p(2), ratio: p(3), thermal: true }
    }

    fn light<S: Scalar>(theta: S, p: impl Fn(usize) -> f64) -> S {
        theta.min(S::cst(1.0)).max(S::cst(0.0)) * (1.0 - p(0).clamp(0.0, 1.0))
    }

    fn ldr<S: Scalar>(light: S, p: impl Fn(usize) -> f64) -> S {
        let (r_min, r_max) = (p(4).max(1e-9), p(5).max(1e-9));
        (light * (r_min / r_max).ln()).exp() * r_max
    }
}

impl Model for LampGroup {
    fn spec(&self) -> Spec {
        let s = Spec::new()
            .port("p1", Domain::Electric)
            .port("p2", Domain::Electric)
            .port("n1", Domain::Electric)
            .port("n2", Domain::Electric)
            .state("theta", VarKind::Generic)
            .param("c", 0.0)
            .param("U_N", 12.0)
            .param("P_N", 2.4)
            .param("ratio_c_w", 0.1);
        let s = if self.photodiode { s.param("ID", 1e-9).param("ISC", 1e-5) } else { s.param("R_min", 176.5).param("R_max", 2333.3) };
        let s = s.output("brightness");
        let s = if self.photodiode { s } else { s.output("R_LDR") };
        s.output("showLayers").output("PIC_alpha")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let pv: [f64; 6] = params(e, 6);
        let p = |k: usize| pv[k];
        let f = Self::filament(p);
        let theta = e.var(0);
        let u_lamp = e.port(0) - e.port(2);
        let i_lamp = u_lamp / f.r(theta);
        e.set_res(0, f.theta_res(theta, e.var_dot(0), u_lamp * i_lamp));
        two_pole(e, 0, 2, i_lamp);
        let light = Self::light(theta, p);
        let u = e.port(1) - e.port(3);
        let i = if self.photodiode {
            let x = u / V_T;
            (exp_lim(x, 40.0) - 1.0) * p(4).max(1e-15) - light * p(5) + u * G_OPEN
        } else {
            u / Self::ldr(light, p)
        };
        two_pole(e, 1, 3, i);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let p = |k| v.param(k);
        let theta = v.var(0);
        out[0] = theta.clamp(0.0, 1.0);
        let mut k = 1;
        if !self.photodiode {
            out[1] = Self::ldr(Self::light(theta, p), p);
            k = 2;
        }
        out[k] = 1.0;
        out[k + 1] = p(0).clamp(0.0, 1.0);
    }
}

/// Lâmpada de dois filamentos (Modelo proposto): filamento 1 (`P_N1`) entre p
/// e n, filamento 2 (`P_N2`) entre AI e n, com a mesma tensão nominal.
/// `modelType` 0 é o modelo simples. Falhas: 1 e 2 filamento queimado, 3 e 4
/// potência errada (`P_N_err1`, `P_N_err2`), 5 e 6 curto-circuito.
pub struct TwoFilamentLamp;

impl TwoFilamentLamp {
    const ERR: usize = 6;

    fn filament(p: impl Fn(usize) -> f64, k: usize) -> Filament {
        let case = fault::case(p(Self::ERR));
        let p_n = if case == 3 + k as u32 { p(Self::ERR + 1 + k) } else { p(2 + k) };
        Filament { u_n: p(1), p_n, ratio: p(4 + k), thermal: p(0).round() != 0.0 }
    }

    /// Corrente e potência no filamento k (0 ou 1) com a tensão u.
    fn current<S: Scalar>(u: S, theta: S, p: impl Fn(usize) -> f64, k: usize) -> (S, S) {
        match fault::case(p(Self::ERR)) {
            c if c == 1 + k as u32 => (u * G_OPEN, S::cst(0.0)),
            c if c == 5 + k as u32 => (u / R_CLOSED, S::cst(0.0)),
            _ => {
                let i = u / Self::filament(p, k).r(theta);
                (i, u * i)
            }
        }
    }
}

impl Model for TwoFilamentLamp {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("p", Domain::Electric)
            .port("n", Domain::Electric)
            .port("AI", Domain::Electric)
            .state("theta1", VarKind::Generic)
            .state("theta2", VarKind::Generic)
            .param("modelType", 2.0)
            .param("U_N", 12.0)
            .param("P_N1", 21.0)
            .param("P_N2", 5.0)
            .param("ratio_c_w1", 0.1)
            .param("ratio_c_w2", 0.1)
            .param(ERROR_MODE, 0.0)
            .param("P_N_err1", 1.0)
            .param("P_N_err2", 1.0)
            .output("brightness1")
            .output("brightness2")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let pv: [f64; 9] = params(e, 9);
        let p = |k: usize| pv[k];
        let mut i_n = S::cst(0.0);
        for (k, port) in [(0, 0), (1, 2)] {
            let theta = e.var(k);
            let (i, power) = Self::current(e.port(port) - e.port(1), theta, p, k);
            e.set_res(k, Self::filament(p, k).theta_res(theta, e.var_dot(k), power));
            e.set_flow(port, i);
            i_n += i;
        }
        e.set_flow(1, -i_n);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let p = |k| v.param(k);
        for (k, port) in [(0, 0), (1, 2)] {
            let theta = v.var(k);
            let (_, power) = Self::current(v.port(port) - v.port(1), theta, p, k);
            out[k] = Self::filament(p, k).brightness(theta, power);
        }
    }
}

/// Indicador intermitente (Modelo proposto): lâmpada `R` de p1 e de p2 para
/// n; com |u| ≥ `vMin` numa das entradas, pisca na frequência `freq`
/// (metade do período acesa, começando acesa).
pub struct BlinkingIndicator;

impl BlinkingIndicator {
    // Modos.
    const ACTIVE: usize = 0;
    const SINCE: usize = 1;
    const LIT: usize = 2;

    fn active(c: &EventCtx<'_>) -> bool {
        let v_min = c.param(2);
        (c.port(0) - c.port(2)).abs() >= v_min || (c.port(1) - c.port(2)).abs() >= v_min
    }

    fn lit(f: f64, since: f64, t: f64) -> bool {
        ((t - since) * 2.0 * f + 1e-9).floor() as i64 % 2 == 0
    }
}

impl Model for BlinkingIndicator {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("p1", Domain::Electric)
            .port("p2", Domain::Electric)
            .port("n", Domain::Electric)
            .param("freq", 1.0)
            .param("R", 200.0)
            .param("vMin", 10.0)
            .mode("active")
            .mode("since")
            .mode("lit")
            .roots(4)
            .phase(Phase::Electrical)
            .time_events()
            .output("mode")
            .output("brightness")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let r = e.param(1).max(1e-6);
        let i1 = (e.port(0) - e.port(2)) / r;
        let i2 = (e.port(1) - e.port(2)) / r;
        e.set_flow(0, i1);
        e.set_flow(1, i2);
        e.set_flow(2, -(i1 + i2));
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        let v_min = v.param(2);
        for k in 0..2 {
            let u = v.port(k) - v.port(2);
            g[2 * k] = u - v_min;
            g[2 * k + 1] = -u - v_min;
        }
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let active = Self::active(c);
        if active && c.mode(Self::ACTIVE) == 0.0 {
            c.set_mode(Self::SINCE, c.t());
        }
        c.set_mode(Self::ACTIVE, if active { 1.0 } else { 0.0 });
        let lit = active && Self::lit(c.param(0).max(1e-6), c.mode(Self::SINCE), c.t());
        if lit != (c.mode(Self::LIT) != 0.0) {
            c.set_mode(Self::LIT, if lit { 1.0 } else { 0.0 });
            c.state_changed();
        }
    }

    fn next_time_event(&self, v: &View<'_>) -> Option<f64> {
        if v.mode(Self::ACTIVE) == 0.0 {
            return None;
        }
        let (f, since) = (v.param(0).max(1e-6), v.mode(Self::SINCE));
        let k = ((v.t() - since) * 2.0 * f + 1e-9).floor() + 1.0;
        Some(since + k / (2.0 * f))
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = v.mode(Self::ACTIVE);
        out[1] = v.mode(Self::LIT);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// 21.11: coeficientes e resistências do NTC sem aquecimento próprio.
    #[test]
    fn ntc_de_steinhart_hart_pelos_quatro_pontos() {
        let pts = [147_560.0, 15_040.0, 5855.0, 187.9];
        let c = steinhart_hart([0, 1, 2, 3].map(|k| (NTC_POINTS[k], pts[k])));
        let close = |a: f64, b: f64, tol: f64| assert!((a / b - 1.0).abs() < tol, "{a} != {b}");
        close(c[0], 1.32873e-3, 1e-5);
        close(c[1], 2.22173e-4, 1e-5);
        close(c[2], 1.60513e-6, 1e-4);
        close(c[3], 5.2598e-8, 1e-4);
        for (t, r) in [(20.0, 5855.0), (22.0, 5359.9), (25.0, 4703.6), (60.0, 1191.8)] {
            close(steinhart_r(c, t + KELVIN), r, 2e-5);
        }
    }

    #[test]
    fn interpolacao_logaritmica() {
        assert!((log_between(34_324.0, 183.0, 0.0) - 34_324.0).abs() < 1e-9);
        assert!((log_between(34_324.0, 183.0, 1.0) - 183.0).abs() < 1e-9);
        assert!((log_between(100.0, 10_000.0, 0.5) - 1000.0).abs() < 1e-9);
    }
}
