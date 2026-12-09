//! Mecânica (17.3, 10.3): régua de distância com marcas que acionam chaves,
//! sensores e válvulas de rolete por rótulo.
//!
//! O sinal de cada marca vale 0 (fora da faixa), 1 (entrou avançando, ou já
//! estava dentro na partida) ou 2 (entrou recuando), para os roletes com
//! sentido de atuação (14.7, `dirL`/`dirR`).
//!
//! Componentes rotacionais e junta rígida linear (17.3, D136): ligações
//! rígidas por acoplamento rígido amortecido, que mantém o índice 1 (18.1).

use sf_system::{Domain, Eval, EventCtx, Model, Phase, Scalar, Spec, VarKind, View};

/// Meia largura mínima de uma faixa da régua: 0,5 mm (10.3, Modelo proposto).
pub const MIN_HALF_BAND: f64 = 0.5e-3;

/// Faixas [lo, hi] das marcas usadas (None = marca vazia).
#[derive(Clone, Debug, PartialEq)]
pub struct Marks(pub Vec<Option<(f64, f64)>>);

impl Marks {
    /// `value(k, j)` lê o início (j = 0) e o fim (j = 1) da marca k.
    /// Marca com início e fim negativos é vazia (padrão −1 mm do Anexo A).
    pub fn from_params(n: usize, value: impl Fn(usize, usize) -> f64, min_half: f64) -> Self {
        Marks(
            (0..n)
                .map(|k| {
                    let (a, b) = (value(k, 0), value(k, 1));
                    if a < 0.0 && b < 0.0 {
                        return None;
                    }
                    let (lo, hi) = (a.min(b), a.max(b));
                    if hi - lo < 2.0 * min_half {
                        let c = 0.5 * (lo + hi);
                        Some((c - min_half, c + min_half))
                    } else {
                        Some((lo, hi))
                    }
                })
                .collect(),
        )
    }

    /// Duas funções de cruzamento por marca: x − lo e x − hi.
    pub fn roots(&self, x: f64, g: &mut [f64]) {
        for (k, m) in self.0.iter().enumerate() {
            let (a, b) = match m {
                Some((lo, hi)) => (x - lo, x - hi),
                None => (1.0, 1.0),
            };
            g[2 * k] = a;
            g[2 * k + 1] = b;
        }
    }
}

/// Novo estado da marca k com a posição x e o estado anterior.
pub fn mark_state(marks: &Marks, k: usize, x: f64, old: f64) -> f64 {
    match marks.0[k] {
        Some((lo, hi)) if x >= lo && x <= hi => {
            if old != 0.0 {
                old
            } else if (x - lo).abs() <= (hi - x).abs() {
                1.0
            } else {
                2.0
            }
        }
        _ => 0.0,
    }
}

/// Régua de distância (Mech.FS3.DistanceRule): lê a posição no conector M e
/// aciona as saídas S1..S6 enquanto a posição está na faixa de cada marca.
pub struct DistanceRule;

impl DistanceRule {
    pub const MARKS: usize = 6;

    fn marks(v: impl Fn(usize) -> f64) -> Marks {
        Marks::from_params(Self::MARKS, |k, j| v(2 * k + j), MIN_HALF_BAND)
    }
}

impl Model for DistanceRule {
    fn spec(&self) -> Spec {
        let mut s = Spec::new().port("M", Domain::Position);
        for k in 0..Self::MARKS {
            s = s.signal_out(format!("S{}", k + 1), k);
        }
        for k in 1..=Self::MARKS {
            s = s.param(format!("x{k}1"), -1e-3).param(format!("x{k}2"), -1e-3);
        }
        for k in 1..=Self::MARKS {
            s = s.mode(format!("s{k}"));
        }
        s.roots(2 * Self::MARKS).phase(Phase::Electrical)
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        e.set_flow(0, S::cst(0.0));
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        Self::marks(|i| v.param(i)).roots(v.port(0), g);
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let marks = Self::marks(|i| c.param(i));
        let x = c.port(0);
        for k in 0..Self::MARKS {
            let new = mark_state(&marks, k, x, c.mode(k));
            if new != c.mode(k) {
                c.set_mode(k, new);
                c.state_changed();
            }
        }
    }
}

/// Inércia e atrito viscoso de um componente rotacional (Modelo proposto).
const J_ROT: f64 = 1e-3;
const B_ROT: f64 = 1e-3;
/// Acoplamento entre os flanges: 100 N·m por rad/s de diferença.
const C_FLANGE: f64 = 100.0;

/// Componente rotacional de um flange (eixo com inércia e atrito, 17.3):
/// `τ_A = J·dω/dt + b·ω`.
pub struct RotationalComponent;

impl Model for RotationalComponent {
    fn spec(&self) -> Spec {
        Spec::new().port("A", Domain::Rotational)
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        e.set_flow(0, e.port_dot(0) * J_ROT + e.port(0) * B_ROT);
    }
}

/// Componente rotacional de dois flanges: A e B giram juntos (com
/// `reverseRotationDirection`, em sentidos opostos), com metade da inércia
/// em cada flange e acoplamento viscoso rígido `τ = C·(ω_A − s·ω_B)`.
pub struct RotationalComponent2;

impl Model for RotationalComponent2 {
    fn spec(&self) -> Spec {
        Spec::new().port("A", Domain::Rotational).port("B", Domain::Rotational).param("reverseRotationDirection", 1.0)
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let s = if e.param(0) != 0.0 { -1.0 } else { 1.0 };
        let tau = (e.port(0) - e.port(1) * s) * C_FLANGE;
        e.set_flow(0, e.port_dot(0) * (J_ROT / 2.0) + e.port(0) * (B_ROT / 2.0) + tau);
        e.set_flow(1, e.port_dot(1) * (J_ROT / 2.0) + e.port(1) * (B_ROT / 2.0) - tau * s);
    }
}

/// Rigidez e amortecimento da junta rígida linear.
const K_JOINT: f64 = 1e7;
const C_JOINT: f64 = 1e4;

/// Junta rígida linear (17.3): liga os conectores mecânicos de dois
/// cilindros. O desvio `d` (zero na partida) segue `ẋ_A − s·ẋ_B` e a
/// junta aplica `F = K·d + C·ḋ` em A e `−s·F` em B; com
/// `reverseActingDirection` (s = −1) um avança quando o outro recua. Os
/// cilindros somam essa força na equação do êmbolo.
pub struct RigidJoint;

impl Model for RigidJoint {
    fn spec(&self) -> Spec {
        Spec::new().port("A", Domain::Position).port("B", Domain::Position).state("d", VarKind::Position).param("reverseActingDirection", 1.0)
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let s = if e.param(0) != 0.0 { -1.0 } else { 1.0 };
        let rate = e.port_dot(0) - e.port_dot(1) * s;
        e.set_res(0, e.var_dot(0) - rate);
        let f = e.var(0) * K_JOINT + e.var_dot(0) * C_JOINT;
        e.set_flow(0, f);
        e.set_flow(1, -f * s);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn faixas_e_sentido() {
        let vals = [0.035, 0.035, 0.1, 0.2, -1e-3, -1e-3];
        let m = Marks::from_params(3, |k, j| vals[2 * k + j], MIN_HALF_BAND);
        assert_eq!(m.0[2], None);
        let (lo, hi) = m.0[0].unwrap();
        assert!((lo - 0.0345).abs() < 1e-12 && (hi - 0.0355).abs() < 1e-12);
        assert_eq!(mark_state(&m, 1, 0.1001, 0.0), 1.0);
        assert_eq!(mark_state(&m, 1, 0.1999, 0.0), 2.0);
        assert_eq!(mark_state(&m, 1, 0.15, 2.0), 2.0);
        assert_eq!(mark_state(&m, 1, 0.25, 1.0), 0.0);
    }
}
