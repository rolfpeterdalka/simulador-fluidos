//! Mecânica e animações (17.3, D136): junta rígida linear, componentes
//! rotacionais e módulos de esteira.

use serde_json::{Value, json};
use sf_acceptance::{output, param, start};
use sf_assembly::Report;
use sf_system::Runner;

fn circuit(components: Vec<Value>, wires: &[(&str, &str)]) -> (Runner, Report) {
    let mut all = vec![
        json!({"id": "G", "class": "ET.Source.Ground"}),
        json!({"id": "B24", "class": "ET.Source.Pot", "params": {"pot": 24.0}}),
        json!({"id": "B220", "class": "ET.Source.Pot", "params": {"pot": 220.0}}),
    ];
    all.extend(components);
    let pairs: Vec<Value> = wires.iter().map(|(a, b)| json!([a, b])).collect();
    start(json!({"components": all, "connections": pairs}))
}

fn with(id: &str, class: &str, params: Value) -> Value {
    json!({"id": id, "class": class, "params": params})
}

fn class(id: &str, class: &str) -> Value {
    json!({"id": id, "class": class})
}

fn set(r: &mut Runner, rep: &Report, id: &str, name: &str, v: f64) {
    let k = param(r, rep, id, name);
    r.set_param(k, v).unwrap();
}

fn click(r: &mut Runner, rep: &Report, id: &str, t: f64) {
    set(r, rep, id, "mouseDown", 1.0);
    r.advance(t, false).unwrap();
    set(r, rep, id, "mouseDown", 0.0);
}

#[test]
fn junta_rigida_acopla_dois_cilindros() {
    // Z1 alimentado; Z2 com as câmaras no tanque, levado pela junta.
    let comps = |reverse: f64, x2: f64| {
        vec![
            class("Z1", "Hyd.Actuator.CYL_CONF"),
            with("Z2", "Hyd.Actuator.CYL_CONF", json!({"xStart": x2})),
            with("J", "Mech.Translational.Components.RigidJoint1D", json!({"reverseActingDirection": reverse})),
            with("S", "Hyd.Supply.SimpleFlowSource", json!({"q0": 2.0 / 60_000.0})),
            class("T1", "Hyd.Supply.Tank"),
            class("T2", "Hyd.Supply.Tank"),
            class("T3", "Hyd.Supply.Tank"),
        ]
    };
    let wires = [("S.A", "Z1.A"), ("Z1.B", "T1.A"), ("Z2.A", "T2.A"), ("Z2.B", "T3.A"), ("Z1.M", "J.A"), ("J.B", "Z2.M")];
    let (mut r, rep) = circuit(comps(0.0, 0.0), &wires);
    r.advance(1.0, false).unwrap();
    let (x1, x2) = (output(&mut r, &rep, "Z1", "x"), output(&mut r, &rep, "Z2", "x"));
    assert!(x1 > 0.02, "avançou: {x1}");
    assert!((x1 - x2).abs() < 2e-4, "juntos: {x1} e {x2}");
    // Sentido invertido: Z2 começa avançado e recua o que Z1 avança.
    let (mut r, rep) = circuit(comps(1.0, 0.1), &wires);
    r.advance(1.0, false).unwrap();
    let (x1, x2) = (output(&mut r, &rep, "Z1", "x"), output(&mut r, &rep, "Z2", "x"));
    assert!(x1 > 0.02, "avançou: {x1}");
    assert!((x1 + x2 - 0.1).abs() < 2e-4, "opostos: {x1} e {x2}");
}

#[test]
fn flanges_giram_juntos() {
    // Motor de ímã permanente em A; em B, o eixo de um segundo motor sem alimentação.
    let comps = |reverse: f64| {
        vec![
            class("M1", "ET.Actuator.DC_Motor_PermanentMagnet"),
            class("M2", "ET.Actuator.DC_Motor_PermanentMagnet"),
            with("F", "Mech.RotationalComponent2Flanges", json!({"reverseRotationDirection": reverse})),
            class("W", "Mech.RotationalComponent"),
        ]
    };
    let wires = [("B220.A", "M1.LP"), ("M1.LM", "G.p"), ("M1.MR", "F.A"), ("F.B", "M2.MR"), ("M2.MRI", "W.A")];
    for (reverse, sign) in [(1.0, -1.0), (0.0, 1.0)] {
        let (mut r, rep) = circuit(comps(reverse), &wires);
        r.advance(3.0, false).unwrap();
        let (n1, n2) = (output(&mut r, &rep, "M1", "rpm"), output(&mut r, &rep, "M2", "rpm"));
        assert!(n1 > 100.0, "girando: {n1}");
        assert!((n2 - sign * n1).abs() < 0.01 * n1, "flange B: {n2} com A em {n1}");
    }
}

#[test]
fn esteira_simples_leva_a_peca_ao_fim() {
    // 24 V em QAI: 3000 1/min no motor, 0,025 m/s na esteira.
    let (mut r, rep) = circuit(vec![class("E", "Animations.ConveyorModule2")], &[("B24.A", "E.QAI")]);
    r.advance(0.5, false).unwrap();
    assert_eq!(output(&mut r, &rep, "E", "PIC_X_WP"), -1.0, "sem peça");
    click(&mut r, &rep, "E", 0.6);
    assert_eq!(output(&mut r, &rep, "E", "BG1_on"), 1.0, "peça no começo");
    r.advance(4.6, false).unwrap();
    let x = output(&mut r, &rep, "E", "x_wp");
    // A peça entra no clique, em 0,5 s.
    assert!((x - (0.02 + 0.025 * 4.1)).abs() < 1e-4, "posição {x}");
    assert_eq!(output(&mut r, &rep, "E", "BG1_on"), 0.0);
    r.advance(15.0, false).unwrap();
    assert!((output(&mut r, &rep, "E", "x_wp") - 0.30).abs() < 1e-9, "parada no fim");
    assert_eq!(output(&mut r, &rep, "E", "BG2_on"), 1.0);
    click(&mut r, &rep, "E", 15.1);
    r.advance(15.2, false).unwrap();
    assert_eq!(output(&mut r, &rep, "E", "PIC_X_WP"), -1.0, "retirada");
    assert_eq!(output(&mut r, &rep, "E", "BG2_on"), 0.0);
}

#[test]
fn separador_desvia_para_a_calha() {
    // Motor de 220 V no eixo MRI; MB energizado desvia a peça no separador.
    let comps = vec![class("M", "ET.Actuator.DC_Motor_PermanentMagnet"), class("E", "Animations.ConveyorModule")];
    let wires = [("B220.A", "M.LP"), ("M.LM", "G.p"), ("M.MR", "E.MRI"), ("B24.A", "E.MB")];
    let (mut r, rep) = circuit(comps, &wires);
    r.advance(0.5, false).unwrap();
    assert_eq!(output(&mut r, &rep, "E", "PIC_PHI_SEP"), 1.0, "separador girado");
    click(&mut r, &rep, "E", 0.6);
    r.advance(20.0, false).unwrap();
    assert_eq!(output(&mut r, &rep, "E", "BG3_on"), 1.0, "na calha");
    assert_eq!(output(&mut r, &rep, "E", "BG2_on"), 0.0);
    assert!((output(&mut r, &rep, "E", "PIC_Y_WP") - 1.0).abs() < 1e-9);
    assert!((output(&mut r, &rep, "E", "PIC_X_WP") - 0.5).abs() < 1e-3, "parada no separador");
}
