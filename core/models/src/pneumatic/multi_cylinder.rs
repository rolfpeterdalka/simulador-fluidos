//! Cilindros de várias posições e telescópico (14.10, D127, Modelo proposto):
//! combinações de câmaras e massas com as equações de 14.10. Os êmbolos se
//! tocam e param nos batentes por contato rígido amortecido (penalidade),
//! em vez dos eventos de batente do cilindro simples.

use crate::constants::{G, R_AIR, T0};
use sf_system::{Domain, Eval, InitCtx, Model, Scalar, Spec, VarKind, View};
use std::f64::consts::PI;

/// Rigidez e amortecimento dos contatos e batentes (Modelo proposto):
/// 1 kN aprofunda 0,1 mm; amortecimento perto do crítico com 0,1 kg.
const K_STOP: f64 = 1e7;
const C_STOP: f64 = 2e3;
/// Massa de cada êmbolo e atrito (Coulomb suavizado e viscoso).
const M_PISTON: f64 = 0.1;
const F_COULOMB: f64 = 5.0;
const C_VISCOUS: f64 = 20.0;
/// Comprimento morto de cada câmara (capacidade mínima).
const L_DEAD: f64 = 5e-4;

/// Força de contato (≥ 0) quando a folga `gap` fica negativa.
fn stop<S: Scalar>(gap: S, rate: S) -> S {
    if gap.value() < 0.0 { (gap * -K_STOP - rate * C_STOP).max(S::cst(0.0)) } else { S::cst(0.0) }
}

fn friction<S: Scalar>(v: S) -> S {
    (v * 100.0).tanh() * F_COULOMB + v * C_VISCOUS
}

/// Vazão mássica que entra numa câmara de área `a`, comprimento `len` e
/// variação `len_dot`, com pressão absoluta `p`.
fn chamber<S: Scalar>(a: f64, len: S, len_dot: S, p: S, p_dot: S) -> S {
    let l = len.max(S::cst(0.0)) + L_DEAD;
    (l * p_dot + p * len_dot) * (a / (R_AIR * T0))
}

fn area(d: f64) -> f64 {
    PI * d * d / 4.0
}

/// Variante dos êmbolos em série.
#[derive(Clone, Copy)]
pub enum Chain {
    /// Atuador de n posições: P1..Pn+1, êmbolo k com batente em xMax_k.
    Positions(usize),
    /// Atuador de várias posições com êmbolo livre (C1 atrás, C2 entre os
    /// êmbolos, C3 na frente); `fs4` dá as áreas em vez dos diâmetros.
    Free { fs4: bool },
}

/// Êmbolos em série num tubo: o êmbolo k fica entre a câmara k (atrás) e a
/// k + 1 (na frente), não passa do anterior e para no seu batente; o último
/// leva a haste (área de anel na frente), a carga e o conector M.
pub struct PistonChain {
    pub p_atm: f64,
    pub chain: Chain,
}

impl PistonChain {
    fn n(&self) -> usize {
        match self.chain {
            Chain::Positions(n) => n,
            Chain::Free { .. } => 2,
        }
    }

    /// Índices de (xMax, xStart) do êmbolo k.
    fn stroke_params(&self, k: usize) -> (usize, usize) {
        match self.chain {
            Chain::Positions(_) => (3 + 2 * k, 4 + 2 * k),
            Chain::Free { .. } => {
                if k == 0 {
                    (2, 4)
                } else {
                    (1, 3)
                }
            }
        }
    }

    /// (área do êmbolo, área do anel da haste).
    fn areas(&self, p: &impl Fn(usize) -> f64) -> (f64, f64) {
        match self.chain {
            Chain::Positions(_) => (area(p(1)), area(p(1)) - area(p(2))),
            Chain::Free { fs4: false } => (area(p(5)), area(p(5)) - area(p(6))),
            Chain::Free { fs4: true } => (p(5), p(6)),
        }
        .max_pair()
    }

    /// (massa externa, ângulo) da carga.
    fn load(&self, p: &impl Fn(usize) -> f64) -> (f64, f64) {
        match self.chain {
            Chain::Positions(n) => (p(4 + 2 * n), p(5 + 2 * n)),
            Chain::Free { .. } => (0.0, 0.0),
        }
    }

    fn x_max(&self, p: &impl Fn(usize) -> f64, k: usize) -> f64 {
        p(self.stroke_params(k).0).max(1e-4)
    }

    fn port_m(&self) -> usize {
        self.n() + 1
    }

    fn lam(&self) -> usize {
        2 * self.n()
    }
}

trait MaxPair {
    fn max_pair(self) -> (f64, f64);
}

impl MaxPair for (f64, f64) {
    fn max_pair(self) -> (f64, f64) {
        (self.0.max(1e-8), self.1.max(1e-8))
    }
}

impl Model for PistonChain {
    fn spec(&self) -> Spec {
        let n = self.n();
        let mut s = Spec::new();
        match self.chain {
            Chain::Positions(_) => {
                for k in 1..=n + 1 {
                    s = s.port(format!("P{k}"), Domain::Pneumatic);
                }
            }
            Chain::Free { .. } => {
                s = s.port("C1", Domain::Pneumatic).port("C2", Domain::Pneumatic).port("C3", Domain::Pneumatic);
            }
        }
        s = s.port("M", Domain::Position);
        for k in 1..=n {
            s = s.state(format!("x{k}"), VarKind::Position);
        }
        for k in 1..=n {
            s = s.state(format!("v{k}"), VarKind::Velocity);
        }
        s = s.algebraic("F_M", VarKind::Force).algebraic("F_M1", VarKind::Force).port("M#1", Domain::Position);
        s = s.param("F_Extern", 0.0);
        match self.chain {
            Chain::Positions(_) => {
                s = s.param("d_piston", 0.025).param("d_rod", 0.01);
                let strokes = [0.05, 0.1, 0.15, 0.2, 0.3];
                for k in 1..=n {
                    s = s.param(format!("xMax{k}"), strokes[k - 1]).param(format!("xStart{k}"), 0.0);
                }
                s = s.param("len_damp", 0.01).param("m_ext", 0.0).param("alpha", 0.0);
                for k in 1..n {
                    s = s.output(format!("x{k}"));
                }
                s = s.output("x");
                for k in 1..n {
                    s = s.output(format!("v{k}"));
                }
                s = s.output("v");
                for k in 1..n {
                    s = s.output(format!("PIC_x{k}")).output(format!("PIC_s{k}"));
                }
                s.output(format!("PIC_x{n}"))
            }
            Chain::Free { fs4 } => {
                s = s.param("xMax", 0.2).param("xMax2", 0.1).param("xStart", 0.0).param("xStart1", 0.0);
                s = if fs4 { s.param("A_piston", 3.14e-4).param("A_ring", 2.64e-4) } else { s.param("d_piston", 0.02).param("d_rod", 0.008) };
                s.output("x1").output("v1").output("x").output("v").output("PIC_x1").output("PIC_x")
            }
        }
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let n = self.n();
        let p = |i| e.param(i);
        let (a_p, a_ring) = self.areas(&p);
        let (m_ext, alpha) = self.load(&p);
        let f_ext = p(0);
        let x_max: Vec<f64> = (0..n).map(|k| self.x_max(&p, k)).collect();
        let x: Vec<S> = (0..n).map(|k| e.var(k)).collect();
        let v: Vec<S> = (0..n).map(|k| e.var(n + k)).collect();
        let pr: Vec<S> = (0..=n).map(|j| e.port(j) - self.p_atm).collect();
        let mut force: Vec<S> = (0..n)
            .map(|k| {
                let front = if k + 1 == n { a_ring } else { a_p };
                pr[k] * a_p - pr[k + 1] * front - friction(v[k])
            })
            .collect();
        // Fundo do tubo, contato entre vizinhos e batente de cada êmbolo.
        force[0] += stop(x[0], v[0]);
        for k in 1..n {
            let f = stop(x[k] - x[k - 1], v[k] - v[k - 1]);
            force[k] += f;
            force[k - 1] -= f;
        }
        for k in 0..n {
            let f = stop(-x[k] + x_max[k], -v[k]);
            force[k] -= f;
        }
        let last = n - 1;
        force[last] -= S::cst(f_ext + (m_ext + M_PISTON) * G * alpha.sin());
        for k in 0..n {
            let mass = M_PISTON + if k == last { m_ext.max(0.0) } else { 0.0 };
            e.set_res(k, e.var_dot(k) - v[k]);
            e.set_res(n + k, e.var_dot(n + k) * mass - force[k]);
        }
        // Câmaras: atrás do primeiro, entre vizinhos e na frente do último.
        for j in 0..=n {
            let (a, len, len_dot) = if j == 0 {
                (a_p, x[0], v[0])
            } else if j < n {
                (a_p, x[j] - x[j - 1], v[j] - v[j - 1])
            } else {
                (a_ring, -x[last] + x_max[last], -v[last])
            };
            let m = chamber(a, len, len_dot, e.port(j), e.port_dot(j));
            e.set_flow(j, m);
        }
        let (pm, lam) = (self.port_m(), self.lam());
        e.set_flow(pm, e.var(lam));
        e.set_res(lam, e.port(pm) - x[last]);
        e.set_flow(pm + 1, e.var(lam + 1));
        e.set_res(lam + 1, e.port(pm + 1) - x_max[last]);
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        let n = self.n();
        let mut prev = 0.0;
        for k in 0..n {
            let (im, is) = self.stroke_params(k);
            let x0 = c.param(is).clamp(0.0, c.param(im).max(1e-4)).max(prev);
            c.set_var(k, x0);
            c.set_var(n + k, 0.0);
            prev = x0;
        }
        c.set_var(self.lam(), 0.0);
        c.set_var(self.lam() + 1, 0.0);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let n = self.n();
        let p = |i| v.param(i);
        let total = self.x_max(&p, n - 1);
        let x = |k: usize| v.var(k);
        match self.chain {
            Chain::Positions(_) => {
                let mut i = 0;
                for k in 0..n {
                    out[i] = x(k);
                    i += 1;
                }
                for k in 0..n {
                    out[i] = v.var(n + k);
                    i += 1;
                }
                // PIC_xk: posição do êmbolo k no curso total; PIC_sk: folga até o seguinte.
                for k in 0..n {
                    out[i] = x(k) / total;
                    i += 1;
                    if k + 1 < n {
                        out[i] = (x(k + 1) - x(k)) / total;
                        i += 1;
                    }
                }
            }
            Chain::Free { .. } => {
                out[0] = x(0);
                out[1] = v.var(n);
                out[2] = x(1);
                out[3] = v.var(n + 1);
                out[4] = x(0) / total;
                out[5] = x(1) / total;
            }
        }
    }
}

/// Cilindro telescópico de dois estágios (D127, Modelo proposto): o
/// estágio 1 (êmbolo d_piston1, haste oca d_rod1) leva no seu furo
/// (d_piston2) o estágio 2 (haste d_rod2); os dois com o curso xMax1. A
/// pressão de A age nos dois êmbolos e a de B nos dois anéis; a força útil
/// tem o rendimento eta0 (p0 e v0 ficam sem efeito na pneumática).
pub struct Telescopic {
    pub p_atm: f64,
}

impl Telescopic {
    const M1: f64 = 0.2;
}

impl Model for Telescopic {
    fn spec(&self) -> Spec {
        Spec::new()
            .port("A", Domain::Pneumatic)
            .port("B", Domain::Pneumatic)
            .port("M", Domain::Position)
            .state("x1", VarKind::Position)
            .state("x2", VarKind::Position)
            .state("v1", VarKind::Velocity)
            .state("v2", VarKind::Velocity)
            .algebraic("F_M", VarKind::Force)
            .algebraic("F_M1", VarKind::Force)
            .port("M#1", Domain::Position)
            .param("F_Extern", 0.0)
            .param("d_piston1", 0.045)
            .param("d_rod1", 0.032)
            .param("d_piston2", 0.028)
            .param("d_rod2", 0.015)
            .param("xMax1", 0.3)
            .param("xStart1", 0.0)
            .param("xStart2", 0.0)
            .param("m_ext", 0.0)
            .param("alpha", 0.0)
            .param("p0", 1e7)
            .param("v0", 0.25)
            .param("eta0", 0.95)
            .output("x1")
            .output("x2")
            .output("x")
            .output("v1")
            .output("v2")
            .output("v")
            .output("PIC_x1")
            .output("PIC_x2")
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let p = |i| e.param(i);
        let (ap1, ar1, ap2, ar2) = (area(p(1)), area(p(2)), area(p(3)), area(p(4)));
        let (ring1, ring2) = ((ap1 - ar1).max(1e-8), (ap2 - ar2).max(1e-8));
        let x_max = p(5).max(1e-4);
        let (m_ext, alpha, eta) = (p(8).max(0.0), p(9), p(12).clamp(0.0, 1.0));
        let m2 = M_PISTON + m_ext;
        let (x1, y, v1, vy) = (e.var(0), e.var(1), e.var(2), e.var(3));
        let (pa, pb) = (e.port(0) - self.p_atm, e.port(1) - self.p_atm);
        // Contatos do estágio 2 no estágio 1 (força sobre o estágio 2) e batentes do estágio 1.
        let c2 = stop(y, vy) - stop(-y + x_max, -vy);
        let c1 = stop(x1, v1) - stop(-x1 + x_max, -v1);
        let rel = friction(vy);
        let f2 = (pa * ap2 - pb * ring2) * eta - p(0) - m2 * G * alpha.sin() - rel + c2;
        let f1 = (pa * (ap1 - ap2) - pb * (ring1 - ring2)) * eta - Self::M1 * G * alpha.sin() - friction(v1) + rel - c2 + c1;
        e.set_res(0, e.var_dot(0) - v1);
        e.set_res(1, e.var_dot(1) - vy);
        e.set_res(2, e.var_dot(2) * Self::M1 - f1);
        // Estágio 2 em coordenadas absolutas: m2·(a1 + ay) = f2.
        e.set_res(3, (e.var_dot(2) + e.var_dot(3)) * m2 - f2);
        let len_a = x1 * ap1 + y * ap2;
        let dlen_a = v1 * ap1 + vy * ap2;
        let len_b = (-x1 + x_max) * ring1 + (-y + x_max) * ring2;
        let dlen_b = -(v1 * ring1 + vy * ring2);
        e.set_flow(0, chamber(1.0, len_a, dlen_a, e.port(0), e.port_dot(0)));
        e.set_flow(1, chamber(1.0, len_b, dlen_b, e.port(1), e.port_dot(1)));
        e.set_flow(2, e.var(4));
        e.set_res(4, e.port(2) - (x1 + y));
        e.set_flow(3, e.var(5));
        e.set_res(5, e.port(3) - 2.0 * x_max);
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        let x_max = c.param(5).max(1e-4);
        c.set_var(0, c.param(6).clamp(0.0, x_max));
        c.set_var(1, c.param(7).clamp(0.0, x_max));
        for i in 2..6 {
            c.set_var(i, 0.0);
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let x_max = v.param(5).max(1e-4);
        let (x1, y) = (v.var(0), v.var(1));
        out[0] = x1;
        out[1] = y;
        out[2] = x1 + y;
        out[3] = v.var(2);
        out[4] = v.var(3);
        out[5] = v.var(2) + v.var(3);
        // Desenho: PIC_x1, estágio 1 no seu curso; PIC_x2, ponta da haste no curso total.
        out[6] = x1 / x_max;
        out[7] = (x1 + y) / (2.0 * x_max);
    }
}
