//! Aceitação dos instrumentos fora do núcleo mínimo (16.8).

use serde_json::{Value, json};
use sf_acceptance::{output, param, rows, start};

const L_10_OHM: f64 = 10.0 / (2.0 * std::f64::consts::PI * 50.0);

fn close(got: f64, want: f64, rel: f64, what: &str) {
    assert!((got - want).abs() <= rel * want.abs().max(1e-9), "{what}: {got} (esperado {want})");
}

/// Rede de 100 V de pico, 50 Hz, com carga R = 10 Ω e X_L = 10 Ω pelo instrumento W.
fn rl_load(class: &str) -> Value {
    json!({
        "components": [
            {"id": "A", "class": "ET.Source.AC_PowerSource", "params": {"amplitude": 100.0}},
            {"id": "W", "class": class},
            {"id": "R", "class": "ET.Basic.Resistor", "params": {"R": 10.0}},
            {"id": "L", "class": "ET.Basic.Inductor", "params": {"L": L_10_OHM}},
            {"id": "G", "class": "ET.Source.Ground"}
        ],
        "connections": [["A.p", "W.I1"], ["W.I2", "R.p"], ["R.n", "L.p"], ["L.n", "A.n"], ["A.n", "G.p"], ["W.U1", "W.I2"], ["W.U2", "A.n"]]
    })
}

/// Carga RL: I = 5 A, P = 250 W, S = 353,6 VA, Q = 250 var, cos φ = 0,707.
#[test]
fn watimetro_com_carga_indutiva() {
    let (mut r, rep) = start(rl_load("ET.Sensor.WattMeter"));
    r.advance(1.0, false).unwrap();
    let o = |n: &str, r: &mut _| output(r, &rep, "W", n);
    close(o("P", &mut r), 250.0, 5e-3, "P");
    close(o("S", &mut r), 250.0 * 2f64.sqrt(), 5e-3, "S");
    close(o("Q", &mut r), 250.0, 1e-2, "Q");
    close(o("cos_phi", &mut r), 0.5f64.sqrt(), 5e-3, "cos φ");
    close(o("i_rms", &mut r), 5.0, 5e-3, "I");
    close(o("v_rms", &mut r), 50.0 * 2f64.sqrt(), 5e-3, "U");
    let (mut r, rep) = start(rl_load("ET.Sensor.PowerFactorMeter"));
    r.advance(1.0, false).unwrap();
    close(output(&mut r, &rep, "W", "cos_phi"), 0.5f64.sqrt(), 5e-3, "medidor de cos φ");
}

/// Alternador de 10 V por fase com carga em estrela de 10 Ω: 30 W, 1 A, 17,32 V de linha.
fn star_load(meter: &str, neutral: bool) -> Value {
    let mut conns: Vec<[&str; 2]> = vec![
        ["A.L1", "W.L1p"],
        ["A.L2", "W.L2p"],
        ["A.L3", "W.L3p"],
        ["W.L1n", "R1.p"],
        ["W.L2n", "R2.p"],
        ["W.L3n", "R3.p"],
        ["R1.n", "R2.n"],
        ["R2.n", "R3.n"],
        ["A.N", "G.p"],
    ];
    if neutral {
        match meter {
            "ET.Sensor.ThreePhaseEnergyMeter" => conns.extend([["A.N", "W.Np"], ["W.Nn", "R1.n"]]),
            _ => conns.extend([["A.N", "W.N"], ["A.N", "R1.n"]]),
        }
    }
    json!({
        "components": [
            {"id": "A", "class": "ET.Source.ThreePhaseAlternator", "params": {"stringVoltage": 10.0}},
            {"id": "W", "class": meter},
            {"id": "R1", "class": "ET.Basic.Resistor", "params": {"R": 10.0}},
            {"id": "R2", "class": "ET.Basic.Resistor", "params": {"R": 10.0}},
            {"id": "R3", "class": "ET.Basic.Resistor", "params": {"R": 10.0}},
            {"id": "G", "class": "ET.Source.Ground"}
        ],
        "connections": conns
    })
}

#[test]
fn watimetros_trifasicos() {
    for (class, neutral) in [("ET.Sensor.WattMeter3Lines", false), ("ET.Sensor.WattMeter3LinesB", false), ("ET.Sensor.WattMeter4Lines", true)] {
        let (mut r, rep) = start(star_load(class, neutral));
        r.advance(1.0, false).unwrap();
        close(output(&mut r, &rep, "W", "P"), 30.0, 5e-3, class);
        close(output(&mut r, &rep, "W", "S"), 30.0, 5e-3, class);
        close(output(&mut r, &rep, "W", "cos_phi"), 1.0, 5e-3, class);
        if !neutral {
            close(output(&mut r, &rep, "W", "U_23"), 10.0 * 3f64.sqrt(), 5e-3, class);
            close(output(&mut r, &rep, "W", "I_3"), 1.0, 5e-3, class);
        }
    }
}

/// 30 W por 2 s: 1/60 Wh.
#[test]
fn medidor_de_energia() {
    let (mut r, rep) = start(star_load("ET.Sensor.ThreePhaseEnergyMeter", true));
    r.advance(2.0, false).unwrap();
    close(output(&mut r, &rep, "W", "E"), 60.0 / 3600.0, 5e-3, "E");
}

/// 47 kΩ com 9 V e 47 kΩ em série; aberto, infinito.
#[test]
fn ohmimetro() {
    let (mut r, rep) = start(json!({
        "components": [
            {"id": "O", "class": "ET.Sensor.OhmMeter"},
            {"id": "R", "class": "ET.Basic.Resistor", "params": {"R": 47_000.0}},
            {"id": "O2", "class": "ET.Sensor.OhmMeter"}
        ],
        "connections": [["O.p", "R.p"], ["O.n", "R.n"]]
    }));
    r.advance(0.01, false).unwrap();
    close(output(&mut r, &rep, "O", "R"), 47_000.0, 1e-4, "R");
    assert!(output(&mut r, &rep, "O2", "R").is_infinite());
}

/// Cronômetro: botão inicia e para (0,5 s); S1 inicia e S2 para pela tensão; R zera.
#[test]
fn cronometro() {
    let (mut r, rep) = start(json!({
        "components": [
            {"id": "C", "class": "ET.Sensor.Stopwatch"},
            {"id": "U", "class": "ET.Source.IndependentVoltageSource", "params": {"v": 24.0}},
            {"id": "U1", "class": "ET.Source.IndependentVoltageSource", "params": {"v": 0.0}},
            {"id": "U2", "class": "ET.Source.IndependentVoltageSource", "params": {"v": 0.0}},
            {"id": "G", "class": "ET.Source.Ground"}
        ],
        "connections": [["U.p", "C.A"], ["U.n", "G.p"], ["C.B", "G.p"], ["U1.p", "C.S1"], ["U1.n", "G.p"], ["U2.p", "C.S2"], ["U2.n", "G.p"], ["C.R", "G.p"]]
    }));
    let man = param(&r, &rep, "C", "startOrStopWatchMan");
    let reset = param(&r, &rep, "C", "resetWatchMan");
    let (s1, s2) = (param(&r, &rep, "U1", "v"), param(&r, &rep, "U2", "v"));
    r.advance(0.1, false).unwrap();
    r.set_param(man, 1.0).unwrap();
    r.advance(0.2, false).unwrap();
    r.set_param(man, 0.0).unwrap();
    assert_eq!(output(&mut r, &rep, "C", "initP"), 1.0);
    r.advance(0.6, false).unwrap();
    r.set_param(man, 1.0).unwrap();
    r.advance(1.0, false).unwrap();
    close(output(&mut r, &rep, "C", "runtime"), 0.5, 1e-6, "botão");
    r.set_param(reset, 1.0).unwrap();
    r.advance(1.1, false).unwrap();
    assert_eq!(output(&mut r, &rep, "C", "runtime"), 0.0);
    r.set_param(s1, 24.0).unwrap();
    r.advance(1.35, false).unwrap();
    r.set_param(s2, 24.0).unwrap();
    r.advance(1.5, false).unwrap();
    close(output(&mut r, &rep, "C", "runtime"), 0.25, 1e-6, "entradas");
    assert_eq!(output(&mut r, &rep, "C", "initP"), 0.0);
}

/// Limiar de 30 bar (NA) fecha a lâmpada; janela de 30 a 40 bar abre acima de 40 bar.
#[test]
fn pressostato_automotivo() {
    let (mut r, rep) = start(json!({
        "components": [
            {"id": "P", "class": "ET.Sensor.PseudoPressureSwitch"},
            {"id": "U", "class": "ET.Source.IndependentVoltageSource", "params": {"v": 12.0}},
            {"id": "R", "class": "ET.Basic.Resistor", "params": {"R": 12.0}},
            {"id": "G", "class": "ET.Source.Ground"}
        ],
        "connections": [["U.p", "P.A"], ["P.B", "R.p"], ["R.n", "G.p"], ["U.n", "G.p"]]
    }));
    let (p, function) = (param(&r, &rep, "P", "p_in"), param(&r, &rep, "P", "switchingFunction"));
    r.advance(0.01, false).unwrap();
    assert_eq!(output(&mut r, &rep, "P", "mode"), 0.0);
    r.set_param(p, 3.5e6).unwrap();
    r.advance(0.02, false).unwrap();
    assert_eq!(output(&mut r, &rep, "P", "mode"), 1.0);
    close(output(&mut r, &rep, "R", "i"), 1.0, 1e-3, "corrente");
    r.set_param(p, 4.5e6).unwrap();
    r.advance(0.03, false).unwrap();
    assert_eq!(output(&mut r, &rep, "P", "mode"), 1.0);
    r.set_param(function, 2.0).unwrap();
    r.advance(0.04, false).unwrap();
    assert_eq!(output(&mut r, &rep, "P", "mode"), 0.0);
}

/// Batida: oscilação amortecida de 1 V de pico logo depois do clique.
#[test]
fn sensor_de_batida() {
    let (mut r, rep) = start(json!({
        "components": [
            {"id": "K", "class": "ET.Sensor.KnockSensor"},
            {"id": "R", "class": "ET.Basic.Resistor", "params": {"R": 1e6}},
            {"id": "G", "class": "ET.Source.Ground"}
        ],
        "connections": [["K.p", "R.p"], ["K.n", "R.n"], ["K.n", "G.p"]],
        "observe": [{"component": "K", "output": "v"}],
        "options": {"outputInterval": 1e-4}
    }));
    let knocked = param(&r, &rep, "K", "knocked");
    r.advance(0.01, false).unwrap();
    r.set_param(knocked, 1.0).unwrap();
    r.advance(0.02, false).unwrap();
    assert_eq!(output(&mut r, &rep, "K", "soundWavesLayer"), 1.0);
    r.advance(0.05, false).unwrap();
    assert_eq!(output(&mut r, &rep, "K", "soundWavesLayer"), 0.0);
    let peak = rows(&r).iter().map(|x| x[1].abs()).fold(0.0, f64::max);
    assert!(peak > 0.8 && peak < 1.0, "pico {peak}");
}
