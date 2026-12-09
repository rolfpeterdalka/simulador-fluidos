//! Condições de referência e constantes (3.2), em SI.

/// Temperatura de referência técnica T0 (K).
pub const T0: f64 = 293.15;
/// Pressão de referência técnica p0 (Pa).
pub const P0: f64 = 100_000.0;
/// Constante do ar R (J/(kg·K)).
pub const R_AIR: f64 = 288.0;
/// Densidade do ar na condição técnica ρ0 (kg/m³).
pub const RHO0: f64 = 1.1845;
/// Densidade do ar na condição normal física ρn (kg/m³).
pub const RHO_N: f64 = 1.293;
/// q [l/min] = 46,405 · ṁ [g/s] (exibição de vazões pneumáticas).
pub const LPM_PER_GPS: f64 = 46.405;
/// Aceleração da gravidade (m/s²).
pub const G: f64 = 9.81;
/// Pressão atmosférica padrão da página (Pa).
pub const P_ATM: f64 = 100_000.0;
/// Temperatura ambiente padrão (K).
pub const T_AMBIENT: f64 = 293.15;
/// Volume concentrado pneumático por nó (m³).
pub const V_NODE_PNEUMATIC: f64 = 1e-6;
/// Volume concentrado hidráulico por nó (m³).
pub const V_NODE_HYDRAULIC: f64 = 1e-4;
/// Inércia mínima de um nó rotacional (kg·m²): faz de ω um estado, para que
/// a inicialização consistente resolva dω/dt com a inércia das máquinas (D121).
pub const J_NODE_MIN: f64 = 1e-6;
/// Módulo de compressibilidade dos testes da seção 21 (Pa).
pub const BULK_MODULUS_TESTS: f64 = 1.4e9;
/// Pressão de vapor relativa do óleo (Pa).
pub const P_VAPOR_OIL_REL: f64 = -0.999e5;

/// Densidade do óleo para converter resistências (15.1), kg/m³.
pub const RHO_OIL: f64 = 870.0;

/// Viscosidade cinemática das leis de resistência (15.1), m²/s.
pub const NU_OIL: f64 = 22e-6;
