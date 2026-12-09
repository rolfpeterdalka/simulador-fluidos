//! Aceitação das fontes, geradores e resistores especiais fora do núcleo
//! mínimo (16.2, 16.3, 21.11, 21.12), com circuitos pela descrição JSON.

use serde_json::json;
use sf_acceptance::{comp, output, param, rows, start};

/// 21.12: placa com W1 = 2 V e W2 = 8 V, R1 = 0,5 s/V, modo 2 (passa ao
/// próximo ao atingir): de 0 a 2 V em 1 s e de 2 V a 8 V em mais 3 s.
#[test]
fn placa_de_valores_de_ajuste_rampa_de_2_v_a_8_v_em_3_s() {
    let (mut r, rep) = start(json!({
        "components": [
            {"id": "V1", "class": "ET.Source.IndependentVoltageSource", "params": {"v": 24.0}},
            {"id": "G1", "class": "ET.Source.Ground"},
            {"id": "W", "class": "ET.Source.SetPointGenerator",
             "params": {"mode": 2.0, "numOfSetPoints": 2.0, "W1": 2.0, "W2": 8.0, "R1": 0.5, "R2": 0.0}},
            {"id": "R1", "class": "ET.Basic.Resistor", "params": {"R": 10000.0}}
        ],
        "connections": [["V1.p", "W.SP"], ["V1.n", "W.SN"], ["V1.n", "G1.p"], ["W.Q", "R1.p"], ["R1.n", "G1.p"]],
        "observe": [{"component": "W", "output": "w"}],
        "options": {"outputInterval": 1e-3}
    }));
    r.advance(0.5, false).unwrap();
    assert!((output(&mut r, &rep, "W", "w") - 1.0).abs() < 1e-3);
    r.advance(1.0, false).unwrap();
    assert!((output(&mut r, &rep, "W", "w") - 2.0).abs() < 1e-3);
    r.advance(2.5, false).unwrap();
    assert!((output(&mut r, &rep, "W", "w") - 5.0).abs() < 1e-3);
    r.advance(3.99, false).unwrap();
    assert!((output(&mut r, &rep, "W", "w") - 7.98).abs() < 1e-3);
    // Em 8 V volta a W1 com R2 = 0 (salto para 2 V) e já sobe de novo para W2.
    r.advance(4.1, false).unwrap();
    assert!((output(&mut r, &rep, "W", "w") - 2.2).abs() < 1e-3);
}

/// Sem alimentação de 21,6 V a placa fica em 0 V (16.10).
#[test]
fn placa_sem_alimentacao_fica_em_zero() {
    let (mut r, rep) = start(json!({
        "components": [
            {"id": "V1", "class": "ET.Source.IndependentVoltageSource", "params": {"v": 20.0}},
            {"id": "G1", "class": "ET.Source.Ground"},
            {"id": "W", "class": "ET.Source.SetPointGenerator", "params": {"W1": 5.0}}
        ],
        "connections": [["V1.p", "W.SP"], ["V1.n", "W.SN"], ["V1.n", "G1.p"]]
    }));
    r.advance(0.5, false).unwrap();
    assert!(output(&mut r, &rep, "W", "w").abs() < 1e-6);
    r.set_param(param(&r, &rep, "V1", "v"), 24.0).unwrap();
    r.advance(1.0, false).unwrap();
    assert!((output(&mut r, &rep, "W", "w") - 5.0).abs() < 1e-3);
}

/// Fase L1 de 230 V eficazes: pico de 325,3 V a 5 ms; L2 atrasada de 120°.
#[test]
fn fases_da_rede_e_alternador() {
    let (mut r, rep) = start(json!({
        "components": [
            {"id": "L1", "class": "ET.Source.L1"},
            {"id": "L2", "class": "ET.Source.L2"},
            {"id": "N", "class": "ET.Source.N"},
            {"id": "A", "class": "ET.Source.ThreePhaseAlternator", "params": {"stringVoltage": 10.0}},
            {"id": "RA", "class": "ET.Basic.Resistor", "params": {"R": 1000.0}},
            {"id": "RB", "class": "ET.Basic.Resistor", "params": {"R": 1000.0}},
            {"id": "RL", "class": "ET.Basic.Resistor", "params": {"R": 1000.0}}
        ],
        "connections": [["L1.L", "RL.p"], ["RL.n", "N.N"], ["A.L1", "RA.p"], ["A.L2", "RB.p"], ["RA.n", "A.N"], ["RB.n", "A.N"], ["A.N", "N.N"]]
    }));
    r.advance(0.005, false).unwrap();
    let peak = 230.0 * std::f64::consts::SQRT_2;
    assert!((output(&mut r, &rep, "L1", "v") - peak).abs() < 3e-3 * peak);
    // L2 = √2·230·sen(π/2 − 2π/3) = −√2·230/2.
    assert!((output(&mut r, &rep, "L2", "v") + peak / 2.0).abs() < 3e-3 * peak);
    assert!((output(&mut r, &rep, "A", "v1") - 10.0 * std::f64::consts::SQRT_2).abs() < 0.05);
    r.advance(0.005 + 1.0 / 150.0, false).unwrap();
    assert!((output(&mut r, &rep, "A", "v2") - 10.0 * std::f64::consts::SQRT_2).abs() < 0.05);
}

/// Gerador retangular de 1 Hz e 5 V: +5 V até 0,5 s e −5 V depois; PWM de
/// 2 Hz com 25 %: alto por 125 ms em cada período.
#[test]
fn gerador_retangular_e_pwm() {
    let (mut r, rep) = start(json!({
        "components": [
            {"id": "F", "class": "ET.Source.WaveformGenerator", "params": {"waveForm": 1.0}},
            {"id": "G1", "class": "ET.Source.Ground"},
            {"id": "R1", "class": "ET.Basic.Resistor"},
            {"id": "V1", "class": "ET.Source.IndependentVoltageSource", "params": {"v": 12.0}},
            {"id": "P", "class": "ET.Source.PulseWidthGenerator1I1O", "params": {"frequency": 2.0, "r_T": 0.25}},
            {"id": "R2", "class": "ET.Basic.Resistor"}
        ],
        "connections": [["F.p", "R1.p"], ["F.n", "R1.n"], ["F.n", "G1.p"], ["V1.p", "P.IN"], ["V1.n", "G1.p"], ["P.OUT", "R2.p"], ["R2.n", "G1.p"]]
    }));
    r.advance(0.49, false).unwrap();
    assert!((output(&mut r, &rep, "F", "v") - 5.0).abs() < 0.01);
    assert!(output(&mut r, &rep, "P", "U").abs() < 0.01);
    r.advance(0.51, false).unwrap();
    assert!((output(&mut r, &rep, "F", "v") + 5.0).abs() < 0.01);
    assert!((output(&mut r, &rep, "P", "U") - 5.0).abs() < 0.01);
    r.advance(0.62, false).unwrap();
    assert!((output(&mut r, &rep, "P", "U") - 5.0).abs() < 0.01);
    r.advance(0.63, false).unwrap();
    assert!(output(&mut r, &rep, "P", "U").abs() < 0.01);
    assert!((output(&mut r, &rep, "P", "T_on") - 0.125).abs() < 1e-12);
}

/// Perfil {0, 1, 2} s × {0, 10, 0} V com repetição: 5 V em 0,5 s e em 2,5 s.
#[test]
fn gerador_de_perfil_repetido() {
    let (mut r, rep) = start(json!({
        "components": [
            {"id": "F", "class": "ET.Source.WaveformGenerator02", "params": {"waveForm": 5.0, "repeat": 1.0},
             "options": {"profile_x": "{0, 1, 2}", "profile_y": "{0, 10, 0}"}},
            {"id": "R1", "class": "ET.Basic.Resistor"},
            {"id": "G1", "class": "ET.Source.Ground"}
        ],
        "connections": [["F.S", "R1.p"], ["R1.n", "G1.p"]]
    }));
    r.advance(0.5, false).unwrap();
    assert!((output(&mut r, &rep, "F", "v") - 5.0).abs() < 1e-3);
    r.advance(2.5, false).unwrap();
    assert!((output(&mut r, &rep, "F", "v") - 5.0).abs() < 1e-3);
}

/// Fonte DC a partir de 230 V AC: 12 V na carga depois de alguns períodos;
/// sem a entrada, a saída cai.
#[test]
fn fonte_dc_a_partir_da_rede() {
    let (mut r, rep) = start(json!({
        "components": [
            {"id": "L1", "class": "ET.Source.L1"},
            {"id": "N", "class": "ET.Source.N"},
            {"id": "U", "class": "ET.Source.AC_DC_Transformer"},
            {"id": "RL", "class": "ET.Basic.Resistor", "params": {"R": 12.0}},
            {"id": "G1", "class": "ET.Source.Ground"}
        ],
        "connections": [["L1.L", "U.L1"], ["U.L2", "N.N"], ["U.LP", "RL.p"], ["RL.n", "U.LM"], ["U.LM", "G1.p"]],
        "observe": [{"component": "RL", "output": "v"}]
    }));
    r.advance(0.2, false).unwrap();
    let v = output(&mut r, &rep, "RL", "v");
    assert!((v - 12.0 * 12.0 / 12.1).abs() < 1e-3, "{v}");
    r.set_param(param(&r, &rep, "L1", "rmsVoltage"), 0.0).unwrap();
    r.advance(0.4, false).unwrap();
    assert!(output(&mut r, &rep, "RL", "v").abs() < 1e-6);
}

/// Transformador 600:200 com k = 0,9 e secundário aberto: u2 ≈ 0,3·u1.
#[test]
fn transformador_com_secundario_aberto() {
    let (mut r, rep) = start(json!({
        "components": [
            {"id": "A", "class": "ET.Source.AC_PowerSource", "params": {"amplitude": 100.0}},
            {"id": "T", "class": "ET.Basic.Transformer"},
            {"id": "R2", "class": "ET.Basic.Resistor", "params": {"R": 1e7}},
            {"id": "G1", "class": "ET.Source.Ground"}
        ],
        "connections": [["A.p", "T.p1"], ["A.n", "T.n1"], ["A.n", "G1.p"], ["T.p2", "R2.p"], ["T.n2", "R2.n"], ["T.n2", "G1.p"]],
        "observe": [{"component": "T", "output": "v2"}],
        "options": {"outputInterval": 1e-4}
    }));
    r.advance(0.2, false).unwrap();
    let rows = rows(&r);
    let peak = rows.iter().filter(|x| x[0] > 0.1).map(|x| x[1].abs()).fold(0.0, f64::max);
    assert!((peak - 30.0).abs() < 0.3, "pico {peak}");
    let _ = comp(&rep, "T");
}

/// Pessoa entre 230 V e o terra (mão e pé): 1000 Ω, 230 mA; perigo máximo.
#[test]
fn pessoa_entre_a_rede_e_o_terra() {
    let (mut r, rep) = start(json!({
        "components": [
            {"id": "V1", "class": "ET.Source.IndependentVoltageSource", "params": {"v": 230.0}},
            {"id": "G1", "class": "ET.Source.Ground"},
            {"id": "H", "class": "ET.Group.Human", "params": {"use_AC_limits": 0.0}}
        ],
        "connections": [["V1.p", "H.AL"], ["V1.n", "H.LR"], ["V1.n", "G1.p"]]
    }));
    r.advance(0.5, false).unwrap();
    assert!((output(&mut r, &rep, "H", "i") - 0.23).abs() < 1e-6);
    assert_eq!(output(&mut r, &rep, "H", "color"), 3.0);
}

/// NTC de Steinhart-Hart a 22 °C, sem carga: 5359,9 Ω (21.11).
#[test]
fn ntc_a_22_graus() {
    let (mut r, rep) = start(json!({
        "components": [
            {"id": "V1", "class": "ET.Source.IndependentVoltageSource", "params": {"v": 0.01}},
            {"id": "G1", "class": "ET.Source.Ground"},
            {"id": "T", "class": "ET.Basic.ResistorNTC2"}
        ],
        "connections": [["V1.p", "T.p"], ["V1.n", "T.n"], ["V1.n", "G1.p"]]
    }));
    r.advance(0.1, false).unwrap();
    assert!((output(&mut r, &rep, "T", "R") / 5359.9 - 1.0).abs() < 2e-5);
}
