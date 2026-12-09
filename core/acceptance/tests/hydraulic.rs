//! Aceitação da hidráulica (21.3, 21.4 e 21.9), com circuitos montados pela
//! descrição JSON e as classes do catálogo.

use serde_json::json;
use sf_acceptance::{first_above, output, output_at, param, rows, start};
use sf_models::hydraulic::fluid::Walther;

// ---------------------------------------------------------------- 21.3

const Q0: f64 = 0.1 / 60_000.0;
const V_NODE: f64 = 1e-4;

fn pressure_build_up(bulk: f64) -> Vec<Vec<f64>> {
    let (mut r, rep) = start(json!({
        "components": [
            {"id": "S1", "class": "Hyd.Supply.SimpleFlowSource", "params": {"q0": Q0, "p0": 6e6}},
            {"id": "P1", "class": "Hyd.Supply.BlindPlug"}
        ],
        "connections": [["S1.A", "P1.A"]],
        "observe": [{"component": "S1", "output": "p"}],
        "options": {"verification": true, "outputInterval": 1e-4, "bulkModulus": bulk}
    }));
    assert!(rep.open_ports.is_empty());
    r.advance(0.35, false).unwrap();
    rows(&r)
}

#[test]
fn formacao_de_pressao_hidraulica() {
    let rows = pressure_build_up(1.4e9);
    let dpdt = 1.4e9 * Q0 / V_NODE;
    assert!((dpdt - 2.3333e7).abs() < 1e3);
    let at = |t: f64| rows.iter().min_by(|a, b| (a[0] - t).abs().total_cmp(&(b[0] - t).abs())).unwrap()[1];

    // Rampa com a vazão plena até o início da faixa de regulação (5,97 MPa).
    assert!(((at(0.2) - at(0.1)) / 0.1 - dpdt).abs() < 1.0, "{}", (at(0.2) - at(0.1)) / 0.1);
    assert!((at(0.1) - 0.1 * dpdt).abs() < 1.0, "{}", at(0.1));

    // 5,99 MPa em 0,2573 s (Modelo proposto: faixa de 0,5 %).
    let t599 = first_above(&rows, 1, 5.99e6);
    assert!((t599 - 0.2573).abs() < 5e-5, "{t599}");

    // Constante de tempo da regulação: faixa/(dp/dt) = 1,2857 ms.
    let (t1, t2) = (t599, t599 + 2e-3);
    let tau = (t2 - t1) / ((6e6 - at(t1)) / (6e6 - at(t2))).ln();
    assert!((tau - 3e4 / dpdt).abs() < 1e-5, "τ = {tau}");

    // Aproximação monotônica; 6,00 MPa exibidos (≥ 5,995 MPa) até 0,31 s.
    assert!(rows.windows(2).all(|w| w[1][1] >= w[0][1] - 1e-6));
    assert!(first_above(&rows, 1, 5.995e6) < 0.31);
    for row in rows.iter().filter(|row| row[0] >= 0.31) {
        assert!(row[1] >= 5.995e6 && row[1] <= 6e6 + 1.0, "t = {}: {}", row[0], row[1]);
    }
}

#[test]
fn formacao_de_pressao_com_modulo_maior() {
    let rows = pressure_build_up(1.8e9);
    let t599 = first_above(&rows, 1, 5.99e6);
    assert!((t599 - 0.2573 * 1.4 / 1.8).abs() < 5e-5, "{t599}");
}

// ---------------------------------------------------------------- 21.4

/// Cilindro hidráulico padrão com o grupo simplificado num conector e o
/// tanque no outro; manômetro no conector alimentado.
fn cylinder_force(supply_to: &str, tank_to: &str) -> f64 {
    let (mut r, rep) = start(json!({
        "components": [
            {"id": "Z1", "class": "Hyd.Actuator.CYL_CONF"},
            {"id": "S1", "class": "Hyd.Supply.SimpleFlowSource"},
            {"id": "T1", "class": "Hyd.Supply.Tank"},
            {"id": "M1", "class": "Hyd.Sensor.Manometer"}
        ],
        "connections": [["S1.A", format!("Z1.{supply_to}")], ["M1.A", format!("Z1.{supply_to}")], ["T1.A", format!("Z1.{tank_to}")]],
        "options": {"verification": true}
    }));
    r.advance(2.0, false).unwrap();
    let p = output(&mut r, &rep, "M1", "p");
    assert!((p - 6e6).abs() < 1e3, "{p}");
    let f = output(&mut r, &rep, "Z1", "F");
    // Força por pressão; a 6 MPa exatos.
    f / p * 6e6
}

#[test]
fn cilindro_hidraulico_padrao_areas_e_forcas_a_6_mpa() {
    let f = cylinder_force("A", "B");
    assert!((f - 1206.4).abs() < 0.05, "{f}");
    assert!((f / 6e6 - 2.0106e-4).abs() < 1e-8, "área {}", f / 6e6);
    let f = cylinder_force("B", "A");
    assert!((f + 735.1).abs() < 0.05, "{f}");
    assert!((-f / 6e6 - 1.2252e-4).abs() < 1e-8, "área anular {}", -f / 6e6);
}

/// Grupo simplificado de 2 l/min, válvula 4/2 com mola e trava manual
/// (C1 = P, C2 = A, C3 = T, C4 = B), tanque e cilindro padrão.
#[test]
fn avanco_e_recuo_com_valvula_4_2() {
    let (mut r, rep) = start(json!({
        "components": [
            {"id": "S1", "class": "Hyd.Supply.SimpleFlowSource"},
            {"id": "T1", "class": "Hyd.Supply.Tank"},
            {"id": "Z1", "class": "Hyd.Actuator.CYL_CONF"},
            {"id": "V1", "class": "Hyd.DirectionalValve.FourPins", "config": {
                "boxes": [[["C1", "C4"], ["C2", "C3"]], [["C1", "C2"], ["C4", "C3"]]],
                "left": {"spring": true},
                "right": {"manual": "detent"}
            }}
        ],
        "connections": [["S1.A", "V1.C1"], ["V1.C2", "Z1.A"], ["V1.C4", "Z1.B"], ["V1.C3", "T1.A"]],
        "observe": [{"component": "Z1", "output": "x"}, {"component": "Z1", "output": "v"}],
        "options": {"verification": true, "outputInterval": 1e-3}
    }));
    assert!(rep.open_ports.is_empty(), "{:?}", rep.open_ports);
    let hand = param(&r, &rep, "V1", "handR");
    let (q, x_max) = (2.0 / 60_000.0, 0.2);

    // Avanço: 0,1658 m/s, curso completo em 1,21 s ± 5 %.
    r.set_param(hand, 1.0).unwrap();
    r.advance(3.0, false).unwrap();
    let v_ex = output_at(&rows(&r), 2, 0.6);
    assert!((v_ex - q / 2.0106e-4).abs() < 2e-4 * v_ex, "v = {v_ex}");
    assert!((v_ex - 0.1658).abs() < 1e-4);
    let t_ex = first_above(&rows(&r), 1, x_max - 1e-9);
    assert!((t_ex - 1.21).abs() < 0.05 * 1.21, "{t_ex}");
    assert_eq!(output(&mut r, &rep, "Z1", "x"), x_max);
    assert_eq!(output(&mut r, &rep, "Z1", "v"), 0.0);

    // Recuo: 0,2721 m/s, 0,74 s ± 5 %.
    r.set_param(hand, 0.0).unwrap();
    r.advance(5.0, false).unwrap();
    let rows = rows(&r);
    let v_re = output_at(&rows, 2, 3.4);
    assert!((v_re + q / 1.2252e-4).abs() < 2e-4 * -v_re, "v = {v_re}");
    assert!((v_re + 0.2721).abs() < 1e-4);
    let back = rows.iter().position(|row| row[0] > 3.0 && row[1] <= 1e-9).unwrap();
    let t_re = rows[back][0] - 3.0;
    assert!((t_re - 0.74).abs() < 0.05 * 0.74, "{t_re}");
    assert_eq!(output(&mut r, &rep, "Z1", "x"), 0.0);
}

// ---------------------------------------------------------------- 21.9

#[test]
fn viscosidade_de_walther() {
    let w = Walther::page_default();
    assert!((w.a - 9.3932).abs() < 5e-4, "A = {}", w.a);
    assert!((w.b - 3.7107).abs() < 5e-4, "B = {}", w.b);
    assert!((w.nu(20.0) - 53.3).abs() < 0.05, "{}", w.nu(20.0));
    assert!((w.nu(40.0) - 22.0).abs() < 1e-9);
    assert!((w.nu(60.0) - 11.26).abs() < 0.005, "{}", w.nu(60.0));
}

// ---------------------------------------------------------------- 15.10

/// Fonte de vazão constante, tubo e tanque: a queda no tubo, pelos
/// manômetros das duas pontas.
fn pipe_drop(class: &str, q: f64, params: serde_json::Value) -> f64 {
    let (mut r, rep) = start(json!({
        "components": [
            {"id": "S1", "class": "Hyd.Supply.SimpleFlowSource", "params": {"q0": q, "p0": 2e7}},
            {"id": "L1", "class": class, "params": params},
            {"id": "T1", "class": "Hyd.Supply.Tank"},
            {"id": "M1", "class": "Hyd.Sensor.Manometer"},
            {"id": "M2", "class": "Hyd.Sensor.Manometer"}
        ],
        "connections": [["S1.A", "L1.A"], ["M1.A", "L1.A"], ["L1.B", "T1.A"], ["M2.A", "L1.B"]],
        "options": {"verification": true}
    }));
    r.advance(1.0, false).unwrap();
    output(&mut r, &rep, "M1", "p") - output(&mut r, &rep, "M2", "p")
}

#[test]
fn tubo_ideal_resistencia_simples_e_modelo_fisico() {
    use sf_models::constants::{NU_OIL, RHO_OIL};
    use std::f64::consts::PI;
    let lpm = 1.0 / 60_000.0;
    let d: f64 = 0.0063;
    // Ideal: sem queda.
    let p = pipe_drop("Hyd.Supply.StraightPipe", 10.0 * lpm, json!({}));
    assert!(p.abs() < 1.0, "{p}");
    // Resistência simples: Δp = R_H·q², 0,08 bar·min²/l² a 10 l/min = 8 bar.
    let p = pipe_drop("Hyd.Supply.StraightPipeSimple", 10.0 * lpm, json!({}));
    assert!((p - 8e5).abs() < 1e2, "{p}");
    // Físico, laminar (1 l/min, Re ≈ 150): Hagen-Poiseuille.
    let q = lpm;
    let hp = 128.0 * NU_OIL * RHO_OIL * q / (PI * d.powi(4));
    let p = pipe_drop("Hyd.Supply.StraightPipe", q, json!({"model-type": 2}));
    assert!((p - hp).abs() < 1e-3 * hp, "{p} {hp}");
    // Físico, turbulento liso (30 l/min, Re ≈ 4600): Blasius.
    let q = 30.0 * lpm;
    let w = q / (PI * d * d / 4.0);
    let expected = 0.3164 * (w * d / NU_OIL).powf(-0.25) / d * RHO_OIL / 2.0 * w * w;
    let p = pipe_drop("Hyd.Supply.StraightPipe", q, json!({"model-type": 2}));
    assert!((p - expected).abs() < 1e-3 * expected, "{p} {expected}");
}
