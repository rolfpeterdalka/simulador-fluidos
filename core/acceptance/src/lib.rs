//! Testes de aceitação do núcleo; o código fica em `tests/`.
//! Aqui só ficam utilidades compartilhadas pelos testes.

use serde_json::{Value, json};
use sf_assembly::{CircuitDesc, Registry, Report, assemble};
use sf_system::{Runner, Stop};

/// Monta e parte a descrição JSON com o registro padrão; a montagem não pode
/// ter avisos.
pub fn start(v: Value) -> (Runner, Report) {
    let desc: CircuitDesc = serde_json::from_value(v).unwrap();
    let asm = assemble(&desc, &Registry::standard()).unwrap();
    assert!(asm.report.warnings.is_empty(), "{:?}", asm.report.warnings);
    asm.into_runner().unwrap()
}

/// Índice do componente pela identificação.
pub fn comp(rep: &Report, id: &str) -> usize {
    rep.components.iter().position(|c| c.id == id).unwrap()
}

/// Índice global do parâmetro `name` do componente `id`.
pub fn param(r: &Runner, rep: &Report, id: &str, name: &str) -> usize {
    r.param_index(comp(rep, id), name).unwrap()
}

/// Saída `name` do componente `id` no instante atual.
pub fn output(r: &mut Runner, rep: &Report, id: &str, name: &str) -> f64 {
    let c = &rep.components[comp(rep, id)];
    let mut out = vec![0.0; c.outputs.len()];
    r.outputs_now(comp(rep, id), &mut out);
    out[c.outputs.iter().position(|o| o == name).unwrap()]
}

/// Avança até a próxima mudança de estado (no máximo `t_max`) e devolve o instante dela.
pub fn changed_at(r: &mut Runner, t_max: f64) -> f64 {
    match r.run_until_state_change(t_max).unwrap() {
        Stop::StateChanged { t } => t,
        s => panic!("{s:?}"),
    }
}

/// Todas as amostras gravadas, como linhas [t, saídas...].
pub fn rows(r: &Runner) -> Vec<Vec<f64>> {
    let b = r.buffer();
    let mut flat = Vec::new();
    b.read(0, usize::MAX, &mut flat);
    flat.chunks(b.width()).map(<[f64]>::to_vec).collect()
}

/// Primeiro instante em que a coluna `col` passa de `level` (interpolação
/// linear entre as amostras vizinhas).
pub fn first_above(rows: &[Vec<f64>], col: usize, level: f64) -> f64 {
    let k = rows.iter().position(|r| r[col] >= level).unwrap();
    let (a, b) = (&rows[k - 1], &rows[k]);
    a[0] + (level - a[col]) / (b[col] - a[col]) * (b[0] - a[0])
}

/// Valor da coluna `col` na amostra mais próxima de `t`.
pub fn output_at(rows: &[Vec<f64>], col: usize, t: f64) -> f64 {
    rows.iter().min_by(|a, b| (a[0] - t).abs().total_cmp(&(b[0] - t).abs())).unwrap()[col]
}

/// Configuração mínima das válvulas configuráveis: 2 posições, mola à
/// esquerda e piloto à direita.
fn config(class: &str) -> Option<Value> {
    let kind = class.strip_prefix("Pneu.DirectionalValve.").or_else(|| class.strip_prefix("Hyd.DirectionalValve."))?;
    let n = match kind {
        "TwoPins" => 2,
        "ThreePins" => 3,
        "FourPins" => 4,
        "FivePins" => 5,
        "SixPins" => 6,
        "SevenPins" => 7,
        "EightPins" => 8,
        _ => return None,
    };
    let last = if n > 2 { json!([["C2", format!("C{n}")]]) } else { json!([]) };
    Some(json!({"boxes": [[["C1", "C2"]], last], "left": {"spring": true}, "right": {"pneumatic": true}}))
}

/// Componente "X" da classe, com os parâmetros padrão e a configuração
/// mínima quando a classe exige uma.
pub fn component(class: &str) -> Value {
    let mut comp = json!({"id": "X", "class": class});
    if let Some(c) = config(class) {
        comp["config"] = c;
    }
    comp
}
