//! Máquinas de indução (16.9): trifásica de gaiola (ligação interna em
//! estrela ou triângulo, ou bornes dos enrolamentos), bifásica e motor de
//! capacitor. Modelo em coordenadas αβ do estator (transformação de
//! amplitude):
//!
//! ```text
//! u_s = R_s·i_s + L_s·di_s/dt + L_m·di_r/dt
//! 0   = R_r·i_r + L_r·di_r/dt + L_m·di_s/dt − j·p·ω·(L_r·i_r + L_m·i_s)
//! T_e = k·p·L_m·(i_sβ·i_rα − i_sα·i_rβ)      k = 3/2 (trifásica), 1 (bifásica)
//! ```
//!
//! com `L_s = L_ls + L_m` e `L_r = L_lr + L_m` (L_m é o `L_ms` do Anexo A).
//! Nas ligações internas a sequência zero não circula; nos bornes cada
//! enrolamento tem a própria corrente e 1 MΩ de isolação em paralelo
//! (Modelo proposto, mantém o sistema de índice 1 em qualquer fiação).
//!
//! Motor de capacitor: enrolamento principal α entre L e N; auxiliar β em
//! série com o capacitor de serviço C_B, em paralelo com o de partida C_A
//! pela chave centrífuga, que abre com |ω| ≥ rpm_on e fecha com |ω| abaixo
//! de 80 % disso (Modelo proposto). Enrolamentos iguais (Modelo proposto).

use super::estimate::{InductionPlate, induction};
use super::{OverSpeed, T_MEAN, direction, output_power, picture_angle, shaft_flow};
use crate::electric::{G_OPEN, flag, switch_g};
use sf_system::{Domain, Eval, EventCtx, InitCtx, Model, Phase, Scalar, Spec, VarKind, View};
use std::f64::consts::SQRT_2;

const SQRT3: f64 = 1.732_050_807_568_877_2;
/// Isolação dos enrolamentos em bornes (Modelo proposto).
const R_ISO: f64 = 1e6;
/// Chave centrífuga: fecha de novo abaixo desta fração de rpm_on.
const RECLOSE: f64 = 0.8;

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum InductionKind {
    /// Trifásica de gaiola; `board`: bornes U1…W2 dos enrolamentos.
    ThreePhase {
        board: bool,
    },
    TwoPhase,
    /// Motor de capacitor; `board`: bornes dos enrolamentos e dos capacitores.
    Capacitor {
        board: bool,
    },
}

pub struct InductionMachine {
    pub kind: InductionKind,
    pub ports: &'static [&'static str],
    pub params: &'static [(&'static str, f64)],
}

pub const THREE_PHASE: &[(&str, f64)] = &[
    ("params-calculation", 0.0),
    ("B_m", 0.0019),
    ("C_m", 0.1),
    ("J", 0.001),
    ("R_s", 9.4),
    ("R_r", 7.1),
    ("L_ls", 0.032),
    ("L_lr", 0.032),
    ("L_ms", 0.37),
    ("P", 2.0),
    ("connectionType", 2.0),
    ("P_out_ref", 250.0),
    ("rpm_ref", 141.3716694115407),
    ("cos_phi_ref", 0.78),
    ("U_ref", 400.0),
    ("i_ref", 0.77),
    ("freq", 50.0),
    ("T0_TN", 1.35),
    ("TB_TN", 1.58),
    ("tau_ext", 0.0),
    ("rpm_max", 3141.592653589793),
];
pub const TWO_PHASE: &[(&str, f64)] = &[
    ("tau_ext", 0.0),
    ("rpm_max", 3141.592653589793),
    ("R_s", 1.2),
    ("R_r", 1.5),
    ("L_ls", 0.02),
    ("L_lr", 0.02),
    ("L_ms", 0.16),
    ("P", 4.0),
    ("J", 0.005),
    ("B_m", 0.0001),
    ("C_m", 0.01),
];
pub const CAPACITOR: &[(&str, f64)] = &[
    ("params-calculation", 0.0),
    ("B_m", 0.0019),
    ("C_m", 0.1),
    ("J", 0.01),
    ("P", 4.0),
    ("R_s", 1.0),
    ("R_r", 23.0513),
    ("L_ms", 0.495508),
    ("L_ls", 0.01),
    ("L_lr", 0.01),
    ("rotationDirection", 2.0),
    ("P_out_ref", 250.0),
    ("rpm_ref", 146.60765716752368),
    ("U_ref", 230.0),
    ("freq", 50.0),
    ("i_ref", 1.86),
    ("tau_ext", 0.0),
    ("rpm_on", 104.71975511965977),
    ("rpm_max", 3141.592653589793),
    ("C_A", 25e-6),
    ("C_B", 10e-6),
];
pub const CAPACITOR2: &[(&str, f64)] = &[
    ("params-calculation", 0.0),
    ("B_m", 0.0019),
    ("C_m", 0.1),
    ("J", 0.01),
    ("P", 4.0),
    ("R_s", 1.0),
    ("R_r", 23.0513),
    ("L_ms", 0.495508),
    ("L_ls", 0.01),
    ("L_lr", 0.01),
    ("P_out_ref", 250.0),
    ("rpm_ref", 146.60765716752368),
    ("U_ref", 230.0),
    ("freq", 50.0),
    ("i_ref", 1.86),
    ("tau_ext", 0.0),
    ("rpm_on", 104.71975511965977),
    ("rpm_max", 3141.592653589793),
    ("C_A", 25e-6),
    ("C_B", 10e-6),
];

// Modos: valores internos e estados discretos.
const M_RS: usize = 0;
const M_RR: usize = 1;
const M_LLS: usize = 2;
const M_LLR: usize = 3;
const M_LM: usize = 4;
const M_B: usize = 5;
const M_PP: usize = 6;
const OVER: OverSpeed = OverSpeed { mode: 7, root: 0 };
/// Chave centrífuga fechada (motor de capacitor).
const M_SWITCH: usize = 8;

impl InductionMachine {
    fn p(&self, name: &str) -> usize {
        self.params.iter().position(|(n, _)| *n == name).unwrap_or_else(|| panic!("parâmetro {name}"))
    }

    fn port(&self, name: &str) -> usize {
        self.ports.iter().position(|n| *n == name).unwrap_or_else(|| panic!("conector {name}"))
    }

    fn mr(&self) -> usize {
        self.port("MR")
    }

    fn capacitor(&self) -> bool {
        matches!(self.kind, InductionKind::Capacitor { .. })
    }

    /// Correntes de estator como estados: αβ (2) ou dos três enrolamentos (3).
    fn stator_states(&self) -> usize {
        if self.kind == (InductionKind::ThreePhase { board: true }) { 3 } else { 2 }
    }

    /// Índices das variáveis: estator, rotor (2), ângulo, depois média e capacitores.
    fn v_rotor(&self) -> usize {
        self.stator_states()
    }

    fn v_phi(&self) -> usize {
        self.stator_states() + 2
    }

    fn torque_factor(&self) -> f64 {
        if matches!(self.kind, InductionKind::ThreePhase { .. }) { 1.5 } else { 1.0 }
    }

    /// Correntes αβ do estator.
    fn stator<S: Scalar>(&self, var: impl Fn(usize) -> S) -> (S, S) {
        if self.stator_states() == 3 {
            let (a, b, c) = (var(0), var(1), var(2));
            ((a - (b + c) * 0.5) * (2.0 / 3.0), (b - c) * (1.0 / SQRT3))
        } else {
            (var(0), var(1))
        }
    }

    fn te(&self, v: &View<'_>) -> f64 {
        let (i_a, i_b) = self.stator(|k| v.var(k));
        let r = self.v_rotor();
        self.torque_factor() * v.mode(M_PP) * v.mode(M_LM) * (i_b * v.var(r) - i_a * v.var(r + 1))
    }
}

impl Model for InductionMachine {
    fn spec(&self) -> Spec {
        let mut s = Spec::new();
        for n in self.ports {
            s = s.port(*n, if *n == "MR" { Domain::Rotational } else { Domain::Electric });
        }
        for (n, d) in self.params {
            s = s.param(*n, *d);
        }
        if self.stator_states() == 3 {
            s = s.state("i_a", VarKind::Current).state("i_b", VarKind::Current).state("i_c", VarKind::Current);
        } else {
            s = s.state("i_alpha", VarKind::Current).state("i_beta", VarKind::Current);
        }
        s = s.state("i_ralpha", VarKind::Current).state("i_rbeta", VarKind::Current).state("phi", VarKind::Generic);
        if self.capacitor() {
            s = s.state("w_mean", VarKind::AngularSpeed).state("u_CA", VarKind::Potential);
            if self.kind == (InductionKind::Capacitor { board: false }) {
                s = s.state("u_CB", VarKind::Potential);
            }
        }
        for m in ["R_s", "R_r", "L_ls", "L_lr", "L_m", "B_m", "p", "over", "switch"] {
            s = s.mode(m);
        }
        s = s.roots(if self.capacitor() { 3 } else { 1 }).phase(Phase::Electrical);
        let outputs: &[&str] = match self.kind {
            InductionKind::ThreePhase { .. } => &["PIC_phi", "rpm", "P_out", "T_e"],
            InductionKind::TwoPhase => &["PIC_phi", "rpm", "T_e"],
            InductionKind::Capacitor { .. } => &["PIC_phi", "rpm", "rpm_mean", "P_out", "T_e", "mode", "C"],
        };
        outputs.iter().fold(s, |s, o| s.output(*o))
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        let p = |n: &str| c.param(self.p(n));
        let (circuit, pole_pairs, w_e) = match self.kind {
            InductionKind::TwoPhase => {
                let values = [p("R_s"), p("R_r"), p("L_ls"), p("L_lr"), p("L_ms"), p("B_m"), (0.5 * p("P")).round().max(1.0)];
                for (k, v) in values.into_iter().enumerate() {
                    c.set_mode(k, v);
                }
                return;
            }
            InductionKind::ThreePhase { .. } => {
                let delta = p("connectionType").round() == 2.0;
                let plate = InductionPlate {
                    p_n: p("P_out_ref"),
                    w_n: p("rpm_ref"),
                    u_phase: if delta { p("U_ref") } else { p("U_ref") / SQRT3 },
                    i_phase: if delta { p("i_ref") / SQRT3 } else { p("i_ref") },
                    f: p("freq"),
                    c_m: p("C_m"),
                    phases: 3.0,
                    cos_phi: Some(p("cos_phi_ref")),
                    t0_tn: Some(p("T0_TN")),
                    tb_tn: Some(p("TB_TN")),
                };
                let (circuit, pp) = induction(&plate);
                (circuit, pp, 2.0 * std::f64::consts::PI * plate.f)
            }
            InductionKind::Capacitor { .. } => {
                let plate = InductionPlate {
                    p_n: p("P_out_ref"),
                    w_n: p("rpm_ref"),
                    u_phase: p("U_ref"),
                    i_phase: p("i_ref") / SQRT_2,
                    f: p("freq"),
                    c_m: p("C_m"),
                    phases: 2.0,
                    cos_phi: None,
                    t0_tn: None,
                    tb_tn: None,
                };
                let (circuit, pp) = induction(&plate);
                (circuit, pp, 2.0 * std::f64::consts::PI * plate.f)
            }
        };
        c.set_mode(M_RS, circuit.r_s);
        c.set_mode(M_RR, circuit.r_r);
        c.set_mode(M_LLS, circuit.x_l / w_e);
        c.set_mode(M_LLR, circuit.x_l / w_e);
        c.set_mode(M_LM, circuit.x_m / w_e);
        c.set_mode(M_B, circuit.b_m);
        c.set_mode(M_PP, pole_pairs);
        c.set_mode(M_SWITCH, 1.0);
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let mr = self.mr();
        let w = e.port(mr);
        let (r_s, r_r, l_m, pp) = (e.mode(M_RS), e.mode(M_RR), e.mode(M_LM), e.mode(M_PP));
        let (l_s, l_r) = (e.mode(M_LLS) + l_m, e.mode(M_LLR) + l_m);
        let n = self.ports.len();
        let mut flows = vec![S::cst(0.0); n];
        let v = |name: &str| e.port(self.port(name));
        // Tensões αβ(0) dos enrolamentos e correntes dos conectores.
        let (i_a, i_b) = self.stator(|k| e.var(k));
        let (di_a, di_b) = self.stator(|k| e.var_dot(k));
        let (u_a, u_b) = match self.kind {
            InductionKind::ThreePhase { board: false } => {
                let (v1, v2, v3) = (v("L1"), v("L2"), v("L3"));
                let (ia, ib, ic) = (i_a, i_a * -0.5 + i_b * (0.5 * SQRT3), i_a * -0.5 - i_b * (0.5 * SQRT3));
                let delta = e.param(self.p("connectionType")).round() == 2.0;
                let (l1, l2, l3) = (self.port("L1"), self.port("L2"), self.port("L3"));
                if delta {
                    let (ua, ub, uc) = (v1 - v2, v2 - v3, v3 - v1);
                    flows[l1] = ia - ic;
                    flows[l2] = ib - ia;
                    flows[l3] = ic - ib;
                    ((ua - (ub + uc) * 0.5) * (2.0 / 3.0), (ub - uc) * (1.0 / SQRT3))
                } else {
                    flows[l1] = ia;
                    flows[l2] = ib;
                    flows[l3] = ic;
                    ((v1 - (v2 + v3) * 0.5) * (2.0 / 3.0), (v2 - v3) * (1.0 / SQRT3))
                }
            }
            InductionKind::ThreePhase { board: true } => {
                let mut u = [S::cst(0.0); 3];
                for (k, (a, b)) in [("U1", "U2"), ("V1", "V2"), ("W1", "W2")].into_iter().enumerate() {
                    u[k] = v(a) - v(b);
                    let i = e.var(k) + u[k] * (1.0 / R_ISO);
                    flows[self.port(a)] = i;
                    flows[self.port(b)] = -i;
                }
                // Sequência zero: u0 = R_s·i0 + L_ls·di0/dt.
                let i0 = (e.var(0) + e.var(1) + e.var(2)) * (1.0 / 3.0);
                let di0 = (e.var_dot(0) + e.var_dot(1) + e.var_dot(2)) * (1.0 / 3.0);
                e.set_res(2, di0 * e.mode(M_LLS) - ((u[0] + u[1] + u[2]) * (1.0 / 3.0) - i0 * r_s));
                ((u[0] - (u[1] + u[2]) * 0.5) * (2.0 / 3.0), (u[1] - u[2]) * (1.0 / SQRT3))
            }
            InductionKind::TwoPhase => {
                let (l1, l2, nn) = (self.port("L1"), self.port("L2"), self.port("N"));
                flows[l1] = i_a;
                flows[l2] = i_b;
                flows[nn] = -(i_a + i_b);
                (v("L1") - v("N"), v("L2") - v("N"))
            }
            InductionKind::Capacitor { board } => {
                // O auxiliar adiantado gira o campo de β para α: invertido, a direita é positiva.
                let dir =
                    if self.params.iter().any(|(n, _)| *n == "rotationDirection") { -direction(e.param(self.p("rotationDirection"))) } else { -1.0 };
                let g = if e.mode(M_SWITCH) != 0.0 { switch_g(true) } else { G_OPEN };
                let (c_a, c_b) = (e.param(self.p("C_A")).max(1e-12), e.param(self.p("C_B")).max(1e-12));
                let m = self.v_phi() + 1;
                let u_ca = e.var(m + 1);
                if board {
                    let u_main = v("U1") - v("U2");
                    let u_aux = v("Z1") - v("Z2");
                    let i_main = i_a + u_main * (1.0 / R_ISO);
                    let i_aux = i_b + u_aux * (1.0 / R_ISO);
                    let (u1, u2, z1, z2) = (self.port("U1"), self.port("U2"), self.port("Z1"), self.port("Z2"));
                    flows[u1] = i_main;
                    flows[u2] = -i_main;
                    flows[z1] = i_aux;
                    flows[z2] = -i_aux;
                    let (ca1, ca2, cb1, cb2) = (self.port("CA1"), self.port("CA2"), self.port("CB1"), self.port("CB2"));
                    let i_ca = (e.port(ca1) - e.port(ca2) - u_ca) * g;
                    flows[ca1] = i_ca;
                    flows[ca2] = -i_ca;
                    e.set_res(m + 1, e.var_dot(m + 1) * c_a - i_ca);
                    let i_cb = (e.port_dot(cb1) - e.port_dot(cb2)) * c_b;
                    flows[cb1] = i_cb;
                    flows[cb2] = -i_cb;
                    (u_main, u_aux)
                } else {
                    // Auxiliar: L → capacitores (u_CB) → enrolamento β → N.
                    let u_cb = e.var(m + 2);
                    let u = v("L") - v("N");
                    let i_ca = (u_cb - u_ca) * g;
                    e.set_res(m + 1, e.var_dot(m + 1) * c_a - i_ca);
                    e.set_res(m + 2, e.var_dot(m + 2) * c_b + i_ca - i_b * dir);
                    let (l, nn) = (self.port("L"), self.port("N"));
                    flows[l] = i_a + i_b * dir;
                    flows[nn] = -(i_a + i_b * dir);
                    (u, (u - u_cb) * dir)
                }
            }
        };
        // Estator αβ.
        let r = self.v_rotor();
        let (i_ra, i_rb) = (e.var(r), e.var(r + 1));
        let (di_ra, di_rb) = (e.var_dot(r), e.var_dot(r + 1));
        e.set_res(0, di_a * l_s + di_ra * l_m - (u_a - i_a * r_s));
        e.set_res(1, di_b * l_s + di_rb * l_m - (u_b - i_b * r_s));
        // Rotor de gaiola.
        let wp = w * pp;
        e.set_res(r, di_ra * l_r + di_a * l_m + i_ra * r_r + wp * (i_rb * l_r + i_b * l_m));
        e.set_res(r + 1, di_rb * l_r + di_b * l_m + i_rb * r_r - wp * (i_ra * l_r + i_a * l_m));
        let te = (i_b * i_ra - i_a * i_rb) * (self.torque_factor() * pp * l_m);
        let phi = self.v_phi();
        e.set_res(phi, e.var_dot(phi) - w);
        if self.capacitor() {
            e.set_res(phi + 1, e.var_dot(phi + 1) * T_MEAN - (w - e.var(phi + 1)));
        }
        let (j, c_m, tau) = (e.param(self.p("J")).max(1e-9), e.param(self.p("C_m")), e.param(self.p("tau_ext")));
        flows[mr] = shaft_flow(w, e.port_dot(mr), j, e.mode(M_B), c_m, tau, te);
        for (k, f) in flows.into_iter().enumerate() {
            e.set_flow(k, f);
        }
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        let w = v.port(self.mr());
        OVER.roots(w, v.param(self.p("rpm_max")), g);
        if self.capacitor() {
            let on = v.param(self.p("rpm_on"));
            g[1] = w.abs() - on;
            g[2] = w.abs() - RECLOSE * on;
        }
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        let w = c.port(self.mr());
        OVER.event(w, c.param(self.p("rpm_max")), c);
        if self.capacitor() {
            let on = c.param(self.p("rpm_on"));
            let closed = c.mode(M_SWITCH) != 0.0;
            let now = if closed { w.abs() < on } else { w.abs() < RECLOSE * on };
            if now != closed {
                c.set_mode(M_SWITCH, flag(now));
                c.state_changed();
            }
        }
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let w = v.port(self.mr());
        let te = self.te(v);
        let phi = picture_angle(v, self.v_phi());
        let p_out = output_power(w, te, v.mode(M_B), v.param(self.p("C_m")));
        match self.kind {
            InductionKind::ThreePhase { .. } => out.copy_from_slice(&[phi, w, p_out, te]),
            InductionKind::TwoPhase => out.copy_from_slice(&[phi, w, te]),
            InductionKind::Capacitor { .. } => {
                let closed = v.mode(M_SWITCH);
                let cap = v.param(self.p("C_B")) + closed * v.param(self.p("C_A"));
                out.copy_from_slice(&[phi, w, v.var(self.v_phi() + 1), p_out, te, closed, cap]);
            }
        }
    }
}
