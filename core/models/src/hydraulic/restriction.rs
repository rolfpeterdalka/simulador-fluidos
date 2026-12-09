//! Válvulas de seção constante e passagens (15.6): estrangulamento, placa de
//! orifício, estrangulador ajustável, válvula de fechamento, mangueira,
//! filtro, resfriador e aquecedor; distribuidores como junção ideal.

use super::{k_of, orifice};
use crate::fault::{self, ERROR_MODE};
use sf_system::{Domain, Eval, Model, Scalar, Spec, View};

/// Escala do gráfico Δp × q da janela de propriedades (15.2): só exibição.
pub const TQ: f64 = 20.0 / 60_000.0;
pub const TP: f64 = 2e6;

/// 1 bar·min²/l² em Pa·s²/m⁶ (15.1).
pub const BAR_MIN2_L2: f64 = 3.6e14;

/// Falhas de uma restrição (11.1).
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum RestrictionFault {
    None,
    /// 1 componente entupido: a resistência de falha (padrão 38,4 bar·min²/l²) no lugar da nominal.
    Clog,
    /// Válvula de fechamento: 1 alavanca girada 90° (nível invertido), 2 sempre aberta, 3 sempre fechada.
    Shutoff,
}

/// Resistência de falha do componente entupido (15.10).
pub const CLOG_RT: f64 = 38.4 * BAR_MIN2_L2;

/// Restrição turbulenta entre A e B (15.2); com `adjustable`, k = nível·k_max.
pub struct Restriction {
    /// R_H padrão da classe.
    pub r_h: f64,
    pub adjustable: bool,
    pub fault: RestrictionFault,
}

impl Model for Restriction {
    fn spec(&self) -> Spec {
        let mut s = Spec::new().port("A", Domain::Hydraulic).port("B", Domain::Hydraulic);
        if self.adjustable {
            s = s.param("level", 1.0);
        }
        s = s.param("rT", self.r_h).param("tq", TQ).param("tp", TP);
        match self.fault {
            RestrictionFault::None => s,
            RestrictionFault::Clog => s.param(ERROR_MODE, 0.0).param("rT_err", CLOG_RT),
            RestrictionFault::Shutoff => s.param(ERROR_MODE, 0.0),
        }
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (level, r) = if self.adjustable { (e.param(0).clamp(0.0, 1.0), e.param(1)) } else { (1.0, e.param(0)) };
        let k = usize::from(self.adjustable) + 3;
        let case = if self.fault == RestrictionFault::None { 0 } else { fault::case(e.param(k)) };
        let (level, r) = match (self.fault, case) {
            (RestrictionFault::Clog, 1) => (level, e.param(k + 1)),
            (RestrictionFault::Shutoff, 1) => (1.0 - level, r),
            (RestrictionFault::Shutoff, 2) => (1.0, r),
            (RestrictionFault::Shutoff, 3) => (0.0, r),
            _ => (level, r),
        };
        let q = orifice(k_of(r) * level, e.port(0) - e.port(1));
        e.set_flow(0, q);
        e.set_flow(1, -q);
    }
}

/// Distribuidor (15.6, Modelo proposto): passagem ideal entre todos os
/// conectores, unidos pela montagem; `rT` fica como parâmetro da classe.
/// Com manômetro, saída da pressão relativa.
pub struct Distributor {
    pub p_atm: f64,
    pub ports: Vec<&'static str>,
    pub gauge: bool,
}

impl Model for Distributor {
    fn spec(&self) -> Spec {
        let mut s = Spec::new();
        for p in &self.ports {
            s = s.port(*p, Domain::Hydraulic);
        }
        s = s.param("rT", 0.04 * BAR_MIN2_L2).param("tq", TQ).param("tp", TP);
        if self.gauge { s.output("p") } else { s }
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        for i in 0..self.ports.len() {
            e.set_flow(i, S::cst(0.0));
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        if self.gauge {
            out[0] = v.port(0) - self.p_atm;
        }
    }
}
