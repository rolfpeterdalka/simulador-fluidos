//! Grupos de válvulas pneumáticas (14.14, Modelo proposto): alternadora e
//! simultaneidade triplas, reguladora de fluxo unidirecional dupla, válvulas
//! temporizadoras de grupo (reservatório com reguladora e válvula 3/2),
//! válvula 3/2 desviadora de posição ajustável, amplificador de baixa pressão
//! e bloco bimanual.

use super::iso6358::c_si_nominal;
use super::{DP_BALL, SIGNAL_OFF, SIGNAL_ON, flow, hysteresis};
use crate::constants::{R_AIR, T0};
use crate::laws::{clamp, opening};
use crate::timing::{NO_TIME, due, pending};
use sf_system::{Domain, Eval, EventCtx, InitCtx, Model, Phase, Scalar, Spec, VarKind, View};

/// q_nN da retenção das válvulas temporizadoras de grupo (a da reguladora
/// unidirecional, 14.5), em kg/s.
const CHECK_QNN: f64 = 110.0 / 46405.0;

/// Fluxos de uma válvula 3/2 com 1 alimentação, 2 saída e 3 escape:
/// (ṁ1, ṁ2, ṁ3) entrando no componente.
fn three_two<S: Scalar>(open12: bool, c: f64, p1: S, p2: S, p3: S) -> (S, S, S) {
    if open12 {
        let m = flow(c, p1, p2);
        (m, -m, S::cst(0.0))
    } else {
        let m = flow(c, p2, p3);
        (S::cst(0.0), m, -m)
    }
}

/// Alternadora (OU) ou simultaneidade (E) triplas: três válvulas de esfera
/// independentes, a k-ésima com entradas Ck1 e Ck3 e saída Ck2.
pub struct TripleBall {
    pub and: bool,
}

impl Model for TripleBall {
    fn spec(&self) -> Spec {
        let mut s = Spec::new();
        for k in 1..=3 {
            for j in 1..=3 {
                s = s.port(format!("C{k}{j}"), Domain::Pneumatic);
            }
        }
        s.param("qNN", 100.0 / 46405.0).output("PIC_SV1_x").output("PIC_SV2_x").output("PIC_SV3_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let c = c_si_nominal(e.param(0));
        for k in 0..3 {
            let (i1, i2, i3) = (3 * k, 3 * k + 1, 3 * k + 2);
            let (p1, p2, p3) = (e.port(i1), e.port(i2), e.port(i3));
            let s = clamp((p1 - p3) / DP_BALL, -1.0, 1.0);
            let (w1, w3) = if self.and { ((-s + 1.0) * 0.5, (s + 1.0) * 0.5) } else { ((s + 1.0) * 0.5, (-s + 1.0) * 0.5) };
            let m1 = w1 * flow(c, p1, p2);
            let m3 = w3 * flow(c, p3, p2);
            e.set_flow(i1, m1);
            e.set_flow(i2, -m1 - m3);
            e.set_flow(i3, m3);
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        for (k, o) in out.iter_mut().enumerate().take(3) {
            *o = clamp((v.port(3 * k) - v.port(3 * k + 2)) / DP_BALL, -1.0, 1.0);
        }
    }
}

/// Reguladora de fluxo unidirecional dupla: duas reguladoras em série, de
/// sentidos opostos, com o nó do meio como variável algébrica. A primeira
/// estrangula de C1 para C2 (nível 1) e a segunda de C2 para C1 (nível 2);
/// no outro sentido cada uma passa livre pela retenção.
pub struct TwinThrottleCheck {
    pub p_atm: f64,
}

impl TwinThrottleCheck {
    /// ṁ do meio para a ponta pela reguladora (retenção livre nesse sentido).
    fn branch<S: Scalar>(level: f64, q_n: f64, q_cv: f64, mid: S, end: S) -> S {
        flow(c_si_nominal(q_n) * level.clamp(0.0, 1.0), mid, end) + opening(mid - end, 0.0, DP_BALL) * flow(c_si_nominal(q_cv), mid, end)
    }
}

impl Model for TwinThrottleCheck {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("C1", Domain::Pneumatic)
            .port("C2", Domain::Pneumatic)
            .param("level1", 1.0)
            .param("level2", 1.0)
            .param("qNN_n1", 85.0 / 46405.0)
            .param("qNN_cv1", 110.0 / 46405.0)
            .param("qNN_n2", 85.0 / 46405.0)
            .param("qNN_cv2", 110.0 / 46405.0)
            .algebraic("p_mid", VarKind::Pressure)
            .output("PIC_x1")
            .output("PIC_x2")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let mid = e.var(0);
        let to1 = Self::branch(e.param(0), e.param(2), e.param(3), mid, e.port(0));
        let to2 = Self::branch(e.param(1), e.param(4), e.param(5), mid, e.port(1));
        e.set_flow(0, -to1);
        e.set_flow(1, -to2);
        e.set_res(0, to1 + to2);
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_var(0, self.p_atm);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let mid = v.var(0);
        out[0] = opening(mid - v.port(0), 0.0, DP_BALL);
        out[1] = opening(mid - v.port(1), 0.0, DP_BALL);
    }
}

/// Válvula temporizadora de grupo (14.14): a pressão em C1 enche o
/// reservatório `vol` pela reguladora unidirecional (estrangulador
/// `level`·`qNN_nozzle`, retenção livre na volta) e a válvula 3/2 (C1
/// alimentação, C2 saída, C3 escape) comuta quando o reservatório chega a
/// 0,2 MPa relativos e volta abaixo de 0,15 MPa (os limiares dos sinais
/// pneumáticos). Normalmente fechada (Timer3) ou aberta (Timer4); o retardo
/// resulta do enchimento.
pub struct DelayGroup {
    pub p_atm: f64,
    pub normally_open: bool,
}

impl DelayGroup {
    const LEVEL: usize = 0;
    const NOZZLE: usize = 1;
    const QNN: usize = 2;
    const VOL: usize = 3;

    fn reservoir_flow<S: Scalar>(level: f64, q_nozzle: f64, p1: S, pr: S) -> (S, S) {
        let throttle = flow(c_si_nominal(q_nozzle) * level.clamp(0.0, 1.0), p1, pr);
        let x = opening(pr - p1, 0.0, DP_BALL);
        (throttle - x * flow(c_si_nominal(CHECK_QNN), pr, p1), x)
    }
}

impl Model for DelayGroup {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("C1", Domain::Pneumatic)
            .port("C2", Domain::Pneumatic)
            .port("C3", Domain::Pneumatic)
            .param("level", 1.0)
            .param("qNN_nozzle", 10.0 / 46405.0)
            .param("qNN", 50.0 / 46405.0)
            .param("vol", 1e-5)
            .state("p_res", VarKind::Pressure)
            .mode("switched")
            .roots(2)
            .phase(Phase::Mechanical)
            .output("PIC_DV_x")
            .output("PIC_PV_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (p1, p2, p3, pr) = (e.port(0), e.port(1), e.port(2), e.var(0));
        let (m_res, _) = Self::reservoir_flow(e.param(Self::LEVEL), e.param(Self::NOZZLE), p1, pr);
        let open12 = (e.mode(0) != 0.0) != self.normally_open;
        let (m1, m2, m3) = three_two(open12, c_si_nominal(e.param(Self::QNN)), p1, p2, p3);
        e.set_flow(0, m1 + m_res);
        e.set_flow(1, m2);
        e.set_flow(2, m3);
        let vol = e.param(Self::VOL).max(1e-9);
        e.set_res(0, e.var_dot(0) * (vol / (R_AIR * T0)) - m_res);
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_var(0, self.p_atm);
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        let p = v.var(0) - self.p_atm;
        g[0] = p - SIGNAL_ON;
        g[1] = p - SIGNAL_OFF;
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let was = c.mode(0) != 0.0;
        let now = hysteresis(was, c.var(0) - self.p_atm, SIGNAL_ON, SIGNAL_OFF);
        if now != was {
            c.set_mode(0, if now { 1.0 } else { 0.0 });
            c.state_changed();
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = v.mode(0);
        out[1] = Self::reservoir_flow(v.param(Self::LEVEL), v.param(Self::NOZZLE), v.port(0), v.var(0)).1;
    }
}

/// Válvula 3/2 desviadora (ThreeTwo01, ThreeTwo02): a posição `posNo`
/// (parâmetro de simulação, 1 ou 2) liga C1 a C2 (posição 1) ou a C3
/// (posição 2); o outro conector fica bloqueado.
pub struct Diverter {
    pub pos: f64,
}

impl Diverter {
    fn second<P: Fn(usize) -> f64>(p: P) -> bool {
        p(0).round() >= 2.0
    }
}

impl Model for Diverter {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("C1", Domain::Pneumatic)
            .port("C2", Domain::Pneumatic)
            .port("C3", Domain::Pneumatic)
            .param("posNo", self.pos)
            .param("qNN", 500.0 / 46405.0)
            .output("PIC_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let c = c_si_nominal(e.param(1));
        let out = if Self::second(|i| e.param(i)) { 2 } else { 1 };
        let m = flow(c, e.port(0), e.port(out));
        e.set_flow(0, m);
        e.set_flow(out, -m);
        e.set_flow(3 - out, S::cst(0.0));
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = if Self::second(|i| v.param(i)) { 1.0 } else { 0.0 };
    }
}

/// Limiares do piloto do amplificador de baixa pressão (Modelo proposto,
/// 14.14: piloto de 25 cm², comuta a partir de cerca de 0,008 MPa).
const AMP_ON: f64 = 8e3;
const AMP_OFF: f64 = 6e3;

/// Amplificador de baixa pressão: válvula 3/2 normalmente fechada (C1
/// alimentação, C2 saída, C3 escape; sem C3, escape interno para a
/// atmosfera) pilotada por PL. SEL é a alimentação do estágio piloto, ideal
/// (sem vazão).
pub struct LowPressureAmplifier {
    pub p_atm: f64,
    pub exhaust_port: bool,
}

impl LowPressureAmplifier {
    fn pl(&self) -> usize {
        if self.exhaust_port { 3 } else { 2 }
    }
}

impl Model for LowPressureAmplifier {
    fn spec(&self) -> Spec {
        let mut s = Spec::new().port("C1", Domain::Pneumatic).port("C2", Domain::Pneumatic);
        if self.exhaust_port {
            s = s.port("C3", Domain::Pneumatic);
        }
        s.port("PL", Domain::Pneumatic)
            .port("SEL", Domain::Pneumatic)
            .param("qNN", 60.0 / 46405.0)
            .mode("switched")
            .roots(2)
            .phase(Phase::Mechanical)
            .output("PIC_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let c = c_si_nominal(e.param(0));
        let p3 = if self.exhaust_port { e.port(2) } else { S::cst(self.p_atm) };
        let (m1, m2, m3) = three_two(e.mode(0) != 0.0, c, e.port(0), e.port(1), p3);
        e.set_flow(0, m1);
        e.set_flow(1, m2);
        if self.exhaust_port {
            e.set_flow(2, m3);
        }
        e.set_flow(self.pl(), S::cst(0.0));
        e.set_flow(self.pl() + 1, S::cst(0.0));
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        let p = v.port(self.pl()) - self.p_atm;
        g[0] = p - AMP_ON;
        g[1] = p - AMP_OFF;
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let was = c.mode(0) != 0.0;
        let now = hysteresis(was, c.port(self.pl()) - self.p_atm, AMP_ON, AMP_OFF);
        if now != was {
            c.set_mode(0, if now { 1.0 } else { 0.0 });
            c.state_changed();
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = v.mode(0);
    }
}

/// Janela do bloco bimanual com nível de 100 % (14.14).
const TWO_HAND_WINDOW: f64 = 0.5;

/// Bloco bimanual (14.14, Modelo proposto): as entradas C11 e C12 são sinais
/// (0,2 MPa, histerese 0,05 MPa). A saída C2 recebe ar das entradas (pela
/// de menor pressão, como a simultaneidade) só se a segunda entrada chegar
/// até `0,5 s · level` depois da primeira e as duas ficarem ativas; soltar
/// uma delas, ou passar do tempo, trava a saída (escape para a atmosfera)
/// até as duas serem soltas.
pub struct TwoHandBlock {
    pub p_atm: f64,
}

impl TwoHandBlock {
    const IN1: usize = 0;
    const IN2: usize = 1;
    const FIRST: usize = 2;
    const ON: usize = 3;
    const LOCKED: usize = 4;
    const P11: usize = 0;
    const P2: usize = 1;
    const P12: usize = 2;
}

impl Model for TwoHandBlock {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("C11", Domain::Pneumatic)
            .port("C2", Domain::Pneumatic)
            .port("C12", Domain::Pneumatic)
            .param("level", 1.0)
            .param("qNN", 50.0 / 46405.0)
            .mode("in1")
            .mode("in2")
            .mode("first")
            .mode("on")
            .mode("locked")
            .roots(4)
            .phase(Phase::Mechanical)
            .time_events()
            .output("PIC_SV1")
            .output("PIC_SV2")
            .output("PIC_SV3")
            .output("PIC_PV")
            .output("PIC_DV")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let c = c_si_nominal(e.param(1));
        let (p1, p2, p3) = (e.port(Self::P11), e.port(Self::P2), e.port(Self::P12));
        if e.mode(Self::ON) != 0.0 {
            let s = clamp((p1 - p3) / DP_BALL, -1.0, 1.0);
            let m1 = (-s + 1.0) * 0.5 * flow(c, p1, p2);
            let m3 = (s + 1.0) * 0.5 * flow(c, p3, p2);
            e.set_flow(Self::P11, m1);
            e.set_flow(Self::P2, -m1 - m3);
            e.set_flow(Self::P12, m3);
        } else {
            e.set_flow(Self::P11, S::cst(0.0));
            e.set_flow(Self::P2, flow(c, p2, S::cst(self.p_atm)));
            e.set_flow(Self::P12, S::cst(0.0));
        }
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_mode(Self::FIRST, NO_TIME);
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        let (a, b) = (v.port(Self::P11) - self.p_atm, v.port(Self::P12) - self.p_atm);
        g[0] = a - SIGNAL_ON;
        g[1] = a - SIGNAL_OFF;
        g[2] = b - SIGNAL_ON;
        g[3] = b - SIGNAL_OFF;
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let level = |k: usize, port: usize, c: &EventCtx<'_>| hysteresis(c.mode(k) != 0.0, c.port(port) - self.p_atm, SIGNAL_ON, SIGNAL_OFF);
        let (a, b) = (level(Self::IN1, Self::P11, c), level(Self::IN2, Self::P12, c));
        c.set_mode(Self::IN1, f64::from(u8::from(a)));
        c.set_mode(Self::IN2, f64::from(u8::from(b)));
        let window = TWO_HAND_WINDOW * c.param(0).clamp(0.0, 1.0);
        let (mut on, mut locked, mut first) = (c.mode(Self::ON) != 0.0, c.mode(Self::LOCKED) != 0.0, c.mode(Self::FIRST));
        if !a && !b {
            locked = false;
            on = false;
            first = NO_TIME;
        } else if a && b {
            if !on && !locked {
                if first == NO_TIME || c.t() - first <= window + 1e-9 {
                    on = true;
                } else {
                    locked = true;
                }
            }
        } else {
            if on {
                on = false;
                locked = true;
            }
            if first == NO_TIME && !locked {
                first = c.t();
            } else if !locked && due(c.t(), first + window) {
                locked = true;
            }
        }
        if on != (c.mode(Self::ON) != 0.0) {
            c.state_changed();
        }
        c.set_mode(Self::ON, f64::from(u8::from(on)));
        c.set_mode(Self::LOCKED, f64::from(u8::from(locked)));
        c.set_mode(Self::FIRST, first);
    }

    fn next_time_event(&self, v: &View<'_>) -> Option<f64> {
        let waiting = v.mode(Self::ON) == 0.0 && v.mode(Self::LOCKED) == 0.0;
        if !waiting {
            return None;
        }
        pending(v.mode(Self::FIRST)).map(|t| t + TWO_HAND_WINDOW * v.param(0).clamp(0.0, 1.0))
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = v.mode(Self::IN1);
        out[1] = v.mode(Self::IN2);
        out[2] = v.mode(Self::ON);
        out[3] = v.mode(Self::LOCKED);
        out[4] = v.mode(Self::ON);
    }
}
