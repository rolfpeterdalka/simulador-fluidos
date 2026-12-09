//! Válvulas proporcionais pneumáticas (14.15).

use super::flow;
use super::iso6358::c_si_nominal;
use crate::label;
use crate::laws::{clamp, positive};
use sf_system::{Domain, Eval, EventCtx, InitCtx, Model, Phase, Scalar, Spec, VarKind, View};

/// Válvula direcional proporcional 5/3 (14.15): posição normalizada do
/// carretel `x` segue `clamp((U − 5)/5, −1, 1)` com atraso de primeira ordem
/// de 2 ms; cada borda com `C = |x|·C_max` (1→2 e 4→5 para x > 0, 1→4 e
/// 2→3 para x < 0); em x = 0 todas fechadas. U vem pelo rótulo S do
/// solenoide com controle de posição; sem ele alimentado (canal S#1), o
/// alvo é o centro (D125).
pub struct ProportionalValve53;

impl ProportionalValve53 {
    const TAU: f64 = 2e-3;
    const S: usize = 5;
    const ENABLED: usize = 6;
}

impl Model for ProportionalValve53 {
    fn spec(&self) -> Spec {
        let mut s = Spec::new();
        for n in ["C1", "C2", "C3", "C4", "C5"] {
            s = s.port(n, Domain::Pneumatic);
        }
        s = label::hidden(s.port("S", Domain::Signal), "S", 2);
        s.param("qNN", 773.0 / 46405.0)
            .state("x", VarKind::Spool)
            .mode("enabled")
            .phase(Phase::Mechanical)
            .output("PIC_DV_x")
            .output("PIC_DV_xn")
            .output("PIC_DV_xp")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let u = label::listen(e, Self::S);
        let _ = label::listen(e, Self::ENABLED);
        let target = if e.mode(0) != 0.0 { clamp((u - 5.0) / 5.0, -1.0, 1.0) } else { S::cst(0.0) };
        let x = e.var(0);
        e.set_res(0, e.var_dot(0) - (target - x) / Self::TAU);
        let c = c_si_nominal(e.param(0));
        let p: Vec<S> = (0..5).map(|i| e.port(i)).collect();
        let (xp, xn) = (positive(x), positive(-x));
        let m12 = xp * flow(c, p[0], p[1]);
        let m45 = xp * flow(c, p[3], p[4]);
        let m14 = xn * flow(c, p[0], p[3]);
        let m23 = xn * flow(c, p[1], p[2]);
        e.set_flow(0, m12 + m14);
        e.set_flow(1, -m12 + m23);
        e.set_flow(2, -m23);
        e.set_flow(3, m45 - m14);
        e.set_flow(4, -m45);
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_var(0, 0.0);
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let on = if c.port(Self::ENABLED) >= 0.5 { 1.0 } else { 0.0 };
        if on != c.mode(0) {
            c.set_mode(0, on);
            c.state_changed();
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let x = v.var(0);
        out[0] = x;
        out[1] = (-x).max(0.0);
        out[2] = x.max(0.0);
    }
}

/// Regulador de pressão proporcional (14.15, D127): `p_set` linear de
/// (U_min, p1) a (U_max, p2); `s = clamp((p_set − p2_rel)/dp, −1, 1)`,
/// s > 0 abre 1→2 e s < 0 abre o escape 2→3, com `C = |s|·C_max`. O valor
/// de ajuste U chega pelo rótulo S do solenoide com controle de posição
/// (conector só do modelo); sem a eletrônica alimentada, p_set = 0.
pub struct ProportionalRegulator {
    pub p_atm: f64,
}

impl ProportionalRegulator {
    const S: usize = 3;
    const ENABLED: usize = 4;

    fn set_point<S: Scalar>(u: S, p: &impl Fn(usize) -> f64, on: bool) -> S {
        if on { label::linear(u, p(1), p(2), p(3), p(4)) } else { S::cst(0.0) }
    }
}

impl Model for ProportionalRegulator {
    fn spec(&self) -> Spec {
        let s = Spec::new().port("C1", Domain::Pneumatic).port("C2", Domain::Pneumatic).port("C3", Domain::Pneumatic);
        label::hidden(s.port("S", Domain::Signal), "S", 2)
            .param("qNN", 850.0 / 46405.0)
            .param("U_min", 0.0)
            .param("U_max", 10.0)
            .param("p1", 0.0)
            .param("p2", 6e5)
            .param("dp", 1.5e4)
            .mode("enabled")
            .phase(Phase::Mechanical)
            .output("U_in")
            .output("p_set")
            .output("PIC_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let u = label::listen(e, Self::S);
        let _ = label::listen(e, Self::ENABLED);
        let p = |i| e.param(i);
        let set = Self::set_point(u, &p, e.mode(0) != 0.0);
        let s = clamp((set - (e.port(1) - self.p_atm)) / e.param(5).max(1.0), -1.0, 1.0);
        let c = c_si_nominal(e.param(0));
        let m12 = positive(s) * flow(c, e.port(0), e.port(1));
        let m23 = positive(-s) * flow(c, e.port(1), e.port(2));
        e.set_flow(0, m12);
        e.set_flow(1, m23 - m12);
        e.set_flow(2, -m23);
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let on = if c.port(Self::ENABLED) >= 0.5 { 1.0 } else { 0.0 };
        if on != c.mode(0) {
            c.set_mode(0, on);
            c.state_changed();
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let p = |i| v.param(i);
        let on = v.mode(0) != 0.0;
        let set = Self::set_point(v.port(Self::S), &p, on);
        out[0] = v.port(Self::S);
        out[1] = set;
        out[2] = ((set - (v.port(1) - self.p_atm)) / v.param(5).max(1.0)).clamp(-1.0, 1.0);
    }
}
