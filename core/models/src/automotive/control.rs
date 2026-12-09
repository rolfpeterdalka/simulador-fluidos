//! Unidades de controle automotivas (17.4, D135, Modelo proposto): chave
//! PWM, unidade PWM com entrada analógica, parte do controle da pressão do
//! óleo e ABS. Os níveis PWM mudam por eventos de tempo (18.2).

use super::{R_WHEEL, V_PER_KMH, V_PER_RPM, band, set_flag};
use crate::electric::{G_OPEN, flag, path, set_flows, switch_g};
use crate::timing::{NO_TIME, due, pending};
use sf_system::{Domain, Eval, EventCtx, InitCtx, Model, Phase, Scalar, Spec, View};
use std::f64::consts::PI;

/// Folga para decidir o lado de um salto no próprio instante dele.
const EDGE: f64 = 1e-9;
/// Resistência das entradas de medição.
const R_IN: f64 = 1e4;
/// Resistência das saídas de potência fechadas.
const R_DRIVER: f64 = 0.1;

/// Nível PWM depois do instante `t`.
fn pwm_high(f: f64, r: f64, t: f64) -> bool {
    let frac = (f * t + EDGE).fract();
    r >= 1.0 || (r > 0.0 && frac + EDGE < r)
}

/// Próximo salto PWM depois de `t`.
fn pwm_next(f: f64, r: f64, t: f64) -> Option<f64> {
    if r <= 0.0 || r >= 1.0 {
        return None;
    }
    let f = f.max(1e-9);
    let start = (f * t + EDGE).floor();
    let fall = (start + r) / f;
    Some(if fall > t + EDGE / f { fall } else { (start + 1.0) / f })
}

fn period_outputs(f: f64, r: f64, out: &mut [f64]) {
    let f = f.max(1e-9);
    out[0] = 1.0 / f;
    out[1] = r / f;
    out[2] = (1.0 - r) / f;
}

/// Chave PWM (PWM_switch): o contato entre p e n fecha durante `r_T` de cada período.
pub struct PwmSwitch;

impl Model for PwmSwitch {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("p", Domain::Electric)
            .port("n", Domain::Electric)
            .param("frequency", 10.0)
            .param("r_T", 0.5)
            .mode("high")
            .phase(Phase::Electrical)
            .time_events()
            .output("T")
            .output("T_on")
            .output("T_off")
            .output("mode")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let mut flows = vec![S::cst(0.0); 2];
        path(&mut flows, e, 0, 1, switch_g(e.mode(0) != 0.0));
        set_flows(e, &flows);
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_mode(0, flag(pwm_high(c.param(0), c.param(1).clamp(0.0, 1.0), c.t())));
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let high = pwm_high(c.param(0), c.param(1).clamp(0.0, 1.0), c.t());
        set_flag(c, 0, high);
    }

    fn next_time_event(&self, v: &View<'_>) -> Option<f64> {
        pwm_next(v.param(0), v.param(1).clamp(0.0, 1.0), v.t())
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        period_outputs(v.param(0), v.param(1).clamp(0.0, 1.0), out);
        out[3] = v.mode(0);
    }
}

/// Unidade PWM (PWM_01): alimentada entre p e n (consome `P_N` com `U_N`,
/// funciona a partir de `U_N/2`); o ciclo de trabalho segue a tensão de
/// in_p (para n) entre `U_in_min` e `U_in_max`, lida no começo de cada
/// período. out_p fica ligado a p e
/// out_n é a chave para n durante o tempo ligado (carga entre out_p e out_n).
pub struct PwmUnit;

impl PwmUnit {
    const UN: usize = 0;
    const PN: usize = 1;
    const U_MIN: usize = 2;
    const U_MAX: usize = 3;
    const F: usize = 4;

    fn duty(u_in: f64, p: impl Fn(usize) -> f64) -> f64 {
        let span = (p(Self::U_MAX) - p(Self::U_MIN)).abs().max(1e-6);
        ((u_in - p(Self::U_MIN)) / span).clamp(0.0, 1.0)
    }
}

impl Model for PwmUnit {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("p", Domain::Electric)
            .port("n", Domain::Electric)
            .port("in_p", Domain::Electric)
            .port("out_p", Domain::Electric)
            .port("out_n", Domain::Electric)
            .param("U_N", 12.0)
            .param("P_N", 0.1)
            .param("U_in_min", 0.0)
            .param("U_in_max", 12.0)
            .param("frequency", 1570.0)
            .mode("supplied")
            .mode("high")
            .mode("duty")
            .mode("period")
            .roots(1)
            .phase(Phase::Electrical)
            .time_events()
            .output("T")
            .output("T_on")
            .output("T_off")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let un = e.param(Self::UN).max(1e-3);
        let on = e.mode(0) != 0.0;
        let mut flows = vec![S::cst(0.0); 5];
        path(&mut flows, e, 0, 1, e.param(Self::PN).max(0.0) / (un * un));
        path(&mut flows, e, 2, 1, 1.0 / R_IN);
        path(&mut flows, e, 3, 0, if on { 1.0 / R_DRIVER } else { G_OPEN });
        path(&mut flows, e, 4, 1, if on && e.mode(1) != 0.0 { 1.0 / R_DRIVER } else { G_OPEN });
        set_flows(e, &flows);
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        g[0] = v.port(0) - v.port(1) - 0.5 * v.param(Self::UN);
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_mode(3, -1.0);
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        set_flag(c, 0, c.port(0) - c.port(1) >= 0.5 * c.param(Self::UN));
        let f = c.param(Self::F).max(1e-9);
        let period = (f * c.t() + EDGE).floor();
        if period != c.mode(3) {
            let r = Self::duty(c.port(2) - c.port(1), |i| c.param(i));
            c.set_mode(2, r);
            c.set_mode(3, period);
        }
        let high = pwm_high(f, c.mode(2), c.t());
        set_flag(c, 1, high);
    }

    fn next_time_event(&self, v: &View<'_>) -> Option<f64> {
        let f = v.param(Self::F).max(1e-9);
        let r = v.mode(2);
        // Também no começo do próximo período, para ler o ciclo de novo.
        let next_start = ((f * v.t() + EDGE).floor() + 1.0) / f;
        Some(pwm_next(f, r, v.t()).map_or(next_start, |t| t.min(next_start)))
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        period_outputs(v.param(Self::F), v.mode(2), out);
    }
}

/// Parte do controle da pressão do óleo (J623): alimentação B01 (+) e A01
/// (massa) com `P_N`; a rotação do motor chega em B12 (1 V por 1000 1/min).
/// Com o motor parado (abaixo de 400 1/min) A37 alimenta a lâmpada de
/// pressão do óleo; com o motor girando e abaixo de 3500 1/min, A93 liga a
/// válvula de pressão do óleo à massa (estágio de baixa pressão). Os demais
/// terminais não são usados no modelo.
pub struct OilPressureUnit;

impl OilPressureUnit {
    const A01: usize = 0;
    const A37: usize = 1;
    const A93: usize = 5;
    const B01: usize = 8;
    const B12: usize = 10;
    const PORTS: [&'static str; 11] = ["A01", "A37", "A38", "A39", "A40", "A93", "A94", "A95", "B01", "B09", "B12"];

    fn rpm(v: f64) -> f64 {
        v / V_PER_RPM
    }
}

impl Model for OilPressureUnit {
    fn spec(&self) -> Spec {
        let mut s = Spec::new();
        for n in Self::PORTS {
            s = s.port(n, Domain::Electric);
        }
        s.param("U_N", 12.0).param("P_N", 0.1).mode("supplied").mode("running").mode("high").roots(3).phase(Phase::Electrical).output("rpm")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let un = e.param(0).max(1e-3);
        let (on, running, high) = (e.mode(0) != 0.0, e.mode(1) != 0.0, e.mode(2) != 0.0);
        let mut flows = vec![S::cst(0.0); 11];
        path(&mut flows, e, Self::B01, Self::A01, e.param(1).max(0.0) / (un * un));
        path(&mut flows, e, Self::B12, Self::A01, 1.0 / R_IN);
        path(&mut flows, e, Self::A37, Self::B01, if on && !running { 1.0 / R_DRIVER } else { G_OPEN });
        path(&mut flows, e, Self::A93, Self::A01, if on && running && !high { 1.0 / R_DRIVER } else { G_OPEN });
        set_flows(e, &flows);
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        let n = Self::rpm(v.port(Self::B12) - v.port(Self::A01));
        g[0] = v.port(Self::B01) - v.port(Self::A01) - 0.5 * v.param(0);
        g[1] = n - if v.mode(1) != 0.0 { 400.0 } else { 500.0 };
        g[2] = n - if v.mode(2) != 0.0 { 3300.0 } else { 3500.0 };
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let n = Self::rpm(c.port(Self::B12) - c.port(Self::A01));
        set_flag(c, 0, c.port(Self::B01) - c.port(Self::A01) >= 0.5 * c.param(0));
        let running = band(c.mode(1) != 0.0, n, 500.0, 400.0);
        set_flag(c, 1, running);
        let high = band(c.mode(2) != 0.0, n, 3500.0, 3300.0);
        set_flag(c, 2, high);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = Self::rpm(v.port(Self::B12) - v.port(Self::A01)).max(0.0) * PI / 30.0;
    }
}

/// ABS (D135): P1 = 30 e P19 = 31 (consumo de 100 Ω), P2 = 15. Ativo com P1
/// e P2 a pelo menos 9 V (solta com 8 V); ao ativar, a lâmpada de aviso em
/// P24 (alimentada por P2) acende por 2 s de autoteste, e acende também com
/// a ignição ligada e P1 sem tensão. Velocidades das rodas nas entradas P3
/// (dianteira esquerda), P4 (dianteira direita), P5 (traseira esquerda) e
/// P7 (traseira direita), e a de referência do veículo em CAR, todas com
/// 0,05 V por km/h. A válvula de uma roda (P10, P11, P18, P21, alimentadas
/// por P1) abre com escorregamento acima de 20 % e fecha abaixo de 10 %,
/// acima de 5 km/h; a bomba (P25) funciona com alguma válvula aberta.
pub struct AbsUnit;

impl AbsUnit {
    const PORTS: [&'static str; 20] =
        ["P1", "P2", "P3", "P4", "P5", "P7", "P10", "P11", "P18", "P19", "P21", "P24", "P25", "P28", "P35", "P36", "P37", "P38", "P39", "CAR"];
    const P1: usize = 0;
    const P2: usize = 1;
    const WHEELS: [usize; 4] = [2, 3, 4, 5];
    const VALVES: [usize; 4] = [6, 7, 8, 10];
    const GND: usize = 9;
    const LAMP: usize = 11;
    const PUMP: usize = 12;
    const CAR: usize = 19;
    // Modos.
    const P1_OK: usize = 0;
    const IGN: usize = 1;
    const TEST_UNTIL: usize = 2;
    const VALVE: usize = 3;
    const U_ON: f64 = 9.0;
    const U_OFF: f64 = 8.0;
    const V_MIN: f64 = 5.0 * V_PER_KMH;

    /// Escorregamento da roda k em tensão: `(v_ref − v_k) − s·max(v_ref, v_min)`.
    fn slip_root(u: &impl Fn(usize) -> f64, k: usize, s: f64) -> f64 {
        let v_ref = u(Self::CAR) - u(Self::GND);
        let v_k = u(Self::WHEELS[k]) - u(Self::GND);
        (v_ref - v_k) - s * v_ref.max(Self::V_MIN)
    }

    fn threshold(on: bool) -> f64 {
        if on { Self::U_OFF } else { Self::U_ON }
    }
}

impl Model for AbsUnit {
    fn spec(&self) -> Spec {
        let mut s = Spec::new();
        for n in Self::PORTS {
            s = s.port(n, Domain::Electric);
        }
        s = s.mode("p1").mode("ignition").mode("test_until");
        for k in 0..4 {
            s = s.mode(format!("valve{k}"));
        }
        s.roots(7).phase(Phase::Electrical).time_events().output("rpm_FL").output("rpm_FR").output("rpm_RL").output("rpm_RR")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (p1, ign) = (e.mode(Self::P1_OK) != 0.0, e.mode(Self::IGN) != 0.0);
        let active = p1 && ign;
        let testing = e.mode(Self::TEST_UNTIL) != NO_TIME;
        let mut flows = vec![S::cst(0.0); 20];
        path(&mut flows, e, Self::P1, Self::GND, 1.0 / 100.0);
        for k in [Self::P2, Self::CAR].into_iter().chain(Self::WHEELS) {
            path(&mut flows, e, k, Self::GND, 1.0 / R_IN);
        }
        let mut any = false;
        for (k, &out) in Self::VALVES.iter().enumerate() {
            let open = active && e.mode(Self::VALVE + k) != 0.0;
            any |= open;
            path(&mut flows, e, out, Self::P1, if open { 1.0 / R_DRIVER } else { G_OPEN });
        }
        path(&mut flows, e, Self::PUMP, Self::P1, if any { 1.0 / R_DRIVER } else { G_OPEN });
        let lamp = ign && (testing || !p1);
        path(&mut flows, e, Self::LAMP, Self::P2, if lamp { 1.0 / R_DRIVER } else { G_OPEN });
        set_flows(e, &flows);
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_mode(Self::TEST_UNTIL, NO_TIME);
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        let u = |i| v.port(i);
        g[0] = u(Self::P1) - u(Self::GND) - Self::threshold(v.mode(Self::P1_OK) != 0.0);
        g[1] = u(Self::P2) - u(Self::GND) - Self::threshold(v.mode(Self::IGN) != 0.0);
        for k in 0..4 {
            let on = v.mode(Self::VALVE + k) != 0.0;
            g[2 + k] = Self::slip_root(&u, k, if on { 0.1 } else { 0.2 });
        }
        g[6] = u(Self::CAR) - u(Self::GND) - Self::V_MIN;
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let u = |i| c.port(i);
        let was = c.mode(Self::P1_OK) != 0.0 && c.mode(Self::IGN) != 0.0;
        let p1 = band(c.mode(Self::P1_OK) != 0.0, u(Self::P1) - u(Self::GND), Self::U_ON, Self::U_OFF);
        let ign = band(c.mode(Self::IGN) != 0.0, u(Self::P2) - u(Self::GND), Self::U_ON, Self::U_OFF);
        let active = p1 && ign;
        let fast = u(Self::CAR) - u(Self::GND) >= Self::V_MIN;
        let slips: Vec<(f64, f64)> = (0..4).map(|k| (Self::slip_root(&u, k, 0.2), Self::slip_root(&u, k, 0.1))).collect();
        set_flag(c, Self::P1_OK, p1);
        set_flag(c, Self::IGN, ign);
        if active && !was {
            c.set_mode(Self::TEST_UNTIL, c.t() + 2.0);
            c.state_changed();
        }
        let test = c.mode(Self::TEST_UNTIL);
        if test != NO_TIME && (!active || due(c.t(), test)) {
            c.set_mode(Self::TEST_UNTIL, NO_TIME);
            c.state_changed();
        }
        for (k, (hi, lo)) in slips.into_iter().enumerate() {
            let was_open = c.mode(Self::VALVE + k) != 0.0;
            let open = active && fast && if was_open { lo > 0.0 } else { hi >= 0.0 };
            set_flag(c, Self::VALVE + k, open);
        }
    }

    fn next_time_event(&self, v: &View<'_>) -> Option<f64> {
        pending(v.mode(Self::TEST_UNTIL))
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        for (k, &w) in Self::WHEELS.iter().enumerate() {
            let kmh = ((v.port(w) - v.port(Self::GND)) / V_PER_KMH).max(0.0);
            out[k] = kmh / 3.6 / R_WHEEL;
        }
    }
}
