//! Modelos de componentes. Cada modelo é um tipo que implementa
//! `sf_system::Model`; a ligação com as classes do catálogo fica no crate de
//! montagem (registro de fábricas).
//!
//! Organização: um módulo por domínio, e dentro dele um arquivo por família
//! de componentes. Leis físicas compartilhadas ficam em arquivos próprios
//! (por exemplo `pneumatic::iso6358`); o que serve a mais de um domínio fica
//! na raiz (`laws`, `valve`, `directional`, `piston`, `gauge`, `mech`, `fault`,
//! `timing`).

pub mod animations;
pub mod automotive;
pub mod constants;
pub mod digital;
pub mod directional;
pub mod electric;
pub mod fault;
pub mod gauge;
pub mod generic;
pub mod hydraulic;
pub mod label;
pub mod laws;
pub mod logic;
pub mod mech;
pub mod piston;
pub mod pneumatic;
pub mod sensing;
pub mod timing;
pub mod valve;
