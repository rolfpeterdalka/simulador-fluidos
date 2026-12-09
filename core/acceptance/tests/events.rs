//! Eventos de tempo e de estado, iteração de eventos, mudança de estado,
//! comandos como eventos e instantâneos (18.2, 18.3, 18.5), num RC com
//! modelos de teste.

use sf_acceptance::rows;
use sf_models::generic::{Capacitor, FixedEffort, Resistor};
use sf_system::{Builder, Domain, Eval, EventCtx, InitCtx, Model, Phase, RunOptions, Runner, Scalar, Spec, Stop, View};

const TAU: f64 = 1e-3;

/// Fonte de tensão que liga E em t_on (evento de tempo) e desliga quando o
/// parâmetro de comando "off" vale 1 (fase de comandos).
struct SwitchedSource;

impl Model for SwitchedSource {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("a", Domain::Electric)
            .port("b", Domain::Electric)
            .algebraic("i", Domain::Electric.flow_kind())
            .param("E", 10.0)
            .param("t_on", 1e-3)
            .param("off", 0.0)
            .mode("on")
            .phase(Phase::Commands)
            .time_events()
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let target = e.mode(0) * e.source(e.param(0));
        e.set_res(0, e.port(0) - e.port(1) - target);
        let i = e.var(0);
        e.set_flow(0, i);
        e.set_flow(1, -i);
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_mode(0, 0.0);
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let on = if c.param(2) != 0.0 {
            0.0
        } else if c.t() >= c.param(1) {
            1.0
        } else {
            0.0
        };
        if on != c.mode(0) {
            c.set_mode(0, on);
            c.state_changed();
        }
    }

    fn next_time_event(&self, v: &View<'_>) -> Option<f64> {
        (v.mode(0) == 0.0 && v.param(2) == 0.0).then(|| v.param(1))
    }
}

/// Detector de limiar com histerese nula: cruzamento de u − limiar (fase elétrica).
struct Threshold;

impl Model for Threshold {
    fn spec(&self) -> Spec {
        Spec::new().port("a", Domain::Electric).param("level", 5.0).mode("above").roots(1).phase(Phase::Electrical).output("above")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        e.set_flow(0, S::cst(0.0));
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        g[0] = v.port(0) - v.param(0);
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let above = if c.port(0) > c.param(0) { 1.0 } else { 0.0 };
        if above != c.mode(0) {
            c.set_mode(0, above);
            c.state_changed();
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = v.mode(0);
    }
}

/// Fonte -> R -> nó do capacitor, com o detector no nó. Saídas: u do capacitor e o detector.
fn circuit(opts: RunOptions) -> Runner {
    let mut b = Builder::new();
    let (n1, n2, gnd) = (b.node(Domain::Electric, "n1"), b.node(Domain::Electric, "n2"), b.node(Domain::Electric, "gnd"));
    for n in [n1, n2, gnd] {
        b.set_node_shunt(n, 1e-12);
    }
    b.add("V1", Box::new(SwitchedSource), &[n1, gnd], &[]).unwrap();
    let r = b.add("R1", Box::new(Resistor { domain: Domain::Electric }), &[n1, n2], &[]).unwrap();
    b.set_param(r, "R", 1000.0).unwrap();
    let c = b.add("C1", Box::new(Capacitor { domain: Domain::Electric }), &[n2, gnd], &[]).unwrap();
    b.set_param(c, "C", 1e-6).unwrap();
    b.add("G", Box::new(FixedEffort { domain: Domain::Electric }), &[gnd], &[]).unwrap();
    b.add("S1", Box::new(Threshold), &[n2], &[]).unwrap();
    let sys = b.build().unwrap();
    Runner::new(sys, opts, &[(2, 0), (4, 0)]).unwrap()
}

fn verification() -> RunOptions {
    RunOptions { output_interval: 1e-4, solver: sf_system::SolverOptions::verification(), ..RunOptions::default() }
}

fn charge(t: f64, t_on: f64) -> f64 {
    if t < t_on { 0.0 } else { 10.0 * (1.0 - (-(t - t_on) / TAU).exp()) }
}

#[test]
fn evento_de_tempo_liga_a_fonte_no_instante_exato() {
    let mut r = circuit(verification());
    assert_eq!(r.advance(4e-3, false).unwrap(), Stop::Reached);
    for row in rows(&r) {
        let exact = charge(row[0], 1e-3);
        assert!((row[1] - exact).abs() < 1e-4, "t = {}: {} vs {exact}", row[0], row[1]);
    }
    let r10 = &rows(&r)[10];
    assert!((r10[0] - 1e-3).abs() < 1e-15 && r10[1].abs() < 1e-9);
}

#[test]
fn simular_ate_mudanca_de_estado_para_no_cruzamento() {
    let mut r = circuit(verification());
    // Primeira mudança: a fonte liga em 1 ms.
    match r.run_until_state_change(1.0).unwrap() {
        Stop::StateChanged { t } => assert_eq!(t, 1e-3),
        s => panic!("{s:?}"),
    }
    // Segunda: u cruza 5 V em 1 ms + τ·ln 2.
    let expected = 1e-3 + TAU * std::f64::consts::LN_2;
    match r.run_until_state_change(1.0).unwrap() {
        Stop::StateChanged { t } => assert!((t - expected).abs() < 1e-9, "{t} vs {expected}"),
        s => panic!("{s:?}"),
    }
    let (z, _) = r.state();
    assert!(z.iter().all(|v| v.is_finite()));
    let mut out = [0.0];
    r.outputs_now(4, &mut out);
    assert_eq!(out[0], 1.0);
    // Daqui em diante não há mudança de estado: vai até o fim pedido.
    assert_eq!(r.run_until_state_change(6e-3).unwrap(), Stop::Reached);
}

#[test]
fn comando_entra_como_evento_e_descarrega_o_capacitor() {
    let mut r = circuit(verification());
    r.advance(6e-3, false).unwrap();
    let u6 = rows(&r).last().unwrap()[1];
    let off = r.param_index(0, "off").unwrap();
    r.set_param(off, 1.0).unwrap();
    r.advance(8e-3, false).unwrap();
    for row in rows(&r).iter().filter(|row| row[0] > 6e-3 + 1e-12) {
        let exact = u6 * (-(row[0] - 6e-3) / TAU).exp();
        assert!((row[1] - exact).abs() < 1e-4, "t = {}: {} vs {exact}", row[0], row[1]);
    }
}

#[test]
fn redefinir_restaura_o_estado_inicial_e_repete_o_resultado() {
    let mut r = circuit(verification());
    r.advance(3e-3, false).unwrap();
    let first = rows(&r);
    r.reset().unwrap();
    assert_eq!(r.time(), 0.0);
    assert_eq!(r.buffer().total(), 1);
    r.advance(3e-3, false).unwrap();
    let second = rows(&r);
    assert_eq!(first.len(), second.len());
    for (a, b) in first.iter().zip(&second) {
        assert!((a[1] - b[1]).abs() < 1e-12);
    }
}

#[test]
fn passo_unico_avanca_50_ms() {
    let mut r = circuit(RunOptions::default());
    r.single_step().unwrap();
    assert!((r.time() - 0.05).abs() < 1e-15);
    assert_eq!(r.buffer().total(), 51);
}

/// Componente que nunca se acomoda: troca o modo a cada iteração.
struct Oscillating;

impl Model for Oscillating {
    fn spec(&self) -> Spec {
        Spec::new().port("a", Domain::Electric).mode("m").phase(Phase::Logic)
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        e.set_flow(0, S::cst(0.0));
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let m = 1.0 - c.mode(0);
        c.set_mode(0, m);
    }
}

#[test]
fn laco_de_eventos_sem_convergencia_e_reportado() {
    let mut b = Builder::new();
    let n = b.node(Domain::Electric, "n");
    b.set_node_shunt(n, 1e-12);
    b.add("X1", Box::new(Oscillating), &[n], &[]).unwrap();
    let err = Runner::new(b.build().unwrap(), RunOptions::default(), &[]).err().unwrap();
    assert_eq!(err.to_string(), "laço de eventos sem convergência em t = 0 s");
}
