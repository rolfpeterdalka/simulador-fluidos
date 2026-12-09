//! Aceitação dos semicondutores fora do núcleo mínimo (16.6, 16.7, 21.12).

use serde_json::{Value, json};
use sf_acceptance::{output, param, start};

/// Fonte `V1` (parâmetro v) com o polo negativo no terra.
fn supplied(v: f64, mut comps: Vec<Value>, mut conns: Vec<[&str; 2]>) -> Value {
    comps.push(json!({"id": "V1", "class": "ET.Source.IndependentVoltageSource", "params": {"v": v}}));
    comps.push(json!({"id": "G1", "class": "ET.Source.Ground"}));
    conns.push(["V1.n", "G1.p"]);
    json!({"components": comps, "connections": conns})
}

/// 21.12: amplificador inversor (R1 = 10 kΩ, R2 = 100 kΩ, padrões da página
/// de ajuda): 0,5 V → −5,00 V; 2 V → perto de −12,45 V; −1,5 V → perto de +13,8 V.
#[test]
fn amplificador_inversor() {
    let (mut r, rep) = start(supplied(
        0.5,
        vec![
            json!({"id": "OP", "class": "ET.Semiconductor.OpAmp3"}),
            json!({"id": "R1", "class": "ET.Basic.Resistor", "params": {"R": 10000.0}}),
            json!({"id": "R2", "class": "ET.Basic.Resistor", "params": {"R": 100000.0}}),
        ],
        vec![["V1.p", "R1.p"], ["R1.n", "OP.in_n"], ["OP.in_n", "R2.p"], ["R2.n", "OP.out"], ["OP.in_p", "G1.p"]],
    ));
    r.advance(0.01, false).unwrap();
    assert!((output(&mut r, &rep, "OP", "v_out") + 5.0).abs() < 0.005);
    let v = param(&r, &rep, "V1", "v");
    r.set_param(v, 2.0).unwrap();
    r.advance(0.02, false).unwrap();
    assert!((output(&mut r, &rep, "OP", "v_out") + 12.45).abs() < 0.02);
    r.set_param(v, -1.5).unwrap();
    r.advance(0.03, false).unwrap();
    assert!((output(&mut r, &rep, "OP", "v_out") - 13.8).abs() < 0.02);
}

/// Zener de 10 V em série com 1 kΩ sob 24 V: tensão perto de −10 V.
#[test]
fn zener_limita_em_bv() {
    let (mut r, rep) = start(supplied(
        24.0,
        vec![json!({"id": "Z", "class": "ET.Semiconductor.ZDiode"}), json!({"id": "R", "class": "ET.Basic.Resistor", "params": {"R": 1000.0}})],
        vec![["V1.p", "R.p"], ["R.n", "Z.n"], ["Z.p", "G1.p"]],
    ));
    r.advance(0.01, false).unwrap();
    let u = output(&mut r, &rep, "Z", "v");
    assert!((u + 10.0).abs() < 0.05, "{u}");
    assert!((output(&mut r, &rep, "Z", "i") + 0.014).abs() < 1e-4);
}

/// Tiristor: dispara pelo gatilho, mantém sem gatilho e bloqueia abaixo da
/// corrente de manutenção (16.6).
#[test]
fn tiristor_dispara_mantem_e_bloqueia() {
    let mut desc = supplied(
        12.0,
        vec![
            json!({"id": "T", "class": "ET.Semiconductor.Thyristor"}),
            json!({"id": "RL", "class": "ET.Basic.Resistor", "params": {"R": 100.0}}),
            json!({"id": "VG", "class": "ET.Source.IndependentVoltageSource", "params": {"v": 0.0}}),
            json!({"id": "RG", "class": "ET.Basic.Resistor", "params": {"R": 330.0}}),
        ],
        vec![["V1.p", "RL.p"], ["RL.n", "T.A"], ["T.K", "G1.p"], ["VG.p", "RG.p"], ["RG.n", "T.G"], ["VG.n", "G1.p"]],
    );
    desc["observe"] = json!([{"component": "RL", "output": "i"}]);
    let (mut r, rep) = start(desc);
    let (v, vg) = (param(&r, &rep, "V1", "v"), param(&r, &rep, "VG", "v"));
    r.advance(0.01, false).unwrap();
    assert!(output(&mut r, &rep, "RL", "i").abs() < 1e-6);
    r.set_param(vg, 5.0).unwrap();
    r.advance(0.02, false).unwrap();
    let on = output(&mut r, &rep, "RL", "i");
    assert!(on > 0.1 && on < 0.115, "{on}");
    r.set_param(vg, 0.0).unwrap();
    r.advance(0.03, false).unwrap();
    assert!((output(&mut r, &rep, "RL", "i") - on).abs() < 1e-3);
    // 1,2 V: corrente abaixo de 5 mA → bloqueia; volta a 12 V e fica bloqueado.
    r.set_param(v, 1.2).unwrap();
    r.advance(0.04, false).unwrap();
    r.set_param(v, 12.0).unwrap();
    r.advance(0.05, false).unwrap();
    assert!(output(&mut r, &rep, "RL", "i").abs() < 1e-6);
}

/// Diac: bloqueia até 32 V, conduz com cerca de 5 V e solta abaixo de 5 mA.
#[test]
fn diac_dispara_em_32_v() {
    let (mut r, rep) = start(supplied(
        30.0,
        vec![json!({"id": "D", "class": "ET.Semiconductor.Diac"}), json!({"id": "R", "class": "ET.Basic.Resistor", "params": {"R": 1000.0}})],
        vec![["V1.p", "R.p"], ["R.n", "D.A1"], ["D.A2", "G1.p"]],
    ));
    let v = param(&r, &rep, "V1", "v");
    r.advance(0.01, false).unwrap();
    assert!(output(&mut r, &rep, "R", "i").abs() < 1e-6);
    r.set_param(v, 35.0).unwrap();
    r.advance(0.02, false).unwrap();
    let i = output(&mut r, &rep, "R", "i");
    assert!(i > 0.028 && i < 0.031, "{i}");
    r.set_param(v, 20.0).unwrap();
    r.advance(0.03, false).unwrap();
    assert!(output(&mut r, &rep, "R", "i") > 0.013);
    r.set_param(v, 8.0).unwrap();
    r.advance(0.04, false).unwrap();
    assert!(output(&mut r, &rep, "R", "i").abs() < 1e-6);
}

/// JFET canal N com u_GS = 0 e 10 V no dreno: I = β·vt0²·(1 + λ·u_DS).
#[test]
fn jfet_em_saturacao() {
    let (mut r, rep) = start(supplied(
        10.0,
        vec![json!({"id": "J", "class": "ET.Semiconductor.NJFET"}), json!({"id": "R", "class": "ET.Basic.Resistor", "params": {"R": 1.0}})],
        vec![["V1.p", "R.p"], ["R.n", "J.D"], ["J.G", "G1.p"], ["J.S", "G1.p"]],
    ));
    r.advance(0.01, false).unwrap();
    let i = output(&mut r, &rep, "R", "i");
    let expected = 0.001304 * 9.0 * (1.0 + 0.00225 * (10.0 - i));
    assert!((i - expected).abs() < 1e-6, "{i} vs {expected}");
}

/// Opto-triac: 15 mA no LED disparam o triac em 230 V/50 Hz eficazes com
/// carga de 1 kΩ; sem luz, só a fuga.
#[test]
fn opto_triac_conduz_com_o_led() {
    let mut desc = supplied(
        5.0,
        vec![
            json!({"id": "O", "class": "ET.Semiconductor.OptoTriac"}),
            json!({"id": "RL", "class": "ET.Basic.Resistor", "params": {"R": 220.0}}),
            json!({"id": "L1", "class": "ET.Source.L1"}),
            json!({"id": "N", "class": "ET.Source.N"}),
            json!({"id": "RC", "class": "ET.Basic.Resistor", "params": {"R": 1000.0}}),
        ],
        vec![["V1.p", "RL.p"], ["RL.n", "O.p"], ["O.n", "G1.p"], ["L1.L", "RC.p"], ["RC.n", "O.MT2"], ["O.MT1", "N.N"]],
    );
    desc["options"] = json!({"outputInterval": 1e-4});
    let (mut r, rep) = start(desc);
    r.advance(0.005, false).unwrap();
    // Pico da fase: 325 V sobre 1 kΩ menos a queda no triac.
    let i = output(&mut r, &rep, "RC", "i");
    assert!(i > 0.32 && i < 0.326, "{i}");
    assert_eq!(output(&mut r, &rep, "O", "state"), 1.0);
    let v = param(&r, &rep, "V1", "v");
    r.set_param(v, 0.0).unwrap();
    // Solta na passagem por zero (10 ms) e fica bloqueado no semiciclo seguinte.
    r.advance(0.015, false).unwrap();
    assert_eq!(output(&mut r, &rep, "O", "state"), 0.0);
    assert!(output(&mut r, &rep, "RC", "i").abs() < 2e-3);
}
