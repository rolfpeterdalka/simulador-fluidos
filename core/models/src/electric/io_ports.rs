//! Portas de E/S externa (13.3, 13.4; OPCIONAL): o lado elétrico dos
//! componentes de E/S. A ligação externa (módulo USB, OPC, DDE) escreve e lê
//! os parâmetros de simulação e as saídas; sem ela, `connected` fica em 0 e
//! os parâmetros valem como ajustados (Modelo proposto).
//!
//! - Porta de entrada do simulador (8 bits): o bit k de `BITMASK` liga 24 V
//!   em Ck; `BEHAVIOR` inverso (2) inverte os bits.
//! - Porta de saída do simulador (8 bits): Ck com `R` para a terra; o bit k
//!   vale 1 com corrente de pelo menos `iMin`; saída `BITMASK`.
//! - Entrada analógica (4 canais): Ck com a tensão `vk`, limitada à faixa (0:
//!   0 a 10 V; 1: −10 a 10 V). Saída analógica (2 canais): lê C1 e C2 (1 MΩ).
//! - E/S universal: entrada liga 24 V em A com `mode` = 1 (clique);
//!   saída dá `mode` = 1 com A em pelo menos 12 V (1 MΩ).
//! - Distribuidor multipinos: sem conectores elétricos.

use super::{G_OPEN, R_SOURCE, flag};
use crate::logic::io::V_OUTPUT;
use sf_system::{Domain, Eval, EventCtx, Model, Phase, Scalar, Spec, View};

/// `DDEInOutMode` inverso.
const INVERSE: f64 = 2.0;
/// Impedância das entradas analógicas e da E/S universal (Ω).
const R_READ: f64 = 1e6;
/// Limiar da saída universal (Modelo proposto: metade de 24 V).
const V_UNIVERSAL: f64 = 12.0;

fn bit(mask: f64, k: usize, behavior: f64) -> bool {
    let on = (mask.max(0.0).round() as u64 >> k) & 1 == 1;
    on != (behavior.round() == INVERSE)
}

fn analog_range(mode: f64) -> (f64, f64) {
    if mode.round() == 1.0 { (-10.0, 10.0) } else { (0.0, 10.0) }
}

fn channels(n: usize) -> Vec<String> {
    (1..=n).map(|k| format!("C{k}")).collect()
}

/// Porta de entrada do simulador, 8 bits digitais.
pub struct DigitalInPort;

impl Model for DigitalInPort {
    fn spec(&self) -> Spec {
        let s = channels(8).into_iter().fold(Spec::new(), |s, c| s.port(c, Domain::Electric));
        s.param("BITMASK", 0.0).param("BEHAVIOR", 0.0).output("connected")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (mask, behavior) = (e.param(0), e.param(1));
        for k in 0..8 {
            let v = e.port(k);
            e.set_flow(k, if bit(mask, k, behavior) { (v - V_OUTPUT) / R_SOURCE } else { v * G_OPEN });
        }
    }

    fn outputs(&self, _v: &View<'_>, out: &mut [f64]) {
        out[0] = 0.0;
    }
}

/// Porta de saída do simulador, 8 bits digitais.
pub struct DigitalOutPort;

const DO_BEHAVIOR: usize = 0;
const DO_R: usize = 1;
const DO_IMIN: usize = 2;

impl Model for DigitalOutPort {
    fn spec(&self) -> Spec {
        let mut s = channels(8).into_iter().fold(Spec::new(), |s, c| s.port(c, Domain::Electric));
        s = s.param("BEHAVIOR", 0.0).param("R", 1000.0).param("iMin", 0.01);
        for k in 0..8 {
            s = s.mode(format!("bit{k}"));
        }
        s.roots(8).phase(Phase::Electrical).output("BITMASK").output("connected")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let r = e.param(DO_R).max(1e-9);
        for k in 0..8 {
            let v = e.port(k);
            e.set_flow(k, v / r);
        }
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        let (r, i_min) = (v.param(DO_R).max(1e-9), v.param(DO_IMIN));
        for (k, g) in g.iter_mut().enumerate().take(8) {
            *g = v.port(k).abs() / r - i_min;
        }
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let (r, i_min) = (c.param(DO_R).max(1e-9), c.param(DO_IMIN));
        for k in 0..8 {
            let on = c.port(k).abs() / r >= i_min;
            if on != (c.mode(k) != 0.0) {
                c.set_mode(k, flag(on));
                c.state_changed();
            }
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let inverse = v.param(DO_BEHAVIOR).round() == INVERSE;
        out[0] = (0..8).filter(|&k| (v.mode(k) != 0.0) != inverse).map(|k| (1u32 << k) as f64).sum();
        out[1] = 0.0;
    }
}

/// Porta de entrada analógica do simulador (4 canais).
pub struct AnalogInPort;

impl Model for AnalogInPort {
    fn spec(&self) -> Spec {
        let s = channels(4).into_iter().fold(Spec::new(), |s, c| s.port(c, Domain::Electric));
        s.param("v1", 0.0).param("v2", 0.0).param("v3", 0.0).param("v4", 0.0).param("range_mode", 0.0).param("BEHAVIOR", 0.0).output("connected")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (lo, hi) = analog_range(e.param(4));
        for k in 0..4 {
            let target = e.param(k).clamp(lo, hi);
            let v = e.port(k);
            e.set_flow(k, (v - target) / R_SOURCE);
        }
    }

    fn outputs(&self, _v: &View<'_>, out: &mut [f64]) {
        out[0] = 0.0;
    }
}

/// Porta de saída analógica do simulador (2 canais).
pub struct AnalogOutPort;

impl Model for AnalogOutPort {
    fn spec(&self) -> Spec {
        let s = channels(2).into_iter().fold(Spec::new(), |s, c| s.port(c, Domain::Electric));
        s.param("range_mode", 0.0).param("BEHAVIOR", 0.0).output("v1").output("v2").output("connected")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        for k in 0..2 {
            let v = e.port(k);
            e.set_flow(k, v / R_READ);
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let (lo, hi) = analog_range(v.param(0));
        out[0] = v.port(0).clamp(lo, hi);
        out[1] = v.port(1).clamp(lo, hi);
        out[2] = 0.0;
    }
}

/// E/S universal: entrada (fonte de 24 V em A com `mode`) ou saída (lê A).
pub struct UniversalIo {
    pub input: bool,
}

impl Model for UniversalIo {
    fn spec(&self) -> Spec {
        let s = Spec::new().port("A", Domain::Electric);
        if self.input { s.param("mode", 0.0) } else { s.mode("mode").roots(1).phase(Phase::Electrical).output("mode") }
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let v = e.port(0);
        let i = if !self.input {
            v / R_READ
        } else if e.param(0) >= 0.5 {
            (v - V_OUTPUT) / R_SOURCE
        } else {
            v * G_OPEN
        };
        e.set_flow(0, i);
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        if !self.input {
            g[0] = v.port(0) - V_UNIVERSAL;
        }
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        if !self.input {
            let on = c.port(0) >= V_UNIVERSAL;
            if on != (c.mode(0) != 0.0) {
                c.set_mode(0, flag(on));
                c.state_changed();
            }
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        if !self.input {
            out[0] = v.mode(0);
        }
    }
}

/// Distribuidor multipinos: só os bits trocados com a ligação externa.
pub struct MultiPinPlug;

impl Model for MultiPinPlug {
    fn spec(&self) -> Spec {
        Spec::new().param("BITMASK", 0.0).param("BITMASK_OUT", 0.0).output("connected")
    }

    fn residual<S: Scalar>(&self, _e: &mut Eval<'_, S>) {}

    fn outputs(&self, _v: &View<'_>, out: &mut [f64]) {
        out[0] = 0.0;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn bits_e_comportamento_inverso() {
        assert!(bit(5.0, 0, 0.0) && !bit(5.0, 1, 0.0) && bit(5.0, 2, 0.0));
        assert!(!bit(5.0, 0, INVERSE) && bit(5.0, 1, INVERSE));
    }
}
