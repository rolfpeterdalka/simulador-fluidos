//! Histórico do BDF em diferenças divididas de Newton.
//!
//! Nós τ_0 (mais recente), τ_1, ... e a diagonal da tabela
//! `D_j = z[τ_0, ..., τ_j]`. Na partida (e após eventos) a tabela tem o nó
//! repetido `[t0, t0]` com `D_0 = z0` e `D_1 = ż0` (interpolação de Hermite),
//! o que dá o preditor de ordem 1 sem passos anteriores.
//!
//! - Preditor de ordem k: polinômio pelos nós τ_0..τ_k, avaliado em t_{n+1}.
//! - Corretor (BDF de coeficientes variáveis): `ż = ż⁽⁰⁾ + c·(z − z⁽⁰⁾)`, com
//!   `c = Σ_{i<k} 1/(t_{n+1} − τ_i)`.
//! - Erro local da ordem q: `D'_{q+1} · Π_{i<q}(t_{n+1} − τ_i) / c_q`, com a
//!   tabela já incluindo o ponto novo (D').

pub const MAX_ORDER: usize = 5;
const CAP: usize = MAX_ORDER + 2;

pub struct History {
    n: usize,
    tau: [f64; CAP],
    len: usize,
    dd: Vec<f64>,
    cand: Vec<f64>,
    cand_len: usize,
}

impl History {
    pub fn new(n: usize) -> Self {
        Self { n, tau: [0.0; CAP], len: 0, dd: vec![0.0; CAP * n], cand: vec![0.0; CAP * n], cand_len: 0 }
    }

    pub fn len(&self) -> usize {
        self.len
    }

    pub fn is_empty(&self) -> bool {
        self.len == 0
    }

    pub fn node(&self, i: usize) -> f64 {
        self.tau[i]
    }

    fn row(&self, j: usize) -> &[f64] {
        &self.dd[j * self.n..(j + 1) * self.n]
    }

    /// Partida: nó repetido com o valor e a derivada.
    pub fn restart(&mut self, t: f64, z: &[f64], zd: &[f64]) {
        let n = self.n;
        self.tau[0] = t;
        self.tau[1] = t;
        self.dd[..n].copy_from_slice(z);
        self.dd[n..2 * n].copy_from_slice(zd);
        self.len = 2;
        self.cand_len = 0;
    }

    /// Polinômio de Newton de grau k (nós 0..k) e sua derivada em t.
    pub fn predict(&self, k: usize, t: f64, z: &mut [f64], zd: &mut [f64]) {
        debug_assert!(k < self.len);
        z.copy_from_slice(self.row(0));
        zd.fill(0.0);
        let (mut w, mut wd) = (1.0, 0.0);
        for j in 1..=k {
            let dt = t - self.tau[j - 1];
            wd = wd * dt + w;
            w *= dt;
            let r = self.row(j);
            for i in 0..self.n {
                z[i] += w * r[i];
                zd[i] += wd * r[i];
            }
        }
    }

    /// Coeficiente do corretor de ordem k em t.
    pub fn corrector_coeff(&self, k: usize, t: f64) -> f64 {
        (0..k).map(|i| 1.0 / (t - self.tau[i])).sum()
    }

    /// Tabela candidata com o ponto novo; só vira histórico em `commit`.
    pub fn build_candidate(&mut self, t_new: f64, z_new: &[f64]) {
        let n = self.n;
        let m = (self.len + 1).min(CAP);
        self.cand[..n].copy_from_slice(z_new);
        for j in 1..m {
            let inv = 1.0 / (t_new - self.tau[j - 1]);
            let (prev, cur) = self.cand.split_at_mut(j * n);
            let prev = &prev[(j - 1) * n..];
            let old = &self.dd[(j - 1) * n..j * n];
            for i in 0..n {
                cur[i] = (prev[i] - old[i]) * inv;
            }
        }
        self.cand_len = m;
    }

    /// Estimativa do erro local da ordem q (exige a tabela candidata com q+2 linhas).
    pub fn error_estimate(&self, q: usize, t_new: f64, out: &mut [f64]) -> bool {
        if q == 0 || q + 1 >= self.cand_len {
            return false;
        }
        let (mut prod, mut c) = (1.0, 0.0);
        for i in 0..q {
            let d = t_new - self.tau[i];
            prod *= d;
            c += 1.0 / d;
        }
        let f = prod / c;
        let r = &self.cand[(q + 1) * self.n..(q + 2) * self.n];
        for i in 0..self.n {
            out[i] = r[i] * f;
        }
        true
    }

    /// Aceita o ponto novo.
    pub fn commit(&mut self, t_new: f64) {
        for j in (1..CAP).rev() {
            self.tau[j] = self.tau[j - 1];
        }
        self.tau[0] = t_new;
        std::mem::swap(&mut self.dd, &mut self.cand);
        self.len = self.cand_len;
        self.cand_len = 0;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn interpola_polinomio_exatamente() {
        // z(t) = 1 + 2t - t² + 0.5t³: grau 3, recuperado com 4 pontos.
        let f = |t: f64| 1.0 + 2.0 * t - t * t + 0.5 * t * t * t;
        let df = |t: f64| 2.0 - 2.0 * t + 1.5 * t * t;
        let mut h = History::new(1);
        h.restart(0.0, &[f(0.0)], &[df(0.0)]);
        for &t in &[0.1, 0.25, 0.5] {
            h.build_candidate(t, &[f(t)]);
            h.commit(t);
        }
        let (mut z, mut zd) = ([0.0], [0.0]);
        h.predict(3, 0.8, &mut z, &mut zd);
        assert!((z[0] - f(0.8)).abs() < 1e-12);
        assert!((zd[0] - df(0.8)).abs() < 1e-12);
    }
}
