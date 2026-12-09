//! Aceitação da pneumática (21.1, 21.2, 21.4 e 21.5), com circuitos montados
//! pela descrição JSON e as classes do catálogo.

use serde_json::{Value, json};
use sf_acceptance::{changed_at, comp, first_above, output, param, rows, start};
use sf_assembly::Report;
use sf_system::{Runner, Stop};

// ---------------------------------------------------------------- 21.1

#[test]
fn fonte_de_1_g_por_s_mostra_menos_1_g_por_s_no_conector() {
    let (mut r, rep) = start(json!({
        "components": [{"id": "S1", "class": "Pneu.Supply.AirSupply", "params": {"qNom": 1e-3}}],
        "options": {"verification": true}
    }));
    assert_eq!(rep.open_ports, ["S1.A"]);
    r.advance(0.05, false).unwrap();
    let (_, f) = r.port_values_now(comp(&rep, "S1"));
    // Fluxo positivo para dentro do componente: a fonte entrega −1 g/s.
    assert!((f[0] + 1e-3).abs() < 1e-12, "{f:?}");
    // −46,405 l/min com o fator de 3.2.
    assert!((f[0] * 1e3 * 46.405 + 46.405).abs() < 1e-9);
}

#[test]
fn sete_bar_absolutos_com_atmosfera_de_1000_hpa_sao_6_bar() {
    let (mut r, rep) = start(json!({
        "components": [
            {"id": "S1", "class": "Pneu.Supply.AirSupply"},
            {"id": "M1", "class": "Pneu.Sensor.Manometer"}
        ],
        "connections": [["S1.A", "M1.A"]],
        "options": {"verification": true, "atmosphericPressure": 1e5}
    }));
    r.advance(0.2, false).unwrap();
    let (e, _) = r.port_values_now(comp(&rep, "M1"));
    assert!((e[0] - 7e5).abs() < 1e-3, "{e:?}");
    assert!((output(&mut r, &rep, "M1", "p") - 6e5).abs() < 1e-3);
}

// ---------------------------------------------------------------- 21.2

const DPDT: f64 = 8_442_720.0;
const TAU: f64 = 1e4 / DPDT;

/// Fonte de 2 MPa e 0,1 g/s ligada a um bujão; `vol` é o volume da fonte.
fn pressure_build_up(vol: Option<f64>, interval: f64) -> (Runner, Report) {
    let mut params = json!({"pNom": 2e6, "qNom": 1e-4});
    if let Some(v) = vol {
        params["vol"] = json!(v);
    }
    start(json!({
        "components": [
            {"id": "S1", "class": "Pneu.Supply.AirSupply", "params": params},
            {"id": "P1", "class": "Pneu.Supply.BlindPlug"}
        ],
        "connections": [["S1.A", "P1.A"]],
        "observe": [{"component": "S1", "output": "p"}],
        "options": {"verification": true, "outputInterval": interval}
    }))
}

/// Instante em que p passa de `level`, prolongando a rampa da última
/// amostra abaixo dele (a rampa é exata enquanto a vazão é máxima).
fn crossing(rows: &[Vec<f64>], level: f64, slope: f64) -> f64 {
    let k = rows.iter().rposition(|r| r[1] < level).unwrap();
    rows[k][0] + (level - rows[k][1]) / slope
}

#[test]
fn formacao_de_pressao_pneumatica() {
    let (mut r, rep) = pressure_build_up(Some(1e-6), 1e-4);
    assert!(rep.open_ports.is_empty());
    r.advance(0.5, false).unwrap();
    let rows = rows(&r);
    let at = |t: f64| rows.iter().min_by(|a, b| (a[0] - t).abs().total_cmp(&(b[0] - t).abs())).unwrap()[1];

    // Rampa com a vazão máxima: dp/dt = R·T0/V·ṁ = 8 442 720 Pa/s.
    assert!((at(0.1) - 0.1 * DPDT).abs() < 1.0, "{}", at(0.1));
    assert!(((at(0.2) - at(0.1)) / 0.1 - DPDT).abs() < 10.0);

    // 1,99 MPa em 0,2357 s.
    let t199 = crossing(&rows, 1.99e6, DPDT);
    assert!((t199 - 1.99e6 / DPDT).abs() < 1e-6, "{t199}");
    assert!((t199 - 0.2357).abs() < 5e-5);

    // Constante de tempo final de 1,18 ms.
    let (t1, t2) = (t199 + 1e-3, t199 + 3e-3);
    let tau = (t2 - t1) / ((2e6 - at(t1)) / (2e6 - at(t2))).ln();
    assert!((tau - TAU).abs() < 2e-6, "τ = {tau}");
    assert!((tau - 1.18e-3).abs() < 5e-6);

    // 2 MPa (exibido com duas casas em MPa) em 0,237 s.
    assert!(at(0.237) >= 1.995e6, "{}", at(0.237));

    // Depois fica em 2 MPa (± 1 kPa) com vazão nula.
    for row in rows.iter().filter(|row| row[0] >= 0.25) {
        assert!((row[1] - 2e6).abs() < 1e3, "t = {}: {}", row[0], row[1]);
    }
    let (_, f) = r.port_values_now(comp(&rep, "S1"));
    assert!(f[0].abs() < 1e-9, "{f:?}");
}

#[test]
fn formacao_de_pressao_com_o_volume_padrao_da_fonte() {
    let (mut r, _) = pressure_build_up(None, 1e-2);
    r.advance(24.0, false).unwrap();
    let rows = rows(&r);
    let t199 = crossing(&rows, 1.99e6, DPDT / 100.0);
    assert!((t199 - 23.57).abs() < 5e-3, "{t199}");
}

// ---------------------------------------------------------------- 21.4

fn cylinder(params: Value, supply_to: Option<&str>) -> (Runner, Report) {
    let mut components = vec![json!({"id": "Z1", "class": "Pneu.Actuator.CYL_CONF", "params": params})];
    let mut connections = Vec::new();
    if let Some(port) = supply_to {
        components.push(json!({"id": "S1", "class": "Pneu.Supply.AirSupply"}));
        connections.push(json!(["S1.A", format!("Z1.{port}")]));
    }
    start(json!({
        "components": components,
        "connections": connections,
        "observe": [{"component": "Z1", "output": "x"}, {"component": "Z1", "output": "v"}, {"component": "Z1", "output": "F"}],
        "options": {"verification": true}
    }))
}

#[test]
fn cilindro_padrao_areas_e_forca_de_avanco_a_6_bar() {
    let (mut r, rep) = cylinder(json!({}), Some("A"));
    r.advance(1.0, false).unwrap();
    assert!((output(&mut r, &rep, "Z1", "x") - 0.2).abs() < 1e-12);
    let f = output(&mut r, &rep, "Z1", "F");
    assert!((f - 188.5).abs() < 0.05, "{f}");
    assert!((f / 6e5 - 3.1416e-4).abs() < 1e-8, "área {}", f / 6e5);
}

#[test]
fn cilindro_padrao_forca_de_recuo_a_6_bar() {
    let (mut r, rep) = cylinder(json!({}), Some("B"));
    r.advance(1.0, false).unwrap();
    assert_eq!(output(&mut r, &rep, "Z1", "x"), 0.0);
    let f = output(&mut r, &rep, "Z1", "F");
    assert!((f + 158.3).abs() < 0.05, "{f}");
    assert!((-f / 6e5 - 2.6389e-4).abs() < 1e-8, "área anular {}", -f / 6e5);
}

#[test]
fn batente_zera_a_velocidade_e_registra_mudanca_de_estado() {
    let (mut r, rep) = cylinder(json!({}), Some("A"));
    let t = match r.run_until_state_change(2.0).unwrap() {
        Stop::StateChanged { t } => t,
        s => panic!("{s:?}"),
    };
    assert!(t > 0.01 && t < 1.0, "{t}");
    assert_eq!(output(&mut r, &rep, "Z1", "x"), 0.2);
    assert_eq!(output(&mut r, &rep, "Z1", "v"), 0.0);
    // Antes do batente a haste andava para a frente.
    let rows = rows(&r);
    let before = rows.iter().rev().find(|row| row[0] < t).unwrap();
    assert!(before[2] > 0.1, "{before:?}");
}

#[test]
fn aderencia_sem_deriva_abaixo_do_atrito_estatico() {
    // Câmaras na atmosfera: limiar de aderência 0,1·F_stat = 1,2 N.
    let (mut r, _) = cylinder(json!({"xStart": 0.1, "use_F_const": 1, "F_extern_const": 1.0}), None);
    r.advance(10.0, false).unwrap();
    for row in rows(&r) {
        assert!((row[1] - 0.1).abs() < 1e-6, "t = {}: x = {}", row[0], row[1]);
    }
    // Acima do limiar o êmbolo desliza até o batente.
    let (mut r, rep) = cylinder(json!({"xStart": 0.1, "use_F_const": 1, "F_extern_const": 2.0}), None);
    r.advance(10.0, false).unwrap();
    assert_eq!(output(&mut r, &rep, "Z1", "x"), 0.0);
}

// ---------------------------------------------------------------- 21.5

/// Válvula 5/2: mola à esquerda (caixa 0, normal), solenoide à direita
/// (caixa 1), alimentado por uma fonte de tensão comandada.
fn five_two(valve_params: Value, right: Value) -> (Runner, Report) {
    let mut connections = json!([["U1.a", "Y1.A"], ["Y1.B", "GND.a"], ["U1.b", "GND.a"]]);
    if right["solenoid"] == json!(true) {
        connections.as_array_mut().unwrap().push(json!(["Y1.E", "V1.ER"]));
    }
    start(json!({
        "components": [
            {"id": "U1", "class": "Generic.EffortSource", "params": {"E": 0}},
            {"id": "GND", "class": "Generic.FixedEffort"},
            {"id": "Y1", "class": "ET.Relay.ValveSolenoid"},
            {"id": "V1", "class": "Pneu.DirectionalValve.FivePins", "params": valve_params, "config": {
                "boxes": [[["C1", "C4"], ["C2", "C3"]], [["C1", "C2"], ["C4", "C5"]]],
                "left": {"spring": true},
                "right": right
            }}
        ],
        "connections": connections,
        "observe": [{"component": "V1", "output": "PIC_x"}, {"component": "V1", "output": "posNo"}],
        "options": {"verification": true, "outputInterval": 1e-3}
    }))
}

#[test]
fn valvula_5_2_com_solenoide_e_retorno_por_mola() {
    let (mut r, rep) = five_two(json!({}), json!({"solenoid": true}));
    assert_eq!(rep.open_ports.len(), 5);
    let e = param(&r, &rep, "U1", "E");
    r.advance(1.0, false).unwrap();
    r.set_param(e, 24.0).unwrap();
    assert!((changed_at(&mut r, 1.5) - 1.0).abs() < 1e-12);
    r.advance(2.0, false).unwrap();
    r.set_param(e, 0.0).unwrap();
    assert!((changed_at(&mut r, 2.5) - 2.0).abs() < 1e-12);
    r.advance(2.5, false).unwrap();

    for row in rows(&r) {
        let (t, x, pos) = (row[0], row[1], row[2]);
        let expected = if t <= 1.0 {
            0.0
        } else if t <= 1.02 {
            (t - 1.0) / 0.02
        } else if t <= 2.0 {
            1.0
        } else if t <= 2.03 {
            1.0 - (t - 2.0) / 0.03
        } else {
            0.0
        };
        assert!((x - expected).abs() < 1e-9, "t = {t}: PIC_x = {x}, esperado {expected}");
        assert_eq!(pos, x.round() + 1.0);
    }
    // Só duas mudanças de estado: 1,000 s e 2,000 s.
    let (mut r2, _) = five_two(json!({}), json!({"solenoid": true}));
    r2.advance(1.0, false).unwrap();
    r2.set_param(e, 24.0).unwrap();
    assert!((changed_at(&mut r2, 3.0) - 1.0).abs() < 1e-12);
    assert_eq!(r2.run_until_state_change(1.9).unwrap(), Stop::Reached);
}

#[test]
fn mola_mais_fraca_que_a_forca_minima_nao_retorna() {
    let (mut r, rep) = five_two(json!({"F_spring": 10.0}), json!({"solenoid": true}));
    let e = param(&r, &rep, "U1", "E");
    r.advance(0.1, false).unwrap();
    r.set_param(e, 24.0).unwrap();
    r.advance(0.5, false).unwrap();
    r.set_param(e, 0.0).unwrap();
    r.advance(1.0, false).unwrap();
    assert_eq!(output(&mut r, &rep, "V1", "PIC_x"), 1.0);
    assert_eq!(output(&mut r, &rep, "V1", "posNo"), 2.0);
}

#[test]
fn acionamento_manual_com_trava_alterna_e_mantem() {
    let (mut r, rep) = five_two(json!({}), json!({"manual": "detent"}));
    let hand = param(&r, &rep, "V1", "handR");
    // Clique: trava acionada.
    r.set_param(hand, 1.0).unwrap();
    r.advance(1.0, false).unwrap();
    assert_eq!(output(&mut r, &rep, "V1", "PIC_x"), 1.0);
    // Novo clique: destrava e a mola devolve.
    r.set_param(hand, 0.0).unwrap();
    r.advance(2.0, false).unwrap();
    assert_eq!(output(&mut r, &rep, "V1", "PIC_x"), 0.0);
}

// ---------------------------------------------------------------- 14.9

/// Fonte, linha longa e manômetro na outra ponta: pressão relativa no fim da linha.
fn long_line(params: Value) -> Vec<Vec<f64>> {
    let (mut r, _) = start(json!({
        "components": [
            {"id": "S1", "class": "Pneu.Supply.AirSupply"},
            {"id": "L1", "class": "Pneu.Supply.LongLine", "params": params},
            {"id": "M1", "class": "Pneu.Sensor.Manometer"}
        ],
        "connections": [["S1.A", "L1.A"], ["L1.B", "M1.A"]],
        "observe": [{"component": "M1", "output": "p"}],
        "options": {"verification": true, "outputInterval": 1e-4}
    }));
    r.advance(1.0, false).unwrap();
    rows(&r)
}

#[test]
fn linha_longa_ideal_resistencia_e_empirica() {
    let ideal = first_above(&long_line(json!({})), 1, 5.9e5);
    let simple = long_line(json!({"model-type": 1, "qNN": 50.0 / 46405.0}));
    let long = long_line(json!({"model-type": 2, "L": 5.0, "d": 0.004}));
    let longer = long_line(json!({"model-type": 2, "L": 20.0, "d": 0.004}));
    // Todas chegam aos 6 bar; a resistência e o volume do tubo atrasam.
    for rows in [&simple, &long, &longer] {
        assert!((rows.last().unwrap()[1] - 6e5).abs() < 100.0, "{}", rows.last().unwrap()[1]);
    }
    let (t_simple, t_long, t_longer) = (first_above(&simple, 1, 5.9e5), first_above(&long, 1, 5.9e5), first_above(&longer, 1, 5.9e5));
    assert!(ideal < t_simple, "{ideal} {t_simple}");
    assert!(ideal < t_long && t_long < t_longer, "{ideal} {t_long} {t_longer}");
}
