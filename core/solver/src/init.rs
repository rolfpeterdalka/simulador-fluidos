//! Estado inicial consistente (18.3, passo 4): resolve `F(t, x, ẋ, y) = 0` em
//! ẋ (estados) e y (algébricas) com x fixo, por Newton amortecido; se falhar,
//! condutância mínima decrescente (1e-3 S a 1e-12 S) e continuação por fontes
//! (0 a 1 em 10 passos).
//!
//! A mesma rotina reinicializa as algébricas depois de eventos (18.2, passo f).

use crate::dae::{Dae, JacobianKind};
use crate::error::{SolverError, worst_indices};
use crate::linear::SparseLu;
use crate::norm::norm2;

/// Matriz e LU compartilhadas pelo passo e pela inicialização (mesmo padrão).
pub struct Workspace {
    pub lu: SparseLu,
    pub values: Vec<f64>,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum InitMethod {
    Newton,
    GminStepping,
    SourceStepping,
}

#[derive(Clone, Copy, Debug)]
pub struct InitSettings {
    pub rtol: f64,
    pub max_iter: usize,
    /// Escala de tempo para pesar correções de ẋ como erro em x (s).
    pub time_scale: f64,
}

impl Default for InitSettings {
    fn default() -> Self {
        Self { rtol: 1e-6, max_iter: 50, time_scale: 1e-3 }
    }
}

struct Scratch {
    res: Vec<f64>,
    delta: Vec<f64>,
    tz: Vec<f64>,
    tzd: Vec<f64>,
}

fn newton<D: Dae>(dae: &mut D, t: f64, z: &mut [f64], zd: &mut [f64], ws: &mut Workspace, s: &InitSettings, sc: &mut Scratch) -> bool {
    let n = z.len();
    let vars = dae.vars().to_vec();
    dae.residual(t, z, zd, &mut sc.res);
    let mut rnorm = norm2(&sc.res);
    if !rnorm.is_finite() {
        return false;
    }
    for _ in 0..s.max_iter {
        if rnorm == 0.0 {
            return true;
        }
        dae.jacobian(t, z, zd, JacobianKind::Init, &mut ws.values);
        if ws.lu.factor(&ws.values).is_err() {
            return false;
        }
        for i in 0..n {
            sc.delta[i] = -sc.res[i];
        }
        if ws.lu.solve(&mut sc.delta).is_err() {
            return false;
        }
        let mut acc = 0.0;
        for i in 0..n {
            let w = 1.0 / (s.rtol * z[i].abs() + vars[i].atol);
            let e = if vars[i].differential { sc.delta[i] * s.time_scale } else { sc.delta[i] };
            acc += (e * w) * (e * w);
        }
        let dnorm = (acc / n.max(1) as f64).sqrt();
        let apply = |lambda: f64, tz: &mut [f64], tzd: &mut [f64]| {
            for i in 0..n {
                if vars[i].differential {
                    tz[i] = z[i];
                    tzd[i] = zd[i] + lambda * sc.delta[i];
                } else {
                    tz[i] = z[i] + lambda * sc.delta[i];
                    tzd[i] = zd[i];
                }
            }
        };
        // Correção desprezível: aplica inteira e termina. Sem isso, no nível de
        // arredondamento a busca linear não reduz o resíduo e nunca aceita λ = 1.
        if dnorm <= 1e-3 {
            apply(1.0, &mut sc.tz, &mut sc.tzd);
            z.copy_from_slice(&sc.tz);
            zd.copy_from_slice(&sc.tzd);
            return true;
        }
        let mut lambda = 1.0;
        loop {
            apply(lambda, &mut sc.tz, &mut sc.tzd);
            dae.residual(t, &sc.tz, &sc.tzd, &mut sc.res);
            let rn = norm2(&sc.res);
            if rn.is_finite() && (rn <= rnorm || lambda <= 1.0 / 16.0) {
                rnorm = rn;
                break;
            }
            lambda *= 0.5;
            if lambda < 1.0 / 1024.0 {
                return false;
            }
        }
        z.copy_from_slice(&sc.tz);
        zd.copy_from_slice(&sc.tzd);
    }
    false
}

/// Resolve o estado inicial; z (estados) fica fixo, ż e as algébricas mudam.
pub fn consistent_init<D: Dae>(
    dae: &mut D,
    t: f64,
    z: &mut [f64],
    zd: &mut [f64],
    ws: &mut Workspace,
    s: &InitSettings,
) -> Result<InitMethod, SolverError> {
    let n = z.len();
    let mut sc = Scratch { res: vec![0.0; n], delta: vec![0.0; n], tz: vec![0.0; n], tzd: vec![0.0; n] };
    let (z0, zd0) = (z.to_vec(), zd.to_vec());

    dae.set_homotopy(0.0, 1.0);
    if newton(dae, t, z, zd, ws, s, &mut sc) {
        return Ok(InitMethod::Newton);
    }

    // Condutância mínima decrescente.
    z.copy_from_slice(&z0);
    zd.copy_from_slice(&zd0);
    let mut ok = true;
    for e in 3..=12 {
        dae.set_homotopy(10f64.powi(-e), 1.0);
        if !newton(dae, t, z, zd, ws, s, &mut sc) {
            ok = false;
            break;
        }
    }
    dae.set_homotopy(0.0, 1.0);
    if ok && newton(dae, t, z, zd, ws, s, &mut sc) {
        return Ok(InitMethod::GminStepping);
    }

    // Continuação por fontes.
    z.copy_from_slice(&z0);
    zd.copy_from_slice(&zd0);
    let mut ok = true;
    for k in 0..=10 {
        dae.set_homotopy(0.0, k as f64 / 10.0);
        if !newton(dae, t, z, zd, ws, s, &mut sc) {
            ok = false;
            break;
        }
    }
    dae.set_homotopy(0.0, 1.0);
    if ok {
        return Ok(InitMethod::SourceStepping);
    }

    dae.residual(t, z, zd, &mut sc.res);
    let ones = vec![1.0; n];
    Err(SolverError::InitFailed { worst: worst_indices(&sc.res, &ones, 5) })
}
