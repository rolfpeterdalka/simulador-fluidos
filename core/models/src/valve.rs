//! Válvulas direcionais configuráveis (14.7), comuns à pneumática e à
//! hidráulica: configuração das caixas e acionamentos (editor de 5.7),
//! balanço de forças, alvo de posição, percurso do carretel e fator de
//! abertura de cada caminho. A lei de vazão de cada caminho fica no domínio.
//!
//! Convenções (Modelo proposto):
//! - caixas numeradas da esquerda para a direita a partir de 0; o acionamento
//!   esquerdo leva à caixa 0 e o direito à última (14.7);
//! - a mola de um lado segura a caixa desse lado; com molas dos dois lados a
//!   posição normal é a central;
//! - o carretel anda uma caixa por `onDelay` (indo para posição acionada) ou
//!   por `offDelay` (voltando por mola); a condutância de cada caminho é
//!   interpolada linearmente entre as caixas vizinhas.

use sf_system::{EventCtx, Spec, View};

/// Acionamento manual (8.5): pulsante ou com trava. Para o modelo os dois são
/// a entrada `handL`/`handR`; a diferença está no clique da interface.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Manual {
    #[default]
    None,
    Push,
    Detent,
}

/// Sentido de atuação do rolete (`dirL`, `dirR`).
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum RollerDir {
    Both,
    Forward,
    Backward,
}

/// Tipo de pilotagem do lado (`pilotL`, `pilotR`).
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Pilot {
    #[default]
    None,
    /// Pré-estágio piloto alimentado internamente.
    Internal,
    /// Pré-estágio piloto alimentado por conector próprio (PLE, PRE).
    External,
    /// Mola pneumática alimentada pelo conector de alimentação.
    AirSpringInternal,
    /// Mola pneumática alimentada por conector próprio (SEL, SER).
    AirSpringExternal,
}

/// Acionamentos de um lado da válvula.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Side {
    pub solenoid: bool,
    pub manual: Manual,
    pub mechanical: Option<RollerDir>,
    /// Piloto de pressão direto (conector PL ou PR).
    pub pneumatic: bool,
    pub spring: bool,
    pub pilot: Pilot,
    /// Escape do pré-estágio canalizado (conector PLX ou PRX, 5.7). O
    /// pré-estágio é ideal, então o conector não tem vazão.
    pub pilot_exhaust: bool,
}

impl Side {
    pub fn has_command(&self) -> bool {
        self.solenoid || self.manual != Manual::None || self.mechanical.is_some() || self.pneumatic
    }
}

/// Sinal dominante (5.7): lado que vence quando os dois lados recebem comando.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Dominant {
    #[default]
    None,
    Left,
    Right,
}

/// Configuração de uma válvula (saída do editor de válvulas, 5.7).
#[derive(Clone, Debug, PartialEq)]
pub struct ValveConfig {
    /// Conectores de trabalho, na ordem da classe (C1..Cn ou P, T, A, B...).
    pub ports: Vec<String>,
    /// Caminhos abertos de cada caixa, como pares de índices em `ports`.
    pub boxes: Vec<Vec<(usize, usize)>>,
    /// Posição normal (repouso por mola).
    pub normal: usize,
    /// Posição inicial (posNoInit); padrão = normal.
    pub initial: usize,
    pub left: Side,
    pub right: Side,
    pub dominant: Dominant,
}

impl ValveConfig {
    /// Posição normal implícita pelas molas: lado da mola, ou centro com as duas.
    pub fn spring_normal(n_boxes: usize, left: &Side, right: &Side) -> Option<usize> {
        match (left.spring, right.spring) {
            (true, true) => Some(n_boxes / 2),
            (true, false) => Some(0),
            (false, true) => Some(n_boxes.saturating_sub(1)),
            (false, false) => None,
        }
    }

    pub fn validate(&self) -> Result<(), String> {
        let n = self.boxes.len();
        if !(2..=4).contains(&n) {
            return Err(format!("a válvula precisa de 2 a 4 posições, tem {n}"));
        }
        if self.normal >= n || self.initial >= n {
            return Err("posição normal ou inicial fora das caixas".into());
        }
        for b in &self.boxes {
            for &(a, c) in b {
                if a >= self.ports.len() || c >= self.ports.len() || a == c {
                    return Err("caminho com conector inválido".into());
                }
            }
        }
        Ok(())
    }
}

/// Caminhos distintos da válvula e em que caixas cada um está aberto.
#[derive(Clone, Debug, PartialEq)]
pub struct Paths {
    pub pairs: Vec<(usize, usize)>,
    /// open[k][caixa]
    pub open: Vec<Vec<bool>>,
}

impl Paths {
    pub fn new(cfg: &ValveConfig) -> Self {
        let mut pairs: Vec<(usize, usize)> = Vec::new();
        for b in &cfg.boxes {
            for &(a, c) in b {
                let key = (a.min(c), a.max(c));
                if !pairs.contains(&key) {
                    pairs.push(key);
                }
            }
        }
        let open = pairs.iter().map(|&(a, c)| cfg.boxes.iter().map(|b| b.iter().any(|&(x, y)| (x.min(y), x.max(y)) == (a, c))).collect()).collect();
        Self { pairs, open }
    }

    /// Fator de abertura do caminho k com o carretel na posição contínua y.
    pub fn factor(&self, k: usize, y: f64) -> f64 {
        let o = &self.open[k];
        let last = o.len() - 1;
        let y = y.clamp(0.0, last as f64);
        let i = (y.floor() as usize).min(last.saturating_sub(1));
        let f = y - i as f64;
        let a = if o[i] { 1.0 } else { 0.0 };
        let b = if o[(i + 1).min(last)] { 1.0 } else { 0.0 };
        a + (b - a) * f
    }
}

/// Índices dos parâmetros de comutação (os primeiros de toda válvula configurável).
pub mod p {
    pub const ON_DELAY: usize = 0;
    pub const OFF_DELAY: usize = 1;
    pub const F_MIN: usize = 2;
    pub const F_MIN_PILOT: usize = 3;
    pub const F_SPRING: usize = 4;
    pub const F_EL: usize = 5;
    pub const F_ER: usize = 6;
    pub const F_ML: usize = 7;
    pub const F_MR: usize = 8;
    pub const AREA_L: usize = 9;
    pub const AREA_R: usize = 10;
    pub const AREA_PILOT_L: usize = 11;
    pub const AREA_PILOT_R: usize = 12;
    pub const AREA_AIR_L: usize = 13;
    pub const AREA_AIR_R: usize = 14;
    pub const POS_WANTED: usize = 15;
    pub const HAND_L: usize = 16;
    pub const HAND_R: usize = 17;
    /// Primeiro parâmetro do domínio (qNN ou rT).
    pub const DOMAIN: usize = 18;
}

/// Parâmetros de comutação com os padrões de 14.7, mais as entradas dos
/// acionamentos manuais `handL` e `handR` (cliques, 8.5).
pub fn switching_params(s: Spec) -> Spec {
    s.param("onDelay", 0.02)
        .param("offDelay", 0.03)
        .param("F_min", 20.0)
        .param("F_min_pilot", 15.0)
        .param("F_spring", 30.0)
        .param("F_EL", 70.0)
        .param("F_ER", 70.0)
        .param("F_ML", 100.0)
        .param("F_MR", 100.0)
        .param("areaL", 1e-4)
        .param("areaR", 1e-4)
        .param("areaPilotL", 1e-4)
        .param("areaPilotR", 1e-4)
        .param("areaAirSpringL", 0.5e-4)
        .param("areaAirSpringR", 0.5e-4)
        .param("posNoWanted", 0.0)
        .param("handL", 0.0)
        .param("handR", 0.0)
}

/// Índices dos modos do carretel.
pub mod m {
    /// Posição de partida do percurso.
    pub const Y0: usize = 0;
    /// Posição de chegada.
    pub const Y1: usize = 1;
    /// Instante de partida.
    pub const T0: usize = 2;
    /// Duração do percurso.
    pub const DUR: usize = 3;
    /// Caixa alvo.
    pub const TARGET: usize = 4;
}

pub fn spool_modes(s: Spec) -> Spec {
    s.mode("y0").mode("y1").mode("t0").mode("dur").mode("target")
}

/// Posição contínua do carretel no instante t (0 = primeira caixa).
#[inline]
pub fn spool_position(y0: f64, y1: f64, t0: f64, dur: f64, t: f64) -> f64 {
    if y0 == y1 || dur <= 0.0 {
        return y1;
    }
    let f = ((t - t0) / dur).clamp(0.0, 1.0);
    y0 + (y1 - y0) * f
}

/// Leitura em f64 comum a View e EventCtx (cruzamentos, eventos, saídas).
pub trait Reader {
    fn mode_at(&self, i: usize) -> f64;
    fn param_at(&self, i: usize) -> f64;
    fn port_at(&self, i: usize) -> f64;
    fn signal_at(&self, i: usize) -> f64;
    fn time(&self) -> f64;
}

impl Reader for View<'_> {
    fn mode_at(&self, i: usize) -> f64 {
        self.mode(i)
    }
    fn param_at(&self, i: usize) -> f64 {
        self.param(i)
    }
    fn port_at(&self, i: usize) -> f64 {
        self.port(i)
    }
    fn signal_at(&self, i: usize) -> f64 {
        self.signal(i)
    }
    fn time(&self) -> f64 {
        self.t()
    }
}

impl Reader for EventCtx<'_> {
    fn mode_at(&self, i: usize) -> f64 {
        self.mode(i)
    }
    fn param_at(&self, i: usize) -> f64 {
        self.param(i)
    }
    fn port_at(&self, i: usize) -> f64 {
        self.port(i)
    }
    fn signal_at(&self, i: usize) -> f64 {
        self.signal(i)
    }
    fn time(&self) -> f64 {
        self.t()
    }
}

/// Posição atual do carretel lida dos modos.
pub fn current_position(r: &impl Reader) -> f64 {
    spool_position(r.mode_at(m::Y0), r.mode_at(m::Y1), r.mode_at(m::T0), r.mode_at(m::DUR), r.time())
}

/// Estado de entrada de um lado no instante do cálculo (pressões relativas).
#[derive(Clone, Copy, Debug, Default)]
pub struct SideInputs {
    pub solenoid: bool,
    pub mechanical: f64,
    /// Pressão no conector de piloto direto (PL/PR).
    pub pilot: f64,
    /// Pressão de alimentação do pré-estágio piloto (interna ou externa).
    pub stage_supply: f64,
    /// Pressão da fonte da mola pneumática (interna ou externa).
    pub air_spring: f64,
}

/// Rolete ativo pelo valor do sinal da régua (1 = entrou avançando, 2 = recuando).
pub fn roller_active(dir: RollerDir, signal: f64) -> bool {
    match dir {
        RollerDir::Both => signal >= 0.5,
        RollerDir::Forward => (signal - 1.0).abs() < 0.5,
        RollerDir::Backward => (signal - 2.0).abs() < 0.5,
    }
}

/// Força de um lado no estágio principal e se o comando do lado, sozinho,
/// comutaria a válvula (para o sinal dominante).
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct SideForce {
    pub total: f64,
    pub commanded: bool,
}

/// Força de um lado (14.7).
pub fn side_force(side: &Side, left: bool, r: &impl Reader, x: &SideInputs) -> SideForce {
    let (f_e, f_m, area, area_pilot, area_air, hand) = if left {
        (p::F_EL, p::F_ML, p::AREA_L, p::AREA_PILOT_L, p::AREA_AIR_L, p::HAND_L)
    } else {
        (p::F_ER, p::F_MR, p::AREA_R, p::AREA_PILOT_R, p::AREA_AIR_R, p::HAND_R)
    };
    let mut cmd = 0.0;
    if side.solenoid && x.solenoid {
        cmd += r.param_at(f_e);
    }
    let mech = side.mechanical.is_some_and(|d| roller_active(d, x.mechanical));
    if mech || r.param_at(hand) != 0.0 {
        cmd += r.param_at(f_m);
    }
    if side.pneumatic {
        cmd += x.pilot.max(0.0) * r.param_at(area);
    }
    match side.pilot {
        Pilot::Internal | Pilot::External => {
            let on = cmd >= r.param_at(p::F_MIN_PILOT);
            SideForce { total: if on { x.stage_supply.max(0.0) * r.param_at(area_pilot) } else { 0.0 }, commanded: on }
        }
        Pilot::AirSpringInternal | Pilot::AirSpringExternal => {
            SideForce { total: cmd + x.air_spring.max(0.0) * r.param_at(area_air), commanded: cmd >= r.param_at(p::F_MIN) }
        }
        Pilot::None => SideForce { total: cmd, commanded: cmd >= r.param_at(p::F_MIN) },
    }
}

/// ΔF = F_esq − F_dir; com sinal dominante e comando dos dois lados, vale só
/// o lado dominante (5.7, Modelo proposto).
pub fn balance(cfg: &ValveConfig, fl: SideForce, fr: SideForce) -> f64 {
    match cfg.dominant {
        Dominant::Left if fl.commanded && fr.commanded => fl.total,
        Dominant::Right if fl.commanded && fr.commanded => -fr.total,
        _ => fl.total - fr.total,
    }
}

/// Funções de cruzamento da comutação: ΔF − F_min e −ΔF − F_min (18.2).
pub fn switching_roots(r: &impl Reader, df: f64, g: &mut [f64]) {
    let f_min = r.param_at(p::F_MIN);
    g[0] = df - f_min;
    g[1] = -df - f_min;
}

/// Caixa alvo pelo balanço de forças (14.7); `None` mantém a atual.
/// Devolve também se o retorno é por mola (usa `offDelay`).
pub fn target_box(cfg: &ValveConfig, r: &impl Reader, df: f64) -> (Option<usize>, bool) {
    let n = cfg.boxes.len();
    let wanted = r.param_at(p::POS_WANTED);
    if wanted >= 1.0 {
        return (Some((wanted.round() as usize - 1).min(n - 1)), false);
    }
    let f_min = r.param_at(p::F_MIN);
    if df >= f_min {
        (Some(0), false)
    } else if -df >= f_min {
        (Some(n - 1), false)
    } else if (cfg.left.spring || cfg.right.spring) && r.param_at(p::F_SPRING) >= f_min {
        (Some(cfg.normal), true)
    } else {
        (None, false)
    }
}

/// Modos iniciais: parada na posição inicial (18.3).
pub fn init_modes(cfg: &ValveConfig, set: &mut impl FnMut(usize, f64)) {
    let y = cfg.initial as f64;
    set(m::Y0, y);
    set(m::Y1, y);
    set(m::T0, 0.0);
    set(m::DUR, 0.0);
    set(m::TARGET, y);
}

/// Evento de comutação: novo alvo inicia o percurso (mudança de estado);
/// chegada ao alvo encerra o percurso.
pub fn switching_event(cfg: &ValveConfig, c: &mut EventCtx<'_>, df: f64) {
    let t = c.t();
    let y_now = current_position(c);
    let (target, by_spring) = target_box(cfg, c, df);
    if let Some(tb) = target {
        let tb = tb as f64;
        if tb != c.mode(m::TARGET) {
            let delay = if by_spring { c.param(p::OFF_DELAY) } else { c.param(p::ON_DELAY) }.max(0.0);
            let dur = (tb - y_now).abs() * delay;
            c.set_mode(m::Y0, if dur > 0.0 { y_now } else { tb });
            c.set_mode(m::Y1, tb);
            c.set_mode(m::T0, t);
            c.set_mode(m::DUR, dur);
            c.set_mode(m::TARGET, tb);
            c.state_changed();
            return;
        }
    }
    // Chegada: o percurso termina exatamente no evento de tempo.
    let (y0, y1, t0, dur) = (c.mode(m::Y0), c.mode(m::Y1), c.mode(m::T0), c.mode(m::DUR));
    if y0 != y1 && t >= t0 + dur - 1e-12 * t.abs().max(1.0) {
        c.set_mode(m::Y0, y1);
    }
}

/// Fim do percurso em andamento, se houver.
pub fn arrival_time(r: &impl Reader) -> Option<f64> {
    let (y0, y1) = (r.mode_at(m::Y0), r.mode_at(m::Y1));
    (y0 != y1).then(|| r.mode_at(m::T0) + r.mode_at(m::DUR))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn five_two() -> ValveConfig {
        // C1..C5 = 0..4; caixa 0: 1-4, 2-3; caixa 1: 1-2, 4-5.
        ValveConfig {
            ports: (1..=5).map(|i| format!("C{i}")).collect(),
            boxes: vec![vec![(0, 3), (1, 2)], vec![(0, 1), (3, 4)]],
            normal: 0,
            initial: 0,
            left: Side { spring: true, ..Side::default() },
            right: Side { solenoid: true, ..Side::default() },
            dominant: Dominant::None,
        }
    }

    #[test]
    fn caminhos_e_interpolacao() {
        let cfg = five_two();
        let paths = Paths::new(&cfg);
        assert_eq!(paths.pairs, vec![(0, 3), (1, 2), (0, 1), (3, 4)]);
        assert_eq!(paths.factor(0, 0.0), 1.0);
        assert_eq!(paths.factor(0, 1.0), 0.0);
        assert_eq!(paths.factor(2, 0.25), 0.25);
        assert!(cfg.validate().is_ok());
    }

    #[test]
    fn percurso_linear() {
        assert!((spool_position(0.0, 1.0, 1.0, 0.02, 1.01) - 0.5).abs() < 1e-12);
        assert!((spool_position(2.0, 0.0, 1.0, 0.06, 1.015) - 1.5).abs() < 1e-12);
        assert_eq!(spool_position(0.0, 1.0, 1.0, 0.02, 2.0), 1.0);
        assert_eq!(spool_position(1.0, 1.0, 0.0, 0.0, 5.0), 1.0);
    }

    #[test]
    fn mola_normal_pelo_lado() {
        let l = Side { spring: true, ..Side::default() };
        let r = Side::default();
        assert_eq!(ValveConfig::spring_normal(2, &l, &r), Some(0));
        assert_eq!(ValveConfig::spring_normal(3, &l, &l), Some(1));
        assert_eq!(ValveConfig::spring_normal(2, &r, &l), Some(1));
        assert_eq!(ValveConfig::spring_normal(2, &r, &r), None);
    }
}
