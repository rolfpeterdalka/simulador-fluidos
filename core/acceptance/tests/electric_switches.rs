//! Aceitação das chaves e proteções fora do núcleo mínimo (16.5, 21.10).

use serde_json::{Value, json};
use sf_acceptance::{changed_at, output, param, start};
use sf_system::Stop;

/// Fonte `V1` (parâmetro v) com o polo negativo no terra.
fn supplied(v: f64, mut comps: Vec<Value>, mut conns: Vec<[&str; 2]>) -> Value {
    comps.push(json!({"id": "V1", "class": "ET.Source.IndependentVoltageSource", "params": {"v": v}}));
    comps.push(json!({"id": "G1", "class": "ET.Source.Ground"}));
    conns.push(["V1.n", "G1.p"]);
    json!({"components": comps, "connections": conns})
}

/// Corrente `i` por um polo do disjuntor `class` (resistor de 1 Ω mais o contato fechado).
fn breaker_trip_time(class: &str, i: f64, t_max: f64) -> f64 {
    let mut desc = supplied(
        i * (1.0 + 2e-3),
        vec![json!({"id": "Q", "class": class}), json!({"id": "R", "class": "ET.Basic.Resistor", "params": {"R": 1.0}})],
        vec![["V1.p", "Q.C1"], ["Q.C2", "R.p"], ["R.n", "G1.p"]],
    );
    desc["options"] = json!({"verification": true});
    let (mut r, rep) = start(desc);
    if output(&mut r, &rep, "Q", "switchOperatingMode") != 1.0 {
        return 0.0;
    }
    let t = changed_at(&mut r, t_max);
    assert_eq!(output(&mut r, &rep, "Q", "switchOperatingMode"), 2.0);
    t
}

/// 21.10: disjuntor B de 4 A (2·I_N em 30 s, 80 °C, ambiente 20 °C).
#[test]
fn disjuntor_b_de_4_a() {
    for (i, t) in [(8.0, 30.0), (6.0, 65.4), (10.0, 17.8)] {
        let got = breaker_trip_time("ET.Switch.CircuitBreakerSimple", i, 200.0);
        assert!((got - t).abs() < 0.1, "{i} A: {got} s");
    }
    assert!(breaker_trip_time("ET.Switch.CircuitBreakerSimple", 12.0, 1.0) < 1e-6);
}

/// 21.10: disjuntor de motor de 0,5 A.
#[test]
fn disjuntor_de_motor() {
    for (i, t) in [(0.75, 120.0), (1.0, 52.4), (1.5, 20.5)] {
        let got = breaker_trip_time("ET.Switch.MotorCircuitBreaker", i, 300.0);
        assert!((got - t).abs() < 0.1, "{i} A: {got} s");
    }
    assert!(breaker_trip_time("ET.Switch.MotorCircuitBreaker", 3.6, 1.0) < 1e-6);
}

/// Religar pelo clique depois de esfriar; abre de novo com o clique.
#[test]
fn disjuntor_religa_pela_alavanca() {
    let (mut r, rep) = start(supplied(
        12.1,
        vec![json!({"id": "Q", "class": "ET.Switch.CircuitBreakerSimple"}), json!({"id": "R", "class": "ET.Basic.Resistor", "params": {"R": 1.0}})],
        vec![["V1.p", "Q.C1"], ["Q.C2", "R.p"], ["R.n", "G1.p"]],
    ));
    r.advance(0.01, false).unwrap();
    assert_eq!(output(&mut r, &rep, "Q", "switchOperatingMode"), 2.0);
    let (v, lever) = (param(&r, &rep, "V1", "v"), param(&r, &rep, "Q", "lever"));
    r.set_param(v, 2.0).unwrap();
    r.set_param(lever, 1.0).unwrap();
    r.advance(0.02, false).unwrap();
    r.set_param(lever, 0.0).unwrap();
    r.advance(0.03, false).unwrap();
    assert_eq!(output(&mut r, &rep, "Q", "switchOperatingMode"), 1.0);
    assert!((output(&mut r, &rep, "R", "i") - 2.0).abs() < 0.01);
    r.set_param(lever, 1.0).unwrap();
    r.advance(0.04, false).unwrap();
    assert_eq!(output(&mut r, &rep, "Q", "switchOperatingMode"), 0.0);
}

/// 21.10: diferencial de 30 mA na rede de 230 V: pessoa de 1000 Ω entre a
/// fase protegida e o terra dispara; 11,5 kΩ (20 mA) não.
#[test]
fn diferencial_residual() {
    for (leak, trips) in [(1000.0, true), (11_500.0, false)] {
        let (mut r, rep) = start(json!({
            "components": [
                {"id": "L1", "class": "ET.Source.L1"},
                {"id": "N", "class": "ET.Source.N"},
                {"id": "G1", "class": "ET.Source.Ground"},
                {"id": "F", "class": "ET.Switch.RCD_2Lines"},
                {"id": "P", "class": "ET.Basic.Resistor", "params": {"R": leak}},
                {"id": "L", "class": "ET.Basic.Resistor", "params": {"R": 100.0}}
            ],
            "connections": [["L1.L", "F.A1"], ["N.N", "F.D1"], ["F.A2", "L.p"], ["L.n", "F.D2"], ["F.A2", "P.p"], ["P.n", "G1.p"]]
        }));
        r.advance(0.3, false).unwrap();
        assert_eq!(output(&mut r, &rep, "F", "switchOperatingMode") == 2.0, trips, "{leak} Ω");
        if !trips {
            assert!((output(&mut r, &rep, "F", "iR") - 0.02).abs() < 1e-3);
        }
    }
}

/// Seletor de 3 posições: no meio os dois contatos abertos; na posição 1 o
/// da esquerda, na 3 o da direita.
#[test]
fn seletor_de_tres_posicoes() {
    let (mut r, rep) = start(supplied(
        24.0,
        vec![
            json!({"id": "S", "class": "ET.Switch.SelectorSwitch3Position"}),
            json!({"id": "RL", "class": "ET.Basic.Resistor", "params": {"R": 100.0}}),
            json!({"id": "RR", "class": "ET.Basic.Resistor", "params": {"R": 100.0}}),
        ],
        vec![["V1.p", "S.A1L"], ["V1.p", "S.A1R"], ["S.A2L", "RL.p"], ["S.A2R", "RR.p"], ["RL.n", "G1.p"], ["RR.n", "G1.p"]],
    ));
    let pos = param(&r, &rep, "S", "pos");
    let mut t = 0.0;
    for (p, left, right) in [(2.0, false, false), (1.0, true, false), (3.0, false, true)] {
        r.set_param(pos, p).unwrap();
        t += 0.01;
        r.advance(t, false).unwrap();
        assert_eq!(output(&mut r, &rep, "RL", "i") > 0.2, left);
        assert_eq!(output(&mut r, &rep, "RR", "i") > 0.2, right);
    }
}

/// Chave com repique: entre 2 e 5 repiques (5 a 11 trocas) em poucos ms e
/// assenta fechada.
#[test]
fn chave_com_repique() {
    let (mut r, rep) = start(supplied(
        24.0,
        vec![json!({"id": "S", "class": "ET.Switch.MakeSwitchBouncing"}), json!({"id": "R", "class": "ET.Basic.Resistor", "params": {"R": 100.0}})],
        vec![["V1.p", "S.A"], ["S.B", "R.p"], ["R.n", "G1.p"]],
    ));
    r.advance(0.001, false).unwrap();
    let a = param(&r, &rep, "S", "actuated");
    r.set_param(a, 1.0).unwrap();
    let mut changes = 0;
    while matches!(r.run_until_state_change(0.02).unwrap(), Stop::StateChanged { .. }) {
        changes += 1;
    }
    assert!((5..=11).contains(&changes), "{changes}");
    assert_eq!(output(&mut r, &rep, "S", "modeOut"), 1.0);
}

/// Termostato fechador de 40 °C: fecha quando a temperatura ajustada passa do limiar.
#[test]
fn termostato() {
    let (mut r, rep) = start(supplied(
        24.0,
        vec![json!({"id": "T", "class": "ET.Switch.ThermalMakeSwitch"}), json!({"id": "R", "class": "ET.Basic.Resistor", "params": {"R": 100.0}})],
        vec![["V1.p", "T.A"], ["T.B", "R.p"], ["R.n", "G1.p"]],
    ));
    r.advance(0.01, false).unwrap();
    assert_eq!(output(&mut r, &rep, "T", "mode"), 0.0);
    r.set_param(param(&r, &rep, "T", "T_env"), 318.15).unwrap();
    r.advance(0.02, false).unwrap();
    assert_eq!(output(&mut r, &rep, "T", "mode"), 1.0);
    assert!((output(&mut r, &rep, "R", "i") - 0.24).abs() < 1e-3);
}

/// Relé de segurança em partida automática: com os dois canais fechados,
/// K1 e K2 atracam e fecham C1–C2.
#[test]
fn rele_de_seguranca() {
    let (mut r, rep) = start(supplied(
        24.0,
        vec![json!({"id": "K", "class": "ET.Switch.SafetyRelay_\u{2026}"}), json!({"id": "R", "class": "ET.Basic.Resistor", "params": {"R": 100.0}})],
        vec![["V1.p", "K.A1"], ["K.A2", "G1.p"], ["K.S11", "K.S12"], ["K.S21", "K.S22"], ["V1.p", "K.C1"], ["K.C2", "R.p"], ["R.n", "G1.p"]],
    ));
    r.advance(0.01, false).unwrap();
    assert_eq!(output(&mut r, &rep, "K", "modeK1"), 1.0);
    assert!((output(&mut r, &rep, "R", "i") - 0.24).abs() < 1e-3);
}
