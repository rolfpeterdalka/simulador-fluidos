//! Elementos genéricos de dois polos, parametrizados pelo domínio: resistência
//! linear, capacitância, fontes ideais de esforço e de fluxo e esforço fixo.
//! Base dos testes do núcleo e de componentes simples (resistor, capacitor,
//! fonte de tensão, potencial).
//!
//! Fontes ideais de esforço (`EffortSource`, `FixedEffort`) impõem o valor do
//! nó: só valem em nós algébricos (elétricos). Nós fluídicos são estados (3.3)
//! e recebem pressão por restrições, nunca por fonte ideal.

use sf_system::{Domain, Eval, InitCtx, Model, Scalar, Spec, View};

/// Fluxo de a para b proporcional à diferença de esforço: f = (e_a − e_b) / R.
pub struct Resistor {
    pub domain: Domain,
}

impl Model for Resistor {
    fn spec(&self) -> Spec {
        Spec::new().port("a", self.domain).port("b", self.domain).param("R", 1.0).output("e").output("f")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let f = (e.port(0) - e.port(1)) / e.param(0);
        e.set_flow(0, f);
        e.set_flow(1, -f);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let de = v.port(0) - v.port(1);
        out[0] = de;
        out[1] = de / v.param(0);
    }
}

/// Capacitância: estado u = e_a − e_b, fluxo C·u̇. O estado interno evita
/// derivar diferenças de potenciais algébricos.
pub struct Capacitor {
    pub domain: Domain,
}

impl Model for Capacitor {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("a", self.domain)
            .port("b", self.domain)
            .state("u", self.domain.effort_kind())
            .param("C", 1e-6)
            .param("u0", 0.0)
            .output("u")
            .output("f")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        e.set_res(0, e.var(0) - (e.port(0) - e.port(1)));
        let f = e.var_dot(0) * e.param(0);
        e.set_flow(0, f);
        e.set_flow(1, -f);
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_var(0, c.param(1));
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = v.var(0);
        out[1] = v.param(0) * v.var_dot(0);
    }
}

/// Fonte ideal de esforço: e_a − e_b = E (escalada na continuação por fontes).
pub struct EffortSource {
    pub domain: Domain,
}

impl Model for EffortSource {
    fn spec(&self) -> Spec {
        Spec::new().port("a", self.domain).port("b", self.domain).algebraic("f", self.domain.flow_kind()).param("E", 0.0).output("e").output("f")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let target = e.source(e.param(0));
        e.set_res(0, e.port(0) - e.port(1) - target);
        let f = e.var(0);
        e.set_flow(0, f);
        e.set_flow(1, -f);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = v.port(0) - v.port(1);
        out[1] = v.var(0);
    }
}

/// Fonte ideal de fluxo: Q entra por a e sai por b.
pub struct FlowSource {
    pub domain: Domain,
}

impl Model for FlowSource {
    fn spec(&self) -> Spec {
        Spec::new().port("a", self.domain).port("b", self.domain).param("Q", 0.0).output("e").output("f")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let q = S::cst(e.source(e.param(0)));
        e.set_flow(0, q);
        e.set_flow(1, -q);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = v.port(0) - v.port(1);
        out[1] = v.param(0);
    }
}

/// Conector fechado (bujão, tampão): fluxo nulo.
pub struct Closed {
    pub domain: Domain,
}

impl Model for Closed {
    fn spec(&self) -> Spec {
        Spec::new().port("A", self.domain)
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        e.set_flow(0, S::cst(0.0));
    }
}

/// Junção ideal (derivação em T, distribuidor): todos os conectores no mesmo
/// nó, unidos pela montagem; o modelo só declara os conectores.
pub struct Junction {
    pub domain: Domain,
    pub ports: Vec<String>,
    pub outputs: Vec<String>,
}

impl Model for Junction {
    fn spec(&self) -> Spec {
        let mut s = Spec::new();
        for p in &self.ports {
            s = s.port(p.clone(), self.domain);
        }
        for o in &self.outputs {
            s = s.output(o.clone());
        }
        s
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        for i in 0..self.ports.len() {
            e.set_flow(i, S::cst(0.0));
        }
    }

    fn outputs(&self, _v: &View<'_>, out: &mut [f64]) {
        out.fill(1.0);
    }
}

/// Esforço fixo num nó (terra, potencial): e_a = E.
pub struct FixedEffort {
    pub domain: Domain,
}

impl Model for FixedEffort {
    fn spec(&self) -> Spec {
        Spec::new().port("a", self.domain).algebraic("f", self.domain.flow_kind()).param("E", 0.0).output("f")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let target = e.source(e.param(0));
        e.set_res(0, e.port(0) - target);
        let f = e.var(0);
        e.set_flow(0, f);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = v.var(0);
    }
}
