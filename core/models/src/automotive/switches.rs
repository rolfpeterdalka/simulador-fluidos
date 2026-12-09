//! Chaves automotivas (17.4, D135): chaves de 3 a 6 posições, chave de
//! ignição, de luz, de farol de neblina, de pisca alerta (com a lâmpada de
//! controle) e do limpador, e a chave configurável. Cada caminho conduz nas
//! posições marcadas na máscara (bit 0 = primeira posição).

use crate::electric::{path, set_flows, switch_g};
use sf_system::{Domain, Eval, EventCtx, InitCtx, Model, Phase, Scalar, Spec, View};

/// Chave de posições com tabela de contatos (Modelo proposto, D135).
pub struct AutoSwitch {
    pub ports: &'static [&'static str],
    /// Caminhos (a, b, máscara das posições em que conduz).
    pub paths: &'static [(usize, usize, u8)],
    /// Número da primeira posição (0 ou 1) e quantidade de posições.
    pub first: f64,
    pub positions: u8,
    /// Padrão do parâmetro `pos`.
    pub default_pos: f64,
    /// Lâmpada de controle (a, b, máscara) com `U_N` e `P_N`.
    pub lamp: Option<(usize, usize, u8)>,
}

const P_POS: usize = 0;
const P_UN: usize = 1;
const P_PN: usize = 2;

impl AutoSwitch {
    fn position(&self, pos: f64) -> f64 {
        pos.round().clamp(self.first, self.first + f64::from(self.positions) - 1.0)
    }

    fn bit(&self, pos: f64) -> u8 {
        1u8 << ((pos - self.first).max(0.0) as u32).min(7)
    }
}

impl Model for AutoSwitch {
    fn spec(&self) -> Spec {
        let mut s = Spec::new();
        for n in self.ports {
            s = s.port(*n, Domain::Electric);
        }
        s = s.param("pos", self.default_pos);
        if self.lamp.is_some() {
            s = s.param("U_N", 12.0).param("P_N", 0.1).param("sig_color", 65_535.0).output("brightness");
        }
        s.mode("pos").phase(Phase::Electrical)
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let bit = self.bit(e.mode(0));
        let mut flows = vec![S::cst(0.0); self.ports.len()];
        for &(a, b, mask) in self.paths {
            path(&mut flows, e, a, b, switch_g(mask & bit != 0));
        }
        if let Some((a, b, mask)) = self.lamp
            && mask & bit != 0
        {
            let un = e.param(P_UN).max(1e-3);
            path(&mut flows, e, a, b, e.param(P_PN).max(0.0) / (un * un));
        }
        set_flows(e, &flows);
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_mode(0, self.position(c.param(P_POS)));
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let pos = self.position(c.param(P_POS));
        if pos != c.mode(0) {
            c.set_mode(0, pos);
            c.state_changed();
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        if let Some((a, b, mask)) = self.lamp {
            let on = mask & self.bit(v.mode(0)) != 0;
            let u = (v.port(a) - v.port(b)) / v.param(P_UN).max(1e-3);
            out[0] = if on { (u * u).min(1.0) } else { 0.0 };
        }
    }
}

const PN: &[&str] = &["p", "n1", "n2", "n3", "n4", "n5"];

/// Chave simples de `n` saídas: `p` liga a `n_k` na posição k (as numeradas
/// a partir de 0 têm a posição 0 desligada).
pub fn selector(outs: usize, first: f64, default_pos: f64) -> AutoSwitch {
    const PATHS: &[(usize, usize, u8)] = &[(0, 1, 0b1), (0, 2, 0b10), (0, 3, 0b100), (0, 4, 0b1000), (0, 5, 0b1_0000)];
    const PATHS0: &[(usize, usize, u8)] = &[(0, 1, 0b10), (0, 2, 0b100), (0, 3, 0b1000), (0, 4, 0b1_0000), (0, 5, 0b10_0000)];
    let (ports, paths): (&[&str], &[(usize, usize, u8)]) = match outs {
        3 => (PN.split_at(4).0, if first == 0.0 { PATHS0.split_at(3).0 } else { PATHS.split_at(3).0 }),
        4 => (PN.split_at(5).0, if first == 0.0 { PATHS0.split_at(4).0 } else { PATHS.split_at(4).0 }),
        _ => (PN, if first == 0.0 { PATHS0 } else { PATHS }),
    };
    let positions = if first == 0.0 { outs as u8 + 1 } else { outs as u8 };
    AutoSwitch { ports, paths, first, positions, default_pos, lamp: None }
}

/// Farol de neblina (S6 alimentação; 1: S6–S7 dianteiro; 2: também S6–S8 traseiro).
pub const FOG_LIGHT: AutoSwitch =
    AutoSwitch { ports: &["S6", "S7", "S8"], paths: &[(0, 1, 0b110), (0, 2, 0b100)], first: 0.0, positions: 3, default_pos: 0.0, lamp: None };

/// Ignição e partida (p = 30; 1: p–n1 15 e p–n2 75; 2: p–n1 e p–n3 50; n4
/// tem o mesmo número de terminal que n3 e está ligado a ele).
pub const IGNITION: AutoSwitch = AutoSwitch {
    ports: &["p", "n1", "n2", "n3", "n4"],
    paths: &[(0, 1, 0b110), (0, 2, 0b010), (0, 3, 0b100), (3, 4, 0b111)],
    first: 0.0,
    positions: 3,
    default_pos: 0.0,
    lamp: None,
};

/// Luz (S2 = 30, S8 = 15; 1 lanternas: S2–S3 e S2–S4; 2 farol baixo: também
/// S8–S5, S8–S6, S8–S7 para a chave de neblina e S8–S9 para a lâmpada de controle).
pub const LIGHT: AutoSwitch = AutoSwitch {
    ports: &["S2", "S3", "S4", "S5", "S6", "S7", "S8", "S9"],
    paths: &[(0, 1, 0b110), (0, 2, 0b110), (6, 3, 0b100), (6, 4, 0b100), (6, 5, 0b100), (6, 7, 0b100)],
    first: 0.0,
    positions: 3,
    default_pos: 0.0,
    lamp: None,
};

/// Pisca alerta (0: A15–A, o relé de pisca pela ignição; 1: A30–A pela
/// bateria e a saída 49a em A17 para os dois lados B e C, com a lâmpada de
/// controle de A17 para S9 = 31).
pub const WARNING_LIGHT: AutoSwitch = AutoSwitch {
    ports: &["A17", "A30", "A15", "S9", "A", "B", "C"],
    paths: &[(2, 4, 0b01), (1, 4, 0b10), (0, 5, 0b10), (0, 6, 0b10)],
    first: 0.0,
    positions: 2,
    default_pos: 0.0,
    lamp: Some((0, 3, 0b10)),
};

/// Limpador (posições 1 a 4 = 0, J, 1, 2): em 0 e J, 53 volta por PJ (ao
/// fim de curso 53e do motor ou ao relé de intervalo); em 1, P15–P53; em 2,
/// P15–P53b. P31 é só o terminal de massa.
pub const WIPER: AutoSwitch = AutoSwitch {
    ports: &["P15", "P31", "P53", "P53b", "PJ"],
    paths: &[(2, 4, 0b0011), (0, 2, 0b0100), (0, 3, 0b1000)],
    first: 1.0,
    positions: 4,
    default_pos: 1.0,
    lamp: None,
};

/// Chave configurável (D135): `n_in` polos (1 a 3) e `n_out` posições (2 a
/// 6); na posição j o polo k liga IN_k a OUT_kj, salvo com `open_kj`.
pub struct ConfigurableSwitch;

impl ConfigurableSwitch {
    const N_IN: usize = 0;
    const N_OUT: usize = 1;
    const POS: usize = 2;
    const OPEN: usize = 3;

    fn port_in(k: usize) -> usize {
        k * 7
    }

    fn position(p: impl Fn(usize) -> f64) -> f64 {
        p(Self::POS).round().clamp(1.0, p(Self::N_OUT).round().clamp(1.0, 6.0))
    }
}

impl Model for ConfigurableSwitch {
    fn spec(&self) -> Spec {
        let mut s = Spec::new();
        for k in 1..=3 {
            s = s.port(format!("IN{k}"), Domain::Electric);
            for j in 1..=6 {
                s = s.port(format!("OUT{k}{j}"), Domain::Electric);
            }
        }
        s = s.param("n_in", 1.0).param("n_out", 2.0).param("pos", 1.0);
        for k in 1..=3 {
            for j in 1..=6 {
                s = s.param(format!("open{k}{j}"), 0.0);
            }
        }
        s.mode("pos").phase(Phase::Electrical)
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let n_in = e.param(Self::N_IN).round().clamp(1.0, 3.0) as usize;
        let j = e.mode(0).max(1.0) as usize;
        let mut flows = vec![S::cst(0.0); 21];
        for k in 0..3 {
            let open = e.param(Self::OPEN + 6 * k + j - 1) != 0.0;
            path(&mut flows, e, Self::port_in(k), Self::port_in(k) + j, switch_g(k < n_in && !open));
        }
        set_flows(e, &flows);
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_mode(0, Self::position(|i| c.param(i)));
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let pos = Self::position(|i| c.param(i));
        if pos != c.mode(0) {
            c.set_mode(0, pos);
            c.state_changed();
        }
    }
}
