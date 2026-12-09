//! Descrição estática de um componente: conectores, variáveis internas,
//! parâmetros, modos, cruzamentos, saídas e fases de evento.

use crate::domain::{Domain, Phase, VarKind};

#[derive(Clone, Debug, PartialEq)]
pub struct PortSpec {
    /// Nome do conector no modelo (o `connector ident` do Anexo A, 20.4).
    pub name: String,
    pub domain: Domain,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum SignalDir {
    In,
    /// Saída digital: o valor da rede é o modo indicado do componente.
    Out {
        mode: usize,
    },
}

#[derive(Clone, Debug, PartialEq)]
pub struct SignalSpec {
    pub name: String,
    pub dir: SignalDir,
    /// Valor lido numa entrada cuja rede não tem quem a acione.
    pub free: f64,
}

#[derive(Clone, Debug, PartialEq)]
pub struct VarSpec {
    pub name: String,
    pub kind: VarKind,
    /// Estado (a derivada aparece no resíduo) ou algébrica.
    pub differential: bool,
}

#[derive(Clone, Debug, PartialEq)]
pub struct ParamSpec {
    /// Ident do parâmetro no Anexo A, quando houver.
    pub name: String,
    /// Valor em SI usado se a montagem não informar.
    pub default: f64,
}

#[derive(Clone, Debug, Default, PartialEq)]
pub struct Spec {
    pub ports: Vec<PortSpec>,
    pub signals: Vec<SignalSpec>,
    pub vars: Vec<VarSpec>,
    pub params: Vec<ParamSpec>,
    pub modes: Vec<String>,
    pub roots: usize,
    pub outputs: Vec<String>,
    pub phases: u8,
    pub time_events: bool,
}

impl Spec {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn port(mut self, name: impl Into<String>, domain: Domain) -> Self {
        self.ports.push(PortSpec { name: name.into(), domain });
        self
    }

    /// Variável de estado (diferencial).
    pub fn state(mut self, name: impl Into<String>, kind: VarKind) -> Self {
        self.vars.push(VarSpec { name: name.into(), kind, differential: true });
        self
    }

    /// Variável algébrica.
    pub fn algebraic(mut self, name: impl Into<String>, kind: VarKind) -> Self {
        self.vars.push(VarSpec { name: name.into(), kind, differential: false });
        self
    }

    pub fn param(mut self, name: impl Into<String>, default: f64) -> Self {
        self.params.push(ParamSpec { name: name.into(), default });
        self
    }

    pub fn mode(mut self, name: impl Into<String>) -> Self {
        self.modes.push(name.into());
        self
    }

    pub fn roots(mut self, n: usize) -> Self {
        self.roots = n;
        self
    }

    pub fn output(mut self, name: impl Into<String>) -> Self {
        self.outputs.push(name.into());
        self
    }

    pub fn signal_in(mut self, name: impl Into<String>) -> Self {
        self.signals.push(SignalSpec { name: name.into(), dir: SignalDir::In, free: 0.0 });
        self
    }

    /// Entrada que vale `free` quando nada a aciona (pino de bloco solto, 17.2).
    pub fn signal_in_free(mut self, name: impl Into<String>, free: f64) -> Self {
        self.signals.push(SignalSpec { name: name.into(), dir: SignalDir::In, free });
        self
    }

    pub fn signal_out(mut self, name: impl Into<String>, mode: usize) -> Self {
        self.signals.push(SignalSpec { name: name.into(), dir: SignalDir::Out { mode }, free: 0.0 });
        self
    }

    /// Participa da fase de eventos indicada.
    pub fn phase(mut self, p: Phase) -> Self {
        self.phases |= p.bit();
        self
    }

    /// Tem eventos de tempo (next_time_event).
    pub fn time_events(mut self) -> Self {
        self.time_events = true;
        self
    }

    pub fn param_index(&self, name: &str) -> Option<usize> {
        self.params.iter().position(|p| p.name == name)
    }

    pub fn output_index(&self, name: &str) -> Option<usize> {
        self.outputs.iter().position(|o| o == name)
    }

    pub fn port_index(&self, name: &str) -> Option<usize> {
        self.ports.iter().position(|p| p.name == name)
    }

    pub fn signal_index(&self, name: &str) -> Option<usize> {
        self.signals.iter().position(|s| s.name == name)
    }
}
