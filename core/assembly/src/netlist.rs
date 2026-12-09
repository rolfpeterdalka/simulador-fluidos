//! União das pontas ligadas (8.2, passo 3): cada classe de pontas vira um nó
//! (conectores contínuos) ou uma rede digital (sinais).

use std::collections::HashMap;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Member {
    Port {
        comp: usize,
        index: usize,
    },
    Signal {
        comp: usize,
        index: usize,
    },
    /// Nome livre (derivação, potencial): só junta as pontas que o citam.
    Free,
}

#[derive(Default)]
pub struct Netlist {
    parent: Vec<usize>,
    members: Vec<Member>,
    names: Vec<String>,
    by_name: HashMap<String, usize>,
}

impl Netlist {
    pub fn add(&mut self, name: String, m: Member) -> usize {
        let i = self.parent.len();
        self.parent.push(i);
        self.members.push(m);
        self.by_name.insert(name.clone(), i);
        self.names.push(name);
        i
    }

    pub fn len(&self) -> usize {
        self.parent.len()
    }

    pub fn lookup(&self, name: &str) -> Option<usize> {
        self.by_name.get(name).copied()
    }

    pub fn member(&self, i: usize) -> Member {
        self.members[i]
    }

    pub fn name(&self, i: usize) -> &str {
        &self.names[i]
    }

    pub fn find(&mut self, mut x: usize) -> usize {
        while self.parent[x] != x {
            self.parent[x] = self.parent[self.parent[x]];
            x = self.parent[x];
        }
        x
    }

    pub fn union(&mut self, a: usize, b: usize) {
        let (ra, rb) = (self.find(a), self.find(b));
        if ra != rb {
            let (lo, hi) = if ra < rb { (ra, rb) } else { (rb, ra) };
            self.parent[hi] = lo;
        }
    }

    /// Classes de pontas, na ordem da primeira ponta de cada uma.
    pub fn classes(&mut self) -> Vec<Vec<usize>> {
        let mut slot: HashMap<usize, usize> = HashMap::new();
        let mut out: Vec<Vec<usize>> = Vec::new();
        for i in 0..self.len() {
            let r = self.find(i);
            let s = *slot.entry(r).or_insert_with(|| {
                out.push(Vec::new());
                out.len() - 1
            });
            out[s].push(i);
        }
        out
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn junta_pontas_ligadas() {
        let mut n = Netlist::default();
        let a = n.add("A.1".into(), Member::Free);
        let b = n.add("B.1".into(), Member::Free);
        let c = n.add("C.1".into(), Member::Free);
        let d = n.add("D.1".into(), Member::Free);
        n.union(c, a);
        n.union(d, b);
        n.union(b, c);
        assert_eq!(n.classes(), vec![vec![a, b, c, d]]);
    }
}
