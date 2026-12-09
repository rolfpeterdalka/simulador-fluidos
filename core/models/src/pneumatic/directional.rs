//! Válvulas direcionais pneumáticas configuráveis de 2 a 8 vias (14.7): cada
//! caminho aberto é uma restrição ISO 6358 com o q_nN da válvula (padrão
//! 60 l/min). O modelo comum fica em `crate::directional`.

use super::flow;
use super::iso6358::c_si_nominal;
use crate::directional::{Directional, PathLaw};
use sf_system::{Domain, Scalar};

pub struct PneuLaw;

impl PathLaw for PneuLaw {
    const DOMAIN: Domain = Domain::Pneumatic;
    const PARAM: (&'static str, f64) = ("qNN", 60.0 / 46405.0);
    const PILOT: [&'static str; 2] = ["PL", "PR"];
    const STAGE: [&'static str; 2] = ["PLE", "PRE"];
    const AIR_SPRING: Option<[&'static str; 2]> = Some(["SEL", "SER"]);

    fn flow<S: Scalar>(q_nn: f64, w: f64, pa: S, pb: S) -> S {
        flow(c_si_nominal(q_nn) * w, pa, pb)
    }
}

pub type PneuDirectional = Directional<PneuLaw>;
