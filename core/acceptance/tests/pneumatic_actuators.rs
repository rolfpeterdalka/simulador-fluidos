//! Atuadores e válvulas pneumáticas restantes (14.10, 14.11, 14.15, D127):
//! cilindros de várias posições e telescópico, semi-rotativo com massa no
//! braço, motor com exaustão intermediária, regulador proporcional e sensor
//! de baixa pressão.

use serde_json::{Value, json};
use sf_acceptance::{output, param, start};
use sf_assembly::Report;
use sf_system::Runner;
use std::f64::consts::PI;

const P_ATM: f64 = 101_325.0;

fn circuit(components: Vec<Value>, connections: Vec<[&str; 2]>) -> (Runner, Report) {
    start(json!({"components": components, "connections": connections, "options": {"atmosphericPressure": P_ATM}}))
}

fn set(r: &mut Runner, rep: &Report, id: &str, name: &str, v: f64) {
    let i = param(r, rep, id, name);
    r.set_param(i, v).unwrap();
}

fn close(got: f64, want: f64, tol: f64, what: &str) {
    assert!((got - want).abs() <= tol, "{what}: {got} (esperado {want} ± {tol})");
}

fn supply(id: &str, p: f64) -> Value {
    json!({"id": id, "class": "Pneu.Supply.AirSupply", "params": {"pNom": p}})
}

/// Três posições: P1 com P3 seguram a haste no batente do primeiro êmbolo (50 mm); P2 leva a haste a
/// 100 mm e devolve o primeiro.
#[test]
fn cilindro_de_varias_posicoes_para_em_cada_batente() {
    let (mut r, rep) = circuit(
        vec![supply("S1", 6e5), supply("S2", 0.0), supply("S3", 6e5), json!({"id": "Z", "class": "Pneu.Actuator.MPositionCylinder2x"})],
        vec![["S1.A", "Z.P1"], ["S2.A", "Z.P2"], ["S3.A", "Z.P3"]],
    );
    r.advance(1.0, false).unwrap();
    close(output(&mut r, &rep, "Z", "x1"), 0.05, 5e-4, "primeiro êmbolo no batente");
    close(output(&mut r, &rep, "Z", "x"), 0.05, 5e-4, "haste empurrada até 50 mm");
    set(&mut r, &rep, "S1", "pNom", 0.0);
    set(&mut r, &rep, "S3", "pNom", 0.0);
    set(&mut r, &rep, "S2", "pNom", 6e5);
    r.advance(2.0, false).unwrap();
    close(output(&mut r, &rep, "Z", "x"), 0.1, 5e-4, "haste no fim de curso");
    close(output(&mut r, &rep, "Z", "x1"), 0.0, 5e-4, "primeiro êmbolo de volta");
    set(&mut r, &rep, "S2", "pNom", 0.0);
    set(&mut r, &rep, "S3", "pNom", 6e5);
    r.advance(3.0, false).unwrap();
    close(output(&mut r, &rep, "Z", "x"), 0.0, 5e-4, "recuado");
}

#[test]
fn atuador_de_varias_posicoes_com_embolo_livre() {
    let (mut r, rep) = circuit(
        vec![supply("S1", 6e5), supply("S2", 0.0), supply("S3", 6e5), json!({"id": "Z", "class": "Pneu.Actuator.MultiPositionCylinder"})],
        vec![["S1.A", "Z.C1"], ["S2.A", "Z.C2"], ["S3.A", "Z.C3"]],
    );
    r.advance(1.0, false).unwrap();
    close(output(&mut r, &rep, "Z", "x"), 0.1, 5e-4, "posição intermediária");
    set(&mut r, &rep, "S2", "pNom", 6e5);
    set(&mut r, &rep, "S1", "pNom", 0.0);
    set(&mut r, &rep, "S3", "pNom", 0.0);
    r.advance(2.0, false).unwrap();
    close(output(&mut r, &rep, "Z", "x"), 0.2, 5e-4, "avançado");
}

#[test]
fn telescopico_avanca_os_dois_estagios_e_recua() {
    let (mut r, rep) = circuit(
        vec![supply("SA", 6e5), supply("SB", 0.0), json!({"id": "Z", "class": "Pneu.Actuator.TelescopicCylinder2Stages"})],
        vec![["SA.A", "Z.A"], ["SB.A", "Z.B"]],
    );
    r.advance(2.0, false).unwrap();
    close(output(&mut r, &rep, "Z", "x"), 0.6, 1e-3, "dois estágios avançados");
    set(&mut r, &rep, "SA", "pNom", 0.0);
    set(&mut r, &rep, "SB", "pNom", 6e5);
    r.advance(4.0, false).unwrap();
    close(output(&mut r, &rep, "Z", "x"), 0.0, 1e-3, "recuado");
}

/// Semi-rotativo 2: torque de 2 N·m a 6 bar; a massa no braço horizontal
/// segura o giro quando m·g·r passa do torque.
#[test]
fn semi_rotativo_com_massa_no_braco() {
    let run = |m: f64| {
        let (mut r, rep) = circuit(
            vec![
                supply("SA", 6e5),
                supply("SB", 0.0),
                json!({"id": "Z", "class": "Pneu.Actuator.SemiRotaryMotor2", "params": {"m_ext": m, "r": 0.1, "massPosition": 2.0}}),
            ],
            vec![["SA.A", "Z.A"], ["SB.A", "Z.B"]],
        );
        r.advance(2.0, false).unwrap();
        output(&mut r, &rep, "Z", "x")
    };
    close(run(0.0), PI, 1e-6, "sem massa, gira até o batente");
    // 3 kg a 0,1 m: 2,9 N·m de gravidade contra 2 N·m; fica parado no início.
    assert!(run(3.0) < 0.05, "massa pesada segura o giro");
}

/// Motor com exaustão intermediária: em vazio a 3 bar gira a 2·n_N; com
/// M_N de carga ativa, a n_N.
#[test]
fn motor_com_exaustao_intermediaria_segue_a_caracteristica() {
    let run = |m: f64| {
        let (mut r, rep) = circuit(
            vec![
                supply("S", 3e5),
                json!({"id": "Q1", "class": "Pneu.Supply.Silencer"}),
                json!({"id": "Q2", "class": "Pneu.Supply.Silencer"}),
                json!({"id": "Z", "class": "Pneu.Actuator.MotorWithMidExhaust", "params": {"M_ext": m, "torqueType": 2.0}}),
            ],
            vec![["S.A", "Z.A"], ["Z.B", "Q1.A"], ["Z.EX", "Q2.A"]],
        );
        r.advance(3.0, false).unwrap();
        output(&mut r, &rep, "Z", "rpm") * 30.0 / PI
    };
    let n0 = run(0.0);
    let nn = run(0.62);
    assert!(n0 > 1700.0 && n0 < 1960.0, "em vazio {n0}");
    assert!(nn > 850.0 && nn < 990.0, "nominal {nn}");
}

#[test]
fn regulador_proporcional_segue_o_valor_de_ajuste() {
    let (mut r, rep) = circuit(
        vec![
            supply("S", 8e5),
            json!({"id": "V", "class": "Pneu.Proportional.PressureRegulator"}),
            json!({"id": "M", "class": "Pneu.Sensor.Manometer"}),
            json!({"id": "Q", "class": "Pneu.Supply.Silencer"}),
            json!({"id": "V24", "class": "ET.Source.Pot24V"}),
            json!({"id": "V0", "class": "ET.Source.Pot0V"}),
            json!({"id": "U", "class": "ET.Source.Pot", "params": {"pot": 5.0}}),
            json!({"id": "Y", "class": "ET.Relay.ValveContSolenoid"}),
        ],
        vec![["S.A", "V.C1"], ["V.C2", "M.A"], ["V.C3", "Q.A"], ["V24.A", "Y.A"], ["V0.A", "Y.B"], ["U.A", "Y.C"], ["Y.S", "V.S"]],
    );
    r.advance(1.0, false).unwrap();
    close(output(&mut r, &rep, "M", "p"), 3e5, 1.5e4, "5 V: 3 bar");
    set(&mut r, &rep, "U", "pot", 2.0);
    r.advance(2.0, false).unwrap();
    close(output(&mut r, &rep, "M", "p"), 1.2e5, 1.5e4, "2 V: 1,2 bar");
}

/// O sensor de baixa pressão com objeto dá sinal para o amplificador.
#[test]
fn sensor_de_baixa_pressao_com_amplificador() {
    let (mut r, rep) = circuit(
        vec![
            supply("S", 6e5),
            supply("L", 1.5e5),
            json!({"id": "R", "class": "Pneu.Sensor.RingSensor"}),
            json!({"id": "A", "class": "Pneu.ValveGroup.LowPressureAmplifier"}),
            json!({"id": "M", "class": "Pneu.Sensor.Manometer"}),
        ],
        vec![["L.A", "R.A"], ["R.B", "A.PL"], ["S.A", "A.C1"], ["A.C2", "M.A"]],
    );
    r.advance(0.5, false).unwrap();
    assert!(output(&mut r, &rep, "M", "p").abs() < 1e3, "sem objeto");
    set(&mut r, &rep, "R", "object", 1.0);
    r.advance(1.5, false).unwrap();
    assert!(output(&mut r, &rep, "M", "p") > 5.9e5, "com objeto");
}

/// Músculo (14.13): sem carga contrai até h_max = 0,25·L0·p/6 bar; com
/// metade da força de 6 bar, até a metade de h_max.
#[test]
fn musculo_contrai_conforme_pressao_e_carga() {
    let run = |class: &str, p: f64, f: f64, extra: Vec<Value>, conns: Vec<[&str; 2]>| {
        let mut comps = vec![supply("S", p), json!({"id": "Z", "class": class, "params": {"F_extern_const": f}})];
        comps.extend(extra);
        let (mut r, rep) = circuit(comps, conns);
        r.advance(2.0, false).unwrap();
        (output(&mut r, &rep, "Z", "x"), r, rep)
    };
    let (x, _, _) = run("Pneu.Actuator.FluidicMuscle1", 6e5, 0.0, vec![], vec![["S.A", "Z.A"]]);
    close(x, 0.0625, 5e-4, "6 bar sem carga");
    let (x, _, _) = run("Pneu.Actuator.FluidicMuscle1", 3e5, 0.0, vec![], vec![["S.A", "Z.A"]]);
    close(x, 0.03125, 5e-4, "3 bar sem carga");
    let (x, _, _) = run("Pneu.Actuator.FluidicMuscle1", 6e5, 315.0, vec![], vec![["S.A", "Z.A"]]);
    close(x, 0.03125, 5e-4, "6 bar com 315 N");
    // Com um cilindro na barra, escapando livre.
    let (x, mut r, rep) = run(
        "Pneu.Actuator.FluidicMuscle2",
        6e5,
        0.0,
        vec![json!({"id": "Q1", "class": "Pneu.Supply.Silencer"}), json!({"id": "Q2", "class": "Pneu.Supply.Silencer"})],
        vec![["S.A", "Z.AM"], ["Z.AC", "Q1.A"], ["Z.BC", "Q2.A"]],
    );
    close(x, 0.0625, 1e-3, "com cilindro");
    close(output(&mut r, &rep, "Z", "PIC_CYL_x"), 0.0625 / 0.2, 5e-3, "haste do cilindro na barra");
}
