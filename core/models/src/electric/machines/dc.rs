//! Máquinas DC e universal (16.9): ímã permanente, excitação independente,
//! shunt, série e universal (com campo interno em série ou com armadura e
//! campo em bornes separados). Os valores internos vêm da placa (estimate);
//! as indutâncias L_a e L_f são dados, exceto no universal, em que a
//! indutância total estimada se divide igualmente, como a resistência.
//! Os bornes M, T e PE não têm função elétrica no modelo (Modelo proposto).

use super::estimate::{dc_permanent_magnet, dc_series, universal};
use super::{OverSpeed, T_MEAN, direction, output_power, picture_angle, shaft_flow};
use sf_system::{Domain, Eval, EventCtx, InitCtx, Model, Phase, Scalar, Spec, VarKind, View};

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum DcKind {
    PermanentMagnet,
    SeparatelyExcited,
    Series,
    Shunt,
    /// Universal com o campo interno em série (LP, LM).
    Universal,
    /// Universal com armadura (A1–A2) e campo (DE1–DE2) em bornes.
    Universal2,
}

pub struct DcMachine {
    pub kind: DcKind,
    pub params: &'static [(&'static str, f64)],
}

pub const DC_PM: &[(&str, f64)] = &[
    ("params-calculation", 0.0),
    ("k", 0.937941),
    ("R_a", 13.0878),
    ("B_m", 0.00117408),
    ("C_m", 0.01),
    ("J", 0.001),
    ("rotationDirection", 2.0),
    ("P_out_ref", 300.0),
    ("rpm_ref", 209.43951023931953),
    ("n0_nN", 1.1),
    ("U_ref", 220.0),
    ("i_ref", 1.8),
    ("tau_ext", 0.0),
    ("rpm_max", 6283.185307179586),
    ("L_a", 0.01),
];
pub const DC_SEPARATE: &[(&str, f64)] = &[
    ("params-calculation", 0.0),
    ("R_f", 13.0878),
    ("R_a", 13.0878),
    ("L_af", 3.12647),
    ("B_m", 0.00117408),
    ("C_m", 0.01),
    ("J", 0.001),
    ("excitation", 2.0),
    ("P_out_ref", 300.0),
    ("rpm_ref", 209.43951023931953),
    ("n0_nN", 1.1),
    ("U_a_ref", 220.0),
    ("i_a_ref", 1.8),
    ("U_f_ref", 220.0),
    ("i_f_ref", 0.3),
    ("tau_ext", 0.0),
    ("rpm_max", 6283.185307179586),
    ("L_a", 0.01),
    ("L_f", 0.01),
];
pub const DC_SERIES: &[(&str, f64)] = &[
    ("params-calculation", 0.0),
    ("R_f", 13.0878),
    ("R_a", 13.0878),
    ("L_af", 3.12647),
    ("B_m", 0.00117408),
    ("C_m", 0.01),
    ("J", 0.001),
    ("rotationDirection", 2.0),
    ("P_out_ref", 300.0),
    ("rpm_ref", 209.43951023931953),
    ("n0_nN", 1.7),
    ("U_a_ref", 220.0),
    ("i_a_ref", 1.9),
    ("tau_ext", 0.0),
    ("rpm_max", 6283.185307179586),
    ("L_a", 0.001),
    ("L_f", 0.001),
];
pub const DC_SHUNT: &[(&str, f64)] = &[
    ("params-calculation", 0.0),
    ("R_f", 733.333),
    ("R_a", 13.0878),
    ("L_af", 3.12647),
    ("B_m", 0.00117408),
    ("C_m", 0.01),
    ("J", 0.001),
    ("rotationDirection", 2.0),
    ("P_out_ref", 300.0),
    ("rpm_ref", 209.43951023931953),
    ("n0_nN", 1.1),
    ("U_a_ref", 220.0),
    ("i_a_ref", 1.8),
    ("U_f_ref", 220.0),
    ("i_f_ref", 0.3),
    ("tau_ext", 0.0),
    ("rpm_max", 3141.592653589793),
    ("L_a", 0.01),
    ("L_f", 0.01),
];
pub const UNIVERSAL: &[(&str, f64)] = &[
    ("params-calculation", 0.0),
    ("R", 13.0878),
    ("L_af", 1.0),
    ("L", 0.1),
    ("B_m", 0.00117408),
    ("C_m", 0.01),
    ("J", 0.001),
    ("voltageType", 1.0),
    ("rotationDirection", 2.0),
    ("P_out_ref", 200.0),
    ("rpm_ref", 314.1592653589793),
    ("UAC_UDC", 1.643),
    ("n0_nN", 1.5),
    ("U_ref", 230.0),
    ("i_ref", 3.0),
    ("freq", 50.0),
    ("tau_ext", 0.0),
    ("rpm_max", 6283.185307179586),
];
pub const UNIVERSAL2: &[(&str, f64)] = &[
    ("params-calculation", 0.0),
    ("R", 13.0878),
    ("L_af", 1.0),
    ("L", 0.1),
    ("B_m", 0.00117408),
    ("C_m", 0.01),
    ("J", 0.001),
    ("voltageType", 1.0),
    ("P_out_ref", 200.0),
    ("rpm_ref", 314.1592653589793),
    ("UAC_UDC", 1.643),
    ("n0_nN", 1.5),
    ("U_ref", 230.0),
    ("i_ref", 3.0),
    ("freq", 50.0),
    ("tau_ext", 0.0),
    ("rpm_max", 6283.185307179586),
];

// Modos: valores internos estimados e o aviso de sobrevelocidade.
/// k (ímã permanente) ou L_af.
const M_K: usize = 0;
const M_RA: usize = 1;
const M_RF: usize = 2;
const M_LA: usize = 3;
const M_LF: usize = 4;
const M_B: usize = 5;
const OVER: OverSpeed = OverSpeed { mode: 6, root: 0 };

/// Indutância mínima dos enrolamentos (mantém as correntes como estados).
const L_MIN: f64 = 1e-6;

impl DcMachine {
    fn ports(&self) -> &'static [&'static str] {
        match self.kind {
            DcKind::PermanentMagnet => &["LP", "LM", "MR", "MRI"],
            DcKind::SeparatelyExcited => &["A1", "A2", "DE1", "DE2", "MR", "M", "T", "PE"],
            DcKind::Universal2 => &["A1", "A2", "DE1", "DE2", "M", "T", "PE", "MR"],
            _ => &["LP", "LM", "MR"],
        }
    }

    fn mr(&self) -> usize {
        self.ports().iter().position(|p| *p == "MR").unwrap_or(2)
    }

    fn p(&self, name: &str) -> usize {
        self.params.iter().position(|(n, _)| *n == name).unwrap_or_else(|| panic!("parâmetro {name}"))
    }

    fn has(&self, name: &str) -> bool {
        self.params.iter().any(|(n, _)| *n == name)
    }

    /// Campo em enrolamento próprio (corrente de campo como estado).
    fn field_winding(&self) -> bool {
        matches!(self.kind, DcKind::SeparatelyExcited | DcKind::Shunt | DcKind::Universal2)
    }

    fn universal(&self) -> bool {
        matches!(self.kind, DcKind::Universal | DcKind::Universal2)
    }

    fn dir(&self, param: impl Fn(usize) -> f64) -> f64 {
        if self.has("rotationDirection") { direction(param(self.p("rotationDirection"))) } else { 1.0 }
    }

    /// Variáveis: correntes, ângulo e rotação média (universal).
    fn var_phi(&self) -> usize {
        if self.field_winding() { 2 } else { 1 }
    }

    /// Torque eletromagnético.
    fn torque<S: Scalar>(&self, i_a: S, i_f: S, k: f64, dir: f64) -> S {
        match self.kind {
            DcKind::PermanentMagnet => i_a * (k * dir),
            DcKind::Series | DcKind::Universal => i_a * i_a * (k * dir),
            _ => i_a * i_f * k,
        }
    }
}

impl Model for DcMachine {
    fn spec(&self) -> Spec {
        let mut s = Spec::new();
        for n in self.ports() {
            let domain = if n.starts_with("MR") { Domain::Rotational } else { Domain::Electric };
            s = s.port(*n, domain);
        }
        for (n, d) in self.params {
            s = s.param(*n, *d);
        }
        s = s.state("i_a", VarKind::Current);
        if self.field_winding() {
            s = s.state("i_f", VarKind::Current);
        }
        s = s.state("phi", VarKind::Generic);
        if self.universal() {
            s = s.state("w_mean", VarKind::AngularSpeed);
        }
        for m in ["k", "R_a", "R_f", "L_a", "L_f", "B_m", "over"] {
            s = s.mode(m);
        }
        s = s.roots(1).phase(Phase::Electrical);
        let outputs: &[&str] = match self.kind {
            DcKind::PermanentMagnet => &["rpm", "P_out", "T_e", "PIC_phi"],
            DcKind::Universal | DcKind::Universal2 => &["PIC_phi", "rpm", "rpm_mean", "P_out", "T_e"],
            _ => &["PIC_phi", "rpm", "P_out", "T_e"],
        };
        outputs.iter().fold(s, |s, o| s.output(*o))
    }

    fn init(&self, c: &mut InitCtx<'_>) {
        let p = |n: &str| c.param(self.p(n));
        let c_m = p("C_m");
        // (k ou L_af, R_a, R_f, L_a, L_f, B_m)
        let values = match self.kind {
            DcKind::PermanentMagnet => {
                let m = dc_permanent_magnet(p("U_ref"), p("i_ref"), p("P_out_ref"), p("rpm_ref"), p("n0_nN"), c_m);
                [m.k, m.r_a, 0.0, p("L_a"), 0.0, m.b_m]
            }
            DcKind::SeparatelyExcited if p("excitation").round() == 1.0 => {
                let m = dc_series(p("U_a_ref"), p("i_a_ref"), p("P_out_ref"), p("rpm_ref"), p("n0_nN"), c_m);
                [m.l_af, 0.5 * m.r, 0.5 * m.r, p("L_a"), p("L_f"), m.b_m]
            }
            DcKind::SeparatelyExcited | DcKind::Shunt => {
                let i_f = p("i_f_ref").max(1e-9);
                let m = dc_permanent_magnet(p("U_a_ref"), p("i_a_ref"), p("P_out_ref"), p("rpm_ref"), p("n0_nN"), c_m);
                [m.k / i_f, m.r_a, p("U_f_ref") / i_f, p("L_a"), p("L_f"), m.b_m]
            }
            DcKind::Series => {
                let m = dc_series(p("U_a_ref"), p("i_a_ref"), p("P_out_ref"), p("rpm_ref"), p("n0_nN"), c_m);
                [m.l_af, 0.5 * m.r, 0.5 * m.r, p("L_a"), p("L_f"), m.b_m]
            }
            DcKind::Universal | DcKind::Universal2 => {
                let ac = p("voltageType").round() != 2.0;
                let (m, l) = universal(p("U_ref"), ac, p("i_ref"), p("P_out_ref"), p("rpm_ref"), p("n0_nN"), p("UAC_UDC"), p("freq"), c_m);
                [m.l_af, 0.5 * m.r, 0.5 * m.r, 0.5 * l, 0.5 * l, m.b_m]
            }
        };
        for (k, v) in values.into_iter().enumerate() {
            c.set_mode(k, v);
        }
    }

    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>) {
        let mr = self.mr();
        let w = e.port(mr);
        let dir = self.dir(|k| e.param(k));
        let (k, r_a, r_f, b_m) = (e.mode(M_K), e.mode(M_RA), e.mode(M_RF), e.mode(M_B));
        let (l_a, l_f) = (e.mode(M_LA).max(L_MIN), e.mode(M_LF).max(L_MIN));
        let i_a = e.var(0);
        let mut flows = vec![S::cst(0.0); self.ports().len()];
        let i_f = if self.field_winding() {
            let i_f = e.var(1);
            let (u_a, u_f) = match self.kind {
                DcKind::Shunt => (e.port(0) - e.port(1), e.port(0) - e.port(1)),
                _ => (e.port(0) - e.port(1), e.port(2) - e.port(3)),
            };
            e.set_res(0, e.var_dot(0) * l_a - (u_a - i_a * r_a - i_f * w * k));
            e.set_res(1, e.var_dot(1) * l_f - (u_f - i_f * r_f));
            if self.kind == DcKind::Shunt {
                flows[0] = i_a + i_f;
                flows[1] = -(i_a + i_f);
            } else {
                flows[0] = i_a;
                flows[1] = -i_a;
                flows[2] = i_f;
                flows[3] = -i_f;
            }
            i_f
        } else {
            let u = e.port(0) - e.port(1);
            let (l, r) = match self.kind {
                DcKind::PermanentMagnet => (l_a, r_a),
                _ => (l_a + l_f, r_a + r_f),
            };
            let emf = match self.kind {
                DcKind::PermanentMagnet => w * (k * dir),
                _ => i_a * w * (k * dir),
            };
            e.set_res(0, e.var_dot(0) * l - (u - i_a * r - emf));
            flows[0] = i_a;
            flows[1] = -i_a;
            S::cst(0.0)
        };
        let te = self.torque(i_a, i_f, k, dir);
        let phi = self.var_phi();
        e.set_res(phi, e.var_dot(phi) - w);
        if self.universal() {
            e.set_res(phi + 1, e.var_dot(phi + 1) * T_MEAN - (w - e.var(phi + 1)));
        }
        let (j, c_m, tau) = (e.param(self.p("J")).max(1e-9), e.param(self.p("C_m")), e.param(self.p("tau_ext")));
        // MRI (ímã) é a outra ponta do mesmo eixo: ponte ideal com MR no registro.
        flows[mr] = shaft_flow(w, e.port_dot(mr), j, b_m, c_m, tau, te);
        for (n, f) in flows.into_iter().enumerate() {
            e.set_flow(n, f);
        }
    }

    fn roots(&self, v: &View<'_>, g: &mut [f64]) {
        OVER.roots(v.port(self.mr()), v.param(self.p("rpm_max")), g);
    }

    fn event(&self, _phase: Phase, c: &mut EventCtx<'_>) {
        OVER.event(c.port(self.mr()), c.param(self.p("rpm_max")), c);
    }

    fn outputs(&self, v: &View<'_>, out: &mut [f64]) {
        let w = v.port(self.mr());
        let i_f = if self.field_winding() { v.var(1) } else { 0.0 };
        let te = self.torque(v.var(0), i_f, v.mode(M_K), self.dir(|k| v.param(k)));
        let p_out = output_power(w, te, v.mode(M_B), v.param(self.p("C_m")));
        let phi = picture_angle(v, self.var_phi());
        match self.kind {
            DcKind::PermanentMagnet => out.copy_from_slice(&[w, p_out, te, phi]),
            DcKind::Universal | DcKind::Universal2 => out.copy_from_slice(&[phi, w, v.var(self.var_phi() + 1), p_out, te]),
            _ => out.copy_from_slice(&[phi, w, p_out, te]),
        }
    }
}
