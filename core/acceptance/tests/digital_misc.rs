//! Técnica digital fora do núcleo mínimo (17.1): somadores, registradores de
//! deslocamento, chave hexadecimal e mostradores de 7 segmentos.

use serde_json::{Value, json};
use sf_acceptance::{comp, output, param, start};
use sf_assembly::Report;
use sf_system::Runner;

fn volts(r: &mut Runner, rep: &Report, id: &str) -> Vec<f64> {
    r.port_values_now(comp(rep, id)).0
}

/// Fontes de tensão `V…` com o negativo no terra, mais os componentes dados.
fn with_sources(sources: &[(&str, f64)], mut components: Vec<Value>, mut connections: Vec<Value>) -> Value {
    components.push(json!({"id": "G1", "class": "ET.Source.Ground"}));
    for (id, v) in sources {
        components.push(json!({"id": id, "class": "ET.Source.IndependentVoltageSource", "params": {"v": v}}));
        connections.push(json!([format!("{id}.n"), "G1.p"]));
    }
    json!({"components": components, "connections": connections})
}

fn high(v: f64) -> bool {
    (v - 5.0).abs() < 1e-6
}

#[test]
fn somadores() {
    let (mut r, rep) = start(with_sources(
        &[("V5", 5.0)],
        vec![
            json!({"id": "H", "class": "Digital.Electric_IO.HalfAdder"}),
            json!({"id": "F", "class": "Digital.Electric_IO.FullAdder"}),
            json!({"id": "A4", "class": "Digital.Electric_IO.BinaryFullAdder_4Bit"}),
        ],
        vec![
            json!(["V5.p", "H.A"]),
            json!(["V5.p", "H.B"]),
            json!(["V5.p", "F.A"]),
            json!(["V5.p", "F.B"]),
            json!(["V5.p", "F.CI"]),
            // 5 + 11 + 1 = 17: S = 0001, CO = 1.
            json!(["V5.p", "A4.CI"]),
            json!(["V5.p", "A4.P0"]),
            json!(["V5.p", "A4.P2"]),
            json!(["V5.p", "A4.Q0"]),
            json!(["V5.p", "A4.Q1"]),
            json!(["V5.p", "A4.Q3"]),
        ],
    ));
    r.advance(0.01, false).unwrap();
    let h = volts(&mut r, &rep, "H");
    assert!(!high(h[2]) && high(h[3]), "meio somador {h:?}");
    let f = volts(&mut r, &rep, "F");
    assert!(high(f[3]) && high(f[4]), "somador completo {f:?}");
    let a = volts(&mut r, &rep, "A4");
    let bits: Vec<bool> = a[9..14].iter().map(|&v| high(v)).collect();
    assert_eq!(bits, [true, false, false, false, true], "{a:?}");
}

/// Uma borda de subida no relógio `V_C`.
fn clock(r: &mut Runner, c: usize, t: &mut f64) {
    for u in [5.0, 0.0] {
        r.set_param(c, u).unwrap();
        *t += 0.001;
        r.advance(*t, false).unwrap();
    }
}

#[test]
fn registrador_serie_paralelo() {
    let (mut r, rep) = start(with_sources(
        &[("VC", 0.0), ("VD", 5.0), ("VR", 0.0)],
        vec![json!({"id": "U", "class": "Digital.Electric_IO.ShiftRegister_SIPO_8Bit"})],
        vec![json!(["VC.p", "U.C"]), json!(["VD.p", "U.I0"]), json!(["VR.p", "U.R"])],
    ));
    let (c, d, reset) = (param(&r, &rep, "VC", "v"), param(&r, &rep, "VD", "v"), param(&r, &rep, "VR", "v"));
    let mut t = 0.0;
    r.advance(0.001, false).unwrap();
    t += 0.001;
    // 1, 1, 0 entram em série: 0b110.
    clock(&mut r, c, &mut t);
    clock(&mut r, c, &mut t);
    r.set_param(d, 0.0).unwrap();
    t += 0.001;
    r.advance(t, false).unwrap();
    clock(&mut r, c, &mut t);
    assert_eq!(output(&mut r, &rep, "U", "byte"), 6.0);
    let q = volts(&mut r, &rep, "U");
    assert!(!high(q[3]) && high(q[4]) && high(q[5]) && !high(q[6]), "{q:?}");
    // R zera sem esperar o relógio.
    r.set_param(reset, 5.0).unwrap();
    t += 0.001;
    r.advance(t, false).unwrap();
    assert_eq!(output(&mut r, &rep, "U", "byte"), 0.0);
}

#[test]
fn registrador_paralelo_serie() {
    let (mut r, rep) = start(with_sources(
        &[("VC", 0.0), ("VM", 5.0), ("V5", 5.0)],
        vec![json!({"id": "U", "class": "Digital.Electric_IO.ShiftRegister_PISO_8Bit"})],
        vec![json!(["VC.p", "U.C"]), json!(["VM.p", "U.M"]), json!(["V5.p", "U.I0"]), json!(["V5.p", "U.I6"])],
    ));
    let (c, m) = (param(&r, &rep, "VC", "v"), param(&r, &rep, "VM", "v"));
    let mut t = 0.001;
    r.advance(t, false).unwrap();
    clock(&mut r, c, &mut t);
    assert_eq!(output(&mut r, &rep, "U", "byte"), 65.0);
    r.set_param(m, 0.0).unwrap();
    t += 0.001;
    r.advance(t, false).unwrap();
    // Saída série Q7 (porta 11): 0 (bit 7), 1 (bit 6 deslocado), …, 1 (bit 0).
    let mut serial = vec![high(volts(&mut r, &rep, "U")[11])];
    for _ in 0..7 {
        clock(&mut r, c, &mut t);
        serial.push(high(volts(&mut r, &rep, "U")[11]));
    }
    assert_eq!(serial, [false, true, false, false, false, false, false, true]);
}

#[test]
fn chave_hexadecimal_e_mostradores() {
    let (mut r, rep) = start(with_sources(
        &[("VB", 0.0)],
        vec![
            json!({"id": "S", "class": "Digital.Electric_IO.HEX_switch", "params": {"byte": 12.0}}),
            json!({"id": "D5", "class": "Digital.Electric_IO.SevenSegmentDisplay5Pins"}),
            json!({"id": "D10", "class": "Digital.Electric_IO.SevenSegmentDisplay"}),
        ],
        vec![
            json!(["S.Q0", "D5.I0"]),
            json!(["S.Q1", "D5.I1"]),
            json!(["S.Q2", "D5.I2"]),
            json!(["S.Q3", "D5.I3"]),
            json!(["VB.p", "D5.BCD"]),
            // Dez pinos por segmento: só b e c (o "1").
            json!(["S.Q2", "D10.B"]),
            json!(["S.Q2", "D10.C"]),
        ],
    ));
    r.advance(0.01, false).unwrap();
    let q = volts(&mut r, &rep, "S");
    assert!(!high(q[0]) && !high(q[1]) && high(q[2]) && high(q[3]), "{q:?}");
    let seg = |r: &mut Runner, id: &str| ["a", "b", "c", "d", "e", "f", "g"].map(|s| output(r, &rep, id, s) == 1.0);
    // 12 em hexadecimal: "C" (a, d, e, f).
    assert_eq!(seg(&mut r, "D5"), [true, false, false, true, true, true, false]);
    assert_eq!(seg(&mut r, "D10"), [false, true, true, false, false, false, false]);
    assert_eq!(output(&mut r, &rep, "D10", "initP"), 1.0);
    // Com BCD alto, 12 apaga o mostrador de 5 pinos.
    r.set_param(param(&r, &rep, "VB", "v"), 5.0).unwrap();
    r.advance(0.02, false).unwrap();
    assert_eq!(output(&mut r, &rep, "D5", "initP"), 0.0);
    // 3 pela chave: "3" (a, b, c, d, g).
    r.set_param(param(&r, &rep, "S", "byte"), 3.0).unwrap();
    r.advance(0.03, false).unwrap();
    assert_eq!(seg(&mut r, "D5"), [true, true, true, true, false, false, true]);
}
