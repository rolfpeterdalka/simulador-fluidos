//! Toda classe registrada monta com os parâmetros padrão e simula 0,5 s sem
//! falha: livre e, nas pneumáticas e hidráulicas, com ar comprimido ou com o
//! grupo simplificado em cada conector; nas elétricas e digitais, com 24 V
//! através de 100 Ω em cada conector e os demais no terra (nas fontes, o
//! curto-circuito que essa ligação pode formar é aceito como resultado).

use serde_json::{Value, json};
use sf_acceptance::component;
use sf_assembly::{CircuitDesc, Registry, assemble};

/// Fonte do domínio da classe, para alimentar cada conector livre.
fn source(class: &str) -> Option<&'static str> {
    if class.starts_with("Pneu.") {
        Some("Pneu.Supply.AirSupply")
    } else if class.starts_with("Hyd.") {
        Some("Hyd.Supply.SimpleFlowSource")
    } else {
        None
    }
}

fn run(class: &str, supply_to: Option<&str>) -> Result<(), String> {
    let Some(port) = supply_to else { return simulate(json!({"components": [component(class)]})) };
    let fed = |src: &str| {
        simulate(json!({
            "components": [component(class), {"id": "S", "class": src}],
            "connections": [["S.A", port]]
        }))
    };
    let own = source(class).unwrap();
    match fed(own) {
        // Componentes mistos (bomba de pistão pneumática): o conector do outro fluido.
        Err(e) if e.contains("incompatível") => fed(if own.starts_with("Pneu.") { "Hyd.Supply.SimpleFlowSource" } else { "Pneu.Supply.AirSupply" }),
        r => r,
    }
}

/// 24 V através de 100 Ω em `fed`; os outros conectores abertos no terra.
fn run_electric(class: &str, fed: &str, open: &[String]) -> Result<(), String> {
    let mut connections = vec![json!(["P24.A", "R.p"]), json!(["R.n", fed])];
    connections.extend(open.iter().filter(|p| *p != fed).map(|p| json!(["P0.A", p])));
    simulate(json!({
        "components": [
            component(class),
            {"id": "P24", "class": "ET.Source.Pot24V"},
            {"id": "P0", "class": "ET.Source.Pot0V"},
            {"id": "R", "class": "ET.Basic.Resistor", "params": {"R": 100.0}}
        ],
        "connections": connections
    }))
}

fn simulate(v: Value) -> Result<(), String> {
    let desc: CircuitDesc = serde_json::from_value(v).unwrap();
    let asm = assemble(&desc, &Registry::standard()).map_err(|e| e.to_string())?;
    if !asm.report.warnings.is_empty() {
        return Err(format!("{:?}", asm.report.warnings));
    }
    let (mut r, _) = asm.into_runner().map_err(|e| e.to_string())?;
    r.advance(0.5, false).map_err(|e| e.to_string())?;
    let (z, _) = r.state();
    if z.iter().any(|x| !x.is_finite()) {
        return Err("estado não finito".into());
    }
    Ok(())
}

#[test]
fn toda_classe_registrada_monta_e_simula() {
    let reg = Registry::standard();
    let (mut failures, mut electric_runs) = (Vec::new(), 0);
    for class in reg.class_names() {
        if let Err(e) = run(class, None) {
            failures.push(format!("{class} livre: {e}"));
            continue;
        }
        let desc: CircuitDesc = serde_json::from_value(json!({"components": [component(class)]})).unwrap();
        let open = assemble(&desc, &reg).unwrap().report.open_ports;
        for port in &open {
            let result = if class.starts_with("ET.") || class.starts_with("Digital.") {
                electric_runs += 1;
                run_electric(class, port, &open)
            } else if source(class).is_some() {
                run(class, Some(port))
            } else {
                continue;
            };
            match result {
                // Fonte com os outros polos no terra: o curto é o resultado certo (16.1).
                Err(e) if class.starts_with("ET.Source.") && e.contains("curto-circuito") => {}
                Err(e) => failures.push(format!("{class} alimentada em {port}: {e}")),
                Ok(()) => {}
            }
        }
    }
    assert!(failures.is_empty(), "{} falhas:\n{}", failures.len(), failures.join("\n"));
    assert!(electric_runs > 200, "só {electric_runs} execuções elétricas alimentadas");
}
