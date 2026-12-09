//! Componentes digitais com pinos elétricos (17.1): portas, flip-flops,
//! monoestáveis, contador, somadores, registradores e mostradores. Um modelo genérico de circuito integrado (`Chip`)
//! cuida dos pinos; cada família só dá a função lógica (`Logic`).
//!
//! - Entradas sem corrente, lidas por limiares: abaixo de `v_in_lo` baixa,
//!   acima de `v_in_hi` alta, entre os dois mantém o último valor. Entrada
//!   solta: o nó fica em 0 V pela condutância mínima (16.1).
//! - Saídas por fonte de Thévenin: `v_out_lo` ou `v_out_hi` atrás de `R_out`.
//! - Portas inversora, NÃO-E, NÃO-OU, OU exclusivo, disparador Schmitt e os
//!   flip-flops trocam a saída com o atraso `20 ns·(1 + T_var/100)`, `T_var`
//!   sorteado em [−25, 25] a cada partida, como evento de tempo (inercial:
//!   um pulso de entrada mais curto que o atraso não passa). As demais trocam
//!   no mesmo instante. Na partida as saídas assumem o valor sem atraso.
//! - Bordas são trocas de nível entre duas iterações de eventos; as entradas
//!   de dados valem o nível de antes da borda do relógio. Na partida não há
//!   borda.

pub mod arithmetic;
pub mod flipflops;
pub mod gates;
pub mod indicators;
pub mod registers;
pub mod sequential;

use crate::timing::{NO_TIME, due, pending};
use sf_system::{Domain, Eval, EventCtx, InitCtx, Model, Phase, Scalar, Spec, View};

/// Tempo de troca nominal das saídas (17.1).
pub const T_SWITCH: f64 = 20e-9;
/// Faixa do sorteio de `T_var` (17.1).
pub const T_VAR_SPAN: f64 = 25.0;

/// Pinos de no máximo um circuito: entradas e saídas.
const MAX_PINS: usize = 16;
/// Memória de no máximo um circuito.
const MAX_MEM: usize = 2;

/// Níveis das entradas numa iteração de eventos.
pub struct Levels {
    pub now: [bool; MAX_PINS],
    /// Níveis do ciclo anterior (antes das bordas).
    pub before: [bool; MAX_PINS],
    pub t: f64,
    /// Desempate das corridas, pelo sorteio da partida (`T_var` ≥ 0).
    pub tie: bool,
}

impl Levels {
    pub fn rising(&self, k: usize) -> bool {
        self.now[k] && !self.before[k]
    }
    pub fn falling(&self, k: usize) -> bool {
        !self.now[k] && self.before[k]
    }
}

/// Função lógica de uma família. A memória nova sai só da memória do ciclo
/// anterior (`pre`) e das entradas, para que repetir a avaliação na mesma
/// iteração de eventos dê o mesmo resultado.
pub trait Logic: 'static {
    fn inputs(&self) -> &'static [&'static str];
    fn outputs(&self) -> &'static [&'static str];
    /// Modos de memória (estado interno).
    fn memory(&self) -> usize {
        0
    }
    /// Troca as saídas com o atraso sorteado.
    fn delayed(&self) -> bool {
        false
    }
    /// Memória inicial; `p` lê os parâmetros pelo ident.
    fn init(&self, _p: &dyn Fn(&str) -> f64, _mem: &mut [f64]) {}
    fn eval(&self, x: &Levels, p: &dyn Fn(&str) -> f64, pre: &[f64], mem: &mut [f64], out: &mut [bool]);
    /// Próximo evento de tempo da memória (fim do pulso do monoestável).
    fn next_event(&self, _mem: &[f64]) -> Option<f64> {
        None
    }
    /// Saídas do modelo (animação do símbolo), calculadas da memória.
    fn values(&self) -> &'static [&'static str] {
        &[]
    }
    fn value(&self, _k: usize, _mem: &[f64]) -> f64 {
        0.0
    }
}

/// Circuito integrado digital: pinos de entrada, depois os de saída.
pub struct Chip<L: Logic> {
    pub logic: L,
    /// Parâmetros da classe (ident, padrão SI), na ordem do Anexo A. Os
    /// elétricos (`v_in_lo`, `v_in_hi`, `v_out_lo`, `v_out_hi`, `R_out`) são
    /// lidos pelo nome; os demais vão para a função lógica.
    pub params: &'static [(&'static str, f64)],
}

impl<L: Logic> Chip<L> {
    fn n_in(&self) -> usize {
        self.logic.inputs().len()
    }
    fn n_out(&self) -> usize {
        self.logic.outputs().len()
    }
    // Modos: níveis de entrada, saídas, alvos, instante da troca, T_var, partida, memória.
    fn out_m(&self) -> usize {
        self.n_in()
    }
    fn target_m(&self) -> usize {
        self.n_in() + self.n_out()
    }
    fn due_m(&self) -> usize {
        self.n_in() + 2 * self.n_out()
    }
    fn tvar_m(&self) -> usize {
        self.due_m() + 1
    }
    fn started_m(&self) -> usize {
        self.due_m() + 2
    }
    fn mem_m(&self) -> usize {
        self.due_m() + 3
    }

    fn index(&self, name: &str) -> usize {
        self.params.iter().position(|(n, _)| *n == name).unwrap_or_else(|| panic!("parâmetro {name} ausente"))
    }

    fn value(&self, name: &str, get: impl Fn(usize) -> f64) -> f64 {
        get(self.index(name))
    }
}

impl<L: Logic> Model for Chip<L> {
    fn spec(&self) -> Spec {
        debug_assert!(self.n_in() <= MAX_PINS && self.n_out() <= MAX_PINS && self.logic.memory() <= MAX_MEM);
        let mut s = Spec::new();
        for pin in self.logic.inputs().iter().chain(self.logic.outputs()) {
            s = s.port(*pin, Domain::Electric);
        }
        for (n, d) in self.params {
            s = s.param(*n, *d);
        }
        for k in 0..self.n_in() {
            s = s.mode(format!("in{k}"));
        }
        for k in 0..self.n_out() {
            s = s.mode(format!("out{k}"));
        }
        for k in 0..self.n_out() {
            s = s.mode(format!("target{k}"));
        }
        s = s.mode("due").mode("T_var").mode("started");
        for k in 0..self.logic.memory() {
            s = s.mode(format!("mem{k}"));
        }
        for name in self.logic.values() {
            s = s.output(*name);
        }
        s.roots(2 * self.n_in()).phase(Phase::Logic).time_events()
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        if self.n_out() == 0 {
            return;
        }
        let (lo, hi) = (self.value("v_out_lo", |k| e.param(k)), self.value("v_out_hi", |k| e.param(k)));
        let r = self.value("R_out", |k| e.param(k)).max(1e-6);
        let n_in = self.n_in();
        for j in 0..self.n_out() {
            let v = if e.mode(self.out_m() + j) != 0.0 { hi } else { lo };
            e.set_flow(n_in + j, (e.port(n_in + j) - v) / r);
        }
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_mode(self.due_m(), NO_TIME);
        let t_var = (2.0 * c.random() - 1.0) * T_VAR_SPAN;
        c.set_mode(self.tvar_m(), t_var);
        let mut mem = [0.0; MAX_MEM];
        let m = self.logic.memory();
        self.logic.init(&|name| c.param(self.index(name)), &mut mem[..m]);
        for (k, v) in mem[..m].iter().enumerate() {
            c.set_mode(self.mem_m() + k, *v);
        }
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        let (lo, hi) = (self.value("v_in_lo", |k| v.param(k)), self.value("v_in_hi", |k| v.param(k)));
        for k in 0..self.n_in() {
            g[2 * k] = v.port(k) - lo;
            g[2 * k + 1] = v.port(k) - hi;
        }
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let (lo, hi) = (self.value("v_in_lo", |k| c.param(k)), self.value("v_in_hi", |k| c.param(k)));
        let first = c.pre(self.started_m()) == 0.0;
        let mut x = Levels { now: [false; MAX_PINS], before: [false; MAX_PINS], t: c.t(), tie: c.mode(self.tvar_m()) >= 0.0 };
        for k in 0..self.n_in() {
            let u = c.port(k);
            let level = if u >= hi {
                true
            } else if u <= lo {
                false
            } else {
                c.mode(k) != 0.0
            };
            c.set_mode(k, if level { 1.0 } else { 0.0 });
            x.now[k] = level;
            x.before[k] = if first { level } else { c.pre(k) != 0.0 };
        }

        let m = self.logic.memory();
        let mut pre = [0.0; MAX_MEM];
        for (k, v) in pre[..m].iter_mut().enumerate() {
            *v = c.pre(self.mem_m() + k);
        }
        let mut mem = pre;
        let mut out = [false; MAX_PINS];
        let params = |name: &str| c.param(self.index(name));
        self.logic.eval(&x, &params, &pre[..m], &mut mem[..m], &mut out);
        for (k, v) in mem[..m].iter().enumerate() {
            c.set_mode(self.mem_m() + k, *v);
        }

        let n_out = self.n_out();
        let b = |x: bool| if x { 1.0 } else { 0.0 };
        for (j, &o) in out[..n_out].iter().enumerate() {
            c.set_mode(self.target_m() + j, b(o));
        }
        let differs = (0..n_out).any(|j| c.pre(self.out_m() + j) != b(out[j]));
        let apply = |c: &mut EventCtx<'_>| {
            for (j, &o) in out[..n_out].iter().enumerate() {
                c.set_mode(self.out_m() + j, b(o));
            }
            c.set_mode(self.due_m(), NO_TIME);
        };
        if first || !self.logic.delayed() || !differs {
            apply(c);
        } else {
            let at = c.pre(self.due_m());
            if at == NO_TIME {
                let delay = T_SWITCH * (1.0 + c.mode(self.tvar_m()) / 100.0);
                for j in 0..n_out {
                    c.set_mode(self.out_m() + j, c.pre(self.out_m() + j));
                }
                c.set_mode(self.due_m(), c.t() + delay);
            } else if due(c.t(), at) {
                apply(c);
            }
        }
        c.set_mode(self.started_m(), 1.0);
    }

    fn next_time_event(&self, v: &View<'_>) -> Option<f64> {
        let m = self.logic.memory();
        let mut mem = [0.0; MAX_MEM];
        for (k, x) in mem[..m].iter_mut().enumerate() {
            *x = v.mode(self.mem_m() + k);
        }
        let own = self.logic.next_event(&mem[..m]);
        match (pending(v.mode(self.due_m())), own) {
            (Some(a), Some(b)) => Some(a.min(b)),
            (a, b) => a.or(b),
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let m = self.logic.memory();
        let mut mem = [0.0; MAX_MEM];
        for (k, x) in mem[..m].iter_mut().enumerate() {
            *x = v.mode(self.mem_m() + k);
        }
        for (k, o) in out.iter_mut().enumerate().take(self.logic.values().len()) {
            *o = self.logic.value(k, &mem[..m]);
        }
    }
}

/// Parâmetros elétricos comuns, com `R_out` da classe.
#[macro_export]
macro_rules! ttl_params {
    ($r_out:expr $(, $extra:expr)* $(,)?) => {
        &[("v_in_lo", 0.8), ("v_in_hi", 2.0), ("v_out_lo", 0.0), ("v_out_hi", 5.0), ("R_out", $r_out) $(, $extra)*]
    };
}
