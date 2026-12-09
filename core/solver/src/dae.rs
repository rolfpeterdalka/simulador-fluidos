//! O que o integrador precisa saber do sistema.

/// Informação por variável global.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct VarInfo {
    /// A derivada aparece no sistema (estado). Falso: variável algébrica.
    pub differential: bool,
    /// Tolerância absoluta da grandeza (18.4).
    pub atol: f64,
}

/// Que matriz montar.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum JacobianKind {
    /// Matriz de iteração do passo: `∂F/∂z + c·∂F/∂ż`.
    Step { c: f64 },
    /// Estado inicial (18.3): colunas dos estados em `∂F/∂ż`, das algébricas em `∂F/∂z`.
    Init,
}

/// Padrão de esparsidade fixo, em colunas comprimidas, com a diagonal sempre presente.
#[derive(Clone, Debug, PartialEq)]
pub struct Pattern {
    pub n: usize,
    pub col_ptr: Vec<usize>,
    pub row_idx: Vec<usize>,
}

impl Pattern {
    /// Monta a partir das linhas de cada coluna (ordena, remove repetições, inclui a diagonal).
    pub fn from_columns(n: usize, mut cols: Vec<Vec<usize>>) -> Self {
        assert_eq!(cols.len(), n);
        let mut col_ptr = Vec::with_capacity(n + 1);
        let mut row_idx = Vec::new();
        col_ptr.push(0);
        for (j, rows) in cols.iter_mut().enumerate() {
            rows.push(j);
            rows.sort_unstable();
            rows.dedup();
            row_idx.extend_from_slice(rows);
            col_ptr.push(row_idx.len());
        }
        Self { n, col_ptr, row_idx }
    }

    /// Matriz cheia (testes e sistemas pequenos).
    pub fn dense(n: usize) -> Self {
        Self::from_columns(n, (0..n).map(|_| (0..n).collect()).collect())
    }

    pub fn nnz(&self) -> usize {
        self.row_idx.len()
    }

    /// Posição de (linha, coluna) no vetor de valores.
    pub fn position(&self, row: usize, col: usize) -> Option<usize> {
        let (a, b) = (self.col_ptr[col], self.col_ptr[col + 1]);
        self.row_idx[a..b].binary_search(&row).ok().map(|i| a + i)
    }
}

/// Sistema `F(t, z, ż) = 0` com funções de cruzamento `g(t, z, ż)`.
pub trait Dae {
    fn size(&self) -> usize;
    fn vars(&self) -> &[VarInfo];
    fn pattern(&self) -> &Pattern;
    fn residual(&mut self, t: f64, z: &[f64], zd: &[f64], res: &mut [f64]);
    /// Valores da matriz pedida, na ordem de `pattern()`.
    fn jacobian(&mut self, t: f64, z: &[f64], zd: &[f64], kind: JacobianKind, values: &mut [f64]);
    fn root_count(&self) -> usize {
        0
    }
    fn roots(&mut self, _t: f64, _z: &[f64], _zd: &[f64], _g: &mut [f64]) {}
    /// Continuação do estado inicial (18.3): condutância mínima extra nos nós
    /// elétricos e escala das fontes independentes (0 a 1). Padrão: (0, 1).
    fn set_homotopy(&mut self, _gmin: f64, _source_scale: f64) {}
}
