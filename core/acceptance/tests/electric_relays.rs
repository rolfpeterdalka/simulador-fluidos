//! Aceitação dos relés fora do núcleo mínimo (16.4).

use serde_json::{Value, json};
use sf_acceptance::{output, start};

/// Fonte `V1` (parâmetro v) com o polo negativo no terra.
fn supplied(v: f64, mut comps: Vec<Value>, mut conns: Vec<[&str; 2]>) -> Value {
    comps.push(json!({"id": "V1", "class": "ET.Source.IndependentVoltageSource", "params": {"v": v}}));
    comps.push(json!({"id": "G1", "class": "ET.Source.Ground"}));
    conns.push(["V1.n", "G1.p"]);
    json!({"components": comps, "connections": conns})
}

/// Pisca alerta de 1,5 Hz: 49a ligado no primeiro terço de segundo, desligado no segundo.
#[test]
fn pisca_alerta_alterna_com_1_5_hz() {
    let (mut r, rep) = start(supplied(
        12.0,
        vec![json!({"id": "F", "class": "ET.Relay.FlasherUnit"}), json!({"id": "L", "class": "ET.Basic.Resistor", "params": {"R": 10.0}})],
        vec![["V1.p", "F.P49"], ["F.P31", "G1.p"], ["F.P49a", "L.p"], ["L.n", "G1.p"]],
    ));
    for (t, on) in [(0.1, true), (0.5, false), (0.8, true), (1.2, false)] {
        r.advance(t, false).unwrap();
        let i = output(&mut r, &rep, "L", "i");
        assert_eq!(i > 1.0, on, "t = {t}: {i}");
    }
}

/// Relé automotivo de 12 V e 1,5 W (96 Ω, τ = 2,5 ms): atraca quando a
/// corrente chega a 70 % da nominal, cerca de 3 ms depois de energizar.
#[test]
fn rele_automotivo_atraca_pela_constante_de_tempo() {
    let (mut r, rep) = start(supplied(
        12.0,
        vec![json!({"id": "K", "class": "ET.Relay.RelayWithMakeContact"}), json!({"id": "L", "class": "ET.Basic.Resistor", "params": {"R": 100.0}})],
        vec![["V1.p", "K.C1"], ["K.C2", "G1.p"], ["V1.p", "K.C3"], ["K.C4", "L.p"], ["L.n", "G1.p"]],
    ));
    r.advance(0.002, false).unwrap();
    assert!(output(&mut r, &rep, "L", "i").abs() < 1e-6);
    r.advance(0.005, false).unwrap();
    assert!((output(&mut r, &rep, "L", "i") - 0.12).abs() < 1e-3);
    r.advance(0.05, false).unwrap();
    assert!((output(&mut r, &rep, "K", "i") - 0.125).abs() < 1e-4);
}

/// Bobina AC de 230 V, 15 VA, cos φ 0,35 na rede: R = 1234 Ω, L = 10,51 H;
/// atraca pelo valor eficaz.
#[test]
fn bobina_ac_na_rede() {
    let (mut r, rep) = start(json!({
        "components": [
            {"id": "L1", "class": "ET.Source.L1"},
            {"id": "N", "class": "ET.Source.N"},
            {"id": "K", "class": "ET.Relay.RelayCoil_AC"}
        ],
        "connections": [["L1.L", "K.A1"], ["K.A2", "N.N"]]
    }));
    r.advance(0.005, false).unwrap();
    assert_eq!(output(&mut r, &rep, "K", "mode"), 0.0);
    assert!((output(&mut r, &rep, "K", "R") - 1234.3).abs() < 0.1);
    assert!((output(&mut r, &rep, "K", "L") - 10.513).abs() < 0.01);
    r.advance(0.1, false).unwrap();
    assert_eq!(output(&mut r, &rep, "K", "mode"), 2.0);
}

/// Limitador de partida: 24 V sobre 1 Ω ficam em 2 A durante o tempo
/// ajustado e depois passam direto.
#[test]
fn limitador_de_corrente_de_partida() {
    let (mut r, rep) = start(supplied(
        24.0,
        vec![
            json!({"id": "Q", "class": "ET.Relay.StartingCurrentLimiter", "params": {"maxLimitingTime": 0.1}}),
            json!({"id": "L", "class": "ET.Basic.Resistor", "params": {"R": 1.0}}),
        ],
        vec![["V1.p", "Q.pL"], ["Q.nL", "L.p"], ["L.n", "G1.p"]],
    ));
    r.advance(0.05, false).unwrap();
    assert!((output(&mut r, &rep, "L", "i") - 2.0).abs() < 1e-3);
    assert_eq!(output(&mut r, &rep, "Q", "active"), 1.0);
    r.advance(0.2, false).unwrap();
    assert!((output(&mut r, &rep, "L", "i") - 24.0).abs() < 0.05);
    assert_eq!(output(&mut r, &rep, "Q", "active"), 0.0);
}

/// Temporizador de três pinos com retardo na ativação: com alimentação e
/// comando, atraca depois de 5 s.
#[test]
fn temporizador_de_tres_pinos() {
    let (mut r, rep) = start(supplied(
        24.0,
        vec![json!({"id": "K", "class": "ET.Relay.RelayCoil3PinsDelayOn"})],
        vec![["V1.p", "K.A1"], ["V1.p", "K.B1"], ["K.A2", "G1.p"]],
    ));
    r.advance(4.9, false).unwrap();
    assert_eq!(output(&mut r, &rep, "K", "mode"), 1.0);
    assert!((output(&mut r, &rep, "K", "switchingTimeRel") - 0.1).abs() < 1e-6);
    r.advance(5.1, false).unwrap();
    assert_eq!(output(&mut r, &rep, "K", "mode"), 2.0);
}
