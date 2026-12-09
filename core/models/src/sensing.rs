//! Metades fluidas dos sensores com saída por rótulo (14.16, D125),
//! pneumáticas e hidráulicas: sensores analógicos de pressão e de vazão (o
//! rótulo X leva a tensão) e sensores com display e saídas comutadas (o
//! rótulo S leva o barramento de `label::bus` à metade elétrica).

use crate::hydraulic::restriction::{TP, TQ};
use crate::hydraulic::{k_of, orifice};
use crate::label::{self, Switching, bus};
use crate::pneumatic::flow;
use crate::pneumatic::iso6358::c_si_nominal;
use sf_system::{Domain, Eval, EventCtx, InitCtx, Model, Phase, Scalar, Spec, VarKind, View};

/// Vazão pneumática em kg/s para volume normal em m³/s (3.2: 46,405 l/min por g/s).
const NORMAL_M3_PER_KG: f64 = 46.405 / 60.0;

/// Sensor de pressão analógico (14.16): `U = linear(p_rel; p_start, p_end;
/// U_start, U_end)` no rótulo X; vazão zero no conector P.
pub struct AnalogPressure {
    pub p_atm: f64,
    pub domain: Domain,
    /// O catálogo lista X antes de P.
    pub x_first: bool,
}

impl AnalogPressure {
    fn ports(&self) -> (usize, usize) {
        if self.x_first { (1, 0) } else { (0, 1) }
    }
}

impl Model for AnalogPressure {
    fn spec(&self) -> Spec {
        let mut s = Spec::new();
        s = if self.x_first { s.port("X", Domain::Signal).port("P", self.domain) } else { s.port("P", self.domain).port("X", Domain::Signal) };
        let p_end = if self.domain == Domain::Hydraulic { 1e7 } else { 1e6 };
        s = s.param("p_start", 0.0).param("p_end", p_end).param("U_start", 0.0).param("U_end", 10.0);
        label::multipliers(s, "X", 1).output("p").output("U_out")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (p, x) = self.ports();
        e.set_flow(p, S::cst(0.0));
        let u = label::linear(e.port(p) - self.p_atm, e.param(0), e.param(1), e.param(2), e.param(3));
        label::drive(e, x, 0, u);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let p = v.port(self.ports().0) - self.p_atm;
        out[0] = p;
        out[1] = label::linear(p, v.param(0), v.param(1), v.param(2), v.param(3));
    }
}

/// Medidor de vazão analógico (14.16): restrição entre A e B (pneumático:
/// q_nN; hidráulico: R_H turbulenta) e `U = linear(q; q_start, q_end;
/// U_start, U_end)` no rótulo X. `mode` 0 ignora o sentido (|q|), 1 o
/// considera (Modelo proposto, D125).
pub struct AnalogFlow {
    pub domain: Domain,
}

impl AnalogFlow {
    fn q<S: Scalar>(&self, a: S, b: S, r: f64) -> S {
        if self.domain == Domain::Hydraulic { orifice(k_of(r), a - b) } else { flow(c_si_nominal(r), a, b) }
    }

    fn signed<S: Scalar>(q: S, mode: f64) -> S {
        if mode.round() == 0.0 { q.abs() } else { q }
    }
}

impl Model for AnalogFlow {
    fn spec(&self) -> Spec {
        let hyd = self.domain == Domain::Hydraulic;
        let mut s = Spec::new().port("A", self.domain).port("B", self.domain).port("X", Domain::Signal);
        let q_end = if hyd { 10.0 / 60_000.0 } else { 1000.0 / 46405.0 };
        s = s.param("mode", 1.0).param("q_start", 0.0).param("q_end", q_end).param("U_start", 0.0).param("U_end", 10.0);
        s = if hyd { s.param("rT", 0.001 * 3.6e14).param("tq", TQ).param("tp", TP) } else { s.param("qNN", 2000.0 / 46405.0) };
        label::multipliers(s, "X", 1).output("q_in").output("U_out")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let q = self.q(e.port(0), e.port(1), e.param(5));
        e.set_flow(0, q);
        e.set_flow(1, -q);
        let u = label::linear(Self::signed(q, e.param(0)), e.param(1), e.param(2), e.param(3), e.param(4));
        label::drive(e, 2, 0, u);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let q = self.q(v.port(0), v.port(1), v.param(5));
        out[0] = q;
        out[1] = label::linear(Self::signed(q, v.param(0)), v.param(1), v.param(2), v.param(3), v.param(4));
    }
}

/// Qual sensor com display.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum DisplayKind {
    /// Pressão, 1 saída analógica e 1 comutada (P, S).
    Pressure1A1D,
    /// Pressão em dois conectores, uma saída comutada para cada (p1, p2, S).
    Pressure2D,
    /// Vazão com volume acumulado, 1 analógica e 2 comutadas (A, B, S).
    Flow1A2D,
    /// Pressostato eletrônico hidráulico, 1 analógica e 2 comutadas (P, S).
    HydPressure1A2D,
}

/// Sensores com display e saídas comutadas (14.16, Modelo proposto, D125):
/// comparadores com histerese (limiar ou janela, NA ou NF) sobre a pressão
/// relativa, a vazão ou o volume acumulado; o estado das saídas, a tensão
/// analógica e os dados de alimentação vão pelo barramento do rótulo S.
pub struct DisplaySensor {
    pub p_atm: f64,
    pub kind: DisplayKind,
}

/// Corrente em vazio das classes sem o parâmetro (16.5).
const I_IDLE: f64 = 0.032;

impl DisplaySensor {
    fn fluid_ports(&self) -> usize {
        match self.kind {
            DisplayKind::Pressure1A1D | DisplayKind::HydPressure1A2D => 1,
            DisplayKind::Pressure2D | DisplayKind::Flow1A2D => 2,
        }
    }

    /// Índice do conector S.
    fn s(&self) -> usize {
        self.fluid_ports()
    }

    /// Quantas saídas comutadas.
    fn outputs_n(&self) -> usize {
        if self.kind == DisplayKind::Pressure1A1D { 1 } else { 2 }
    }

    /// Comparador da saída k (0 = A, 1 = B).
    fn switching(&self, p: &impl Fn(usize) -> f64, k: usize) -> Switching {
        match self.kind {
            DisplayKind::Pressure1A1D => Switching::at(p, 2),
            DisplayKind::Pressure2D => Switching::at(p, 2 + 5 * k),
            DisplayKind::HydPressure1A2D => Switching::at(p, 1 + 5 * k),
            DisplayKind::Flow1A2D => {
                let b = 4 + 9 * k;
                let off = if p(b + 2) != 0.0 { 6 } else { 3 };
                Switching { output: p(b), function: p(b + 1), sp1: p(b + off), sp2: p(b + off + 1), hyst: p(b + off + 2).max(0.0) }
            }
        }
    }

    /// Grandeza comparada pela saída k.
    fn measured(&self, p: &impl Fn(usize) -> f64, port: &impl Fn(usize) -> f64, vol: f64, k: usize) -> f64 {
        match self.kind {
            DisplayKind::Pressure1A1D | DisplayKind::HydPressure1A2D => port(0) - self.p_atm,
            DisplayKind::Pressure2D => port(k) - self.p_atm,
            DisplayKind::Flow1A2D => {
                if p(4 + 9 * k + 2) != 0.0 {
                    vol
                } else {
                    Self::flow_value(self.flow(port(0), port(1), p(1)), p(0))
                }
            }
        }
    }

    fn flow<S: Scalar>(&self, a: S, b: S, q_nn: f64) -> S {
        flow(c_si_nominal(q_nn), a, b)
    }

    fn flow_value<S: Scalar>(q: S, mode: f64) -> S {
        if mode.round() == 0.0 { q.abs() } else { q }
    }

    /// (índice de vMin, índice de i_idle) nos parâmetros.
    fn supply(&self) -> (usize, Option<usize>) {
        match self.kind {
            DisplayKind::Pressure1A1D | DisplayKind::Pressure2D => (0, Some(1)),
            DisplayKind::Flow1A2D => (2, Some(3)),
            DisplayKind::HydPressure1A2D => (0, None),
        }
    }

    /// Parâmetros da reta analógica (x1, x2, U1, U2), se houver.
    fn analog(&self) -> Option<usize> {
        match self.kind {
            DisplayKind::Pressure1A1D => Some(7),
            DisplayKind::HydPressure1A2D => Some(11),
            DisplayKind::Flow1A2D => Some(22),
            DisplayKind::Pressure2D => None,
        }
    }

    /// Índice do multiplicador do canal k (depois do volume acumulado).
    fn lam(&self, k: usize) -> usize {
        usize::from(self.kind == DisplayKind::Flow1A2D) + k
    }
}

impl Model for DisplaySensor {
    fn spec(&self) -> Spec {
        let mut s = Spec::new();
        let sw = |s: Spec, suffix: &str, on: f64, off: f64, names: [&str; 3]| {
            s.param(format!("outputFunction{suffix}"), 1.0)
                .param(format!("switchingFunction{suffix}"), 1.0)
                .param(format!("{}{suffix}", names[0]), on)
                .param(format!("{}{suffix}", names[1]), off)
                .param(format!("{}{suffix}", names[2]), 0.0)
        };
        let p_names = ["pOn", "pOff", "hyst"];
        match self.kind {
            DisplayKind::Pressure1A1D => {
                s = s.port("P", Domain::Pneumatic).port("S", Domain::Signal).param("vMin", 13.0).param("i_idle", I_IDLE);
                s = sw(s, "", 3e5, 1e6, p_names);
                s = s.param("p1", 0.0).param("p2", 1e6).param("U1", 0.0).param("U2", 10.0);
            }
            DisplayKind::Pressure2D => {
                s = s
                    .port("p1", Domain::Pneumatic)
                    .port("p2", Domain::Pneumatic)
                    .port("S", Domain::Signal)
                    .param("vMin", 13.0)
                    .param("i_idle", I_IDLE);
                s = sw(sw(s, "1", 3e5, 1e6, p_names), "2", 3e5, 1e6, p_names);
            }
            DisplayKind::HydPressure1A2D => {
                s = s.port("P", Domain::Hydraulic).port("S", Domain::Signal).param("vMin", 18.0);
                s = sw(sw(s, "A", 3e6, 4e6, p_names), "B", 3e6, 4e6, p_names);
                s = s.param("p1", 0.0).param("p2", 1e7).param("U1", 0.0).param("U2", 10.0);
            }
            DisplayKind::Flow1A2D => {
                s = s.port("A", Domain::Pneumatic).port("B", Domain::Pneumatic).port("S", Domain::Signal);
                s = s.param("flowMode", 0.0).param("qNN", 1000.0 / 46405.0).param("vMin", 12.0).param("i_idle", I_IDLE);
                for x in ["A", "B"] {
                    s = s
                        .param(format!("outputFunction{x}"), 1.0)
                        .param(format!("switchingFunction{x}"), 1.0)
                        .param(format!("cumulativeValue{x}"), 0.0)
                        .param(format!("qOn{x}"), 10.0 / 46405.0)
                        .param(format!("qOff{x}"), 20.0 / 46405.0)
                        .param(format!("qHyst{x}"), 0.0)
                        .param(format!("V_On{x}"), 0.1)
                        .param(format!("V_Off{x}"), 0.2)
                        .param(format!("V_Hyst{x}"), 0.0);
                }
                s = s.param("q1", 0.0).param("q2", 100.0 / 46405.0).param("U1", 0.0).param("U2", 10.0);
                s = s.state("vol", VarKind::Generic);
            }
        }
        s = label::hidden(s, "S", bus::LEN);
        s = label::multipliers(s, "S", bus::LEN);
        s = s.mode("a").mode("b").roots(Switching::ROOTS * self.outputs_n()).phase(Phase::Mechanical);
        match self.kind {
            DisplayKind::Pressure1A1D => s.output("pRel").output("mode").output("U_out"),
            DisplayKind::Pressure2D => s.output("p1Rel").output("p2Rel").output("mode1").output("mode2"),
            DisplayKind::HydPressure1A2D => s.output("pRel").output("modeA").output("modeB").output("U_out"),
            DisplayKind::Flow1A2D => s.output("q_in").output("vol").output("modeA").output("modeB").output("U_out"),
        }
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let flow = if self.kind == DisplayKind::Flow1A2D {
            let q = self.flow(e.port(0), e.port(1), e.param(1));
            e.set_flow(0, q);
            e.set_flow(1, -q);
            let dv = e.var_dot(0);
            e.set_res(0, dv - q * NORMAL_M3_PER_KG);
            Some(q)
        } else {
            for i in 0..self.fluid_ports() {
                e.set_flow(i, S::cst(0.0));
            }
            None
        };
        let u = match (self.analog(), flow) {
            (Some(k), Some(q)) => label::linear(Self::flow_value(q, e.param(0)), e.param(k), e.param(k + 1), e.param(k + 2), e.param(k + 3)),
            (Some(k), None) => label::linear(e.port(0) - self.p_atm, e.param(k), e.param(k + 1), e.param(k + 2), e.param(k + 3)),
            (None, _) => S::cst(0.0),
        };
        let (vmin, idle) = self.supply();
        let s0 = self.s();
        let first_hidden = s0 + 1;
        let port = |k: usize| if k == 0 { s0 } else { first_hidden + k - 1 };
        let values = [u, S::cst(e.mode(0)), S::cst(e.mode(1)), S::cst(e.param(vmin)), S::cst(idle.map_or(I_IDLE, |i| e.param(i)))];
        for (k, v) in values.into_iter().enumerate() {
            label::drive(e, port(k), self.lam(k), v);
        }
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        if self.kind == DisplayKind::Flow1A2D {
            c.set_var(0, 0.0);
        }
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        let vol = if self.kind == DisplayKind::Flow1A2D { v.var(0) } else { 0.0 };
        for k in 0..self.outputs_n() {
            let x = self.measured(&|i| v.param(i), &|i| v.port(i), vol, k);
            self.switching(&|i| v.param(i), k).roots(x, &mut g[k * Switching::ROOTS..(k + 1) * Switching::ROOTS]);
        }
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let vol = if self.kind == DisplayKind::Flow1A2D { c.var(0) } else { 0.0 };
        for k in 0..self.outputs_n() {
            let x = self.measured(&|i| c.param(i), &|i| c.port(i), vol, k);
            let sw = self.switching(&|i| c.param(i), k);
            // O modo guarda a saída (já com NA ou NF); o estado ativo vem dela.
            let was = sw.output(c.mode(k) != 0.0);
            let out = if sw.output(sw.active(was, x)) { 1.0 } else { 0.0 };
            if out != c.mode(k) {
                c.set_mode(k, out);
                c.state_changed();
            }
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let rel = |i: usize| v.port(i) - self.p_atm;
        let analog = |x: f64| self.analog().map_or(0.0, |k| label::linear(x, v.param(k), v.param(k + 1), v.param(k + 2), v.param(k + 3)));
        let (a, b) = (v.mode(0), v.mode(1));
        match self.kind {
            DisplayKind::Pressure1A1D => {
                out[0] = rel(0);
                out[1] = a;
                out[2] = analog(rel(0));
            }
            DisplayKind::Pressure2D => {
                out[0] = rel(0);
                out[1] = rel(1);
                out[2] = a;
                out[3] = b;
            }
            DisplayKind::HydPressure1A2D => {
                out[0] = rel(0);
                out[1] = a;
                out[2] = b;
                out[3] = analog(rel(0));
            }
            DisplayKind::Flow1A2D => {
                let q = self.flow(v.port(0), v.port(1), v.param(1));
                out[0] = q;
                out[1] = v.var(0);
                out[2] = a;
                out[3] = b;
                out[4] = analog(Self::flow_value(q, v.param(0)));
            }
        }
    }
}
