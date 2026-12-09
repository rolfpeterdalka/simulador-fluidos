use std::fmt;

/// Falhas do integrador (18.2, 18.3). `worst` lista as variáveis de maior
/// erro, para o sistema nomear os componentes donos (8.8).
#[derive(Clone, Debug, PartialEq)]
pub enum SolverError {
    /// Passo abaixo de 1e-14 s · máx(1, |t|).
    StepTooSmall { t: f64, h: f64, worst: Vec<usize> },
    /// O Newton não convergiu nem reduzindo o passo.
    NoConvergence { t: f64, worst: Vec<usize> },
    /// Estado inicial consistente não encontrado.
    InitFailed { worst: Vec<usize> },
    /// Estrutura da matriz inválida (análise simbólica).
    Structure(String),
}

impl fmt::Display for SolverError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::StepTooSmall { t, h, .. } => write!(f, "passo de integração mínimo atingido em t = {t} s (h = {h:e} s)"),
            Self::NoConvergence { t, .. } => write!(f, "o cálculo não convergiu em t = {t} s"),
            Self::InitFailed { .. } => write!(f, "não foi possível calcular um estado inicial consistente"),
            Self::Structure(m) => write!(f, "estrutura do sistema inválida: {m}"),
        }
    }
}

impl std::error::Error for SolverError {}

/// Índices das `count` maiores componentes de |v_i·w_i|.
pub fn worst_indices(v: &[f64], w: &[f64], count: usize) -> Vec<usize> {
    let mut idx: Vec<usize> = (0..v.len()).filter(|&i| v[i] != 0.0).collect();
    idx.sort_by(|&a, &b| (v[b] * w[b]).abs().total_cmp(&(v[a] * w[a]).abs()));
    idx.truncate(count);
    idx
}
