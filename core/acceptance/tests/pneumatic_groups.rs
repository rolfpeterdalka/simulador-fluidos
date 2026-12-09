//! Grupos de válvulas pneumáticas, terminal de válvulas e bloco de segurança
//! (14.14, D123).

use serde_json::{Value, json};
use sf_acceptance::{comp, output, param, start};
use sf_assembly::Report;
use sf_system::Runner;

const P_ATM: f64 = 101_325.0;

/// Pressão relativa (Pa) no conector `port` do componente `id`.
fn rel(r: &mut Runner, rep: &Report, id: &str, port: usize) -> f64 {
    r.port_values_now(comp(rep, id)).0[port] - P_ATM
}

fn circuit(components: Vec<Value>, connections: Vec<Value>) -> (Runner, Report) {
    start(json!({"components": components, "connections": connections, "options": {"atmosphericPressure": P_ATM}}))
}

#[test]
fn alternadora_e_simultaneidade_triplas() {
    let (mut r, rep) = circuit(
        vec![
            json!({"id": "S", "class": "Pneu.Supply.AirSupply"}),
            json!({"id": "OU", "class": "Pneu.ValveGroup.ShuttleValve3x"}),
            json!({"id": "E", "class": "Pneu.ValveGroup.TwoPressureValve3x"}),
            json!({"id": "M1", "class": "Pneu.Sensor.Manometer"}),
            json!({"id": "M2", "class": "Pneu.Sensor.Manometer"}),
            json!({"id": "M3", "class": "Pneu.Sensor.Manometer"}),
        ],
        vec![
            // OU: só uma entrada com ar (a outra escapa) já pressuriza a saída.
            json!(["S.A", "OU.C11"]),
            json!(["OU.C12", "M1.A"]),
            // E: uma entrada só não passa; as duas passam.
            json!(["S.A", "E.C11"]),
            json!(["E.C12", "M2.A"]),
            json!(["S.A", "E.C21"]),
            json!(["S.A", "E.C23"]),
            json!(["E.C22", "M3.A"]),
        ],
    );
    r.advance(0.5, false).unwrap();
    let (ou, e1, e2) = (output(&mut r, &rep, "M1", "p"), output(&mut r, &rep, "M2", "p"), output(&mut r, &rep, "M3", "p"));
    assert!(ou > 5.9e5, "OU {ou}");
    assert!(e1.abs() < 1e3, "E com uma entrada {e1}");
    assert!(e2 > 5.9e5, "E com as duas {e2}");
    assert_eq!(output(&mut r, &rep, "OU", "PIC_SV1_x"), 1.0);
}

/// Temporizadora de grupo com ar em C1 desde a partida: instante da troca.
fn delay_switch(class: &str, level: f64) -> (f64, Runner, Report) {
    let (mut r, rep) = circuit(
        vec![
            json!({"id": "S", "class": "Pneu.Supply.AirSupply"}),
            json!({"id": "T", "class": class, "params": {"level": level}}),
            json!({"id": "M", "class": "Pneu.Sensor.Manometer"}),
        ],
        vec![json!(["S.A", "T.C1"]), json!(["T.C2", "M.A"])],
    );
    let mut t = 0.0;
    while output(&mut r, &rep, "T", "PIC_DV_x") == 0.0 && t < 20.0 {
        t += 0.01;
        r.advance(t, false).unwrap();
    }
    (t, r, rep)
}

#[test]
fn temporizadoras_de_grupo_retardam_pelo_enchimento() {
    let (t_full, mut r, rep) = delay_switch("Pneu.ValveGroup.Timer3", 1.0);
    assert!(t_full > 0.02 && t_full < 5.0, "retardo {t_full}");
    r.advance(t_full + 0.5, false).unwrap();
    assert!(output(&mut r, &rep, "M", "p") > 5.9e5, "NF abre 1→2 depois do retardo");
    let (t_half, ..) = delay_switch("Pneu.ValveGroup.Timer3", 0.3);
    assert!(t_half > 2.0 * t_full, "nível menor, retardo maior: {t_half} e {t_full}");
    let (_, mut r, rep) = delay_switch("Pneu.ValveGroup.Timer4", 1.0);
    let t = r.time();
    r.advance(t + 0.5, false).unwrap();
    assert!(output(&mut r, &rep, "M", "p").abs() < 1e3, "NA fecha 1→2 e escapa");
}

#[test]
fn reguladora_dupla_estrangula_cada_sentido_pelo_seu_nivel() {
    let flow = |level1: f64, level2: f64, forward: bool| {
        let (a, b) = if forward { ("V.C1", "V.C2") } else { ("V.C2", "V.C1") };
        let (mut r, rep) = circuit(
            vec![
                json!({"id": "S", "class": "Pneu.Supply.AirSupply"}),
                json!({"id": "V", "class": "Pneu.FlowValve.TwoThrottleCheckValves", "params": {"level1": level1, "level2": level2}}),
            ],
            vec![json!(["S.A", a])],
        );
        let _ = b;
        r.advance(0.3, false).unwrap();
        r.port_values_now(comp(&rep, "V")).1[if forward { 0 } else { 1 }]
    };
    let f_full = flow(1.0, 1.0, true);
    let f_closed1 = flow(0.2, 1.0, true);
    let r_closed1 = flow(0.2, 1.0, false);
    assert!(f_full > 0.0 && f_closed1 < 0.5 * f_full, "{f_full} {f_closed1}");
    assert!(r_closed1 > 0.9 * f_full, "o nível 1 não estrangula o sentido de C2 para C1: {r_closed1} {f_full}");
}

#[test]
fn desviadora_3_2_pela_posicao() {
    let (mut r, rep) = circuit(
        vec![
            json!({"id": "S", "class": "Pneu.Supply.AirSupply"}),
            json!({"id": "V", "class": "Pneu.DirectionalValveNC.ThreeTwo01"}),
            json!({"id": "M2", "class": "Pneu.Sensor.Manometer"}),
            json!({"id": "M3", "class": "Pneu.Sensor.Manometer"}),
        ],
        vec![json!(["S.A", "V.C1"]), json!(["V.C2", "M2.A"]), json!(["V.C3", "M3.A"])],
    );
    r.advance(0.3, false).unwrap();
    assert!(rel(&mut r, &rep, "M2", 0) > 5.9e5 && rel(&mut r, &rep, "M3", 0) < 6e5);
    r.set_param(param(&r, &rep, "V", "posNo"), 2.0).unwrap();
    r.advance(0.6, false).unwrap();
    assert!(rel(&mut r, &rep, "M3", 0) > 5.9e5);
    assert_eq!(output(&mut r, &rep, "V", "PIC_x"), 1.0);
}

#[test]
fn amplificador_de_baixa_pressao_comuta_com_0_01_mpa() {
    let (mut r, rep) = circuit(
        vec![
            json!({"id": "S", "class": "Pneu.Supply.AirSupply"}),
            json!({"id": "X", "class": "Pneu.Supply.AirSupply", "params": {"pNom": 0.0}}),
            json!({"id": "A", "class": "Pneu.ValveGroup.LowPressureAmplifier"}),
            json!({"id": "M", "class": "Pneu.Sensor.Manometer"}),
        ],
        vec![json!(["S.A", "A.C1"]), json!(["X.A", "A.PL"]), json!(["A.C2", "M.A"])],
    );
    r.advance(0.3, false).unwrap();
    assert!(output(&mut r, &rep, "M", "p").abs() < 1e3);
    r.set_param(param(&r, &rep, "X", "pNom"), 1e4).unwrap();
    r.advance(0.8, false).unwrap();
    assert!(output(&mut r, &rep, "M", "p") > 5.9e5);
}

/// Bloco bimanual: a segunda entrada chega `gap` segundos depois da primeira.
fn two_hand(gap: f64) -> f64 {
    let (mut r, rep) = circuit(
        vec![
            json!({"id": "S1", "class": "Pneu.Supply.AirSupply", "params": {"pNom": 0.0}}),
            json!({"id": "S2", "class": "Pneu.Supply.AirSupply", "params": {"pNom": 0.0}}),
            json!({"id": "B", "class": "Pneu.ValveGroup.ControlBlockForTwoHandStart"}),
            json!({"id": "M", "class": "Pneu.Sensor.Manometer"}),
        ],
        vec![json!(["S1.A", "B.C11"]), json!(["S2.A", "B.C12"]), json!(["B.C2", "M.A"])],
    );
    r.advance(0.2, false).unwrap();
    r.set_param(param(&r, &rep, "S1", "pNom"), 6e5).unwrap();
    r.advance(0.2 + gap, false).unwrap();
    r.set_param(param(&r, &rep, "S2", "pNom"), 6e5).unwrap();
    r.advance(1.5 + gap, false).unwrap();
    output(&mut r, &rep, "M", "p")
}

#[test]
fn bloco_bimanual_exige_as_duas_entradas_em_meio_segundo() {
    assert!(two_hand(0.3) > 5.5e5);
    assert!(two_hand(0.8).abs() < 1e3);
}

/// Solenoide de válvula com a fonte `U` e o sinal E ligado ao conector de rótulo `to`.
fn solenoid(id: &str, to: &str) -> (Vec<Value>, Vec<Value>) {
    (
        vec![
            json!({"id": format!("U{id}"), "class": "Generic.EffortSource", "params": {"E": 0}}),
            json!({"id": format!("Y{id}"), "class": "ET.Relay.ValveSolenoid"}),
        ],
        vec![
            json!([format!("U{id}.a"), format!("Y{id}.A")]),
            json!([format!("Y{id}.B"), "GND.a"]),
            json!([format!("U{id}.b"), "GND.a"]),
            json!([format!("Y{id}.E"), to]),
        ],
    )
}

#[test]
fn disco_m_do_terminal_comuta_com_o_atraso() {
    let (mut comps, mut conns) = solenoid("1", "D.E");
    comps.extend([
        json!({"id": "GND", "class": "Generic.FixedEffort"}),
        json!({"id": "S", "class": "Pneu.Supply.AirSupply"}),
        json!({"id": "P", "class": "Pneu.Supply.BlindPlug"}),
        json!({"id": "D", "class": "Pneu.\u{2026}.\u{2026}_M"}),
        json!({"id": "M2", "class": "Pneu.Sensor.Manometer"}),
        json!({"id": "M4", "class": "Pneu.Sensor.Manometer"}),
    ]);
    conns.extend([json!(["S.A", "D.C1L"]), json!(["P.A", "D.C1R"]), json!(["D.C2", "M2.A"]), json!(["D.C4", "M4.A"])]);
    let (mut r, rep) = circuit(comps, conns);
    r.advance(0.5, false).unwrap();
    assert!(output(&mut r, &rep, "M2", "p") > 5.9e5 && output(&mut r, &rep, "M4", "p").abs() < 1e3);
    assert_eq!(output(&mut r, &rep, "D", "posNo"), 2.0);
    r.set_param(param(&r, &rep, "U1", "E"), 24.0).unwrap();
    r.advance(0.511, false).unwrap();
    assert_eq!(output(&mut r, &rep, "D", "PIC_x"), 0.0, "antes de onDelay");
    r.advance(0.513, false).unwrap();
    assert_eq!(output(&mut r, &rep, "D", "PIC_x"), 1.0, "depois de onDelay");
    r.advance(1.0, false).unwrap();
    let (p4, p2) = (output(&mut r, &rep, "M4", "p"), output(&mut r, &rep, "M2", "p"));
    assert!(p4 > 5.9e5 && p2.abs() < 1e3, "{p4} {p2} {:?}", r.port_values_now(comp(&rep, "D")));
}

#[test]
fn bloco_de_seguranca_so_libera_com_os_dois_canais() {
    let (mut comps, mut conns) = solenoid("1", "B.E1");
    let (c2, k2) = solenoid("2", "B.E2");
    comps.extend(c2);
    conns.extend(k2);
    comps.extend([
        json!({"id": "GND", "class": "Generic.FixedEffort"}),
        json!({"id": "S", "class": "Pneu.Supply.AirSupply"}),
        json!({"id": "B", "class": "Pneu.ValveGroup.ControlBlock_\u{2026}", "options": {"variant": "1"}}),
        json!({"id": "M", "class": "Pneu.Sensor.Manometer"}),
    ]);
    conns.extend([json!(["S.A", "B.C1"]), json!(["B.C2", "M.A"])]);
    let (mut r, rep) = circuit(comps, conns);
    r.advance(0.3, false).unwrap();
    r.set_param(param(&r, &rep, "U1", "E"), 24.0).unwrap();
    r.advance(0.8, false).unwrap();
    assert!(output(&mut r, &rep, "M", "p").abs() < 1e3, "um canal só");
    assert_eq!(output(&mut r, &rep, "B", "PIC1_x"), 1.0);
    r.set_param(param(&r, &rep, "U2", "E"), 24.0).unwrap();
    r.advance(1.3, false).unwrap();
    assert!(output(&mut r, &rep, "M", "p") > 5.9e5, "os dois canais");
}

/// Módulos passo a passo (D128): o tipo B começa ativo; a condição X1 liga
/// o passo seguinte (tipo A), que repõe o primeiro pela linha Zn.
#[test]
fn modulos_passo_a_passo_avancam_e_repoem() {
    let (mut r, rep) = circuit(
        vec![
            json!({"id": "S", "class": "Pneu.Supply.AirSupply"}),
            json!({"id": "X1", "class": "Pneu.Supply.AirSupply", "params": {"pNom": 0.0}}),
            json!({"id": "X2", "class": "Pneu.Supply.AirSupply", "params": {"pNom": 0.0}}),
            json!({"id": "L", "class": "Pneu.Supply.AirSupply", "params": {"pNom": 0.0}}),
            json!({"id": "B", "class": "Pneu.ValveGroup.\u{2026}B_01"}),
            json!({"id": "A", "class": "Pneu.ValveGroup.\u{2026}A_01"}),
            json!({"id": "M1", "class": "Pneu.Sensor.Manometer"}),
            json!({"id": "M2", "class": "Pneu.Sensor.Manometer"}),
        ],
        vec![
            json!(["S.A", "B.C3"]),
            json!(["B.C7", "A.C3"]),
            json!(["L.A", "B.C4"]),
            json!(["B.C8", "A.C4"]),
            json!(["B.C5", "A.C1"]),
            json!(["A.C2", "B.C6"]),
            json!(["X1.A", "B.C10"]),
            json!(["X2.A", "A.C10"]),
            json!(["B.C9", "M1.A"]),
            json!(["A.C9", "M2.A"]),
        ],
    );
    r.advance(0.5, false).unwrap();
    assert!(output(&mut r, &rep, "M1", "p") > 5.9e5, "passo 1 ativo");
    assert!(output(&mut r, &rep, "M2", "p").abs() < 1e3, "passo 2 parado");
    r.set_param(param(&r, &rep, "X1", "pNom"), 6e5).unwrap();
    r.advance(1.0, false).unwrap();
    assert!(output(&mut r, &rep, "M2", "p") > 5.9e5, "passo 2 ativo");
    assert!(output(&mut r, &rep, "M1", "p").abs() < 1e3, "passo 1 reposto");
    assert_eq!(output(&mut r, &rep, "B", "indMode"), 0.0);
    // A linha L volta ao passo inicial.
    r.set_param(param(&r, &rep, "X1", "pNom"), 0.0).unwrap();
    r.set_param(param(&r, &rep, "L", "pNom"), 6e5).unwrap();
    r.advance(1.5, false).unwrap();
    assert!(output(&mut r, &rep, "M1", "p") > 5.9e5, "partida: passo 1");
    assert!(output(&mut r, &rep, "M2", "p").abs() < 1e3, "partida: passo 2 reposto");
    // Comando à mão (posNoWanted): 1 liga o passo 2, que repõe o 1; 2 repõe.
    r.set_param(param(&r, &rep, "L", "pNom"), 0.0).unwrap();
    r.set_param(param(&r, &rep, "A", "posNoWanted"), 1.0).unwrap();
    r.advance(2.0, false).unwrap();
    assert!(output(&mut r, &rep, "M2", "p") > 5.9e5, "à mão: passo 2 ligado");
    assert!(output(&mut r, &rep, "M1", "p").abs() < 1e3, "à mão: passo 1 reposto");
    r.set_param(param(&r, &rep, "A", "posNoWanted"), 2.0).unwrap();
    r.advance(2.5, false).unwrap();
    assert!(output(&mut r, &rep, "M2", "p").abs() < 1e3, "à mão: passo 2 reposto");
}

/// Sequenciador compacto (D128): avança com as condições, volta ao passo 1
/// com AUTO e com L.
#[test]
fn sequenciador_compacto_avanca_pelas_condicoes() {
    let mut comps = vec![
        json!({"id": "S", "class": "Pneu.Supply.AirSupply"}),
        json!({"id": "Q", "class": "Pneu.ValveGroup.\u{2026}stepper"}),
        json!({"id": "X1", "class": "Pneu.Supply.AirSupply", "params": {"pNom": 0.0}}),
        json!({"id": "AU", "class": "Pneu.Supply.AirSupply", "params": {"pNom": 0.0}}),
    ];
    let mut conns = vec![json!(["S.A", "Q.P"]), json!(["X1.A", "Q.X1"]), json!(["AU.A", "Q.AUTO"])];
    for k in [1, 2, 12] {
        comps.push(json!({"id": format!("M{k}"), "class": "Pneu.Sensor.Manometer"}));
        conns.push(json!([format!("Q.A{k}"), format!("M{k}.A")]));
    }
    // Passo 2 se pula pela própria saída; do 3 ao 12, também.
    conns.push(json!(["Q.A2", "Q.X2"]));
    for k in 3..=12 {
        conns.push(json!([format!("Q.A{k}"), format!("Q.X{k}")]));
    }
    let (mut r, rep) = circuit(comps, conns);
    r.advance(0.3, false).unwrap();
    assert!(output(&mut r, &rep, "M1", "p") > 5.9e5, "passo 1");
    r.set_param(param(&r, &rep, "X1", "pNom"), 6e5).unwrap();
    r.advance(1.0, false).unwrap();
    // Sem AUTO, a cadeia corre até o passo 12 e para.
    assert!(output(&mut r, &rep, "M1", "p").abs() < 1e3, "passo 1 reposto");
    assert!(output(&mut r, &rep, "M2", "p").abs() < 1e3, "passo 2 passou");
    assert!(output(&mut r, &rep, "M12", "p") > 5.9e5, "parado no passo 12");
    // Com AUTO, volta ao passo 1, que espera X1.
    r.set_param(param(&r, &rep, "X1", "pNom"), 0.0).unwrap();
    r.set_param(param(&r, &rep, "AU", "pNom"), 6e5).unwrap();
    r.advance(2.0, false).unwrap();
    assert!(output(&mut r, &rep, "M1", "p") > 5.9e5, "de volta ao passo 1");
    assert!(output(&mut r, &rep, "M12", "p").abs() < 1e3, "passo 12 reposto");
}
