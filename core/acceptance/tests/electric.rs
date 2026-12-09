//! Aceitação da elétrica (21.6, 21.10 e 21.11, partes do núcleo mínimo), com
//! circuitos montados pela descrição JSON e as classes do catálogo.

use serde_json::json;
use sf_acceptance::{changed_at, comp, output, param, rows, start};
use sf_models::electric::R_SOURCE;
use sf_models::electric::fuse::Fuse;
use sf_models::electric::relay::{OFF, ON, WAIT_OFF, WAIT_ON};
use sf_models::electric::semiconductor::Diode;
use sf_system::{RunError, Stop};

/// Primeiro instante depois de `t0` em que a coluna `col` cruza `level`
/// (interpolação linear entre as amostras vizinhas).
fn crossing(rows: &[Vec<f64>], col: usize, level: f64, t0: f64) -> f64 {
    let w = rows.windows(2).find(|w| w[0][0] >= t0 && (w[0][col] - level) * (w[1][col] - level) <= 0.0 && w[0][col] != level).unwrap();
    w[0][0] + (level - w[0][col]) / (w[1][col] - w[0][col]) * (w[1][0] - w[0][0])
}

/// Fonte de tensão `V1` (negativo no terra) ligada a dois conectores do componente `X`.
fn across(class: &str, ports: [&str; 2], v: f64) -> serde_json::Value {
    json!({
        "components": [
            {"id": "V1", "class": "ET.Source.IndependentVoltageSource", "params": {"v": v}},
            {"id": "G1", "class": "ET.Source.Ground"},
            {"id": "X", "class": class}
        ],
        "connections": [["V1.p", format!("X.{}", ports[0])], ["V1.n", format!("X.{}", ports[1])], ["V1.n", "G1.p"]]
    })
}

// ---------------------------------------------------------------- 21.6

#[test]
fn bobina_de_24_v_e_1_5_w_atraca_em_10_ms_e_solta_em_8_ms() {
    let (mut r, rep) = start(across("ET.Relay.RelayCoil", ["A1", "A2"], 0.0));
    let v = param(&r, &rep, "V1", "v");
    r.advance(0.1, false).unwrap();
    r.set_param(v, 24.0).unwrap();
    r.advance(0.105, false).unwrap();
    assert_eq!(output(&mut r, &rep, "X", "mode"), WAIT_ON);
    let (e, f) = r.port_values_now(comp(&rep, "X"));
    assert!(((e[0] - e[1]) / f[0] - 384.0).abs() < 1e-9, "R = {}", (e[0] - e[1]) / f[0]);
    assert!((f[0] - 0.0625).abs() < 1e-6, "i = {}", f[0]);

    assert!((changed_at(&mut r, 1.0) - 0.11).abs() < 1e-9);
    assert_eq!(output(&mut r, &rep, "X", "mode"), ON);

    r.advance(0.3, false).unwrap();
    r.set_param(v, 0.0).unwrap();
    r.advance(0.304, false).unwrap();
    assert_eq!(output(&mut r, &rep, "X", "mode"), WAIT_OFF);
    assert!((changed_at(&mut r, 1.0) - 0.308).abs() < 1e-9);
    assert_eq!(output(&mut r, &rep, "X", "mode"), OFF);
}

/// Fonte de corrente carregando um capacitor em paralelo com a bobina: a
/// tensão sobe devagar (τ ≈ 0,38 s) e, cortada a corrente, desce devagar.
#[test]
fn bobina_com_tensao_lenta_atraca_a_70_e_solta_a_30_por_cento() {
    let (mut r, rep) = start(json!({
        "components": [
            {"id": "I1", "class": "ET.Source.IndependentCurrentSource", "params": {"i": 0.06}},
            {"id": "C1", "class": "ET.Basic.Capacitor", "params": {"C": 1e-3}},
            {"id": "K1", "class": "ET.Relay.RelayCoil"},
            {"id": "G1", "class": "ET.Source.Ground"}
        ],
        "connections": [["I1.p", "C1.p"], ["C1.p", "K1.A1"], ["I1.n", "C1.n"], ["C1.n", "K1.A2"], ["C1.n", "G1.p"]],
        "observe": [{"component": "C1", "output": "v"}, {"component": "K1", "output": "mode"}],
        "options": {"outputInterval": 1e-4}
    }));
    let t_on = changed_at(&mut r, 1.5);
    r.advance(1.5, false).unwrap();
    r.set_param(param(&r, &rep, "I1", "i"), 0.0).unwrap();
    let t_off = changed_at(&mut r, 5.0);
    let rows = rows(&r);

    // Atraca ao passar de 16,8 V; contato 10 ms depois.
    let up = crossing(&rows, 1, 16.8, 0.0);
    assert!((t_on - 0.01 - up).abs() < 1e-6, "atracação em {t_on}, 16,8 V em {up}");
    assert!((up - 0.5018).abs() < 1e-3, "{up}");
    // A passagem por 7,2 V na subida não energiza.
    let first = rows.iter().find(|row| row[2] != OFF).unwrap();
    assert!(first[0] >= up && first[0] < up + 1.01e-4 && first[2] == WAIT_ON, "{first:?}");

    // Solta ao cair abaixo de 7,2 V; contato 8 ms depois.
    let down = crossing(&rows, 1, 7.2, 1.5);
    assert!((t_off - 0.008 - down).abs() < 1e-6, "soltura em {t_off}, 7,2 V em {down}");
    assert!(rows.iter().filter(|row| row[0] > 1.5 && row[0] < down).all(|row| row[2] == ON));
}

/// (estado, corrente) do relé da biblioteca geral 0,1 s depois de ligado.
fn general_relay_at(v: f64) -> (f64, f64) {
    let (mut r, rep) = start(across("ET.Relay.Relay", ["A", "B"], v));
    r.advance(0.1, false).unwrap();
    let (_, f) = r.port_values_now(comp(&rep, "X"));
    (output(&mut r, &rep, "X", "mode"), f[0])
}

#[test]
fn rele_da_biblioteca_geral_energiza_a_24_v_e_nao_a_19_v() {
    let (mode, i) = general_relay_at(24.0);
    assert_eq!(mode, ON);
    assert!((i - 0.0436).abs() < 5e-5, "{i}");
    let (mode, i) = general_relay_at(19.0);
    assert_eq!(mode, OFF);
    assert!((i - 19.0 / 550.0).abs() < 1e-6, "{i}");
}

#[test]
fn rele_com_retardo_na_ligacao_reinicia_a_contagem_sem_energia() {
    let (mut r, rep) = start(json!({
        "components": [
            {"id": "V1", "class": "ET.Source.IndependentVoltageSource", "params": {"v": 0.0}},
            {"id": "G1", "class": "ET.Source.Ground"},
            {"id": "K1", "class": "ET.Relay.RelayDelayOn"},
            {"id": "P24", "class": "ET.Source.Pot24V"},
            {"id": "P0", "class": "ET.Source.Pot0V"},
            {"id": "K1a", "class": "ET.Switch.MakeSwitch"},
            {"id": "H1", "class": "ET.Sensor.IndicatorLight"}
        ],
        "connections": [
            ["V1.p", "K1.A"], ["V1.n", "K1.B"], ["V1.n", "G1.p"], ["K1.S", "K1a.S"],
            ["P24.A", "K1a.A"], ["K1a.B", "H1.p"], ["H1.n", "P0.A"]
        ]
    }));
    let v = param(&r, &rep, "V1", "v");
    r.advance(0.5, false).unwrap();
    r.set_param(v, 24.0).unwrap();
    assert_eq!(r.advance(3.5, true).unwrap(), Stop::Reached);
    assert_eq!(output(&mut r, &rep, "K1", "mode"), WAIT_ON);
    assert!((output(&mut r, &rep, "K1", "switchingTimeRel") - 2.0).abs() < 1e-9);

    // Energia cortada 3 s depois: a contagem recomeça na próxima energização.
    r.set_param(v, 0.0).unwrap();
    r.advance(4.0, false).unwrap();
    assert_eq!(output(&mut r, &rep, "K1", "mode"), OFF);
    r.set_param(v, 24.0).unwrap();
    assert!((changed_at(&mut r, 20.0) - 9.0).abs() < 1e-9);
    assert_eq!(output(&mut r, &rep, "K1a", "mode"), 1.0);
    assert_eq!(output(&mut r, &rep, "H1", "mode"), 1.0);
}

#[test]
fn rele_contador_atraca_no_quinto_pulso_e_zera_com_tensao_em_c_d() {
    let (mut r, rep) = start(json!({
        "components": [
            {"id": "V1", "class": "ET.Source.IndependentVoltageSource", "params": {"v": 0.0}},
            {"id": "V2", "class": "ET.Source.IndependentVoltageSource", "params": {"v": 0.0}},
            {"id": "G1", "class": "ET.Source.Ground"},
            {"id": "K1", "class": "ET.Relay.RelayCounter"}
        ],
        "connections": [["V1.p", "K1.A"], ["V1.n", "K1.B"], ["V2.p", "K1.C"], ["V2.n", "K1.D"], ["V1.n", "G1.p"], ["V2.n", "G1.p"]]
    }));
    let (v1, v2) = (param(&r, &rep, "V1", "v"), param(&r, &rep, "V2", "v"));
    for k in 1..=4 {
        let t = 0.1 * f64::from(k);
        r.advance(t, false).unwrap();
        r.set_param(v1, 24.0).unwrap();
        assert_eq!(r.advance(t + 0.05, true).unwrap(), Stop::Reached);
        r.set_param(v1, 0.0).unwrap();
    }
    r.advance(0.5, false).unwrap();
    assert_eq!(output(&mut r, &rep, "K1", "counter"), 4.0);
    assert_eq!(output(&mut r, &rep, "K1", "mode"), OFF);

    r.set_param(v1, 24.0).unwrap();
    assert!((changed_at(&mut r, 1.0) - 0.5).abs() < 1e-12);
    assert_eq!(output(&mut r, &rep, "K1", "counter"), 5.0);
    assert_eq!(output(&mut r, &rep, "K1", "mode"), ON);

    r.advance(0.7, false).unwrap();
    r.set_param(v2, 24.0).unwrap();
    assert!((changed_at(&mut r, 1.0) - 0.7).abs() < 1e-12);
    assert_eq!(output(&mut r, &rep, "K1", "counter"), 0.0);
    assert_eq!(output(&mut r, &rep, "K1", "mode"), OFF);
}

#[test]
fn contatos_fechador_e_abridor_do_mesmo_rotulo_comutam_juntos() {
    let (mut r, rep) = start(json!({
        "components": [
            {"id": "V1", "class": "ET.Source.IndependentVoltageSource", "params": {"v": 0.0}},
            {"id": "G1", "class": "ET.Source.Ground"},
            {"id": "K1", "class": "ET.Relay.Relay"},
            {"id": "P24", "class": "ET.Source.Pot24V"},
            {"id": "P0", "class": "ET.Source.Pot0V"},
            {"id": "S1", "class": "ET.Switch.MakeSwitch"},
            {"id": "S2", "class": "ET.Switch.BreakSwitch"},
            {"id": "H1", "class": "ET.Sensor.IndicatorLight"},
            {"id": "H2", "class": "ET.Sensor.IndicatorLight"}
        ],
        "connections": [
            ["V1.p", "K1.A"], ["V1.n", "K1.B"], ["V1.n", "G1.p"], ["K1.S", "S1.S"], ["K1.S", "S2.S"],
            ["P24.A", "S1.A"], ["S1.B", "H1.p"], ["H1.n", "P0.A"],
            ["P24.A", "S2.A"], ["S2.B", "H2.p"], ["H2.n", "P0.A"]
        ],
        "observe": [
            {"component": "S1", "output": "mode"}, {"component": "S2", "output": "mode"},
            {"component": "H1", "output": "mode"}, {"component": "H2", "output": "mode"}
        ],
        "options": {"outputInterval": 1e-3}
    }));
    r.advance(0.1, false).unwrap();
    r.set_param(param(&r, &rep, "V1", "v"), 24.0).unwrap();
    let t = changed_at(&mut r, 1.0);
    assert!((t - 0.11).abs() < 1e-9, "{t}");
    r.advance(0.2, false).unwrap();
    let rows = rows(&r);
    let at = |t: f64| rows.iter().find(|row| (row[0] - t).abs() < 1e-9).unwrap()[1..].to_vec();
    assert_eq!(at(0.109), [0.0, 0.0, 0.0, 1.0]);
    assert_eq!(at(0.110), [1.0, 1.0, 1.0, 0.0]);
}

#[test]
fn solenoide_de_valvula_de_90_ohm_a_24_v() {
    let (mut r, rep) = start(across("ET.Relay.ValveSolenoid", ["A", "B"], 24.0));
    r.advance(0.1, false).unwrap();
    let (_, f) = r.port_values_now(comp(&rep, "X"));
    assert!((f[0] - 0.2667).abs() < 5e-5, "{}", f[0]);
    assert_eq!(output(&mut r, &rep, "X", "mode"), 1.0);
}

// ---------------------------------------------------------------- fontes

#[test]
fn curto_circuito_na_fonte_interrompe_a_simulacao_em_1_ms() {
    let (mut r, rep) = start(json!({
        "components": [
            {"id": "V1", "class": "ET.Source.IndependentVoltageSource"},
            {"id": "G1", "class": "ET.Source.Ground"},
            {"id": "S1", "class": "ET.Switch.MakeSwitchManualDetent"}
        ],
        "connections": [["V1.p", "S1.A"], ["S1.B", "V1.n"], ["V1.n", "G1.p"]]
    }));
    r.advance(0.1, false).unwrap();
    r.set_param(param(&r, &rep, "S1", "actuated"), 1.0).unwrap();
    match r.advance(1.0, false) {
        Err(RunError::Fault { t, message }) => {
            assert!((t - 0.101).abs() < 1e-9, "{t}");
            assert!(message.starts_with("V1") && message.contains("curto-circuito"), "{message}");
        }
        other => panic!("{other:?}"),
    }
    assert!(r.advance(2.0, false).is_err(), "a falha fica registrada");
}

// ---------------------------------------------------------------- 21.10

#[test]
fn fusivel_m_de_5_a_expoente_da_curva() {
    let beta = Fuse::beta(0.02, 1.5);
    assert!((beta + 6.3785).abs() < 5e-5, "{beta}");
}

/// Fusível padrão (M, 5 A) em série com 1 Ω, fonte ajustada para a corrente
/// `i`; instante do disparo até `t_max`.
fn fuse_trip(i: f64, t_max: f64) -> Option<f64> {
    let (mut r, rep) = start(json!({
        "components": [
            {"id": "V1", "class": "ET.Source.IndependentVoltageSource", "params": {"v": i * (1.0 + 0.01 + R_SOURCE)}},
            {"id": "G1", "class": "ET.Source.Ground"},
            {"id": "R1", "class": "ET.Basic.Resistor", "params": {"R": 1.0}},
            {"id": "F1", "class": "ET.Protection.Fuse"}
        ],
        "connections": [["V1.p", "R1.p"], ["R1.n", "F1.p"], ["F1.n", "V1.n"], ["V1.n", "G1.p"]],
        "options": {"outputInterval": (t_max / 1000.0).clamp(1e-4, 0.1)}
    }));
    assert!((output(&mut r, &rep, "F1", "I") - i).abs() < 1e-9 * i);
    match r.advance(t_max, true).unwrap() {
        Stop::StateChanged { t } => {
            assert_eq!(output(&mut r, &rep, "F1", "tripped"), 1.0);
            assert!(output(&mut r, &rep, "F1", "I").abs() < 1e-9);
            Some(t)
        }
        Stop::Reached => {
            assert_eq!(output(&mut r, &rep, "F1", "tripped"), 0.0);
            None
        }
    }
}

#[test]
fn fusivel_dispara_nos_tempos_da_curva() {
    for (i, t_spec, tol) in [(15.0, 43.3, 0.05), (25.0, 1.66, 0.005), (50.0, 0.02, 5e-5), (7.5, 3600.0, 0.5)] {
        let expected = Fuse::trip_time(i, 5.0, 0.02, 1.5);
        assert!((expected - t_spec).abs() < tol, "{i} A: curva {expected} s");
        let t = fuse_trip(i, 2.0 * expected).unwrap();
        assert!((t - expected).abs() < 1e-4 * expected, "{i} A: disparo em {t} s, curva {expected} s");
    }
    assert_eq!(fuse_trip(5.0, 7200.0), None);
}

// ---------------------------------------------------------------- 21.11

#[test]
fn diodo_padrao_n_vt_e_correntes_a_0_6_0_7_e_0_8_v() {
    let d = Diode::STANDARD;
    let n_vt = Diode::n_vt(d[1], d[2], d[3], d[4]);
    assert!((n_vt - 0.048583).abs() < 5e-7, "{n_vt}");

    let (mut r, rep) = start(across("ET.Semiconductor.Diode", ["p", "n"], 0.0));
    let v = param(&r, &rep, "V1", "v");
    let mut t = 0.0;
    for (u, i_spec, tol) in [(0.6, 1.62e-3, 5e-6), (0.7, 12.6e-3, 5e-5), (0.8, 93.3e-3, 5e-5)] {
        // Fonte ajustada para `u` nos terminais (queda na resistência interna).
        let mut i = 0.0;
        for _ in 0..3 {
            r.set_param(v, u + R_SOURCE * i).unwrap();
            t += 0.01;
            r.advance(t, false).unwrap();
            i = output(&mut r, &rep, "X", "i");
        }
        assert!((output(&mut r, &rep, "X", "v") - u).abs() < 1e-9);
        assert!((i - i_spec).abs() < tol, "{u} V: {i} A");
    }
}

#[test]
fn lampada_universal_de_12_v_e_5_w_fria_e_quente() {
    let (mut r, rep) = start(across("ET.Sensor.UniversalLamp", ["p", "n"], 0.0));
    r.advance(0.1, false).unwrap();
    r.set_param(param(&r, &rep, "V1", "v"), 12.0).unwrap();
    r.advance(0.1, false).unwrap();
    // Corrente com 12 V nos terminais: I·12/U.
    let at_12 = |r: &mut sf_system::Runner| output(r, &rep, "X", "I") * 12.0 / output(r, &rep, "X", "U");

    // Fria na ligação: 2,88 Ω e pico de 4,17 A.
    assert!((output(&mut r, &rep, "X", "R") - 2.88).abs() < 1e-9);
    assert!((at_12(&mut r) - 4.17).abs() < 5e-3, "{}", at_12(&mut r));
    assert_eq!(output(&mut r, &rep, "X", "brightness"), 0.0);

    // Quente (20 τ depois): 28,8 Ω e 0,4167 A.
    r.advance(1.1, false).unwrap();
    assert!((output(&mut r, &rep, "X", "R") - 28.8).abs() < 0.01, "{}", output(&mut r, &rep, "X", "R"));
    assert!((at_12(&mut r) - 0.4167).abs() < 5e-5, "{}", at_12(&mut r));
    assert!(output(&mut r, &rep, "X", "brightness") > 0.999);
}

#[test]
fn lampada_da_biblioteca_geral_acende_a_24_v_e_apaga_a_4_9_v() {
    let (mut r, rep) = start(across("ET.Sensor.IndicatorLight", ["p", "n"], 24.0));
    r.advance(0.1, false).unwrap();
    assert!((output(&mut r, &rep, "X", "i") - 0.124).abs() < 5e-4);
    assert_eq!(output(&mut r, &rep, "X", "mode"), 1.0);
    r.set_param(param(&r, &rep, "V1", "v"), 4.9).unwrap();
    r.advance(0.2, false).unwrap();
    assert_eq!(output(&mut r, &rep, "X", "mode"), 0.0);
}

// ---------------------------------------------------------------- 9.4

/// Fonte alternada de 1 kHz e 5 V de pico num osciloscópio entre os polos.
fn scope_on_sine() -> serde_json::Value {
    json!({
        "components": [
            {"id": "V1", "class": "ET.Source.AC_PowerSource", "params": {"frequency": 1000.0, "amplitude": 5.0, "yOffset": 1.0}},
            {"id": "G1", "class": "ET.Source.Ground"},
            {"id": "P1", "class": "ET.Sensor.Oscilloscope"}
        ],
        "connections": [["V1.p", "P1.p"], ["V1.n", "P1.n"], ["V1.n", "G1.p"]],
        "probe": [{"component": "P1", "output": "v"}]
    })
}

fn probe_rows(r: &sf_system::Runner) -> Vec<Vec<f64>> {
    let b = r.probe_buffer();
    let mut flat = Vec::new();
    b.read(0, usize::MAX, &mut flat);
    flat.chunks(b.width()).map(<[f64]>::to_vec).collect()
}

#[test]
fn osciloscopio_le_a_tensao_com_10_mohm_de_entrada() {
    let (mut r, rep) = start(across("ET.Sensor.Oscilloscope", ["p", "n"], 12.0));
    r.advance(0.01, false).unwrap();
    assert!((output(&mut r, &rep, "X", "v") - 12.0).abs() < 1e-6);
    assert!(output(&mut r, &rep, "X", "vn").abs() < 1e-9);
    let (e, f) = r.port_values_now(comp(&rep, "X"));
    assert!(((e[0] - e[1]) / f[0] - 1e7).abs() < 1.0, "R = {}", (e[0] - e[1]) / f[0]);
}

#[test]
fn sonda_rapida_segue_senoide_de_1_khz_so_enquanto_ligada() {
    let (mut r, rep) = start(scope_on_sine());
    assert_eq!(rep.probe_columns, ["t", "P1.v"]);
    r.advance(0.002, false).unwrap();
    assert_eq!(r.probe_buffer().total(), 0);

    // Base de tempo de 5 ms: 10 µs por ponto, passo máximo igual.
    r.set_probe_interval(Some(1e-5)).unwrap();
    r.advance(0.004, false).unwrap();
    let rows = probe_rows(&r);
    assert_eq!(rows.len(), 201);
    assert!((rows[0][0] - 0.002).abs() < 1e-12 && (rows[200][0] - 0.004).abs() < 1e-12);
    let worst = rows.iter().map(|w| (w[1] - (5.0 * (std::f64::consts::TAU * 1000.0 * w[0]).sin() + 1.0)).abs()).fold(0.0, f64::max);
    assert!(worst < 5e-3, "erro máximo {worst} V");

    // Desligada, não grava; Redefinir esvazia.
    r.set_probe_interval(None).unwrap();
    r.advance(0.006, false).unwrap();
    assert_eq!(r.probe_buffer().total(), 201);
    r.reset().unwrap();
    assert_eq!(r.probe_buffer().total(), 0);
    assert!(r.set_probe_interval(Some(-1.0)).is_err());
}

// ---------------------------------------------------------------- 12.7

/// CLP-GRAFCET de 8 canais com 24 V: I0 em 24 V, I1 em 12 V, I2 analógica em
/// 12 V; Q0 digital e Q1 analógica, cada uma num resistor de 1 kΩ ao terra.
#[test]
fn clp_grafcet_le_17_v_e_gera_24_v_e_sem_alimentacao_nao_funciona() {
    let (mut r, rep) = start(json!({
        "components": [
            {"id": "V1", "class": "ET.Source.IndependentVoltageSource", "params": {"v": 24.0}},
            {"id": "V2", "class": "ET.Source.IndependentVoltageSource", "params": {"v": 12.0}},
            {"id": "G1", "class": "ET.Source.Ground"},
            {"id": "X", "class": "ET.PLC.GrafcetPLC_8I8Q", "params": {"AnalogIn2": 1.0, "AnalogOut1": 1.0}},
            {"id": "R1", "class": "ET.Basic.Resistor", "params": {"R": 1000.0}},
            {"id": "R2", "class": "ET.Basic.Resistor", "params": {"R": 1000.0}}
        ],
        "connections": [
            ["V1.n", "G1.p"], ["V2.n", "G1.p"], ["V1.p", "X.p"], ["X.n", "G1.p"],
            ["V1.p", "X.I0"], ["V2.p", "X.I1"], ["V2.p", "X.I2"],
            ["X.Q0", "R1.p"], ["R1.n", "G1.p"], ["X.Q1", "R2.p"], ["R2.n", "G1.p"]
        ]
    }));
    let x = comp(&rep, "X");
    let q = |r: &mut sf_system::Runner, k: usize| r.port_values_now(x).0[10 + k];
    assert_eq!(output(&mut r, &rep, "X", "in0"), 1.0);
    assert_eq!(output(&mut r, &rep, "X", "in1"), 0.0);
    assert!((output(&mut r, &rep, "X", "in2") - 12.0).abs() < 1e-6);
    assert!(q(&mut r, 0).abs() < 1e-6, "Q0 aberta: {}", q(&mut r, 0));

    // O GRAFCET escreve as saídas: Q0 = 1 dá 24 V; Q1 analógica = 5 dá 5 V.
    let (out0, out1) = (param(&r, &rep, "X", "out0"), param(&r, &rep, "X", "out1"));
    r.set_param(out0, 1.0).unwrap();
    r.set_param(out1, 5.0).unwrap();
    r.advance(0.01, false).unwrap();
    assert!((q(&mut r, 0) - 24.0).abs() < 1e-3, "Q0 = {}", q(&mut r, 0));
    assert!((q(&mut r, 1) - 5.0).abs() < 1e-3, "Q1 = {}", q(&mut r, 1));

    // Alimentação abaixo de 17 V: entradas em 0 e saídas abertas.
    let v = param(&r, &rep, "V1", "v");
    r.set_param(v, 15.0).unwrap();
    r.advance(0.02, false).unwrap();
    assert_eq!(output(&mut r, &rep, "X", "in0"), 0.0);
    assert_eq!(output(&mut r, &rep, "X", "in2"), 0.0);
    assert!(q(&mut r, 0).abs() < 1e-6 && q(&mut r, 1).abs() < 1e-6);

    // De volta a 24 V: a entrada sobe por evento (mudança de estado).
    r.set_param(v, 24.0).unwrap();
    r.advance(0.03, true).unwrap();
    assert_eq!(output(&mut r, &rep, "X", "in0"), 1.0);
    assert!((q(&mut r, 0) - 24.0).abs() < 1e-3);
}
