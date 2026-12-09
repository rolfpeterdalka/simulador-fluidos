//! Semicondutores de chaveamento (16.6, Modelo proposto): tiristor, triac,
//! diac, transistor de unijunção, opto-tiristor e opto-triac.
//!
//! Desligado, o caminho principal isola. Disparado, conduz pela lei do diodo
//! com resistência série (tensão de junção algébrica), num sentido ou nos
//! dois, até a corrente cair abaixo da de manutenção. Um elemento que liga
//! por ruptura fica ligado ao menos `RECHECK` antes de testar a manutenção,
//! o que evita laço de eventos quando o circuito não sustenta a condução.

use super::G_OPEN;
use super::diodes::junction;
use crate::electric::exp_lim;
use crate::electric::semiconductor::Diode;
use crate::timing::due;
use sf_system::{Domain, Eval, EventCtx, Model, Phase, Scalar, Spec, VarKind, View};

/// Corrente de disparo pelo gatilho e de manutenção (16.6).
pub const I_GT: f64 = 0.01;
pub const I_H: f64 = 0.005;
/// Corrente do LED que dispara os optoacopladores (Modelo proposto).
pub const I_FT: f64 = 0.01;
/// Opto-triac com passagem por zero: só dispara com |u| até 20 V.
pub const U_ZERO_WINDOW: f64 = 20.0;
/// Diac: disparo e tensão de condução (16.6).
pub const U_BO_DIAC: f64 = 32.0;
const U_ON_DIAC: f64 = 5.0;
/// Transistor de unijunção (Modelo proposto): resistência entre bases,
/// razão intrínseca, queda do emissor, tensão e corrente de vale.
pub const R_BB: f64 = 5000.0;
pub const ETA: f64 = 0.6;
const U_D_UJT: f64 = 0.5;
const U_VALLEY: f64 = 2.0;
const I_VALLEY: f64 = 0.005;
/// Tempo mínimo ligado após o disparo (s).
const RECHECK: f64 = 1e-6;
/// Brilho total do LED com 20 mA.
const I_LED_FULL: f64 = 0.02;

// Modos comuns.
const ON: usize = 0;
const DUE: usize = 1;

/// Lei de condução `u = u_d + R·i`, `i = I_s·(exp(u_d/nV_T) − 1)` (ou
/// `I_s·(exp(u_d/nV_T) − exp(−u_d/nV_T))` nos dois sentidos), ajustada para
/// passar por (u1, i1) e (u2, i2).
#[derive(Clone, Copy)]
pub struct Path {
    n_vt: f64,
    r: f64,
    i_s: f64,
    x_lim: f64,
    both: bool,
}

impl Path {
    pub fn two_points(u1: f64, i1: f64, u2: f64, i2: f64, both: bool) -> Path {
        let (i1, i2) = (i1.max(1e-9), i2.max(i1.max(1e-9) * 1.01));
        let r = (0.1 * (u2 - u1) / (i2 - i1)).max(1e-6);
        let (d1, d2) = (u1 - r * i1, u2 - r * i2);
        // Ponto fixo de (d2 − d1)/nV_T = ln((i2 + I_s)/(i1 + I_s)) e I_s = i1/(exp(d1/nV_T) − 1).
        let (mut n_vt, mut i_s) = (1e-3, 0.0);
        for _ in 0..12 {
            n_vt = ((d2 - d1) / ((i2 + i_s) / (i1 + i_s)).ln()).max(1e-3);
            i_s = (i1 / ((d1 / n_vt).exp() - 1.0).max(1e-12)).max(1e-30);
        }
        Path { n_vt, r, i_s, x_lim: (1e3 * i2 / i_s).ln(), both }
    }

    fn law<S: Scalar>(&self, ud: S) -> S {
        let fwd = exp_lim(ud / self.n_vt, self.x_lim);
        if self.both { (fwd - exp_lim(-ud / self.n_vt, self.x_lim)) * self.i_s } else { (fwd - 1.0) * self.i_s }
    }

    /// Corrente do caminho; a variável `var` é a tensão de junção.
    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>, var: usize, on: bool, u: S, g_off: f64) -> S {
        let ud = e.var(var);
        if !on {
            e.set_res(var, ud);
            return u * g_off;
        }
        let i = (u - ud) / self.r;
        e.set_res(var, i - self.law(ud));
        i
    }

    fn current(&self, v: &View<'_>, var: usize, on: bool, u: f64, g_off: f64) -> f64 {
        if on { (u - v.var(var)) / self.r } else { u * g_off }
    }
}

/// Junção de gatilho como o diodo padrão, sem resistência série.
fn gate_law() -> (f64, f64) {
    let d = Diode::STANDARD;
    (Diode::n_vt(d[1], d[2], d[3], d[4]), d[4])
}

fn gate_current<S: Scalar>(u: S, both: bool) -> S {
    let (n_vt, i_s) = gate_law();
    if both { junction(u, n_vt, i_s) - junction(-u, n_vt, i_s) } else { junction(u, n_vt, i_s) }
}

/// Atualiza o estado: `trig` liga; ligado, mantém-se enquanto |i| ≥ `hold`
/// ou durante `RECHECK` após ligar.
fn latch(c: &mut EventCtx<'_>, trig: bool, i: f64, hold: f64) {
    let t = c.t();
    let on = c.mode(ON) != 0.0;
    let held = on && (i.abs() >= hold || !due(t, c.mode(DUE)));
    if trig && !on {
        c.set_mode(ON, 1.0);
        c.set_mode(DUE, t + RECHECK);
        c.state_changed();
    } else if on && !trig && !held {
        c.set_mode(ON, 0.0);
        c.state_changed();
    }
}

/// Raízes da manutenção: |i| − hold e a passagem de i por zero (a janela
/// abaixo da manutenção pode ser mais curta que o passo).
fn hold_roots(g: &mut [f64], i: f64, hold: f64) {
    g[0] = i.abs() - hold;
    g[1] = i;
}

fn next_check(v: &View<'_>) -> Option<f64> {
    (v.mode(ON) != 0.0 && v.mode(DUE) > v.t()).then(|| v.mode(DUE))
}

fn latched(s: Spec, roots: usize) -> Spec {
    s.algebraic("u_d", VarKind::Potential).mode("on").mode("due").roots(roots).phase(Phase::Electrical).time_events()
}

/// Caminho do tiristor e do triac (16.6: conduz como diodo).
fn scr_path(both: bool) -> Path {
    Path::two_points(0.75, I_H, 1.6, 20.0, both)
}

/// Tiristor (A, K, G) ou triac (MT1, MT2, G).
pub struct Thyristor {
    pub triac: bool,
}

impl Thyristor {
    /// (u principal, u do gatilho): A−K e G−K, ou MT2−MT1 e G−MT1.
    fn voltages<T: Copy + std::ops::Sub<Output = T>>(&self, p: impl Fn(usize) -> T) -> (T, T) {
        if self.triac { (p(1) - p(0), p(2) - p(0)) } else { (p(0) - p(1), p(2) - p(1)) }
    }

    fn trigger(&self, u: f64, ig: f64) -> f64 {
        if self.triac { ig.abs() - I_GT } else { (ig - I_GT).min(u) }
    }
}

impl Model for Thyristor {
    fn spec(&self) -> Spec {
        let s = if self.triac {
            Spec::new().port("MT1", Domain::Electric).port("MT2", Domain::Electric)
        } else {
            Spec::new().port("A", Domain::Electric).port("K", Domain::Electric)
        };
        latched(s.port("G", Domain::Electric), 3)
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (u, ug) = self.voltages(|k| e.port(k));
        let on = e.mode(ON) != 0.0;
        let i = scr_path(self.triac).residual(e, 0, on, u, G_OPEN);
        let ig = gate_current(ug, self.triac);
        // Corrente principal entra pelo anodo (MT2); a do gatilho sai pelo catodo (MT1).
        let (main_in, main_out) = if self.triac { (1, 0) } else { (0, 1) };
        e.set_flow(main_in, i);
        e.set_flow(main_out, -i - ig);
        e.set_flow(2, ig);
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        let (u, ug) = self.voltages(|k| v.port(k));
        let on = v.mode(ON) != 0.0;
        hold_roots(g, scr_path(self.triac).current(v, 0, on, u, G_OPEN), I_H);
        g[2] = self.trigger(u, gate_current(ug, self.triac));
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let (u, ug) = self.voltages(|k| c.port(k));
        let on = c.mode(ON) != 0.0;
        let i = if on { (u - c.var(0)) / scr_path(self.triac).r } else { 0.0 };
        latch(c, self.trigger(u, gate_current(ug, self.triac)) >= 0.0, i, I_H);
    }

    fn next_time_event(&self, v: &View<'_>) -> Option<f64> {
        next_check(v)
    }
}

/// Diac (A1, A2): bloqueia até |u| = 32 V, depois conduz com cerca de 5 V
/// enquanto a corrente passar de 5 mA (16.6).
pub struct Diac;

fn diac_path() -> Path {
    Path::two_points(U_ON_DIAC, I_H, U_ON_DIAC + 1.0, 1.0, true)
}

impl Model for Diac {
    fn spec(&self) -> Spec {
        latched(Spec::new().port("A1", Domain::Electric).port("A2", Domain::Electric), 3)
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let u = e.port(0) - e.port(1);
        let i = diac_path().residual(e, 0, e.mode(ON) != 0.0, u, G_OPEN);
        e.set_flow(0, i);
        e.set_flow(1, -i);
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        let u = v.port(0) - v.port(1);
        hold_roots(g, diac_path().current(v, 0, v.mode(ON) != 0.0, u, G_OPEN), I_H);
        g[2] = u.abs() - U_BO_DIAC;
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let u = c.port(0) - c.port(1);
        let i = if c.mode(ON) != 0.0 { (u - c.var(0)) / diac_path().r } else { 0.0 };
        latch(c, u.abs() >= U_BO_DIAC, i, I_H);
    }

    fn next_time_event(&self, v: &View<'_>) -> Option<f64> {
        next_check(v)
    }
}

/// Transistor de unijunção (B1, B2, E), Modelo proposto: resistência
/// R_BB entre as bases; o emissor dispara quando u_EB1 passa de
/// η·u_B2B1 + 0,5 V e conduz para B1 até a corrente cair abaixo da de vale.
pub struct Ujt;

fn ujt_path() -> Path {
    Path::two_points(U_VALLEY, I_VALLEY, U_VALLEY + 1.0, 0.5, false)
}

impl Ujt {
    fn peak(v_b1: f64, v_b2: f64) -> f64 {
        ETA * (v_b2 - v_b1) + U_D_UJT
    }
}

impl Model for Ujt {
    fn spec(&self) -> Spec {
        latched(Spec::new().port("B1", Domain::Electric).port("B2", Domain::Electric).port("E", Domain::Electric), 3)
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (b1, b2, em) = (e.port(0), e.port(1), e.port(2));
        let ie = ujt_path().residual(e, 0, e.mode(ON) != 0.0, em - b1, G_OPEN);
        let ib = (b2 - b1) / R_BB;
        e.set_flow(0, -ib - ie);
        e.set_flow(1, ib);
        e.set_flow(2, ie);
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        let (b1, b2, em) = (v.port(0), v.port(1), v.port(2));
        hold_roots(g, ujt_path().current(v, 0, v.mode(ON) != 0.0, em - b1, G_OPEN), I_VALLEY);
        g[2] = em - b1 - Self::peak(b1, b2);
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let (b1, b2, em) = (c.port(0), c.port(1), c.port(2));
        let i = if c.mode(ON) != 0.0 { (em - b1 - c.var(0)) / ujt_path().r } else { 0.0 };
        latch(c, em - b1 >= Self::peak(b1, b2), i, I_VALLEY);
    }

    fn next_time_event(&self, v: &View<'_>) -> Option<f64> {
        next_check(v)
    }
}

/// Optoacoplador com LED (p, n) e tiristor (A, K) ou triac (MT1, MT2).
/// LED: lei de Shockley por `vRef` a `iRef` (I_s = 10⁻¹² A); dispara com
/// 10 mA no LED. Opto-tiristor: condução por (VH, IH) e (VTM, ITM). Opto-
/// triac: fuga IDRM em VDRM, ruptura em VDRM, condução por (0,6·VT, IH) e
/// (VT, IT) nos dois sentidos; com passagem por zero só dispara com |u| até
/// 20 V.
pub struct Optocoupler {
    pub triac: bool,
}

const LED_IS: f64 = 1e-12;

impl Optocoupler {
    // Parâmetros.
    const V_REF: usize = 0;
    const I_REF: usize = 1;

    fn params(&self, get: impl Fn(usize) -> f64) -> [f64; 8] {
        let mut pv = [0.0; 8];
        for (k, x) in pv.iter_mut().enumerate().take(if self.triac { 8 } else { 6 }) {
            *x = get(k);
        }
        pv
    }

    fn led<T: Scalar>(u: T, p: &impl Fn(usize) -> f64) -> T {
        let n_vt = Diode::n_vt(p(Self::V_REF), p(Self::I_REF), 0.0, LED_IS);
        junction(u, n_vt, LED_IS)
    }

    /// (caminho, condutância desligado, corrente de manutenção, ruptura).
    fn path(&self, p: &impl Fn(usize) -> f64) -> (Path, f64, f64, f64) {
        if self.triac {
            let (vdrm, idrm, vt, it, ih) = (p(3).max(1e-3), p(4), p(5), p(6), p(7));
            (Path::two_points(0.6 * vt, ih, vt, it, true), (idrm / vdrm).max(G_OPEN), ih, vdrm)
        } else {
            let (vtm, itm, vh, ih) = (p(2), p(3), p(4), p(5));
            (Path::two_points(vh, ih, vtm, itm, false), G_OPEN, ih, f64::INFINITY)
        }
    }

    fn zero_crossing(&self, p: &impl Fn(usize) -> f64) -> bool {
        self.triac && p(2) != 0.0
    }

    /// Condição de disparo como raiz: luz (com a janela de zero) ou ruptura.
    fn trigger(&self, u: f64, i_led: f64, p: &impl Fn(usize) -> f64) -> f64 {
        let (_, _, _, breakover) = self.path(p);
        let mut light = i_led - I_FT;
        if self.zero_crossing(p) {
            light = light.min(U_ZERO_WINDOW - u.abs());
        }
        if !self.triac {
            light = light.min(u);
        }
        light.max(u.abs() - breakover)
    }
}

impl Model for Optocoupler {
    fn spec(&self) -> Spec {
        let mut s = Spec::new().port("p", Domain::Electric).port("n", Domain::Electric);
        s = if self.triac {
            s.port("MT1", Domain::Electric)
                .port("MT2", Domain::Electric)
                .param("vRef", 2.0)
                .param("iRef", 0.025)
                .param("zero_crossing", 0.0)
                .param("VDRM", 400.0)
                .param("IDRM", 0.001)
                .param("VT", 1.4)
                .param("IT", 4.2)
                .param("IH", 0.0015)
        } else {
            s.port("A", Domain::Electric)
                .port("K", Domain::Electric)
                .param("vRef", 2.0)
                .param("iRef", 0.025)
                .param("VTM", 1.7)
                .param("ITM", 30.0)
                .param("VH", 0.5)
                .param("IH", 0.006)
        };
        latched(s, 4).output("brightness").output("state")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let pv = self.params(|k| e.param(k));
        let p = |k: usize| pv[k];
        let i_led = Self::led(e.port(0) - e.port(1), &p);
        e.set_flow(0, i_led);
        e.set_flow(1, -i_led);
        let (path, g_off, _, _) = self.path(&p);
        let (a, k) = if self.triac { (3, 2) } else { (2, 3) };
        let i = path.residual(e, 0, e.mode(ON) != 0.0, e.port(a) - e.port(k), g_off);
        e.set_flow(a, i);
        e.set_flow(k, -i);
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        let p = |k| v.param(k);
        let (path, g_off, ih, _) = self.path(&p);
        let (a, k) = if self.triac { (3, 2) } else { (2, 3) };
        let u = v.port(a) - v.port(k);
        let i_led = Self::led(v.port(0) - v.port(1), &p);
        hold_roots(g, path.current(v, 0, v.mode(ON) != 0.0, u, g_off), ih);
        g[2] = self.trigger(u, i_led, &p);
        g[3] = U_ZERO_WINDOW - u.abs();
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let pv = self.params(|k| c.param(k));
        let p = |k: usize| pv[k];
        let (path, _, ih, _) = self.path(&p);
        let (a, k) = if self.triac { (3, 2) } else { (2, 3) };
        let u = c.port(a) - c.port(k);
        let i_led = Self::led(c.port(0) - c.port(1), &p);
        let i = if c.mode(ON) != 0.0 { (u - c.var(0)) / path.r } else { 0.0 };
        latch(c, self.trigger(u, i_led, &p) >= 0.0, i, ih);
    }

    fn next_time_event(&self, v: &View<'_>) -> Option<f64> {
        next_check(v)
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let i_led = Self::led(v.port(0) - v.port(1), &|k| v.param(k));
        out[0] = (i_led / I_LED_FULL).clamp(0.0, 1.0);
        out[1] = v.mode(ON);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn caminho_pelos_dois_pontos() {
        let p = Path::two_points(0.5, 0.006, 1.7, 30.0, false);
        for (u, i) in [(0.5, 0.006), (1.7, 30.0)] {
            // u = u_d + R·i com i = lei(u_d).
            let ud = u - p.r * i;
            let got: f64 = p.law(ud);
            assert!((got / i - 1.0).abs() < 1e-6, "{got} vs {i}");
        }
    }
}
