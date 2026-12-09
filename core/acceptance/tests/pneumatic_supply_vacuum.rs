//! Alimentação e vácuo fora do núcleo mínimo (14.4, 14.12, D124): unidades
//! de tratamento 02 e 03, válvula de partida, separador de sistemas, ejetor
//! com expulsor, válvula de vácuo, válvula de eficiência, ventosa FS4 e chave
//! de vácuo.

use serde_json::{Value, json};
use sf_acceptance::{output, param, start};
use sf_assembly::Report;
use sf_system::Runner;

const P_ATM: f64 = 101_325.0;

fn circuit(components: Vec<Value>, connections: Vec<Value>) -> (Runner, Report) {
    start(json!({"components": components, "connections": connections, "options": {"atmosphericPressure": P_ATM}}))
}

fn set(r: &mut Runner, rep: &Report, id: &str, name: &str, v: f64) {
    let i = param(r, rep, id, name);
    r.set_param(i, v).unwrap();
}

#[test]
fn unidades_de_tratamento_02_e_03_regulam_a_saida() {
    for class in ["Pneu.Supply.AirServiceUnit02", "Pneu.Supply.AirServiceUnit03"] {
        let (mut r, rep) = circuit(
            vec![
                json!({"id": "S", "class": "Pneu.Supply.AirSupply"}),
                json!({"id": "U", "class": class}),
                json!({"id": "M", "class": "Pneu.Sensor.Manometer"}),
            ],
            vec![json!(["S.A", "U.C1"]), json!(["U.C2", "M.A"])],
        );
        r.advance(1.0, false).unwrap();
        let p = output(&mut r, &rep, "M", "p");
        assert!((p - 4e5).abs() < 2e4, "{class}: {p}");
    }
}

#[test]
fn valvula_de_partida_abre_e_escapa_pela_posicao() {
    let (mut r, rep) = circuit(
        vec![
            json!({"id": "S", "class": "Pneu.Supply.AirSupply"}),
            json!({"id": "V", "class": "Pneu.Supply.StartupValve"}),
            json!({"id": "M", "class": "Pneu.Sensor.Manometer"}),
        ],
        vec![json!(["S.A", "V.C1"]), json!(["V.C2", "M.A"])],
    );
    r.advance(1.0, false).unwrap();
    assert!(output(&mut r, &rep, "M", "p").abs() < 1e3, "fechada: C2 em escape");
    let regulated = output(&mut r, &rep, "V", "p_manometer");
    assert!((regulated - 4e5).abs() < 2e4, "manômetro do regulador {regulated}");
    set(&mut r, &rep, "V", "posNo", 2.0);
    r.advance(3.0, false).unwrap();
    let open = output(&mut r, &rep, "M", "p");
    assert!((open - 4e5).abs() < 2e4, "aberta {open}");
    assert_eq!(output(&mut r, &rep, "V", "PIC_DV_x"), 1.0);
    set(&mut r, &rep, "V", "posNo", 1.0);
    r.advance(4.0, false).unwrap();
    assert!(output(&mut r, &rep, "M", "p").abs() < 1e3, "fechada de novo, C2 escapa");
}

#[test]
fn separador_de_sistemas_nao_liga_as_pontas() {
    let (mut r, rep) = circuit(
        vec![
            json!({"id": "S", "class": "Pneu.Supply.AirSupply"}),
            json!({"id": "L", "class": "Pneu.Supply.SystemSeparator"}),
            json!({"id": "M", "class": "Pneu.Sensor.Manometer"}),
            json!({"id": "F", "class": "Pneu.Supply.SystemSeparator"}),
        ],
        vec![json!(["S.A", "L.A"]), json!(["L.B", "M.A"])],
    );
    r.advance(0.5, false).unwrap();
    assert!(output(&mut r, &rep, "M", "p").abs() < 1.0);
    assert!(rep.open_ports.iter().all(|n| !n.starts_with("F.") && !n.starts_with("L.")), "{:?}", rep.open_ports);
}

/// Alimentação do ejetor pela válvula de partida (`posNo` 2 liga, 1 escapa).
fn ejector_circuit(ejector: &str, extra: Vec<Value>, links: Vec<Value>) -> (Runner, Report) {
    let mut components = vec![
        json!({"id": "S", "class": "Pneu.Supply.AirSupply"}),
        json!({"id": "V", "class": "Pneu.Supply.StartupValve", "params": {"p0_r": 6e5}}),
        json!({"id": "EJ", "class": ejector}),
        json!({"id": "M", "class": "Pneu.Sensor.Manometer"}),
    ];
    components.extend(extra);
    let mut connections = vec![json!(["S.A", "V.C1"]), json!(["V.C2", "EJ.C1"]), json!(["EJ.C2", "M.A"])];
    connections.extend(links);
    circuit(components, connections)
}

#[test]
fn ejetor_com_expulsor_sopra_ao_desligar() {
    let cup = || vec![json!({"id": "K", "class": "Pneu.Vacuum.VacuumSuctionCup", "params": {"attached": 1.0}})];
    let (mut r, rep) = ejector_circuit("Pneu.Vacuum.VacuumGeneratorEjectorPulseValve", cup(), vec![json!(["EJ.C2", "K.A"])]);
    set(&mut r, &rep, "V", "posNo", 2.0);
    r.advance(2.0, false).unwrap();
    let vacuum = output(&mut r, &rep, "M", "p");
    assert!(vacuum < -6e4, "vácuo com alimentação {vacuum}");
    assert_eq!(output(&mut r, &rep, "K", "PIC_x2"), 1.0, "peça presa");
    set(&mut r, &rep, "V", "posNo", 1.0);
    let (mut peak, mut pulse) = (f64::MIN, 0.0_f64);
    for k in 1..=100 {
        r.advance(2.0 + 0.01 * f64::from(k), false).unwrap();
        peak = peak.max(output(&mut r, &rep, "M", "p"));
        pulse = pulse.max(output(&mut r, &rep, "EJ", "PIC_x"));
    }
    assert!(peak > 0.0 && pulse > 0.5, "impulso solta a peça: {peak} {pulse}");
    assert_eq!(output(&mut r, &rep, "K", "PIC_x2"), 0.0);

    // Sem expulsor, o vácuo fica preso na ventosa vedada.
    let (mut r, rep) = ejector_circuit("Pneu.Vacuum.VacuumGenerator_05H", cup(), vec![json!(["EJ.C2", "K.A"])]);
    set(&mut r, &rep, "V", "posNo", 2.0);
    r.advance(2.0, false).unwrap();
    set(&mut r, &rep, "V", "posNo", 1.0);
    r.advance(3.0, false).unwrap();
    assert!(output(&mut r, &rep, "M", "p") < -6e4);
}

#[test]
fn valvula_de_vacuo_comuta_com_o_vacuo_do_piloto() {
    let (mut r, rep) = ejector_circuit(
        "Pneu.Vacuum.VacuumGenerator_05H",
        vec![json!({"id": "VV", "class": "Pneu.Vacuum.VacuumActuator"}), json!({"id": "MO", "class": "Pneu.Sensor.Manometer"})],
        vec![json!(["EJ.C2", "VV.C3"]), json!(["S.A", "VV.C1"]), json!(["VV.C2", "MO.A"])],
    );
    r.advance(1.0, false).unwrap();
    assert_eq!(output(&mut r, &rep, "VV", "PIC_DV_x"), 0.0);
    assert!(output(&mut r, &rep, "MO", "p").abs() < 1e3, "sem vácuo, fechada");
    set(&mut r, &rep, "V", "posNo", 2.0);
    r.advance(3.0, false).unwrap();
    assert_eq!(output(&mut r, &rep, "VV", "PIC_DV_x"), 1.0);
    assert!(output(&mut r, &rep, "MO", "p") > 5.9e5, "com vácuo, 1→2");
}

#[test]
fn valvula_de_eficiencia_preserva_o_vacuo_das_outras_ventosas() {
    let vacuum_with = |efficiency: bool| {
        let mut extra = vec![
            json!({"id": "K1", "class": "Pneu.Vacuum.VacuumSuctionCup"}),
            json!({"id": "K2", "class": "Pneu.Vacuum.VacuumSuctionCup", "params": {"attached": 1.0}}),
        ];
        let mut links = vec![json!(["EJ.C2", "K2.A"])];
        if efficiency {
            extra.push(json!({"id": "EV", "class": "Pneu.Vacuum.VacuumEfficiencyValve"}));
            links.push(json!(["EJ.C2", "EV.C2"]));
            links.push(json!(["EV.C1", "K1.A"]));
        } else {
            links.push(json!(["EJ.C2", "K1.A"]));
        }
        let (mut r, rep) = ejector_circuit("Pneu.Vacuum.VacuumGenerator_05H", extra, links);
        set(&mut r, &rep, "V", "posNo", 2.0);
        r.advance(3.0, false).unwrap();
        let closed = if efficiency { output(&mut r, &rep, "EV", "PIC_x") } else { 0.0 };
        (output(&mut r, &rep, "M", "p"), closed)
    };
    let (without, _) = vacuum_with(false);
    let (with, closed) = vacuum_with(true);
    assert!(without > -1e4, "ventosa livre derruba o vácuo: {without}");
    assert!(with < -3e4, "com a válvula o vácuo se mantém: {with}");
    assert!(closed > 0.99, "válvula fechada na ventosa livre: {closed}");
}

#[test]
fn chave_de_vacuo_e_ventosa_fs4() {
    let (mut r, rep) = ejector_circuit(
        "Pneu.Vacuum.VacuumGenerator_05H",
        vec![
            json!({"id": "K", "class": "Pneu.Vacuum.VacuumSuctionCupFS4", "params": {"attached": 1.0}}),
            json!({"id": "VS", "class": "Pneu.Vacuum.VacuumSwitch"}),
        ],
        vec![json!(["EJ.C2", "K.A"]), json!(["EJ.C2", "VS.A"])],
    );
    r.advance(0.5, false).unwrap();
    assert_eq!(output(&mut r, &rep, "VS", "mode"), 0.0, "sem vácuo");
    set(&mut r, &rep, "V", "posNo", 2.0);
    r.advance(2.0, false).unwrap();
    assert!(output(&mut r, &rep, "M", "p") < -6e4);
    assert_eq!(output(&mut r, &rep, "VS", "mode"), 1.0, "vácuo abaixo de -0,04 MPa");
    set(&mut r, &rep, "K", "attached", 0.0);
    r.advance(3.0, false).unwrap();
    assert!(output(&mut r, &rep, "M", "p") > -1e4, "ventosa levantada");
    assert_eq!(output(&mut r, &rep, "VS", "mode"), 0.0);
}
