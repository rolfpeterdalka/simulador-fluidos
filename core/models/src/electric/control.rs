//! Elementos de regulação (16.10): proporcional, integrador, derivativo, PT1,
//! PT2, histerese, limitador, somador de três entradas e amplificador
//! diferencial. Entradas `u` (`x`, `w`) com `R_In` para a terra; saída `y`
//! com `R_Out`, em relação à terra.
//!
//! Com alimentação por potenciais (`A1` positivo, `A2` negativo, cada um com a
//! sua resistência para a terra): com os dois acima de `vMinSupplyA1` a saída
//! fica limitada a ±rendimento·min(A1, −A2); só um ligado, o potencial dele
//! passa para a saída; nenhum, a saída fica aberta. Versões de diagrama de
//! blocos: sem alimentação nem limite.
//!
//! Modelo proposto: o integrador congela enquanto a saída satura (como no
//! PID); o derivativo é um DT1 com a constante `TP` do Anexo A; a histerese
//! alimentada dá ±15 V dentro da faixa.

use super::G_OPEN;
use sf_system::{Domain, Eval, EventCtx, Model, Phase, Scalar, Spec, VarKind, View};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ElementKind {
    Gain,
    Integrator,
    Derivator,
    Pt1,
    Pt2,
    Hysteresis,
    Limiter,
    Add3,
    Differential,
}

pub struct ControlElement {
    pub kind: ElementKind,
    /// Alimentação por A1 e A2 (`ET.Controller.*`).
    pub supplied: bool,
}

/// Nível da histerese alimentada (dentro da faixa).
const HYST_LEVEL: f64 = 15.0;

// Modos.
const ON1: usize = 0;
const ON2: usize = 1;
const HIGH: usize = 2;

impl ControlElement {
    /// Parâmetros próprios do tipo (SI), antes dos comuns.
    fn own(&self) -> &'static [(&'static str, f64)] {
        match self.kind {
            ElementKind::Gain => &[("k", 1.0)],
            ElementKind::Integrator => &[("Ki", 100.0)],
            ElementKind::Derivator => &[("KD", 0.002), ("TP", 0.0008)],
            ElementKind::Pt1 => &[("t", 0.01), ("k", 1.0)],
            ElementKind::Pt2 => &[("T", 0.01), ("K", 1.0), ("d", 1.0)],
            ElementKind::Hysteresis if self.supplied => &[("hyst", 0.0)],
            ElementKind::Hysteresis => &[("hyst", 0.0), ("yLow", -1.0), ("yHigh", 1.0)],
            ElementKind::Limiter => &[("operatingMode", 0.0), ("uLow", -10.0), ("uHigh", 10.0), ("yLow", -10.0), ("yHigh", 10.0)],
            ElementKind::Add3 => &[("offset", 0.0)],
            ElementKind::Differential => &[],
        }
    }

    fn base(&self) -> usize {
        self.own().len()
    }
    fn r_in(&self) -> usize {
        self.base()
    }
    fn r_out(&self) -> usize {
        self.base() + 1
    }
    fn r_a1(&self) -> usize {
        self.base() + 2
    }
    fn r_a2(&self) -> usize {
        self.base() + 3
    }
    fn eff(&self) -> usize {
        self.base() + 4
    }
    fn v_min(&self) -> usize {
        self.base() + 5
    }

    /// Entradas extras além de u.
    fn extras(&self) -> &'static [&'static str] {
        match self.kind {
            ElementKind::Add3 => &["x", "w"],
            ElementKind::Differential => &["x"],
            _ => &[],
        }
    }

    /// Índices das portas de entrada (u primeiro).
    fn inputs(&self) -> impl Iterator<Item = usize> + '_ {
        let first = if self.supplied { 4 } else { 2 };
        std::iter::once(0).chain((0..self.extras().len()).map(move |k| first + k))
    }

    fn states(&self) -> usize {
        match self.kind {
            ElementKind::Integrator | ElementKind::Derivator | ElementKind::Pt1 => 1,
            ElementKind::Pt2 => 2,
            _ => 0,
        }
    }

    /// Faixa de saída (mínimo, máximo) com os dois potenciais ligados.
    fn range<S: Scalar>(&self, a1: S, a2: S, eff: f64) -> S {
        a1.min(-a2) * eff
    }

    /// Comando sem limite.
    fn command<S: Scalar>(&self, e: &Eval<'_, S>) -> S {
        let u = e.port(0);
        let p = |k: usize| e.param(k);
        match self.kind {
            ElementKind::Gain => u * p(0),
            ElementKind::Integrator | ElementKind::Pt1 | ElementKind::Pt2 => e.var(0),
            ElementKind::Derivator => (u - e.var(0)) * (p(0) / p(1).max(1e-9)),
            ElementKind::Hysteresis => {
                let high = e.mode(HIGH) != 0.0;
                S::cst(match (self.supplied, high) {
                    (true, true) => HYST_LEVEL,
                    (true, false) => -HYST_LEVEL,
                    (false, true) => p(2),
                    (false, false) => p(1),
                })
            }
            ElementKind::Limiter => {
                let (lo, hi, ylo, yhi) = match p(0).round() as i64 {
                    0 => (-10.0, 10.0, 0.0, 10.0),
                    1 => (-10.0, 10.0, -10.0, 10.0),
                    _ => (p(1), p(2), p(3), p(4)),
                };
                let span = if (hi - lo).abs() > 1e-12 { hi - lo } else { 1e-12 };
                (crate::laws::clamp(u, lo.min(hi), lo.max(hi)) - lo) * ((yhi - ylo) / span) + ylo
            }
            ElementKind::Add3 => {
                let first = if self.supplied { 4 } else { 2 };
                u + e.port(first) + e.port(first + 1) + p(0)
            }
            ElementKind::Differential => u - e.port(if self.supplied { 4 } else { 2 }),
        }
    }

    /// Limites mostrados (mínimo, máximo).
    fn cuts(&self, v: &View<'_>) -> (f64, f64) {
        let (on1, on2) = (v.mode(ON1) != 0.0, v.mode(ON2) != 0.0);
        let (a1, a2) = (v.port(2), v.port(3));
        match (on1, on2) {
            (true, true) => {
                let l = self.range(a1, a2, v.param(self.eff()));
                (-l, l)
            }
            (true, false) => (a1, a1),
            (false, true) => (a2, a2),
            _ => (0.0, 0.0),
        }
    }
}

impl Model for ControlElement {
    fn spec(&self) -> Spec {
        let mut s = Spec::new().port("u", Domain::Electric).port("y", Domain::Electric);
        if self.supplied {
            s = s.port("A1", Domain::Electric).port("A2", Domain::Electric);
        }
        for n in self.extras() {
            s = s.port(*n, Domain::Electric);
        }
        for (n, d) in self.own() {
            s = s.param(*n, *d);
        }
        s = s.param("R_In", 1e9).param("R_Out", 100.0);
        if self.supplied {
            s = s.param("R_SupplyA1", 750.0).param("R_SupplyA2", 10_000.0).param("Efficiency", 0.9).param("vMinSupplyA1", 1.5);
        }
        match self.kind {
            ElementKind::Pt2 => s = s.state("y", VarKind::Potential).state("dy", VarKind::Generic),
            ElementKind::Derivator => s = s.state("u_f", VarKind::Potential),
            _ if self.states() == 1 => s = s.state("y", VarKind::Potential),
            _ => {}
        }
        s = s.mode("on1").mode("on2").mode("high").roots(4).phase(Phase::Electrical);
        if self.supplied {
            s = s.output("vOutMinCut").output("vOutMaxCut");
        }
        s = s.output("vIn");
        for k in 0..self.extras().len() {
            s = s.output(format!("vIn{}", k + 2));
        }
        s.output("vOut")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let u = e.port(0);
        let raw = self.command(e);
        let (r_in, r_out) = (e.param(self.r_in()).max(1e-9), e.param(self.r_out()).max(1e-9));
        // Saída e faixa.
        let mut limit: Option<S> = None;
        let target = if self.supplied {
            let (a1, a2) = (e.port(2), e.port(3));
            let (ra1, ra2, eff) = (e.param(self.r_a1()).max(1e-9), e.param(self.r_a2()).max(1e-9), e.param(self.eff()));
            e.set_flow(2, a1 / ra1);
            e.set_flow(3, a2 / ra2);
            match (e.mode(ON1) != 0.0, e.mode(ON2) != 0.0) {
                (true, true) => {
                    let l = self.range(a1, a2, eff);
                    limit = Some(l);
                    Some(raw.min(l).max(-l))
                }
                (true, false) => Some(a1),
                (false, true) => Some(a2),
                _ => None,
            }
        } else {
            Some(raw)
        };
        let vy = e.port(1);
        e.set_flow(
            1,
            match target {
                Some(y) => (vy - y) / r_out,
                None => vy * G_OPEN,
            },
        );
        for k in self.inputs() {
            let v = e.port(k);
            e.set_flow(k, v / r_in);
        }
        // Estados.
        match self.kind {
            ElementKind::Integrator => {
                let (y, ki) = (e.var(0).value(), e.param(0));
                let saturated = limit.is_some_and(|l| (y >= l.value() && u.value() > 0.0) || (y <= -l.value() && u.value() < 0.0));
                let rate = if saturated { S::cst(0.0) } else { u * ki };
                e.set_res(0, e.var_dot(0) - rate);
            }
            ElementKind::Derivator => {
                let tp = e.param(1).max(1e-9);
                e.set_res(0, e.var_dot(0) * tp - (u - e.var(0)));
            }
            ElementKind::Pt1 => {
                let (t, k) = (e.param(0).max(1e-9), e.param(1));
                e.set_res(0, e.var_dot(0) * t - (u * k - e.var(0)));
            }
            ElementKind::Pt2 => {
                let (t, k, d) = (e.param(0).max(1e-9), e.param(1), e.param(2));
                e.set_res(0, e.var_dot(0) - e.var(1));
                e.set_res(1, e.var_dot(1) * (t * t) + e.var(1) * (2.0 * d * t) + e.var(0) - u * k);
            }
            _ => {}
        }
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        if self.supplied {
            let m = v.param(self.v_min());
            g[0] = v.port(2) - m;
            g[1] = -v.port(3) - m;
        } else {
            g[0] = 1.0;
            g[1] = 1.0;
        }
        if self.kind == ElementKind::Hysteresis {
            let h = v.param(0);
            g[2] = v.port(0) - h;
            g[3] = v.port(0) + h;
        } else {
            g[2] = 1.0;
            g[3] = 1.0;
        }
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        if self.supplied {
            let m = c.param(self.v_min());
            let on1 = c.port(2) >= m;
            let on2 = -c.port(3) >= m;
            c.set_mode(ON1, if on1 { 1.0 } else { 0.0 });
            c.set_mode(ON2, if on2 { 1.0 } else { 0.0 });
        }
        if self.kind == ElementKind::Hysteresis {
            let (u, h) = (c.port(0), c.param(0));
            let was = c.mode(HIGH) != 0.0;
            let high = if u > h {
                true
            } else if u < -h {
                false
            } else {
                was
            };
            if high != was {
                c.set_mode(HIGH, if high { 1.0 } else { 0.0 });
                c.state_changed();
            }
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let mut k = 0;
        if self.supplied {
            let (lo, hi) = self.cuts(v);
            out[0] = lo;
            out[1] = hi;
            k = 2;
        }
        out[k] = v.port(0);
        let first = if self.supplied { 4 } else { 2 };
        for j in 0..self.extras().len() {
            out[k + 1 + j] = v.port(first + j);
        }
        out[k + 1 + self.extras().len()] = v.port(1);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn indices_dos_parametros() {
        let pt1 = ControlElement { kind: ElementKind::Pt1, supplied: true };
        assert_eq!((pt1.r_in(), pt1.r_out(), pt1.eff(), pt1.v_min()), (2, 3, 6, 7));
        let add = ControlElement { kind: ElementKind::Add3, supplied: true };
        assert_eq!(add.inputs().collect::<Vec<_>>(), vec![0, 4, 5]);
        assert_eq!(ControlElement { kind: ElementKind::Add3, supplied: false }.inputs().collect::<Vec<_>>(), vec![0, 2, 3]);
    }
}
