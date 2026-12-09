//! Componentes passivos (16.3): resistor, capacitor (polarizado ou não),
//! indutor, potenciômetro e o fio da linha elétrica com falha.

use super::{G_OPEN, R_CLOSED};
use crate::fault::{self, ERROR_MODE};
use sf_system::{Domain, Eval, EventCtx, InitCtx, Model, Phase, Scalar, Spec, VarKind, View};

/// Fio (`ET.Basic.Wire`): a linha elétrica com falha configurada (11.1, Modelo
/// proposto). Ideal (`model-type` 0) é um contato fechado; senão, a resistência
/// `R` (a que a edição tira de ρ·L/a). Falhas: 1 corrente interrompida, 2
/// resistência errada (`R_err`), 3 curto-circuito para terra (contato fechado
/// da ponta A ao 0 V comum, além do próprio fio).
pub struct Wire;

impl Wire {
    fn conductance(p: impl Fn(usize) -> f64) -> f64 {
        match fault::case(p(2)) {
            1 => G_OPEN,
            2 => 1.0 / p(3).max(1e-9),
            _ if p(1).round() == 0.0 => 1.0 / R_CLOSED,
            _ => 1.0 / p(0).max(1e-9),
        }
    }
}

impl Model for Wire {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("A", Domain::Electric)
            .port("B", Domain::Electric)
            .param("R", 0.0018131)
            .param("model-type", 0.0)
            .param(ERROR_MODE, 0.0)
            .param("R_err", 100.0)
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let i = (e.port(0) - e.port(1)) * Self::conductance(|k| e.param(k));
        let earth = if fault::case(e.param(2)) == 3 { e.port(0) * (1.0 / R_CLOSED) } else { S::cst(0.0) };
        e.set_flow(0, i + earth);
        e.set_flow(1, -i);
    }
}

/// Resistor `u = R·i`. Saídas: tensão, corrente e potência dissipada.
/// Falhas (11.1): 1 resistência errada (`R_err`), 2 corrente interrompida.
pub struct Resistor;

impl Resistor {
    /// Condutância conforme a falha.
    fn conductance(p: impl Fn(usize) -> f64) -> f64 {
        match fault::case(p(1)) {
            1 => 1.0 / p(2).max(1e-9),
            2 => G_OPEN,
            _ => 1.0 / p(0).max(1e-9),
        }
    }
}

impl Model for Resistor {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("p", Domain::Electric)
            .port("n", Domain::Electric)
            .param("R", 100.0)
            .param(ERROR_MODE, 0.0)
            .param("R_err", 100.0)
            .output("v")
            .output("i")
            .output("lossPower")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let i = (e.port(0) - e.port(1)) * Self::conductance(|k| e.param(k));
        e.set_flow(0, i);
        e.set_flow(1, -i);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let u = v.port(0) - v.port(1);
        let i = u * Self::conductance(|k| v.param(k));
        out[0] = u;
        out[1] = i;
        out[2] = u * i;
    }
}

/// Capacitor `i = C·du/dt`, com a tensão como estado. Polarizado: tensão
/// reversa acima de 1 V marca o componente como danificado, com aviso
/// (Modelo proposto); o modelo elétrico continua o mesmo.
pub struct Capacitor {
    pub polarized: bool,
}

/// Tensão reversa que danifica o capacitor polarizado (16.3).
const U_REVERSE: f64 = 1.0;

impl Model for Capacitor {
    fn spec(&self) -> Spec {
        let s = Spec::new().port("p", Domain::Electric).port("n", Domain::Electric).state("u", VarKind::Potential).param("C", 1e-6);
        let s = if self.polarized { s.mode("damaged").roots(1).phase(Phase::Electrical) } else { s };
        s.output("v").output("i")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        e.set_res(0, e.var(0) - (e.port(0) - e.port(1)));
        let i = e.var_dot(0) * e.param(0);
        e.set_flow(0, i);
        e.set_flow(1, -i);
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_var(0, 0.0);
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        if self.polarized {
            g[0] = -v.var(0) - U_REVERSE;
        }
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        if self.polarized && c.mode(0) == 0.0 && -c.var(0) > U_REVERSE {
            c.set_mode(0, 1.0);
            c.warn("capacitor polarizado com tensão reversa acima de 1 V: danificado");
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = v.var(0);
        out[1] = v.param(0) * v.var_dot(0);
    }
}

/// Indutor `u = L·di/dt + R·i`, com a corrente como estado.
pub struct Inductor;

impl Model for Inductor {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("p", Domain::Electric)
            .port("n", Domain::Electric)
            .state("i", VarKind::Current)
            .param("L", 0.1)
            .param("R", 0.0)
            .output("v")
            .output("i")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let i = e.var(0);
        e.set_res(0, e.var_dot(0) * e.param(0) + i * e.param(1) - (e.port(0) - e.port(1)));
        e.set_flow(0, i);
        e.set_flow(1, -i);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = v.port(0) - v.port(1);
        out[1] = v.var(0);
    }
}

/// Potenciômetro: `s·R` entre p e o cursor d, `(1 − s)·R` entre d e n, com
/// a resistência mínima `Rmin` em cada trecho. Falhas (11.1): 1 resistência
/// errada (`R_err` no lugar de R), 2 posição errada (`pos_err` no lugar da
/// posição); o símbolo continua mostrando a posição ajustada.
pub struct Potentiometer;

impl Potentiometer {
    fn halves(p: impl Fn(usize) -> f64) -> (f64, f64) {
        let case = fault::case(p(3));
        let s = (if case == 2 { p(5) } else { p(0) }).clamp(0.0, 1.0);
        let (r, r_min) = ((if case == 1 { p(4) } else { p(1) }).max(0.0), p(2).max(1e-9));
        ((s * r).max(r_min), ((1.0 - s) * r).max(r_min))
    }
}

impl Model for Potentiometer {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("p", Domain::Electric)
            .port("n", Domain::Electric)
            .port("d", Domain::Electric)
            .param("position", 0.0)
            .param("R", 1000.0)
            .param("Rmin", 1e-6)
            .param(ERROR_MODE, 0.0)
            .param("R_err", 10.0)
            .param("pos_err", 0.5)
            .output("PIC_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (r1, r2) = Self::halves(|i| e.param(i));
        let i1 = (e.port(0) - e.port(2)) / r1;
        let i2 = (e.port(2) - e.port(1)) / r2;
        e.set_flow(0, i1);
        e.set_flow(1, -i2);
        e.set_flow(2, i2 - i1);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = v.param(0).clamp(0.0, 1.0);
    }
}
