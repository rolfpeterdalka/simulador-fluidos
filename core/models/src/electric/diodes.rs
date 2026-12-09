//! Diodos especiais (16.6): Zener, fotodiodo e LED bicolor.

use super::{G_OPEN, exp_lim};
use crate::electric::semiconductor::Diode;
use sf_system::{Domain, Eval, EventCtx, Model, Phase, Scalar, Spec, VarKind, View};

/// Tensão térmica a 20 °C (16.6).
pub const V_T: f64 = 0.02585;
/// Limite do argumento das exponenciais sem resistência série.
const X_LIM: f64 = 40.0;

/// Corrente de uma junção de Shockley `I_s·(exp(u/nV_T) − 1)`.
pub fn junction<S: Scalar>(u: S, n_vt: f64, i_s: f64) -> S {
    (exp_lim(u / n_vt, X_LIM) - 1.0) * i_s
}

/// Diodo Zener (16.6): Shockley no sentido direto (`vRef` a `iRef`,
/// corrente de saturação `Ids`) e ruptura reversa
/// `−Ibv·exp(−(u + Bv)/nV_T)`, que dá `Ibv` em −Bv com resistência
/// dinâmica `nV_T/i`.
pub struct ZenerDiode;

impl ZenerDiode {
    fn current<S: Scalar>(u: S, p: impl Fn(usize) -> f64) -> S {
        let (v_ref, i_ref, i_s, bv, ibv) = (p(0), p(1), p(2).max(1e-30), p(3), p(4));
        let n_vt = Diode::n_vt(v_ref, i_ref, 0.0, i_s);
        let breakdown = exp_lim((-(u + bv)) / n_vt, X_LIM) * ibv;
        junction(u, n_vt, i_s) - breakdown + u * G_OPEN
    }
}

impl Model for ZenerDiode {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("p", Domain::Electric)
            .port("n", Domain::Electric)
            .param("vRef", 0.7)
            .param("iRef", 0.009)
            .param("Ids", 1e-10)
            .param("Bv", 10.0)
            .param("Ibv", 0.015)
            .output("v")
            .output("i")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let i = Self::current(e.port(0) - e.port(1), |k| e.param(k));
        e.set_flow(0, i);
        e.set_flow(1, -i);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let u = v.port(0) - v.port(1);
        out[0] = u;
        out[1] = Self::current(u, |k| v.param(k));
    }
}

/// Fotodiodo (16.6): fonte de corrente proporcional à luz em paralelo com o
/// diodo: `i = ID·(exp(u/V_T) − 1) − ISC·E/E_max`, com a iluminância E
/// (ajustável na simulação) e `iMax` como a iluminância de `ISC`.
pub struct Photodiode;

impl Photodiode {
    fn current<S: Scalar>(u: S, p: impl Fn(usize) -> f64) -> S {
        let light = (p(0) / p(1).max(1e-9)).clamp(0.0, 1.0);
        junction(u, V_T, p(2).max(1e-30)) - light * p(3) + u * G_OPEN
    }
}

impl Model for Photodiode {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("p", Domain::Electric)
            .port("n", Domain::Electric)
            .param("illuminance", 0.0)
            .param("iMax", 100_000.0)
            .param("ID", 1e-9)
            .param("ISC", 2e-6)
            .output("v")
            .output("i")
            .output("indicatorHalo")
            .output("PIC_Halo")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let i = Self::current(e.port(0) - e.port(1), |k| e.param(k));
        e.set_flow(0, i);
        e.set_flow(1, -i);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let u = v.port(0) - v.port(1);
        let light = (v.param(0) / v.param(1).max(1e-9)).clamp(0.0, 1.0);
        out.copy_from_slice(&[u, Self::current(u, |k| v.param(k)), light, light]);
    }
}

/// LED bicolor (Modelo proposto): LED verde de p para n e vermelho de n
/// para p, cada um com a lei do diodo (16.6) e a resistência série `R`;
/// brilho total com 20 mA; cada um danificado (aberto) acima de `P_max`.
pub struct BicolorLed;

const I_LED_FULL: f64 = 0.02;

impl BicolorLed {
    // Parâmetros.
    const P_MAX: usize = 0;
    const R: usize = 1;
    /// Primeiro parâmetro (vRef, iRef, Ids) do verde e do vermelho.
    const LAW: [usize; 2] = [2, 5];

    fn law(p: impl Fn(usize) -> f64, k: usize) -> (f64, f64) {
        let b = Self::LAW[k];
        let i_s = p(b + 2).max(1e-30);
        (Diode::n_vt(p(b), p(b + 1), p(Self::R), i_s), i_s)
    }

    /// Corrente de cada LED no próprio sentido direto.
    fn currents(v: &View<'_>) -> [f64; 2] {
        let u = v.port(0) - v.port(1);
        let r = v.param(Self::R).max(1e-6);
        [0, 1].map(|k| {
            let uk = if k == 0 { u } else { -u };
            if v.mode(k) != 0.0 { 0.0 } else { (uk - v.var(k)) / r }
        })
    }
}

impl Model for BicolorLed {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("p", Domain::Electric)
            .port("n", Domain::Electric)
            .algebraic("u_g", VarKind::Potential)
            .algebraic("u_r", VarKind::Potential)
            .param("P_max", 1000.0)
            .param("R", 9.0)
            .param("vRefG", 2.2)
            .param("iRefG", 0.03)
            .param("IdsG", 1e-12)
            .param("vRefR", 2.0)
            .param("iRefR", 0.025)
            .param("IdsR", 1e-12)
            .mode("brokenG")
            .mode("brokenR")
            .roots(2)
            .phase(Phase::Electrical)
            .output("v")
            .output("i")
            .output("brightnessG")
            .output("brightnessR")
            .output("brokenG")
            .output("brokenR")
            .output("noAnimation")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let u = e.port(0) - e.port(1);
        let r = e.param(Self::R).max(1e-6);
        let mut total = u * G_OPEN;
        for k in 0..2 {
            let uk = if k == 0 { u } else { -u };
            let ud = e.var(k);
            if e.mode(k) != 0.0 {
                e.set_res(k, ud);
                continue;
            }
            let (n_vt, i_s) = Self::law(|j| e.param(j), k);
            let i = (uk - ud) / r;
            e.set_res(k, i - junction(ud, n_vt, i_s));
            total = if k == 0 { total + i } else { total - i };
        }
        e.set_flow(0, total);
        e.set_flow(1, -total);
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        let u = v.port(0) - v.port(1);
        for (k, i) in Self::currents(v).into_iter().enumerate() {
            g[k] = (if k == 0 { u } else { -u }) * i - v.param(Self::P_MAX);
        }
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let u = c.port(0) - c.port(1);
        let r = c.param(Self::R).max(1e-6);
        for k in 0..2 {
            let uk = if k == 0 { u } else { -u };
            let p = uk * (uk - c.var(k)) / r;
            if c.mode(k) == 0.0 && p > c.param(Self::P_MAX) {
                c.set_mode(k, 1.0);
                c.state_changed();
                c.warn(format!("potência de {p:.3} W acima da máxima: LED danificado"));
            }
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let [ig, ir] = Self::currents(v);
        out.copy_from_slice(&[
            v.port(0) - v.port(1),
            ig - ir,
            (ig / I_LED_FULL).clamp(0.0, 1.0),
            (ir / I_LED_FULL).clamp(0.0, 1.0),
            v.mode(0),
            v.mode(1),
            0.0,
        ]);
    }
}
