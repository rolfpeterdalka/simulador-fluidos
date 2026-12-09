//! Circuito RC montado pela descrição JSON: E = 10 V, R = 1 kΩ, C = 1 µF
//! (τ = 1 ms); u(t) = 10·(1 − e^(−t/τ)).

use sf_acceptance::rows;
use sf_assembly::{CircuitDesc, Registry, assemble};

const RC: &str = r#"{
  "components": [
    {"id": "V1", "class": "Generic.EffortSource", "params": {"E": 10}},
    {"id": "R1", "class": "Generic.Resistor", "params": {"R": 1000}},
    {"id": "C1", "class": "Generic.Capacitor", "params": {"C": 1e-6}},
    {"id": "GND", "class": "Generic.FixedEffort"}
  ],
  "connections": [["V1.a", "R1.a"], ["R1.b", "C1.a"], ["C1.b", "GND.a"], ["V1.b", "GND.a"]],
  "observe": [{"component": "C1", "output": "u"}, {"component": "R1", "output": "f"}],
  "options": {"verification": true, "outputInterval": 1e-4}
}"#;

#[test]
fn carga_do_capacitor_segue_a_exponencial() {
    let desc: CircuitDesc = serde_json::from_str(RC).unwrap();
    let asm = assemble(&desc, &Registry::standard()).unwrap();
    assert!(asm.report.warnings.is_empty(), "{:?}", asm.report.warnings);
    assert!(asm.report.open_ports.is_empty());
    assert_eq!(asm.report.columns, ["t", "C1.u", "R1.f"]);
    assert_eq!(asm.report.nodes, 3);
    let (mut runner, _) = asm.into_runner().unwrap();
    runner.advance(5e-3, false).unwrap();
    let rows = rows(&runner);
    assert_eq!(rows.len(), 51);
    let mut worst: f64 = 0.0;
    for r in &rows {
        let (t, u, i) = (r[0], r[1], r[2]);
        let exact = 10.0 * (1.0 - (-t / 1e-3).exp());
        worst = worst.max((u - exact).abs());
        // Corrente no resistor: (10 − u)/R, entrando por a.
        assert!((i - (10.0 - u) / 1000.0).abs() < 1e-9, "t = {t}");
    }
    assert!(worst < 1e-4, "erro máximo {worst} V");
    assert!((rows[10][0] - 1e-3).abs() < 1e-15);
}

#[test]
fn passo_fixo_sem_passo_automatico() {
    let mut desc: CircuitDesc = serde_json::from_str(RC).unwrap();
    desc.options.auto_step = false;
    desc.options.verification = false;
    let (mut runner, _) = assemble(&desc, &Registry::standard()).unwrap().into_runner().unwrap();
    runner.advance(5e-3, false).unwrap();
    let last = rows(&runner).pop().unwrap();
    let exact = 10.0 * (1.0 - (-5.0f64).exp());
    // BDF2 com h = τ/10: erro global da ordem de 1e-2 V.
    assert!((last[1] - exact).abs() < 3e-2, "{} vs {exact}", last[1]);
    assert_eq!(runner.stats().rejected, 0);
}

#[test]
fn classe_desconhecida_vira_aviso_e_o_resto_simula() {
    let mut desc: CircuitDesc = serde_json::from_str(RC).unwrap();
    desc.components.push(serde_json::from_str(r#"{"id": "X9", "class": "Classe.Inexistente"}"#).unwrap());
    desc.connections.push(["X9.1".into(), "C1.a".into()]);
    desc.connections.push(["R1.z".into(), "C1.a".into()]);
    let asm = assemble(&desc, &Registry::standard()).unwrap();
    assert_eq!(asm.report.warnings.len(), 2, "{:?}", asm.report.warnings);
    let (mut runner, _) = asm.into_runner().unwrap();
    runner.advance(1e-3, false).unwrap();
}

#[test]
fn ligacao_entre_dominios_e_recusada() {
    let mut desc: CircuitDesc = serde_json::from_str(RC).unwrap();
    desc.components.push(serde_json::from_str(r#"{"id": "RH", "class": "Generic.Resistor", "options": {"domain": "hydraulic"}}"#).unwrap());
    desc.connections.push(["RH.a".into(), "C1.a".into()]);
    assert!(assemble(&desc, &Registry::standard()).is_err());
}
