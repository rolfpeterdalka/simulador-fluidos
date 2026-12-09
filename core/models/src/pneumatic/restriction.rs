//! Componentes de seção constante (14.5): estrangulador, placa de orifício,
//! válvula reguladora de fluxo com nível de abertura, elementos de passagem
//! (filtro, lubrificador), silenciador e o escape livre dos conectores abertos.

use super::flow;
use super::iso6358::{B_SILENCER, C_FREE, c_si_nominal, c_si_silencer, mass_flow};
use crate::fault::{self, ERROR_MODE};
use sf_system::{Domain, Eval, Model, Scalar, Spec};

/// Restrição ISO 6358 entre A e B. Com `adjustable`, C = nível · C_max (14.5).
/// Com `clog` (parâmetro de falha e padrão), a falha 1 "componente entupido"
/// usa o q_nN de falha no lugar do nominal (14.5).
pub struct Restriction {
    /// q_nN padrão da classe, em kg/s.
    pub q_nn: f64,
    pub adjustable: bool,
    pub clog: Option<(&'static str, f64)>,
}

/// q_nN de falha do componente entupido: 10 l/min (14.5), em kg/s.
pub const CLOG_QNN: f64 = 10.0 / 46405.0;

impl Model for Restriction {
    fn spec(&self) -> Spec {
        let s = Spec::new().port("A", Domain::Pneumatic).port("B", Domain::Pneumatic);
        let s = if self.adjustable { s.param("level", 1.0).param("qNN", self.q_nn) } else { s.param("qNN", self.q_nn) };
        match self.clog {
            Some((name, default)) => s.param(ERROR_MODE, 0.0).param(name, default),
            None => s,
        }
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (level, q) = if self.adjustable { (e.param(0).clamp(0.0, 1.0), e.param(1)) } else { (1.0, e.param(0)) };
        let k = usize::from(self.adjustable) + 1;
        let q = if self.clog.is_some() && fault::case(e.param(k)) == 1 { e.param(k + 1) } else { q };
        let m = flow(c_si_nominal(q) * level, e.port(0), e.port(1));
        e.set_flow(0, m);
        e.set_flow(1, -m);
    }
}

/// Descarga para a atmosfera por um conector.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum VentKind {
    /// Silenciador: q_nN (padrão 2050 l/min) e b = 0,3 (14.2).
    Silencer,
    /// Escape livre de conector aberto (3.4): C = 20 l/(s·bar), b = 0,4 (Modelo proposto).
    Free,
}

pub struct Vent {
    pub p_atm: f64,
    pub kind: VentKind,
}

// Silenciador: falha 1 entupido, com `qNN_err` no lugar do q_nN.

/// q_nN padrão do silenciador (2050 l/min) em kg/s.
pub const SILENCER_QNN: f64 = 2050.0 / 46405.0;

impl Model for Vent {
    fn spec(&self) -> Spec {
        let s = Spec::new().port("A", Domain::Pneumatic);
        match self.kind {
            VentKind::Silencer => s.param("qNN", SILENCER_QNN).param(ERROR_MODE, 0.0).param("qNN_err", CLOG_QNN),
            VentKind::Free => s,
        }
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let p = e.port(0);
        let atm = S::cst(self.p_atm);
        let m = match self.kind {
            VentKind::Silencer => {
                let q = if fault::case(e.param(1)) == 1 { e.param(2) } else { e.param(0) };
                mass_flow(c_si_silencer(q), B_SILENCER, p, atm)
            }
            VentKind::Free => flow(C_FREE, p, atm),
        };
        e.set_flow(0, m);
    }
}
