//! LU esparsa (faer) com análise simbólica feita uma vez: o padrão de
//! esparsidade não muda durante a simulação (18.2).

use crate::dae::Pattern;
use faer::dyn_stack::{MemBuffer, MemStack};
use faer::sparse::linalg::lu::{LuRef, NumericLu, SymbolicLu, factorize_symbolic_lu};
use faer::sparse::{SparseColMatRef, SymbolicSparseColMat};
use faer::{Conj, MatMut, Par};

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum LinearError {
    Structure(String),
    Singular,
}

impl std::fmt::Display for LinearError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::Structure(m) => write!(f, "{m}"),
            Self::Singular => write!(f, "matriz singular"),
        }
    }
}

pub struct SparseLu {
    matrix: SymbolicSparseColMat<usize>,
    symbolic: SymbolicLu<usize>,
    numeric: NumericLu<usize, f64>,
    factor_mem: MemBuffer,
    solve_mem: MemBuffer,
    factored: bool,
}

impl SparseLu {
    pub fn new(p: &Pattern) -> Result<Self, LinearError> {
        let matrix = SymbolicSparseColMat::new_checked(p.n, p.n, p.col_ptr.clone(), None, p.row_idx.clone());
        let symbolic = factorize_symbolic_lu(matrix.as_ref(), Default::default()).map_err(|e| LinearError::Structure(format!("{e:?}")))?;
        let factor_mem = MemBuffer::new(symbolic.factorize_numeric_lu_scratch::<f64>(Par::Seq, Default::default()));
        let solve_mem = MemBuffer::new(symbolic.solve_in_place_scratch::<f64>(1, Par::Seq));
        Ok(Self { matrix, symbolic, numeric: NumericLu::new(), factor_mem, solve_mem, factored: false })
    }

    /// Fatora os valores dados (na ordem do padrão).
    pub fn factor(&mut self, values: &[f64]) -> Result<(), LinearError> {
        self.factored = false;
        if values.iter().any(|v| !v.is_finite()) {
            return Err(LinearError::Singular);
        }
        let a = SparseColMatRef::new(self.matrix.as_ref(), values);
        self.symbolic
            .factorize_numeric_lu::<f64>(&mut self.numeric, a, Par::Seq, MemStack::new(&mut self.factor_mem), Default::default())
            .map_err(|_| LinearError::Singular)?;
        self.factored = true;
        Ok(())
    }

    /// Resolve `A·x = b` no lugar (b entra em `rhs`, x sai em `rhs`).
    pub fn solve(&mut self, rhs: &mut [f64]) -> Result<(), LinearError> {
        if !self.factored {
            return Err(LinearError::Singular);
        }
        let n = rhs.len();
        let lu = LuRef::<usize, f64>::new_unchecked(&self.symbolic, &self.numeric);
        lu.solve_in_place_with_conj(Conj::No, MatMut::from_column_major_slice_mut(rhs, n, 1), Par::Seq, MemStack::new(&mut self.solve_mem));
        if rhs.iter().all(|v| v.is_finite()) { Ok(()) } else { Err(LinearError::Singular) }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn resolve_sistema_esparso() {
        // [4 1 0; 1 3 -1; 0 0 2] x = [1 2 3]
        let p = Pattern::from_columns(3, vec![vec![0, 1], vec![0, 1], vec![1, 2]]);
        let mut lu = SparseLu::new(&p).unwrap();
        let mut vals = vec![0.0; p.nnz()];
        for (r, c, v) in [(0, 0, 4.0), (1, 0, 1.0), (0, 1, 1.0), (1, 1, 3.0), (1, 2, -1.0), (2, 2, 2.0)] {
            vals[p.position(r, c).unwrap()] = v;
        }
        lu.factor(&vals).unwrap();
        let mut x = vec![1.0, 2.0, 3.0];
        lu.solve(&mut x).unwrap();
        let r = [4.0 * x[0] + x[1] - 1.0, x[0] + 3.0 * x[1] - x[2] - 2.0, 2.0 * x[2] - 3.0];
        assert!(r.iter().all(|v| v.abs() < 1e-12), "{r:?}");
    }

    #[test]
    fn matriz_singular_e_detectada() {
        let p = Pattern::dense(2);
        let mut lu = SparseLu::new(&p).unwrap();
        let vals = vec![1.0, 2.0, 2.0, 4.0];
        let ok = lu.factor(&vals).is_ok() && {
            let mut x = vec![1.0, 1.0];
            lu.solve(&mut x).is_ok()
        };
        assert!(!ok);
    }
}
