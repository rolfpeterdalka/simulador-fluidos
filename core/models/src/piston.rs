//! Movimento de êmbolos com batentes inelásticos e aderência (14.10, 15.13),
//! comum aos cilindros pneumáticos e hidráulicos: modos, funções de
//! cruzamento e evento. As forças vêm do modelo de cada domínio.
//!
//! - livre: x' = v, m·v' = força motriz − atrito;
//! - parado (aderência) ou num batente: v' = 0, até a força motriz vencer o
//!   limiar de aderência no sentido livre;
//! - batente atingido: x e v reiniciados, mudança de estado (21.4).

use sf_system::EventCtx;

pub const FREE: f64 = 0.0;
pub const STUCK: f64 = 1.0;
pub const STOP0: f64 = 2.0;
pub const STOP_MAX: f64 = 3.0;

/// Funções de cruzamento usadas pelo movimento.
pub const ROOTS: usize = 5;

/// Folgas das funções de cruzamento, para que um modo recém-iniciado fique
/// ativo desde o primeiro passo.
const DX: f64 = 1e-9;
const DV: f64 = 1e-9;
/// Folga da liberação (N): a raiz de soltar nunca fica no zero exato, nem em
/// repouso com atrito estático nulo nem quando o cruzamento é achado
/// exatamente no zero; o evento então vê `drive > stat` e solta.
const DF: f64 = 1e-6;

/// Situação do êmbolo num instante.
#[derive(Clone, Copy, Debug)]
pub struct Motion {
    pub mode: f64,
    /// Sentido do movimento livre (+1 avanço, −1 recuo).
    pub dir: f64,
    pub x: f64,
    pub v: f64,
    pub x_max: f64,
    /// Soma das forças sem atrito, positiva no avanço.
    pub drive: f64,
    /// Limiar de aderência.
    pub stat: f64,
}

/// Onde o componente guarda modo, sentido, posição e velocidade.
#[derive(Clone, Copy, Debug)]
pub struct Slots {
    pub mode: usize,
    pub dir: usize,
    pub x: usize,
    pub v: usize,
}

/// Modo de partida pela posição inicial (18.3).
pub fn initial_mode(x0: f64, x_max: f64) -> f64 {
    if x0 <= 0.0 {
        STOP0
    } else if x0 >= x_max {
        STOP_MAX
    } else {
        STUCK
    }
}

pub fn roots(m: &Motion, g: &mut [f64]) {
    let free = m.mode == FREE;
    g[0] = if free { m.x + DX } else { 1.0 };
    g[1] = if free { m.x_max - m.x + DX } else { 1.0 };
    g[2] = if free { m.dir * m.v + DV } else { 1.0 };
    g[3] = if m.mode == STUCK || m.mode == STOP0 { m.drive - m.stat - DF } else { -1.0 };
    g[4] = if m.mode == STUCK || m.mode == STOP_MAX { -m.drive - m.stat - DF } else { -1.0 };
}

pub fn event(c: &mut EventCtx<'_>, s: Slots, m: &Motion) {
    if m.mode == FREE {
        if m.x < 0.0 || (m.x <= 0.0 && m.v < 0.0) {
            c.set_mode(s.mode, STOP0);
            c.reset_var(s.x, 0.0);
            c.reset_var(s.v, 0.0);
            c.state_changed();
        } else if m.x > m.x_max || (m.x >= m.x_max && m.v > 0.0) {
            c.set_mode(s.mode, STOP_MAX);
            c.reset_var(s.x, m.x_max);
            c.reset_var(s.v, 0.0);
            c.state_changed();
        } else if m.dir * m.v < 0.0 {
            if m.drive.abs() <= m.stat {
                c.set_mode(s.mode, STUCK);
                c.reset_var(s.v, 0.0);
            } else {
                c.set_mode(s.dir, m.drive.signum());
            }
        }
    } else {
        let forward = m.drive > m.stat && m.mode != STOP_MAX;
        let backward = -m.drive > m.stat && m.mode != STOP0;
        if forward || backward {
            c.set_mode(s.mode, FREE);
            c.set_mode(s.dir, if forward { 1.0 } else { -1.0 });
        }
    }
}
