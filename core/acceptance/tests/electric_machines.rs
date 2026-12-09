//! Aceitação das máquinas elétricas (16.9, 21.8): com a carga nominal, cada
//! motor estimado pela placa chega à rotação e à corrente de placa.

use serde_json::{Value, json};
use sf_acceptance::{output, start};
use std::f64::consts::{PI, SQRT_2};

const RPM: f64 = PI / 30.0;

fn close(got: f64, want: f64, rel: f64, what: &str) {
    assert!((got - want).abs() <= rel * want.abs(), "{what}: {got} (esperado {want})");
}

/// Fonte DC `v` entre LP e LM (ou A1–A2) do motor M.
fn dc_supply(class: &str, v: f64, params: Value, a: &str, b: &str) -> Value {
    json!({
        "components": [
            {"id": "M", "class": class, "params": params},
            {"id": "U", "class": "ET.Source.IndependentVoltageSource", "params": {"v": v}},
            {"id": "I", "class": "ET.Sensor.AmpereMeter"},
            {"id": "G", "class": "ET.Source.Ground"}
        ],
        "connections": [["U.p", "I.p"], ["I.n", format!("M.{a}")], [format!("M.{b}"), "U.n"], ["U.n", "G.p"]]
    })
}

/// 21.8: ímã permanente de 220 V; em vazio vai a n0 = 1,1·n_N, com o torque
/// nominal da bancada a 2000 1/min e 1,8 A.
#[test]
fn motor_dc_de_ima_permanente() {
    let (mut r, rep) = start(dc_supply("ET.Actuator.DC_Motor_PermanentMagnet", 220.0, json!({}), "LP", "LM"));
    r.advance(0.5, false).unwrap();
    close(output(&mut r, &rep, "M", "rpm"), 2200.0 * RPM, 2e-3, "vazio");
    let t_n = 300.0 / (2000.0 * RPM);
    let mut desc = dc_supply("ET.Actuator.DC_Motor_PermanentMagnet", 220.0, json!({}), "LP", "LM");
    desc["components"]
        .as_array_mut()
        .unwrap()
        .push(json!({"id": "B", "class": "ET.Actuator.EngineTestBench", "params": {"isOn": 1.0, "tau_in": t_n}}));
    desc["connections"].as_array_mut().unwrap().push(json!(["M.MR", "B.MR"]));
    let (mut r, rep) = start(desc);
    r.advance(0.5, false).unwrap();
    close(output(&mut r, &rep, "M", "rpm"), 2000.0 * RPM, 2e-3, "nominal");
    close(output(&mut r, &rep, "M", "P_out"), 300.0, 5e-3, "potência");
    close(output(&mut r, &rep, "I", "i"), 1.8, 5e-3, "corrente");
    close(output(&mut r, &rep, "B", "minusRpm"), -2000.0 * RPM, 2e-3, "bancada");
}

/// Série e shunt com o torque nominal: 2000 1/min.
#[test]
fn motores_serie_e_shunt() {
    for (class, n0) in [("ET.Actuator.DC_SeriesMotor", 1.7), ("ET.Actuator.DC_ShuntMotor", 1.1)] {
        let t_n = 300.0 / (2000.0 * RPM);
        let (mut r, rep) = start(dc_supply(class, 220.0, json!({"tau_ext": t_n}), "LP", "LM"));
        r.advance(1.0, false).unwrap();
        close(output(&mut r, &rep, "M", "rpm"), 2000.0 * RPM, 3e-3, class);
        let (mut r, rep) = start(dc_supply(class, 220.0, json!({}), "LP", "LM"));
        r.advance(2.0, false).unwrap();
        close(output(&mut r, &rep, "M", "rpm"), n0 * 2000.0 * RPM, 5e-3, class);
    }
}

/// Excitação independente: campo de 220 V/0,3 A e armadura de 220 V.
#[test]
fn motor_de_excitacao_independente() {
    let t_n = 300.0 / (2000.0 * RPM);
    let (mut r, rep) = start(json!({
        "components": [
            {"id": "M", "class": "ET.Actuator.DC_Motor_SeparatelyExcited", "params": {"tau_ext": t_n}},
            {"id": "U", "class": "ET.Source.IndependentVoltageSource", "params": {"v": 220.0}},
            {"id": "I", "class": "ET.Sensor.AmpereMeter"},
            {"id": "G", "class": "ET.Source.Ground"}
        ],
        "connections": [["U.p", "I.p"], ["I.n", "M.A1"], ["I.n", "M.DE1"], ["M.A2", "U.n"], ["M.DE2", "U.n"], ["U.n", "G.p"]]
    }));
    r.advance(1.0, false).unwrap();
    close(output(&mut r, &rep, "M", "rpm"), 2000.0 * RPM, 3e-3, "rotação");
    close(output(&mut r, &rep, "I", "i"), 2.1, 5e-3, "corrente (armadura e campo)");
}

/// Universal em 230 V AC com o torque nominal: perto de 3000 1/min na média.
#[test]
fn motor_universal_em_ac() {
    let t_n = 200.0 / (3000.0 * RPM);
    let (mut r, rep) = start(json!({
        "components": [
            {"id": "M", "class": "ET.Actuator.UniversalMotor", "params": {"tau_ext": t_n}},
            {"id": "A", "class": "ET.Source.AC_PowerSource", "params": {"amplitude": 230.0 * SQRT_2}},
            {"id": "G", "class": "ET.Source.Ground"}
        ],
        "connections": [["A.p", "M.LP"], ["M.LM", "A.n"], ["A.n", "G.p"]]
    }));
    r.advance(2.0, false).unwrap();
    close(output(&mut r, &rep, "M", "rpm_mean"), 3000.0 * RPM, 0.05, "rotação média");
}

/// Rede trifásica de 400 V (230,9 V por fase).
fn grid(comps: Vec<Value>, mut conns: Vec<[&str; 2]>) -> Value {
    let mut all = vec![
        json!({"id": "A", "class": "ET.Source.ThreePhaseAlternator", "params": {"stringVoltage": 400.0 / 3f64.sqrt()}}),
        json!({"id": "G", "class": "ET.Source.Ground"}),
    ];
    all.extend(comps);
    conns.push(["A.N", "G.p"]);
    json!({"components": all, "connections": conns})
}

/// Assíncrono trifásico em triângulo, 400 V, torque nominal: perto de 1350 1/min e 250 W.
#[test]
fn motor_assincrono_trifasico() {
    let t_n = 250.0 / (1350.0 * RPM);
    let (mut r, rep) = start(grid(
        vec![
            json!({"id": "M", "class": "ET.Actuator.ThreePhaseSquirrelCageInductionMotor", "params": {"tau_ext": t_n}}),
            json!({"id": "I", "class": "ET.Sensor.AmpereMeter"}),
        ],
        vec![["A.L1", "I.p"], ["I.n", "M.L1"], ["A.L2", "M.L2"], ["A.L3", "M.L3"]],
    ));
    r.advance(1.5, false).unwrap();
    close(output(&mut r, &rep, "M", "rpm"), 1350.0 * RPM, 0.02, "rotação");
    close(output(&mut r, &rep, "M", "P_out"), 250.0, 0.05, "potência");
    // Corrente de linha eficaz da placa (0,77 A).
    let mut sq = 0.0;
    for k in 1..=200 {
        r.advance(1.5 + k as f64 * 1e-4, false).unwrap();
        sq += output(&mut r, &rep, "I", "i").powi(2);
    }
    close((sq / 200.0).sqrt(), 0.77, 0.08, "corrente de linha");
    // Bornes em triângulo feito na fiação: o mesmo regime.
    let (mut r, rep) = start(grid(
        vec![json!({"id": "M", "class": "ET.Actuator.ThreePhaseSquirrelCageInductionMotor3", "params": {"tau_ext": t_n}})],
        vec![["A.L1", "M.U1"], ["A.L2", "M.V1"], ["A.L3", "M.W1"], ["M.U2", "M.V1"], ["M.V2", "M.W1"], ["M.W2", "M.U1"]],
    ));
    r.advance(1.5, false).unwrap();
    close(output(&mut r, &rep, "M", "rpm"), 1350.0 * RPM, 0.02, "rotação nos bornes");
}

/// Síncrono em vazio, campo nominal (0,475 A): sincroniza em 1500 1/min.
#[test]
fn motor_sincrono_sincroniza() {
    let r_f = 150.0 / 0.95;
    let (mut r, rep) = start(grid(
        vec![
            json!({"id": "M", "class": "ET.Actuator.ThreePhaseSynchronousMotor"}),
            json!({"id": "F", "class": "ET.Source.IndependentVoltageSource", "params": {"v": 0.475 * r_f}}),
        ],
        vec![["A.L1", "M.L1"], ["A.L2", "M.L2"], ["A.L3", "M.L3"], ["F.p", "M.L"], ["M.N", "F.n"], ["F.n", "G.p"]],
    ));
    r.advance(3.0, false).unwrap();
    close(output(&mut r, &rep, "M", "rpm"), 1500.0 * RPM, 2e-3, "rotação");
}

/// Motor de capacitor em 230 V: a chave centrífuga abre na partida e a
/// rotação com o torque nominal fica perto de 1400 1/min.
#[test]
fn motor_de_capacitor() {
    let t_n = 250.0 / (1400.0 * RPM);
    let (mut r, rep) = start(json!({
        "components": [
            {"id": "M", "class": "ET.Actuator.CapacitorMotor", "params": {"tau_ext": 0.5 * t_n}},
            {"id": "A", "class": "ET.Source.AC_PowerSource", "params": {"amplitude": 230.0 * SQRT_2}},
            {"id": "G", "class": "ET.Source.Ground"}
        ],
        "connections": [["A.p", "M.L"], ["M.N", "A.n"], ["A.n", "G.p"]]
    }));
    assert_eq!(output(&mut r, &rep, "M", "mode"), 1.0);
    close(output(&mut r, &rep, "M", "C"), 35e-6, 1e-9, "capacitância na partida");
    r.advance(3.0, false).unwrap();
    assert_eq!(output(&mut r, &rep, "M", "mode"), 0.0);
    let w = output(&mut r, &rep, "M", "rpm_mean");
    assert!(w > 1400.0 * RPM && w < 1500.0 * RPM, "rotação {}", w / RPM);
}
