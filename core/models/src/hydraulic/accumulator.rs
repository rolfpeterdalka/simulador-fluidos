//! Acumulador hidráulico (15.5): gás com `p0·V0ⁿ = p1·V1ⁿ` (absolutas),
//! `V1 = V0 − V_óleo`, e estrangulador laminar de entrada (Modelo proposto:
//! G = 10 l/(min·bar)). O óleo só entra acima da pré-carga; vazio, o
//! separador fica no batente e não há vazão para fora (evento).

use sf_system::{Domain, Eval, EventCtx, InitCtx, Model, Phase, Scalar, Spec, VarKind, View};

/// Estrangulador de entrada: 10 l/(min·bar) em m³/(s·Pa).
pub const G_INLET: f64 = 10.0 / 60_000.0 / 1e5;

pub struct Accumulator {
    pub p_atm: f64,
}

impl Accumulator {
    const K: usize = 0;
    const P0: usize = 1;
    const V0: usize = 2;
    const EMPTY: usize = 0;

    /// Pressão absoluta do gás com o volume de óleo `vf`.
    fn gas<S: Scalar>(&self, vf: S, v: &impl Fn(usize) -> f64) -> S {
        let v0 = v(Self::V0).max(1e-9);
        let pre = v(Self::P0).max(0.0) + self.p_atm;
        let ratio = S::cst(v0) / (-vf.min(S::cst(0.999 * v0)) + v0);
        ratio.powf(v(Self::K).max(0.1)) * pre
    }
}

impl Model for Accumulator {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("A", Domain::Hydraulic)
            .state("Vf", VarKind::Generic)
            .param("k", 1.4)
            .param("p0", 1e6)
            .param("V0", 3.2e-4)
            .mode("empty")
            .roots(2)
            .phase(Phase::Mechanical)
            .output("p")
            .output("Vf")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let vf = e.var(0);
        let q = if e.mode(Self::EMPTY) != 0.0 { S::cst(0.0) } else { (e.port(0) - self.gas(vf, &|i| e.param(i))) * G_INLET };
        e.set_res(0, e.var_dot(0) - q);
        e.set_flow(0, q);
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_var(0, 0.0);
        c.set_mode(Self::EMPTY, 1.0);
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        let empty = v.mode(Self::EMPTY) != 0.0;
        // Vazio: enche quando a pressão do fluido passa da pré-carga.
        g[0] = if empty { v.port(0) - self.p_atm - v.param(Self::P0) } else { -1.0 };
        // Com óleo: esvazia quando o volume chega a zero.
        g[1] = if empty { 1.0 } else { v.var(0) + 1e-12 };
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        // A raiz pode cair exatamente na pré-carga: a igualdade conta como acima.
        let above = c.port(0) - self.p_atm >= c.param(Self::P0);
        if c.mode(Self::EMPTY) != 0.0 {
            if above {
                c.set_mode(Self::EMPTY, 0.0);
            }
        } else if c.var(0) <= 0.0 && !above {
            c.set_mode(Self::EMPTY, 1.0);
            c.reset_var(0, 0.0);
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = v.port(0) - self.p_atm;
        out[1] = v.var(0);
    }
}
