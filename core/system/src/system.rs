//! Sistema global: z = [valores dos nós | variáveis internas dos componentes].
//! Linha de um nó: soma dos fluxos que entram nos componentes + `cap·ė` +
//! `g·e`; linha de uma variável interna: o resíduo do componente dono.

use crate::component::Component;
use crate::domain::{Domain, Phase};
use crate::eval::{Eval, EventCtx, EventFlags, InitCtx, View};
use crate::spec::{SignalSpec, Spec};
use sf_solver::{Dae, Dual, JacobianKind, Pattern, VarInfo};

pub(crate) struct Entry {
    pub name: String,
    pub comp: Box<dyn Component>,
    pub spec: Spec,
    /// Variável local -> variável global (conectores, depois internas).
    pub map: Vec<usize>,
    pub np: usize,
    /// (linha local k, coluna local j) -> posição no vetor de valores.
    pub pos: Vec<usize>,
    pub p_off: usize,
    pub n_p: usize,
    pub m_off: usize,
    pub n_m: usize,
    pub r_off: usize,
    pub n_r: usize,
    pub nets: Vec<usize>,
}

pub(crate) struct NodeRt {
    pub var: usize,
    pub domain: Domain,
    pub cap: f64,
    pub shunt: f64,
    pub name: String,
}

pub(crate) struct Scratch {
    pub xf: Vec<f64>,
    pub xdf: Vec<f64>,
    pub flowf: Vec<f64>,
    pub resf: Vec<f64>,
    pub xdual: Vec<Dual>,
    pub xddual: Vec<Dual>,
    pub flowd: Vec<Dual>,
    pub resd: Vec<Dual>,
    pub sig: Vec<f64>,
    pub modes: Vec<f64>,
    pub resets: Vec<(usize, f64)>,
}

/// Dono de uma variável global (para mensagens de erro, 8.8).
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Owner {
    Node(usize),
    Component { index: usize, var: usize },
}

pub struct System {
    pub(crate) entries: Vec<Entry>,
    pub(crate) nodes: Vec<NodeRt>,
    pub(crate) n: usize,
    pub(crate) vars: Vec<VarInfo>,
    pub(crate) owners: Vec<Owner>,
    pub(crate) pattern: Pattern,
    pub(crate) diag_pos: Vec<usize>,
    pub(crate) theta: Vec<f64>,
    pub(crate) modes: Vec<f64>,
    pub(crate) pre_modes: Vec<f64>,
    pub(crate) net_driver: Vec<Option<usize>>,
    pub(crate) n_roots: usize,
    pub(crate) gmin_extra: f64,
    pub(crate) source_scale: f64,
    pub(crate) initial: Vec<f64>,
    pub(crate) scratch: Scratch,
}

#[inline]
fn gather(map: &[usize], z: &[f64], zd: &[f64], x: &mut [f64], xd: &mut [f64]) {
    for (k, &g) in map.iter().enumerate() {
        x[k] = z[g];
        xd[k] = zd[g];
    }
}

#[inline]
fn gather_signals(nets: &[usize], specs: &[SignalSpec], drivers: &[Option<usize>], modes: &[f64], out: &mut [f64]) {
    for (k, &n) in nets.iter().enumerate() {
        out[k] = drivers[n].map_or(specs[k].free, |m| modes[m]);
    }
}

impl System {
    pub fn component_count(&self) -> usize {
        self.entries.len()
    }

    pub fn component_name(&self, c: usize) -> &str {
        &self.entries[c].name
    }

    pub fn component_spec(&self, c: usize) -> &Spec {
        &self.entries[c].spec
    }

    pub fn find_component(&self, name: &str) -> Option<usize> {
        self.entries.iter().position(|e| e.name == name)
    }

    pub fn node_count(&self) -> usize {
        self.nodes.len()
    }

    pub fn var_count(&self) -> usize {
        self.n
    }

    /// Índice global de um parâmetro.
    pub fn param_index(&self, comp: usize, param: usize) -> Option<usize> {
        let e = self.entries.get(comp)?;
        (param < e.n_p).then_some(e.p_off + param)
    }

    pub fn param(&self, comp: usize, param: usize) -> f64 {
        let e = &self.entries[comp];
        self.theta[e.p_off + param]
    }

    pub fn mode(&self, comp: usize, i: usize) -> f64 {
        self.modes[self.entries[comp].m_off + i]
    }

    /// Nome legível de uma variável global ("R1.i", "nó n3").
    pub fn describe_var(&self, v: usize) -> String {
        match &self.owners[v] {
            Owner::Node(i) => format!("nó {}", self.nodes[*i].name),
            Owner::Component { index, var } => {
                let e = &self.entries[*index];
                format!("{}.{}", e.name, e.spec.vars[*var].name)
            }
        }
    }

    /// Componentes envolvidos nas variáveis (8.8, 18.2): o dono de uma
    /// variável interna ou os componentes ligados a um nó, sem repetição.
    pub fn culprits(&self, vars: &[usize]) -> Vec<String> {
        let mut out: Vec<String> = Vec::new();
        let mut add = |s: &str| {
            if !out.iter().any(|o| o == s) {
                out.push(s.to_string());
            }
        };
        for &v in vars {
            match self.owners.get(v) {
                Some(Owner::Component { index, .. }) => add(&self.entries[*index].name),
                Some(Owner::Node(_)) => {
                    for e in self.entries.iter().filter(|e| e.map[..e.np].contains(&v)) {
                        add(&e.name);
                    }
                }
                None => {}
            }
        }
        out
    }

    pub fn theta(&self) -> &[f64] {
        &self.theta
    }

    pub fn modes(&self) -> &[f64] {
        &self.modes
    }

    fn shunt(&self, nd: &NodeRt) -> f64 {
        if nd.domain == Domain::Electric && self.gmin_extra > nd.shunt { self.gmin_extra } else { nd.shunt }
    }

    /// Valores iniciais: nós e variáveis internas, com os modos iniciais (18.3,
    /// passos 2 e 3). `seed` alimenta os sorteios da partida.
    pub(crate) fn initial_state(&mut self, t: f64, seed: u64) -> Vec<f64> {
        let mut z = self.initial.clone();
        self.modes.fill(0.0);
        let mut rng = seed;
        let mut vars = Vec::new();
        for e in &self.entries {
            let ni = e.map.len() - e.np;
            vars.clear();
            vars.resize(ni, 0.0);
            let mut c =
                InitCtx { t, p: &self.theta[e.p_off..e.p_off + e.n_p], m: &mut self.modes[e.m_off..e.m_off + e.n_m], vars: &mut vars, rng: &mut rng };
            e.comp.initialize(&mut c);
            for j in 0..ni {
                z[e.map[e.np + j]] = vars[j];
            }
        }
        self.pre_modes.copy_from_slice(&self.modes);
        z
    }

    /// Uma fase da iteração de eventos; true se algum modo mudou.
    pub(crate) fn run_phase(&mut self, phase: Phase, t: f64, z: &[f64], zd: &[f64], resets: &mut Vec<(usize, f64)>, flags: &mut EventFlags) -> bool {
        let bit = phase.bit();
        let mut changed = false;
        for ei in 0..self.entries.len() {
            let e = &self.entries[ei];
            if e.spec.phases & bit == 0 {
                continue;
            }
            let (nl, np, nm, m_off) = (e.map.len(), e.np, e.n_m, e.m_off);
            let s = &mut self.scratch;
            gather(&e.map, z, zd, &mut s.xf[..nl], &mut s.xdf[..nl]);
            gather_signals(&e.nets, &e.spec.signals, &self.net_driver, &self.modes, &mut s.sig[..e.nets.len()]);
            s.modes[..nm].copy_from_slice(&self.modes[m_off..m_off + nm]);
            let mut local = std::mem::take(&mut s.resets);
            local.clear();
            let had_fault = flags.fault.is_some();
            {
                let mut c = EventCtx {
                    t,
                    np,
                    x: &s.xf[..nl],
                    xd: &s.xdf[..nl],
                    p: &self.theta[e.p_off..e.p_off + e.n_p],
                    pre: &self.pre_modes[m_off..m_off + nm],
                    sig: &s.sig[..e.nets.len()],
                    m: &mut s.modes[..nm],
                    resets: &mut local,
                    flags,
                };
                e.comp.handle_event(phase, &mut c);
            }
            if let (false, Some(m)) = (had_fault, flags.fault.as_mut()) {
                *m = format!("{}: {m}", e.name);
            }
            if s.modes[..nm] != self.modes[m_off..m_off + nm] {
                self.modes[m_off..m_off + nm].copy_from_slice(&s.modes[..nm]);
                changed = true;
            }
            for (i, v) in local.drain(..) {
                resets.push((e.map[np + i], v));
            }
            s.resets = local;
        }
        changed
    }

    /// Instante do próximo evento de tempo declarado pelos componentes.
    pub(crate) fn next_time_event(&mut self, t: f64, z: &[f64], zd: &[f64]) -> Option<f64> {
        let mut best: Option<f64> = None;
        for e in &self.entries {
            if !e.spec.time_events {
                continue;
            }
            let nl = e.map.len();
            let s = &mut self.scratch;
            gather(&e.map, z, zd, &mut s.xf[..nl], &mut s.xdf[..nl]);
            gather_signals(&e.nets, &e.spec.signals, &self.net_driver, &self.modes, &mut s.sig[..e.nets.len()]);
            let v = View {
                t,
                np: e.np,
                x: &s.xf[..nl],
                xd: &s.xdf[..nl],
                p: &self.theta[e.p_off..e.p_off + e.n_p],
                m: &self.modes[e.m_off..e.m_off + e.n_m],
                pre: &self.pre_modes[e.m_off..e.m_off + e.n_m],
                sig: &s.sig[..e.nets.len()],
            };
            if let Some(te) = e.comp.time_event(&v) {
                best = Some(best.map_or(te, |b: f64| b.min(te)));
            }
        }
        best
    }

    /// Saídas de um componente.
    pub fn outputs_of(&mut self, comp: usize, t: f64, z: &[f64], zd: &[f64], out: &mut [f64]) {
        let e = &self.entries[comp];
        let nl = e.map.len();
        let s = &mut self.scratch;
        gather(&e.map, z, zd, &mut s.xf[..nl], &mut s.xdf[..nl]);
        gather_signals(&e.nets, &e.spec.signals, &self.net_driver, &self.modes, &mut s.sig[..e.nets.len()]);
        let v = View {
            t,
            np: e.np,
            x: &s.xf[..nl],
            xd: &s.xdf[..nl],
            p: &self.theta[e.p_off..e.p_off + e.n_p],
            m: &self.modes[e.m_off..e.m_off + e.n_m],
            pre: &self.pre_modes[e.m_off..e.m_off + e.n_m],
            sig: &s.sig[..e.nets.len()],
        };
        e.comp.compute_outputs(&v, out);
    }

    /// Esforço e fluxo em cada conector de um componente (valores junto aos
    /// conectores, 8.7): fluxo positivo entrando no componente (3.1).
    pub fn port_values(&mut self, comp: usize, t: f64, z: &[f64], zd: &[f64], efforts: &mut Vec<f64>, flows: &mut Vec<f64>) {
        let mut all = Vec::new();
        self.append_port_values(comp, t, z, zd, &mut all);
        let np = self.entries[comp].np;
        efforts.clear();
        efforts.extend_from_slice(&all[..np]);
        flows.clear();
        flows.extend_from_slice(&all[np..2 * np]);
    }

    /// Esforços e fluxos dos conectores e valores dos sinais (como o
    /// componente os lê) acrescentados a `out`: o quadro da interface (8.4, 8.7).
    pub fn append_port_values(&mut self, comp: usize, t: f64, z: &[f64], zd: &[f64], out: &mut Vec<f64>) {
        let e = &self.entries[comp];
        let (nl, np) = (e.map.len(), e.np);
        let ni = nl - np;
        let s = &mut self.scratch;
        gather(&e.map, z, zd, &mut s.xf[..nl], &mut s.xdf[..nl]);
        gather_signals(&e.nets, &e.spec.signals, &self.net_driver, &self.modes, &mut s.sig[..e.nets.len()]);
        s.flowf[..np].fill(0.0);
        s.resf[..ni].fill(0.0);
        {
            let mut ev = Eval {
                t,
                np,
                x: &s.xf[..nl],
                xd: &s.xdf[..nl],
                p: &self.theta[e.p_off..e.p_off + e.n_p],
                m: &self.modes[e.m_off..e.m_off + e.n_m],
                sig: &s.sig[..e.nets.len()],
                flow: &mut s.flowf[..np],
                res: &mut s.resf[..ni],
                source_scale: self.source_scale,
            };
            e.comp.eval_f64(&mut ev);
        }
        out.extend_from_slice(&s.xf[..np]);
        out.extend_from_slice(&s.flowf[..np]);
        out.extend_from_slice(&s.sig[..e.nets.len()]);
    }
}

impl Dae for System {
    fn size(&self) -> usize {
        self.n
    }

    fn vars(&self) -> &[VarInfo] {
        &self.vars
    }

    fn pattern(&self) -> &Pattern {
        &self.pattern
    }

    fn residual(&mut self, t: f64, z: &[f64], zd: &[f64], res: &mut [f64]) {
        res.fill(0.0);
        let s = &mut self.scratch;
        for e in &self.entries {
            let (nl, np) = (e.map.len(), e.np);
            let ni = nl - np;
            gather(&e.map, z, zd, &mut s.xf[..nl], &mut s.xdf[..nl]);
            gather_signals(&e.nets, &e.spec.signals, &self.net_driver, &self.modes, &mut s.sig[..e.nets.len()]);
            s.flowf[..np].fill(0.0);
            s.resf[..ni].fill(0.0);
            {
                let mut ev = Eval {
                    t,
                    np,
                    x: &s.xf[..nl],
                    xd: &s.xdf[..nl],
                    p: &self.theta[e.p_off..e.p_off + e.n_p],
                    m: &self.modes[e.m_off..e.m_off + e.n_m],
                    sig: &s.sig[..e.nets.len()],
                    flow: &mut s.flowf[..np],
                    res: &mut s.resf[..ni],
                    source_scale: self.source_scale,
                };
                e.comp.eval_f64(&mut ev);
            }
            for k in 0..np {
                res[e.map[k]] += s.flowf[k];
            }
            for j in 0..ni {
                res[e.map[np + j]] += s.resf[j];
            }
        }
        for nd in &self.nodes {
            let v = nd.var;
            res[v] += nd.cap * zd[v] + self.shunt(nd) * z[v];
        }
    }

    fn jacobian(&mut self, t: f64, z: &[f64], zd: &[f64], kind: JacobianKind, values: &mut [f64]) {
        values.fill(0.0);
        let seed = |vars: &[VarInfo], g: usize| match kind {
            JacobianKind::Step { c } => (1.0, c),
            JacobianKind::Init => {
                if vars[g].differential {
                    (0.0, 1.0)
                } else {
                    (1.0, 0.0)
                }
            }
        };
        let s = &mut self.scratch;
        for e in &self.entries {
            let (nl, np) = (e.map.len(), e.np);
            let ni = nl - np;
            gather(&e.map, z, zd, &mut s.xf[..nl], &mut s.xdf[..nl]);
            gather_signals(&e.nets, &e.spec.signals, &self.net_driver, &self.modes, &mut s.sig[..e.nets.len()]);
            for k in 0..nl {
                s.xdual[k] = Dual::constant(s.xf[k]);
                s.xddual[k] = Dual::constant(s.xdf[k]);
            }
            for j in 0..nl {
                let (a, b) = seed(&self.vars, e.map[j]);
                s.xdual[j].d = a;
                s.xddual[j].d = b;
                s.flowd[..np].fill(Dual::default());
                s.resd[..ni].fill(Dual::default());
                {
                    let mut ev = Eval {
                        t,
                        np,
                        x: &s.xdual[..nl],
                        xd: &s.xddual[..nl],
                        p: &self.theta[e.p_off..e.p_off + e.n_p],
                        m: &self.modes[e.m_off..e.m_off + e.n_m],
                        sig: &s.sig[..e.nets.len()],
                        flow: &mut s.flowd[..np],
                        res: &mut s.resd[..ni],
                        source_scale: self.source_scale,
                    };
                    e.comp.eval_dual(&mut ev);
                }
                s.xdual[j].d = 0.0;
                s.xddual[j].d = 0.0;
                for k in 0..np {
                    values[e.pos[k * nl + j]] += s.flowd[k].d;
                }
                for i in 0..ni {
                    values[e.pos[(np + i) * nl + j]] += s.resd[i].d;
                }
            }
        }
        for nd in &self.nodes {
            let v = nd.var;
            let (a, b) = seed(&self.vars, v);
            values[self.diag_pos[v]] += a * self.shunt(nd) + b * nd.cap;
        }
    }

    fn root_count(&self) -> usize {
        self.n_roots
    }

    fn roots(&mut self, t: f64, z: &[f64], zd: &[f64], g: &mut [f64]) {
        let s = &mut self.scratch;
        for e in &self.entries {
            if e.n_r == 0 {
                continue;
            }
            let nl = e.map.len();
            gather(&e.map, z, zd, &mut s.xf[..nl], &mut s.xdf[..nl]);
            gather_signals(&e.nets, &e.spec.signals, &self.net_driver, &self.modes, &mut s.sig[..e.nets.len()]);
            let v = View {
                t,
                np: e.np,
                x: &s.xf[..nl],
                xd: &s.xdf[..nl],
                p: &self.theta[e.p_off..e.p_off + e.n_p],
                m: &self.modes[e.m_off..e.m_off + e.n_m],
                pre: &self.pre_modes[e.m_off..e.m_off + e.n_m],
                sig: &s.sig[..e.nets.len()],
            };
            e.comp.zero_crossings(&v, &mut g[e.r_off..e.r_off + e.n_r]);
        }
    }

    fn set_homotopy(&mut self, gmin: f64, source_scale: f64) {
        self.gmin_extra = gmin;
        self.source_scale = source_scale;
    }
}
