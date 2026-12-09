use crate::description::ComponentDesc;
use crate::env::Env;
use sf_system::{Component, Domain};
use std::collections::HashMap;

/// O que uma fábrica devolve: o modelo e o que ele pede à montagem.
pub struct Instance {
    pub model: Box<dyn Component>,
    /// (índice do conector, volume em m³) somado ao nó do conector (14.3).
    pub node_volumes: Vec<(usize, f64)>,
    /// Pares de conectores do mesmo nó (junções ideais: derivação em T,
    /// distribuidor, conectores repetidos).
    pub bridges: Vec<(usize, usize)>,
    /// Conectores que, livres, ficam fechados: sem terminador e sem aviso
    /// (saídas não usadas de um distribuidor, aspiração de compressor).
    pub closed_when_free: Vec<usize>,
}

impl Instance {
    pub fn new(model: impl Component + 'static) -> Self {
        Self { model: Box::new(model), node_volumes: Vec::new(), bridges: Vec::new(), closed_when_free: Vec::new() }
    }

    pub fn with_volume(mut self, port: usize, volume: f64) -> Self {
        self.node_volumes.push((port, volume));
        self
    }

    pub fn with_bridge(mut self, a: usize, b: usize) -> Self {
        self.bridges.push((a, b));
        self
    }

    pub fn closed_when_free(mut self, port: usize) -> Self {
        self.closed_when_free.push(port);
        self
    }
}

/// Cria o modelo de um componente a partir da descrição e do ambiente.
pub type Factory = fn(&ComponentDesc, &Env) -> Result<Instance, String>;

/// Classes conhecidas e terminadores de conectores abertos (3.4).
#[derive(Default)]
pub struct Registry {
    classes: HashMap<String, Factory>,
    terminators: HashMap<Domain, Factory>,
    node_models: HashMap<Domain, Factory>,
}

impl Registry {
    pub fn new() -> Self {
        Self::default()
    }

    /// Todas as classes implementadas.
    pub fn standard() -> Self {
        let mut r = Self::new();
        crate::classes::register_all(&mut r);
        r
    }

    pub fn register(&mut self, class: &str, f: Factory) {
        self.classes.insert(class.to_string(), f);
    }

    /// Modelo ligado a cada conector livre do domínio (um conector, do mesmo domínio).
    pub fn register_terminator(&mut self, domain: Domain, f: Factory) {
        self.terminators.insert(domain, f);
    }

    /// Modelo ligado a todo nó do domínio (um conector); recebe o volume do nó
    /// no parâmetro `V` (por exemplo o amolecimento hidráulico de 15.3).
    pub fn register_node_model(&mut self, domain: Domain, f: Factory) {
        self.node_models.insert(domain, f);
    }

    pub fn node_model(&self, domain: Domain) -> Option<Factory> {
        self.node_models.get(&domain).copied()
    }

    pub fn factory(&self, class: &str) -> Option<Factory> {
        self.classes.get(class).copied()
    }

    pub fn terminator(&self, domain: Domain) -> Option<Factory> {
        self.terminators.get(&domain).copied()
    }

    /// Nomes das classes registradas, em ordem.
    pub fn class_names(&self) -> Vec<&str> {
        let mut v: Vec<&str> = self.classes.keys().map(String::as_str).collect();
        v.sort_unstable();
        v
    }
}
