//! Interface C do núcleo (WebAssembly). Cada simulação é uma instância
//! identificada por um número (0 = inválido). Textos passam pela memória
//! linear: a descrição JSON entra por `sf_alloc`; respostas em texto (JSON)
//! ficam num buffer lido por `sf_text_ptr`/`sf_text_len`.
//!
//! Códigos de retorno dos comandos: 0 = chegou ao fim pedido, 1 = parou numa
//! mudança de estado, -1 = erro (mensagem no texto), -2 = instância inválida.

use serde::Serialize;
use sf_assembly::{CircuitDesc, ComponentDesc, Env, Registry, Report, SimOptionsDesc, assemble};
use sf_system::{RunError, Runner, Stop};
use std::cell::RefCell;

struct Instance {
    runner: Runner,
    samples: Vec<f64>,
    first: u64,
    /// Leitura da sonda rápida (9.4), separada da das amostras.
    probe: Vec<f64>,
    probe_first: u64,
    /// Componentes do relatório, na ordem do quadro.
    frame_comps: Vec<usize>,
    frame: Vec<f64>,
}

thread_local! {
    static INSTANCES: RefCell<Vec<Option<Instance>>> = const { RefCell::new(Vec::new()) };
    static TEXT: RefCell<String> = const { RefCell::new(String::new()) };
}

#[derive(Serialize)]
struct Reply<'a> {
    ok: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    error: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    report: Option<&'a Report>,
}

fn set_text(s: String) {
    TEXT.with(|t| *t.borrow_mut() = s);
}

fn set_error(msg: String) {
    set_text(serde_json::to_string(&Reply { ok: false, error: Some(msg), report: None }).unwrap_or_default());
}

fn with<R>(h: u32, f: impl FnOnce(&mut Instance) -> R) -> Option<R> {
    INSTANCES.with(|all| {
        let mut all = all.borrow_mut();
        let slot = all.get_mut((h as usize).checked_sub(1)?)?;
        slot.as_mut().map(f)
    })
}

fn code(r: Result<Stop, RunError>) -> i32 {
    match r {
        Ok(Stop::Reached) => 0,
        Ok(Stop::StateChanged { .. }) => 1,
        Err(e) => {
            set_error(e.to_string());
            -1
        }
    }
}

/// Classes implementadas (lista JSON de identificadores no buffer de texto);
/// devolve quantas são.
#[unsafe(no_mangle)]
pub extern "C" fn sf_classes() -> u32 {
    let reg = Registry::standard();
    let names = reg.class_names();
    set_text(serde_json::to_string(&names).unwrap_or_default());
    names.len() as u32
}

/// Descrição estática de um componente com a sua configuração: conectores do
/// modelo (de fluido e de sinal), parâmetros com o padrão em SI e saídas.
pub fn describe(json: &[u8]) -> Result<String, String> {
    use sf_system::{Domain, SignalDir};
    let desc: ComponentDesc = serde_json::from_slice(json).map_err(|e| format!("descrição inválida: {e}"))?;
    let factory = Registry::standard().factory(&desc.class).ok_or_else(|| format!("classe desconhecida {}", desc.class))?;
    let instance = factory(&desc, &Env::from_options(&SimOptionsDesc::default()))?;
    let spec = instance.model.describe();
    let domain = |d: Domain| match d {
        Domain::Pneumatic => "pneumatic",
        Domain::Hydraulic => "hydraulic",
        Domain::Electric => "electric",
        Domain::Mechanical => "mechanical",
        Domain::Rotational => "rotational",
        Domain::Thermal => "thermal",
        Domain::Position => "position",
        Domain::Signal => "signal",
    };
    let value = serde_json::json!({
        // Canais ocultos de rótulo (`X#k`, D125) ficam no fim e fora da descrição.
        "ports": spec.ports.iter().filter(|p| !p.name.contains('#')).map(|p| serde_json::json!({"name": p.name, "domain": domain(p.domain)})).collect::<Vec<_>>(),
        "signals": spec.signals.iter().map(|s| serde_json::json!({
            "name": s.name,
            "dir": if matches!(s.dir, SignalDir::In) { "in" } else { "out" },
        })).collect::<Vec<_>>(),
        "params": spec.params.iter().map(|p| serde_json::json!({"name": p.name, "default": p.default})).collect::<Vec<_>>(),
        "outputs": spec.outputs,
    });
    Ok(value.to_string())
}

/// Descreve um componente (`ComponentDesc` em JSON); devolve 1 com a descrição
/// no texto, ou 0 com a mensagem de erro.
///
/// # Safety
/// `ptr` aponta para `len` bytes válidos.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn sf_describe(ptr: *const u8, len: usize) -> u32 {
    let bytes = if len == 0 { &[][..] } else { unsafe { std::slice::from_raw_parts(ptr, len) } };
    match describe(bytes) {
        Ok(text) => {
            set_text(text);
            1
        }
        Err(e) => {
            set_error(e);
            0
        }
    }
}

/// Monta e dá a partida numa simulação a partir da descrição JSON.
pub fn create(json: &[u8]) -> Result<(Runner, Report), String> {
    let desc: CircuitDesc = serde_json::from_slice(json).map_err(|e| format!("descrição inválida: {e}"))?;
    let asm = assemble(&desc, &Registry::standard()).map_err(|e| e.to_string())?;
    asm.into_runner().map_err(|e| e.to_string())
}

#[unsafe(no_mangle)]
pub extern "C" fn sf_alloc(len: usize) -> *mut u8 {
    let mut v = Vec::<u8>::with_capacity(len.max(1));
    let p = v.as_mut_ptr();
    std::mem::forget(v);
    p
}

/// # Safety
/// `ptr` e `len` vêm de uma chamada a `sf_alloc`.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn sf_free(ptr: *mut u8, len: usize) {
    if !ptr.is_null() {
        unsafe { drop(Vec::from_raw_parts(ptr, 0, len.max(1))) };
    }
}

/// Cria uma simulação; devolve o identificador, ou 0 com a mensagem de erro no texto.
/// O texto recebe `{"ok":true,"report":{...}}` em caso de sucesso.
///
/// # Safety
/// `ptr` aponta para `len` bytes válidos.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn sf_create(ptr: *const u8, len: usize) -> u32 {
    let bytes = if len == 0 { &[][..] } else { unsafe { std::slice::from_raw_parts(ptr, len) } };
    match create(bytes) {
        Ok((runner, report)) => {
            set_text(serde_json::to_string(&Reply { ok: true, error: None, report: Some(&report) }).unwrap_or_default());
            INSTANCES.with(|all| {
                let mut all = all.borrow_mut();
                let frame_comps = report.components.iter().filter_map(|c| runner.system().find_component(&c.id)).collect();
                let inst =
                    Some(Instance { runner, samples: Vec::new(), first: 0, probe: Vec::new(), probe_first: 0, frame_comps, frame: Vec::new() });
                match all.iter().position(Option::is_none) {
                    Some(i) => {
                        all[i] = inst;
                        i as u32 + 1
                    }
                    None => {
                        all.push(inst);
                        all.len() as u32
                    }
                }
            })
        }
        Err(e) => {
            set_error(e);
            0
        }
    }
}

#[unsafe(no_mangle)]
pub extern "C" fn sf_destroy(h: u32) {
    INSTANCES.with(|all| {
        if let Some(slot) = all.borrow_mut().get_mut((h as usize).wrapping_sub(1)) {
            *slot = None;
        }
    });
}

#[unsafe(no_mangle)]
pub extern "C" fn sf_advance(h: u32, t_target: f64, stop_on_change: u32) -> i32 {
    with(h, |i| code(i.runner.advance(t_target, stop_on_change != 0))).unwrap_or(-2)
}

#[unsafe(no_mangle)]
pub extern "C" fn sf_single_step(h: u32) -> i32 {
    with(h, |i| code(i.runner.single_step())).unwrap_or(-2)
}

#[unsafe(no_mangle)]
pub extern "C" fn sf_run_until_state_change(h: u32, t_max: f64) -> i32 {
    with(h, |i| code(i.runner.run_until_state_change(t_max))).unwrap_or(-2)
}

#[unsafe(no_mangle)]
pub extern "C" fn sf_reset(h: u32) -> i32 {
    with(h, |i| code(i.runner.reset().map(|_| Stop::Reached))).unwrap_or(-2)
}

#[unsafe(no_mangle)]
pub extern "C" fn sf_time(h: u32) -> f64 {
    with(h, |i| i.runner.time()).unwrap_or(f64::NAN)
}

/// Muda um parâmetro (índice global do relatório); vale no próximo evento.
#[unsafe(no_mangle)]
pub extern "C" fn sf_set_param(h: u32, index: u32, value: f64) -> i32 {
    with(h, |i| match i.runner.set_param(index as usize, value) {
        Ok(()) => 0,
        Err(e) => {
            set_error(e.to_string());
            -1
        }
    })
    .unwrap_or(-2)
}

/// Valores por amostra: tempo e saídas observadas.
#[unsafe(no_mangle)]
pub extern "C" fn sf_sample_width(h: u32) -> u32 {
    with(h, |i| i.runner.buffer().width() as u32).unwrap_or(0)
}

/// Amostras gravadas desde a partida (f64 para não perder 64 bits no JS).
#[unsafe(no_mangle)]
pub extern "C" fn sf_sample_total(h: u32) -> f64 {
    with(h, |i| i.runner.buffer().total() as f64).unwrap_or(0.0)
}

/// Copia até `max` amostras a partir do índice `from` para o buffer de
/// leitura; devolve quantas. Ponteiro e primeiro índice: `sf_samples_ptr`, `sf_samples_first`.
#[unsafe(no_mangle)]
pub extern "C" fn sf_read_samples(h: u32, from: f64, max: u32) -> u32 {
    with(h, |i| {
        i.samples.clear();
        let (first, n) = i.runner.buffer().read(from.max(0.0) as u64, max as usize, &mut i.samples);
        i.first = first;
        n as u32
    })
    .unwrap_or(0)
}

#[unsafe(no_mangle)]
pub extern "C" fn sf_samples_ptr(h: u32) -> *const f64 {
    with(h, |i| i.samples.as_ptr()).unwrap_or(std::ptr::null())
}

#[unsafe(no_mangle)]
pub extern "C" fn sf_samples_first(h: u32) -> f64 {
    with(h, |i| i.first as f64).unwrap_or(0.0)
}

/// Liga a sonda rápida do osciloscópio (9.4) com o intervalo dado em s; zero ou negativo desliga.
#[unsafe(no_mangle)]
pub extern "C" fn sf_set_probe(h: u32, interval: f64) -> i32 {
    with(h, |i| match i.runner.set_probe_interval((interval > 0.0).then_some(interval)) {
        Ok(()) => 0,
        Err(e) => {
            set_error(e.to_string());
            -1
        }
    })
    .unwrap_or(-2)
}

/// Valores por linha da sonda: tempo e saídas.
#[unsafe(no_mangle)]
pub extern "C" fn sf_probe_width(h: u32) -> u32 {
    with(h, |i| i.runner.probe_buffer().width() as u32).unwrap_or(0)
}

#[unsafe(no_mangle)]
pub extern "C" fn sf_probe_total(h: u32) -> f64 {
    with(h, |i| i.runner.probe_buffer().total() as f64).unwrap_or(0.0)
}

/// Como `sf_read_samples`, para a sonda: ponteiro e primeiro índice em `sf_probe_ptr`, `sf_probe_first`.
#[unsafe(no_mangle)]
pub extern "C" fn sf_read_probe(h: u32, from: f64, max: u32) -> u32 {
    with(h, |i| {
        i.probe.clear();
        let (first, n) = i.runner.probe_buffer().read(from.max(0.0) as u64, max as usize, &mut i.probe);
        i.probe_first = first;
        n as u32
    })
    .unwrap_or(0)
}

#[unsafe(no_mangle)]
pub extern "C" fn sf_probe_ptr(h: u32) -> *const f64 {
    with(h, |i| i.probe.as_ptr()).unwrap_or(std::ptr::null())
}

#[unsafe(no_mangle)]
pub extern "C" fn sf_probe_first(h: u32) -> f64 {
    with(h, |i| i.probe_first as f64).unwrap_or(0.0)
}

/// Quadro para a interface (8.4, 8.7): o tempo e, para cada componente do
/// relatório, as saídas, os esforços e os fluxos dos conectores e os sinais
/// (nomes e quantidades no relatório). Devolve quantos valores; o ponteiro
/// fica em `sf_frame_ptr`.
#[unsafe(no_mangle)]
pub extern "C" fn sf_frame(h: u32) -> u32 {
    with(h, |i| {
        i.frame.clear();
        i.frame.push(i.runner.time());
        for &c in &i.frame_comps {
            i.runner.append_frame(c, &mut i.frame);
        }
        i.frame.len() as u32
    })
    .unwrap_or(0)
}

#[unsafe(no_mangle)]
pub extern "C" fn sf_frame_ptr(h: u32) -> *const f64 {
    with(h, |i| i.frame.as_ptr()).unwrap_or(std::ptr::null())
}

/// Avisos acumulados desde a última leitura, como lista JSON no texto; devolve quantos.
#[unsafe(no_mangle)]
pub extern "C" fn sf_take_warnings(h: u32) -> u32 {
    with(h, |i| {
        let w = i.runner.take_warnings();
        set_text(serde_json::to_string(&w).unwrap_or_default());
        w.len() as u32
    })
    .unwrap_or(0)
}

#[unsafe(no_mangle)]
pub extern "C" fn sf_text_ptr() -> *const u8 {
    TEXT.with(|t| t.borrow().as_ptr())
}

#[unsafe(no_mangle)]
pub extern "C" fn sf_text_len() -> usize {
    TEXT.with(|t| t.borrow().len())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ciclo_de_vida_pela_interface_c() {
        let json = br#"{"components":[
            {"id":"V1","class":"Generic.EffortSource","params":{"E":5}},
            {"id":"R1","class":"Generic.Resistor","params":{"R":100}},
            {"id":"G","class":"Generic.FixedEffort"}],
          "connections":[["V1.a","R1.a"],["R1.b","G.a"],["V1.b","G.a"]],
          "observe":[{"component":"R1","output":"f"}]}"#;
        let p = sf_alloc(json.len());
        unsafe { std::ptr::copy_nonoverlapping(json.as_ptr(), p, json.len()) };
        let h = unsafe { sf_create(p, json.len()) };
        unsafe { sf_free(p, json.len()) };
        assert_ne!(h, 0, "{}", TEXT.with(|t| t.borrow().clone()));
        let reply: serde_json::Value = serde_json::from_str(&TEXT.with(|t| t.borrow().clone())).unwrap();
        assert_eq!(sf_advance(h, 0.01, 0), 0);

        // Quadro: tempo e, por componente, saídas, esforços, fluxos e sinais.
        let n = sf_frame(h) as usize;
        let frame = unsafe { std::slice::from_raw_parts(sf_frame_ptr(h), n) };
        assert!((frame[0] - 0.01).abs() < 1e-15);
        let mut at = 1;
        let mut r1_flow_a = f64::NAN;
        for c in reply["report"]["components"].as_array().unwrap() {
            let (no, np, ns) = (c["outputs"].as_array().unwrap().len(), c["ports"].as_array().unwrap().len(), c["signals"].as_array().unwrap().len());
            if c["id"] == "R1" {
                assert_eq!(c["ports"], serde_json::json!(["a", "b"]));
                assert!((frame[at + no] - frame[at + no + 1] - 5.0).abs() < 1e-9, "esforços de R1");
                r1_flow_a = frame[at + no + np];
            }
            at += no + 2 * np + ns;
        }
        assert_eq!(at, n);
        assert!((r1_flow_a - 0.05).abs() < 1e-9, "fluxo entrando em R1.a: {r1_flow_a}");
        assert!((sf_time(h) - 0.01).abs() < 1e-15);
        assert_eq!(sf_sample_width(h), 2);
        assert_eq!(sf_sample_total(h), 11.0);
        let n = sf_read_samples(h, 0.0, 100);
        assert_eq!(n, 11);
        let rows = unsafe { std::slice::from_raw_parts(sf_samples_ptr(h), 22) };
        assert!((rows[21] - 0.05).abs() < 1e-9, "{rows:?}");
        sf_destroy(h);
        assert_eq!(sf_advance(h, 1.0, 0), -2);
    }
}
