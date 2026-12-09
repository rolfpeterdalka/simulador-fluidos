//! Aceitação da técnica digital (21.7 e 21.14, partes do núcleo mínimo), com
//! circuitos montados pela descrição JSON e as classes do catálogo.

use serde_json::{Value, json};
use sf_acceptance::{changed_at, comp, output, param, start};
use sf_assembly::Report;
use sf_system::{Runner, Stop};

/// Potenciais dos conectores do componente `id`, na ordem do modelo.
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

// ---------------------------------------------------------------- 21.7

#[test]
fn porta_ttl_le_0_7_v_como_baixo_e_2_1_v_como_alto() {
    let (mut r, rep) = start(with_sources(
        &[("V1", 0.7), ("V5", 5.0)],
        vec![json!({"id": "U1", "class": "Digital.Electric_IO.AND"})],
        vec![json!(["V1.p", "U1.I0"]), json!(["V5.p", "U1.I1"])],
    ));
    let v = param(&r, &rep, "V1", "v");
    let mut t = 0.0;
    let mut q_at = |r: &mut Runner, u: f64| {
        r.set_param(v, u).unwrap();
        t += 0.01;
        r.advance(t, false).unwrap();
        volts(r, &rep, "U1")[2]
    };
    assert!(q_at(&mut r, 0.7).abs() < 1e-9);
    assert!((q_at(&mut r, 2.1) - 5.0).abs() < 1e-9);
    // Entre os limiares, o último valor lido.
    assert!((q_at(&mut r, 1.5) - 5.0).abs() < 1e-9);
    assert!(q_at(&mut r, 0.79).abs() < 1e-9);
    assert!(q_at(&mut r, 1.5).abs() < 1e-9);
}

#[test]
fn saida_ttl_alta_com_carga_de_1_kohm_fica_em_4_717_v() {
    let (mut r, rep) = start(with_sources(
        &[("V5", 5.0)],
        vec![json!({"id": "U1", "class": "Digital.Electric_IO.AND"}), json!({"id": "R1", "class": "ET.Basic.Resistor", "params": {"R": 1000.0}})],
        vec![json!(["V5.p", "U1.I0"]), json!(["V5.p", "U1.I1"]), json!(["U1.Q", "R1.p"]), json!(["R1.n", "G1.p"])],
    ));
    r.advance(0.01, false).unwrap();
    let q = volts(&mut r, &rep, "U1")[2];
    assert!((q - 4.717).abs() < 5e-4, "{q}");
}

#[test]
fn inversora_troca_com_o_atraso_sorteado_de_15_a_25_ns() {
    for seed in 1..=5 {
        let mut v = with_sources(&[("V1", 0.0)], vec![json!({"id": "U1", "class": "Digital.Electric_IO.Inverter"})], vec![json!(["V1.p", "U1.I"])]);
        v["options"] = json!({"seed": seed});
        let (mut r, rep) = start(v);
        r.advance(0.01, false).unwrap();
        assert!((volts(&mut r, &rep, "U1")[1] - 5.0).abs() < 1e-9);
        r.set_param(param(&r, &rep, "V1", "v"), 5.0).unwrap();
        r.advance(0.01 + 14.9e-9, false).unwrap();
        assert!((volts(&mut r, &rep, "U1")[1] - 5.0).abs() < 1e-9, "trocou antes de 15 ns");
        r.advance(0.01 + 25.1e-9, false).unwrap();
        assert!(volts(&mut r, &rep, "U1")[1].abs() < 1e-9, "não trocou até 25 ns");
    }
}

#[test]
fn entrada_do_modulo_logico_alta_a_10_5_v_e_baixa_a_9_5_v() {
    let (mut r, rep) = start(with_sources(&[("V1", 10.5)], vec![json!({"id": "I1", "class": "Digital.Logo.Switch"})], vec![json!(["V1.p", "I1.A"])]));
    r.advance(0.01, false).unwrap();
    assert_eq!(output(&mut r, &rep, "I1", "Q_Value"), 1.0);
    r.set_param(param(&r, &rep, "V1", "v"), 9.5).unwrap();
    r.advance(0.02, false).unwrap();
    assert_eq!(output(&mut r, &rep, "I1", "Q_Value"), 0.0);
}

#[test]
fn saida_do_modulo_logico_alta_poe_24_v_no_terminal() {
    let (mut r, rep) = start(with_sources(
        &[],
        vec![
            json!({"id": "H", "class": "Digital.Logo.Hi"}),
            json!({"id": "L", "class": "Digital.Logo.Lo"}),
            json!({"id": "Q1", "class": "Digital.Logo.OutputQ"}),
            json!({"id": "Q2", "class": "Digital.Logo.OutputQ"}),
            json!({"id": "R1", "class": "ET.Basic.Resistor", "params": {"R": 1000.0}}),
            json!({"id": "R2", "class": "ET.Basic.Resistor", "params": {"R": 1000.0}}),
        ],
        vec![
            json!(["H.Q", "Q1.I"]),
            json!(["L.Q", "Q2.I"]),
            json!(["Q1.A", "R1.p"]),
            json!(["R1.n", "G1.p"]),
            json!(["Q2.B", "R2.p"]),
            json!(["R2.n", "G1.p"]),
        ],
    ));
    r.advance(0.01, false).unwrap();
    assert!((volts(&mut r, &rep, "Q1")[0] - 24.0).abs() < 1e-3);
    // Saída baixa aberta: sem corrente no resistor, o terminal fica no
    // potencial do terra (que tem a resistência interna das fontes, 16.1).
    let (q2, ground) = (volts(&mut r, &rep, "Q2")[0], volts(&mut r, &rep, "G1")[0]);
    assert!((q2 - ground).abs() < 1e-9 && ground.abs() < 1e-4, "{q2} {ground}");
    assert_eq!(output(&mut r, &rep, "Q1", "Q_Value"), 1.0);
}

/// Q1 depois de soltar S e R juntos, na partida com a semente dada.
fn rs_race(seed: u64) -> bool {
    let mut v = with_sources(
        &[("V1", 5.0)],
        vec![json!({"id": "U1", "class": "Digital.Electric_IO.RS_Flipflop"})],
        vec![json!(["V1.p", "U1.S"]), json!(["V1.p", "U1.R"])],
    );
    v["options"] = json!({"seed": seed});
    let (mut r, rep) = start(v);
    r.advance(0.01, false).unwrap();
    let e = volts(&mut r, &rep, "U1");
    assert!(e[2].abs() < 1e-9 && e[3].abs() < 1e-9, "S = R = 1: Q1 = Q2 = 0");
    r.set_param(param(&r, &rep, "V1", "v"), 0.0).unwrap();
    r.advance(0.02, false).unwrap();
    let e = volts(&mut r, &rep, "U1");
    assert!((e[2] - 5.0).abs() + e[3].abs() < 1e-9 || e[2].abs() + (e[3] - 5.0).abs() < 1e-9, "{e:?}");
    e[2] > 2.5
}

#[test]
fn flip_flop_rs_solto_no_mesmo_instante_varia_entre_partidas() {
    let outcomes: Vec<bool> = (1..=20).map(rs_race).collect();
    assert!(outcomes.contains(&true) && outcomes.contains(&false), "{outcomes:?}");
}

// ---------------------------------------------------------------- 21.14

/// Um bloco do módulo lógico com entradas acionadas por clique (`In1`…),
/// constante alta em `En` quando pedida, e a saída `Out` em Q.
fn logic(class: &str, params: Value, inputs: &[&str], hi: &[&str]) -> (Runner, Report) {
    let mut components = vec![json!({"id": "B", "class": class, "params": params}), json!({"id": "Out", "class": "Digital.Logo.OutputQ"})];
    let mut connections = vec![json!(["B.Q", "Out.I"])];
    for (k, pin) in inputs.iter().enumerate() {
        let id = format!("In{}", k + 1);
        components.push(json!({"id": id, "class": "Digital.Logo.Switch"}));
        connections.push(json!([format!("{id}.B"), format!("B.{pin}")]));
    }
    if !hi.is_empty() {
        components.push(json!({"id": "H", "class": "Digital.Logo.Hi"}));
        connections.extend(hi.iter().map(|pin| json!(["H.Q", format!("B.{pin}")])));
    }
    start(json!({"components": components, "connections": connections}))
}

/// Aciona ou solta a entrada `In…` no instante `t`.
fn click(r: &mut Runner, rep: &Report, input: &str, t: f64, on: bool) {
    r.advance(t, false).unwrap();
    r.set_param(param(r, rep, input, "mode"), if on { 1.0 } else { 0.0 }).unwrap();
}

#[test]
fn retardo_na_ligacao_ignora_pulso_curto_e_segue_a_descida() {
    let (mut r, rep) = logic("Digital.Logo.SwitchOnDelay", json!({}), &["I"], &[]);
    click(&mut r, &rep, "In1", 1.0, true);
    r.advance(2.0, false).unwrap();
    assert!((output(&mut r, &rep, "B", "switchingTimeRel") - 2.0).abs() < 1e-9);
    click(&mut r, &rep, "In1", 3.0, false);
    assert_eq!(r.advance(4.0, true).unwrap(), Stop::Reached, "Q fica baixo no pulso de 2 s");
    click(&mut r, &rep, "In1", 4.0, true);
    assert!((changed_at(&mut r, 20.0) - 7.0).abs() < 1e-9);
    assert_eq!(output(&mut r, &rep, "Out", "Q_Value"), 1.0);
    click(&mut r, &rep, "In1", 8.0, false);
    assert!((changed_at(&mut r, 20.0) - 8.0).abs() < 1e-12);
    assert_eq!(output(&mut r, &rep, "Out", "Q_Value"), 0.0);
}

#[test]
fn retardo_no_desligamento_desce_3_s_depois_da_descida() {
    let (mut r, rep) = logic("Digital.Logo.SwitchOffDelay", json!({}), &["I1"], &[]);
    click(&mut r, &rep, "In1", 1.0, true);
    assert!((changed_at(&mut r, 20.0) - 1.0).abs() < 1e-12);
    click(&mut r, &rep, "In1", 2.0, false);
    r.advance(3.5, false).unwrap();
    assert!((output(&mut r, &rep, "B", "switchingTimeRel") - 1.5).abs() < 1e-9);
    assert!((changed_at(&mut r, 20.0) - 5.0).abs() < 1e-9);
    assert_eq!(output(&mut r, &rep, "Out", "Q_Value"), 0.0);
}

#[test]
fn contador_crescente_sobe_na_quinta_borda_e_r_zera_e_bloqueia() {
    // I1 = R, I2 = Cnt.
    let (mut r, rep) = logic("Digital.Logo.ForAndBackCounter", json!({}), &["I1", "I2"], &[]);
    for k in 1..=4 {
        click(&mut r, &rep, "In2", f64::from(k), true);
        click(&mut r, &rep, "In2", f64::from(k) + 0.5, false);
    }
    assert_eq!(r.advance(5.0, true).unwrap(), Stop::Reached);
    assert_eq!(output(&mut r, &rep, "B", "counter"), 4.0);
    click(&mut r, &rep, "In2", 5.0, true);
    assert!((changed_at(&mut r, 20.0) - 5.0).abs() < 1e-12);
    assert_eq!(output(&mut r, &rep, "B", "counter"), 5.0);
    click(&mut r, &rep, "In2", 5.5, false);
    click(&mut r, &rep, "In1", 6.0, true);
    assert!((changed_at(&mut r, 20.0) - 6.0).abs() < 1e-12);
    assert_eq!(output(&mut r, &rep, "B", "counter"), 0.0);
    // R alto bloqueia a contagem.
    click(&mut r, &rep, "In2", 7.0, true);
    r.advance(7.5, false).unwrap();
    assert_eq!(output(&mut r, &rep, "B", "counter"), 0.0);
}

#[test]
fn gatilho_de_frequencia_liga_com_7_hz_e_desliga_com_1_hz() {
    let (mut r, rep) = start(json!({
        "components": [
            {"id": "H", "class": "Digital.Logo.Hi"},
            {"id": "G", "class": "Digital.Logo.ImpulseGenerator", "params": {"delay": 1.0 / 14.0}},
            {"id": "B", "class": "Digital.Logo.FrequencySwitch"},
            {"id": "Out", "class": "Digital.Logo.OutputQ"}
        ],
        "connections": [["H.Q", "G.I"], ["G.Q", "B.I"], ["B.Q", "Out.I"]]
    }));
    assert!((changed_at(&mut r, 20.0) - 5.0).abs() < 1e-9, "sobe no fim do primeiro intervalo");
    assert_eq!(output(&mut r, &rep, "Out", "Q_Value"), 1.0);
    r.set_param(param(&r, &rep, "G", "delay"), 0.5).unwrap();
    assert!((changed_at(&mut r, 20.0) - 10.0).abs() < 1e-9, "desce no fim do intervalo seguinte");
    assert_eq!(output(&mut r, &rep, "Out", "Q_Value"), 0.0);
}

#[test]
fn temporizador_liga_de_10_a_30_s_e_repete_a_cada_60_s() {
    let (mut r, _) = logic("Digital.Logo.TimeSwitch", json!({}), &[], &[]);
    let times: Vec<f64> = (0..5).map(|_| changed_at(&mut r, 200.0)).collect();
    for (t, expected) in times.iter().zip([10.0, 30.0, 70.0, 90.0, 130.0]) {
        assert!((t - expected).abs() < 1e-9, "{times:?}");
    }
}

#[test]
fn gerador_simetrico_alterna_a_cada_0_5_s() {
    let (mut r, rep) = logic("Digital.Logo.ImpulseGenerator", json!({}), &[], &["I"]);
    assert_eq!(output(&mut r, &rep, "Out", "Q_Value"), 1.0);
    for k in 1..=6 {
        let t = changed_at(&mut r, 10.0);
        assert!((t - 0.5 * f64::from(k)).abs() < 1e-9, "{t}");
        assert_eq!(output(&mut r, &rep, "Out", "Q_Value"), f64::from((k + 1) % 2));
    }
}

#[test]
fn monoestavel_nao_redisparavel_da_um_pulso_de_10_ms() {
    for (retrigger, end) in [(0.0, 0.110), (1.0, 0.114)] {
        let (mut r, rep) = start(with_sources(
            &[("V1", 0.0)],
            vec![json!({"id": "U1", "class": "Digital.Electric_IO.Monoflop", "params": {"retriggerable": retrigger}})],
            vec![json!(["V1.p", "U1.I"])],
        ));
        let v = param(&r, &rep, "V1", "v");
        for (t, u) in [(0.1, 5.0), (0.101, 0.0), (0.104, 5.0), (0.105, 0.0)] {
            r.advance(t, false).unwrap();
            r.set_param(v, u).unwrap();
        }
        let mut q1_at = |t: f64| {
            r.advance(t, false).unwrap();
            volts(&mut r, &rep, "U1")[1]
        };
        assert!((q1_at(0.1005) - 5.0).abs() < 1e-9);
        assert!((q1_at(end - 1e-4) - 5.0).abs() < 1e-9, "redisparável = {retrigger}");
        assert!(q1_at(end + 1e-4).abs() < 1e-9, "redisparável = {retrigger}");
        assert!(q1_at(0.13).abs() < 1e-9);
    }
}

#[test]
fn contador_de_4_bits_conta_de_0_a_15_e_volta_a_0() {
    let (mut r, rep) =
        start(with_sources(&[("V1", 0.0)], vec![json!({"id": "U1", "class": "Digital.Electric_IO.CTR4"})], vec![json!(["V1.p", "U1.C"])]));
    let v = param(&r, &rep, "V1", "v");
    let mut t = 0.0;
    for k in 1..=17u32 {
        for u in [5.0, 0.0] {
            r.set_param(v, u).unwrap();
            t += 0.01;
            r.advance(t, false).unwrap();
        }
        let e = volts(&mut r, &rep, "U1");
        let count: u32 = (0..4).map(|bit| u32::from(e[2 + bit] > 2.5) << bit).sum();
        assert_eq!(count, k % 16, "{k}º pulso");
    }
}

// ---------------------------------------------------------------- demais blocos de 17.2

/// Os próximos `n` instantes de troca da saída `Out`, com o nível depois de cada um.
fn changes(r: &mut Runner, rep: &Report, n: usize) -> Vec<(f64, f64)> {
    (0..n)
        .map(|_| {
            let t = changed_at(r, 1000.0);
            (t, output(r, rep, "Out", "Q_Value"))
        })
        .collect()
}

fn assert_changes(got: &[(f64, f64)], expected: &[(f64, f64)]) {
    assert_eq!(got.len(), expected.len());
    for (g, e) in got.iter().zip(expected) {
        assert!((g.0 - e.0).abs() < 1e-9 && g.1 == e.1, "{got:?} ≠ {expected:?}");
    }
}

#[test]
fn portas_de_blocos_com_pinos_soltos() {
    for (class, solo, expected) in [
        ("Digital.Logo.AndThreeInputs", true, [1.0, 0.0]),
        ("Digital.Logo.NandThreeInputs", true, [0.0, 1.0]),
        ("Digital.Logo.OrThreeInputs", true, [1.0, 0.0]),
        ("Digital.Logo.NorThreeInputs", true, [0.0, 1.0]),
        ("Digital.Logo.Xor", true, [1.0, 0.0]),
        ("Digital.Logo.Not", false, [0.0, 1.0]),
    ] {
        let pin = if solo { "I1" } else { "I" };
        let (mut r, rep) = logic(class, json!({}), &[pin], &[]);
        click(&mut r, &rep, "In1", 1.0, true);
        r.advance(2.0, false).unwrap();
        assert_eq!(output(&mut r, &rep, "Out", "Q_Value"), expected[0], "{class} com a entrada alta");
        click(&mut r, &rep, "In1", 2.0, false);
        r.advance(3.0, false).unwrap();
        assert_eq!(output(&mut r, &rep, "Out", "Q_Value"), expected[1], "{class} com a entrada baixa");
    }
}

#[test]
fn e_com_borda_da_pulso_de_um_ciclo() {
    let (mut r, rep) = logic("Digital.Logo.AndThreeInputsWithRamp", json!({}), &["I1", "I2"], &[]);
    click(&mut r, &rep, "In1", 1.0, true);
    click(&mut r, &rep, "In2", 2.0, true);
    assert_changes(&changes(&mut r, &rep, 2), &[(2.0, 1.0), (2.001, 0.0)]);
    assert_eq!(r.advance(5.0, true).unwrap(), Stop::Reached);

    let (mut r, rep) = logic("Digital.Logo.NandThreeInputsWithRamp", json!({}), &["I1"], &[]);
    click(&mut r, &rep, "In1", 1.0, true);
    click(&mut r, &rep, "In1", 2.0, false);
    assert_changes(&changes(&mut r, &rep, 2), &[(2.0, 1.0), (2.001, 0.0)]);
}

#[test]
fn auto_retencao_com_r_prevalecendo_e_rele_de_impulso() {
    let (mut r, rep) = logic("Digital.Logo.SelfMaintainingRelay", json!({}), &["I1", "I2"], &[]);
    click(&mut r, &rep, "In1", 1.0, true);
    click(&mut r, &rep, "In1", 1.5, false);
    click(&mut r, &rep, "In2", 2.0, true);
    click(&mut r, &rep, "In1", 2.5, true);
    r.advance(3.0, false).unwrap();
    assert_eq!(output(&mut r, &rep, "Out", "Q_Value"), 0.0);

    let (mut r, rep) = logic("Digital.Logo.ImpulseRelay", json!({}), &["I1", "I2"], &[]);
    for k in 1..=3 {
        click(&mut r, &rep, "In1", f64::from(k), true);
        click(&mut r, &rep, "In1", f64::from(k) + 0.5, false);
    }
    r.advance(3.9, false).unwrap();
    assert_eq!(output(&mut r, &rep, "Out", "Q_Value"), 1.0);
    click(&mut r, &rep, "In2", 4.0, true);
    assert_changes(&changes(&mut r, &rep, 1), &[(4.0, 0.0)]);
}

#[test]
fn retardos_com_memoria_e_de_ligacao_e_desligamento() {
    let (mut r, rep) = logic("Digital.Logo.SwitchSaveOnDelay", json!({}), &["I1", "I2"], &[]);
    click(&mut r, &rep, "In1", 1.0, true);
    click(&mut r, &rep, "In1", 1.5, false);
    assert_changes(&changes(&mut r, &rep, 1), &[(4.0, 1.0)]);
    click(&mut r, &rep, "In2", 5.0, true);
    assert_changes(&changes(&mut r, &rep, 1), &[(5.0, 0.0)]);

    let (mut r, rep) = logic("Digital.Logo.SwitchOnOffDelay", json!({}), &["I"], &[]);
    click(&mut r, &rep, "In1", 1.0, true);
    assert_changes(&changes(&mut r, &rep, 1), &[(4.0, 1.0)]);
    click(&mut r, &rep, "In1", 10.0, false);
    assert_changes(&changes(&mut r, &rep, 1), &[(16.0, 0.0)]);
}

#[test]
fn reles_de_passagem_por_nivel_e_por_borda() {
    let (mut r, rep) = logic("Digital.Logo.WipingRelay", json!({}), &["I"], &[]);
    click(&mut r, &rep, "In1", 1.0, true);
    assert_changes(&changes(&mut r, &rep, 2), &[(1.0, 1.0), (4.0, 0.0)]);
    click(&mut r, &rep, "In1", 6.0, false);
    click(&mut r, &rep, "In1", 10.0, true);
    assert_changes(&changes(&mut r, &rep, 1), &[(10.0, 1.0)]);
    // Trg desce antes do fim do tempo: Q desce junto.
    click(&mut r, &rep, "In1", 11.0, false);
    assert_changes(&changes(&mut r, &rep, 1), &[(11.0, 0.0)]);

    let (mut r, rep) = logic("Digital.Logo.EdgeWipingRelay", json!({}), &["I"], &[]);
    click(&mut r, &rep, "In1", 1.0, true);
    assert_changes(&changes(&mut r, &rep, 2), &[(1.0, 1.0), (4.0, 0.0)]);
    click(&mut r, &rep, "In1", 6.0, false);
    click(&mut r, &rep, "In1", 10.0, true);
    click(&mut r, &rep, "In1", 11.0, false);
    click(&mut r, &rep, "In1", 12.0, true);
    assert_changes(&changes(&mut r, &rep, 1), &[(15.0, 0.0)]);
}

#[test]
fn gerador_assincrono_com_pulso_pausa_e_inversao() {
    let (mut r, rep) = logic("Digital.Logo.AsynchronousImpulseGenerator", json!({}), &["I2"], &["I1"]);
    assert_eq!(output(&mut r, &rep, "Out", "Q_Value"), 1.0);
    assert_changes(&changes(&mut r, &rep, 4), &[(3.0, 0.0), (4.0, 1.0), (7.0, 0.0), (8.0, 1.0)]);
    click(&mut r, &rep, "In1", 9.0, true);
    assert_changes(&changes(&mut r, &rep, 2), &[(9.0, 0.0), (11.0, 1.0)]);
}

#[test]
fn marcador_parte_do_valor_inicial_e_repete_a_entrada_um_ciclo_depois() {
    let (mut r, rep) = start(json!({
        "components": [
            {"id": "In1", "class": "Digital.Logo.Switch"},
            {"id": "M", "class": "Digital.Logo.BufferD", "params": {"startValue": 1.0}},
            {"id": "Out", "class": "Digital.Logo.OutputQ"}
        ],
        "connections": [["In1.B", "M.I"], ["M.Q", "Out.I"]]
    }));
    assert_eq!(output(&mut r, &rep, "M", "Q_Value"), 1.0);
    assert_changes(&changes(&mut r, &rep, 1), &[(0.001, 0.0)]);
    click(&mut r, &rep, "In1", 1.0, true);
    assert_changes(&changes(&mut r, &rep, 1), &[(1.001, 1.0)]);
}

/// Verificação 20 (5.14, 8.2): duas saídas digitais na mesma rede impedem a
/// partida, com a mensagem nomeando as duas.
#[test]
fn duas_saidas_digitais_ligadas_impedem_a_montagem() {
    let desc: sf_assembly::CircuitDesc = serde_json::from_value(json!({
        "components": [
            {"id": "S1", "class": "ET.Switch.MakeSwitchManualNoDetent"},
            {"id": "S2", "class": "ET.Switch.MakeSwitchManualNoDetent"}
        ],
        "connections": [["S1.S", "S2.S"]]
    }))
    .unwrap();
    let message = match sf_assembly::assemble(&desc, &sf_assembly::Registry::standard()) {
        Err(e) => e.to_string(),
        Ok(asm) => match asm.into_runner() {
            Err(e) => e.to_string(),
            Ok(_) => panic!("montou com duas saídas na mesma rede"),
        },
    };
    assert!(message.contains("saídas digitais ligadas entre si: S1.S e S2.S"), "{message}");
}
