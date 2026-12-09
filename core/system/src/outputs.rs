//! Buffer circular de amostras (18.4): cada linha é [t, saída 1, saída 2, ...].
//! Cresce sob demanda até a capacidade; depois sobrescreve as mais antigas.

#[derive(Clone, Debug)]
pub struct SampleBuffer {
    width: usize,
    capacity: usize,
    data: Vec<f64>,
    head: usize,
    len: usize,
    total: u64,
}

impl SampleBuffer {
    pub fn new(width: usize, capacity: usize) -> Self {
        Self { width, capacity: capacity.max(1), data: Vec::new(), head: 0, len: 0, total: 0 }
    }

    /// Valores por linha (tempo + saídas).
    pub fn width(&self) -> usize {
        self.width
    }

    /// Amostras gravadas desde o início (inclui as já descartadas).
    pub fn total(&self) -> u64 {
        self.total
    }

    /// Índice da amostra mais antiga ainda guardada.
    pub fn first(&self) -> u64 {
        self.total - self.len as u64
    }

    pub fn len(&self) -> usize {
        self.len
    }

    pub fn is_empty(&self) -> bool {
        self.len == 0
    }

    pub fn push(&mut self, row: &[f64]) {
        debug_assert_eq!(row.len(), self.width);
        if self.len < self.capacity {
            self.data.extend_from_slice(row);
            self.len += 1;
        } else {
            let at = self.head * self.width;
            self.data[at..at + self.width].copy_from_slice(row);
            self.head = (self.head + 1) % self.capacity;
        }
        self.total += 1;
    }

    /// Linha pelo índice absoluto (desde o início), se ainda guardada.
    pub fn row(&self, index: u64) -> Option<&[f64]> {
        if index < self.first() || index >= self.total {
            return None;
        }
        let rel = (index - self.first()) as usize;
        let slot = (self.head + rel) % self.capacity.min(self.len.max(1));
        let slot = if self.len < self.capacity { rel } else { slot };
        Some(&self.data[slot * self.width..(slot + 1) * self.width])
    }

    /// Copia até `max` linhas a partir do índice `from`; devolve (primeiro índice copiado, linhas).
    pub fn read(&self, from: u64, max: usize, out: &mut Vec<f64>) -> (u64, usize) {
        let start = from.max(self.first());
        let count = (self.total.saturating_sub(start) as usize).min(max);
        for i in 0..count {
            if let Some(r) = self.row(start + i as u64) {
                out.extend_from_slice(r);
            }
        }
        (start, count)
    }

    pub fn clear(&mut self) {
        self.data.clear();
        self.head = 0;
        self.len = 0;
        self.total = 0;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn descarta_as_mais_antigas() {
        let mut b = SampleBuffer::new(2, 3);
        for i in 0..5 {
            b.push(&[i as f64, 10.0 * i as f64]);
        }
        assert_eq!(b.total(), 5);
        assert_eq!(b.first(), 2);
        let mut out = Vec::new();
        assert_eq!(b.read(0, 10, &mut out), (2, 3));
        assert_eq!(out, vec![2.0, 20.0, 3.0, 30.0, 4.0, 40.0]);
    }
}
