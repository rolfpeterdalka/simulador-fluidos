//! Coerência das classes registradas com o catálogo (Anexo A,
//! `catalog/classes.json`): conectores, padrões dos parâmetros e saídas.
//!
//! - Classes `Generic.` são modelos internos, fora do catálogo.
//! - Válvulas direcionais configuráveis: o catálogo lista todos os conectores
//!   possíveis e nenhum parâmetro (eles vêm do editor de válvulas, 5.7); os
//!   conectores de cada configuração têm de estar entre os do catálogo.
//! - Parâmetros do catálogo que o modelo não declara são aceitos e ignorados
//!   pela montagem (só de edição ou de exibição).
//! - Falhas (11.1): `error_mode` existe no modelo se e só se a classe tem
//!   modelos de falha; os parâmetros de falha seguem `failureParameters`.
//! - CLP-GRAFCET (12.7): os parâmetros `out0…` só existem no modelo; o
//!   GRAFCET ligado escreve neles o valor das saídas (D108).
//! - As diferenças restantes ficam em `ACCEPTED`, cada uma com o motivo.

use serde_json::{Value, json};
use sf_acceptance::component;
use sf_assembly::{ComponentDesc, Env, Registry, SimOptionsDesc};
use sf_system::Spec;
use std::collections::BTreeSet;

fn catalog() -> Value {
    let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../catalog/classes.json");
    serde_json::from_str(&std::fs::read_to_string(path).unwrap()).unwrap()
}

/// Padrão numérico de um parâmetro do catálogo: em SI quando há unidade, o
/// valor do membro nas enumerações, verdadeiro = 1; `None` para textos.
fn default_of(p: &Value, enums: &[Value]) -> Option<f64> {
    if let Some(d) = p["si"]["default"].as_f64() {
        return Some(d);
    }
    let text = p["default"].as_str()?;
    match text.to_ascii_lowercase().as_str() {
        "true" => return Some(1.0),
        "false" => return Some(0.0),
        _ => {}
    }
    if let Ok(v) = text.parse::<f64>() {
        return Some(v);
    }
    let members = enums.iter().find(|e| e["name"] == p["type"])?["members"].as_array()?;
    members.iter().find(|m| m["name"] == text)?["value"].as_str()?.parse().ok()
}

fn idents<'a>(entry: &'a Value, key: &str) -> BTreeSet<&'a str> {
    entry[key].as_array().map(|a| a.iter().filter_map(|x| x["ident"].as_str()).collect()).unwrap_or_default()
}

/// Diferenças entre o modelo e uma entrada do catálogo.
/// `checked` conta os padrões comparados.
fn diffs(spec: &Spec, entry: &Value, enums: &[Value], checked: &mut usize) -> Vec<String> {
    let mut d = Vec::new();
    // Canais ocultos de rótulo (`X#k`, D125) não são conectores do catálogo.
    let model: BTreeSet<&str> =
        spec.ports.iter().map(|p| p.name.as_str()).filter(|n| !n.contains('#')).chain(spec.signals.iter().map(|s| s.name.as_str())).collect();
    let cat = idents(entry, "connectors");
    d.extend(cat.difference(&model).map(|c| format!("conector {c} só no catálogo")));
    d.extend(model.difference(&cat).map(|c| format!("conector {c} só no modelo")));

    let params = entry["parameters"].as_array().cloned().unwrap_or_default();
    let failure = entry["failureParameters"].as_array().cloned().unwrap_or_default();
    let has_faults = entry["failureModes"].as_array().is_some_and(|m| m.len() > 1);
    let model_faults = spec.params.iter().any(|q| q.name == "error_mode");
    if has_faults && !model_faults {
        d.push("falhas só no catálogo".into());
    }
    for q in &spec.params {
        let found = params.iter().chain(failure.iter()).find(|p| p["ident"] == q.name.as_str());
        match found {
            None if q.name == "error_mode" && has_faults => *checked += 1,
            None => d.push(format!("parâmetro {} só no modelo", q.name)),
            Some(p) => {
                if let Some(v) = default_of(p, enums) {
                    *checked += 1;
                    if (v - q.default).abs() > 1e-9 * v.abs().max(q.default.abs()) {
                        d.push(format!("parâmetro {}: padrão {} no modelo, {v} no catálogo", q.name, q.default));
                    }
                }
            }
        }
    }

    if model_faults {
        let model: BTreeSet<&str> = spec.params.iter().map(|q| q.name.as_str()).collect();
        d.extend(idents(entry, "failureParameters").difference(&model).map(|p| format!("parâmetro de falha {p} só no catálogo")));
    }

    let model_out: BTreeSet<&str> = spec.outputs.iter().map(String::as_str).collect();
    let cat_out = idents(entry, "outputs");
    d.extend(model_out.difference(&cat_out).map(|o| format!("saída {o} só no modelo")));
    d.extend(cat_out.difference(&model_out).map(|o| format!("saída {o} só no catálogo")));
    d
}

/// Diferenças aceitas, com o motivo.
const ACCEPTED: &[(&str, &str, &str)] = &[
    ("Digital.Electric_IO.HEX_switch", "saída byte só no modelo", "o valor ajustado vai ao símbolo, que mostra o dígito (D122)"),
    ("Digital.Logo.Hi", "conector Q só no modelo", "o catálogo omite a saída do nível alto; o nível baixo a tem"),
    ("Digital.Logo.Logobox", "parâmetro R só no modelo", "consumo de 250 Ω em todas as variantes (17.2, D81)"),
    ("ET.Source.Ground", "parâmetro pot só no modelo", "mesmo modelo dos potenciais, fixo em 0 V"),
    (
        "Hyd.Supply.StraightPipe",
        "falhas só no catálogo",
        "o tubo ideal sem falha configurada é ligação direta; com `error_mode` vira restrição quase ideal (D107)",
    ),
    (
        "Pneu.Supply.LongLine",
        "falhas só no catálogo",
        "a linha ideal sem falha configurada é ligação direta; com `error_mode` vira restrição quase ideal (D107)",
    ),
    ("Pneu.Vacuum.VacuumSuctionCup", "parâmetro attached só no modelo", "entrada \"apoiada na peça\" (D57)"),
    ("Pneu.Vacuum.VacuumSuctionCupFS4", "parâmetro attached só no modelo", "entrada \"apoiada na peça\" (D57, D124)"),
    (
        "Pneu.Proportional.PressureRegulator",
        "conector S só no modelo",
        "valor de ajuste pelo rótulo do solenoide com controle de posição, como a 5/3 (D127)",
    ),
    ("Pneu.Sensor.RingSensor", "parâmetro object só no modelo", "objeto diante do jato, alternado pelo clique (D127)"),
    ("Pneu.Sensor.RingSensor", "saída object só no modelo", "o símbolo mostra o objeto diante do jato (D127)"),
    ("ET.Switch.CircuitBreakerSimple", "parâmetro lever só no modelo", "alavanca: o clique abre o fechado e religa o aberto (D120)"),
    ("ET.Switch.CircuitBreakerSimpleThreePhase", "parâmetro lever só no modelo", "alavanca: o clique abre o fechado e religa o aberto (D120)"),
    ("ET.Switch.NeutralConductorIsolator", "parâmetro lever só no modelo", "alavanca: o clique abre o fechado e religa o aberto (D120)"),
    ("ET.Switch.MotorCircuitBreaker", "parâmetro lever só no modelo", "alavanca: o clique abre o fechado e religa o aberto (D120)"),
    ("ET.Switch.MotorCircuitBreaker02", "parâmetro lever só no modelo", "alavanca: o clique abre o fechado e religa o aberto (D120)"),
    ("ET.Switch.RCD_2Lines", "parâmetro lever só no modelo", "alavanca: o clique abre o fechado e religa o aberto (D120)"),
    ("ET.Switch.RCD_4Lines", "parâmetro lever só no modelo", "alavanca: o clique abre o fechado e religa o aberto (D120)"),
    ("ET.Switch.SeriesSwitch", "parâmetro pos só no modelo", "posição das duas teclas, avançada pelo clique (D120)"),
];

/// Configurações que criam todos os conectores de pilotagem e sinal (a
/// pneumática de 2 vias não tem alimentação externa do piloto, PLE e PRE).
fn full_configs(class: &str, base: &Value) -> Vec<Value> {
    let side = |pilot: &str| json!({"solenoid": true, "pneumatic": true, "mechanical": "both", "pilot": pilot});
    let pairs: &[(&str, &str)] = match class {
        "Pneu.DirectionalValve.TwoPins" => &[("airSpringExternal", "airSpringExternal")],
        c if c.starts_with("Pneu.") => &[("external", "airSpringExternal"), ("airSpringExternal", "external")],
        _ => &[("external", "external")],
    };
    pairs
        .iter()
        .map(|(l, r)| {
            let mut c = base.clone();
            c["config"]["left"] = side(l);
            c["config"]["right"] = side(r);
            c
        })
        .collect()
}

/// Variantes de uma classe que mudam os conectores (uma por entrada do catálogo).
fn variants(class: &str) -> Vec<Value> {
    let base = component(class);
    if base["config"].is_object() {
        let mut v = full_configs(class, &base);
        v.push(base);
        return v;
    }
    match class {
        "Digital.Logo.Logobox" => ["0", "6", "8", "16"]
            .iter()
            .map(|n| {
                let mut c = base.clone();
                c["options"] = json!({"terminals": n});
                c
            })
            .collect(),
        "Pneu.ValveGroup.ControlBlock_…" => ["0", "1"]
            .iter()
            .map(|n| {
                let mut c = base.clone();
                c["options"] = json!({"variant": n});
                c
            })
            .collect(),
        _ => vec![base],
    }
}

#[test]
fn classes_registradas_seguem_o_catalogo() {
    let cat = catalog();
    let enums = cat["enumerations"].as_array().cloned().unwrap_or_default();
    let classes = cat["classes"].as_array().unwrap();
    let reg = Registry::standard();
    let env = Env::from_options(&SimOptionsDesc::default());
    let (mut failures, mut checked) = (Vec::new(), 0);
    for class in reg.class_names().into_iter().filter(|c| !c.starts_with("Generic.")) {
        let entries: Vec<&Value> = classes.iter().filter(|e| e["id"] == class).collect();
        if entries.is_empty() {
            failures.push(format!("{class}: fora do catálogo"));
            continue;
        }
        for v in variants(class) {
            let desc: ComponentDesc = serde_json::from_value(v.clone()).unwrap();
            let spec = match reg.factory(class).unwrap()(&desc, &env) {
                Ok(i) => i.model.describe(),
                Err(e) => {
                    failures.push(format!("{class} {}: {e}", v["config"]));
                    continue;
                }
            };
            let best = if v["config"].is_object() {
                let cat = idents(entries[0], "connectors");
                let ports = spec.ports.iter().map(|p| p.name.as_str()).chain(spec.signals.iter().map(|s| s.name.as_str()));
                ports.filter(|p| !cat.contains(p)).map(|p| format!("conector {p} fora do catálogo")).collect()
            } else {
                let compare = |e: &&Value| {
                    let mut n = 0;
                    (diffs(&spec, e, &enums, &mut n), n)
                };
                let (best, n) = entries.iter().map(compare).min_by_key(|(d, _)| d.len()).unwrap();
                checked += n;
                best
            };
            let plc_out = |d: &String| class.starts_with("ET.PLC.Grafcet") && d.starts_with("parâmetro out") && d.ends_with(" só no modelo");
            let accepted = |d: &String| plc_out(d) || ACCEPTED.iter().any(|(c, a, _)| *c == class && a == d);
            failures.extend(best.iter().filter(|d| !accepted(d)).map(|d| format!("{class} {}: {d}", v["options"])));
        }
    }
    assert!(failures.is_empty(), "{} diferenças:\n{}", failures.len(), failures.join("\n"));
    eprintln!("{checked} padrões comparados");
    assert!(checked > 400, "só {checked} padrões comparados");
}
