//! Válvulas hidráulicas fora do núcleo mínimo (15.7, 15.8, D131):
//! compensadoras, contrabalanço, cartucho, prioritária LS, alívios
//! especiais, redutora pilotada de 3 vias, retenções geminadas,
//! alternadora, simultaneidade e divisoras de fluxo.

use serde_json::{Value, json};
use sf_acceptance::{output, start};
use sf_assembly::Report;
use sf_system::Runner;

const LPM: f64 = 1.0 / 60_000.0;
const R: f64 = 3.6e14;

/// Circuito; cada grupo de conectores vira as ligações do primeiro com os demais.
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

fn class(id: &str, class: &str) -> Value {
    json!({"id": id, "class": class})
}

fn orifice(id: &str, rt: f64) -> Value {
    json!({"id": id, "class": "Hyd.FlowValve.Orifice01", "params": {"rT": rt * R}})
}

fn p(r: &mut Runner, rep: &Report, id: &str) -> f64 {
    output(r, rep, id, "p")
}

#[test]
fn compensadora_a_montante_mantem_a_queda_no_orificio() {
    // Fonte → compensadora P→A → orifício → tanque; X na saída do orifício.
    let (mut r, rep) = circuit(
        vec![
            source("S", 10.0, 2e7),
            class("C", "Hyd.PressureValve.PressureCompensatorUpstream_1"),
            orifice("O", 0.19),
            class("T", "Hyd.Supply.Tank"),
            class("M", "Hyd.Sensor.Manometer"),
        ],
        vec![json!(["S.A", "C.P"]), json!(["C.A", "O.A", "M.A"]), json!(["O.B", "T.A", "C.X"])],
    );
    r.advance(1.0, false).unwrap();
    let pa = p(&mut r, &rep, "M");
    // A compensadora fecha entre p0 − dpEnd e p0 (0,25 a 0,4 MPa).
    assert!(pa > 2.5e5 && pa < 4e5, "queda no orifício {pa}");
}

#[test]
fn contrabalanco_segura_ate_o_piloto() {
    let run = |pilot: f64| {
        let (mut r, rep) = circuit(
            vec![
                source("S", 2.0, 2e7),
                source("X", 0.1, pilot),
                class("CB", "Hyd.PressureValve.CounterbalanceValve"),
                class("T", "Hyd.Supply.Tank"),
                class("M", "Hyd.Sensor.Manometer"),
            ],
            vec![json!(["S.A", "CB.P", "M.A"]), json!(["CB.T", "T.A"]), json!(["X.A", "CB.X"])],
        );
        r.advance(2.0, false).unwrap();
        p(&mut r, &rep, "M")
    };
    let held = run(0.0);
    assert!(held > 3e6 && held < 4e6, "sem piloto {held}");
    let piloted = run(1e6);
    assert!(piloted < 1e6, "com 1 MPa no piloto (relação 3) {piloted}");
}

#[test]
fn cartucho_de_abertura_fecha_com_o_piloto_na_entrada() {
    let run = |x_to_a: bool| {
        let (mut r, rep) = circuit(
            vec![
                source("S", 2.0, 1e7),
                class("V", "Hyd.PressureValve.CartridgeValveOpener01"),
                class("T", "Hyd.Supply.Tank"),
                class("M", "Hyd.Sensor.Manometer"),
            ],
            vec![json!(["S.A", "V.A", "M.A"]), json!(["V.B", "T.A"]), json!([if x_to_a { "V.A" } else { "T.A" }, "V.X"])],
        );
        r.advance(1.0, false).unwrap();
        p(&mut r, &rep, "M")
    };
    let open = run(false);
    assert!(open > 4e5 && open < 6e5, "X no tanque: abre a 0,5 MPa ({open})");
    let closed = run(true);
    assert!(closed > 9.9e6, "X na entrada: fechada ({closed})");
}

#[test]
fn prioritaria_ls_mantem_a_queda_da_direcao() {
    // CF → orifício (direção) → tanque, com o sinal LS depois dele; EF → tanque.
    let (mut r, rep) = circuit(
        vec![
            source("S", 10.0, 2e7),
            class("PV", "Hyd.Proportional.PriorityValveLS"),
            orifice("O", 1.0),
            class("T", "Hyd.Supply.Tank"),
            class("M", "Hyd.Sensor.Manometer"),
        ],
        vec![json!(["S.A", "PV.P"]), json!(["PV.CF", "O.A", "M.A"]), json!(["O.B", "PV.LS", "PV.EF", "T.A"])],
    );
    r.advance(1.0, false).unwrap();
    let cf = p(&mut r, &rep, "M");
    assert!(cf > 8e5 && cf < 1.1e6, "CF na pré-carga da mola ({cf})");
}

#[test]
fn alivio_bidirecional_nos_dois_sentidos() {
    for (inlet, outlet) in [("A", "B"), ("B", "A")] {
        let (mut r, rep) = circuit(
            vec![
                source("S", 2.0, 2e7),
                class("V", "Hyd.PressureValve.PressureReliefValveBiDirectional"),
                class("T", "Hyd.Supply.Tank"),
                class("M", "Hyd.Sensor.Manometer"),
            ],
            vec![json!(["S.A", format!("V.{inlet}"), "M.A"]), json!([format!("V.{outlet}"), "T.A"])],
        );
        r.advance(2.0, false).unwrap();
        let pv = p(&mut r, &rep, "M");
        assert!(pv > 1e7 && pv < 1.1e7, "{inlet}→{outlet}: {pv}");
    }
}

#[test]
fn anticavitacao_alivia_e_repoe_cada_linha() {
    let (mut r, rep) = circuit(
        vec![
            source("S", 2.0, 2e7),
            class("V", "Hyd.PressureValve.ShockAndAntiCavitationValve"),
            class("T", "Hyd.Supply.Tank"),
            class("MA", "Hyd.Sensor.Manometer"),
        ],
        vec![json!(["S.A", "V.A1"]), json!(["V.A2", "MA.A"]), json!(["V.T", "T.A"])],
    );
    r.advance(2.0, false).unwrap();
    let pa = p(&mut r, &rep, "MA");
    assert!(pa > 3e6 && pa < 4e6, "alívio de A pela passagem A1–A2 ({pa})");
    assert!(output(&mut r, &rep, "V", "PIC_PV1_x") > 0.0);
    assert_eq!(output(&mut r, &rep, "V", "PIC_PV2_x"), 0.0);
}

#[test]
fn redutora_de_3_vias_pilotada() {
    let (mut r, rep) = circuit(
        vec![
            source("S", 5.0, 6e6),
            class("V", "Hyd.PressureValve.PressureReducingValve3WayPiloted"),
            orifice("O", 2.0),
            class("T", "Hyd.Supply.Tank"),
            class("M", "Hyd.Sensor.Manometer"),
        ],
        vec![json!(["S.A", "V.P"]), json!(["V.A", "O.A", "M.A"]), json!(["O.B", "V.T", "T.A"])],
    );
    r.advance(1.0, false).unwrap();
    let pa = p(&mut r, &rep, "M");
    // Piloto (1 MPa) mais a mola do principal (0,1 MPa) e a faixa (0,5 MPa).
    assert!(pa > 1.05e6 && pa < 1.7e6, "{pa}");
}

#[test]
fn retencao_geminada_desbloqueada_pela_outra_linha() {
    let run = |a1_flow: f64| {
        let (mut r, rep) = circuit(
            vec![
                source("S1", a1_flow, 5e6),
                source("S2", 0.5, 3e6),
                class("V", "Hyd.ShutoffValve.DoubleNonReturnValve01"),
                class("T", "Hyd.Supply.Tank"),
                class("M1", "Hyd.Sensor.Manometer"),
                class("M2", "Hyd.Sensor.Manometer"),
            ],
            vec![json!(["S1.A", "V.A1"]), json!(["V.B1", "M1.A"]), json!(["V.A2", "T.A"]), json!(["S2.A", "V.B2", "M2.A"])],
        );
        r.advance(2.0, false).unwrap();
        (p(&mut r, &rep, "M1"), p(&mut r, &rep, "M2"))
    };
    let (b1, b2) = run(0.0);
    assert!(b1.abs() < 1e4, "sem pressão em A1, B1 vazio ({b1})");
    assert!(b2 > 2.9e6, "B2 segura a carga ({b2})");
    let (b1, b2) = run(0.5);
    assert!(b1 > 4.9e6, "A1 passa livre para B1 ({b1})");
    assert!(b2 < 1e5, "A1 desbloqueia B2 para A2 ({b2})");
}

#[test]
fn alternadora_e_simultaneidade_hidraulicas() {
    let (mut r, rep) = circuit(
        vec![
            source("S", 0.5, 2e6),
            class("OU", "Hyd.ShutoffValve.ShuttleValve"),
            class("E1", "Hyd.ShutoffValve.TwoPressureValve"),
            class("E2", "Hyd.ShutoffValve.TwoPressureValve"),
            class("T", "Hyd.Supply.Tank"),
            class("M1", "Hyd.Sensor.Manometer"),
            class("M2", "Hyd.Sensor.Manometer"),
            class("M3", "Hyd.Sensor.Manometer"),
        ],
        vec![
            json!(["S.A", "OU.A1", "E1.C1", "E2.C1", "E2.C3"]),
            json!(["OU.A2", "E1.C3", "T.A"]),
            json!(["OU.B", "M1.A"]),
            json!(["E1.C2", "M2.A"]),
            json!(["E2.C2", "M3.A"]),
        ],
    );
    r.advance(1.0, false).unwrap();
    let (ou, e1, e2) = (p(&mut r, &rep, "M1"), p(&mut r, &rep, "M2"), p(&mut r, &rep, "M3"));
    assert!(ou > 1.9e6, "OU {ou}");
    assert!(e1.abs() < 1e4, "E com uma entrada {e1}");
    assert!(e2 > 1.9e6, "E com as duas {e2}");
}

/// Vazões nos dois ramos de uma divisora com cargas diferentes.
fn divided(class_id: &str) -> (f64, f64) {
    let (mut r, rep) = circuit(
        vec![
            source("S", 4.0, 2e7),
            class("D", class_id),
            class("QA", "Hyd.Sensor.Flowmeter"),
            class("QB", "Hyd.Sensor.Flowmeter"),
            orifice("OA", 0.5),
            orifice("OB", 5.0),
            class("T", "Hyd.Supply.Tank"),
        ],
        vec![
            json!(["S.A", "D.P"]),
            json!(["D.A", "QA.A"]),
            json!(["QA.B", "OA.A"]),
            json!(["D.B", "QB.A"]),
            json!(["QB.B", "OB.A"]),
            json!(["OA.B", "OB.B", "T.A"]),
        ],
    );
    r.advance(1.0, false).unwrap();
    (output(&mut r, &rep, "QA", "q") / LPM, output(&mut r, &rep, "QB", "q") / LPM)
}

#[test]
fn divisoras_repartem_a_vazao_com_cargas_diferentes() {
    for class_id in ["Hyd.FlowValve.FlowDivider", "Hyd.FlowValve.FlowDividerCombiner", "Hyd.FlowValve.FlowDividerCombinerSync"] {
        let (qa, qb) = divided(class_id);
        assert!((qa + qb - 4.0).abs() < 0.05, "{class_id}: total {qa} + {qb}");
        assert!((qa - qb).abs() < 0.2, "{class_id}: {qa} e {qb}");
    }
}

#[test]
fn sincronizacao_deixa_o_outro_ramo_chegar_ao_fim() {
    // B bloqueado (fim de curso): só a de sincronização continua a mandar óleo para A.
    let run = |class_id: &str| {
        let (mut r, rep) = circuit(
            vec![source("S", 4.0, 2e7), class("D", class_id), class("QA", "Hyd.Sensor.Flowmeter"), class("T", "Hyd.Supply.Tank")],
            vec![json!(["S.A", "D.P"]), json!(["D.A", "QA.A"]), json!(["QA.B", "T.A"])],
        );
        r.advance(1.0, false).unwrap();
        output(&mut r, &rep, "QA", "q") / LPM
    };
    let plain = run("Hyd.FlowValve.FlowDividerCombiner");
    let sync = run("Hyd.FlowValve.FlowDividerCombinerSync");
    assert!(plain < 0.5, "sem sincronização, A para junto com B ({plain})");
    assert!(sync > 3.5, "com sincronização, A recebe a vazão ({sync})");
}
