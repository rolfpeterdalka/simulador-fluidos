//! Contextos passados aos componentes. Variáveis locais: primeiro os
//! conectores (valor do nó), depois as variáveis internas.

/// Avaliação do resíduo, genérica no escalar.
pub struct Eval<'a, S> {
    pub(crate) t: f64,
    pub(crate) np: usize,
    pub(crate) x: &'a [S],
    pub(crate) xd: &'a [S],
    pub(crate) p: &'a [f64],
    pub(crate) m: &'a [f64],
    pub(crate) sig: &'a [f64],
    pub(crate) flow: &'a mut [S],
    pub(crate) res: &'a mut [S],
    pub(crate) source_scale: f64,
}

impl<S: Copy> Eval<'_, S> {
    #[inline]
    pub fn t(&self) -> f64 {
        self.t
    }
    /// Esforço no conector i (pressão, potencial...).
    #[inline]
    pub fn port(&self, i: usize) -> S {
        self.x[i]
    }
    #[inline]
    pub fn port_dot(&self, i: usize) -> S {
        self.xd[i]
    }
    #[inline]
    pub fn var(&self, i: usize) -> S {
        self.x[self.np + i]
    }
    #[inline]
    pub fn var_dot(&self, i: usize) -> S {
        self.xd[self.np + i]
    }
    #[inline]
    pub fn param(&self, i: usize) -> f64 {
        self.p[i]
    }
    #[inline]
    pub fn mode(&self, i: usize) -> f64 {
        self.m[i]
    }
    #[inline]
    pub fn signal(&self, i: usize) -> f64 {
        self.sig[i]
    }
    /// Valor de uma fonte independente, escalado na continuação do estado inicial (18.3).
    #[inline]
    pub fn source(&self, v: f64) -> f64 {
        v * self.source_scale
    }
    /// Fluxo que entra no componente pelo conector i (3.2: positivo para dentro).
    #[inline]
    pub fn set_flow(&mut self, i: usize, v: S) {
        self.flow[i] = v;
    }
    /// Resíduo da equação interna i (uma por variável interna).
    #[inline]
    pub fn set_res(&mut self, i: usize, v: S) {
        self.res[i] = v;
    }
}

/// Leitura em f64 (cruzamentos, eventos de tempo, saídas).
pub struct View<'a> {
    pub(crate) t: f64,
    pub(crate) np: usize,
    pub(crate) x: &'a [f64],
    pub(crate) xd: &'a [f64],
    pub(crate) p: &'a [f64],
    pub(crate) m: &'a [f64],
    pub(crate) pre: &'a [f64],
    pub(crate) sig: &'a [f64],
}

impl View<'_> {
    #[inline]
    pub fn t(&self) -> f64 {
        self.t
    }
    #[inline]
    pub fn port(&self, i: usize) -> f64 {
        self.x[i]
    }
    #[inline]
    pub fn port_dot(&self, i: usize) -> f64 {
        self.xd[i]
    }
    #[inline]
    pub fn var(&self, i: usize) -> f64 {
        self.x[self.np + i]
    }
    #[inline]
    pub fn var_dot(&self, i: usize) -> f64 {
        self.xd[self.np + i]
    }
    #[inline]
    pub fn param(&self, i: usize) -> f64 {
        self.p[i]
    }
    #[inline]
    pub fn mode(&self, i: usize) -> f64 {
        self.m[i]
    }
    /// Valor do modo antes da iteração de eventos corrente (`pre(m)`).
    #[inline]
    pub fn pre(&self, i: usize) -> f64 {
        self.pre[i]
    }
    #[inline]
    pub fn signal(&self, i: usize) -> f64 {
        self.sig[i]
    }
}

/// Indicadores levantados durante a iteração de eventos.
#[derive(Clone, Debug, Default)]
pub struct EventFlags {
    /// Batente atingido, válvula comutada, relé comutado, chave acionada (18.2, passo 4).
    pub state_change: bool,
    pub warnings: Vec<String>,
    /// Pedido de parada com aviso (8.8): curto-circuito, dano. Fica a primeira.
    pub fault: Option<String>,
}

/// Tratamento de evento: lê o estado e altera os próprios modos.
pub struct EventCtx<'a> {
    pub(crate) t: f64,
    pub(crate) np: usize,
    pub(crate) x: &'a [f64],
    pub(crate) xd: &'a [f64],
    pub(crate) p: &'a [f64],
    pub(crate) pre: &'a [f64],
    pub(crate) sig: &'a [f64],
    pub(crate) m: &'a mut [f64],
    pub(crate) resets: &'a mut Vec<(usize, f64)>,
    pub(crate) flags: &'a mut EventFlags,
}

impl EventCtx<'_> {
    #[inline]
    pub fn t(&self) -> f64 {
        self.t
    }
    #[inline]
    pub fn port(&self, i: usize) -> f64 {
        self.x[i]
    }
    #[inline]
    pub fn port_dot(&self, i: usize) -> f64 {
        self.xd[i]
    }
    #[inline]
    pub fn var(&self, i: usize) -> f64 {
        self.x[self.np + i]
    }
    #[inline]
    pub fn var_dot(&self, i: usize) -> f64 {
        self.xd[self.np + i]
    }
    #[inline]
    pub fn param(&self, i: usize) -> f64 {
        self.p[i]
    }
    #[inline]
    pub fn mode(&self, i: usize) -> f64 {
        self.m[i]
    }
    #[inline]
    pub fn pre(&self, i: usize) -> f64 {
        self.pre[i]
    }
    #[inline]
    pub fn signal(&self, i: usize) -> f64 {
        self.sig[i]
    }
    #[inline]
    pub fn set_mode(&mut self, i: usize, v: f64) {
        self.m[i] = v;
    }
    /// Salto explícito de um estado interno (ex.: v = 0 no batente).
    pub fn reset_var(&mut self, i: usize, v: f64) {
        self.resets.push((i, v));
    }
    /// Registra mudança de estado (para "simular até mudança de estado", 18.5).
    pub fn state_changed(&mut self) {
        self.flags.state_change = true;
    }
    pub fn warn(&mut self, msg: impl Into<String>) {
        self.flags.warnings.push(msg.into());
    }
    /// Avisa e para a simulação (8.8), por exemplo num curto-circuito (16.1).
    pub fn fault(&mut self, msg: impl Into<String>) {
        if self.flags.fault.is_none() {
            self.flags.fault = Some(msg.into());
        }
    }
}

/// Partida (18.3, passos 2 e 3): modos iniciais e valores iniciais dos estados internos.
pub struct InitCtx<'a> {
    pub(crate) t: f64,
    pub(crate) p: &'a [f64],
    pub(crate) m: &'a mut [f64],
    pub(crate) vars: &'a mut [f64],
    pub(crate) rng: &'a mut u64,
}

impl InitCtx<'_> {
    pub fn t(&self) -> f64 {
        self.t
    }
    pub fn param(&self, i: usize) -> f64 {
        self.p[i]
    }
    pub fn set_mode(&mut self, i: usize, v: f64) {
        self.m[i] = v;
    }
    pub fn set_var(&mut self, i: usize, v: f64) {
        self.vars[i] = v;
    }
    /// Número sorteado em [0, 1), outro a cada partida (`T_var` das portas, 17.1).
    pub fn random(&mut self) -> f64 {
        // SplitMix64.
        *self.rng = self.rng.wrapping_add(0x9E37_79B9_7F4A_7C15);
        let mut z = *self.rng;
        z = (z ^ (z >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
        z = (z ^ (z >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
        ((z ^ (z >> 31)) >> 11) as f64 / (1u64 << 53) as f64
    }
}
