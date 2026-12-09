//! E/S analógica por rótulo (16.5, 16.8, D125): metades elétricas dos
//! sensores analógicos e com display, conversores de sinal e solenoide de
//! válvula proporcional com controle de posição.

use super::{G_OPEN, due};
use crate::label::{self, Switching, bus};
use crate::laws::clamp;
use sf_system::{Domain, Eval, EventCtx, Model, Phase, Scalar, Spec, View};

/// Resistência das saídas ativas, comutadas ou analógicas (16.5).
const R_OUT: f64 = 1.0;
/// Alimentação mínima e corrente em vazio das metades sem parâmetros
/// próprios (Modelo proposto: os padrões dos sensores com display).
const V_MIN_DEFAULT: f64 = 13.0;
const I_IDLE_DEFAULT: f64 = 0.032;
/// Resistência de entrada das entradas analógicas (Modelo proposto).
const R_IN: f64 = 1e5;

/// Corrente máxima das saídas analógicas de tensão (Modelo proposto, D126:
/// saída protegida contra curto, como nos sensores industriais).
const I_ANALOG_MAX: f64 = 0.02;

/// Corrente que entra pela saída analógica `v` que impõe `u` sobre `n`.
fn analog_out<S: Scalar>(v: S, n: S, u: S) -> S {
    clamp((v - n - u) * (1.0 / R_OUT), -I_ANALOG_MAX, I_ANALOG_MAX)
}

/// Resistência equivalente da corrente em vazio (16.5: `24 V / i_idle`).
fn idle_g(i_idle: f64) -> f64 {
    i_idle.max(1e-9) / 24.0
}

/// Metade elétrica de sensor analógico de pressão ou de vazão (SP, SN, Y e o
/// rótulo P): alimentada com u_SP,SN ≥ 13 V, a saída Y fica a U volts de SN
/// (por 1 Ω, a corrente vem de SP); consome 32 mA a 24 V.
pub struct AnalogHalf;

impl Model for AnalogHalf {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("SP", Domain::Electric)
            .port("SN", Domain::Electric)
            .port("Y", Domain::Electric)
            .port("P", Domain::Signal)
            .mode("powered")
            .roots(1)
            .phase(Phase::Electrical)
            .output("U_out")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let u = label::listen(e, 3);
        let (sp, sn, y) = (e.port(0), e.port(1), e.port(2));
        let i_idle = (sp - sn) * idle_g(I_IDLE_DEFAULT);
        let i_y = if e.mode(0) != 0.0 { analog_out(y, sn, u) } else { (y - sn) * G_OPEN };
        e.set_flow(0, i_idle - i_y);
        e.set_flow(1, -i_idle);
        e.set_flow(2, i_y);
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        g[0] = v.port(0) - v.port(1) - V_MIN_DEFAULT;
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let on = if c.port(0) - c.port(1) >= V_MIN_DEFAULT { 1.0 } else { 0.0 };
        if on != c.mode(0) {
            c.set_mode(0, on);
            c.state_changed();
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = if v.mode(0) != 0.0 { v.port(3) } else { 0.0 };
    }
}

/// Saída da metade elétrica com display.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum HalfOut {
    A,
    B,
    U,
}

/// Metade elétrica de sensor com display (S e C1..Cn): C1 positivo, C3
/// negativo; alimentada com u_C1,C3 ≥ vMin do barramento, consome a corrente
/// em vazio e liga as saídas comutadas ao positivo por 1 Ω (PNP, Modelo
/// proposto); a saída analógica fica a U volts de C3.
pub struct DisplayHalf {
    pub pins: usize,
    /// Pinos (1 = C1) das saídas A e B e da analógica.
    pub qa: usize,
    pub qb: Option<usize>,
    pub analog: Option<usize>,
    pub outputs: &'static [(&'static str, HalfOut)],
}

impl DisplayHalf {
    const POWERED: usize = 0;

    /// Índice do conector do canal k do barramento.
    fn ch(&self, k: usize) -> usize {
        if k == 0 { 0 } else { self.pins + k }
    }
}

impl Model for DisplayHalf {
    fn spec(&self) -> Spec {
        let mut s = Spec::new().port("S", Domain::Signal);
        for k in 1..=self.pins {
            s = s.port(format!("C{k}"), Domain::Electric);
        }
        s = label::hidden(s, "S", bus::LEN);
        s = s.mode("powered").mode("a").mode("b").roots(1).phase(Phase::Electrical);
        for (n, _) in self.outputs {
            s = s.output(*n);
        }
        s
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let values: Vec<S> = (0..bus::LEN).map(|k| label::listen(e, self.ch(k))).collect();
        let (p, n) = (e.port(1), e.port(3));
        let i_idle = (p - n) * idle_g(values[bus::I_IDLE].value());
        let mut supply = i_idle;
        let mut flows: Vec<S> = vec![S::cst(0.0); self.pins + 1];
        for (pin, mode) in [(Some(self.qa), 1), (self.qb, 2)] {
            let Some(pin) = pin else { continue };
            let g = if e.mode(mode) != 0.0 { 1.0 / R_OUT } else { G_OPEN };
            let i = (e.port(pin) - p) * g;
            flows[pin] = i;
            supply -= i;
        }
        if let Some(pin) = self.analog {
            let i = if e.mode(Self::POWERED) != 0.0 { analog_out(e.port(pin), n, values[bus::U]) } else { (e.port(pin) - n) * G_OPEN };
            flows[pin] = i;
            supply -= i;
        }
        flows[1] = supply;
        flows[3] = -i_idle;
        for (pin, f) in flows.into_iter().enumerate().skip(1) {
            e.set_flow(pin, f);
        }
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        g[0] = v.port(1) - v.port(3) - v.port(self.ch(bus::V_MIN));
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let powered = c.port(1) - c.port(3) >= c.port(self.ch(bus::V_MIN));
        let a = powered && c.port(self.ch(bus::A)) >= 0.5;
        let b = powered && self.qb.is_some() && c.port(self.ch(bus::B)) >= 0.5;
        for (k, on) in [powered, a, b].into_iter().enumerate() {
            let m = if on { 1.0 } else { 0.0 };
            if m != c.mode(k) {
                c.set_mode(k, m);
                c.state_changed();
            }
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        for (o, (_, kind)) in out.iter_mut().zip(self.outputs) {
            *o = match kind {
                HalfOut::A => v.mode(1),
                HalfOut::B => v.mode(2),
                HalfOut::U => {
                    if v.mode(Self::POWERED) != 0.0 {
                        v.port(self.ch(bus::U))
                    } else {
                        0.0
                    }
                }
            };
        }
    }
}

/// Conversor de sinal (16.8, Modelo proposto, D125): compara a tensão de
/// entrada com duas saídas comutadas (limiar ou janela, NA ou NF), com o
/// tempo de comutação. C1 positivo, C3 negativo, C4 saída 4, C2 saída 2
/// (PNP). Entrada: U_S contra C3 (conversor 2) ou P contra N (conversor,
/// NA e S sem função elétrica), com 100 kΩ.
pub struct SignalConverter {
    pub differential: bool,
}

impl SignalConverter {
    // Modos: estado do comparador, alvo, instante e saída de cada canal.
    const ACT: usize = 0;
    const TARGET: usize = 2;
    const AT: usize = 4;
    const ON: usize = 6;

    fn input(&self, port: impl Fn(usize) -> f64) -> f64 {
        if self.differential { port(4) - port(6) } else { port(4) - port(2) }
    }

    fn switching(p: impl Fn(usize) -> f64, k: usize) -> Switching {
        Switching::at(p, 3 + 5 * k)
    }

    /// Pino da saída do canal k (0 = saída 4, 1 = saída 2).
    fn pin(k: usize) -> usize {
        if k == 0 { 3 } else { 1 }
    }
}

impl Model for SignalConverter {
    fn spec(&self) -> Spec {
        let mut s = Spec::new();
        for n in ["C1", "C2", "C3", "C4"] {
            s = s.port(n, Domain::Electric);
        }
        s = if self.differential {
            s.port("P", Domain::Electric).port("NA", Domain::Electric).port("N", Domain::Electric).port("S", Domain::Electric)
        } else {
            s.port("U_S", Domain::Electric)
        };
        s = s.param("onOffDelaySwitch", 1e-3).param("vMin", 15.0).param("i_idle", I_IDLE_DEFAULT);
        for x in ["_4", "_2"] {
            s = s
                .param(format!("outputFunction{x}"), 1.0)
                .param(format!("switchingFunction{x}"), 1.0)
                .param(format!("vOn{x}"), 1.0)
                .param(format!("vOff{x}"), 8.0)
                .param(format!("hyst{x}"), 0.0);
        }
        for m in ["act_4", "act_2", "target_4", "target_2", "at_4", "at_2", "on_4", "on_2"] {
            s = s.mode(m);
        }
        s.roots(1 + 2 * Switching::ROOTS).phase(Phase::Electrical).time_events().output("mode_4").output("mode_2")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (p, n) = (e.port(0), e.port(2));
        let i_idle = (p - n) * idle_g(e.param(2));
        let mut supply = i_idle;
        let mut flows: Vec<S> = vec![S::cst(0.0); if self.differential { 8 } else { 5 }];
        for k in 0..2 {
            let pin = Self::pin(k);
            let g = if e.mode(Self::ON + k) != 0.0 { 1.0 / R_OUT } else { G_OPEN };
            let i = (e.port(pin) - p) * g;
            flows[pin] = i;
            supply -= i;
        }
        let (a, b) = if self.differential { (4, 6) } else { (4, 2) };
        let i_in = (e.port(a) - e.port(b)) * (1.0 / R_IN);
        flows[a] += i_in;
        flows[b] -= i_in;
        flows[0] += supply;
        flows[2] -= i_idle;
        for (i, f) in flows.into_iter().enumerate() {
            e.set_flow(i, f);
        }
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        g[0] = v.port(0) - v.port(2) - v.param(1);
        let u = self.input(|i| v.port(i));
        for k in 0..2 {
            Self::switching(|i| v.param(i), k).roots(u, &mut g[1 + k * Switching::ROOTS..1 + (k + 1) * Switching::ROOTS]);
        }
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let u = self.input(|i| c.port(i));
        let powered = c.port(0) - c.port(2) >= c.param(1);
        let delay = c.param(0).max(0.0);
        for k in 0..2 {
            let sw = Self::switching(|i| c.param(i), k);
            let act = sw.active(c.mode(Self::ACT + k) != 0.0, u);
            let target = powered && sw.output(act);
            c.set_mode(Self::ACT + k, if act { 1.0 } else { 0.0 });
            if target != (c.mode(Self::TARGET + k) != 0.0) {
                c.set_mode(Self::TARGET + k, if target { 1.0 } else { 0.0 });
                c.set_mode(Self::AT + k, c.t() + delay);
            }
            let on = c.mode(Self::ON + k) != 0.0;
            if target != on && due(c.t(), c.mode(Self::AT + k)) {
                c.set_mode(Self::ON + k, if target { 1.0 } else { 0.0 });
                c.state_changed();
            }
        }
    }

    fn next_time_event(&self, v: &View<'_>) -> Option<f64> {
        (0..2).filter(|&k| v.mode(Self::TARGET + k) != v.mode(Self::ON + k)).map(|k| v.mode(Self::AT + k)).reduce(f64::min)
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = v.mode(Self::ON);
        out[1] = v.mode(Self::ON + 1);
    }
}

/// Solenoide de válvula proporcional com controle de posição (Modelo
/// proposto, D125): A e B alimentação (bobina R), C a entrada do valor de
/// ajuste contra B (100 kΩ). O rótulo S leva a tensão de entrada e o canal
/// S#1 indica a eletrônica alimentada (u_AB ≥ vMin); sem ela a válvula fica
/// no centro. `i_out` mostra `iOutMax·|x|` do ajuste x = (U − 5)/5.
pub struct ValveContSolenoid;

impl Model for ValveContSolenoid {
    fn spec(&self) -> Spec {
        let s = Spec::new().port("A", Domain::Electric).port("B", Domain::Electric).port("C", Domain::Electric).port("S", Domain::Signal);
        let s = label::hidden(s, "S", 2).param("R", 128.0).param("vMin", 20.0).param("iOutMax", 0.1);
        label::multipliers(s, "S", 2).mode("powered").roots(1).phase(Phase::Electrical).output("U_in").output("i_out")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (a, b, c) = (e.port(0), e.port(1), e.port(2));
        let i_coil = (a - b) * (1.0 / e.param(0).max(1e-6));
        let i_in = (c - b) * (1.0 / R_IN);
        e.set_flow(0, i_coil);
        e.set_flow(1, -i_coil - i_in);
        e.set_flow(2, i_in);
        label::drive(e, 3, 0, c - b);
        let on = S::cst(e.mode(0));
        label::drive(e, 4, 1, on);
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        g[0] = v.port(0) - v.port(1) - v.param(1);
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let on = if c.port(0) - c.port(1) >= c.param(1) { 1.0 } else { 0.0 };
        if on != c.mode(0) {
            c.set_mode(0, on);
            c.state_changed();
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let u = v.port(2) - v.port(1);
        out[0] = u;
        out[1] = if v.mode(0) != 0.0 { v.param(2) * clamp((u - 5.0) / 5.0, -1.0, 1.0).abs() } else { 0.0 };
    }
}

/// Codificador de deslocamento (10.3, 16.8, Modelo proposto, D126): o rótulo
/// X lê a posição da haste no nó da régua e o canal X#1 o curso do cilindro;
/// a saída vai de U1 (recuado) a U2 (avançado). Régua potenciométrica: A e B
/// alimentação (u_AB ≥ vMinAB), saída S a U volts de B pela resistência R.
/// Transmissor: C1 e C3 alimentação (u ≥ vMin, corrente em vazio), C2 saída
/// de tensão (1 Ω) e C4 saída de corrente de I1 a I2, tirada de C1, com o
/// limite de tensão de C1.
pub struct PositionEncoder {
    pub transmitter: bool,
}

impl PositionEncoder {
    /// Índices (alimentação +, alimentação −, conector X).
    fn pins(&self) -> (usize, usize, usize) {
        if self.transmitter { (0, 2, 4) } else { (0, 1, 3) }
    }

    fn v_min(&self) -> usize {
        if self.transmitter { 4 } else { 2 }
    }

    /// Fração do curso, de 0 (recuado) a 1 (avançado).
    fn fraction<S: Scalar>(x: S, stroke: f64) -> S {
        label::linear(x, 0.0, stroke.max(1e-6), 0.0, 1.0)
    }
}

impl Model for PositionEncoder {
    fn spec(&self) -> Spec {
        let mut s = Spec::new();
        if self.transmitter {
            for n in ["C1", "C2", "C3", "C4"] {
                s = s.port(n, Domain::Electric);
            }
            s = s.port("X", Domain::Position).port("X#1", Domain::Position);
            s = s.param("U1", 2.0).param("U2", 10.0).param("I1", 0.004).param("I2", 0.02).param("vMin", 15.0).param("i_idle", I_IDLE_DEFAULT);
            s.mode("powered").roots(1).phase(Phase::Electrical).output("U_out").output("I_out")
        } else {
            s = s.port("A", Domain::Electric).port("B", Domain::Electric).port("S", Domain::Electric);
            s = s.port("X", Domain::Position).port("X#1", Domain::Position);
            s = s.param("U_start", 0.0).param("U_end", 10.0).param("vMinAB", V_MIN_DEFAULT).param("R", 100.0);
            s.mode("powered").roots(1).phase(Phase::Electrical).output("U_out")
        }
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (pp, pn, px) = self.pins();
        let x = label::listen(e, px);
        let stroke = label::listen(e, px + 1).value();
        let f = Self::fraction(x, stroke);
        let on = e.mode(0) != 0.0;
        let (vp, vn) = (e.port(pp), e.port(pn));
        let u = f * (e.param(1) - e.param(0)) + e.param(0);
        if self.transmitter {
            let i_idle = (vp - vn) * idle_g(e.param(5));
            // Correntes que entram por C2 e C4; o saldo sai por C1.
            let (iv, i4) = if on {
                let target = f * (e.param(3) - e.param(2)) + e.param(2);
                let headroom = clamp(vp - e.port(3), 0.0, 1.0);
                (analog_out(e.port(1), vn, u), -(target * headroom))
            } else {
                ((e.port(1) - vn) * G_OPEN, (e.port(3) - vn) * G_OPEN)
            };
            e.set_flow(0, i_idle - iv - i4);
            e.set_flow(1, iv);
            e.set_flow(2, -i_idle);
            e.set_flow(3, i4);
        } else {
            let i = if on { (e.port(2) - vn - u) * (1.0 / e.param(3).max(1e-3)) } else { (e.port(2) - vn) * G_OPEN };
            e.set_flow(0, -i);
            e.set_flow(1, S::cst(0.0));
            e.set_flow(2, i);
        }
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        let (pp, pn, _) = self.pins();
        g[0] = v.port(pp) - v.port(pn) - v.param(self.v_min());
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let (pp, pn, _) = self.pins();
        let on = if c.port(pp) - c.port(pn) >= c.param(self.v_min()) { 1.0 } else { 0.0 };
        if on != c.mode(0) {
            c.set_mode(0, on);
            c.state_changed();
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let (_, _, px) = self.pins();
        if v.mode(0) == 0.0 {
            out.fill(0.0);
            return;
        }
        let f = Self::fraction(v.port(px), v.port(px + 1));
        out[0] = f * (v.param(1) - v.param(0)) + v.param(0);
        if self.transmitter {
            let headroom = clamp(v.port(0) - v.port(3), 0.0, 1.0);
            out[1] = (f * (v.param(3) - v.param(2)) + v.param(2)) * headroom;
        }
    }
}
