//! Componentes automotivos (17.4, OPCIONAL, D135): chaves especiais,
//! atuadores e máquinas, sensores de rotação, unidades de controle,
//! animações de freio e o carro. São combinações dos modelos elétricos da
//! seção 16 e hidráulicos da seção 15 com os parâmetros do Anexo A; onde o
//! anexo só dá os nomes dos conectores, as ligações internas seguem as
//! designações de terminais da DIN 72552 (Modelo proposto).

pub mod brakes;
pub mod car;
pub mod control;
pub mod machines;
pub mod sensors;
pub mod switches;

use crate::electric::flag;
use sf_system::EventCtx;

/// Raio de rolamento da roda, comum ao carro e ao ABS (m).
pub const R_WHEEL: f64 = 0.3;
/// Escala dos sinais de velocidade entre o carro e as unidades de controle:
/// 0,05 V por km/h (200 km/h dão 10 V).
pub const V_PER_KMH: f64 = 0.05;
/// Escala do sinal de rotação do motor: 1 V por 1000 1/min.
pub const V_PER_RPM: f64 = 1e-3;

/// Troca um modo booleano, marcando a mudança de estado.
pub(crate) fn set_flag(c: &mut EventCtx<'_>, m: usize, on: bool) {
    if on != (c.mode(m) != 0.0) {
        c.set_mode(m, flag(on));
        c.state_changed();
    }
}

/// Liga com `x ≥ on` e desliga com `x ≤ off` (`off < on`).
pub(crate) fn band(was: bool, x: f64, on: f64, off: f64) -> bool {
    if was { x > off } else { x >= on }
}
