//! Bombas e unidades de alimentação fora do núcleo mínimo (15.4, 15.5, D134).

use serde_json::{Value, json};
use sf_acceptance::{output, param, start};
use sf_assembly::Report;
use sf_system::Runner;
use std::f64::consts::PI;

const LPM: f64 = 1.0 / 60_000.0;

fn circuit(components: Vec<Value>, groups: Vec<Value>) -> (Runner, Report) {
    let mut all = vec![json!({"id": "G", "class": "ET.Source.Ground"}), json!({"id": "V24", "class": "ET.Source.Pot", "params": {"pot": 24.0}})];
    all.extend(components);
    let mut pairs = Vec::new();
    for g in &groups {
        let g = g.as_array().unwrap();
        pairs.extend(g[1..].iter().map(|b| json!([g[0], b])));
    }
    start(json!({"components": all, "connections": pairs}))
}

fn source(id: &str, q_lpm: f64, p_max: f64) -> Value {
    json!({"id": id, "class": "Hyd.Supply.SimpleFlowSource", "params": {"q0": q_lpm * LPM, "p0": p_max}})
}

fn class(id: &str, class: &str) -> Value {
    json!({"id": id, "class": class})
}

fn with(id: &str, class: &str, params: Value) -> Value {
    json!({"id": id, "class": class, "params": params})
}

fn tank(id: &str) -> Value {
    class(id, "Hyd.Supply.Tank")
}

fn gauge(id: &str) -> Value {
    class(id, "Hyd.Sensor.Manometer")
}

fn p(r: &mut Runner, rep: &Report, id: &str) -> f64 {
    output(r, rep, id, "p")
}

fn between(v: f64, lo: f64, hi: f64, what: &str) {
    assert!(v >= lo && v <= hi, "{what}: {v} fora de [{lo}, {hi}]");
}

#[test]
fn acumulador_com_bloco_carrega_descarrega_e_alivia() {
    // 2 l/min até 6 MPa: Vf = V0·(1 − (p0/p)^(1/1,4)) com pressões absolutas.
    let (mut r, rep) = circuit(
        vec![source("S", 2.0, 6e6), class("V", "Hyd.Supply.AccumulatorWithShutoffBlock"), tank("T")],
        vec![json!(["S.A", "V.P"]), json!(["V.T", "T.A"])],
    );
    r.advance(12.0, false).unwrap();
    let atm: f64 = 101_325.0;
    let want = 3.2e-4 * (1.0 - ((1e6 + atm) / (6e6 + atm)).powf(1.0 / 1.4));
    let vf = output(&mut r, &rep, "V", "Vf");
    between(vf, 0.97 * want, 1.01 * want, "volume de óleo");
    between(p(&mut r, &rep, "V"), 5.9e6, 6.0e6, "pressão");
    // Descarga para T (x = 1): o acumulador esvazia.
    let ix = param(&r, &rep, "V", "x");
    r.set_param(ix, 1.0).unwrap();
    r.advance(32.0, false).unwrap();
    assert!(output(&mut r, &rep, "V", "Vf") < 1e-7, "vazio");
    assert_eq!(output(&mut r, &rep, "V", "PIC_DV_x"), 0.0);
    // Válvula de segurança a 8 MPa com a fonte de 10 MPa.
    let (mut r, rep) = circuit(
        vec![source("S", 2.0, 1e7), class("V", "Hyd.Supply.AccumulatorWithShutoffBlockFS4"), tank("T")],
        vec![json!(["S.A", "V.P"]), json!(["V.T", "T.A"])],
    );
    r.advance(15.0, false).unwrap();
    between(p(&mut r, &rep, "V"), 8.0e6, 8.3e6, "segurança");
    assert!(output(&mut r, &rep, "V", "PIC_PV_x") > 0.0);
}

#[test]
fn grupos_load_sensing_seguem_o_sinal_de_carga() {
    // Grupo 1: P1 fechado. Sem carga, p1 = p0 + parte da faixa; com LS a 3 MPa, p1 = 3 MPa + p0.
    let run = |cls: &str, ls: Option<f64>| {
        let mut comps = vec![class("U", cls), gauge("M1"), gauge("M2")];
        let mut groups = vec![json!(["U.P1", "M1.A"]), json!(["U.P2", "M2.A"])];
        if let Some(p_ls) = ls {
            comps.push(source("L", 2.0, p_ls));
            groups.push(json!(["L.A", "U.LS"]));
        }
        let (mut r, rep) = circuit(comps, groups);
        r.advance(3.0, false).unwrap();
        (p(&mut r, &rep, "M1"), p(&mut r, &rep, "M2"), output(&mut r, &rep, "U", "q2"))
    };
    let (p1, p2, q2) = run("Hyd.Supply.LoadSensingPumpUnit", None);
    between(p1, 1.17e6, 1.26e6, "espera do grupo 1");
    between(p2, 5.3e6, 5.8e6, "alívio da bomba fixa");
    assert!(q2 > 0.9 * 4.5055e-6 * 910.0 / 60.0, "vazão da fixa {q2}");
    let (p1, _, _) = run("Hyd.Supply.LoadSensingPumpUnit", Some(3e6));
    between(p1, 4.17e6, 4.27e6, "grupo 1 com LS");
    // Grupo 2: margem 1,05 MPa com faixa de 0,1 MPa e corte em 6 MPa.
    let (p1, _, _) = run("Hyd.Supply.LoadSensingPumpUnit2", Some(3e6));
    between(p1, 4.05e6, 4.16e6, "grupo 2 com LS");
    let (p1, _, _) = run("Hyd.Supply.LoadSensingPumpUnit2", Some(5.5e6));
    between(p1, 5.88e6, 6.0e6, "corte de pressão");
}

#[test]
fn bomba_de_oleo_de_dois_estagios() {
    // 3000 1/min; galeria com mangueira para o tanque; C1 (e C2) na galeria.
    let run = |both: bool| {
        let mut gallery = vec!["U.P", "H.A", "M.A", "U.C1"];
        if both {
            gallery.push("U.C2");
        }
        let (mut r, rep) = circuit(
            vec![
                with("U", "Hyd.Supply.LS_PumpSimple2Stages", json!({"rpm_in": 3000.0 * PI / 30.0})),
                class("H", "Hyd.Supply.HoseLine"),
                gauge("M"),
                tank("T"),
            ],
            vec![json!(gallery), json!(["U.T", "H.B", "T.A", "U.RD"])],
        );
        r.advance(1.0, false).unwrap();
        (p(&mut r, &rep, "M"), output(&mut r, &rep, "U", "PIC_x"))
    };
    let (p1, x1) = run(false);
    between(p1, 4.0e5, 4.5e5, "primeiro estágio");
    assert!(x1 < 1.0 && x1 > 0.0);
    let (p2, _) = run(true);
    between(p2, 2.0e5, 2.3e5, "segundo estágio");
}

#[test]
fn bomba_de_pistao_pneumatica_rompe_acima_da_pressao_de_ruptura() {
    // 6 bar de ar × 28 = 168 bar > 160 bar: a linha de P2 rompe e descarrega.
    let (mut r, rep) = circuit(
        vec![class("A", "Pneu.Supply.AirSupply"), class("V", "Hyd.Supply.PistonPump01"), tank("T"), gauge("M")],
        vec![json!(["A.A", "V.P1"]), json!(["V.S", "T.A"]), json!(["V.P2", "M.A"])],
    );
    let mut peak: f64 = 0.0;
    for k in 1..=400 {
        r.advance(0.01 * k as f64, false).unwrap();
        peak = peak.max(p(&mut r, &rep, "M"));
    }
    assert!(peak > 1.5e7 && peak < 1.61e7, "pico {peak}");
    assert_eq!(output(&mut r, &rep, "V", "isBurst"), 1.0);
    assert!(p(&mut r, &rep, "M") < 1e6, "descarregada");
    // Com 5 bar (140 bar < 160): para em ratio·p sem romper.
    let (mut r, rep) = circuit(
        vec![with("A", "Pneu.Supply.AirSupply", json!({"pNom": 5e5})), class("V", "Hyd.Supply.PistonPump01"), tank("T"), gauge("M")],
        vec![json!(["A.A", "V.P1"]), json!(["V.S", "T.A"]), json!(["V.P2", "M.A"])],
    );
    r.advance(6.0, false).unwrap();
    between(p(&mut r, &rep, "M"), 1.3e7, 1.41e7, "parada");
    assert_eq!(output(&mut r, &rep, "V", "isBurst"), 0.0);
}

#[test]
fn bombas_variavel_bloco_e_proporcional() {
    // Bomba variável com 50 %: metade da vazão geométrica.
    let (mut r, rep) = circuit(
        vec![with("V", "Hyd.Supply.Pump02", json!({"flowRateRatio": 0.5})), class("H", "Hyd.Supply.HoseLine"), tank("T")],
        vec![json!(["V.A", "H.A"]), json!(["V.B", "H.B", "T.A"])],
    );
    r.advance(0.5, false).unwrap();
    let want = 0.5 * 1320.0 / 60.0 * 1.6e-6;
    between(output(&mut r, &rep, "V", "q"), 0.99 * want, 1.001 * want, "vazão a 50 %");
    // Bloco FS4 fechado: para em p0 e desvia tudo.
    let (mut r, rep) = circuit(vec![class("V", "Hyd.Supply.PumpBlockFS4"), gauge("M")], vec![json!(["V.P", "M.A"])]);
    r.advance(1.0, false).unwrap();
    between(p(&mut r, &rep, "M"), 5.95e6, 6.01e6, "bloco");
    assert!(output(&mut r, &rep, "V", "PIC_x") > 0.99);
    // Proporcional pelo amplificador: 5 V → metade da vazão relativa (FlowRatioControl).
    let (mut r, rep) = circuit(
        vec![
            class("K", "ET.Controller.PropAmplifier1Ch"),
            with("KU", "ET.Source.Pot", json!({"pot": 5.0})),
            class("V", "Hyd.Supply.PumpProportional"),
            class("H", "Hyd.Supply.HoseLine"),
            tank("T"),
        ],
        vec![
            json!(["V24.A", "K.SP"]),
            json!(["G.p", "K.SN"]),
            json!(["KU.A", "K.U"]),
            json!(["K.A", "V.S"]),
            json!(["V.A", "H.A"]),
            json!(["V.B", "H.B", "T.A"]),
        ],
    );
    r.advance(0.5, false).unwrap();
    let ratio = output(&mut r, &rep, "V", "flowRateRatio");
    between(ratio, 0.45, 0.6, "vazão relativa");
    let want = ratio * 1320.0 / 60.0 * 1.6e-6;
    between(output(&mut r, &rep, "V", "q_out"), 0.99 * want, 1.001 * want, "vazão proporcional");
}

#[test]
fn bomba_motor_reversivel_nos_dois_modos() {
    // Modo bomba: 1450 1/min, 8 cm³: 11,6 l/min por A.
    let (mut r, rep) = circuit(
        vec![class("V", "Hyd.Supply.PumpMotorExternalLeakage"), class("H", "Hyd.Supply.HoseLine"), tank("T")],
        vec![json!(["V.A", "H.A"]), json!(["V.B", "V.L", "H.B", "T.A"])],
    );
    r.advance(1.0, false).unwrap();
    between(output(&mut r, &rep, "V", "rpm"), 151.0, 151.9, "rotação imposta");
    between(output(&mut r, &rep, "V", "q"), 1.92e-4, 1.94e-4, "vazão da bomba");
    assert_eq!(output(&mut r, &rep, "V", "dir"), 1.0);
    // Modo motor: 10 l/min em A giram o eixo a q·2π/V menos o vazamento.
    let (mut r, rep) = circuit(
        vec![source("S", 10.0, 1e7), with("V", "Hyd.Supply.PumpMotorExternalLeakage", json!({"mode": 2})), tank("T")],
        vec![json!(["S.A", "V.A"]), json!(["V.B", "V.L", "T.A"])],
    );
    r.advance(2.0, false).unwrap();
    let ideal = 10.0 * LPM * 2.0 * PI / 8e-6;
    between(output(&mut r, &rep, "V", "rpm"), 0.95 * ideal, ideal, "motor");
    assert_eq!(output(&mut r, &rep, "V", "modeOut"), 2.0);
}

#[test]
fn bomba_de_retorno_dupla_e_bomba_de_palhetas() {
    // PL fechado até pMax = 200 bar; PR livre para o tanque pela mangueira.
    let (mut r, rep) = circuit(
        vec![class("V", "Hyd.Supply.ReturnPump"), gauge("M"), class("H", "Hyd.Supply.HoseLine"), tank("T")],
        vec![json!(["V.PL", "M.A"]), json!(["V.PR", "H.A"]), json!(["V.TL", "V.TR", "H.B", "T.A"])],
    );
    r.advance(1.0, false).unwrap();
    between(p(&mut r, &rep, "M"), 1.98e7, 2.001e7, "PL");
    between(output(&mut r, &rep, "V", "rpm"), 137.5, 138.3, "rotação");
    assert_eq!(output(&mut r, &rep, "V", "showRotationLayer"), 1.0);
    // Palhetas compensada fechada: p = p0 + p_reg·(1 − ε), ε só cobre o vazamento.
    for cls in ["Hyd.Supply.VariableVanePumpPilotOperated01", "Hyd.Supply.VariableVanePumpPilotOperated02"] {
        let (mut r, rep) = circuit(vec![class("V", cls), gauge("M"), tank("T")], vec![json!(["V.P", "M.A"]), json!(["V.S", "V.L", "T.A"])]);
        r.advance(3.0, false).unwrap();
        between(p(&mut r, &rep, "M"), 3.4e6, 3.5e6, cls);
        let leak = output(&mut r, &rep, "V", "q_out");
        assert!(leak.abs() < 1e-6, "sem saída {leak}");
    }
}

#[test]
fn direcao_hidraulica_segue_a_roda() {
    // Roda a 1 rad: o dosador alcança a roda e o cilindro anda V·θ/(2π)/A1.
    let (mut r, rep) = circuit(
        vec![source("S", 10.0, 1e7), with("V", "Hyd.Supply.SteeringUnit_1", json!({"xStep": 1.0})), class("C", "Hyd.Actuator.CYL_CONF"), tank("T")],
        vec![json!(["S.A", "V.P"]), json!(["V.L", "C.A"]), json!(["V.R", "C.B"]), json!(["V.T", "V.E", "T.A"])],
    );
    r.advance(3.0, false).unwrap();
    let feedback = output(&mut r, &rep, "V", "FEEDBACK") * 4.0 * PI;
    between(feedback, 0.95, 1.0, "dosador");
    assert!(output(&mut r, &rep, "V", "PIC_DV_x").abs() < 0.3, "carretel no centro");
    let a1 = PI * 0.016f64.powi(2) / 4.0;
    let want = 3.2e-5 / (2.0 * PI) / a1;
    between(output(&mut r, &rep, "C", "x"), 0.9 * want, 1.02 * want, "cilindro");
    between(output(&mut r, &rep, "V", "n"), 1.0 / (2.0 * PI) - 1e-9, 1.0 / (2.0 * PI) + 1e-9, "voltas da roda");
}
