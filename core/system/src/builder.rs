//! Montagem: nós, redes digitais e componentes -> System com padrão fixo.

use crate::component::Component;
use crate::domain::Domain;
use crate::spec::{SignalDir, Spec};
use crate::system::{Entry, NodeRt, Owner, Scratch, System};
use sf_solver::{Dual, Pattern, VarInfo};
use std::fmt;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
pub struct NodeId(pub usize);
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
pub struct NetId(pub usize);
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
pub struct CompId(pub usize);

#[derive(Clone, Debug, PartialEq)]
pub enum BuildError {
    PortCount {
        component: String,
        expected: usize,
        got: usize,
    },
    SignalCount {
        component: String,
        expected: usize,
        got: usize,
    },
    DomainMismatch {
        component: String,
        port: String,
        node: String,
    },
    UnknownParam {
        component: String,
        param: String,
    },
    /// Duas saídas digitais na mesma rede (verificação 20 de 5.14): "comp.sinal" de cada uma.
    MultipleDrivers {
        first: String,
        second: String,
    },
}

impl fmt::Display for BuildError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::PortCount { component, expected, got } => write!(f, "{component}: {got} conectores ligados, o modelo tem {expected}"),
            Self::SignalCount { component, expected, got } => write!(f, "{component}: {got} sinais ligados, o modelo tem {expected}"),
            Self::DomainMismatch { component, port, node } => write!(f, "{component}.{port}: domínio diferente do nó {node}"),
            Self::UnknownParam { component, param } => write!(f, "{component}: parâmetro desconhecido {param}"),
            Self::MultipleDrivers { first, second } => write!(f, "saídas digitais ligadas entre si: {first} e {second}"),
        }
    }
}

impl std::error::Error for BuildError {}

struct NodeDef {
    name: String,
    domain: Domain,
    cap: f64,
    shunt: f64,
    initial: f64,
}

struct CompDef {
    name: String,
    comp: Box<dyn Component>,
    spec: Spec,
    ports: Vec<usize>,
    nets: Vec<usize>,
    params: Vec<f64>,
}

#[derive(Default)]
pub struct Builder {
    nodes: Vec<NodeDef>,
    nets: usize,
    comps: Vec<CompDef>,
}

impl Builder {
    pub fn new() -> Self {
        Self::default()
    }

    /// Nó de um domínio. Sem capacitância o nó é algébrico; nós fluídicos
    /// sempre recebem capacitância (3.3), nós elétricos uma condutância mínima.
    pub fn node(&mut self, domain: Domain, name: impl Into<String>) -> NodeId {
        self.nodes.push(NodeDef { name: name.into(), domain, cap: 0.0, shunt: 0.0, initial: 0.0 });
        NodeId(self.nodes.len() - 1)
    }

    pub fn node_domain(&self, n: NodeId) -> Domain {
        self.nodes[n.0].domain
    }

    /// Capacitância do nó: `cap·ė` entra na soma dos fluxos.
    pub fn set_node_cap(&mut self, n: NodeId, cap: f64) {
        self.nodes[n.0].cap = cap;
    }

    pub fn add_node_cap(&mut self, n: NodeId, cap: f64) {
        self.nodes[n.0].cap += cap;
    }

    /// Condutância para a referência (gmin dos nós elétricos).
    pub fn set_node_shunt(&mut self, n: NodeId, g: f64) {
        self.nodes[n.0].shunt = g;
    }

    pub fn set_node_initial(&mut self, n: NodeId, v: f64) {
        self.nodes[n.0].initial = v;
    }

    pub fn net(&mut self) -> NetId {
        self.nets += 1;
        NetId(self.nets - 1)
    }

    pub fn add(&mut self, name: impl Into<String>, comp: Box<dyn Component>, ports: &[NodeId], nets: &[NetId]) -> Result<CompId, BuildError> {
        let name = name.into();
        let spec = comp.describe();
        if spec.ports.len() != ports.len() {
            return Err(BuildError::PortCount { component: name, expected: spec.ports.len(), got: ports.len() });
        }
        if spec.signals.len() != nets.len() {
            return Err(BuildError::SignalCount { component: name, expected: spec.signals.len(), got: nets.len() });
        }
        for (p, n) in spec.ports.iter().zip(ports) {
            if self.nodes[n.0].domain != p.domain {
                return Err(BuildError::DomainMismatch { component: name, port: p.name.clone(), node: self.nodes[n.0].name.clone() });
            }
        }
        let params = spec.params.iter().map(|p| p.default).collect();
        self.comps.push(CompDef { name, comp, spec, ports: ports.iter().map(|n| n.0).collect(), nets: nets.iter().map(|n| n.0).collect(), params });
        Ok(CompId(self.comps.len() - 1))
    }

    pub fn spec(&self, c: CompId) -> &Spec {
        &self.comps[c.0].spec
    }

    pub fn set_param(&mut self, c: CompId, name: &str, v: f64) -> Result<(), BuildError> {
        let def = &mut self.comps[c.0];
        match def.spec.param_index(name) {
            Some(i) => {
                def.params[i] = v;
                Ok(())
            }
            None => Err(BuildError::UnknownParam { component: def.name.clone(), param: name.into() }),
        }
    }

    pub fn build(self) -> Result<System, BuildError> {
        let mut vars: Vec<VarInfo> = Vec::new();
        let mut owners = Vec::new();
        let mut initial = Vec::new();
        let mut nodes = Vec::new();
        for (i, nd) in self.nodes.iter().enumerate() {
            vars.push(VarInfo { differential: nd.cap > 0.0, atol: nd.domain.effort_kind().atol() });
            owners.push(Owner::Node(i));
            initial.push(nd.initial);
            nodes.push(NodeRt { var: i, domain: nd.domain, cap: nd.cap, shunt: nd.shunt, name: nd.name.clone() });
        }

        let mut entries = Vec::new();
        let (mut p_off, mut m_off, mut r_off) = (0, 0, 0);
        let mut theta = Vec::new();
        let mut net_driver: Vec<Option<usize>> = vec![None; self.nets];
        let mut net_owner: Vec<Option<String>> = vec![None; self.nets];
        for (ci, c) in self.comps.into_iter().enumerate() {
            let mut map = c.ports.clone();
            for (j, v) in c.spec.vars.iter().enumerate() {
                map.push(vars.len());
                vars.push(VarInfo { differential: v.differential, atol: v.kind.atol() });
                owners.push(Owner::Component { index: ci, var: j });
                initial.push(0.0);
            }
            for (si, s) in c.spec.signals.iter().enumerate() {
                if let SignalDir::Out { mode } = s.dir {
                    let net = c.nets[si];
                    let here = format!("{}.{}", c.name, s.name);
                    if let Some(first) = net_owner[net].take() {
                        return Err(BuildError::MultipleDrivers { first, second: here });
                    }
                    net_owner[net] = Some(here);
                    net_driver[net] = Some(m_off + mode);
                }
            }
            theta.extend_from_slice(&c.params);
            let (n_p, n_m, n_r) = (c.spec.params.len(), c.spec.modes.len(), c.spec.roots);
            entries.push(Entry {
                name: c.name,
                comp: c.comp,
                np: c.ports.len(),
                map,
                pos: Vec::new(),
                p_off,
                n_p,
                m_off,
                n_m,
                r_off,
                n_r,
                nets: c.nets,
                spec: c.spec,
            });
            p_off += n_p;
            m_off += n_m;
            r_off += n_r;
        }

        let n = vars.len();
        let mut cols: Vec<Vec<usize>> = vec![Vec::new(); n];
        for e in &entries {
            for &cj in &e.map {
                cols[cj].extend_from_slice(&e.map);
            }
        }
        let pattern = Pattern::from_columns(n, cols);
        for e in &mut entries {
            let nl = e.map.len();
            e.pos = (0..nl * nl).map(|idx| pattern.position(e.map[idx / nl], e.map[idx % nl]).expect("entrada no padrão")).collect();
        }
        let diag_pos = (0..n).map(|v| pattern.position(v, v).expect("diagonal")).collect();

        let max_nl = entries.iter().map(|e| e.map.len()).max().unwrap_or(0);
        let max_np = entries.iter().map(|e| e.np).max().unwrap_or(0);
        let max_ni = entries.iter().map(|e| e.map.len() - e.np).max().unwrap_or(0);
        let max_sig = entries.iter().map(|e| e.nets.len()).max().unwrap_or(0);
        let max_m = entries.iter().map(|e| e.n_m).max().unwrap_or(0);
        let scratch = Scratch {
            xf: vec![0.0; max_nl],
            xdf: vec![0.0; max_nl],
            flowf: vec![0.0; max_np],
            resf: vec![0.0; max_ni],
            xdual: vec![Dual::default(); max_nl],
            xddual: vec![Dual::default(); max_nl],
            flowd: vec![Dual::default(); max_np],
            resd: vec![Dual::default(); max_ni],
            sig: vec![0.0; max_sig],
            modes: vec![0.0; max_m],
            resets: Vec::new(),
        };

        Ok(System {
            entries,
            nodes,
            n,
            vars,
            owners,
            pattern,
            diag_pos,
            theta,
            modes: vec![0.0; m_off],
            pre_modes: vec![0.0; m_off],
            net_driver,
            n_roots: r_off,
            gmin_extra: 0.0,
            source_scale: 1.0,
            initial,
            scratch,
        })
    }
}
