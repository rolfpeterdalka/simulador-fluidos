//! Modelos de falha (11.1): cada falha muda a física do próprio modelo e o
//! reparo (11.3) é voltar `error_mode` a 0 durante a simulação.

use serde_json::{Value, json};
use sf_acceptance::{comp, output, param, start};
use sf_models::electric::relay::{OFF, ON};
use sf_system::Runner;

/// Fonte de tensão `V1` com o negativo no terra, ligada a dois conectores de `X`.
fn across(class: &str, ports: [&str; 2], v: f64, params: Value) -> Value {
    json!({
        "components": [
            {"id": "V1", "class": "ET.Source.IndependentVoltageSource", "params": {"v": v}},
            {"id": "G1", "class": "ET.Source.Ground"},
            {"id": "X", "class": class, "params": params}
        ],
        "connections": [["V1.p", format!("X.{}", ports[0])], ["V1.n", format!("X.{}", ports[1])], ["V1.n", "G1.p"]]
    })
}

/// Corrente que entra em X pelo primeiro conector.
fn current(r: &mut Runner, rep: &sf_assembly::Report) -> f64 {
    r.port_values_now(comp(rep, "X")).1[0]
}

fn repair(r: &mut Runner, rep: &sf_assembly::Report, id: &str) {
    r.set_param(param(r, rep, id, "error_mode"), 0.0).unwrap();
}

#[test]
fn resistor_com_resistencia_errada_e_interrompido_volta_ao_normal_no_reparo() {
    let (mut r, rep) = start(across("ET.Basic.Resistor", ["p", "n"], 10.0, json!({"R": 1000.0, "error_mode": 1, "R_err": 100.0})));
    r.advance(0.01, false).unwrap();
    assert!((current(&mut r, &rep) - 0.1).abs() < 1e-6);
    r.set_param(param(&r, &rep, "X", "error_mode"), 2.0).unwrap();
    r.advance(0.02, false).unwrap();
    assert!(current(&mut r, &rep).abs() < 1e-9);
    repair(&mut r, &rep, "X");
    r.advance(0.03, false).unwrap();
    assert!((current(&mut r, &rep) - 0.01).abs() < 1e-6);
}

#[test]
fn potenciometro_com_posicao_errada_divide_pela_posicao_de_falha() {
    let (mut r, rep) = start(json!({
        "components": [
            {"id": "V1", "class": "ET.Source.IndependentVoltageSource", "params": {"v": 10.0}},
            {"id": "G1", "class": "ET.Source.Ground"},
            {"id": "X", "class": "ET.Basic.Potentiometer", "params": {"position": 0.2, "error_mode": 2, "pos_err": 0.5}},
            {"id": "RL", "class": "ET.Basic.Resistor", "params": {"R": 1e9}}
        ],
        "connections": [["V1.p", "X.p"], ["V1.n", "X.n"], ["V1.n", "G1.p"], ["X.d", "RL.p"], ["RL.n", "G1.p"]]
    }));
    r.advance(0.01, false).unwrap();
    let wiper = r.port_values_now(comp(&rep, "RL")).0[0];
    assert!((wiper - 5.0).abs() < 1e-3, "{wiper}");
    // O símbolo continua mostrando a posição ajustada.
    assert!((output(&mut r, &rep, "X", "PIC_x") - 0.2).abs() < 1e-12);
    repair(&mut r, &rep, "X");
    r.advance(0.02, false).unwrap();
    let wiper = r.port_values_now(comp(&rep, "RL")).0[0];
    assert!((wiper - 8.0).abs() < 1e-3, "{wiper}");
}

#[test]
fn fusivel_queimado_abre_sem_mostrar_disparo_e_mau_contato_soma_750_ohm() {
    let (mut r, rep) = start(across("ET.Protection.Fuse", ["p", "n"], 1.0, json!({"error_mode": 1})));
    r.advance(0.01, false).unwrap();
    assert!(current(&mut r, &rep).abs() < 1e-9);
    assert_eq!(output(&mut r, &rep, "X", "tripped"), 0.0);
    r.set_param(param(&r, &rep, "X", "error_mode"), 2.0).unwrap();
    r.advance(0.02, false).unwrap();
    // 1 V sobre 0,01 Ω + 750 Ω (mais a resistência interna da fonte).
    assert!((current(&mut r, &rep) - 1.0 / 750.011).abs() < 1e-8, "{}", current(&mut r, &rep));
}

#[test]
fn fonte_com_tensao_errada_e_fonte_de_corrente_com_corrente_errada() {
    let (mut r, rep) = start(json!({
        "components": [
            {"id": "V1", "class": "ET.Source.IndependentVoltageSource", "params": {"v": 24.0, "error_mode": 1, "U_err": 12.0}},
            {"id": "G1", "class": "ET.Source.Ground"},
            {"id": "X", "class": "ET.Basic.Resistor", "params": {"R": 100.0}},
            {"id": "P1", "class": "ET.Source.LineOrPotential", "params": {"pot": 24.0, "error_mode": 1, "U_err": 5.0}},
            {"id": "R2", "class": "ET.Basic.Resistor", "params": {"R": 100.0}},
            {"id": "I1", "class": "ET.Source.IndependentCurrentSource", "params": {"i": 1.0, "error_mode": 1, "I_err": 0.01}},
            {"id": "R3", "class": "ET.Basic.Resistor", "params": {"R": 100.0}}
        ],
        "connections": [
            ["V1.p", "X.p"], ["V1.n", "X.n"], ["V1.n", "G1.p"],
            ["P1.A", "R2.p"], ["R2.n", "G1.p"],
            ["I1.p", "R3.p"], ["I1.n", "R3.n"], ["R3.n", "G1.p"]
        ]
    }));
    r.advance(0.01, false).unwrap();
    assert!((current(&mut r, &rep) - 0.12).abs() < 1e-5);
    assert!((r.port_values_now(comp(&rep, "R2")).1[0] - 0.05).abs() < 1e-5);
    assert!((r.port_values_now(comp(&rep, "R3")).0[0] - 1.0).abs() < 1e-3);
    repair(&mut r, &rep, "V1");
    repair(&mut r, &rep, "P1");
    repair(&mut r, &rep, "I1");
    r.advance(0.02, false).unwrap();
    assert!((current(&mut r, &rep) - 0.24).abs() < 1e-5);
    assert!((r.port_values_now(comp(&rep, "R2")).1[0] - 0.24).abs() < 1e-5);
    assert!((r.port_values_now(comp(&rep, "R3")).0[0] - 100.0).abs() < 0.1);
}

/// Bobina de relé a 24 V com a falha `case`: (modo, contatos acionados, corrente) depois de 50 ms.
fn coil(case: f64) -> (f64, f64, f64) {
    let (mut r, rep) = start(json!({
        "components": [
            {"id": "V1", "class": "ET.Source.IndependentVoltageSource", "params": {"v": 24.0}},
            {"id": "G1", "class": "ET.Source.Ground"},
            {"id": "X", "class": "ET.Relay.RelayCoil", "params": {"error_mode": case, "R_err": 1.0}},
            {"id": "S1", "class": "ET.Switch.MakeSwitch"}
        ],
        "connections": [["V1.p", "X.A1"], ["V1.n", "X.A2"], ["V1.n", "G1.p"], ["X.S", "S1.S"]]
    }));
    r.advance(0.05, false).unwrap();
    (output(&mut r, &rep, "X", "mode"), output(&mut r, &rep, "S1", "mode"), current(&mut r, &rep))
}

#[test]
fn bobina_de_rele_danificada_em_curto_acionada_e_que_nao_comuta() {
    // Sem falha: atraca, contato acionado, 62,5 mA.
    let (mode, act, i) = coil(0.0);
    assert_eq!((mode, act), (ON, 1.0));
    assert!((i - 0.0625).abs() < 1e-6);
    // 1 bobina danificada: aberta, não atraca.
    let (mode, act, i) = coil(1.0);
    assert_eq!((mode, act), (OFF, 0.0));
    assert!(i.abs() < 1e-9);
    // 5 curto na bobina: 24 A pela resistência de falha, não atraca.
    let (mode, act, i) = coil(5.0);
    assert_eq!((mode, act), (OFF, 0.0));
    assert!((i - 24.0).abs() < 0.1, "{i}");
    // 3 não comuta: a bobina atraca, os contatos não.
    assert_eq!(&[coil(3.0).0, coil(3.0).1], &[ON, 0.0]);
}

#[test]
fn rele_acionado_permanentemente_e_que_nao_desaciona_o_contato() {
    let run = |case: f64| {
        let (mut r, rep) = start(json!({
            "components": [
                {"id": "V1", "class": "ET.Source.IndependentVoltageSource", "params": {"v": 0.0}},
                {"id": "G1", "class": "ET.Source.Ground"},
                {"id": "X", "class": "ET.Relay.RelayCoil", "params": {"error_mode": case}},
                {"id": "S1", "class": "ET.Switch.MakeSwitch"}
            ],
            "connections": [["V1.p", "X.A1"], ["V1.n", "X.A2"], ["V1.n", "G1.p"], ["X.S", "S1.S"]]
        }));
        let v = param(&r, &rep, "V1", "v");
        let mut seen = Vec::new();
        for (t, volts) in [(0.05, 0.0), (0.1, 24.0), (0.2, 0.0)] {
            r.set_param(v, volts).unwrap();
            r.advance(t + 0.05, false).unwrap();
            seen.push(output(&mut r, &rep, "S1", "mode"));
        }
        // Reparado sem tensão, solta.
        repair(&mut r, &rep, "X");
        r.advance(0.4, false).unwrap();
        seen.push(output(&mut r, &rep, "S1", "mode"));
        seen
    };
    assert_eq!(run(0.0), [0.0, 1.0, 0.0, 0.0]);
    assert_eq!(run(2.0), [1.0, 1.0, 1.0, 0.0]);
    assert_eq!(run(4.0), [0.0, 1.0, 1.0, 0.0]);
}

#[test]
fn chave_manual_em_curto_conduz_solta_e_interrompida_nao_conduz_acionada() {
    let run = |case: f64, actuated: f64| {
        let (mut r, rep) = start(json!({
            "components": [
                {"id": "V1", "class": "ET.Source.IndependentVoltageSource", "params": {"v": 10.0}},
                {"id": "G1", "class": "ET.Source.Ground"},
                {"id": "X", "class": "ET.Switch.MakeSwitchManualDetent", "params": {"error_mode": case, "actuated": actuated}},
                {"id": "RL", "class": "ET.Basic.Resistor", "params": {"R": 100.0}}
            ],
            "connections": [["V1.p", "X.A"], ["X.B", "RL.p"], ["RL.n", "V1.n"], ["V1.n", "G1.p"]]
        }));
        r.advance(0.01, false).unwrap();
        r.port_values_now(comp(&rep, "RL")).1[0]
    };
    assert!(run(0.0, 0.0).abs() < 1e-9);
    assert!((run(1.0, 0.0) - 0.1).abs() < 1e-5);
    assert!(run(2.0, 1.0).abs() < 1e-9);
}

#[test]
fn lampada_queimada_em_curto_com_mau_contato_e_corrente_residual() {
    let lamp = |case: f64| {
        let (mut r, rep) = start(across("ET.Sensor.UniversalLamp2", ["p", "n"], 230.0, json!({"error_mode": case, "Rs_err": 1000.0})));
        r.advance(1.0, false).unwrap();
        let (_, f) = r.port_values_now(comp(&rep, "X"));
        (output(&mut r, &rep, "X", "brightness"), f[0], f[1])
    };
    // Sem falha: 50 W a 230 V, acesa; entra por p o que sai por n.
    let (b, ip, in_) = lamp(0.0);
    assert!(b > 0.999 && (ip - 50.0 / 230.0).abs() < 1e-4 && (ip + in_).abs() < 1e-12);
    // 1 filamento queimado: apagada, sem corrente.
    let (b, ip, _) = lamp(1.0);
    assert!(b == 0.0 && ip.abs() < 1e-9);
    // 3 curto: 230 V em 1 mΩ; a fonte para a simulação por curto-circuito (16.1).
    let (mut r, _) = start(across("ET.Sensor.UniversalLamp2", ["p", "n"], 230.0, json!({"error_mode": 3})));
    assert!(r.advance(1.0, false).is_err());
    // 5 mau contato (1 kΩ em série): bem mais fraca.
    let (b, ip, _) = lamp(5.0);
    assert!(b < 0.3 && ip < 0.2, "{b} {ip}");
    // 6 corrente residual: 230 A de p para a terra pelo condutor de proteção (1 Ω).
    let (b, ip, in_) = lamp(6.0);
    assert!(b > 0.99 && (ip + in_ - 230.0).abs() < 1.0, "{ip} {in_}");
}

// ---------------------------------------------------------------- fluidos

/// q_nN de falha dos componentes pneumáticos entupidos (10 l/min) em kg/s.
const CLOG: f64 = 10.0 / 46405.0;
/// 1 l/min em m³/s.
const LPM: f64 = 1.0 / 60_000.0;

/// Fonte de 6 bar, X entre `ports` e, na saída, manômetro e silenciador:
/// pressão relativa na saída depois de 1 s.
fn pneu_outlet(class: &str, ports: [&str; 2], params: Value) -> f64 {
    let (mut r, rep) = start(json!({
        "components": [
            {"id": "S1", "class": "Pneu.Supply.AirSupply"},
            {"id": "X", "class": class, "params": params},
            {"id": "M1", "class": "Pneu.Sensor.Manometer"},
            {"id": "V1", "class": "Pneu.Supply.Silencer"}
        ],
        "connections": [["S1.A", format!("X.{}", ports[0])], [format!("X.{}", ports[1]), "M1.A"], [format!("X.{}", ports[1]), "V1.A"]]
    }));
    r.advance(1.0, false).unwrap();
    output(&mut r, &rep, "M1", "p")
}

/// Fonte de 6 bar descarregando por um silenciador: pressão relativa.
fn pneu_vent(params: Value) -> f64 {
    let (mut r, rep) = start(json!({
        "components": [
            {"id": "S1", "class": "Pneu.Supply.AirSupply"},
            {"id": "X", "class": "Pneu.Supply.Silencer", "params": params},
            {"id": "M1", "class": "Pneu.Sensor.Manometer"}
        ],
        "connections": [["S1.A", "X.A"], ["S1.A", "M1.A"]]
    }));
    r.advance(1.0, false).unwrap();
    output(&mut r, &rep, "M1", "p")
}

fn same(a: f64, b: f64) -> bool {
    (a - b).abs() <= 1e-6 * b.abs().max(1.0)
}

#[test]
fn entupidos_usam_o_q_nn_de_falha_filtro_linha_silenciador_e_unidade() {
    let filter = |p: Value| pneu_outlet("Pneu.Supply.AirFilter", ["A", "B"], p);
    let (normal, clogged) = (filter(json!({})), filter(json!({"error_mode": 1})));
    assert!(same(clogged, filter(json!({"qNN": CLOG}))), "{clogged}");
    assert!(clogged < 0.2 * normal, "{clogged} {normal}");

    let line = |p: Value| pneu_outlet("Pneu.Supply.LongLine", ["A", "B"], p);
    let reference = line(json!({"model-type": 1, "qNN": CLOG}));
    assert!(same(line(json!({"model-type": 1, "error_mode": 1})), reference));
    // Linha ideal com falha configurada: quase ideal intacta; entupida, a resistência de falha.
    assert!(same(line(json!({"error_mode": 1})), reference));
    let (ideal, near) = (line(json!({})), line(json!({"error_mode": 0})));
    assert!((ideal - near).abs() < 2e-3 * ideal, "{ideal} {near}");

    let unit = |p: Value| pneu_outlet("Pneu.Supply.AirServiceUnit01", ["C1", "C2"], p);
    assert!(same(unit(json!({"error_mode": 1})), unit(json!({"qNN_f": CLOG}))));

    let (open, blocked) = (pneu_vent(json!({})), pneu_vent(json!({"error_mode": 1})));
    assert!(same(blocked, pneu_vent(json!({"qNN": CLOG}))), "{blocked}");
    assert!(blocked > open, "{blocked} {open}");

    // Reparo durante a simulação: volta ao filtro intacto.
    let (mut r, rep) = start(json!({
        "components": [
            {"id": "S1", "class": "Pneu.Supply.AirSupply"},
            {"id": "X", "class": "Pneu.Supply.AirFilter", "params": {"error_mode": 1}},
            {"id": "M1", "class": "Pneu.Sensor.Manometer"},
            {"id": "V1", "class": "Pneu.Supply.Silencer"}
        ],
        "connections": [["S1.A", "X.A"], ["X.B", "M1.A"], ["X.B", "V1.A"]]
    }));
    r.advance(1.0, false).unwrap();
    assert!(same(output(&mut r, &rep, "M1", "p"), clogged));
    repair(&mut r, &rep, "X");
    r.advance(2.0, false).unwrap();
    assert!((output(&mut r, &rep, "M1", "p") - normal).abs() < 1e-4 * normal);
}

#[test]
fn manometro_com_escala_linear() {
    let (mut r, rep) = start(json!({
        "components": [
            {"id": "S1", "class": "Pneu.Supply.AirSupply"},
            {"id": "M1", "class": "Pneu.Sensor.Manometer", "params": {"error_mode": 1, "slope_err": 1.5}}
        ],
        "connections": [["S1.A", "M1.A"]]
    }));
    r.advance(1.0, false).unwrap();
    // 1,5 · 6 bar + 5 bar (offset_err padrão, 0,5 MPa).
    assert!((output(&mut r, &rep, "M1", "p") - 14e5).abs() < 100.0);
    repair(&mut r, &rep, "M1");
    r.advance(1.1, false).unwrap();
    assert!((output(&mut r, &rep, "M1", "p") - 6e5).abs() < 100.0);
}

/// Válvula pneumática com mola à esquerda e acionamento manual com trava à
/// direita, alimentada em C1, com manômetros nos conectores dados.
fn pneu_valve(class: &str, boxes: Value, params: Value, gauges: &[&str]) -> (Runner, sf_assembly::Report) {
    let mut components = vec![
        json!({"id": "S1", "class": "Pneu.Supply.AirSupply"}),
        json!({"id": "V1", "class": class, "params": params, "config": {"boxes": boxes, "left": {"spring": true}, "right": {"manual": "detent"}}}),
    ];
    let mut connections = vec![json!(["S1.A", "V1.C1"])];
    for g in gauges {
        components.push(json!({"id": format!("M{g}"), "class": "Pneu.Sensor.Manometer"}));
        connections.push(json!([format!("V1.{g}"), format!("M{g}.A")]));
    }
    start(json!({"components": components, "connections": connections}))
}

fn gauge(r: &mut Runner, rep: &sf_assembly::Report, port: &str) -> f64 {
    output(r, rep, &format!("M{port}"), "p")
}

#[test]
fn valvula_3_2_com_vazamento_entre_1_e_3() {
    let boxes = json!([[["C2", "C3"]], [["C1", "C2"]]]);
    let (mut r, rep) = pneu_valve("Pneu.DirectionalValve.ThreePins", boxes.clone(), json!({}), &["C2", "C3"]);
    r.advance(1.0, false).unwrap();
    assert!(gauge(&mut r, &rep, "C3").abs() < 1.0);
    let (mut r, rep) = pneu_valve("Pneu.DirectionalValve.ThreePins", boxes, json!({"error_mode": 2}), &["C2", "C3"]);
    r.advance(1.0, false).unwrap();
    assert!((gauge(&mut r, &rep, "C3") - 6e5).abs() < 1e3, "{}", gauge(&mut r, &rep, "C3"));
    assert!((gauge(&mut r, &rep, "C2") - 6e5).abs() < 1e3);
}

#[test]
fn valvula_5_2_bloqueada_e_pressurizada_na_posicao_intermediaria() {
    let boxes = json!([[["C1", "C4"], ["C2", "C3"]], [["C1", "C2"], ["C4", "C5"]]]);
    let (mut r, rep) = pneu_valve("Pneu.DirectionalValve.FivePins", boxes.clone(), json!({"error_mode": 1}), &["C2", "C4"]);
    r.advance(0.5, false).unwrap();
    r.set_param(param(&r, &rep, "V1", "handR"), 1.0).unwrap();
    r.advance(1.0, false).unwrap();
    // O carretel desenhado comuta; os caminhos continuam os da posição inicial.
    assert_eq!(output(&mut r, &rep, "V1", "PIC_x"), 1.0);
    assert!(gauge(&mut r, &rep, "C2").abs() < 1e3);
    assert!((gauge(&mut r, &rep, "C4") - 6e5).abs() < 1e3);
    repair(&mut r, &rep, "V1");
    r.advance(2.0, false).unwrap();
    assert!((gauge(&mut r, &rep, "C2") - 6e5).abs() < 1e3);
    assert!(gauge(&mut r, &rep, "C4").abs() < 1e3);

    // Pressurizado em posição intermediária: todos os conectores ligados entre si.
    let (mut r, rep) = pneu_valve("Pneu.DirectionalValve.FivePins", boxes, json!({"error_mode": 2}), &["C2", "C4"]);
    r.advance(1.0, false).unwrap();
    let (p2, p4) = (gauge(&mut r, &rep, "C2"), gauge(&mut r, &rep, "C4"));
    assert!(p2 > 1e4 && p4 < 5e5 && (p2 - p4).abs() < 1e-6 * p4, "{p2} {p4}");
}

/// Cilindro pneumático padrão com a fonte em `supply`, o outro conector
/// num silenciador e manômetros em A e B.
fn pneu_cylinder(params: Value, supply: &str, other: &str) -> (Runner, sf_assembly::Report) {
    start(json!({
        "components": [
            {"id": "S1", "class": "Pneu.Supply.AirSupply"},
            {"id": "Z1", "class": "Pneu.Actuator.CYL_CONF", "params": params},
            {"id": "MA", "class": "Pneu.Sensor.Manometer"},
            {"id": "MB", "class": "Pneu.Sensor.Manometer"},
            {"id": "V1", "class": "Pneu.Supply.Silencer"}
        ],
        "connections": [["S1.A", format!("Z1.{supply}")], [format!("Z1.{other}"), "V1.A"], ["Z1.A", "MA.A"], ["Z1.B", "MB.A"]]
    }))
}

#[test]
fn cilindro_pneumatico_com_vazamentos_e_atrito_elevado() {
    // GLeak_err padrão: 1 l/(min.bar).
    let g = 1.0 / 46405.0 / 1e5;
    let leak = |case: f64, supply: &str, other: &str| {
        let (mut r, rep) = pneu_cylinder(json!({"error_mode": case}), supply, other);
        r.advance(1.0, false).unwrap();
        let f = r.port_values_now(comp(&rep, "Z1")).1;
        (f, output(&mut r, &rep, "MA", "p"), output(&mut r, &rep, "MB", "p"))
    };
    let (f, _, _) = leak(0.0, "A", "B");
    assert!(f[0].abs() < 1e-8, "{f:?}");
    // 1 interno, de A para B.
    let (f, pa, pb) = leak(1.0, "A", "B");
    assert!((f[0] - g * (pa - pb)).abs() < 1e-3 * g * pa, "{f:?} {pa} {pb}");
    // 2 da câmara A para a atmosfera.
    let (f, pa, _) = leak(2.0, "A", "B");
    assert!((f[0] - g * pa).abs() < 1e-3 * g * pa, "{f:?} {pa}");
    // 3 da câmara B para a atmosfera, com a fonte em B.
    let (f, _, pb) = leak(3.0, "B", "A");
    assert!((f[1] - g * pb).abs() < 1e-3 * g * pb, "{f:?} {pb}");

    // 4 atrito elevado: 10⁴ N·s/m somados limitam a velocidade a F/F_v < 0,019 m/s.
    let (mut r, rep) = pneu_cylinder(json!({"error_mode": 4}), "A", "B");
    r.advance(1.0, false).unwrap();
    let x = output(&mut r, &rep, "Z1", "x");
    assert!(x > 0.0 && x < 0.019, "{x}");
    repair(&mut r, &rep, "Z1");
    r.advance(2.0, false).unwrap();
    assert!((output(&mut r, &rep, "Z1", "x") - 0.2).abs() < 1e-9);
}

/// Fonte de vazão `q` (até `p0`), X entre `ports` e o tanque: pressão na
/// entrada, queda em X e vazão em X pelo primeiro conector do modelo.
fn hyd_through(class: &str, ports: [&str; 2], q: f64, p0: f64, params: Value) -> (f64, f64, f64) {
    let (mut r, rep) = start(json!({
        "components": [
            {"id": "S1", "class": "Hyd.Supply.SimpleFlowSource", "params": {"q0": q, "p0": p0}},
            {"id": "X", "class": class, "params": params},
            {"id": "T1", "class": "Hyd.Supply.Tank"},
            {"id": "M1", "class": "Hyd.Sensor.Manometer"},
            {"id": "M2", "class": "Hyd.Sensor.Manometer"}
        ],
        "connections": [
            ["S1.A", format!("X.{}", ports[0])], ["M1.A", format!("X.{}", ports[0])],
            [format!("X.{}", ports[1]), "T1.A"], ["M2.A", format!("X.{}", ports[1])]
        ]
    }));
    r.advance(1.0, false).unwrap();
    let (p1, p2) = (output(&mut r, &rep, "M1", "p"), output(&mut r, &rep, "M2", "p"));
    (p1, p1 - p2, r.port_values_now(comp(&rep, "X")).1[0])
}

#[test]
fn tubo_entupido_vira_resistencia_simples_com_o_valor_de_falha() {
    use sf_models::hydraulic::restriction::BAR_MIN2_L2;
    let drop = |class: &str, params: Value| hyd_through(class, ["A", "B"], LPM, 2e7, params).1;
    // 38,4 bar·min²/l² a 1 l/min: 38,4 bar, nos três modelos.
    for (class, params) in [
        ("Hyd.Supply.StraightPipeSimple", json!({"error_mode": 1})),
        ("Hyd.Supply.StraightPipe", json!({"error_mode": 1})),
        ("Hyd.Supply.StraightPipe", json!({"model-type": 2, "error_mode": 1})),
    ] {
        let p = drop(class, params.clone());
        assert!((p - 38.4e5).abs() < 1e-4 * 38.4e5, "{class} {params}: {p}");
    }
    // Tubo ideal com falha configurada, intacto: queda desprezível.
    let p = drop("Hyd.Supply.StraightPipe", json!({"error_mode": 0}));
    assert!(p.abs() < 50.0, "{p}");
    let p = drop("Hyd.Supply.StraightPipeSimple", json!({"error_mode": 1, "rT_err": 10.0 * BAR_MIN2_L2}));
    assert!((p - 10e5).abs() < 1e-4 * 10e5, "{p}");
}

#[test]
fn valvula_de_fechamento_girada_sempre_aberta_e_sempre_fechada() {
    let inlet = |params: Value| hyd_through("Hyd.FlowValve.ShutoffValve", ["A", "B"], 2.0 * LPM, 2e7, params).0;
    // Aberta: 0,1 bar·min²/l² a 2 l/min = 0,4 bar; fechada: a fonte chega a p0.
    let open = inlet(json!({}));
    assert!((open - 0.4e5).abs() < 100.0, "{open}");
    assert!(inlet(json!({"error_mode": 1})) > 0.99 * 2e7);
    assert!((inlet(json!({"error_mode": 1, "level": 0.0})) - open).abs() < 100.0);
    assert!((inlet(json!({"error_mode": 2, "level": 0.0})) - open).abs() < 100.0);
    assert!(inlet(json!({"error_mode": 3})) > 0.99 * 2e7);
}

/// Cilindro hidráulico padrão avançando pela fonte simples, B no tanque.
fn hyd_cylinder(params: Value) -> (Runner, sf_assembly::Report) {
    start(json!({
        "components": [
            {"id": "S1", "class": "Hyd.Supply.SimpleFlowSource"},
            {"id": "Z1", "class": "Hyd.Actuator.CYL_CONF", "params": params},
            {"id": "T1", "class": "Hyd.Supply.Tank"},
            {"id": "MA", "class": "Hyd.Sensor.Manometer"},
            {"id": "MB", "class": "Hyd.Sensor.Manometer"}
        ],
        "connections": [["S1.A", "Z1.A"], ["MA.A", "Z1.A"], ["Z1.B", "T1.A"], ["MB.A", "Z1.B"]]
    }))
}

#[test]
fn cilindro_hidraulico_com_vazamento_interno_e_atrito_elevado() {
    // GLeak_err padrão: 0,035 l/(min.bar).
    let g = 0.035 * LPM / 1e5;
    let (mut r, rep) = hyd_cylinder(json!({"error_mode": 1}));
    r.advance(4.0, false).unwrap();
    assert!((output(&mut r, &rep, "Z1", "x") - 0.2).abs() < 1e-9);
    let q = r.port_values_now(comp(&rep, "Z1")).1[0];
    let (pa, pb) = (output(&mut r, &rep, "MA", "p"), output(&mut r, &rep, "MB", "p"));
    assert!((q - g * (pa - pb)).abs() < 1e-3 * q, "{q} {pa} {pb}");
    // A fonte de 2 l/min não chega aos 6 MPa: o vazamento leva a vazão a 57 bar.
    assert!(pa < 0.97 * 6e6, "{pa}");
    repair(&mut r, &rep, "Z1");
    r.advance(5.0, false).unwrap();
    assert!(r.port_values_now(comp(&rep, "Z1")).1[0].abs() < 1e-9);
    assert!(output(&mut r, &rep, "MA", "p") > 0.99 * 6e6);

    // 2 atrito elevado: a fonte chega a p0 e a velocidade cai.
    let speed = |params: Value| {
        let (mut r, rep) = hyd_cylinder(params);
        r.advance(0.6, false).unwrap();
        output(&mut r, &rep, "Z1", "v")
    };
    let (normal, slow) = (speed(json!({})), speed(json!({"error_mode": 2})));
    assert!((normal - 0.1658).abs() < 1e-3, "{normal}");
    assert!(slow > 0.0 && slow < 0.8 * normal, "{slow}");
}

#[test]
fn valvula_4_2_hidraulica_com_todas_as_vias_ligadas_na_posicao_2() {
    let (mut r, rep) = start(json!({
        "components": [
            {"id": "S1", "class": "Hyd.Supply.SimpleFlowSource"},
            {"id": "T1", "class": "Hyd.Supply.Tank"},
            {"id": "Z1", "class": "Hyd.Actuator.CYL_CONF"},
            {"id": "V1", "class": "Hyd.DirectionalValve.FourPins", "params": {"error_mode": 2}, "config": {
                "boxes": [[["C1", "C4"], ["C2", "C3"]], [["C1", "C2"], ["C4", "C3"]]],
                "left": {"spring": true},
                "right": {"manual": "detent"}
            }}
        ],
        "connections": [["S1.A", "V1.C1"], ["V1.C2", "Z1.A"], ["V1.C4", "Z1.B"], ["V1.C3", "T1.A"]]
    }));
    r.set_param(param(&r, &rep, "V1", "handR"), 1.0).unwrap();
    r.advance(3.0, false).unwrap();
    // Na posição 2 tudo vai ao tanque: o cilindro quase não sai do lugar.
    let x = output(&mut r, &rep, "Z1", "x");
    assert!(x < 0.02, "{x}");
    repair(&mut r, &rep, "V1");
    r.advance(6.0, false).unwrap();
    assert!((output(&mut r, &rep, "Z1", "x") - 0.2).abs() < 1e-9);
}

#[test]
fn valvula_de_alivio_com_escala_linear() {
    let inlet = |params: Value| hyd_through("Hyd.PressureValve.PressureReliefValve01", ["P", "T"], 2.0 * LPM, 2e7, params).1;
    // Queda em que x·k_max·√Δp dá 2 l/min, com x = (Δp − p0)/dpEnd (15.7).
    let expected = |p0: f64| {
        let (r, q, range) = (0.17 * sf_models::hydraulic::restriction::BAR_MIN2_L2, 2.0 * LPM, 3.8e6);
        let (mut lo, mut hi) = (p0, p0 + range);
        for _ in 0..200 {
            let mid = 0.5 * (lo + hi);
            if ((mid - p0) / range).min(1.0) * (mid / r).sqrt() < q { lo = mid } else { hi = mid }
        }
        lo
    };
    let (normal, scaled) = (inlet(json!({})), inlet(json!({"error_mode": 1})));
    // Abre em 3 MPa; com a escala padrão (0,5 e 0), em 1,5 MPa, com a mesma faixa.
    assert!((normal - expected(3e6)).abs() < 1e3, "{normal} {}", expected(3e6));
    assert!((scaled - expected(1.5e6)).abs() < 1e3, "{scaled} {}", expected(1.5e6));
}

#[test]
fn reguladora_de_fluxo_com_compensador_sem_funcao() {
    let through = |params: Value| hyd_through("Hyd.FlowValve.FlowControlValve2Way01", ["P", "A"], 2.0 * LPM, 6e6, params);
    // Compensada: 1 l/min, e a fonte segura o resto perto de p0.
    let (p, _, q) = through(json!({}));
    assert!((q - LPM).abs() < 0.05 * LPM, "{q}");
    assert!(p > 0.9 * 6e6, "{p}");
    // Sem compensador: estrangulador fixo, passa toda a vazão da fonte.
    let (p, _, q) = through(json!({"error_mode": 1}));
    assert!((q - 2.0 * LPM).abs() < 0.01 * LPM, "{q}");
    assert!(p < 0.6 * 6e6, "{p}");
}

#[test]
fn reguladora_unidirecional_com_retencao_sempre_fechada_e_sempre_aberta() {
    let inlet = |ports: [&str; 2], params: Value| hyd_through("Hyd.FlowValve.ThrottleCheckValve", ports, 2.0 * LPM, 2e7, params).0;
    // Sentido estrangulado (A para B) com 10 %: com a retenção sempre aberta, passa livre.
    let throttled = inlet(["A", "B"], json!({"level": 0.1}));
    let open = inlet(["A", "B"], json!({"level": 0.1, "error_mode": 2}));
    assert!(open < 0.1 * throttled, "{open} {throttled}");
    // Sentido livre (B para A): com a retenção sempre fechada, só o estrangulador.
    let free = inlet(["B", "A"], json!({"level": 0.1}));
    let closed = inlet(["B", "A"], json!({"level": 0.1, "error_mode": 1}));
    assert!((closed - throttled).abs() < 1e-3 * throttled, "{closed} {throttled}");
    assert!(free < 0.1 * closed, "{free} {closed}");
}

/// Fio da linha elétrica com falha (11.1): 10 V → X (A–B) → R1 de 100 Ω → terra.
#[test]
fn fio_interrompido_com_resistencia_errada_e_em_curto_para_terra() {
    let (mut r, rep) = start(json!({
        "components": [
            {"id": "V1", "class": "ET.Source.IndependentVoltageSource", "params": {"v": 10.0}},
            {"id": "G1", "class": "ET.Source.Ground"},
            {"id": "X", "class": "ET.Basic.Wire", "params": {"error_mode": 1}},
            {"id": "R1", "class": "ET.Basic.Resistor", "params": {"R": 100.0}}
        ],
        "connections": [["V1.p", "X.A"], ["X.B", "R1.p"], ["R1.n", "G1.p"], ["V1.n", "G1.p"]]
    }));
    r.advance(0.01, false).unwrap();
    assert!(current(&mut r, &rep).abs() < 1e-9);
    r.set_param(param(&r, &rep, "X", "error_mode"), 2.0).unwrap();
    r.advance(0.02, false).unwrap();
    assert!((current(&mut r, &rep) - 0.05).abs() < 1e-6);
    repair(&mut r, &rep, "X");
    r.advance(0.03, false).unwrap();
    assert!((current(&mut r, &rep) - 0.1).abs() < 1e-5);
    // Curto para terra na ponta A: a fonte para a simulação por curto-circuito (16.1).
    r.set_param(param(&r, &rep, "X", "error_mode"), 3.0).unwrap();
    let err = r.advance(0.04, false).unwrap_err();
    assert!(format!("{err:?}").contains("V1: curto-circuito"), "{err:?}");
}
