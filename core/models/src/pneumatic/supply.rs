//! Alimentação (14.4, 14.8): fonte de ar e compressores, reservatório e
//! unidade de tratamento de ar (filtro e regulador com alívio).

use super::flow;
use super::iso6358::{C_FREE, c_si_nominal};
use crate::constants::{R_AIR, T0, V_NODE_PNEUMATIC};
use crate::fault::{self, ERROR_MODE};
use crate::laws::{clamp, closing, opening};
use sf_system::{Domain, Eval, InitCtx, Model, Scalar, Spec, VarKind, View};

/// Fonte de ar comprimido e compressores (14.4, Modelo proposto): vazão
/// máxima até perto da pressão de trabalho, zero nela, alívio acima.
/// O volume `vol` é somado ao nó de saída pela montagem.
pub struct AirSupply {
    pub p_atm: f64,
    /// Compressor com conector de aspiração B (sem fluxo no modelo).
    pub intake: bool,
}

impl AirSupply {
    pub const P_NOM: usize = 0;
    pub const Q_NOM: usize = 1;
    pub const VOL: usize = 2;
}

impl Model for AirSupply {
    fn spec(&self) -> Spec {
        let mut s = Spec::new().port("A", Domain::Pneumatic);
        if self.intake {
            s = s.port("B", Domain::Pneumatic);
        }
        s = s.param("pNom", 6e5).param("qNom", 1000.0 / 46405.0).param("vol", 1e-4).output("pNom2");
        if !self.intake {
            s = s.output("p");
        }
        s
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let p_nom = e.param(Self::P_NOM);
        let q_max = e.param(Self::Q_NOM).max(0.0);
        let p_set = self.p_atm + p_nom;
        let band = (0.005 * p_nom.abs()).max(1e3);
        let s = clamp((-e.port(0) + p_set) / band, -1.0, 1.0);
        e.set_flow(0, -(s * q_max));
        if self.intake {
            e.set_flow(1, S::cst(0.0));
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = v.param(Self::P_NOM);
        if !self.intake {
            out[1] = v.port(0) - self.p_atm;
        }
    }
}

/// Reservatório (14.8): volume com pressão própria, alimentado por um bocal
/// de C = 20 l/(s·bar) em cada conector.
pub struct Reservoir {
    pub p_atm: f64,
    /// Nomes dos conectores (A, ou A e B).
    pub ports: Vec<&'static str>,
    /// A classe tem pressão inicial `p0`.
    pub with_p0: bool,
}

impl Model for Reservoir {
    fn spec(&self) -> Spec {
        let mut s = Spec::new();
        for p in &self.ports {
            s = s.port(*p, Domain::Pneumatic);
        }
        s = s.state("p", VarKind::Pressure).param("vol", 4e-4);
        if self.with_p0 {
            s = s.param("p0", 0.0);
        }
        s.output("p")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let pv = e.var(0);
        let mut total = S::cst(0.0);
        for k in 0..self.ports.len() {
            let m = flow(C_FREE, e.port(k), pv);
            e.set_flow(k, m);
            total += m;
        }
        let cap = e.param(0).max(1e-9) / (R_AIR * T0);
        e.set_res(0, e.var_dot(0) * cap - total);
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        let p0 = if self.with_p0 { c.param(1) } else { 0.0 };
        c.set_var(0, self.p_atm + p0);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = v.var(0) - self.p_atm;
    }
}

/// Faixa de regulagem dos reguladores sem parâmetro próprio (Modelo proposto,
/// igual ao padrão `dp1` das redutoras).
pub const DP_REGULATOR: f64 = 5e4;

/// Unidade de tratamento simplificada (14.4): filtro (q_nN_f) até um nó
/// interno e regulador com alívio (p0_r, q_nN_r) até a saída C2.
pub struct ServiceUnit {
    pub p_atm: f64,
}

impl Model for ServiceUnit {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("C1", Domain::Pneumatic)
            .port("C2", Domain::Pneumatic)
            .state("p_i", VarKind::Pressure)
            .param("p0_r", 4e5)
            .param("qNN_r", 750.0 / 46405.0)
            .param("qNN_f", 1000.0 / 46405.0)
            .param(ERROR_MODE, 0.0)
            .param("qNN_f_err", 10.0 / 46405.0)
            .output("p_manometer")
            .output("PIC_PV_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (p1, p2, pi) = (e.port(0), e.port(1), e.var(0));
        // Falha 1 (11.1): filtro entupido, com o q_nN de falha.
        let q_f = if fault::case(e.param(3)) == 1 { e.param(4) } else { e.param(2) };
        let (p0, c_r, c_f) = (e.param(0), c_si_nominal(e.param(1)), c_si_nominal(q_f));
        let m_filter = flow(c_f, p1, pi);
        let p2_rel = p2 - self.p_atm;
        let m_in = closing(p2_rel, p0, DP_REGULATOR) * flow(c_r, pi, p2);
        let m_relief = opening(p2_rel, p0, DP_REGULATOR) * flow(c_r, p2, S::cst(self.p_atm));
        e.set_flow(0, m_filter);
        e.set_flow(1, -m_in + m_relief);
        e.set_res(0, e.var_dot(0) * (V_NODE_PNEUMATIC / (R_AIR * T0)) - (m_filter - m_in));
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_var(0, self.p_atm);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let p2_rel = v.port(1) - self.p_atm;
        out[0] = p2_rel;
        out[1] = closing(p2_rel, v.param(0), DP_REGULATOR);
    }
}

/// Unidade de conservação com válvula de abertura (Modelo proposto, D124):
/// filtro (q_nN_f) até um nó interno, regulador com alívio (p0_r, q_nN_r)
/// até um segundo nó (o do manômetro) e válvula 3/2 de abertura (q_nN_dv).
/// `posNo` 1: fechada, C2 em escape; 2: aberta, do regulador para C2.
pub struct StartupValve {
    pub p_atm: f64,
}

impl StartupValve {
    const POS: usize = 0;
    const P0: usize = 1;
    const QF: usize = 2;
    const QR: usize = 3;
    const QDV: usize = 4;

    fn open(pos: f64) -> bool {
        pos.round() == 2.0
    }
}

impl Model for StartupValve {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("C1", Domain::Pneumatic)
            .port("C2", Domain::Pneumatic)
            .state("p_i", VarKind::Pressure)
            .state("p_r", VarKind::Pressure)
            .param("posNo", 1.0)
            .param("p0_r", 4e5)
            .param("qNN_f", 1000.0 / 46405.0)
            .param("qNN_r", 110.0 / 46405.0)
            .param("qNN_dv", 500.0 / 46405.0)
            .param(ERROR_MODE, 0.0)
            .param("qNN_f_err", 10.0 / 46405.0)
            .output("p_manometer")
            .output("PIC_DV_x")
            .output("PIC_PV_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (p1, p2, pi, pr) = (e.port(0), e.port(1), e.var(0), e.var(1));
        let atm = S::cst(self.p_atm);
        // Falha 1 (11.1): filtro entupido, com o q_nN de falha.
        let q_f = if fault::case(e.param(5)) == 1 { e.param(6) } else { e.param(Self::QF) };
        let (p0, c_r, c_dv) = (e.param(Self::P0), c_si_nominal(e.param(Self::QR)), c_si_nominal(e.param(Self::QDV)));
        let m_filter = flow(c_si_nominal(q_f), p1, pi);
        let pr_rel = pr - self.p_atm;
        let m_reg = closing(pr_rel, p0, DP_REGULATOR) * flow(c_r, pi, pr);
        let m_relief = opening(pr_rel, p0, DP_REGULATOR) * flow(c_r, pr, atm);
        let (m_out, m_exhaust) = if Self::open(e.param(Self::POS)) { (flow(c_dv, pr, p2), S::cst(0.0)) } else { (S::cst(0.0), flow(c_dv, p2, atm)) };
        e.set_flow(0, m_filter);
        e.set_flow(1, -m_out + m_exhaust);
        let cap = V_NODE_PNEUMATIC / (R_AIR * T0);
        e.set_res(0, e.var_dot(0) * cap - (m_filter - m_reg));
        e.set_res(1, e.var_dot(1) * cap - (m_reg - m_relief - m_out));
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_var(0, self.p_atm);
        c.set_var(1, self.p_atm);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let pr_rel = v.var(1) - self.p_atm;
        out[0] = pr_rel;
        out[1] = if Self::open(v.param(Self::POS)) { 1.0 } else { 0.0 };
        out[2] = closing(pr_rel, v.param(Self::P0), DP_REGULATOR);
    }
}

/// Separador de sistemas (modelo de linha, D124): a linha desenhada não
/// liga as duas pontas; A e B ficam fechados, sem vazão.
pub struct SystemSeparator;

impl Model for SystemSeparator {
    fn spec(&self) -> Spec {
        Spec::new().port("A", Domain::Pneumatic).port("B", Domain::Pneumatic)
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        e.set_flow(0, S::cst(0.0));
        e.set_flow(1, S::cst(0.0));
    }
}
