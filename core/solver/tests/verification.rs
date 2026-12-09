//! Verificação do integrador com problemas de solução conhecida (18.2 a 18.4).

use sf_solver::{Dae, InitMethod, Integrator, JacobianKind, Options, Pattern, StepResult, VarInfo};

type ResFn = Box<dyn Fn(f64, &[f64], &[f64], &mut [f64])>;
type RootFn = Box<dyn Fn(f64, &[f64], &mut [f64])>;

/// DAE de teste com jacobiano denso por diferenças finitas.
struct TestDae {
    vars: Vec<VarInfo>,
    pattern: Pattern,
    f: ResFn,
    g: Option<(usize, RootFn)>,
    r0: Vec<f64>,
    r1: Vec<f64>,
}

impl TestDae {
    fn new(vars: Vec<VarInfo>, f: impl Fn(f64, &[f64], &[f64], &mut [f64]) + 'static) -> Self {
        let n = vars.len();
        Self { vars, pattern: Pattern::dense(n), f: Box::new(f), g: None, r0: vec![0.0; n], r1: vec![0.0; n] }
    }

    fn with_roots(mut self, n: usize, g: impl Fn(f64, &[f64], &mut [f64]) + 'static) -> Self {
        self.g = Some((n, Box::new(g)));
        self
    }
}

impl Dae for TestDae {
    fn size(&self) -> usize {
        self.vars.len()
    }

    fn vars(&self) -> &[VarInfo] {
        &self.vars
    }

    fn pattern(&self) -> &Pattern {
        &self.pattern
    }

    fn residual(&mut self, t: f64, z: &[f64], zd: &[f64], res: &mut [f64]) {
        (self.f)(t, z, zd, res);
    }

    fn jacobian(&mut self, t: f64, z: &[f64], zd: &[f64], kind: JacobianKind, values: &mut [f64]) {
        let n = self.vars.len();
        (self.f)(t, z, zd, &mut self.r0);
        let (mut zp, mut zdp) = (z.to_vec(), zd.to_vec());
        for j in 0..n {
            let (a, b) = match kind {
                JacobianKind::Step { c } => (1.0, c),
                JacobianKind::Init if self.vars[j].differential => (0.0, 1.0),
                JacobianKind::Init => (1.0, 0.0),
            };
            let h = 1e-7 * (1.0 + z[j].abs()).max(zd[j].abs() * 1e-3);
            zp[j] = z[j] + a * h;
            zdp[j] = zd[j] + b * h;
            (self.f)(t, &zp, &zdp, &mut self.r1);
            for i in 0..n {
                values[self.pattern.position(i, j).unwrap()] = (self.r1[i] - self.r0[i]) / h;
            }
            zp[j] = z[j];
            zdp[j] = zd[j];
        }
    }

    fn root_count(&self) -> usize {
        self.g.as_ref().map_or(0, |g| g.0)
    }

    fn roots(&mut self, t: f64, z: &[f64], _zd: &[f64], g: &mut [f64]) {
        if let Some((_, f)) = &self.g {
            f(t, z, g);
        }
    }
}

fn state(atol: f64) -> VarInfo {
    VarInfo { differential: true, atol }
}

fn algebraic(atol: f64) -> VarInfo {
    VarInfo { differential: false, atol }
}

fn opts() -> Options {
    Options { h_max: 0.1, ..Options::verification() }
}

struct Run {
    z: Vec<f64>,
    max_order: usize,
    integ: Integrator,
}

/// Estado consistente em t = 0 e integração até `t_end` sem eventos.
fn run(dae: &mut TestDae, o: Options, z0: &[f64], t_end: f64) -> Run {
    let mut integ = Integrator::new(dae, o).unwrap();
    let (mut z, mut zd) = (z0.to_vec(), vec![0.0; z0.len()]);
    integ.consistent_init(dae, 0.0, &mut z, &mut zd).unwrap();
    integ.restart(dae, 0.0, &z, &zd);
    let mut max_order = 1;
    loop {
        match integ.step(dae, t_end).unwrap() {
            StepResult::ReachedStop => break,
            StepResult::Advanced => max_order = max_order.max(integ.order()),
            r => panic!("{r:?}"),
        }
    }
    Run { z: integ.state().0.to_vec(), max_order, integ }
}

#[test]
fn decaimento_exponencial() {
    let mut dae = TestDae::new(vec![state(1e-10)], |_, z, zd, r| r[0] = zd[0] + z[0]);
    let r = run(&mut dae, opts(), &[1.0], 1.0);
    assert!((r.z[0] - (-1.0f64).exp()).abs() < 1e-7, "{}", r.z[0]);
    assert!(r.max_order >= 3, "ordem máxima {}", r.max_order);
    assert_eq!(r.integ.time(), 1.0);
}

#[test]
fn oscilador_harmonico_em_um_periodo() {
    let mut dae = TestDae::new(vec![state(1e-10), state(1e-10)], |_, z, zd, r| {
        r[0] = zd[0] - z[1];
        r[1] = zd[1] + z[0];
    });
    let period = 2.0 * std::f64::consts::PI;
    let r = run(&mut dae, opts(), &[1.0, 0.0], period);
    assert!((r.z[0] - 1.0).abs() < 1e-5 && r.z[1].abs() < 1e-5, "{:?}", r.z);
    assert!(r.max_order >= 4, "ordem máxima {}", r.max_order);
}

#[test]
fn dae_de_indice_1_com_algebrica_inconsistente() {
    // y' = −2y + w, 0 = w − y  =>  y = w = e^(−t).
    let mut dae = TestDae::new(vec![state(1e-10), algebraic(1e-10)], |_, z, zd, r| {
        r[0] = zd[0] + 2.0 * z[0] - z[1];
        r[1] = z[1] - z[0];
    });
    let mut integ = Integrator::new(&dae, opts()).unwrap();
    let (mut z, mut zd) = (vec![1.0, 0.0], vec![0.0, 0.0]);
    assert_eq!(integ.consistent_init(&mut dae, 0.0, &mut z, &mut zd).unwrap(), InitMethod::Newton);
    assert!((z[1] - 1.0).abs() < 1e-12 && (zd[0] + 1.0).abs() < 1e-9, "{z:?} {zd:?}");
    let r = run(&mut dae, opts(), &[1.0, 0.0], 1.0);
    let e = (-1.0f64).exp();
    assert!((r.z[0] - e).abs() < 1e-7 && (r.z[1] - e).abs() < 1e-7, "{:?}", r.z);
}

#[test]
fn estado_inicial_com_algebrica_nao_linear() {
    // 0 = w³ + w − 2y, com y = 1 fixo: w = 1 a partir de w = 5.
    let mut dae = TestDae::new(vec![state(1e-10), algebraic(1e-10)], |_, z, zd, r| {
        r[0] = zd[0] + z[0];
        r[1] = z[1].powi(3) + z[1] - 2.0 * z[0];
    });
    let mut integ = Integrator::new(&dae, opts()).unwrap();
    let (mut z, mut zd) = (vec![1.0, 5.0], vec![0.0, 0.0]);
    integ.consistent_init(&mut dae, 0.0, &mut z, &mut zd).unwrap();
    assert_eq!(z[0], 1.0, "o estado fica fixo");
    assert!((z[1] - 1.0).abs() < 1e-9, "{z:?}");
}

#[test]
fn robertson_rigido_ate_40_s() {
    let mut dae = TestDae::new(vec![state(1e-10), state(1e-14), algebraic(1e-10)], |_, z, zd, r| {
        r[0] = zd[0] + 0.04 * z[0] - 1e4 * z[1] * z[2];
        r[1] = zd[1] - 0.04 * z[0] + 1e4 * z[1] * z[2] + 3e7 * z[1] * z[1];
        r[2] = z[0] + z[1] + z[2] - 1.0;
    });
    let o = Options { h_max: 1.0, ..Options::verification() };
    let r = run(&mut dae, o, &[1.0, 0.0, 0.0], 40.0);
    let rel = |a: f64, b: f64| ((a - b) / b).abs();
    assert!(rel(r.z[0], 0.7158270687) < 1e-5, "{:?}", r.z);
    assert!(rel(r.z[1], 9.185534765e-06) < 1e-4, "{:?}", r.z);
    assert!(rel(r.z[2], 0.2841637457) < 1e-5, "{:?}", r.z);
    assert!(r.integ.stats().steps < 2000, "{:?}", r.integ.stats());
}

#[test]
fn cruzamento_de_zero_na_queda_livre() {
    // x' = v, v' = −g, x(0) = 10 m: x = 0 em √(2h/g).
    let mut dae = TestDae::new(vec![state(1e-10), state(1e-10)], |_, z, zd, r| {
        r[0] = zd[0] - z[1];
        r[1] = zd[1] + 9.81;
    })
    .with_roots(1, |_, z, g| g[0] = z[0]);
    let mut integ = Integrator::new(&dae, opts()).unwrap();
    let (mut z, mut zd) = (vec![10.0, 0.0], vec![0.0, 0.0]);
    integ.consistent_init(&mut dae, 0.0, &mut z, &mut zd).unwrap();
    integ.restart(&mut dae, 0.0, &z, &zd);
    let expected = (2.0 * 10.0 / 9.81f64).sqrt();
    loop {
        match integ.step(&mut dae, 10.0).unwrap() {
            StepResult::Advanced => {}
            StepResult::Root { t, roots } => {
                assert_eq!(roots, vec![0]);
                // O instante herda o erro global da trajetória (rtol 1e-8)...
                assert!((t - expected).abs() < 1e-7, "{t} vs {expected}");
                // ...mas a localização no interpolante é fina (10⁻¹² s · máx(1, |t|)).
                let (mut zi, mut zdi) = (vec![0.0; 2], vec![0.0; 2]);
                integ.interpolate(t, &mut zi, &mut zdi);
                assert!(zi[0].abs() < 14.0 * 2e-12 * t && zi[0] <= 0.0, "{zi:?}");
                assert!((zi[1] + 9.81 * expected).abs() < 1e-6, "{zi:?}");
                return;
            }
            StepResult::ReachedStop => panic!("o cruzamento não foi encontrado"),
        }
    }
}

#[test]
fn bdf2_de_passo_fixo_tem_ordem_2() {
    let err = |h: f64| {
        let mut dae = TestDae::new(vec![state(1e-10)], |_, z, zd, r| r[0] = zd[0] + z[0]);
        let o = Options { fixed_step: Some(h), h_max: 1.0, ..Options::default() };
        let r = run(&mut dae, o, &[1.0], 1.0);
        (r.z[0] - (-1.0f64).exp()).abs()
    };
    let ratio = err(0.01) / err(0.005);
    assert!((3.5..4.5).contains(&ratio), "razão {ratio}");
}

#[test]
fn para_exatamente_no_instante_pedido() {
    let mut dae = TestDae::new(vec![state(1e-10)], |_, z, zd, r| r[0] = zd[0] + z[0]);
    let r = run(&mut dae, Options::default(), &[1.0], 0.123456789);
    assert_eq!(r.integ.time(), 0.123456789);
}
