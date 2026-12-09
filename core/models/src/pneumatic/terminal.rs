//! Terminal de válvulas e bloco de comando com função de segurança (14.7,
//! 14.14, Modelo proposto).
//!
//! As válvulas são 5/2 (ou 3/2) de duas posições comandadas pelos sinais dos
//! solenoides, ligados por rótulo como nas válvulas configuráveis (3.5). O
//! carretel troca de posição de uma vez, `onDelay` depois do comando de
//! acionar ou `offDelay` depois do de soltar; um comando desfeito antes do
//! prazo cancela a troca. O solenoide é um componente elétrico à parte, que
//! dá o sinal: `vMin` fica só como dado do catálogo.
//!
//! - Válvula avulsa para o terminal: 5/2 com retorno por mola; E (solenoide)
//!   ou S (acionamento auxiliar) aciona. C14 é a alimentação do piloto,
//!   ideal (sem vazão).
//! - Discos do terminal: os canais C1 (alimentação), C35 (escapes 3 e 5), C8
//!   e C1214 (piloto) passam de um lado ao outro (pontes L–R); as saídas são
//!   C2 e C4. Disco M: 5/2 com retorno por mola e solenoide E. Disco J: 5/2
//!   biestável, EL aciona e ER solta (os dois juntos mantêm). `posNoWanted`
//!   = 1 pede a posição acionada (entrada externa).
//! - Placas de fim: só pontes (C1 com o canal, C35 com o canal); os canais
//!   de piloto terminam fechados.
//! - Bloco de segurança: dois canais, cada um com o seu solenoide (E1, E2) e
//!   o seu sensor de posição (saídas S1, S2, por rótulo). A saída só recebe
//!   ar com os dois acionados; com qualquer um em repouso ela escapa. Versão
//!   3/2 (C1, C2, C3) e versão 5/2 (C1, C21 = C22, C3, C4, C5): em repouso
//!   1→2 e 4→5, com os dois acionados 1→4 e 2→3.
//!
//! Posição acionada: 1→4 e 2→3; em repouso: 1→2 e 4→5 (ISO 5599).

use super::flow;
use super::iso6358::c_si_nominal;
use crate::timing::TimedSpool as Spool;
use sf_system::{Domain, Eval, EventCtx, InitCtx, Model, Phase, Scalar, Spec, View};

/// Fluxos de uma 5/2 nos conectores (1, 2, 3, 4, 5), somados em `f`.
#[allow(clippy::too_many_arguments)]
fn five_two<S: Scalar>(f: &mut [S], actuated: bool, c: f64, p: &[S], i1: usize, i2: usize, i3: usize, i4: usize, i5: usize) {
    let mut path = |a: usize, b: usize| {
        let m = flow(c, p[a], p[b]);
        f[a] += m;
        f[b] -= m;
    };
    if actuated {
        path(i1, i4);
        path(i2, i3);
    } else {
        path(i1, i2);
        path(i4, i5);
    }
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum TerminalKind {
    /// Válvula solenoide para o terminal (C1..C5, C14, E, S).
    Valve,
    /// Disco J: biestável (EL, ER).
    DiskJ,
    /// Disco M: monoestável (E).
    DiskM,
}

/// Conectores dos discos, na ordem do catálogo.
pub const DISK_PORTS: [&str; 10] = ["C2", "C4", "C35L", "C35R", "C8L", "C8R", "C1214L", "C1214R", "C1L", "C1R"];

pub struct TerminalValve {
    pub kind: TerminalKind,
}

impl TerminalValve {
    const SPOOL: Spool = Spool { base: 0 };

    fn disk(&self) -> bool {
        self.kind != TerminalKind::Valve
    }

    /// Índice do primeiro parâmetro (qNN).
    fn q(&self) -> usize {
        usize::from(self.disk())
    }

    /// (1, 2, 3, 4, 5) nos conectores do modelo.
    fn ports(&self) -> (usize, usize, usize, usize, usize) {
        if self.disk() { (8, 0, 2, 1, 2) } else { (0, 1, 2, 3, 4) }
    }

    fn n_ports(&self) -> usize {
        if self.disk() { DISK_PORTS.len() } else { 6 }
    }
}

impl Model for TerminalValve {
    fn spec(&self) -> Spec {
        let mut s = Spec::new();
        let names: &[&str] = if self.disk() { &DISK_PORTS } else { &["C1", "C2", "C3", "C4", "C5", "C14"] };
        for n in names {
            s = s.port(*n, Domain::Pneumatic);
        }
        let signals: &[&str] = match self.kind {
            TerminalKind::Valve => &["E", "S"],
            TerminalKind::DiskJ => &["EL", "ER"],
            TerminalKind::DiskM => &["E"],
        };
        for n in signals {
            s = s.signal_in(*n);
        }
        if self.disk() {
            s = s.param("posNoWanted", 0.0);
        }
        let q = if self.disk() { 360.0 } else { 550.0 };
        s = s.param("qNN", q / 46405.0).param("vMin", 20.0).param("onDelay", 0.012).param("offDelay", 0.038);
        s = Spool::modes(s, "").phase(Phase::Mechanical).time_events();
        if self.disk() { s.output("posNo").output("PIC_x") } else { s.output("PIC_x") }
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let n = self.n_ports();
        let p: Vec<S> = (0..n).map(|i| e.port(i)).collect();
        let mut f: Vec<S> = (0..n).map(|_| S::cst(0.0)).collect();
        let (i1, i2, i3, i4, i5) = self.ports();
        five_two(&mut f, e.mode(0) != 0.0, c_si_nominal(e.param(self.q())), &p, i1, i2, i3, i4, i5);
        for (i, v) in f.into_iter().enumerate() {
            e.set_flow(i, v);
        }
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        Self::SPOOL.init(c);
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let sig = |i: usize, c: &EventCtx<'_>| c.signal(i) >= 0.5;
        let wanted = self.disk() && c.param(0).round() == 1.0;
        let cmd = match self.kind {
            TerminalKind::Valve => sig(0, c) || sig(1, c),
            TerminalKind::DiskM => sig(0, c) || wanted,
            TerminalKind::DiskJ => {
                let (l, r) = (sig(0, c), sig(1, c));
                if l && !r {
                    true
                } else if r && !l {
                    false
                } else {
                    wanted || c.mode(1) != 0.0
                }
            }
        };
        let q = self.q();
        let (on, off) = (c.param(q + 2), c.param(q + 3));
        Self::SPOOL.update(c, cmd, on, off);
    }

    fn next_time_event(&self, v: &View<'_>) -> Option<f64> {
        Self::SPOOL.next(v)
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let x = v.mode(0);
        if self.disk() {
            out[0] = 2.0 - x;
            out[1] = x;
        } else {
            out[0] = x;
        }
    }
}

/// Bloco de comando com função de segurança (dois canais).
pub struct SafetyBlock {
    /// Versão 5/2 (C1, C21, C22, C3, C4, C5); senão 3/2 (C1, C2, C3).
    pub five_two: bool,
}

impl SafetyBlock {
    const A: Spool = Spool { base: 0 };
    const B: Spool = Spool { base: 3 };

    fn n_ports(&self) -> usize {
        if self.five_two { 6 } else { 3 }
    }
}

impl Model for SafetyBlock {
    fn spec(&self) -> Spec {
        let names: &[&str] = if self.five_two { &["C1", "C21", "C22", "C3", "C4", "C5"] } else { &["C1", "C2", "C3"] };
        let mut s = Spec::new();
        for n in names {
            s = s.port(*n, Domain::Pneumatic);
        }
        let (q, on, off) = if self.five_two { (950.0, 0.022, 0.056) } else { (1050.0, 0.024, 0.054) };
        s = s.signal_in("E1").signal_in("E2").signal_out("S1", 0).signal_out("S2", 3);
        s = s.param("qNN", q / 46405.0).param("vMin", 20.0).param("onDelay", on).param("offDelay", off);
        Spool::modes(Spool::modes(s, "1"), "2").phase(Phase::Mechanical).time_events().output("PIC1_x").output("PIC2_x")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let n = self.n_ports();
        let p: Vec<S> = (0..n).map(|i| e.port(i)).collect();
        let mut f: Vec<S> = (0..n).map(|_| S::cst(0.0)).collect();
        let both = e.mode(0) != 0.0 && e.mode(3) != 0.0;
        let c = c_si_nominal(e.param(0));
        if self.five_two {
            five_two(&mut f, both, c, &p, 0, 1, 3, 4, 5);
        } else if both {
            let m = flow(c, p[0], p[1]);
            f[0] = m;
            f[1] = -m;
        } else {
            let m = flow(c, p[1], p[2]);
            f[1] = m;
            f[2] = -m;
        }
        for (i, v) in f.into_iter().enumerate() {
            e.set_flow(i, v);
        }
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        Self::A.init(c);
        Self::B.init(c);
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let (on, off) = (c.param(2), c.param(3));
        let (e1, e2) = (c.signal(0) >= 0.5, c.signal(1) >= 0.5);
        Self::A.update(c, e1, on, off);
        Self::B.update(c, e2, on, off);
    }

    fn next_time_event(&self, v: &View<'_>) -> Option<f64> {
        match (Self::A.next(v), Self::B.next(v)) {
            (Some(a), Some(b)) => Some(a.min(b)),
            (a, b) => a.or(b),
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = v.mode(0);
        out[1] = v.mode(3);
    }
}
