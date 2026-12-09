//! Execução (18.2 a 18.5): partida, avanço com eventos de estado e de tempo,
//! iteração de eventos por fases, comandos como eventos, saídas interpoladas,
//! passo único, "até mudança de estado" e instantâneos. A sonda rápida do
//! osciloscópio (9.4) grava outras saídas num buffer próprio, a intervalos
//! menores, limitando o passo enquanto está ligada.

use crate::domain::PHASES;
use crate::eval::EventFlags;
use crate::outputs::SampleBuffer;
use crate::system::System;
use sf_solver::{Integrator, Options, SolverError, Stats, StepResult};
use std::collections::VecDeque;
use std::fmt;

#[derive(Clone, Debug)]
pub struct RunOptions {
    /// Intervalo de saída em s, de 0,1 ms a 100 ms (18.4). Também é o passo máximo.
    pub output_interval: f64,
    /// Passo automático; desligado, BDF2 de passo fixo igual ao intervalo de saída (18.4).
    pub auto_step: bool,
    /// Duração do passo único em s (18.5).
    pub single_step: f64,
    pub max_event_iterations: usize,
    /// Trepidação: mais de `chatter_events` eventos em `chatter_window` s (18.2).
    pub chatter_events: usize,
    pub chatter_window: f64,
    /// Linhas guardadas no buffer de saídas: 10 min a 1 ms (18.4).
    pub buffer_capacity: usize,
    /// Semente dos sorteios da partida (17.1); sem ela, cada partida sorteia outros valores.
    pub seed: Option<u64>,
    pub solver: Options,
}

impl Default for RunOptions {
    fn default() -> Self {
        Self {
            output_interval: 1e-3,
            auto_step: true,
            single_step: 0.05,
            max_event_iterations: 100,
            chatter_events: 1000,
            chatter_window: 1e-3,
            buffer_capacity: 600_000,
            seed: None,
            solver: Options::default(),
        }
    }
}

#[derive(Clone, Debug, PartialEq)]
pub enum RunError {
    /// Falha numérica (8.8), com os componentes donos das variáveis de maior erro.
    Solver { message: String, components: Vec<String> },
    /// Iteração de eventos sem ponto fixo (18.2, passo 3).
    EventLoop { t: f64 },
    /// Eventos demais num intervalo curto (18.2, proteção contra trepidação).
    Chatter { t: f64 },
    /// Parâmetro inexistente, valor inválido ou instantâneo de outro circuito.
    BadInput(String),
    /// Parada pedida por um componente (8.8): curto-circuito, dano.
    Fault { t: f64, message: String },
}

impl fmt::Display for RunError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Solver { message, components } if components.is_empty() => write!(f, "{message}"),
            Self::Solver { message, components } => write!(f, "{message}; componentes envolvidos: {}", components.join(", ")),
            Self::EventLoop { t } => write!(f, "laço de eventos sem convergência em t = {t} s"),
            Self::Chatter { t } => write!(f, "eventos em excesso em t = {t} s (trepidação)"),
            Self::BadInput(m) => write!(f, "{m}"),
            Self::Fault { t, message } => write!(f, "{message} (t = {t} s)"),
        }
    }
}

impl std::error::Error for RunError {}

/// Por que o avanço terminou.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Stop {
    Reached,
    /// Houve mudança de estado (18.2, passo 4) e o avanço pediu para parar nela.
    StateChanged {
        t: f64,
    },
}

/// Estado completo para "Redefinir" (18.3, passo 6). Os parâmetros não fazem
/// parte: os ajustes do usuário continuam valendo depois de restaurar.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Snapshot {
    pub t: f64,
    pub z: Vec<f64>,
    pub zd: Vec<f64>,
    pub modes: Vec<f64>,
}

/// Linhas guardadas pela sonda rápida: bem mais que um bloco de avanço da interface.
const PROBE_CAPACITY: usize = 200_000;
/// Menor intervalo da sonda (s).
const MIN_PROBE_INTERVAL: f64 = 1e-7;

/// Saídas observadas de um componente: (índice da saída, coluna na linha).
struct Group {
    comp: usize,
    n_out: usize,
    cols: Vec<(usize, usize)>,
}

/// Sonda rápida (9.4): as saídas dela a cada `interval`, enquanto ligada.
struct Probe {
    groups: Vec<Group>,
    row: Vec<f64>,
    buffer: SampleBuffer,
    interval: Option<f64>,
    next: u64,
}

/// Agrupa as saídas (componente, saída) por componente, com a coluna de cada uma (a 0 é o tempo).
fn groups_of(sys: &System, observed: &[(usize, usize)]) -> Result<Vec<Group>, RunError> {
    let mut groups: Vec<Group> = Vec::new();
    for (col, &(comp, out)) in observed.iter().enumerate() {
        if comp >= sys.component_count() || out >= sys.component_spec(comp).outputs.len() {
            return Err(RunError::BadInput(format!("saída observada inexistente: componente {comp}, saída {out}")));
        }
        match groups.iter_mut().find(|g| g.comp == comp) {
            Some(g) => g.cols.push((out, col + 1)),
            None => groups.push(Group { comp, n_out: sys.component_spec(comp).outputs.len(), cols: vec![(out, col + 1)] }),
        }
    }
    Ok(groups)
}

pub struct Runner {
    sys: System,
    integ: Integrator,
    opts: RunOptions,
    t: f64,
    z: Vec<f64>,
    zd: Vec<f64>,
    zi: Vec<f64>,
    zdi: Vec<f64>,
    groups: Vec<Group>,
    out_tmp: Vec<f64>,
    row: Vec<f64>,
    buffer: SampleBuffer,
    next_output: u64,
    probe: Probe,
    pending: Vec<(usize, f64)>,
    time_event: Option<f64>,
    event_times: VecDeque<f64>,
    state_changed: bool,
    warnings: Vec<String>,
    failed: Option<RunError>,
    initial: Snapshot,
}

/// Semente de uma partida sem semente dada: um contador espalhado, para que
/// partidas seguidas sorteiem valores diferentes.
fn fresh_seed() -> u64 {
    static STARTS: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(1);
    STARTS.fetch_add(1, std::sync::atomic::Ordering::Relaxed).wrapping_mul(0x9E37_79B9_7F4A_7C15)
}

fn solver_error(sys: &System, e: SolverError) -> RunError {
    let worst: &[usize] = match &e {
        SolverError::StepTooSmall { worst, .. } | SolverError::NoConvergence { worst, .. } | SolverError::InitFailed { worst } => worst,
        SolverError::Structure(_) => &[],
    };
    RunError::Solver { message: e.to_string(), components: sys.culprits(worst) }
}

impl Runner {
    /// Partida (18.3): modos e estados iniciais, estado consistente, iteração
    /// de eventos em t = 0, amostra de t = 0 e instantâneo inicial.
    /// `observed` lista (componente, índice da saída).
    pub fn new(mut sys: System, mut opts: RunOptions, observed: &[(usize, usize)]) -> Result<Self, RunError> {
        if !(opts.output_interval.is_finite() && opts.output_interval > 0.0) {
            return Err(RunError::BadInput(format!("intervalo de saída inválido: {}", opts.output_interval)));
        }
        let groups = groups_of(&sys, observed)?;
        // Passo máximo igual ao intervalo de saída (18.4, D31).
        opts.solver.h_max = opts.output_interval;
        if !opts.auto_step {
            opts.solver.fixed_step = Some(opts.output_interval);
        }
        let z = sys.initial_state(0.0, opts.seed.unwrap_or_else(fresh_seed));
        let n = z.len();
        let integ = Integrator::new(&sys, opts.solver.clone()).map_err(|e| solver_error(&sys, e))?;
        let width = observed.len() + 1;
        let max_out = groups.iter().map(|g| g.n_out).max().unwrap_or(0);
        let mut r = Self {
            sys,
            integ,
            t: 0.0,
            z,
            zd: vec![0.0; n],
            zi: vec![0.0; n],
            zdi: vec![0.0; n],
            groups,
            out_tmp: vec![0.0; max_out],
            row: vec![0.0; width],
            buffer: SampleBuffer::new(width, opts.buffer_capacity),
            next_output: 0,
            probe: Probe { groups: Vec::new(), row: vec![0.0], buffer: SampleBuffer::new(1, PROBE_CAPACITY), interval: None, next: 0 },
            pending: Vec::new(),
            time_event: None,
            event_times: VecDeque::new(),
            state_changed: false,
            warnings: Vec::new(),
            failed: None,
            initial: Snapshot::default(),
            opts,
        };
        r.event_iteration(0.0, true)?;
        r.state_changed = false;
        r.record_until(0.0, true);
        r.initial = r.snapshot();
        Ok(r)
    }

    pub fn time(&self) -> f64 {
        self.t
    }

    pub fn system(&self) -> &System {
        &self.sys
    }

    pub fn options(&self) -> &RunOptions {
        &self.opts
    }

    pub fn buffer(&self) -> &SampleBuffer {
        &self.buffer
    }

    /// Saídas da sonda rápida (9.4): (componente, saída) de cada coluna depois do tempo.
    pub fn set_probe_outputs(&mut self, observed: &[(usize, usize)]) -> Result<(), RunError> {
        let groups = groups_of(&self.sys, observed)?;
        let max_out = groups.iter().map(|g| g.n_out).max().unwrap_or(0);
        if self.out_tmp.len() < max_out {
            self.out_tmp.resize(max_out, 0.0);
        }
        self.probe.groups = groups;
        self.probe.row = vec![0.0; observed.len() + 1];
        self.probe.buffer = SampleBuffer::new(observed.len() + 1, PROBE_CAPACITY);
        Ok(())
    }

    /// Liga a sonda com o intervalo dado (s), ou desliga: enquanto ligada, o
    /// passo máximo (e o passo fixo) fica no menor entre ela e o intervalo de saída.
    pub fn set_probe_interval(&mut self, interval: Option<f64>) -> Result<(), RunError> {
        if let Some(dt) = interval
            && !(dt.is_finite() && dt > 0.0)
        {
            return Err(RunError::BadInput(format!("intervalo da sonda inválido: {dt}")));
        }
        let interval = interval.map(|dt| dt.max(MIN_PROBE_INTERVAL));
        if interval == self.probe.interval {
            return Ok(());
        }
        self.probe.interval = interval;
        self.probe.next = interval.map_or(0, |dt| (self.t / dt - 1e-9).ceil().max(0.0) as u64);
        let h = interval.map_or(self.opts.output_interval, |dt| dt.min(self.opts.output_interval));
        self.integ.set_step_limits(h, (!self.opts.auto_step).then_some(h));
        if self.failed.is_none() {
            self.integ.restart(&mut self.sys, self.t, &self.z, &self.zd);
        }
        Ok(())
    }

    pub fn probe_interval(&self) -> Option<f64> {
        self.probe.interval
    }

    pub fn probe_buffer(&self) -> &SampleBuffer {
        &self.probe.buffer
    }

    pub fn stats(&self) -> &Stats {
        self.integ.stats()
    }

    /// Estado no instante atual (z, ż).
    pub fn state(&self) -> (&[f64], &[f64]) {
        (&self.z, &self.zd)
    }

    pub fn state_changed(&self) -> bool {
        self.state_changed
    }

    pub fn failure(&self) -> Option<&RunError> {
        self.failed.as_ref()
    }

    pub fn take_warnings(&mut self) -> Vec<String> {
        std::mem::take(&mut self.warnings)
    }

    /// Saídas de um componente no instante atual (para a interface).
    pub fn outputs_now(&mut self, comp: usize, out: &mut [f64]) {
        self.sys.outputs_of(comp, self.t, &self.z, &self.zd, out);
    }

    /// Esforços e fluxos nos conectores de um componente no instante atual (8.7).
    pub fn port_values_now(&mut self, comp: usize) -> (Vec<f64>, Vec<f64>) {
        let (mut e, mut f) = (Vec::new(), Vec::new());
        self.sys.port_values(comp, self.t, &self.z, &self.zd, &mut e, &mut f);
        (e, f)
    }

    /// Quadro de um componente para a interface (8.4, 8.7): saídas, esforços
    /// e fluxos dos conectores e sinais, acrescentados a `out`.
    pub fn append_frame(&mut self, comp: usize, out: &mut Vec<f64>) {
        let n = self.sys.component_spec(comp).outputs.len();
        let start = out.len();
        out.resize(start + n, 0.0);
        self.sys.outputs_of(comp, self.t, &self.z, &self.zd, &mut out[start..]);
        self.sys.append_port_values(comp, self.t, &self.z, &self.zd, out);
    }

    /// Índice global de um parâmetro pelo nome.
    pub fn param_index(&self, comp: usize, name: &str) -> Option<usize> {
        let i = self.sys.component_spec(comp).param_index(name)?;
        self.sys.param_index(comp, i)
    }

    /// Enfileira uma mudança de parâmetro ou entrada; vale no próximo evento (8.4, 18.5).
    pub fn set_param(&mut self, index: usize, value: f64) -> Result<(), RunError> {
        if index >= self.sys.theta.len() {
            return Err(RunError::BadInput(format!("parâmetro {index} inexistente")));
        }
        if !value.is_finite() {
            return Err(RunError::BadInput(format!("valor inválido para o parâmetro {index}: {value}")));
        }
        self.pending.push((index, value));
        Ok(())
    }

    /// Avança até `t_target`; com `stop_on_change`, para na primeira mudança de estado.
    pub fn advance(&mut self, t_target: f64, stop_on_change: bool) -> Result<Stop, RunError> {
        if let Some(e) = &self.failed {
            return Err(e.clone());
        }
        self.state_changed = false;
        let r = self.advance_inner(t_target, stop_on_change);
        if let Err(e) = &r {
            self.failed = Some(e.clone());
        }
        r
    }

    /// Passo único (18.5).
    pub fn single_step(&mut self) -> Result<Stop, RunError> {
        let t = self.t + self.opts.single_step;
        self.advance(t, false)
    }

    /// Simular até mudança de estado (18.5), no máximo até `t_max`.
    pub fn run_until_state_change(&mut self, t_max: f64) -> Result<Stop, RunError> {
        self.advance(t_max, true)
    }

    pub fn snapshot(&self) -> Snapshot {
        Snapshot { t: self.t, z: self.z.clone(), zd: self.zd.clone(), modes: self.sys.modes.clone() }
    }

    /// Restaura um instantâneo com os parâmetros atuais: refaz o estado
    /// consistente e a iteração de eventos; as saídas recomeçam do instante dele.
    pub fn restore(&mut self, s: &Snapshot) -> Result<(), RunError> {
        if s.z.len() != self.z.len() || s.zd.len() != self.zd.len() || s.modes.len() != self.sys.modes.len() {
            return Err(RunError::BadInput("instantâneo de outro circuito".into()));
        }
        self.failed = None;
        self.t = s.t;
        self.z.copy_from_slice(&s.z);
        self.zd.copy_from_slice(&s.zd);
        self.sys.modes.copy_from_slice(&s.modes);
        self.buffer.clear();
        self.next_output = (s.t / self.opts.output_interval - 1e-9).ceil().max(0.0) as u64;
        self.probe.buffer.clear();
        self.probe.next = self.probe.interval.map_or(0, |dt| (s.t / dt - 1e-9).ceil().max(0.0) as u64);
        self.event_times.clear();
        if let Err(e) = self.event_iteration(s.t, true) {
            self.failed = Some(e.clone());
            return Err(e);
        }
        self.state_changed = false;
        self.record_until(s.t, true);
        Ok(())
    }

    /// Redefinir (8.1): volta ao instantâneo inicial.
    pub fn reset(&mut self) -> Result<(), RunError> {
        let s = self.initial.clone();
        self.restore(&s)
    }

    fn advance_inner(&mut self, t_target: f64, stop_on_change: bool) -> Result<Stop, RunError> {
        if !self.pending.is_empty() {
            self.handle_event(self.t)?;
            if stop_on_change && self.state_changed {
                return Ok(Stop::StateChanged { t: self.t });
            }
        }
        while self.t < t_target {
            let t_ev = self.time_event.filter(|&te| te <= t_target);
            if let Some(te) = t_ev
                && te <= self.t
            {
                self.handle_event(self.t)?;
                if stop_on_change && self.state_changed {
                    return Ok(Stop::StateChanged { t: self.t });
                }
                continue;
            }
            let t_stop = t_ev.unwrap_or(t_target);
            match self.integ.step(&mut self.sys, t_stop) {
                Err(e) => return Err(solver_error(&self.sys, e)),
                Ok(StepResult::Root { t, .. }) => {
                    self.record_until(t, false);
                    self.integ.interpolate(t, &mut self.z, &mut self.zd);
                    self.t = t;
                    self.handle_event(t)?;
                }
                Ok(StepResult::Advanced | StepResult::ReachedStop) => {
                    let tn = self.integ.time();
                    let at_event = t_ev.is_some_and(|te| tn >= te);
                    self.record_until(tn, !at_event);
                    let (z, zd) = self.integ.state();
                    self.z.copy_from_slice(z);
                    self.zd.copy_from_slice(zd);
                    self.t = tn;
                    if at_event {
                        self.handle_event(tn)?;
                    }
                }
            }
            if stop_on_change && self.state_changed {
                return Ok(Stop::StateChanged { t: self.t });
            }
        }
        Ok(Stop::Reached)
    }

    fn handle_event(&mut self, t: f64) -> Result<(), RunError> {
        self.event_times.push_back(t);
        while self.event_times.front().is_some_and(|&f| f < t - self.opts.chatter_window) {
            self.event_times.pop_front();
        }
        if self.event_times.len() > self.opts.chatter_events {
            return Err(RunError::Chatter { t });
        }
        self.event_iteration(t, false)?;
        self.record_until(t, true);
        Ok(())
    }

    fn apply_pending(&mut self) -> bool {
        let any = !self.pending.is_empty();
        for (i, v) in self.pending.drain(..) {
            self.sys.theta[i] = v;
        }
        any
    }

    fn reinit(&mut self, t: f64) -> Result<(), RunError> {
        match self.integ.consistent_init(&mut self.sys, t, &mut self.z, &mut self.zd) {
            Ok(_) => Ok(()),
            Err(e) => Err(solver_error(&self.sys, e)),
        }
    }

    /// Iteração de eventos (18.2, passos 2 a 5): pre(m) = m; até o ponto fixo,
    /// fases a–e e reinicialização das algébricas; reinício em ordem 1.
    fn event_iteration(&mut self, t: f64, force_init: bool) -> Result<(), RunError> {
        let mut need_init = self.apply_pending() || force_init;
        self.sys.pre_modes.copy_from_slice(&self.sys.modes);
        let mut flags = EventFlags::default();
        let mut resets = Vec::new();
        let (mut did_init, mut converged) = (false, false);
        for _ in 0..self.opts.max_event_iterations.max(1) {
            if need_init {
                self.reinit(t)?;
                did_init = true;
            }
            resets.clear();
            let mut changed = false;
            for phase in PHASES {
                changed |= self.sys.run_phase(phase, t, &self.z, &self.zd, &mut resets, &mut flags);
            }
            for &(g, v) in &resets {
                self.z[g] = v;
            }
            need_init = changed || !resets.is_empty();
            if !need_init {
                converged = true;
                break;
            }
        }
        self.warnings.append(&mut flags.warnings);
        if let Some(m) = flags.fault {
            return Err(RunError::Fault { t, message: m });
        }
        if flags.state_change {
            self.state_changed = true;
        }
        if !converged {
            return Err(RunError::EventLoop { t });
        }
        if !did_init {
            self.reinit(t)?;
        }
        self.integ.restart(&mut self.sys, t, &self.z, &self.zd);
        self.t = t;
        self.time_event = self.sys.next_time_event(t, &self.z, &self.zd);
        Ok(())
    }

    /// Grava as amostras k·Δ até `t_hi` (inclusive ou não), interpoladas pelo
    /// polinômio do integrador (18.4).
    fn record_until(&mut self, t_hi: f64, inclusive: bool) {
        let dt = self.opts.output_interval;
        let tol = 1e-12 * t_hi.abs().max(1.0);
        loop {
            let tk = self.next_output as f64 * dt;
            let take = if inclusive { tk <= t_hi + tol } else { tk < t_hi - tol };
            if !take {
                break;
            }
            let te = tk.min(t_hi);
            self.integ.interpolate(te, &mut self.zi, &mut self.zdi);
            self.row[0] = tk;
            for g in &self.groups {
                self.sys.outputs_of(g.comp, te, &self.zi, &self.zdi, &mut self.out_tmp[..g.n_out]);
                for &(oi, col) in &g.cols {
                    self.row[col] = self.out_tmp[oi];
                }
            }
            self.buffer.push(&self.row);
            self.next_output += 1;
        }
        self.record_probe_until(t_hi, inclusive);
    }

    /// Linhas da sonda rápida até `t_hi`, como as das saídas.
    fn record_probe_until(&mut self, t_hi: f64, inclusive: bool) {
        let Some(dt) = self.probe.interval else { return };
        if self.probe.groups.is_empty() {
            return;
        }
        let tol = 1e-12 * t_hi.abs().max(1.0);
        loop {
            let tk = self.probe.next as f64 * dt;
            let take = if inclusive { tk <= t_hi + tol } else { tk < t_hi - tol };
            if !take {
                break;
            }
            let te = tk.min(t_hi);
            self.integ.interpolate(te, &mut self.zi, &mut self.zdi);
            self.probe.row[0] = tk;
            for g in &self.probe.groups {
                self.sys.outputs_of(g.comp, te, &self.zi, &self.zdi, &mut self.out_tmp[..g.n_out]);
                for &(oi, col) in &g.cols {
                    self.probe.row[col] = self.out_tmp[oi];
                }
            }
            self.probe.buffer.push(&self.probe.row);
            self.probe.next += 1;
        }
    }
}
