//! Válvulas direcionais hidráulicas configuráveis (15.11): mesmo modelo de
//! comutação de 14.7, cada caminho aberto com a lei turbulenta e a
//! resistência `rT` de uma borda de comando (padrão 0,164 bar·min²/l²).
//! Piloto direto em HL/HR; alimentação externa do pré-estágio em SEL/SER
//! (Modelo proposto); não há mola pneumática.

use super::restriction::BAR_MIN2_L2;
use super::{k_of, orifice};
use crate::directional::{Directional, PathLaw};
use sf_system::{Domain, Scalar};

pub struct HydLaw;

impl PathLaw for HydLaw {
    const DOMAIN: Domain = Domain::Hydraulic;
    const PARAM: (&'static str, f64) = ("rT", 0.164 * BAR_MIN2_L2);
    const PILOT: [&'static str; 2] = ["HL", "HR"];
    const STAGE: [&'static str; 2] = ["SEL", "SER"];
    const AIR_SPRING: Option<[&'static str; 2]> = None;

    fn flow<S: Scalar>(r_t: f64, w: f64, pa: S, pb: S) -> S {
        orifice(k_of(r_t) * w, pa - pb)
    }
}

pub type HydDirectional = Directional<HydLaw>;
