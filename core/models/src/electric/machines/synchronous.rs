//! Motor síncrono trifásico (16.9): modelo dq no referencial do rotor com
//! enrolamento de campo (bornes L–N, referido ao estator pela relação n_f)
//! e amortecedores kd, kq1 e kq2 (transformação de amplitude):
//!
//! ```text
//! ψ_d = L_d·i_d + L_m·(i_fd + i_kd)        ψ_q = L_q·i_q + L_m·(i_kq1 + i_kq2)
//! u_d = R_s·i_d + dψ_d/dt − ω_e·ψ_q        u_q = R_s·i_q + dψ_q/dt + ω_e·ψ_d
//! u_fd = R_fd·i_fd + dψ_fd/dt               0 = R_k·i_k + dψ_k/dt
//! T_e = 3/2·p·(ψ_d·i_q − ψ_q·i_d)
//! ```
//!
//! O estator é ligado internamente em estrela ou triângulo, sem sequência
//! zero. Os valores internos vêm da placa (estimate::synchronous).

use super::estimate::{Synchronous, SynchronousPlate, synchronous};
use super::{OverSpeed, output_power, picture_angle, shaft_flow};
use sf_system::{Domain, Eval, EventCtx, InitCtx, Model, Phase, Scalar, Spec, VarKind, View};

const SQRT3: f64 = 1.732_050_807_568_877_2;

pub struct SynchronousMachine {
    pub ports: &'static [&'static str],
}

pub const SYNCHRONOUS: &[(&str, f64)] = &[
    ("params-calculation", 0.0),
    ("B_m", 0.0019),
    ("C_m", 0.1),
    ("P", 4.0),
    ("J", 0.001),
    ("R_s", 1.0),
    ("L_ls", 0.001),
    ("L_mq", 0.0009),
    ("L_md", 0.0009),
    ("L_lfd", 0.01),
    ("R_kd", 1.0),
    ("L_lkd", 0.0001),
    ("R_kq1", 1.0),
    ("L_lkq1", 0.0001),
    ("R_kq2", 1.0),
    ("L_lkq2", 0.0001),
    ("connectionType", 1.0),
    ("P_out_ref", 300.0),
    ("rpm_ref", 157.07963267948966),
    ("cos_phi_ref", 0.97),
    ("U_a_ref", 400.0),
    ("i_a_ref", 0.66),
    ("freq", 50.0),
    ("U_f_max", 150.0),
    ("i_f_max", 0.95),
    ("IfN_Ifmax", 0.5),
    ("tau_ext", 0.0),
    ("rpm_max", 3141.592653589793),
];

// Variáveis.
const V_D: usize = 0;
const V_Q: usize = 1;
const V_FD: usize = 2;
const V_KD: usize = 3;
const V_KQ1: usize = 4;
const V_KQ2: usize = 5;
const V_THETA: usize = 6;
// Modos: valores estimados.
const M_PP: usize = 0;
const M_RS: usize = 1;
const M_LLS: usize = 2;
const M_LM: usize = 3;
const M_LLFD: usize = 4;
const M_RFD: usize = 5;
const M_NF: usize = 6;
const M_LLK: usize = 7;
const M_RK: usize = 8;
const M_B: usize = 9;
const OVER: OverSpeed = OverSpeed { mode: 10, root: 0 };

fn p(name: &str) -> usize {
    SYNCHRONOUS.iter().position(|(n, _)| *n == name).unwrap_or_else(|| panic!("parâmetro {name}"))
}

impl SynchronousMachine {
    fn port(&self, name: &str) -> usize {
        self.ports.iter().position(|n| *n == name).unwrap_or_else(|| panic!("conector {name}"))
    }

    /// Fluxos (ψ_d, ψ_q) a partir das correntes.
    fn fluxes<S: Scalar>(i: impl Fn(usize) -> S, l_d: f64, l_m: f64) -> (S, S) {
        (i(V_D) * l_d + (i(V_FD) + i(V_KD)) * l_m, i(V_Q) * l_d + (i(V_KQ1) + i(V_KQ2)) * l_m)
    }

    fn te(v: &View<'_>) -> f64 {
        let (l_m, pp) = (v.mode(M_LM), v.mode(M_PP));
        let (psi_d, psi_q) = Self::fluxes(|k| v.var(k), v.mode(M_LLS) + l_m, l_m);
        1.5 * pp * (psi_d * v.var(V_Q) - psi_q * v.var(V_D))
    }
}

impl Model for SynchronousMachine {
    fn spec(&self) -> Spec {
        let mut s = Spec::new();
        for n in self.ports {
            s = s.port(*n, if *n == "MR" { Domain::Rotational } else { Domain::Electric });
        }
        for (n, d) in SYNCHRONOUS {
            s = s.param(*n, *d);
        }
        for n in ["i_d", "i_q", "i_fd", "i_kd", "i_kq1", "i_kq2"] {
            s = s.state(n, VarKind::Current);
        }
        s = s.state("theta", VarKind::Generic);
        for m in ["p", "R_s", "L_ls", "L_m", "L_lfd", "R_fd", "n_f", "L_lk", "R_k", "B_m", "over"] {
            s = s.mode(m);
        }
        s.roots(1).phase(Phase::Electrical).output("PIC_phi").output("rpm").output("P_out").output("T_e")
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        let q = |n: &str| c.param(p(n));
        let delta = q("connectionType").round() == 2.0;
        let plate = SynchronousPlate {
            p_n: q("P_out_ref"),
            w_n: q("rpm_ref"),
            u_phase: if delta { q("U_a_ref") } else { q("U_a_ref") / SQRT3 },
            i_phase: q("i_a_ref"),
            cos_phi: q("cos_phi_ref"),
            f: q("freq"),
            u_f_max: q("U_f_max"),
            i_f_max: q("i_f_max"),
            if_ratio: q("IfN_Ifmax"),
            c_m: q("C_m"),
        };
        let m: Synchronous = synchronous(&plate);
        for (k, v) in [m.pole_pairs, m.r_s, m.l_ls, m.l_m, m.l_lfd, m.r_fd, m.n_f, m.l_lk, m.r_k, m.b_m].into_iter().enumerate() {
            c.set_mode(k, v);
        }
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let mr = self.port("MR");
        let w = e.port(mr);
        let (pp, r_s, l_m) = (e.mode(M_PP), e.mode(M_RS), e.mode(M_LM));
        let l_d = e.mode(M_LLS) + l_m;
        let l_fd = e.mode(M_LLFD) + l_m;
        let l_k = e.mode(M_LLK) + l_m;
        let (r_fd, n_f, r_k) = (e.mode(M_RFD), e.mode(M_NF).max(1e-9), e.mode(M_RK));
        let theta = e.var(V_THETA) * pp;
        let (cs, sn) = (theta.cos(), theta.sin());
        // Estator: tensões αβ dos enrolamentos e correntes dos conectores.
        let (l1, l2, l3) = (self.port("L1"), self.port("L2"), self.port("L3"));
        let (v1, v2, v3) = (e.port(l1), e.port(l2), e.port(l3));
        let delta = e.param(p("connectionType")).round() == 2.0;
        let (u_a, u_b) = if delta {
            let (ua, ub, uc) = (v1 - v2, v2 - v3, v3 - v1);
            ((ua - (ub + uc) * 0.5) * (2.0 / 3.0), (ub - uc) * (1.0 / SQRT3))
        } else {
            ((v1 - (v2 + v3) * 0.5) * (2.0 / 3.0), (v2 - v3) * (1.0 / SQRT3))
        };
        let (i_d, i_q) = (e.var(V_D), e.var(V_Q));
        let i_alpha = i_d * cs - i_q * sn;
        let i_beta = i_d * sn + i_q * cs;
        let (ia, ib, ic) = (i_alpha, i_alpha * -0.5 + i_beta * (0.5 * SQRT3), i_alpha * -0.5 - i_beta * (0.5 * SQRT3));
        let mut flows = vec![S::cst(0.0); self.ports.len()];
        if delta {
            flows[l1] = ia - ic;
            flows[l2] = ib - ia;
            flows[l3] = ic - ib;
        } else {
            flows[l1] = ia;
            flows[l2] = ib;
            flows[l3] = ic;
        }
        let u_d = u_a * cs + u_b * sn;
        let u_q = u_b * cs - u_a * sn;
        // Campo: u_fd' = (2/3)·u_f/n_f; corrente real i_f = i_fd'/n_f.
        let (lf, nf) = (self.port("L"), self.port("N"));
        let u_fd = (e.port(lf) - e.port(nf)) * (2.0 / 3.0 / n_f);
        flows[lf] = e.var(V_FD) * (1.0 / n_f);
        flows[nf] = -e.var(V_FD) * (1.0 / n_f);
        let (psi_d, psi_q) = Self::fluxes(|k| e.var(k), l_d, l_m);
        let (dpsi_d, dpsi_q) = Self::fluxes(|k| e.var_dot(k), l_d, l_m);
        let we = w * pp;
        e.set_res(V_D, dpsi_d - (u_d - i_d * r_s + we * psi_q));
        e.set_res(V_Q, dpsi_q - (u_q - i_q * r_s - we * psi_d));
        let d = |k: usize| e.var_dot(k);
        let dpsi_fd = d(V_FD) * l_fd + (d(V_D) + d(V_KD)) * l_m;
        let dpsi_kd = d(V_KD) * l_k + (d(V_D) + d(V_FD)) * l_m;
        let dpsi_kq1 = d(V_KQ1) * l_k + (d(V_Q) + d(V_KQ2)) * l_m;
        let dpsi_kq2 = d(V_KQ2) * l_k + (d(V_Q) + d(V_KQ1)) * l_m;
        e.set_res(V_FD, dpsi_fd - (u_fd - e.var(V_FD) * r_fd));
        e.set_res(V_KD, dpsi_kd + e.var(V_KD) * r_k);
        e.set_res(V_KQ1, dpsi_kq1 + e.var(V_KQ1) * r_k);
        e.set_res(V_KQ2, dpsi_kq2 + e.var(V_KQ2) * r_k);
        e.set_res(V_THETA, e.var_dot(V_THETA) - w);
        let te = (psi_d * i_q - psi_q * i_d) * (1.5 * pp);
        let (j, c_m, tau) = (e.param(p("J")).max(1e-9), e.param(p("C_m")), e.param(p("tau_ext")));
        flows[mr] = shaft_flow(w, e.port_dot(mr), j, e.mode(M_B), c_m, tau, te);
        for (k, f) in flows.into_iter().enumerate() {
            e.set_flow(k, f);
        }
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        OVER.roots(v.port(self.port("MR")), v.param(p("rpm_max")), g);
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        OVER.event(c.port(self.port("MR")), c.param(p("rpm_max")), c);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let w = v.port(self.port("MR"));
        let te = Self::te(v);
        out.copy_from_slice(&[picture_angle(v, V_THETA), w, output_power(w, te, v.mode(M_B), v.param(p("C_m"))), te]);
    }
}
