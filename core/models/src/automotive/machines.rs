//! Atuadores e máquinas automotivas (17.4, 16.9 "Outros", D135, Modelo
//! proposto): unidade de ajuste proporcional, motor de partida com relé de
//! engate, motores do limpador de um e dois estágios com fim de curso e
//! alternador com regulador.

use super::{band, set_flag};
use crate::electric::{G_OPEN, path, set_flows, switch_g};
use sf_system::{Domain, Eval, EventCtx, InitCtx, Model, Phase, Scalar, Spec, VarKind, View};
use std::f64::consts::{PI, TAU};

/// Unidade de ajuste proporcional: bobina R–L entre C1 e C2 com
/// `R = U_N/I_N` e `L = τ·R`; o êmbolo anda com a corrente (`PIC_r = i/I_N`).
pub struct ProportionalSolenoid;

impl Model for ProportionalSolenoid {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("C1", Domain::Electric)
            .port("C2", Domain::Electric)
            .state("i", VarKind::Current)
            .param("U_N", 12.0)
            .param("I_N", 0.125)
            .param("tau", 0.0025)
            .output("i")
            .output("PIC_r")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let r = e.param(0).max(1e-6) / e.param(1).max(1e-9);
        let l = e.param(2).max(1e-6) * r;
        let i = e.var(0);
        e.set_res(0, e.var_dot(0) * l + i * r - (e.port(0) - e.port(1)));
        e.set_flow(0, i);
        e.set_flow(1, -i);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = v.var(0);
        out[1] = (v.var(0) / v.param(1).max(1e-9)).clamp(0.0, 1.0);
    }
}

/// Motor DC de ímã permanente com carga de atrito: `J·dω/dt = k·i − M_c·tanh(ω/ω_s) − b·ω`.
struct DcDrive {
    k: f64,
    r: f64,
    j: f64,
    m_c: f64,
    b: f64,
}

impl DcDrive {
    fn load<S: Scalar>(&self, w: S) -> S {
        w.tanh() * self.m_c + w * self.b
    }
}

/// Motor de partida (P50 relé de engate, P30 bateria, P31 massa): a bobina
/// de 2 Ω engata com 8 V e solta com 4 V; engatado, o contato principal
/// liga P30 ao motor (0,05 Ω, 3000 1/min em vazio com 12 V) com a carga do
/// motor de combustão (2 N·m de atrito e 2 mN·m·s de viscoso).
pub struct Starter;

const STARTER: DcDrive = DcDrive { k: 12.0 / (3000.0 * PI / 30.0), r: 0.05, j: 2e-3, m_c: 2.0, b: 2e-3 };
const R_PULL_IN: f64 = 2.0;

impl Model for Starter {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("P50", Domain::Electric)
            .port("P30", Domain::Electric)
            .port("P31", Domain::Electric)
            .state("w", VarKind::AngularSpeed)
            .state("phi", VarKind::Angle)
            .mode("engaged")
            .roots(1)
            .phase(Phase::Electrical)
            .output("PIC_phi")
            .output("rpm")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let w = e.var(0);
        let mut flows = vec![S::cst(0.0); 3];
        path(&mut flows, e, 0, 2, 1.0 / R_PULL_IN);
        let i = if e.mode(0) != 0.0 { (e.port(1) - e.port(2) - w * STARTER.k) / STARTER.r } else { S::cst(0.0) };
        flows[1] += i;
        flows[2] -= i;
        set_flows(e, &flows);
        e.set_res(0, e.var_dot(0) * STARTER.j - (i * STARTER.k - STARTER.load(w)));
        e.set_res(1, e.var_dot(1) - w);
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        g[0] = v.port(0) - v.port(2) - if v.mode(0) != 0.0 { 4.0 } else { 8.0 };
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let on = band(c.mode(0) != 0.0, c.port(0) - c.port(2), 8.0, 4.0);
        set_flag(c, 0, on);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = v.var(1).rem_euclid(TAU);
        out[1] = v.var(0);
    }
}

/// Motor do limpador (D135): motor com redutor entre P53 (estágio 1) e P31,
/// 45 1/min no eixo de saída com 12 V (2 Ω); o segundo estágio P53b tem a
/// constante 0,65 vez a do primeiro (1,5 vez a rotação). O fim de curso liga
/// P53e a P53a fora da posição de repouso e a P31 nela (frenagem), para o
/// limpador voltar ao repouso quando 53 é alimentado por 53e. A manivela
/// gira; o braço oscila com `PIC_phi = (1 − cos φ)/2`.
pub struct WiperMotor {
    pub two_stage: bool,
}

const WIPER: DcDrive = DcDrive { k: 12.0 / (45.0 * PI / 30.0), r: 2.0, j: 0.02, m_c: 1.0, b: 0.05 };
const K_STAGE2: f64 = 0.65;
/// Meia largura da posição de repouso do fim de curso (rad).
const PARK_HALF: f64 = 0.15;

impl WiperMotor {
    fn ports(&self) -> (usize, Option<usize>, usize, usize, usize) {
        if self.two_stage { (0, Some(2), 1, 3, 4) } else { (0, None, 1, 2, 3) }
    }
}

impl Model for WiperMotor {
    fn spec(&self) -> Spec {
        let mut s = Spec::new().port("P53", Domain::Electric).port("P53a", Domain::Electric);
        if self.two_stage {
            s = s.port("P53b", Domain::Electric);
        }
        s.port("P53e", Domain::Electric)
            .port("P31", Domain::Electric)
            .state("w", VarKind::AngularSpeed)
            .state("phi", VarKind::Angle)
            .mode("parked")
            .roots(1)
            .phase(Phase::Electrical)
            .output("PIC_phi")
            .output("mode")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let (p53, p53b, p53a, p53e, p31) = self.ports();
        let n = if self.two_stage { 5 } else { 4 };
        let w = e.var(0);
        let mut flows = vec![S::cst(0.0); n];
        let i1 = (e.port(p53) - e.port(p31) - w * WIPER.k) / WIPER.r;
        flows[p53] += i1;
        flows[p31] -= i1;
        let mut torque = i1 * WIPER.k;
        if let Some(b) = p53b {
            let k2 = WIPER.k * K_STAGE2;
            let i2 = (e.port(b) - e.port(p31) - w * k2) / WIPER.r;
            flows[b] += i2;
            flows[p31] -= i2;
            torque += i2 * k2;
        }
        let parked = e.mode(0) != 0.0;
        path(&mut flows, e, p53e, p53a, switch_g(!parked));
        path(&mut flows, e, p53e, p31, switch_g(parked));
        set_flows(e, &flows);
        e.set_res(0, e.var_dot(0) * WIPER.j - (torque - WIPER.load(w)));
        e.set_res(1, e.var_dot(1) - w);
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        c.set_mode(0, 1.0);
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        g[0] = v.var(1).cos() - PARK_HALF.cos();
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let parked = c.var(1).cos() >= PARK_HALF.cos();
        set_flag(c, 0, parked);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let (p53, p53b, _, _, p31) = self.ports();
        let w = v.var(0);
        out[0] = (1.0 - v.var(1).cos()) / 2.0;
        let i1 = (v.port(p53) - v.port(p31) - w * WIPER.k).abs();
        let i2 = p53b.map_or(0.0, |b| (v.port(b) - v.port(p31) - w * WIPER.k * K_STAGE2).abs());
        out[1] = if w.abs() < 0.05 {
            0.0
        } else if i2 > i1 {
            2.0
        } else {
            1.0
        };
    }
}

/// Alternador com regulador (BP = B+, BM = B−, P15 excitação, L lâmpada de
/// carga): com P15 a pelo menos 6 V (solta com 3 V) e `f` ≥ 5 Hz, carrega
/// por um diodo suave de B− para B+ com a força eletromotriz `min(14,2 V;
/// 1,5 V·s·f)` e 0,05 Ω; carregando, L vai a B+ (a lâmpada apaga), senão a
/// B− (acende), por 10 Ω. A rotação mostrada é `60·f` 1/min.
pub struct Generator;

const GEN_R: f64 = 0.05;
const GEN_U_MAX: f64 = 14.2;
const GEN_V_PER_HZ: f64 = 1.5;
const GEN_F_MIN: f64 = 5.0;
const R_LAMP_PATH: f64 = 10.0;
/// Largura do joelho do diodo suave (V).
const KNEE: f64 = 0.01;

impl Generator {
    fn charging(c_excited: bool, f: f64) -> bool {
        c_excited && f >= GEN_F_MIN
    }
}

impl Model for Generator {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("BP", Domain::Electric)
            .port("BM", Domain::Electric)
            .port("P15", Domain::Electric)
            .port("L", Domain::Electric)
            .state("phi", VarKind::Angle)
            .param("f", 0.0)
            .mode("excited")
            .roots(1)
            .phase(Phase::Electrical)
            .output("PIC_phi")
            .output("rpm")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let f = e.param(0).max(0.0);
        let charging = Self::charging(e.mode(0) != 0.0, f);
        let mut flows = vec![S::cst(0.0); 4];
        if charging {
            let emf = e.source((GEN_V_PER_HZ * f).min(GEN_U_MAX));
            let dv = -(e.port(0) - e.port(1)) + emf;
            let i = (dv + (dv * dv + KNEE * KNEE).sqrt()) * (0.5 / GEN_R);
            flows[0] -= i;
            flows[1] += i;
        }
        path(&mut flows, e, 3, if charging { 0 } else { 1 }, 1.0 / R_LAMP_PATH);
        path(&mut flows, e, 2, 1, G_OPEN);
        set_flows(e, &flows);
        e.set_res(0, e.var_dot(0) - TAU * f);
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        g[0] = v.port(2) - v.port(1) - if v.mode(0) != 0.0 { 3.0 } else { 6.0 };
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let on = band(c.mode(0) != 0.0, c.port(2) - c.port(1), 6.0, 3.0);
        set_flag(c, 0, on);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        out[0] = v.var(0).rem_euclid(TAU);
        out[1] = TAU * v.param(0).max(0.0);
    }
}
