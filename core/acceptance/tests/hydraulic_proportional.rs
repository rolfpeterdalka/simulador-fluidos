//! Solenoides de 2/2 vias, válvulas contínuas e hidráulica móbil (15.11,
//! 15.12, D132): comando pelo rótulo do solenoide, pela corrente relativa do
//! amplificador, pela tensão da regulação de posição e pelas alavancas.

use serde_json::{Value, json};
use sf_acceptance::{output, start};
use sf_assembly::Report;
use sf_system::Runner;

const LPM: f64 = 1.0 / 60_000.0;
const R: f64 = 3.6e14;

/// Circuito com terra e 24 V; cada grupo liga o primeiro conector aos demais.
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

fn orifice(id: &str, rt: f64) -> Value {
    json!({"id": id, "class": "Hyd.FlowValve.Orifice01", "params": {"rT": rt * R}})
}

fn pot(id: &str, v: f64) -> Value {
    json!({"id": id, "class": "ET.Source.Pot", "params": {"pot": v}})
}

/// Amplificador `id` de 1 ou 2 canais com a tensão de comando `u`
/// (componentes e ligações de alimentação).
fn amplifier(id: &str, channels: u8, u: f64) -> (Vec<Value>, Vec<Value>) {
    let u_id = format!("{id}U");
    (
        vec![with(id, &format!("ET.Controller.PropAmplifier{channels}Ch"), json!({})), pot(&u_id, u)],
        vec![json!(["V24.A", format!("{id}.SP")]), json!(["G.p", format!("{id}.SN")]), json!([format!("{u_id}.A"), format!("{id}.U")])],
    )
}

fn p(r: &mut Runner, rep: &Report, id: &str) -> f64 {
    output(r, rep, id, "p")
}

#[test]
fn solenoides_2_2_abrem_pelo_rotulo_e_pela_posicao_pedida() {
    // Fonte → C1; C2 → orifício → tanque. Solenoide pelo rótulo Y.
    let run = |cls: &str, coil: bool, wanted: f64, reverse: bool| {
        let (a, b) = if reverse { ("V.C2", "V.C1") } else { ("V.C1", "V.C2") };
        let mut groups = vec![json!(["S.A", a, "M.A"]), json!([b, "O.A"]), json!(["O.B", "T.A"])];
        if coil {
            groups.extend([json!(["V24.A", "Y.A"]), json!(["G.p", "Y.B"]), json!(["Y.E", "V.Y"])]);
        }
        let (mut r, rep) = circuit(
            vec![
                source("S", 10.0, 2e7),
                with("V", cls, json!({"posNoWanted": wanted})),
                class("Y", "ET.Relay.ValveSolenoid"),
                orifice("O", 0.1),
                class("T", "Hyd.Supply.Tank"),
                class("M", "Hyd.Sensor.Manometer"),
            ],
            groups,
        );
        r.advance(0.5, false).unwrap();
        (p(&mut r, &rep, "M"), output(&mut r, &rep, "V", "posNo"))
    };
    let (closed, pos) = run("Hyd.DirectionalValve2.DirectionalValve_01", false, 0.0, false);
    assert!(closed > 1.9e7 && pos == 2.0, "fechada em repouso {closed} {pos}");
    let (open, pos) = run("Hyd.DirectionalValve2.DirectionalValve_01", true, 0.0, false);
    assert!(open < 2e6 && pos == 1.0, "aberta pelo solenoide {open} {pos}");
    let (open, _) = run("Hyd.DirectionalValve2.DirectionalValve_01", false, 1.0, false);
    assert!(open < 2e6, "aberta por posNoWanted = 1 {open}");
    // Com retenção: C2→C1 livre a partir de p0 = 0,35 MPa; C1→C2 bloqueada.
    let (check, _) = run("Hyd.Emb0001.DFDA_1", false, 0.0, true);
    assert!(check > 3.5e5 && check < 2e6, "retenção de C2 para C1 {check}");
    let (blocked, _) = run("Hyd.Emb0001.DFDA_1", false, 0.0, false);
    assert!(blocked > 1.9e7, "C1→C2 bloqueada {blocked}");
    // Normalmente aberta: acionada, só a retenção.
    let (open, _) = run("Hyd.Emb0001.DFDA_2", false, 0.0, false);
    assert!(open < 2e6, "aberta em repouso {open}");
    let (shut, _) = run("Hyd.Emb0001.DFDA_2", true, 0.0, false);
    assert!(shut > 1.9e7, "fechada pelo solenoide {shut}");
}

#[test]
fn proporcional_4_3_segue_a_corrente_relativa_das_bobinas() {
    let run = |u: f64| {
        let (mut comps, mut groups) = amplifier("K", 2, u);
        comps.extend([
            source("S", 0.5, 2e7),
            class("V", "Hyd.Proportional.DirectionalValve43_01"),
            orifice("OA", 1.0),
            orifice("OB", 1.0),
            class("T", "Hyd.Supply.Tank"),
            class("MA", "Hyd.Sensor.Manometer"),
            class("MB", "Hyd.Sensor.Manometer"),
        ]);
        groups.extend([
            json!(["K.A", "V.Y1"]),
            json!(["K.B", "V.Y2"]),
            json!(["S.A", "V.P"]),
            json!(["V.A", "OA.A", "MA.A"]),
            json!(["V.B", "OB.A", "MB.A"]),
            json!(["T.A", "V.T", "OA.B", "OB.B"]),
        ]);
        let (mut r, rep) = circuit(comps, groups);
        r.advance(0.3, false).unwrap();
        (output(&mut r, &rep, "V", "PIC_x"), p(&mut r, &rep, "MA"), p(&mut r, &rep, "MB"), output(&mut r, &rep, "K", "i_outA"))
    };
    let (x, pa, pb, i) = run(5.0);
    assert!((x - 0.5).abs() < 0.01, "x com +5 V {x}");
    assert!((i - 0.05).abs() < 1e-3, "corrente em A {i}");
    // 0,5 l/min no orifício de 1 bar·min²/l²: 25 kPa em A, menos o vazamento
    // P→B (0,001 l/(min·bar) com ~6,5 MPa em P); B no tanque.
    assert!(pa > 1.8e4 && pa < 2.6e4 && pb.abs() < 3e3, "P→A {pa} {pb}");
    let (x, pa, pb, _) = run(-5.0);
    assert!((x + 0.5).abs() < 0.01, "x com −5 V {x}");
    assert!(pb > 1.8e4 && pb < 2.6e4 && pa.abs() < 3e3, "P→B {pa} {pb}");
    // Sobreposição de 25 %: com 2 V (x = 0,2) as bordas ainda estão fechadas;
    // P vai a 20 MPa e A recebe só o vazamento (0,2 l/min → 4 kPa).
    let (x, pa, _, _) = run(2.0);
    assert!((x - 0.2).abs() < 0.01 && pa < 6e3, "zona morta {x} {pa}");
}

#[test]
fn valvula_de_controle_segue_a_tensao_do_rotulo() {
    let (mut r, rep) = circuit(
        vec![pot("U", -5.0), class("Y", "ET.Relay.ValveContSolenoid"), class("V", "Hyd.Proportional.DirectionalValve43_02")],
        vec![json!(["V24.A", "Y.A"]), json!(["G.p", "Y.B"]), json!(["U.A", "Y.C"]), json!(["Y.S", "V.S"])],
    );
    r.advance(0.1, false).unwrap();
    let x = output(&mut r, &rep, "V", "PIC_x");
    assert!((x + 0.5).abs() < 0.01, "x com −5 V {x}");
}

#[test]
fn estrangulador_proporcional_pela_corrente() {
    let run = |u: f64| {
        let (mut comps, mut groups) = amplifier("K", 1, u);
        comps.extend([
            source("S", 10.0, 2e7),
            class("V", "Hyd.Proportional.ThrottleValve"),
            class("T", "Hyd.Supply.Tank"),
            class("M", "Hyd.Sensor.Manometer"),
        ]);
        groups.extend([json!(["K.A", "V.S"]), json!(["S.A", "V.A", "M.A"]), json!(["V.B", "T.A"])]);
        let (mut r, rep) = circuit(comps, groups);
        r.advance(0.3, false).unwrap();
        p(&mut r, &rep, "M")
    };
    // Aberta: 0,1·10² bar = 1 MPa; metade da corrente, borda triangular: 16 MPa.
    let full = run(10.0);
    assert!((full - 1e6).abs() < 5e4, "aberta {full}");
    let half = run(5.0);
    assert!((half - 1.6e7).abs() < 5e5, "metade {half}");
}

#[test]
fn alivios_proporcionais_ajustam_pela_corrente() {
    for (cls, pilot) in [("Hyd.Proportional.PressureReliefValve", false), ("Hyd.Proportional.PressureReliefValvePiloted", true)] {
        let (mut comps, mut groups) = amplifier("K", 1, 5.0);
        comps.extend([source("S", 5.0, 2e7), class("V", cls), class("T", "Hyd.Supply.Tank"), class("M", "Hyd.Sensor.Manometer")]);
        groups.extend([json!(["K.A", "V.S"]), json!(["S.A", "V.A", "M.A"])]);
        groups.push(if pilot { json!(["T.A", "V.B", "V.Y"]) } else { json!(["T.A", "V.B"]) });
        let (mut r, rep) = circuit(comps, groups);
        r.advance(0.5, false).unwrap();
        let set = output(&mut r, &rep, "V", "p0_total");
        assert!((set - 5e6).abs() < 1e3, "{cls}: ajuste {set}");
        let pa = p(&mut r, &rep, "M");
        assert!(pa > 5e6 && pa < 6e6, "{cls}: pressão {pa}");
    }
}

#[test]
fn redutoras_proporcionais_ajustam_pela_corrente() {
    // 3 vias: 5,5 V → i = 0,55 → (0,55 − 0,1)/0,9 de 11 MPa = 5,5 MPa.
    let (mut comps, mut groups) = amplifier("K", 1, 5.5);
    comps.extend([
        source("S", 2.0, 2e7),
        class("V", "Hyd.Proportional.PressureReducingValve3Way"),
        class("T", "Hyd.Supply.Tank"),
        class("M", "Hyd.Sensor.Manometer"),
    ]);
    groups.extend([json!(["K.A", "V.S"]), json!(["S.A", "V.P"]), json!(["V.A", "M.A"]), json!(["V.T", "T.A"])]);
    let (mut r, rep) = circuit(comps, groups);
    r.advance(1.0, false).unwrap();
    let set = output(&mut r, &rep, "V", "p_set");
    assert!((set - 5.5e6).abs() < 1e3, "ajuste {set}");
    let pa = p(&mut r, &rep, "M");
    assert!(pa > 5.2e6 && pa < 5.6e6, "saída {pa}");
    // Pilotada: 5 V → 1,5 MPa em A, referida a X no tanque.
    let (mut comps, mut groups) = amplifier("K", 1, 5.0);
    comps.extend([
        source("S", 2.0, 2e7),
        class("V", "Hyd.Proportional.PressureReducingValvePiloted"),
        class("T", "Hyd.Supply.Tank"),
        class("M", "Hyd.Sensor.Manometer"),
    ]);
    groups.extend([json!(["K.A", "V.S"]), json!(["S.A", "V.B"]), json!(["V.A", "M.A"]), json!(["V.X", "T.A"])]);
    let (mut r, rep) = circuit(comps, groups);
    r.advance(1.0, false).unwrap();
    let pa = p(&mut r, &rep, "M");
    assert!(pa > 1.4e6 && pa < 1.52e6, "pilotada {pa}");
}

#[test]
fn alavanca_6_3_fecha_o_centro_aberto_e_alimenta_a() {
    let run = |x: f64| {
        let (mut r, rep) = circuit(
            vec![
                source("S", 10.0, 2e7),
                with("V", "Hyd.Proportional.DirectionalValve63WithHandLever", json!({"xStep": x})),
                orifice("O", 1.0),
                class("T", "Hyd.Supply.Tank"),
                class("MP", "Hyd.Sensor.Manometer"),
                class("MA", "Hyd.Sensor.Manometer"),
            ],
            vec![json!(["S.A", "V.P1", "V.P2", "MP.A"]), json!(["V.A", "O.A", "MA.A"]), json!(["T.A", "V.T1", "V.T2", "O.B"])],
        );
        r.advance(1.0, false).unwrap();
        (p(&mut r, &rep, "MP"), p(&mut r, &rep, "MA"), output(&mut r, &rep, "V", "PIC_DV_x"))
    };
    // Centro: tudo pelo canal aberto, 0,045·10² bar.
    let (pp, pa, x) = run(0.0);
    assert!((pp - 4.5e5).abs() < 5e4 && pa.abs() < 1e4 && x.abs() < 1e-9, "centro {pp} {pa} {x}");
    // Curso todo: 10 l/min por P2 → retenção → A → orifício de 1 bar·min²/l².
    let (pp, pa, x) = run(1.0);
    assert!((pa - 1e7).abs() < 5e5 && pp > pa && (x - 1.0).abs() < 1e-3, "curso todo {pp} {pa} {x}");
}

#[test]
fn joystick_pilota_o_bloco_ls() {
    let (mut r, rep) = circuit(
        vec![
            source("SJ", 2.0, 3e6),
            with("J", "Hyd.PressureValve.PilotValvesJoystick", json!({"adjustmentLeft": 0.5})),
            source("S", 10.0, 2e7),
            class("B", "Hyd.Proportional.MobileValveBlockLS"),
            orifice("O", 1.0),
            class("T", "Hyd.Supply.Tank"),
            class("MX", "Hyd.Sensor.Manometer"),
            class("MA", "Hyd.Sensor.Manometer"),
            class("ML", "Hyd.Sensor.Manometer"),
        ],
        vec![
            json!(["SJ.A", "J.P"]),
            json!(["J.X11", "B.C1", "MX.A"]),
            json!(["J.X12", "B.D1"]),
            json!(["S.A", "B.P"]),
            json!(["B.A1", "O.A", "MA.A"]),
            json!(["B.LS", "ML.A"]),
            json!(["T.A", "J.T", "B.T", "O.B"]),
        ],
    );
    r.advance(1.0, false).unwrap();
    // Meio curso do joystick: 0,75 MPa em X11.
    let px = p(&mut r, &rep, "MX");
    assert!(px > 7e5 && px < 7.6e5, "pilotagem {px}");
    // Carretel em (0,75 − 0,2)/1,3 = 0,423; a compensadora deixa 1,05 MPa na
    // borda: 4,33 l/min, 1,88 MPa no orifício de A1; LS acompanha A1.
    let x = output(&mut r, &rep, "B", "PIC_DV1_x");
    assert!((x - 0.423).abs() < 0.01, "carretel {x}");
    let pa = p(&mut r, &rep, "MA");
    assert!((pa - 1.88e6).abs() < 1e5, "carga {pa}");
    let pls = p(&mut r, &rep, "ML");
    assert!((pls - pa).abs() < 1e4, "LS {pls}");
}
