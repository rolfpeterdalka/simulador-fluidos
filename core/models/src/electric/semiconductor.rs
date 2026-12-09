//! Semicondutores (16.6): diodo e LED de Shockley com resistência série, e
//! transistores bipolares pelo modelo de transporte de Ebers-Moll com efeito
//! Early.

use super::{G_OPEN, exp_lim};
use sf_system::{Domain, Eval, EventCtx, Model, Phase, Scalar, Spec, VarKind, View};

/// Diodo ou LED: `u = u_d + R·i`, `i = I_s·(exp(u_d/(n·V_T)) − 1)`, com
/// `n·V_T = (U_ref − R·I_ref)/ln(I_ref/I_s + 1)`. A tensão de junção é
/// variável algébrica; a exponencial vira reta acima de 1,5 V de junção (ou
/// de 1000 vezes a corrente de referência, o que vier depois). Potência acima
/// de `P_max`: danificado (circuito aberto, aviso).
pub struct Diode {
    /// LED: cor padrão (`sig_color`); saída de brilho, total com 20 mA.
    pub led: Option<f64>,
    /// (P_max, vRef, iRef, R, Ids) da classe.
    pub defaults: [f64; 5],
}

/// Corrente de brilho total do LED (16.6, Modelo proposto).
const I_LED_FULL: f64 = 0.02;

impl Diode {
    const P_MAX: usize = 0;
    const V_REF: usize = 1;
    const I_REF: usize = 2;
    const R: usize = 3;
    const IS: usize = 4;

    pub const STANDARD: [f64; 5] = [1000.0, 0.7, 0.0126, 0.0341512, 7.02767e-9];
    pub const LED_RED: [f64; 5] = [1000.0, 2.0, 0.025, 9.0, 1e-12];
    pub const LED_GREEN: [f64; 5] = [1000.0, 2.2, 0.03, 9.0, 1e-12];
    pub const LED_BLUE: [f64; 5] = [1000.0, 4.0, 0.035, 12.5, 1e-12];

    /// n·V_T pelos parâmetros.
    pub fn n_vt(v_ref: f64, i_ref: f64, r: f64, i_s: f64) -> f64 {
        let i_s = i_s.max(1e-30);
        ((v_ref - r * i_ref) / (i_ref / i_s + 1.0).ln()).max(1e-6)
    }

    /// (n·V_T, R, I_s, limite da exponencial)
    fn law(p: impl Fn(usize) -> f64) -> (f64, f64, f64, f64) {
        let (i_ref, r, i_s) = (p(Self::I_REF), p(Self::R).max(1e-6), p(Self::IS).max(1e-30));
        let n_vt = Self::n_vt(p(Self::V_REF), i_ref, r, i_s);
        let x_lim = (1.5 / n_vt).max((1e3 * i_ref.max(1e-3) / i_s + 1.0).ln());
        (n_vt, r, i_s, x_lim)
    }

    fn current(v: &View<'_>) -> f64 {
        let r = v.param(Self::R).max(1e-6);
        if v.mode(0) != 0.0 { (v.port(0) - v.port(1)) * G_OPEN } else { (v.port(0) - v.port(1) - v.var(0)) / r }
    }
}

impl Model for Diode {
    fn spec(&self) -> Spec {
        let d = self.defaults;
        let mut s = Spec::new()
            .port("p", Domain::Electric)
            .port("n", Domain::Electric)
            .algebraic("u_d", VarKind::Potential)
            .param("P_max", d[0])
            .param("vRef", d[1])
            .param("iRef", d[2])
            .param("R", d[3])
            .param("Ids", d[4]);
        if let Some(color) = self.led {
            s = s.param("sig_color", color).param("reverseArrowDirection", 0.0);
        }
        s = s.mode("broken").roots(1).phase(Phase::Electrical).output("v").output("i");
        if self.led.is_some() {
            s = s.output("brightness");
        }
        s.output("broken").output("noAnimation")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let u = e.port(0) - e.port(1);
        let ud = e.var(0);
        if e.mode(0) != 0.0 {
            e.set_res(0, ud);
            let i = u * G_OPEN;
            e.set_flow(0, i);
            e.set_flow(1, -i);
            return;
        }
        let (n_vt, r, i_s, x_lim) = Self::law(|k| e.param(k));
        let i = (u - ud) / r;
        let i_d = (exp_lim(ud / n_vt, x_lim) - 1.0) * i_s;
        e.set_res(0, i - i_d);
        e.set_flow(0, i);
        e.set_flow(1, -i);
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        g[0] = (v.port(0) - v.port(1)) * Self::current(v) - v.param(Self::P_MAX);
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        if c.mode(0) != 0.0 {
            return;
        }
        let r = c.param(Self::R).max(1e-6);
        let u = c.port(0) - c.port(1);
        let p = u * (u - c.var(0)) / r;
        if p > c.param(Self::P_MAX) {
            c.set_mode(0, 1.0);
            c.state_changed();
            c.warn(format!("potência de {p:.3} W acima da máxima: diodo danificado"));
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let i = Self::current(v);
        out[0] = v.port(0) - v.port(1);
        out[1] = i;
        let mut k = 2;
        if self.led.is_some() {
            out[2] = (i / I_LED_FULL).clamp(0.0, 1.0);
            k = 3;
        }
        out[k] = v.mode(0);
        out[k + 1] = 0.0;
    }
}

/// Transistor bipolar (16.6), conectores C, B, E; PNP com tensões e
/// correntes de sinal trocado. V_T = 25,85 mV (20 °C).
pub struct Bjt {
    pub pnp: bool,
    /// (Bf, Br, Is, Vaf) da classe.
    pub defaults: [f64; 4],
}

pub const V_T: f64 = 0.025_85;

impl Bjt {
    pub const GENERIC_NPN: [f64; 4] = [120.0, 1.0, 8.81138e-14, 64.0];
    pub const GENERIC_PNP: [f64; 4] = [230.0, 1.0, 8.81138e-14, 64.0];
    pub const BC547: [f64; 4] = [294.3, 7.946, 2.39e-14, 63.2];

    /// (I_C, I_B) do NPN equivalente.
    fn currents<S: Scalar>(vbe: S, vbc: S, p: impl Fn(usize) -> f64) -> (S, S) {
        let (bf, br, i_s, vaf) = (p(0).max(1e-6), p(1).max(1e-6), p(2).max(1e-30), p(3));
        // Exponencial reta acima de 100 A de junção.
        let x_lim = (100.0 / i_s).ln();
        let (ebe, ebc) = (exp_lim(vbe / V_T, x_lim), exp_lim(vbc / V_T, x_lim));
        let early = if vaf > 0.0 { S::cst(1.0) - vbc / vaf } else { S::cst(1.0) };
        let ic = (ebe - ebc) * early * i_s - (ebc - 1.0) * (i_s / br);
        let ib = (ebe - 1.0) * (i_s / bf) + (ebc - 1.0) * (i_s / br);
        (ic, ib)
    }
}

impl Model for Bjt {
    fn spec(&self) -> Spec {
        let d = self.defaults;
        Spec::new()
            .port("C", Domain::Electric)
            .port("B", Domain::Electric)
            .port("E", Domain::Electric)
            .param("Bf", d[0])
            .param("Br", d[1])
            .param("Is", d[2])
            .param("Vaf", d[3])
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let s = if self.pnp { -1.0 } else { 1.0 };
        let (vc, vb, ve) = (e.port(0), e.port(1), e.port(2));
        let (ic, ib) = Self::currents((vb - ve) * s, (vb - vc) * s, |k| e.param(k));
        e.set_flow(0, ic * s);
        e.set_flow(1, ib * s);
        e.set_flow(2, -(ic + ib) * s);
    }
}
