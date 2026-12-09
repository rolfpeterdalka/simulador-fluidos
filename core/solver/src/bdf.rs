//! BDF de ordem 1 a 5, passo variável, para DAE de índice 1 (18.2).
//!
//! - Corretor: `ż = ż⁽⁰⁾ + c·(z − z⁽⁰⁾)` (ver history.rs); Newton modificado
//!   com a matriz `∂F/∂z + c·∂F/∂ż` reaproveitada enquanto c varia pouco
//!   (correção escalada por `2/(1 + c/c_J)`). Se nem a matriz nova converge,
//!   o mesmo passo é tentado uma vez com Newton completo (matriz reavaliada a
//!   cada iteração) antes de reduzir o passo: nas quinas das leis por partes
//!   (orifício com trecho reto, faixas com clamp) a matriz do lado de menor
//!   inclinação faz o Newton modificado oscilar com taxa 1.
//! - Teste de erro só nos estados (opção), passo e ordem à moda do DASSL:
//!   dobra o passo só com folga de 2×, senão reduz entre 0,5 e 0,9.
//! - Ao fim de cada passo aceito, procura cruzamentos de zero no interpolante.

use crate::dae::{Dae, JacobianKind};
use crate::error::{SolverError, worst_indices};
use crate::history::{History, MAX_ORDER};
use crate::init::{self, InitMethod, InitSettings, Workspace};
use crate::linear::SparseLu;
use crate::norm::{error_weights, wrms};
use crate::options::Options;
use crate::roots;

#[derive(Clone, Debug, PartialEq)]
pub enum StepResult {
    /// Passo aceito.
    Advanced,
    /// Passo aceito que terminou exatamente no instante de parada pedido.
    ReachedStop,
    /// Cruzamento localizado em `t` (dentro do último passo). O chamador trata
    /// o evento e chama `restart` em `t`.
    Root { t: f64, roots: Vec<usize> },
}

#[derive(Clone, Debug, Default)]
pub struct Stats {
    pub steps: u64,
    pub rejected: u64,
    pub newton_iters: u64,
    pub newton_failures: u64,
    pub jacobians: u64,
    pub roots: u64,
    pub restarts: u64,
}

pub struct Integrator {
    opts: Options,
    n: usize,
    atol: Vec<f64>,
    mask: Vec<bool>,
    hist: History,
    t: f64,
    t_prev: f64,
    h: f64,
    k: usize,
    k_last: usize,
    steps_at_order: usize,
    steps_since_restart: usize,
    z: Vec<f64>,
    zd: Vec<f64>,
    zp: Vec<f64>,
    zdp: Vec<f64>,
    zn: Vec<f64>,
    zdn: Vec<f64>,
    res: Vec<f64>,
    delta: Vec<f64>,
    w: Vec<f64>,
    est: Vec<f64>,
    ws: Workspace,
    c_jac: f64,
    jac_ok: bool,
    jac_fresh: bool,
    ss: f64,
    n_roots: usize,
    g_prev: Vec<f64>,
    g_sign: Vec<i8>,
    g_new: Vec<f64>,
    stats: Stats,
}

impl Integrator {
    pub fn new<D: Dae>(dae: &D, opts: Options) -> Result<Self, SolverError> {
        let n = dae.size();
        let lu = SparseLu::new(dae.pattern()).map_err(|e| SolverError::Structure(e.to_string()))?;
        let nnz = dae.pattern().nnz();
        let atol = dae.vars().iter().map(|v| v.atol).collect();
        let mask = dae.vars().iter().map(|v| v.differential || !opts.suppress_algebraic).collect();
        let nr = dae.root_count();
        let v = || vec![0.0; n];
        Ok(Self {
            opts,
            n,
            atol,
            mask,
            hist: History::new(n),
            t: 0.0,
            t_prev: 0.0,
            h: 0.0,
            k: 1,
            k_last: 1,
            steps_at_order: 0,
            steps_since_restart: 0,
            z: v(),
            zd: v(),
            zp: v(),
            zdp: v(),
            zn: v(),
            zdn: v(),
            res: v(),
            delta: v(),
            w: v(),
            est: v(),
            ws: Workspace { lu, values: vec![0.0; nnz] },
            c_jac: 0.0,
            jac_ok: false,
            jac_fresh: false,
            ss: 20.0,
            n_roots: nr,
            g_prev: vec![0.0; nr],
            g_sign: vec![0; nr],
            g_new: vec![0.0; nr],
            stats: Stats::default(),
        })
    }

    pub fn options(&self) -> &Options {
        &self.opts
    }

    pub fn stats(&self) -> &Stats {
        &self.stats
    }

    pub fn time(&self) -> f64 {
        self.t
    }

    pub fn state(&self) -> (&[f64], &[f64]) {
        (&self.z, &self.zd)
    }

    pub fn order(&self) -> usize {
        self.k_last
    }

    pub fn step_size(&self) -> f64 {
        self.h
    }

    /// Estado inicial consistente (18.3) com a LU do integrador.
    pub fn consistent_init<D: Dae>(&mut self, dae: &mut D, t: f64, z: &mut [f64], zd: &mut [f64]) -> Result<InitMethod, SolverError> {
        self.jac_ok = false;
        let s = InitSettings { rtol: self.opts.rtol, ..InitSettings::default() };
        init::consistent_init(dae, t, z, zd, &mut self.ws, &s)
    }

    /// Muda o passo máximo e, no passo fixo, o passo (sonda rápida, 9.4);
    /// valem a partir do próximo recomeço.
    pub fn set_step_limits(&mut self, h_max: f64, fixed_step: Option<f64>) {
        self.opts.h_max = h_max;
        self.opts.fixed_step = fixed_step;
    }

    /// Recomeça em ordem 1 a partir de (t, z, ż) consistentes (partida e eventos).
    pub fn restart<D: Dae>(&mut self, dae: &mut D, t: f64, z: &[f64], zd: &[f64]) {
        self.t = t;
        self.t_prev = t;
        self.z.copy_from_slice(z);
        self.zd.copy_from_slice(zd);
        self.hist.restart(t, z, zd);
        self.k = 1;
        self.k_last = 1;
        self.steps_at_order = 0;
        self.steps_since_restart = 0;
        self.jac_ok = false;
        self.ss = 20.0;
        self.h = self.initial_step();
        if self.n_roots > 0 {
            dae.roots(t, z, zd, &mut self.g_prev);
            for i in 0..self.n_roots {
                self.g_sign[i] = roots::sign(self.g_prev[i]);
            }
        }
        self.stats.restarts += 1;
    }

    fn h_min(&self) -> f64 {
        self.opts.h_min_rel * self.t.abs().max(1.0)
    }

    fn initial_step(&mut self) -> f64 {
        if let Some(h) = self.opts.fixed_step {
            return h;
        }
        error_weights(&self.z, self.opts.rtol, &self.atol, &mut self.w);
        let nrm = wrms(&self.zd, &self.w, Some(&self.mask));
        let est = if nrm > 0.0 { 0.5 / nrm } else { self.opts.h_init };
        est.min(self.opts.h_init).min(self.opts.h_max).max(100.0 * self.h_min())
    }

    /// Valor e derivada interpolados no último passo (t entre o passo anterior e o atual).
    pub fn interpolate(&self, t: f64, z: &mut [f64], zd: &mut [f64]) {
        self.hist.predict(self.k_last, t, z, zd);
    }

    fn estimate(&mut self, q: usize, t_new: f64) -> Option<f64> {
        if self.hist.error_estimate(q, t_new, &mut self.est) { Some(wrms(&self.est, &self.w, Some(&self.mask))) } else { None }
    }

    /// Um passo aceito, sem passar de `t_stop`.
    pub fn step<D: Dae>(&mut self, dae: &mut D, t_stop: f64) -> Result<StepResult, SolverError> {
        let (mut err_fails, mut conv_fails) = (0usize, 0usize);
        let mut full = false;
        let fixed = self.opts.fixed_step.is_some();
        loop {
            let remaining = t_stop - self.t;
            if remaining <= 0.0 {
                return Ok(StepResult::ReachedStop);
            }
            let h_planned = self.h.min(self.opts.h_max);
            let hit_stop = h_planned >= remaining || remaining - h_planned <= 1e-3 * h_planned;
            let t_new = if hit_stop { t_stop } else { self.t + h_planned };
            let h = t_new - self.t;
            let h_min = self.h_min();
            if h < h_min && !hit_stop {
                return Err(SolverError::StepTooSmall { t: self.t, h, worst: worst_indices(&self.est, &self.w, 5) });
            }
            let k = self.k;
            self.hist.predict(k, t_new, &mut self.zp, &mut self.zdp);
            let c = self.hist.corrector_coeff(k, t_new);
            error_weights(&self.z, self.opts.rtol, &self.atol, &mut self.w);

            if !self.newton(dae, t_new, c, full) {
                self.stats.newton_failures += 1;
                if !self.jac_fresh {
                    self.jac_ok = false;
                    continue;
                }
                if !full {
                    full = true;
                    continue;
                }
                full = false;
                conv_fails += 1;
                self.jac_ok = false;
                self.h = h * 0.25;
                if conv_fails > 10 || self.h < h_min {
                    return Err(SolverError::NoConvergence { t: self.t, worst: worst_indices(&self.delta, &self.w, 5) });
                }
                continue;
            }

            self.hist.build_candidate(t_new, &self.zn);
            let err_k = self.estimate(k, t_new).unwrap_or(0.0);
            if !fixed && err_k > 1.0 {
                self.stats.rejected += 1;
                err_fails += 1;
                let (mut knew, mut err_new) = (k, err_k);
                if k > 1
                    && let Some(e) = self.estimate(k - 1, t_new)
                    && e <= err_k
                {
                    knew = k - 1;
                    err_new = e;
                }
                let r = match err_fails {
                    1 => (0.9 * (2.0 * err_new + 1e-4).powf(-1.0 / (knew as f64 + 1.0))).clamp(0.25, 0.9),
                    2 => 0.25,
                    _ => {
                        knew = 1;
                        0.25
                    }
                };
                if knew != k {
                    self.k = knew;
                    self.steps_at_order = 0;
                }
                self.h = h * r;
                if self.h < h_min {
                    let _ = self.hist.error_estimate(k, t_new, &mut self.est);
                    return Err(SolverError::StepTooSmall { t: self.t, h: self.h, worst: worst_indices(&self.est, &self.w, 5) });
                }
                continue;
            }

            let max_order = self.opts.max_order.clamp(1, MAX_ORDER);
            let err_km1 = if !fixed && k > 1 { self.estimate(k - 1, t_new) } else { None };
            let err_kp1 = if !fixed && k < max_order && self.steps_at_order + 1 > k { self.estimate(k + 1, t_new) } else { None };

            self.hist.commit(t_new);
            self.t_prev = self.t;
            self.t = t_new;
            std::mem::swap(&mut self.z, &mut self.zn);
            std::mem::swap(&mut self.zd, &mut self.zdn);
            self.k_last = k;
            self.steps_at_order += 1;
            self.steps_since_restart += 1;
            self.stats.steps += 1;

            if let Some(hf) = self.opts.fixed_step {
                self.h = hf;
                self.k = (self.steps_since_restart + 1).min(2).min(max_order);
            } else {
                self.select(k, h, h_planned, hit_stop, err_k, err_km1, err_kp1);
            }

            if let Some(r) = self.check_roots(dae) {
                return Ok(r);
            }
            return Ok(if hit_stop { StepResult::ReachedStop } else { StepResult::Advanced });
        }
    }

    #[allow(clippy::too_many_arguments)]
    fn select(&mut self, k: usize, h: f64, h_planned: f64, hit_stop: bool, err_k: f64, err_km1: Option<f64>, err_kp1: Option<f64>) {
        let r_of = |e: f64, q: usize| (2.0 * e + 1e-4).powf(-1.0 / (q as f64 + 1.0));
        let (mut q, mut e_q) = (k, err_k);
        let mut best = r_of(err_k, k) / 1.2;
        if let Some(e) = err_km1 {
            let r = r_of(e, k - 1) / 1.3;
            if r > best {
                best = r;
                q = k - 1;
                e_q = e;
            }
        }
        if let Some(e) = err_kp1
            && r_of(e, k + 1) / 1.4 > best
        {
            q = k + 1;
            e_q = e;
        }
        let r = r_of(e_q, q);
        let factor = if r >= 2.0 {
            2.0
        } else if r <= 1.0 {
            r.clamp(0.5, 0.9)
        } else {
            1.0
        };
        if q != k {
            self.k = q;
            self.steps_at_order = 0;
        }
        self.h = if hit_stop && h < h_planned { h_planned } else { h * factor };
    }

    /// Newton modificado; true se convergiu (resultado em zn, zdn).
    /// Corretor. `full`: matriz reavaliada em cada iterado (Newton completo).
    fn newton<D: Dae>(&mut self, dae: &mut D, t_new: f64, c: f64, full: bool) -> bool {
        self.jac_fresh = false;
        let ratio = if self.c_jac > 0.0 { c / self.c_jac } else { 0.0 };
        if full || !self.jac_ok || !(0.6..=1.67).contains(&ratio) {
            dae.jacobian(t_new, &self.zp, &self.zdp, JacobianKind::Step { c }, &mut self.ws.values);
            self.stats.jacobians += 1;
            self.c_jac = c;
            self.jac_fresh = true;
            self.ss = 20.0;
            if self.ws.lu.factor(&self.ws.values).is_err() {
                self.jac_ok = false;
                return false;
            }
            self.jac_ok = true;
        }
        let scale = 2.0 / (1.0 + c / self.c_jac);
        self.zn.copy_from_slice(&self.zp);
        self.zdn.copy_from_slice(&self.zdp);
        let mut old = 0.0;
        for m in 0..self.opts.max_newton_iter {
            self.stats.newton_iters += 1;
            if full && m > 0 {
                dae.jacobian(t_new, &self.zn, &self.zdn, JacobianKind::Step { c }, &mut self.ws.values);
                self.stats.jacobians += 1;
                if self.ws.lu.factor(&self.ws.values).is_err() {
                    self.jac_ok = false;
                    return false;
                }
            }
            dae.residual(t_new, &self.zn, &self.zdn, &mut self.res);
            for i in 0..self.n {
                self.delta[i] = -self.res[i];
            }
            if self.ws.lu.solve(&mut self.delta).is_err() {
                self.jac_ok = false;
                return false;
            }
            if scale != 1.0 {
                for d in &mut self.delta {
                    *d *= scale;
                }
            }
            for i in 0..self.n {
                self.zn[i] += self.delta[i];
                self.zdn[i] += c * self.delta[i];
            }
            let nrm = wrms(&self.delta, &self.w, None);
            if !nrm.is_finite() {
                return false;
            }
            if m == 0 {
                old = nrm;
                if nrm <= 1e-4 * self.opts.newton_tol {
                    return true;
                }
            } else {
                let rate = (nrm / old).powf(1.0 / m as f64);
                if rate > 0.9 {
                    return false;
                }
                self.ss = rate / (1.0 - rate);
            }
            if self.ss * nrm <= self.opts.newton_tol {
                return true;
            }
        }
        false
    }

    fn check_roots<D: Dae>(&mut self, dae: &mut D) -> Option<StepResult> {
        if self.n_roots == 0 {
            return None;
        }
        dae.roots(self.t, &self.z, &self.zd, &mut self.g_new);
        let any = (0..self.n_roots).any(|i| roots::crossed(self.g_sign[i], self.g_new[i]));
        if !any {
            for i in 0..self.n_roots {
                self.g_prev[i] = self.g_new[i];
                let s = roots::sign(self.g_new[i]);
                if s != 0 {
                    self.g_sign[i] = s;
                }
            }
            return None;
        }
        let tol = self.opts.root_tol_rel * self.t.abs().max(1.0);
        let (hist, k) = (&self.hist, self.k_last);
        let (zi, zdi) = (&mut self.zp, &mut self.zdp);
        let found = roots::locate(self.t_prev, &self.g_prev, &self.g_sign, self.t, &self.g_new, tol, |t, g| {
            hist.predict(k, t, zi, zdi);
            dae.roots(t, zi, zdi, g);
        });
        self.stats.roots += 1;
        Some(StepResult::Root { t: found.t, roots: found.which })
    }
}
