//! Eventos de tempo (18.2) compartilhados pelos domínios: o instante já
//! chegou, instante ausente e o ciclo de avaliação do módulo lógico.

use sf_system::{EventCtx, InitCtx, Spec, View};

/// Instante ausente num modo (os tempos simulados são ≥ 0).
pub const NO_TIME: f64 = -1.0;

/// Ciclo de avaliação do módulo lógico (17.2, Modelo proposto): duração dos
/// pulsos de borda e atraso dos marcadores; igual ao intervalo de saída padrão.
pub const CYCLE: f64 = 1e-3;

/// O instante `at` já chegou. O integrador para exatamente nos eventos de
/// tempo; a folga só cobre o arredondamento de somas de tempos.
pub fn due(t: f64, at: f64) -> bool {
    at != NO_TIME && t >= at - 1e-14 * at.abs().max(1.0)
}

/// `Some(at)` se houver instante pendente.
pub fn pending(at: f64) -> Option<f64> {
    (at != NO_TIME).then_some(at)
}

/// Carretel de duas posições com atrasos: modos x, comando e prazo a partir de `base`.
pub struct TimedSpool {
    pub base: usize,
}

impl TimedSpool {
    pub fn modes(s: Spec, suffix: &str) -> Spec {
        s.mode(format!("x{suffix}")).mode(format!("cmd{suffix}")).mode(format!("due{suffix}"))
    }

    pub fn init(&self, c: &mut InitCtx<'_>) {
        c.set_mode(self.base + 2, NO_TIME);
    }

    /// Aplica o comando; `on`/`off` são os atrasos de acionar e de soltar.
    pub fn update(&self, c: &mut EventCtx<'_>, cmd: bool, on: f64, off: f64) {
        let (x, cmd) = (c.mode(self.base) != 0.0, f64::from(u8::from(cmd)));
        let mut at = c.mode(self.base + 2);
        if cmd != c.mode(self.base + 1) {
            c.set_mode(self.base + 1, cmd);
            at = if (cmd != 0.0) == x { NO_TIME } else { c.t() + if cmd != 0.0 { on } else { off }.max(0.0) };
        }
        if at != NO_TIME && due(c.t(), at) {
            c.set_mode(self.base, cmd);
            at = NO_TIME;
            c.state_changed();
        }
        c.set_mode(self.base + 2, at);
    }

    pub fn next(&self, v: &View<'_>) -> Option<f64> {
        pending(v.mode(self.base + 2))
    }
}
