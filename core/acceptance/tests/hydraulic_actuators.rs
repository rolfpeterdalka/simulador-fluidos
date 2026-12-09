//! Atuadores e sensores hidráulicos fora do núcleo mínimo (15.13 a 15.15,
//! D133): motor com sensor óptico, semi-rotativo, medidores de vazão e
//! termômetro.

use serde_json::{Value, json};
use sf_acceptance::{output, start};
use sf_assembly::Report;
use sf_system::Runner;
use std::f64::consts::PI;

const LPM: f64 = 1.0 / 60_000.0;

fn circuit(components: Vec<Value>, groups: Vec<Value>) -> (Runner, Report) {
    let mut pairs = Vec::new();
    for g in &groups {
        let g = g.as_array().unwrap();
        pairs.extend(g[1..].iter().map(|b| json!([g[0], b])));
    }
    start(json!({"components": components, "connections": pairs}))
}

fn source(id: &str, q_lpm: f64, p_max: f64) -> Value {
    json!({"id": id, "class": "Hyd.Supply.SimpleFlowSource", "params": {"q0": q_lpm * LPM, "p0": p_max}})
}

fn with(id: &str, class: &str, params: Value) -> Value {
    json!({"id": id, "class": class, "params": params})
}

/// Fonte → componente (A) → tanque (B).
fn through(id: &str, class: &str, params: Value, q_lpm: f64) -> (Runner, Report) {
    circuit(
        vec![
            source("S", q_lpm, 2e7),
            with(id, class, params),
            json!({"id": "T", "class": "Hyd.Supply.Tank"}),
            json!({"id": "M", "class": "Hyd.Sensor.Manometer"}),
        ],
        vec![json!(["S.A", format!("{id}.A"), "M.A"]), json!([format!("{id}.B"), "T.A"])],
    )
}

#[test]
fn motor_com_sensor_optico_gira_pela_vazao_e_carrega_o_torque() {
    let (mut r, rep) = through("V", "Hyd.Actuator.MotorWithOpticalSensor", json!({}), 10.0);
    r.advance(2.0, false).unwrap();
    // ω = q·2π/V, menos o vazamento (≈ 1,3 %).
    let w = output(&mut r, &rep, "V", "rpm");
    let ideal = 10.0 * LPM * 2.0 * PI / 8.2e-6;
    assert!(w < ideal && w > 0.97 * ideal, "rotação {w} (ideal {ideal})");
    // Carga ativa de 0,5 N·m: Δp = (M + f·ω)·2π/V.
    let (mut r, rep) = through("V", "Hyd.Actuator.MotorWithOpticalSensor", json!({"M_ext": 0.5, "torqueType": 2}), 10.0);
    r.advance(2.0, false).unwrap();
    let (w, p) = (output(&mut r, &rep, "V", "rpm"), output(&mut r, &rep, "M", "p"));
    let want = (0.5 + 0.0108 * w) * 2.0 * PI / 8.2e-6;
    assert!((p - want).abs() < 0.02 * want, "pressão {p} (esperado {want})");
    assert_eq!(output(&mut r, &rep, "V", "M_ext_act"), 0.5);
}

#[test]
fn semi_rotativo_hidraulico_chega_ao_batente() {
    // 0,1 l por volta: meia volta com 1 l/min em 3 s.
    let (mut r, rep) = through("V", "Hyd.Actuator.SemiRotaryMotor", json!({}), 1.0);
    r.advance(1.5, false).unwrap();
    let x = output(&mut r, &rep, "V", "x");
    assert!((x - PI / 2.0).abs() < 0.05, "meio curso {x}");
    r.advance(4.0, false).unwrap();
    assert!((output(&mut r, &rep, "V", "PIC_x") - 1.0).abs() < 1e-6, "no batente");
}

#[test]
fn medidores_de_vazao_de_engrenagens() {
    let (mut r, rep) = through("V", "Hyd.Sensor.Flowmeter_2", json!({}), 5.0);
    r.advance(1.0, false).unwrap();
    let q = output(&mut r, &rep, "V", "q_in");
    assert!((q - 5.0 * LPM).abs() < 0.01 * 5.0 * LPM, "vazão {q}");
    // 0 a 10 l/min → 0 a 10 V.
    let u = output(&mut r, &rep, "V", "U_out");
    assert!((u - 5.0).abs() < 0.05, "tensão {u}");
    let vol = output(&mut r, &rep, "V", "vol");
    assert!(vol > 0.95 * 5.0 * LPM && vol < 5.0 * LPM, "volume em 1 s {vol}");
    let (mut r, rep) = through("V", "Hyd.Sensor.FlowmeterFS4", json!({}), 5.0);
    r.advance(1.0, false).unwrap();
    let q = output(&mut r, &rep, "V", "q");
    assert!((q - 5.0 * LPM).abs() < 0.01 * 5.0 * LPM, "FS4 {q}");
}

#[test]
fn termometro_mostra_o_fluido_da_pagina() {
    let (mut r, rep) = circuit(
        vec![json!({"id": "V", "class": "Hyd.Sensor.Thermometer"}), json!({"id": "T", "class": "Hyd.Supply.Tank"})],
        vec![json!(["T.A", "V.A"])],
    );
    r.advance(0.1, false).unwrap();
    assert!((output(&mut r, &rep, "V", "T") - 293.15).abs() < 1e-9);
    assert_eq!(output(&mut r, &rep, "V", "rho"), 870.0);
    // Fluido padrão: 22 mm²/s a 40 °C; mais viscoso a 20 °C.
    let nu = output(&mut r, &rep, "V", "nu");
    assert!(nu > 40e-6 && nu < 90e-6, "viscosidade {nu}");
}

fn tank(id: &str) -> Value {
    json!({"id": id, "class": "Hyd.Supply.Tank"})
}

fn gauge(id: &str) -> Value {
    json!({"id": id, "class": "Hyd.Sensor.Manometer"})
}

#[test]
fn cilindro_de_dupla_funcao_empurra_e_recua_os_dois_embolos() {
    // C1 alimentado: o êmbolo 1 empurra o 2 até o fim (A = 28,3 cm²; 20 l/min ≈ 0,12 m/s).
    let (mut r, rep) = circuit(
        vec![source("S", 20.0, 1e7), with("V", "Hyd.Actuator.DualFunctionCylinder01", json!({})), tank("T1"), tank("T2")],
        vec![json!(["S.A", "V.C1"]), json!(["V.C2", "T1.A"]), json!(["V.C3", "T2.A"])],
    );
    r.advance(1.0, false).unwrap();
    let (x1, x2) = (output(&mut r, &rep, "V", "x1"), output(&mut r, &rep, "V", "x2"));
    assert!(x1 > 0.08 && x1 < 0.13, "êmbolo 1 em 1 s: {x1}");
    assert!((x2 - x1).abs() < 1e-3, "o 2 acompanha o 1: {x2}");
    r.advance(4.0, false).unwrap();
    assert!((output(&mut r, &rep, "V", "PIC_x") - 1.0).abs() < 1e-3, "no fim");
    // C3 alimentado: o êmbolo 2 recua e empurra o 1 de volta.
    let (mut r, rep) = circuit(
        vec![
            source("S", 20.0, 1e7),
            with("V", "Hyd.Actuator.DualFunctionCylinder01", json!({"xStart1": 0.3, "xStart": 0.3})),
            tank("T1"),
            tank("T2"),
        ],
        vec![json!(["S.A", "V.C3"]), json!(["V.C2", "T1.A"]), json!(["V.C1", "T2.A"])],
    );
    r.advance(5.0, false).unwrap();
    assert!(output(&mut r, &rep, "V", "x1") < 1e-3 && output(&mut r, &rep, "V", "x2") < 1e-3, "recuados");
    // 04: C2 separa os êmbolos; o 1 para no fundo e o 2 vai ao fim.
    let (mut r, rep) = circuit(
        vec![
            source("S", 20.0, 1e7),
            with("V", "Hyd.Actuator.DualFunctionCylinder04", json!({"xStart1": 0.1, "xStart": 0.1})),
            tank("T1"),
            tank("T2"),
        ],
        vec![json!(["S.A", "V.C2"]), json!(["V.C1", "T1.A"]), json!(["V.C3", "T2.A"])],
    );
    r.advance(5.0, false).unwrap();
    assert!(output(&mut r, &rep, "V", "x1") < 1e-3, "êmbolo 1 no fundo");
    assert!((output(&mut r, &rep, "V", "x2") - 0.3).abs() < 1e-3, "êmbolo 2 no fim");
}

#[test]
fn unidade_de_carga_anda_contra_a_valvula_de_alivio() {
    // Entra por A12 (retenção), sai por A22 com a câmara da haste em p0_prv = 120 bar:
    // p1 ≈ (120 bar·A2 + atrito)/A1 ≈ 75 a 80 bar.
    let (mut r, rep) = circuit(
        vec![source("S", 2.0, 2e7), with("V", "Hyd.Actuator.LoadingUnit_1", json!({})), tank("T"), gauge("M1"), gauge("M2")],
        vec![json!(["S.A", "V.A12"]), json!(["V.A22", "T.A"]), json!(["V.A11", "M1.A"]), json!(["V.A21", "M2.A"])],
    );
    r.advance(0.6, false).unwrap();
    let (p1, p2) = (output(&mut r, &rep, "M1", "p"), output(&mut r, &rep, "M2", "p"));
    assert!(p2 > 1.2e7 && p2 < 1.25e7, "câmara da haste {p2}");
    assert!(p1 > 7.3e6 && p1 < 8.2e6, "câmara do êmbolo {p1}");
    let x = output(&mut r, &rep, "V", "x");
    assert!(x > 0.08 && x < 0.11, "posição {x}");
    assert!(output(&mut r, &rep, "V", "PIC_CV1_x") > 0.0 && output(&mut r, &rep, "V", "PIC_PV2_x") > 0.0);
    // Sem válvulas: A11 e A12 são a mesma câmara.
    let (mut r, rep) = circuit(
        vec![source("S", 2.0, 2e7), with("V", "Hyd.Actuator.LoadingUnit_2", json!({})), tank("T"), gauge("M1")],
        vec![json!(["S.A", "V.A11"]), json!(["V.A21", "T.A"]), json!(["V.A12", "M1.A"])],
    );
    r.advance(0.6, false).unwrap();
    let x = output(&mut r, &rep, "V", "x");
    assert!(x > 0.09 && x < 0.11, "sem válvulas {x}");
    assert!(output(&mut r, &rep, "M1", "p") < 1e6, "pressão só do atrito");
}

#[test]
fn intensificador_dobra_a_pressao() {
    // IN a 100 bar, H fechado no manômetro: H para em ratio·p_IN = 200 bar.
    let (mut r, rep) = circuit(
        vec![source("S", 5.0, 1e7), with("V", "Hyd.Actuator.PressureIntensifier01", json!({})), tank("T"), gauge("MH")],
        vec![json!(["S.A", "V.IN"]), json!(["V.R", "T.A"]), json!(["V.H", "MH.A"])],
    );
    r.advance(30.0, false).unwrap();
    let ph = output(&mut r, &rep, "MH", "p");
    assert!(ph > 1.95e7 && ph < 2.01e7, "pressão de H {ph}");
    // H para o tanque: passa direto por CV3 e o êmbolo oscila.
    let (mut r, rep) = circuit(
        vec![source("S", 5.0, 1e7), with("V", "Hyd.Actuator.PressureIntensifier01", json!({})), tank("T"), tank("T2"), gauge("MI")],
        vec![json!(["S.A", "V.IN", "MI.A"]), json!(["V.R", "T.A"]), json!(["V.H", "T2.A"])],
    );
    r.advance(1.0, false).unwrap();
    let pi = output(&mut r, &rep, "MI", "p");
    assert!(pi < 2e5, "entrada quase livre {pi}");
    assert!(output(&mut r, &rep, "V", "PIC_CV3_x") > 0.0);
}
