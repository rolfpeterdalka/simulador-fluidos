/// Opções do integrador (18.2, 18.4).
#[derive(Clone, Debug)]
pub struct Options {
    /// Tolerância relativa: 1e-6 no uso normal, 1e-8 no modo de verificação.
    pub rtol: f64,
    /// Passo máximo: o intervalo de saída, para pulsos curtos não passarem despercebidos.
    pub h_max: f64,
    /// Teto do passo inicial após a partida e após eventos (18.2, passo 5).
    pub h_init: f64,
    /// Passo mínimo relativo: 1e-14 · máx(1, |t|).
    pub h_min_rel: f64,
    /// Ordem máxima do BDF (1 a 5).
    pub max_order: usize,
    /// `auto-step` desligado: BDF2 de passo constante, sem controle de erro (18.4).
    pub fixed_step: Option<f64>,
    pub max_newton_iter: usize,
    /// Limite de convergência do Newton, na norma em que a tolerância de erro vale 1.
    pub newton_tol: f64,
    /// Deixa as variáveis algébricas fora do teste de erro local.
    pub suppress_algebraic: bool,
    /// Tolerância da localização de cruzamentos: `root_tol_rel · máx(1, |t|)`.
    pub root_tol_rel: f64,
}

impl Default for Options {
    fn default() -> Self {
        Self {
            rtol: 1e-6,
            h_max: 1e-3,
            h_init: 1e-6,
            h_min_rel: 1e-14,
            max_order: 5,
            fixed_step: None,
            max_newton_iter: 4,
            newton_tol: 0.33,
            suppress_algebraic: true,
            root_tol_rel: 1e-12,
        }
    }
}

impl Options {
    /// Modo de verificação dos testes (18.4): rtol 1e-8.
    pub fn verification() -> Self {
        Self { rtol: 1e-8, ..Self::default() }
    }
}
