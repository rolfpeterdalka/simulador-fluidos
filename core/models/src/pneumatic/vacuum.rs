//! Vácuo (14.12, Modelo proposto): geradores de vácuo (ejetor, com e sem
//! expulsor), ventosas, válvula de vácuo e válvula de eficiência.

use super::iso6358::{C_FREE, c_si_critical_at_6bar, c_si_nominal};
use super::{DP_BALL, flow, hysteresis};
use crate::constants::{G, R_AIR, T0};
use crate::laws::{clamp, opening};
use sf_system::{Domain, Eval, EventCtx, InitCtx, Model, Phase, Scalar, Spec, VarKind, View};
use std::f64::consts::PI;

/// Gerador de vácuo: C1 alimentação (consumo crítico de `qn_ac` a 0,6 MPa,
/// descarga interna para a atmosfera), C2 conector de vácuo.
/// `ε = clamp(p1,rel / dp_max, 0, 1)`, `p_lim = p_atm + ε·pu_min`,
/// sucção `ε·qns_max·clamp((p_v − p_lim)/(p_atm − p_lim), 0, 1)`.
pub struct VacuumGenerator {
    pub p_atm: f64,
    /// Padrões da classe: pu_min, dp_max, qn_ac, qns_max (SI).
    pub defaults: [f64; 4],
}

impl VacuumGenerator {
    /// Tipo 05 H: vácuo alto, sucção baixa.
    pub const TYPE_05H: [f64; 4] = [-8.5e4, 5e5, 11.6 / 46405.0, 6.0 / 46405.0];
    /// Tipo 05 L: vácuo baixo, sucção alta.
    pub const TYPE_05L: [f64; 4] = [-6e4, 6e5, 12.0 / 46405.0, 15.0 / 46405.0];
}

impl Model for VacuumGenerator {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("C1", Domain::Pneumatic)
            .port("C2", Domain::Pneumatic)
            .param("pu_min", self.defaults[0])
            .param("dp_max", self.defaults[1])
            .param("qn_ac", self.defaults[2])
            .param("qns_max", self.defaults[3])
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (consumption, suction) = ejector(self.p_atm, e.port(0), e.port(1), [e.param(0), e.param(1), e.param(2), e.param(3)]);
        e.set_flow(0, consumption);
        e.set_flow(1, suction);
    }
}

/// Consumo (de C1 para a atmosfera) e sucção (para dentro pelo conector de
/// vácuo) do ejetor, com os parâmetros pu_min, dp_max, qn_ac e qns_max.
fn ejector<S: Scalar>(p_atm: f64, p1: S, pv: S, [pu_min, dp_max, q_ac, q_s]: [f64; 4]) -> (S, S) {
    let (pu_min, dp_max) = (pu_min.min(0.0), dp_max.max(1.0));
    let consumption = flow(c_si_critical_at_6bar(q_ac), p1, S::cst(p_atm));
    let eps = clamp((p1 - p_atm) / dp_max, 0.0, 1.0);
    let depth = eps * (-pu_min);
    let suction = if depth.value() > 1e-6 {
        let p_lim = -depth + p_atm;
        eps * q_s * clamp((pv - p_lim) / depth, 0.0, 1.0)
    } else {
        S::cst(0.0)
    };
    (consumption, suction)
}

/// Ejetor com expulsor (Modelo proposto): o ejetor de 14.12 e um
/// reservatório `vol` que enche por uma retenção a partir de C1 enquanto há
/// alimentação. Sem alimentação (p_res − p1 acima de 0,05 MPa, plena
/// abertura em 0,1 MPa) a válvula de impulso abre e o reservatório descarrega
/// pelo conector de vácuo C2, soltando a peça. Saída: abertura da válvula de
/// impulso.
pub struct EjectorPulse {
    pub p_atm: f64,
}

impl EjectorPulse {
    /// Retenção de carga e válvula de impulso (Modelo proposto).
    const Q_CHARGE: f64 = 50.0 / 46405.0;
    const Q_PULSE: f64 = 50.0 / 46405.0;
    const PULSE_P0: f64 = 5e4;
    const PULSE_DP: f64 = 5e4;

    fn flows<S: Scalar>(p1: S, p2: S, pr: S) -> (S, S, S) {
        let charge = opening(p1 - pr, 0.0, DP_BALL) * flow(c_si_nominal(Self::Q_CHARGE), p1, pr);
        let x = opening(pr - p1, Self::PULSE_P0, Self::PULSE_DP);
        (charge, x * flow(c_si_nominal(Self::Q_PULSE), pr, p2), x)
    }
}

impl Model for EjectorPulse {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("C1", Domain::Pneumatic)
            .port("C2", Domain::Pneumatic)
            .param("pu_min", -8.5e4)
            .param("dp_max", 4.25e5)
            .param("qn_ac", 11.6 / 46405.0)
            .param("qns_max", 6.0 / 46405.0)
            .param("vol", 5e-5)
            .state("p_res", VarKind::Pressure)
            .output("PIC_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (p1, p2, pr) = (e.port(0), e.port(1), e.var(0));
        let (consumption, suction) = ejector(self.p_atm, p1, p2, [e.param(0), e.param(1), e.param(2), e.param(3)]);
        let (charge, pulse, _) = Self::flows(p1, p2, pr);
        e.set_flow(0, consumption + charge);
        e.set_flow(1, suction - pulse);
        let vol = e.param(4).max(1e-9);
        e.set_res(0, e.var_dot(0) * (vol / (R_AIR * T0)) - (charge - pulse));
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_var(0, self.p_atm);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = Self::flows(v.port(0), v.port(1), v.var(0)).2;
    }
}

/// Válvula de vácuo ajustável (14.12): comparador de vácuo no piloto C3 que
/// comuta uma 3/2 normalmente fechada (C1 alimentação, C2 saída, escape
/// interno) quando p_C3,rel ≤ p0 e volta acima de p0 + 0,005 MPa (Modelo
/// proposto, a histerese da válvula de sequência).
pub struct VacuumValve {
    pub p_atm: f64,
}

impl VacuumValve {
    fn vacuum(&self, p3: f64) -> f64 {
        self.p_atm - p3
    }
}

impl Model for VacuumValve {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("C1", Domain::Pneumatic)
            .port("C2", Domain::Pneumatic)
            .port("C3", Domain::Pneumatic)
            .param("p0", -2.5e4)
            .param("qNN", 100.0 / 46405.0)
            .mode("open")
            .roots(2)
            .phase(Phase::Mechanical)
            .output("PIC_DV_x")
            .output("PIC_PV_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (p1, p2) = (e.port(0), e.port(1));
        let c = c_si_nominal(e.param(1));
        let open = e.mode(0);
        let m12 = flow(c, p1, p2) * open;
        let m2x = flow(c, p2, S::cst(self.p_atm)) * (1.0 - open);
        e.set_flow(0, m12);
        e.set_flow(1, -m12 + m2x);
        e.set_flow(2, S::cst(0.0));
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        let u = self.vacuum(v.port(2));
        g[0] = u + v.param(0);
        g[1] = u + v.param(0) + DP_BALL;
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let (u, on) = (self.vacuum(c.port(2)), -c.param(0));
        let open = hysteresis(c.mode(0) != 0.0, u, on, on - DP_BALL);
        let m = if open { 1.0 } else { 0.0 };
        if m != c.mode(0) {
            c.set_mode(0, m);
            c.state_changed();
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = v.mode(0);
        out[1] = opening(self.vacuum(v.port(2)), -v.param(0) - DP_BALL, DP_BALL);
    }
}

/// Válvula de eficiência de vácuo (Modelo proposto): entre a ventosa (C1) e
/// o gerador (C2), com a vazão q_max a Δp = p1 − p2 = 50 kPa enquanto Δp
/// fica abaixo da pressão da mola ps_min; daí até ps_max a mola cede e a
/// vazão cai para q_min (ventosa sem peça). Saída: fechamento (0 a 1).
pub struct EfficiencyValve {
    pub p_atm: f64,
}

impl EfficiencyValve {
    /// Δp da vazão de referência dos parâmetros.
    const DP_REF: f64 = 5e4;

    fn closed<S: Scalar>(p1: S, p2: S, ps_min: f64, ps_max: f64) -> S {
        opening(p1 - p2, ps_min, (ps_max - ps_min).max(1.0))
    }
}

impl Model for EfficiencyValve {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("C1", Domain::Pneumatic)
            .port("C2", Domain::Pneumatic)
            .param("ps_min", 1e4)
            .param("ps_max", 2e4)
            .param("q_min", 1.9 / 46405.0)
            .param("q_max", 4.0 / 46405.0)
            .output("PIC_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (p1, p2) = (e.port(0), e.port(1));
        // Vazão por unidade de C no ponto de referência (p1 = p_atm).
        let unit = flow(1.0, self.p_atm, self.p_atm - Self::DP_REF);
        let (c_min, c_max) = (e.param(2) / unit, e.param(3) / unit);
        let s = Self::closed(p1, p2, e.param(0), e.param(1));
        let c = -s * (c_max - c_min) + c_max;
        let m = c * flow(1.0, p1, p2);
        e.set_flow(0, m);
        e.set_flow(1, -m);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = Self::closed(v.port(0), v.port(1), v.param(0), v.param(1));
    }
}

/// Ventosa sem parâmetros (versão FS4): apoiada (`attached`, só no modelo,
/// como na ventosa, D57) veda o conector; levantada, aberta para a atmosfera.
pub struct SuctionCupFs4 {
    pub p_atm: f64,
}

impl Model for SuctionCupFs4 {
    fn spec(&self) -> Spec {
        Spec::new().port("A", Domain::Pneumatic).param("attached", 0.0)
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let m = if e.param(0) == 0.0 { flow(C_FREE, e.port(0), S::cst(self.p_atm)) } else { S::cst(0.0) };
        e.set_flow(0, m);
    }
}

/// Ventosa: levantada (entrada `attached` = 0), o conector fica aberto para a
/// atmosfera; apoiada, só entra o vazamento `qLeak·√((p_atm − p_v)/p_atm)`.
/// Saídas: posição e carga presa (`(p_atm − p_v)·π·D²/4 ≥ s·m·g`).
pub struct SuctionCup {
    pub p_atm: f64,
}

impl SuctionCup {
    /// Abaixo desta razão a raiz do vazamento vira reta (derivada finita).
    const U_LIN: f64 = 1e-3;

    fn held(&self, v: &View<'_>) -> bool {
        let (d, m, s) = (v.param(0), v.param(1), v.param(2));
        v.param(4) != 0.0 && (self.p_atm - v.port(0)) * PI * d * d / 4.0 >= s * m * G
    }
}

impl Model for SuctionCup {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("A", Domain::Pneumatic)
            .param("d", 0.02)
            .param("m", 0.1)
            .param("s", 1.0)
            .param("qLeak", 0.0)
            .param("attached", 0.0)
            .output("PIC_x")
            .output("PIC_x2")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let pv = e.port(0);
        let m = if e.param(4) == 0.0 {
            flow(C_FREE, pv, S::cst(self.p_atm))
        } else {
            let u = (-pv + self.p_atm) / self.p_atm;
            let root = if u.value() <= 0.0 {
                S::cst(0.0)
            } else if u.value() < Self::U_LIN {
                u * (Self::U_LIN.sqrt() / Self::U_LIN)
            } else {
                u.sqrt()
            };
            -(root * e.param(3))
        };
        e.set_flow(0, m);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = if v.param(4) != 0.0 { 1.0 } else { 0.0 };
        out[1] = if self.held(v) { 1.0 } else { 0.0 };
    }
}
