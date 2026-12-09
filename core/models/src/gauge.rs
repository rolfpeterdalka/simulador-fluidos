//! Instrumentos de pressão comuns à pneumática e à hidráulica (14.16, 15.15):
//! manômetros, pressostatos, conversor pneumático-elétrico e indicador de
//! pressão. Saídas de pressão em Pa relativos.

use crate::fault::{self, ERROR_MODE};
use sf_system::{Domain, Eval, EventCtx, Model, Phase, Scalar, Spec, View};

/// Histerese mínima efetiva dos comparadores de pressão (1 Pa), só para
/// evitar trepidação numérica quando a histerese configurada é zero.
pub const MIN_HYSTERESIS: f64 = 1.0;

/// Manômetro (pressão relativa) ou manômetro diferencial (p_A − p_B): vazão nula.
pub struct Manometer {
    pub p_atm: f64,
    pub domain: Domain,
    pub differential: bool,
    /// Falha 1 (11.1): escala linear, a leitura vira `slope_err·p + offset_err`.
    pub faults: bool,
}

impl Model for Manometer {
    fn spec(&self) -> Spec {
        let mut s = Spec::new().port("A", self.domain);
        if self.faults {
            s = s.param(ERROR_MODE, 0.0).param("offset_err", 5e5).param("slope_err", 1.0);
        }
        if self.differential { s.port("B", self.domain).output("dp") } else { s.output("p") }
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        e.set_flow(0, S::cst(0.0));
        if self.differential {
            e.set_flow(1, S::cst(0.0));
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let p = if self.differential { v.port(0) - v.port(1) } else { v.port(0) - self.p_atm };
        out[0] = if self.faults && fault::case(v.param(0)) == 1 { fault::linear_scale(p, v.param(2), v.param(1)) } else { p };
    }
}

/// Qual pressão o comparador usa.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Sensing {
    /// Pressão relativa no conector A (pressostato, indicador).
    Gauge,
    /// p_C1 − p_C2 (conversor pneumático-elétrico).
    Differential,
    /// Vácuo no conector A: liga com p_rel ≤ p0, desliga com p_rel > p0 + p_hyst
    /// (chave de vácuo, 14.12, D124).
    Vacuum,
}

/// Comparador de pressão com histerese (14.16): liga com Δp ≥ p0, desliga com
/// Δp < p0 − p_hyst. A saída S (sinal) aciona contatos por rótulo (10.1).
pub struct PressureSwitch {
    pub p_atm: f64,
    pub domain: Domain,
    pub sensing: Sensing,
    /// Tem a saída de sinal S.
    pub signal: bool,
    /// Tem a saída de pressão `p` (indicador).
    pub p_output: bool,
    /// Parâmetros da classe (ident, padrão), na ordem do Anexo A.
    pub params: Vec<(&'static str, f64)>,
}

impl PressureSwitch {
    /// Pressostato pneumático (`switchType`, `p0`, `p_hyst`).
    pub fn pneumatic_switch(p_atm: f64) -> Self {
        Self {
            p_atm,
            domain: Domain::Pneumatic,
            sensing: Sensing::Gauge,
            signal: true,
            p_output: false,
            params: vec![("switchType", 0.0), ("p0", 3e5), ("p_hyst", 0.0)],
        }
    }

    /// Chave de vácuo (`switchType`, `p0`, `p_hyst`).
    pub fn vacuum_switch(p_atm: f64) -> Self {
        Self {
            p_atm,
            domain: Domain::Pneumatic,
            sensing: Sensing::Vacuum,
            signal: true,
            p_output: false,
            params: vec![("switchType", 1.0), ("p0", -4e4), ("p_hyst", 0.0)],
        }
    }

    /// Pressostato hidráulico (`p0`, `p_hyst`).
    pub fn hydraulic_switch(p_atm: f64) -> Self {
        Self { p_atm, domain: Domain::Hydraulic, sensing: Sensing::Gauge, signal: true, p_output: false, params: vec![("p0", 3e6), ("p_hyst", 0.0)] }
    }

    /// Conversor pneumático-elétrico diferencial (`p0`, `p_hyst`).
    pub fn differential(p_atm: f64) -> Self {
        Self {
            p_atm,
            domain: Domain::Pneumatic,
            sensing: Sensing::Differential,
            signal: true,
            p_output: false,
            params: vec![("p0", 3e5), ("p_hyst", 0.0)],
        }
    }

    /// Indicador de pressão óptico (`p0`, `sig_color`), sem saída de sinal.
    pub fn indicator(p_atm: f64, domain: Domain) -> Self {
        let (p0, color) = if domain == Domain::Hydraulic { (3e6, 65_535.0) } else { (3e5, 16_711_680.0) };
        Self { p_atm, domain, sensing: Sensing::Gauge, signal: false, p_output: true, params: vec![("p0", p0), ("sig_color", color)] }
    }

    fn index(&self, name: &str) -> Option<usize> {
        self.params.iter().position(|(n, _)| *n == name)
    }

    fn dp(&self, r: &impl Fn(usize) -> f64) -> f64 {
        match self.sensing {
            Sensing::Gauge => r(0) - self.p_atm,
            Sensing::Differential => r(0) - r(1),
            Sensing::Vacuum => self.p_atm - r(0),
        }
    }

    /// (limiar, histerese efetiva)
    fn p0(&self, p: &impl Fn(usize) -> f64) -> (f64, f64) {
        let p0 = self.index("p0").map_or(3e5, p);
        let h = self.index("p_hyst").map_or(0.0, p);
        // O vácuo compara a profundidade p_atm − p com −p0.
        let p0 = if self.sensing == Sensing::Vacuum { -p0 } else { p0 };
        (p0, h.max(MIN_HYSTERESIS))
    }
}

impl Model for PressureSwitch {
    fn spec(&self) -> Spec {
        let mut s = Spec::new();
        s = match self.sensing {
            Sensing::Gauge | Sensing::Vacuum => s.port("A", self.domain),
            Sensing::Differential => s.port("C1", self.domain).port("C2", self.domain),
        };
        if self.signal {
            s = s.signal_out("S", 0);
        }
        for (n, d) in &self.params {
            s = s.param(*n, *d);
        }
        s = s.mode("on").roots(2).phase(Phase::Electrical).output("mode");
        if self.p_output { s.output("p") } else { s }
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        e.set_flow(0, S::cst(0.0));
        if self.sensing == Sensing::Differential {
            e.set_flow(1, S::cst(0.0));
        }
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        let dp = self.dp(&|i| v.port(i));
        let (p0, h) = self.p0(&|i| v.param(i));
        g[0] = dp - p0;
        g[1] = dp - (p0 - h);
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let dp = self.dp(&|i| c.port(i));
        let (p0, h) = self.p0(&|i| c.param(i));
        let on = if c.mode(0) != 0.0 { dp >= p0 - h } else { dp >= p0 };
        let m = if on { 1.0 } else { 0.0 };
        if m != c.mode(0) {
            c.set_mode(0, m);
            c.state_changed();
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = v.mode(0);
        if self.p_output {
            out[1] = v.port(0) - self.p_atm;
        }
    }
}
