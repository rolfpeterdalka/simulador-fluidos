//! Rede e geradores (16.1, 16.2): condutores de fase, neutro e terra,
//! tomada, alternador trifásico, fonte DC a partir de AC, conversor DC/DC,
//! gerador de funções, gerador PWM, placa de valores de ajuste e terminação.
//! Fontes ideais com a resistência interna de 1 mΩ (16.1); sinais com saltos
//! (retangular, PWM, perfil, rampas) mudam por modos em eventos de tempo,
//! para o integrador parar exatamente no salto (18.2).

use super::{G_OPEN, R_SOURCE, ShortWatch, due};
use crate::timing::NO_TIME;
use sf_system::{Domain, Eval, EventCtx, InitCtx, Model, Phase, Scalar, Spec, VarKind, View};
use std::f64::consts::{PI, SQRT_2, TAU};

/// Folga para decidir o lado de um salto no próprio instante dele.
const EDGE: f64 = 1e-9;

/// Vigias de curto-circuito a partir do modo e do cruzamento `k·2`.
const fn watch(k: usize) -> ShortWatch {
    ShortWatch { m0: 2 * k, r0: 2 * k }
}

fn watched(mut s: Spec, n: usize) -> Spec {
    for k in 0..n {
        s = s.mode(format!("short{k}")).mode(format!("short_since{k}"));
    }
    s.roots(2 * n).phase(Phase::Electrical).time_events()
}

/// Seno de fase com valor eficaz `rms`: `√2·U·sen(2π·f·t − φ)`.
fn phase_voltage(rms: f64, f: f64, shift: f64, t: f64) -> f64 {
    SQRT_2 * rms * (TAU * f * t - shift).sin()
}

/// Condutor da rede para a terra comum (16.1, 16.2): fase L1, L2 ou L3 com
/// `rmsVoltage` eficaz, `frequency` e `phaseShift`, ou neutro, terra de
/// proteção e PEN (0 V).
pub struct Conductor {
    pub port: &'static str,
    /// Defasagem padrão da fase; `None` para os condutores de 0 V.
    pub phase: Option<f64>,
}

impl Conductor {
    fn volts(&self, p: impl Fn(usize) -> f64, t: f64) -> f64 {
        if self.phase.is_some() { phase_voltage(p(0), p(1), p(2), t) } else { 0.0 }
    }
}

impl Model for Conductor {
    fn spec(&self) -> Spec {
        let mut s = Spec::new().port(self.port, Domain::Electric);
        if let Some(shift) = self.phase {
            s = s.param("rmsVoltage", 230.0).param("frequency", 50.0).param("phaseShift", shift);
        }
        watched(s, 1).output("v")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let u = e.source(self.volts(|k| e.param(k), e.t()));
        e.set_flow(0, (e.port(0) - u) / R_SOURCE);
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        watch(0).roots((v.port(0) - self.volts(|k| v.param(k), v.t())) / R_SOURCE, g);
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let i = (c.port(0) - self.volts(|k| c.param(k), c.t())) / R_SOURCE;
        watch(0).event(i, c);
    }

    fn next_time_event(&self, v: &View<'_>) -> Option<f64> {
        watch(0).next(v)
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = v.port(0);
    }
}

/// Tomada com contato de terra (Modelo proposto): a rede padrão, fase L de
/// 230 V e 50 Hz, neutro N e terra PE em 0 V, todos para a terra comum.
pub struct Socket;

impl Socket {
    fn line(t: f64) -> f64 {
        phase_voltage(230.0, 50.0, 0.0, t)
    }

    fn currents(x: impl Fn(usize) -> f64, t: f64) -> [f64; 3] {
        [(x(0) - Self::line(t)) / R_SOURCE, x(1) / R_SOURCE, x(2) / R_SOURCE]
    }
}

impl Model for Socket {
    fn spec(&self) -> Spec {
        watched(Spec::new().port("L", Domain::Electric).port("PE", Domain::Electric).port("N", Domain::Electric), 3)
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let u = e.source(Self::line(e.t()));
        e.set_flow(0, (e.port(0) - u) / R_SOURCE);
        e.set_flow(1, e.port(1) / R_SOURCE);
        e.set_flow(2, e.port(2) / R_SOURCE);
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        for (k, i) in Self::currents(|k| v.port(k), v.t()).into_iter().enumerate() {
            watch(k).roots(i, g);
        }
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let i = Self::currents(|k| c.port(k), c.t());
        for (k, i) in i.into_iter().enumerate() {
            watch(k).event(i, c);
        }
    }

    fn next_time_event(&self, v: &View<'_>) -> Option<f64> {
        (0..3).filter_map(|k| watch(k).next(v)).reduce(f64::min)
    }
}

/// Alternador trifásico (16.2): três fontes entre L1, L2, L3 e N,
/// `u_k = √2·U·sen(2π·f·t − (k − 1)·2π/3)` com U eficaz (`stringVoltage`).
pub struct Alternator;

impl Alternator {
    fn volts(p: impl Fn(usize) -> f64, t: f64) -> [f64; 3] {
        [0.0, 1.0, 2.0].map(|k| phase_voltage(p(1), p(0), k * TAU / 3.0, t))
    }

    fn currents(x: impl Fn(usize) -> f64, p: impl Fn(usize) -> f64, t: f64) -> [f64; 3] {
        let u = Self::volts(p, t);
        [0, 1, 2].map(|k| (x(k) - x(3) - u[k]) / R_SOURCE)
    }
}

impl Model for Alternator {
    fn spec(&self) -> Spec {
        let s = Spec::new()
            .port("L1", Domain::Electric)
            .port("L2", Domain::Electric)
            .port("L3", Domain::Electric)
            .port("N", Domain::Electric)
            .param("frequency", 50.0)
            .param("stringVoltage", 7.0);
        watched(s, 3).output("v1").output("v2").output("v3")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let u = Self::volts(|k| e.param(k), e.t());
        let mut sum = S::cst(0.0);
        for (k, u) in u.into_iter().enumerate() {
            let i = (e.port(k) - e.port(3) - e.source(u)) / R_SOURCE;
            e.set_flow(k, i);
            sum += i;
        }
        e.set_flow(3, -sum);
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        for (k, i) in Self::currents(|k| v.port(k), |k| v.param(k), v.t()).into_iter().enumerate() {
            watch(k).roots(i, g);
        }
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let i = Self::currents(|k| c.port(k), |k| c.param(k), c.t());
        for (k, i) in i.into_iter().enumerate() {
            watch(k).event(i, c);
        }
    }

    fn next_time_event(&self, v: &View<'_>) -> Option<f64> {
        (0..3).filter_map(|k| watch(k).next(v)).reduce(f64::min)
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        for (k, o) in out.iter_mut().enumerate() {
            *o = v.port(k) - v.port(3);
        }
    }
}

/// Resistência interna das fontes reguladas (16.2, Modelo proposto).
pub const R_REGULATED: f64 = 0.1;
/// Rendimento dos conversores sem parâmetro próprio (Modelo proposto).
const EFFICIENCY: f64 = 0.9;
/// Entrada mínima dos conversores e geradores de um polo (Modelo proposto).
const U_SUPPLY_MIN: f64 = 1.0;
/// Constante de cada um dos dois filtros do valor quadrático médio
/// (Modelo proposto, no lugar da janela de um período da rede, 16.4).
pub const T_MEAN_SQUARE: f64 = 0.01;

/// Corrente da fonte regulada `volts` entre `p` e `n`, entrando por p.
fn regulated<S: Scalar>(u: S, volts: f64, on: bool) -> S {
    if on { (u - volts) / R_REGULATED } else { u * G_OPEN }
}

/// Fonte DC a partir de AC (16.2): saída regulada `voltage_DC` entre LP e LM
/// enquanto a entrada L1–L2 estiver presente: valor eficaz (dois filtros de
/// primeira ordem do quadrado) a partir de `voltage_AC_min` e frequência,
/// medida entre cruzamentos por zero subindo, a partir de `frequency_AC_min`.
/// A entrada consome `P_saída/η` com a corrente em fase com a tensão.
pub struct AcDcSupply;

impl AcDcSupply {
    // Parâmetros.
    const V_DC: usize = 0;
    const ETA: usize = 1;
    const V_MIN: usize = 2;
    const F_MIN: usize = 3;
    // Modos.
    const ON: usize = 0;
    const LAST: usize = 1;
    const FREQ: usize = 2;
    const POS: usize = 3;

    fn present(c: &EventCtx<'_>) -> bool {
        let rms = c.var(1).max(0.0).sqrt();
        let f_min = c.param(Self::F_MIN).max(1e-6);
        let recent = c.mode(Self::LAST) != NO_TIME && c.t() - c.mode(Self::LAST) <= 1.0 / f_min;
        rms >= c.param(Self::V_MIN) && c.mode(Self::FREQ) >= f_min && recent
    }
}

impl Model for AcDcSupply {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("L1", Domain::Electric)
            .port("L2", Domain::Electric)
            .port("LP", Domain::Electric)
            .port("LM", Domain::Electric)
            .state("ms1", VarKind::Generic)
            .state("ms2", VarKind::Generic)
            .param("voltage_DC", 12.0)
            .param("efficiency", 0.9)
            .param("voltage_AC_min", 90.0)
            .param("frequency_AC_min", 30.0)
            .mode("on")
            .mode("last_cross")
            .mode("freq")
            .mode("positive")
            .roots(2)
            .phase(Phase::Electrical)
            .time_events()
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let u_in = e.port(0) - e.port(1);
        e.set_res(0, e.var_dot(0) * T_MEAN_SQUARE - (u_in * u_in - e.var(0)));
        e.set_res(1, e.var_dot(1) * T_MEAN_SQUARE - (e.var(0) - e.var(1)));
        let on = e.mode(Self::ON) != 0.0;
        let u_out = e.port(2) - e.port(3);
        let i_out = regulated(u_out, e.param(Self::V_DC), on);
        e.set_flow(2, i_out);
        e.set_flow(3, -i_out);
        let i_in = if on {
            let p_out = (-(u_out * i_out)).max(S::cst(0.0));
            u_in * p_out / (e.var(1).max(S::cst(1.0)) * e.param(Self::ETA).max(0.01))
        } else {
            S::cst(0.0)
        };
        e.set_flow(0, i_in);
        e.set_flow(1, -i_in);
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_mode(Self::LAST, NO_TIME);
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        g[0] = v.port(0) - v.port(1);
        g[1] = v.var(1).max(0.0).sqrt() - v.param(Self::V_MIN);
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let positive = c.port(0) - c.port(1) > 0.0;
        if positive && c.mode(Self::POS) == 0.0 {
            let last = c.mode(Self::LAST);
            if last != NO_TIME && c.t() > last {
                c.set_mode(Self::FREQ, 1.0 / (c.t() - last));
            }
            c.set_mode(Self::LAST, c.t());
        }
        c.set_mode(Self::POS, if positive { 1.0 } else { 0.0 });
        let on = Self::present(c);
        if on != (c.mode(Self::ON) != 0.0) {
            c.set_mode(Self::ON, if on { 1.0 } else { 0.0 });
            c.state_changed();
        }
    }

    fn next_time_event(&self, v: &View<'_>) -> Option<f64> {
        let last = v.mode(Self::LAST);
        (v.mode(Self::ON) != 0.0 && last != NO_TIME).then(|| last + 1.0 / v.param(Self::F_MIN).max(1e-6) + EDGE)
    }
}

/// Fator de subtensão dos conversores (Modelo proposto): a saída cai em rampa
/// entre 1 V e 2 V de entrada, para que uma fonte fraca encontre um ponto de
/// equilíbrio em vez de ligar e desligar o conversor no mesmo instante.
fn brownout<S: Scalar>(u_in: S) -> S {
    crate::laws::clamp((u_in - U_SUPPLY_MIN) * (1.0 / U_SUPPLY_MIN), 0.0, 1.0)
}

/// Saída regulada de um conversor alimentado por `u_in`.
fn converter_output<S: Scalar>(u_out: S, volts: f64, u_in: S, on: bool) -> S {
    if on { (u_out - brownout(u_in) * volts) / R_REGULATED } else { u_out * G_OPEN }
}

/// Corrente de entrada de um conversor de um polo: `P_saída/(η·u_entrada)`.
fn converter_input<S: Scalar>(u_in: S, u_out: S, i_out: S, on: bool) -> S {
    if on { (-(u_out * i_out)).max(S::cst(0.0)) / (u_in.max(S::cst(U_SUPPLY_MIN)) * EFFICIENCY) } else { S::cst(0.0) }
}

/// Transformador DC/DC (16.2, Modelo proposto): saída regulada `U_out` de OUT
/// para a terra enquanto IN tiver pelo menos 1 V; a entrada consome a
/// potência de saída com rendimento de 90 %.
pub struct DcDcConverter;

impl Model for DcDcConverter {
    fn spec(&self) -> Spec {
        Spec::new().port("IN", Domain::Electric).port("OUT", Domain::Electric).param("U_out", 5.0).mode("on").roots(1).phase(Phase::Electrical)
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let on = e.mode(0) != 0.0;
        let i_out = converter_output(e.port(1), e.param(0), e.port(0), on);
        e.set_flow(1, i_out);
        e.set_flow(0, converter_input(e.port(0), e.port(1), i_out, on));
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        g[0] = v.port(0) - U_SUPPLY_MIN;
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        set_flag(c, 0, c.port(0) >= U_SUPPLY_MIN);
    }
}

/// Liga ou desliga o modo `m`, registrando a mudança de estado.
fn set_flag(c: &mut EventCtx<'_>, m: usize, on: bool) {
    if on != (c.mode(m) != 0.0) {
        c.set_mode(m, if on { 1.0 } else { 0.0 });
        c.state_changed();
    }
}

/// Valor de `WaveForm` (Anexo A).
pub mod wave {
    pub const SQUARE: f64 = 1.0;
    pub const SINE: f64 = 2.0;
    pub const TRIANGLE: f64 = 3.0;
    pub const CONSTANT: f64 = 4.0;
    pub const PROFILE: f64 = 5.0;
}

/// Lista `{a, b, c}` do perfil do gerador de funções (vírgula ou ponto e
/// vírgula entre os números; o que não for número é ignorado).
pub fn parse_list(text: &str) -> Vec<f64> {
    text.trim().trim_start_matches('{').trim_end_matches('}').split([',', ';']).filter_map(|x| x.trim().parse().ok()).collect()
}

/// Gerador de funções (16.2): retangular, senoidal, triangular, constante
/// (amplitude mais deslocamento) ou perfil `{t, u}` interpolado, com
/// repetição; resultado limitado a [`vMin`, `vMax`]. Com dois polos, fonte
/// entre p e n; com um (S), para a terra comum.
pub struct FunctionGenerator {
    pub two_pins: bool,
    /// Pontos do perfil (tempos crescentes).
    pub profile: Vec<(f64, f64)>,
}

impl FunctionGenerator {
    // Parâmetros.
    const FORM: usize = 0;
    const F: usize = 1;
    const A: usize = 2;
    const OFFSET: usize = 3;
    const REPEAT: usize = 4;
    const V_MIN: usize = 5;
    const V_MAX: usize = 6;
    // Modos: nível da onda retangular (±1) e ciclo do perfil repetido.
    const LEVEL: usize = 0;
    const CYCLE: usize = 1;

    pub fn new(two_pins: bool, xs: &[f64], ys: &[f64]) -> Self {
        let mut profile: Vec<(f64, f64)> = xs.iter().zip(ys).map(|(&t, &u)| (t, u)).collect();
        profile.sort_by(|a, b| a.0.total_cmp(&b.0));
        Self { two_pins, profile }
    }

    /// Duração de um ciclo do perfil.
    fn profile_end(&self) -> f64 {
        self.profile.last().map_or(0.0, |p| p.0)
    }

    /// Ciclo do perfil repetido depois do instante `t`.
    fn cycle(&self, t: f64, repeat: bool) -> f64 {
        let end = self.profile_end();
        if repeat && end > 0.0 { (t / end + EDGE).floor() } else { 0.0 }
    }

    /// Valor do perfil no tempo local (dentro do ciclo).
    fn profile_value(&self, t: f64) -> f64 {
        let p = &self.profile;
        match p.iter().position(|q| q.0 > t) {
            None => p.last().map_or(0.0, |q| q.1),
            Some(0) => p[0].1,
            Some(k) => {
                let (a, b) = (p[k - 1], p[k]);
                a.1 + (b.1 - a.1) * (t - a.0) / (b.0 - a.0)
            }
        }
    }

    /// Tensão no instante `t`, com o nível retangular e o ciclo dos modos.
    fn volts(&self, p: impl Fn(usize) -> f64, level: f64, cycle: f64, t: f64) -> f64 {
        let (f, a, y0) = (p(Self::F), p(Self::A), p(Self::OFFSET));
        let phase = TAU * f * t;
        let u = match p(Self::FORM).round() {
            wave::SQUARE => y0 + a * level,
            wave::TRIANGLE => y0 + a * (2.0 / PI) * phase.sin().asin(),
            wave::CONSTANT => y0 + a,
            wave::PROFILE => self.profile_value(t - cycle * self.profile_end()),
            _ => y0 + a * phase.sin(),
        };
        u.clamp(p(Self::V_MIN), p(Self::V_MAX).max(p(Self::V_MIN)))
    }

    /// Nível retangular depois do instante `t` (o lado direito de um salto).
    fn square_level(f: f64, t: f64) -> f64 {
        if ((2.0 * f * t + EDGE).floor() as i64).rem_euclid(2) == 0 { 1.0 } else { -1.0 }
    }

    fn u<S: Scalar>(&self, e: &Eval<'_, S>) -> S {
        if self.two_pins { e.port(0) - e.port(1) } else { e.port(0) }
    }
}

impl Model for FunctionGenerator {
    fn spec(&self) -> Spec {
        let s =
            if self.two_pins { Spec::new().port("p", Domain::Electric).port("n", Domain::Electric) } else { Spec::new().port("S", Domain::Electric) };
        s.param("waveForm", wave::SINE)
            .param("frequency", 1.0)
            .param("amplitude", 5.0)
            .param("yOffset", 0.0)
            .param("repeat", 0.0)
            .param("vMin", -400.0)
            .param("vMax", 400.0)
            .mode("level")
            .mode("cycle")
            .phase(Phase::Electrical)
            .time_events()
            .output("v")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let u = e.source(self.volts(|k| e.param(k), e.mode(Self::LEVEL), e.mode(Self::CYCLE), e.t()));
        let i = (self.u(e) - u) / R_SOURCE;
        e.set_flow(0, i);
        if self.two_pins {
            e.set_flow(1, -i);
        }
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_mode(Self::LEVEL, Self::square_level(c.param(Self::F), c.t()));
        c.set_mode(Self::CYCLE, self.cycle(c.t(), c.param(Self::REPEAT) != 0.0));
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let level = Self::square_level(c.param(Self::F), c.t());
        let cycle = self.cycle(c.t(), c.param(Self::REPEAT) != 0.0);
        if level != c.mode(Self::LEVEL) || cycle != c.mode(Self::CYCLE) {
            c.set_mode(Self::LEVEL, level);
            c.set_mode(Self::CYCLE, cycle);
            c.state_changed();
        }
    }

    fn next_time_event(&self, v: &View<'_>) -> Option<f64> {
        let (f, t) = (v.param(Self::F).max(1e-9), v.t());
        let next = |n: f64| ((n * f * t + EDGE).floor() + 1.0) / (n * f);
        match v.param(Self::FORM).round() {
            wave::SQUARE => Some(next(2.0)),
            wave::TRIANGLE => Some(next(4.0)),
            wave::PROFILE => {
                let local = t - v.mode(Self::CYCLE) * self.profile_end();
                let k = self.profile.iter().map(|q| q.0).find(|&x| x > local + EDGE)?;
                Some(t + (k - local))
            }
            _ => None,
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = if self.two_pins { v.port(0) - v.port(1) } else { v.port(0) };
    }
}

/// Gerador PWM (16.2): alimentado por IN (pelo menos 1 V), dá em OUT, para a
/// terra, a amplitude durante `r_T` de cada período e 0 V no resto; a entrada
/// consome a potência de saída com rendimento de 90 % (Modelo proposto).
pub struct PwmGenerator;

impl PwmGenerator {
    const F: usize = 0;
    const R_T: usize = 1;
    const A: usize = 2;
    // Modos.
    const HIGH: usize = 0;
    const SUPPLIED: usize = 1;

    /// Nível depois do instante `t`.
    fn high(f: f64, r: f64, t: f64) -> bool {
        let frac = (f * t + EDGE).fract();
        r >= 1.0 || frac + EDGE < r
    }
}

impl Model for PwmGenerator {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("IN", Domain::Electric)
            .port("OUT", Domain::Electric)
            .param("frequency", 1.0)
            .param("r_T", 0.5)
            .param("amplitude", 5.0)
            .mode("high")
            .mode("supplied")
            .roots(1)
            .phase(Phase::Electrical)
            .time_events()
            .output("U")
            .output("T_on")
            .output("T_off")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let on = e.mode(Self::SUPPLIED) != 0.0;
        let volts = if e.mode(Self::HIGH) != 0.0 { e.param(Self::A) } else { 0.0 };
        let i_out = converter_output(e.port(1), volts, e.port(0), on);
        e.set_flow(1, i_out);
        e.set_flow(0, converter_input(e.port(0), e.port(1), i_out, on));
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_mode(Self::HIGH, if Self::high(c.param(Self::F), c.param(Self::R_T), c.t()) { 1.0 } else { 0.0 });
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        g[0] = v.port(0) - U_SUPPLY_MIN;
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        set_flag(c, Self::SUPPLIED, c.port(0) >= U_SUPPLY_MIN);
        set_flag(c, Self::HIGH, Self::high(c.param(Self::F), c.param(Self::R_T), c.t()));
    }

    fn next_time_event(&self, v: &View<'_>) -> Option<f64> {
        let (f, r, t) = (v.param(Self::F).max(1e-9), v.param(Self::R_T).clamp(0.0, 1.0), v.t());
        if r <= 0.0 || r >= 1.0 {
            return None;
        }
        let start = (f * t + EDGE).floor();
        let fall = (start + r) / f;
        Some(if fall > t + EDGE / f { fall } else { (start + 1.0) / f })
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let (f, r) = (v.param(Self::F).max(1e-9), v.param(Self::R_T).clamp(0.0, 1.0));
        out[0] = v.port(1);
        out[1] = r / f;
        out[2] = (1.0 - r) / f;
    }
}

/// Placa de valores de ajuste (16.2, 16.10): alimentada entre SP e SN
/// (100 Ω; sem 21,6 V a saída fica em 0 V), dá em Q, para SN, uma saída que
/// anda até o valor ativo com inclinação `1/R` (R = 0 é salto): R1 subindo
/// com saída ≥ 0, R2 descendo com saída > 0, R3 descendo com saída ≤ 0, R4
/// subindo com saída < 0. Modos: 1 espera `switchingTime` no valor atingido
/// e passa ao próximo; 2 passa ao próximo ao atingir; 3 escolhe pelas
/// entradas I1, I2 e I3 (alto com 15 V): W(1 + I1 + 2·I2 + 4·I3).
pub struct SetPointCard;

/// Resistência entre os terminais de alimentação dos cartões (16.10).
pub const R_CARD: f64 = 100.0;
/// Alimentação mínima dos controladores e da placa (16.10).
pub const U_CARD_MIN: f64 = 21.6;
/// Entrada alta dos cartões (16.2).
const U_INPUT_HIGH: f64 = 15.0;

impl SetPointCard {
    // Parâmetros.
    const MODE: usize = 0;
    const N: usize = 1;
    const W1: usize = 2;
    const R1: usize = 10;
    const DWELL: usize = 14;
    // Portas.
    const SP: usize = 4;
    const SN: usize = 5;
    // Modos.
    const SUPPLIED: usize = 0;
    const INDEX: usize = 1;
    const DIR: usize = 2;
    const RATE: usize = 3;
    const END: usize = 4;
    const DUE: usize = 5;

    /// Rampa em s/V para o sentido `dir` a partir da saída `w`.
    fn ramp(c: &EventCtx<'_>, w: f64, dir: f64) -> f64 {
        let k = match (dir > 0.0, w) {
            (true, w) if w >= 0.0 => 0,
            (false, w) if w > 0.0 => 1,
            (false, _) => 2,
            (true, _) => 3,
        };
        c.param(Self::R1 + k).max(0.0)
    }

    /// Valor ativo (índice de 1 a 8).
    fn target(c: &EventCtx<'_>) -> f64 {
        if c.mode(Self::SUPPLIED) == 0.0 {
            return 0.0;
        }
        let k = (c.mode(Self::INDEX) as usize).clamp(1, 8);
        c.param(Self::W1 + k - 1)
    }

    /// Índice escolhido pelas entradas (modo 3).
    fn external_index(c: &EventCtx<'_>) -> f64 {
        let high = |k: usize| if c.port(k) - c.port(Self::SN) >= U_INPUT_HIGH { 1.0 } else { 0.0 };
        1.0 + high(0) + 2.0 * high(1) + 4.0 * high(2)
    }

    /// Planeja o trecho da rampa a partir de `w`: saltos (R = 0) feitos na
    /// hora, até o fim do trecho ou o alvo. Devolve a saída depois dos saltos.
    fn plan(c: &mut EventCtx<'_>, mut w: f64) -> f64 {
        let target = Self::target(c);
        loop {
            if (w - target).abs() <= 1e-12 {
                w = target;
                c.set_mode(Self::DIR, 0.0);
                c.set_mode(Self::RATE, 0.0);
                c.set_mode(Self::END, target);
                return w;
            }
            let dir = (target - w).signum();
            let crosses_zero = (dir < 0.0 && w > 0.0 && target < 0.0) || (dir > 0.0 && w < 0.0 && target > 0.0);
            let end = if crosses_zero { 0.0 } else { target };
            let r = Self::ramp(c, w, dir);
            if r <= 0.0 {
                w = end;
                continue;
            }
            c.set_mode(Self::DIR, dir);
            c.set_mode(Self::RATE, 1.0 / r);
            c.set_mode(Self::END, end);
            return w;
        }
    }
}

impl Model for SetPointCard {
    fn spec(&self) -> Spec {
        let mut s = Spec::new();
        for port in ["I1", "I2", "I3", "Q", "SP", "SN"] {
            s = s.port(port, Domain::Electric);
        }
        s = s.state("w", VarKind::Potential).param("mode", 1.0).param("numOfSetPoints", 1.0);
        for k in 1..=8 {
            s = s.param(format!("W{k}"), 0.0);
        }
        for k in 1..=4 {
            s = s.param(format!("R{k}"), 0.0);
        }
        s.param("switchingTime", 1.0)
            .mode("supplied")
            .mode("index")
            .mode("dir")
            .mode("rate")
            .mode("end")
            .mode("due")
            .roots(5)
            .phase(Phase::Electrical)
            .time_events()
            .output("w")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        e.set_res(0, e.var_dot(0) - e.mode(Self::DIR) * e.mode(Self::RATE));
        let i_supply = (e.port(Self::SP) - e.port(Self::SN)) / R_CARD;
        let w = if e.mode(Self::SUPPLIED) != 0.0 { e.var(0) } else { S::cst(0.0) };
        let i_q = (e.port(3) - e.port(Self::SN) - w) / R_SOURCE;
        e.set_flow(3, i_q);
        e.set_flow(Self::SP, i_supply);
        e.set_flow(Self::SN, -i_supply - i_q);
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_var(0, 0.0);
        c.set_mode(Self::INDEX, 1.0);
        c.set_mode(Self::DUE, NO_TIME);
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        g[0] = v.port(Self::SP) - v.port(Self::SN) - U_CARD_MIN;
        g[1] = v.var(0) - v.mode(Self::END);
        for k in 0..3 {
            g[2 + k] = v.port(k) - v.port(Self::SN) - U_INPUT_HIGH;
        }
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let supplied = c.port(Self::SP) - c.port(Self::SN) >= U_CARD_MIN;
        set_flag(c, Self::SUPPLIED, supplied);
        let n = c.param(Self::N).round().clamp(1.0, 8.0);
        let mode = c.param(Self::MODE).round();
        let t = c.t();
        if !supplied {
            // Sem alimentação a saída fica em 0 V e a sequência recomeça.
            c.set_mode(Self::INDEX, 1.0);
            c.set_mode(Self::DUE, NO_TIME);
        } else if mode == 3.0 {
            c.set_mode(Self::INDEX, Self::external_index(c));
        }
        let mut w = if supplied { c.var(0) } else { 0.0 };
        // No valor ativo: o modo 2 passa ao próximo na hora, o modo 1 depois
        // do tempo de espera (no máximo uma volta por evento).
        for _ in 0..=8 {
            w = Self::plan(c, w);
            if !supplied || c.mode(Self::DIR) != 0.0 || mode == 3.0 || n < 2.0 {
                break;
            }
            if mode != 2.0 {
                let due_at = c.mode(Self::DUE);
                if due_at == NO_TIME {
                    c.set_mode(Self::DUE, t + c.param(Self::DWELL).max(0.0));
                    break;
                }
                if !due(t, due_at) {
                    break;
                }
            }
            c.set_mode(Self::INDEX, c.mode(Self::INDEX) % n + 1.0);
            c.set_mode(Self::DUE, NO_TIME);
        }
        if c.mode(Self::DIR) != 0.0 {
            c.set_mode(Self::DUE, NO_TIME);
        }
        if w != c.var(0) {
            c.reset_var(0, w);
        }
    }

    fn next_time_event(&self, v: &View<'_>) -> Option<f64> {
        let at = v.mode(Self::DUE);
        (at != NO_TIME && v.param(Self::MODE).round() == 1.0 && v.param(Self::N).round() > 1.0).then_some(at)
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = v.port(3) - v.port(Self::SN);
    }
}

/// Terminação de um conector (sem corrente).
pub struct Terminator;

impl Model for Terminator {
    fn spec(&self) -> Spec {
        Spec::new().port("A", Domain::Electric)
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        e.set_flow(0, S::cst(0.0));
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn lista_do_perfil() {
        assert_eq!(parse_list("{0, 1;2.5}"), vec![0.0, 1.0, 2.5]);
        assert_eq!(parse_list("{0}"), vec![0.0]);
        let g = FunctionGenerator::new(true, &[0.0, 1.0, 2.0], &[0.0, 10.0, 0.0]);
        assert_eq!(g.profile_value(0.5), 5.0);
        assert_eq!(g.profile_value(3.0), 0.0);
        assert_eq!(g.cycle(2.5, true), 1.0);
        assert_eq!(g.cycle(2.0, true), 1.0);
        assert_eq!(g.cycle(2.5, false), 0.0);
    }

    #[test]
    fn nivel_retangular_e_pwm_no_salto() {
        assert_eq!(FunctionGenerator::square_level(1.0, 0.0), 1.0);
        assert_eq!(FunctionGenerator::square_level(1.0, 0.5), -1.0);
        assert_eq!(FunctionGenerator::square_level(1.0, 1.0), 1.0);
        assert!(PwmGenerator::high(1.0, 0.5, 0.0));
        assert!(!PwmGenerator::high(1.0, 0.5, 0.5));
        assert!(PwmGenerator::high(1.0, 0.5, 1.0));
    }
}
