//! Válvulas direcionais configuráveis (14.7, 15.11), comuns à pneumática e à
//! hidráulica: cada caminho aberto entre dois conectores é uma restrição da
//! lei do domínio (`PathLaw`), ponderada pela posição do carretel. A
//! comutação (forças, alvo, percurso) vem de `crate::valve`.
//!
//! Falhas (11.1, 14.7, Modelo proposto): 1 atuador bloqueado (os caminhos
//! ficam os da posição inicial); a falha 2 depende da classe (`SecondFault`).
//! O carretel desenhado segue a comutação normal: a falha só aparece nas
//! medições, e o reparo libera o carretel na posição comandada.

use crate::fault::{self, ERROR_MODE};
use crate::valve::{self, Paths, Pilot, Reader, Side, SideInputs, ValveConfig};
use sf_system::{Domain, Eval, EventCtx, InitCtx, Model, Phase, Scalar, Spec, View};
use std::marker::PhantomData;

/// Maior número de conectores de uma válvula (8 de trabalho e até 3 de
/// pilotagem por lado: piloto direto, alimentação externa e escape).
const MAX_PORTS: usize = 16;

/// Lei de vazão e conectores de pilotagem de um domínio.
pub trait PathLaw: 'static {
    const DOMAIN: Domain;
    /// Parâmetro da lei por caminho, com o padrão (q_nN ou rT).
    const PARAM: (&'static str, f64);
    /// Piloto direto (esquerdo, direito).
    const PILOT: [&'static str; 2];
    /// Alimentação externa do pré-estágio piloto.
    const STAGE: [&'static str; 2];
    /// Alimentação externa da mola pneumática; `None` se o domínio não tem.
    const AIR_SPRING: Option<[&'static str; 2]>;
    /// Escape canalizado do pré-estágio piloto (sem vazão).
    const EXHAUST: [&'static str; 2] = ["PLX", "PRX"];
    /// Fluxo de a para b pelo caminho aberto na fração w.
    fn flow<S: Scalar>(param: f64, w: f64, pa: S, pb: S) -> S;
}

/// Índices dos conectores e sinais opcionais, conforme os acionamentos.
#[derive(Clone, Debug, Default)]
struct Layout {
    pl: Option<usize>,
    pr: Option<usize>,
    air_l: Option<usize>,
    air_r: Option<usize>,
    stage_l: Option<usize>,
    stage_r: Option<usize>,
    el: Option<usize>,
    er: Option<usize>,
    ml: Option<usize>,
    mr: Option<usize>,
    n_ports: usize,
    port_names: Vec<String>,
    signal_names: Vec<String>,
}

fn push(names: &mut Vec<String>, name: &str, on: bool) -> Option<usize> {
    on.then(|| {
        names.push(name.to_string());
        names.len() - 1
    })
}

impl Layout {
    fn new<L: PathLaw>(cfg: &ValveConfig) -> Self {
        let (l, r) = (&cfg.left, &cfg.right);
        let mut ports = cfg.ports.clone();
        let pl = push(&mut ports, L::PILOT[0], l.pneumatic);
        let pr = push(&mut ports, L::PILOT[1], r.pneumatic);
        let (mut air_l, mut air_r) = (None, None);
        if let Some([al, ar]) = L::AIR_SPRING {
            air_l = push(&mut ports, al, l.pilot == Pilot::AirSpringExternal);
            air_r = push(&mut ports, ar, r.pilot == Pilot::AirSpringExternal);
        }
        let stage_l = push(&mut ports, L::STAGE[0], l.pilot == Pilot::External);
        let stage_r = push(&mut ports, L::STAGE[1], r.pilot == Pilot::External);
        let servo = |s: &Side| matches!(s.pilot, Pilot::Internal | Pilot::External);
        push(&mut ports, L::EXHAUST[0], l.pilot_exhaust && servo(l));
        push(&mut ports, L::EXHAUST[1], r.pilot_exhaust && servo(r));
        let mut signals = Vec::new();
        let el = push(&mut signals, "EL", l.solenoid);
        let er = push(&mut signals, "ER", r.solenoid);
        let ml = push(&mut signals, "ML", l.mechanical.is_some());
        let mr = push(&mut signals, "MR", r.mechanical.is_some());
        Layout { pl, pr, air_l, air_r, stage_l, stage_r, el, er, ml, mr, n_ports: ports.len(), port_names: ports, signal_names: signals }
    }
}

/// Falha 2 da classe (11.1).
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub enum SecondFault {
    #[default]
    None,
    /// Pressurizado em posição intermediária: todos os conectores de trabalho ligados entre si.
    AllConnected,
    /// Todos os conectores de trabalho ligados na caixa dada (0 = primeira).
    AllConnectedInBox(usize),
    /// Vazamento entre dois conectores de trabalho, pela lei do domínio com o parâmetro de falha.
    Leak { a: usize, b: usize, param: (&'static str, f64) },
}

/// Índices do `error_mode` e do parâmetro de falha.
const ERR: usize = valve::p::DOMAIN + 1;
const LEAK: usize = valve::p::DOMAIN + 2;

pub struct Directional<L: PathLaw> {
    p_atm: f64,
    cfg: ValveConfig,
    paths: Paths,
    /// Conector de alimentação interna do piloto e da mola pneumática.
    supply: usize,
    layout: Layout,
    fault2: SecondFault,
    law: PhantomData<L>,
}

impl<L: PathLaw> Directional<L> {
    pub fn new(p_atm: f64, cfg: ValveConfig, supply: usize) -> Result<Self, String> {
        cfg.validate()?;
        if supply >= cfg.ports.len() {
            return Err("conector de alimentação inválido".into());
        }
        let air = |s: &Side| matches!(s.pilot, Pilot::AirSpringInternal | Pilot::AirSpringExternal);
        if L::AIR_SPRING.is_none() && (air(&cfg.left) || air(&cfg.right)) {
            return Err("mola pneumática só existe em válvulas pneumáticas".into());
        }
        if cfg.ports.len() + 6 > MAX_PORTS {
            return Err("válvula com conectores demais".into());
        }
        let paths = Paths::new(&cfg);
        let layout = Layout::new::<L>(&cfg);
        Ok(Self { p_atm, cfg, paths, supply, layout, fault2: SecondFault::None, law: PhantomData })
    }

    /// A falha 2 da classe.
    pub fn with_second_fault(mut self, f: SecondFault) -> Self {
        self.fault2 = f;
        self
    }

    pub fn config(&self) -> &ValveConfig {
        &self.cfg
    }

    fn inputs(&self, side: &Side, left: bool, r: &impl Reader) -> SideInputs {
        let l = &self.layout;
        let rel = |i: Option<usize>| i.map_or(0.0, |i| r.port_at(i) - self.p_atm);
        let sig = |i: Option<usize>| i.map_or(0.0, |i| r.signal_at(i));
        let supply = r.port_at(self.supply) - self.p_atm;
        let (pilot, stage, air, sol, mech) = if left { (l.pl, l.stage_l, l.air_l, l.el, l.ml) } else { (l.pr, l.stage_r, l.air_r, l.er, l.mr) };
        SideInputs {
            solenoid: sig(sol) >= 0.5,
            mechanical: sig(mech),
            pilot: rel(pilot),
            stage_supply: match side.pilot {
                Pilot::Internal => supply,
                Pilot::External => rel(stage),
                _ => 0.0,
            },
            air_spring: match side.pilot {
                Pilot::AirSpringInternal => supply,
                Pilot::AirSpringExternal => rel(air),
                _ => 0.0,
            },
        }
    }

    /// ΔF = F_esq − F_dir (14.7), com o sinal dominante.
    fn delta_f(&self, r: &impl Reader) -> f64 {
        let fl = valve::side_force(&self.cfg.left, true, r, &self.inputs(&self.cfg.left, true, r));
        let fr = valve::side_force(&self.cfg.right, false, r, &self.inputs(&self.cfg.right, false, r));
        valve::balance(&self.cfg, fl, fr)
    }
}

impl<L: PathLaw> Model for Directional<L> {
    fn spec(&self) -> Spec {
        let mut s = Spec::new();
        for p in &self.layout.port_names {
            s = s.port(p.clone(), L::DOMAIN);
        }
        for n in &self.layout.signal_names {
            s = s.signal_in(n.clone());
        }
        s = valve::switching_params(s).param(L::PARAM.0, L::PARAM.1).param(ERROR_MODE, 0.0);
        if let SecondFault::Leak { param, .. } = self.fault2 {
            s = s.param(param.0, param.1);
        }
        valve::spool_modes(s).roots(2).phase(Phase::Mechanical).time_events().output("PIC_x").output("posNo")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let case = fault::case(e.param(ERR));
        // Atuador bloqueado: o carretel real fica na posição inicial.
        let y = if case == 1 {
            self.cfg.initial as f64
        } else {
            valve::spool_position(e.mode(valve::m::Y0), e.mode(valve::m::Y1), e.mode(valve::m::T0), e.mode(valve::m::DUR), e.t())
        };
        let law = e.param(valve::p::DOMAIN);
        let second = case == 2;
        // Parte da vazão com todos os conectores de trabalho ligados (falha 2).
        let all = match self.fault2 {
            SecondFault::AllConnected if second => 1.0,
            SecondFault::AllConnectedInBox(b) if second => (1.0 - (y - b as f64).abs()).max(0.0),
            _ => 0.0,
        };
        let mut f = [S::default(); MAX_PORTS];
        let mut path = |a: usize, b: usize, param: f64, w: f64| {
            if w > 0.0 {
                let q = L::flow(param, w, e.port(a), e.port(b));
                f[a] += q;
                f[b] -= q;
            }
        };
        for (k, &(a, b)) in self.paths.pairs.iter().enumerate() {
            path(a, b, law, self.paths.factor(k, y) * (1.0 - all));
        }
        let n = self.cfg.ports.len();
        if all > 0.0 {
            for a in 0..n {
                for b in a + 1..n {
                    path(a, b, law, all);
                }
            }
        }
        if let SecondFault::Leak { a, b, .. } = self.fault2
            && second
        {
            path(a, b, e.param(LEAK), 1.0);
        }
        for (i, v) in f.iter().enumerate().take(self.layout.n_ports) {
            e.set_flow(i, *v);
        }
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        valve::init_modes(&self.cfg, &mut |i, v| c.set_mode(i, v));
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        valve::switching_roots(v, self.delta_f(v), g);
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let df = self.delta_f(c);
        valve::switching_event(&self.cfg, c, df);
    }

    fn next_time_event(&self, v: &View<'_>) -> Option<f64> {
        valve::arrival_time(v)
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let y = valve::current_position(v);
        out[0] = y;
        out[1] = y.round() + 1.0;
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::pneumatic::directional::PneuLaw;
    use crate::valve::Dominant;

    #[test]
    fn escape_canalizado_so_com_pre_estagio() {
        let cfg = ValveConfig {
            ports: vec!["C1".into(), "C2".into(), "C3".into()],
            boxes: vec![vec![(0, 1)], vec![(1, 2)]],
            normal: 1,
            initial: 1,
            left: Side { solenoid: true, pilot: Pilot::Internal, pilot_exhaust: true, ..Side::default() },
            right: Side { spring: true, pilot_exhaust: true, ..Side::default() },
            dominant: Dominant::None,
        };
        let v = Directional::<PneuLaw>::new(1e5, cfg, 0).unwrap();
        assert_eq!(v.layout.port_names, ["C1", "C2", "C3", "PLX"]);
    }
}
