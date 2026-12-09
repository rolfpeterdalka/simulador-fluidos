//! Módulo lógico de blocos de função (17.2). Os blocos trocam sinais
//! digitais (ligações de sinal, sem corrente): cada entrada lê a saída de
//! outro bloco; a saída Q é um modo. A avaliação é a iteração de eventos
//! (18.2): os blocos se reavaliam até nada mudar, o que dá o resultado da
//! ordem topológica; os temporizadores usam eventos de tempo exatos.
//!
//! - Um ciclo é uma iteração de eventos; as bordas comparam o nível atual com
//!   o do ciclo anterior (`pre`). Na partida o ciclo anterior tem tudo baixo,
//!   de modo que uma entrada já alta conta como borda de subida.
//! - Pinos soltos valem baixo, salvo nos blocos E e NÃO-E (com ou sem
//!   borda), em que valem alto.
//! - Laços sem atraso que não se acomodam param com "laço de eventos"; o
//!   marcador (`Marker`) é o elemento que fecha laços com o valor do ciclo
//!   anterior.

pub mod blocks;
pub mod io;
pub mod plc;
pub mod timers;

use sf_system::EventCtx;

/// Nível de um sinal.
pub fn high(v: f64) -> bool {
    v != 0.0
}

pub fn level(b: bool) -> f64 {
    if b { 1.0 } else { 0.0 }
}

/// Lê a entrada `k` para o modo `m` e devolve (agora, ciclo anterior).
pub fn read(c: &mut EventCtx<'_>, k: usize, m: usize) -> (bool, bool) {
    let now = high(c.signal(k));
    c.set_mode(m, level(now));
    (now, high(c.pre(m)))
}
