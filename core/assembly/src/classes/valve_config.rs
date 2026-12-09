//! Configuração das válvulas direcionais (editor de 5.7), lida do campo
//! `config` da descrição. Comum à pneumática e à hidráulica.
//!
//! ```json
//! {
//!   "boxes": [[["C1", "C4"], ["C2", "C3"]], [["C1", "C2"], ["C4", "C5"]]],
//!   "left":  { "spring": true },
//!   "right": { "solenoid": true, "manual": "push" },
//!   "posNoInit": 1,
//!   "dominant": "right"
//! }
//! ```
//!
//! - `boxes`: caminhos abertos de cada caixa, da esquerda para a direita
//!   (2 a 4 caixas), como pares de conectores; bloqueados não aparecem.
//! - por lado: `solenoid`, `pneumatic` (piloto direto, cria PL/PR) e `spring`
//!   (booleanos); `manual`: "push" ou "detent"; `mechanical` (rolete):
//!   "both", "forward" ou "backward"; `pilot`: "internal", "external" (cria
//!   PLE/PRE), "airSpringInternal" ou "airSpringExternal" (cria SEL/SER);
//!   `pilotExhaust` do pré-estágio: "symbol" (só desenho) ou "ducted"
//!   (escape canalizado, cria PLX/PRX, sem vazão).
//! - `posNoInit` (1 = primeira caixa): posição normal. Com molas, decorre
//!   delas e, se dado, tem de coincidir; sem molas, padrão é a caixa central
//!   (a da direita nas de 2 posições).
//! - `dominant`: "left" ou "right", lado que vence com comando dos dois lados.
//!
//! Campos a mais (desenho dos corpos, tipo de botão) são ignorados.

use serde::Deserialize;
use sf_models::valve::{Dominant, Manual, Pilot, RollerDir, Side, ValveConfig};

#[derive(Clone, Copy, Deserialize)]
#[serde(rename_all = "camelCase")]
enum ManualDesc {
    Push,
    Detent,
}

#[derive(Clone, Copy, Deserialize)]
#[serde(rename_all = "camelCase")]
enum RollerDesc {
    Both,
    Forward,
    Backward,
}

#[derive(Clone, Copy, Deserialize)]
#[serde(rename_all = "camelCase")]
enum PilotDesc {
    Internal,
    External,
    AirSpringInternal,
    AirSpringExternal,
}

#[derive(Clone, Copy, PartialEq, Deserialize)]
#[serde(rename_all = "camelCase")]
enum ExhaustDesc {
    Symbol,
    Ducted,
}

#[derive(Clone, Copy, Deserialize)]
#[serde(rename_all = "camelCase")]
enum SideName {
    Left,
    Right,
}

#[derive(Default, Deserialize)]
#[serde(default, rename_all = "camelCase")]
struct SideDesc {
    solenoid: bool,
    manual: Option<ManualDesc>,
    mechanical: Option<RollerDesc>,
    pneumatic: bool,
    spring: bool,
    pilot: Option<PilotDesc>,
    pilot_exhaust: Option<ExhaustDesc>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct ValveDesc {
    boxes: Vec<Vec<[String; 2]>>,
    #[serde(default)]
    left: SideDesc,
    #[serde(default)]
    right: SideDesc,
    #[serde(default)]
    pos_no_init: Option<usize>,
    #[serde(default)]
    dominant: Option<SideName>,
}

fn side(s: &SideDesc) -> Side {
    Side {
        solenoid: s.solenoid,
        manual: match s.manual {
            None => Manual::None,
            Some(ManualDesc::Push) => Manual::Push,
            Some(ManualDesc::Detent) => Manual::Detent,
        },
        mechanical: s.mechanical.map(|m| match m {
            RollerDesc::Both => RollerDir::Both,
            RollerDesc::Forward => RollerDir::Forward,
            RollerDesc::Backward => RollerDir::Backward,
        }),
        pneumatic: s.pneumatic,
        spring: s.spring,
        pilot: match s.pilot {
            None => Pilot::None,
            Some(PilotDesc::Internal) => Pilot::Internal,
            Some(PilotDesc::External) => Pilot::External,
            Some(PilotDesc::AirSpringInternal) => Pilot::AirSpringInternal,
            Some(PilotDesc::AirSpringExternal) => Pilot::AirSpringExternal,
        },
        pilot_exhaust: s.pilot_exhaust == Some(ExhaustDesc::Ducted),
    }
}

/// Lê a configuração; `ports` são os conectores de trabalho da classe.
pub fn parse(config: Option<&serde_json::Value>, ports: &[&str]) -> Result<ValveConfig, String> {
    let v = config.ok_or("válvula sem configuração do editor de válvulas (5.7)")?;
    let d = ValveDesc::deserialize(v).map_err(|e| format!("configuração da válvula: {e}"))?;
    let index = |name: &str| ports.iter().position(|p| *p == name).ok_or_else(|| format!("conector desconhecido na configuração da válvula: {name}"));
    let mut boxes = Vec::with_capacity(d.boxes.len());
    for b in &d.boxes {
        let mut paths = Vec::with_capacity(b.len());
        for [a, c] in b {
            paths.push((index(a)?, index(c)?));
        }
        boxes.push(paths);
    }
    let n = boxes.len();
    let (left, right) = (side(&d.left), side(&d.right));
    let normal = match (ValveConfig::spring_normal(n, &left, &right), d.pos_no_init) {
        (Some(s), Some(p)) if p != s + 1 => return Err(format!("posição normal {p} incoerente com as molas (posição {})", s + 1)),
        (Some(s), _) => s,
        (None, Some(p)) => p.checked_sub(1).ok_or("posNoInit começa em 1")?,
        (None, None) => n / 2,
    };
    let dominant = match d.dominant {
        None => Dominant::None,
        Some(SideName::Left) => Dominant::Left,
        Some(SideName::Right) => Dominant::Right,
    };
    let cfg = ValveConfig { ports: ports.iter().map(|s| (*s).to_string()).collect(), boxes, normal, initial: normal, left, right, dominant };
    cfg.validate()?;
    Ok(cfg)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    const P5: [&str; 5] = ["C1", "C2", "C3", "C4", "C5"];

    #[test]
    fn cinco_dois_com_mola() {
        let v = json!({
            "boxes": [[["C1", "C4"], ["C2", "C3"]], [["C1", "C2"], ["C4", "C5"]]],
            "left": { "spring": true },
            "right": { "solenoid": true, "manual": "detent" },
            "body": "ignorado"
        });
        let c = parse(Some(&v), &P5).unwrap();
        assert_eq!(c.boxes, vec![vec![(0, 3), (1, 2)], vec![(0, 1), (3, 4)]]);
        assert_eq!((c.normal, c.initial), (0, 0));
        assert!(c.right.solenoid && c.right.manual == Manual::Detent && c.left.spring);
        assert_eq!(c.dominant, Dominant::None);
    }

    #[test]
    fn posicao_normal() {
        let b = json!([[["C1", "C2"]], [["C1", "C3"]], [["C2", "C3"]]]);
        // Sem molas: centro.
        let c = parse(Some(&json!({ "boxes": b })), &P5).unwrap();
        assert_eq!(c.normal, 1);
        // posNoInit explícito.
        let c = parse(Some(&json!({ "boxes": b, "posNoInit": 3, "dominant": "left" })), &P5).unwrap();
        assert_eq!((c.normal, c.dominant), (2, Dominant::Left));
        // Incoerente com a mola da direita (posição 3).
        assert!(parse(Some(&json!({ "boxes": b, "posNoInit": 1, "right": { "spring": true } })), &P5).is_err());
    }

    #[test]
    fn escape_do_piloto() {
        let b = json!([[["C1", "C2"]], [["C2", "C3"]]]);
        let c = parse(Some(&json!({ "boxes": b, "left": { "pilot": "internal", "pilotExhaust": "ducted" }, "right": { "pilot": "internal", "pilotExhaust": "symbol" } })), &P5).unwrap();
        assert!(c.left.pilot_exhaust && !c.right.pilot_exhaust);
    }

    #[test]
    fn erros() {
        assert!(parse(None, &P5).is_err());
        assert!(parse(Some(&json!({ "boxes": [[["C1", "C9"]], [["C1", "C2"]]] })), &P5).is_err());
        assert!(parse(Some(&json!({ "boxes": [[["C1", "C2"]]] })), &P5).is_err());
        assert!(parse(Some(&json!({ "boxes": [[["C1", "C2"]], []], "left": { "manual": "lever" } })), &P5).is_err());
    }
}
