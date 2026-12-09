use crate::description::{CircuitDesc, ComponentDesc};
use crate::env::Env;
use crate::netlist::{Member, Netlist};
use crate::registry::{Instance, Registry};
use serde::Serialize;
use sf_system::{Builder, Domain, NetId, NodeId, RunError, RunOptions, Runner, SolverOptions, Spec, System};
use std::collections::{HashMap, HashSet};
use std::fmt;

/// Relatório da montagem, entregue à interface junto com a simulação.
#[derive(Clone, Debug, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Report {
    pub warnings: Vec<String>,
    pub components: Vec<ComponentInfo>,
    /// Colunas das amostras: "t" e "componente.saída".
    pub columns: Vec<String>,
    /// Colunas da sonda rápida (9.4), no mesmo formato.
    pub probe_columns: Vec<String>,
    /// Conectores livres (3.4), como "componente.conector".
    pub open_ports: Vec<String>,
    pub nodes: usize,
    pub variables: usize,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ComponentInfo {
    pub id: String,
    pub class: String,
    /// Índice global do primeiro parâmetro, para mudar parâmetros durante a simulação.
    pub param_base: usize,
    pub params: Vec<String>,
    pub outputs: Vec<String>,
    /// Conectores com fluxo e de sinal, na ordem do quadro (`sf_frame`, 8.7).
    pub ports: Vec<String>,
    pub signals: Vec<String>,
}

#[derive(Clone, Debug, PartialEq)]
pub enum AssemblyError {
    DuplicateId(String),
    BadComponent {
        id: String,
        message: String,
    },
    /// Ligação entre conectores de domínios diferentes, ou de sinal com contínuo (3.1).
    Incompatible {
        a: String,
        b: String,
    },
    Build(String),
}

impl fmt::Display for AssemblyError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::DuplicateId(id) => write!(f, "identificação repetida: {id}"),
            Self::BadComponent { id, message } => write!(f, "{id}: {message}"),
            Self::Incompatible { a, b } => write!(f, "ligação incompatível entre {a} e {b}"),
            Self::Build(m) => write!(f, "{m}"),
        }
    }
}

impl std::error::Error for AssemblyError {}

pub struct Assembly {
    pub system: System,
    /// (componente, saída) de cada coluna depois do tempo.
    pub observed: Vec<(usize, usize)>,
    /// O mesmo para a sonda rápida (9.4).
    pub probed: Vec<(usize, usize)>,
    pub run_options: RunOptions,
    pub report: Report,
}

impl Assembly {
    /// Partida da simulação (18.3).
    pub fn into_runner(self) -> Result<(Runner, Report), RunError> {
        let mut runner = Runner::new(self.system, self.run_options, &self.observed)?;
        runner.set_probe_outputs(&self.probed)?;
        Ok((runner, self.report))
    }
}

struct Placed {
    desc_index: usize,
    instance: Instance,
    spec: Spec,
}

/// Ponta de ligação: conector conhecido, nome livre ou nada (com aviso).
fn resolve(net: &mut Netlist, ep: &str, comps: &HashMap<&str, usize>, skipped: &HashSet<&str>, warnings: &mut Vec<String>) -> Option<usize> {
    if let Some(i) = net.lookup(ep) {
        return Some(i);
    }
    if let Some((c, _)) = ep.split_once('.') {
        if comps.contains_key(c) {
            warnings.push(format!("conector desconhecido: {ep}"));
            return None;
        }
        if skipped.contains(c) {
            return None;
        }
    }
    Some(net.add(ep.to_string(), Member::Free))
}

pub fn assemble(desc: &CircuitDesc, reg: &Registry) -> Result<Assembly, AssemblyError> {
    let env = Env::from_options(&desc.options);
    let mut report = Report::default();

    // Instâncias dos modelos.
    let mut ids: HashSet<&str> = HashSet::new();
    let mut skipped: HashSet<&str> = HashSet::new();
    let mut placed: Vec<Placed> = Vec::new();
    for (di, c) in desc.components.iter().enumerate() {
        if !ids.insert(c.id.as_str()) {
            return Err(AssemblyError::DuplicateId(c.id.clone()));
        }
        let Some(factory) = reg.factory(&c.class) else {
            report.warnings.push(format!("classe desconhecida {} ({}): o componente fica fora da simulação", c.class, c.id));
            skipped.insert(c.id.as_str());
            continue;
        };
        if let Some((name, v)) = c.params.iter().find(|(_, v)| !v.is_finite()) {
            return Err(AssemblyError::BadComponent { id: c.id.clone(), message: format!("valor inválido no parâmetro {name}: {v}") });
        }
        let instance = factory(c, &env).map_err(|message| AssemblyError::BadComponent { id: c.id.clone(), message })?;
        let spec = instance.model.describe();
        placed.push(Placed { desc_index: di, instance, spec });
    }
    let comp_of_id: HashMap<&str, usize> = placed.iter().enumerate().map(|(i, p)| (desc.components[p.desc_index].id.as_str(), i)).collect();

    // Pontas e ligações.
    let mut net = Netlist::default();
    let mut port_member: Vec<Vec<usize>> = Vec::new();
    let mut signal_member: Vec<Vec<usize>> = Vec::new();
    for (ci, p) in placed.iter().enumerate() {
        let id = &desc.components[p.desc_index].id;
        port_member
            .push(p.spec.ports.iter().enumerate().map(|(i, s)| net.add(format!("{id}.{}", s.name), Member::Port { comp: ci, index: i })).collect());
        signal_member.push(
            p.spec.signals.iter().enumerate().map(|(i, s)| net.add(format!("{id}.{}", s.name), Member::Signal { comp: ci, index: i })).collect(),
        );
    }
    for (ci, p) in placed.iter().enumerate() {
        for &(a, b) in &p.instance.bridges {
            net.union(port_member[ci][a], port_member[ci][b]);
        }
    }
    for [a, b] in &desc.connections {
        let ea = resolve(&mut net, a, &comp_of_id, &skipped, &mut report.warnings);
        let eb = resolve(&mut net, b, &comp_of_id, &skipped, &mut report.warnings);
        if let (Some(x), Some(y)) = (ea, eb) {
            net.union(x, y);
        }
    }
    // Canais ocultos de rótulo (D125): o conector `X#k` de um componente se
    // liga ao canal k dos outros componentes cujo conector principal está na
    // mesma rede que X (os nomes principais podem diferir: X com P, S com S).
    let mut channels: Vec<(usize, String, usize)> = Vec::new();
    for (ci, p) in placed.iter().enumerate() {
        for (i, port) in p.spec.ports.iter().enumerate() {
            let Some((base, k)) = port.name.split_once('#') else { continue };
            if let Some(bi) = p.spec.ports.iter().position(|q| q.name == base) {
                channels.push((net.find(port_member[ci][bi]), k.to_string(), port_member[ci][i]));
            }
        }
    }
    let mut first_channel: HashMap<(usize, String), usize> = HashMap::new();
    for (root, k, m) in channels {
        match first_channel.entry((root, k)) {
            std::collections::hash_map::Entry::Occupied(e) => net.union(*e.get(), m),
            std::collections::hash_map::Entry::Vacant(e) => {
                e.insert(m);
            }
        }
    }

    // Nós e redes digitais.
    let mut b = Builder::new();
    let mut node_of: Vec<Option<NodeId>> = vec![None; net.len()];
    let mut net_of: Vec<Option<NetId>> = vec![None; net.len()];
    let mut open: Vec<(NodeId, Domain, String)> = Vec::new();
    let mut node_extras: Vec<(NodeId, Domain, f64, String)> = Vec::new();
    for class in net.classes() {
        let ports: Vec<(usize, usize, usize)> = class
            .iter()
            .filter_map(|&m| match net.member(m) {
                Member::Port { comp, index } => Some((m, comp, index)),
                _ => None,
            })
            .collect();
        let signals: Vec<usize> = class.iter().copied().filter(|&m| matches!(net.member(m), Member::Signal { .. })).collect();
        if let (Some(&(p, ..)), Some(&s)) = (ports.first(), signals.first()) {
            return Err(AssemblyError::Incompatible { a: net.name(p).into(), b: net.name(s).into() });
        }
        if let Some(&(first, c0, i0)) = ports.first() {
            let domain = placed[c0].spec.ports[i0].domain;
            let mut volume = 0.0;
            for &(m, comp, index) in &ports {
                if placed[comp].spec.ports[index].domain != domain {
                    return Err(AssemblyError::Incompatible { a: net.name(first).into(), b: net.name(m).into() });
                }
                volume += placed[comp].instance.node_volumes.iter().filter(|(i, _)| *i == index).map(|(_, v)| v).sum::<f64>();
            }
            let rule = env.node_rule(domain, volume);
            let node = b.node(domain, net.name(first));
            b.set_node_cap(node, rule.cap);
            b.set_node_shunt(node, rule.shunt);
            b.set_node_initial(node, rule.initial);
            for &(m, ..) in &ports {
                node_of[m] = Some(node);
            }
            if reg.node_model(domain).is_some() {
                node_extras.push((node, domain, volume.max(Env::default_volume(domain)), net.name(first).to_string()));
            }
            // Livre: os conectores do nó são todos do mesmo componente (um só,
            // ou vários unidos por pontes internas, como os canais de um
            // terminal de válvulas), sem ligação a outro componente (D123).
            let closed = ports.iter().any(|&(_, c, i)| placed[c].instance.closed_when_free.contains(&i));
            let single = ports.iter().all(|&(_, c, _)| c == c0);
            if single && !closed && Env::warns_open(domain) {
                report.open_ports.push(net.name(first).to_string());
                open.push((node, domain, net.name(first).to_string()));
            }
        }
        if !signals.is_empty() {
            let n = b.net();
            for &m in &signals {
                net_of[m] = Some(n);
            }
        }
    }

    // Componentes, na ordem da descrição.
    let mut infos = Vec::new();
    for (ci, p) in placed.into_iter().enumerate() {
        let c = &desc.components[p.desc_index];
        let ports: Vec<NodeId> = port_member[ci].iter().map(|&m| node_of[m].expect("todo conector tem nó")).collect();
        let nets: Vec<NetId> = signal_member[ci].iter().map(|&m| net_of[m].expect("todo sinal tem rede")).collect();
        let id = b.add(c.id.clone(), p.instance.model, &ports, &nets).map_err(|e| AssemblyError::Build(e.to_string()))?;
        for (name, &v) in &c.params {
            // Parâmetros que o modelo não usa (só de exibição, por exemplo) ficam de fora.
            let _ = b.set_param(id, name, v);
        }
        infos.push(ComponentInfo {
            id: c.id.clone(),
            class: c.class.clone(),
            param_base: 0,
            params: p.spec.params.iter().map(|q| q.name.clone()).collect(),
            outputs: p.spec.outputs.clone(),
            ports: p.spec.ports.iter().map(|q| q.name.clone()).collect(),
            signals: p.spec.signals.iter().map(|q| q.name.clone()).collect(),
        });
    }

    // Terminadores dos conectores livres (3.4).
    for (node, domain, name) in open {
        if let Some(f) = reg.terminator(domain) {
            let d = ComponentDesc { id: format!("{name}~livre"), ..ComponentDesc::default() };
            let inst = f(&d, &env).map_err(|message| AssemblyError::BadComponent { id: d.id.clone(), message })?;
            b.add(d.id.clone(), inst.model, &[node], &[]).map_err(|e| AssemblyError::Build(e.to_string()))?;
        }
    }

    // Modelos ligados a todo nó do domínio.
    for (node, domain, volume, name) in node_extras {
        if let Some(f) = reg.node_model(domain) {
            let mut d = ComponentDesc { id: format!("{name}~nó"), ..ComponentDesc::default() };
            d.params.insert("V".into(), volume);
            let inst = f(&d, &env).map_err(|message| AssemblyError::BadComponent { id: d.id.clone(), message })?;
            b.add(d.id.clone(), inst.model, &[node], &[]).map_err(|e| AssemblyError::Build(e.to_string()))?;
        }
    }

    let system = b.build().map_err(|e| AssemblyError::Build(e.to_string()))?;
    for (ci, info) in infos.iter_mut().enumerate() {
        info.param_base = system.param_index(ci, 0).unwrap_or(0);
    }

    // Saídas observadas (8.2, passo 9).
    let mut observed = Vec::new();
    report.columns.push("t".into());
    for o in &desc.observe {
        let Some(&ci) = comp_of_id.get(o.component.as_str()) else {
            report.warnings.push(format!("saída observada de componente fora da simulação: {}.{}", o.component, o.output));
            continue;
        };
        match system.component_spec(ci).output_index(&o.output) {
            Some(oi) => {
                observed.push((ci, oi));
                report.columns.push(format!("{}.{}", o.component, o.output));
            }
            None => report.warnings.push(format!("saída desconhecida: {}.{}", o.component, o.output)),
        }
    }

    // Saídas da sonda rápida (9.4).
    let mut probed = Vec::new();
    report.probe_columns.push("t".into());
    for o in &desc.probe {
        let Some(&ci) = comp_of_id.get(o.component.as_str()) else {
            report.warnings.push(format!("saída da sonda de componente fora da simulação: {}.{}", o.component, o.output));
            continue;
        };
        match system.component_spec(ci).output_index(&o.output) {
            Some(oi) => {
                probed.push((ci, oi));
                report.probe_columns.push(format!("{}.{}", o.component, o.output));
            }
            None => report.warnings.push(format!("saída desconhecida na sonda: {}.{}", o.component, o.output)),
        }
    }

    // Opções de execução (18.4, 18.5).
    let o = &desc.options;
    let mut run = RunOptions::default();
    run.output_interval = o.output_interval.clamp(1e-4, 0.1);
    if run.output_interval != o.output_interval {
        report.warnings.push(format!("intervalo de saída {} s fora da faixa de 0,1 ms a 100 ms: usado {} s", o.output_interval, run.output_interval));
    }
    run.auto_step = o.auto_step;
    run.seed = o.seed;
    if o.single_step > 0.0 {
        run.single_step = o.single_step;
    }
    if o.verification {
        run.solver = SolverOptions::verification();
    }

    report.nodes = system.node_count();
    report.variables = system.var_count();
    report.components = infos;
    Ok(Assembly { system, observed, probed, run_options: run, report })
}
