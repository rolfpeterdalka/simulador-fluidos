//! Componentes automotivos (17.4, D135): chaves, atuadores, alternador,
//! sensores, unidades de controle, freios e o carro com ABS.

use serde_json::{Value, json};
use sf_acceptance::{output, param, start};
use sf_assembly::Report;
use sf_system::Runner;
use std::f64::consts::PI;

const RPM: f64 = PI / 30.0;

/// Circuito com a terra G e as fontes de 12 V (`B12`) e 24 V (`B24`) para a terra.
fn circuit(components: Vec<Value>, wires: &[(&str, &str)]) -> (Runner, Report) {
    let mut all = vec![
        json!({"id": "G", "class": "ET.Source.Ground"}),
        json!({"id": "B12", "class": "ET.Source.Pot", "params": {"pot": 12.0}}),
        json!({"id": "B24", "class": "ET.Source.Pot", "params": {"pot": 24.0}}),
    ];
    all.extend(components);
    let pairs: Vec<Value> = wires.iter().map(|(a, b)| json!([a, b])).collect();
    start(json!({"components": all, "connections": pairs}))
}

fn with(id: &str, class: &str, params: Value) -> Value {
    json!({"id": id, "class": class, "params": params})
}

fn class(id: &str, class: &str) -> Value {
    json!({"id": id, "class": class})
}

fn resistor(id: &str, r: f64) -> Value {
    with(id, "ET.Basic.Resistor", json!({"R": r}))
}

fn i(r: &mut Runner, rep: &Report, id: &str) -> f64 {
    output(r, rep, id, "i")
}

fn between(v: f64, lo: f64, hi: f64, what: &str) {
    assert!(v >= lo && v <= hi, "{what}: {v} fora de [{lo}, {hi}]");
}

fn set(r: &mut Runner, rep: &Report, id: &str, name: &str, v: f64) {
    let k = param(r, rep, id, name);
    r.set_param(k, v).unwrap();
}

#[test]
fn chaves_seguem_a_tabela_de_posicoes() {
    // Chave de 4 posições (0 a 3): p liga a n_pos.
    let (mut r, rep) = circuit(
        vec![class("S", "Automotive.Switch.Switch4Positions0_3"), resistor("R1", 12.0), resistor("R2", 12.0), resistor("R3", 12.0)],
        &[("B12.A", "S.p"), ("S.n1", "R1.p"), ("S.n2", "R2.p"), ("S.n3", "R3.p"), ("R1.n", "G.p"), ("R2.n", "G.p"), ("R3.n", "G.p")],
    );
    r.advance(0.1, false).unwrap();
    for k in ["R1", "R2", "R3"] {
        assert!(i(&mut r, &rep, k).abs() < 1e-6, "posição 0: {k}");
    }
    set(&mut r, &rep, "S", "pos", 2.0);
    r.advance(0.2, false).unwrap();
    between(i(&mut r, &rep, "R2"), 0.99, 1.01, "posição 2");
    assert!(i(&mut r, &rep, "R1").abs() < 1e-6 && i(&mut r, &rep, "R3").abs() < 1e-6);

    // Ignição: em partida (2), 15 e 50 ligados e 75 desligado; n4 junto de n3.
    let (mut r, rep) = circuit(
        vec![
            with("S", "Automotive.Switch.IgnitionStarterSwitch", json!({"pos": 2.0})),
            resistor("R15", 12.0),
            resistor("R75", 12.0),
            resistor("R50", 12.0),
        ],
        &[("B12.A", "S.p"), ("S.n1", "R15.p"), ("S.n2", "R75.p"), ("S.n4", "R50.p"), ("R15.n", "G.p"), ("R75.n", "G.p"), ("R50.n", "G.p")],
    );
    r.advance(0.1, false).unwrap();
    between(i(&mut r, &rep, "R15"), 0.99, 1.01, "15");
    between(i(&mut r, &rep, "R50"), 0.99, 1.01, "50 por n4");
    assert!(i(&mut r, &rep, "R75").abs() < 1e-6, "75 desligado na partida");

    // Pisca alerta ligado: A17 vai a B e C, com a lâmpada de controle acesa.
    let (mut r, rep) = circuit(
        vec![with("S", "Automotive.Switch.WarningLightSwitch", json!({"pos": 1.0})), resistor("RB", 12.0), resistor("RC", 12.0)],
        &[("B12.A", "S.A17"), ("S.S9", "G.p"), ("S.B", "RB.p"), ("S.C", "RC.p"), ("RB.n", "G.p"), ("RC.n", "G.p")],
    );
    r.advance(0.1, false).unwrap();
    between(i(&mut r, &rep, "RB"), 0.99, 1.01, "lado B");
    between(i(&mut r, &rep, "RC"), 0.99, 1.01, "lado C");
    between(output(&mut r, &rep, "S", "brightness"), 0.99, 1.0, "lâmpada de controle");

    // Chave configurável: 2 polos, 3 posições, posição 3 com o polo 2 aberto.
    let (mut r, rep) = circuit(
        vec![
            with("S", "Automotive.Switch.SwitchConfigurable", json!({"n_in": 2.0, "n_out": 3.0, "pos": 3.0, "open23": 1.0})),
            resistor("R13", 12.0),
            resistor("R23", 12.0),
            resistor("R12", 12.0),
        ],
        &[
            ("B12.A", "S.IN1"),
            ("B12.A", "S.IN2"),
            ("S.OUT13", "R13.p"),
            ("S.OUT23", "R23.p"),
            ("S.OUT12", "R12.p"),
            ("R13.n", "G.p"),
            ("R23.n", "G.p"),
            ("R12.n", "G.p"),
        ],
    );
    r.advance(0.1, false).unwrap();
    between(i(&mut r, &rep, "R13"), 0.99, 1.01, "IN1–OUT13");
    assert!(i(&mut r, &rep, "R23").abs() < 1e-6, "OUT23 aberto");
    assert!(i(&mut r, &rep, "R12").abs() < 1e-6, "posição 2 fora");
}

#[test]
fn unidade_proporcional_e_motor_de_partida() {
    // R = 96 Ω, τ = 2,5 ms: 63 % da corrente nominal num τ.
    let (mut r, rep) = circuit(vec![class("Y", "Automotive.Actuator.ProportionalSolenoid")], &[("B12.A", "Y.C1"), ("Y.C2", "G.p")]);
    r.advance(0.0025, false).unwrap();
    between(output(&mut r, &rep, "Y", "i"), 0.97 * 0.0790, 1.03 * 0.0790, "um τ");
    r.advance(0.05, false).unwrap();
    between(output(&mut r, &rep, "Y", "PIC_r"), 0.999, 1.0, "nominal");

    // Partida: o relé engata com P50 e o motor gira; sem P50 desengata.
    let (mut r, rep) = circuit(
        vec![class("M", "Automotive.Actuator.Starter"), with("K", "ET.Switch.MakeSwitchManualNoDetent", json!({}))],
        &[("B12.A", "M.P30"), ("B12.A", "K.A"), ("K.B", "M.P50"), ("M.P31", "G.p")],
    );
    r.advance(0.2, false).unwrap();
    assert!(output(&mut r, &rep, "M", "rpm").abs() < 1e-6, "parado");
    set(&mut r, &rep, "K", "actuated", 1.0);
    r.advance(2.0, false).unwrap();
    let n = output(&mut r, &rep, "M", "rpm") / RPM;
    between(n, 1500.0, 3000.0, "girando");
    set(&mut r, &rep, "K", "actuated", 0.0);
    r.advance(6.0, false).unwrap();
    assert!(output(&mut r, &rep, "M", "rpm").abs() < 1.0, "parou");
}

#[test]
fn limpador_volta_ao_repouso() {
    // Chave no estágio 1 e depois em 0: o motor segue por 53e até o repouso.
    let (mut r, rep) = circuit(
        vec![with("S", "Automotive.Switch.WiperSwitch", json!({"pos": 3.0})), class("M", "Automotive.Actuator.WiperMotorTwoStage")],
        &[("B12.A", "S.P15"), ("B12.A", "M.P53a"), ("S.P53", "M.P53"), ("S.P53b", "M.P53b"), ("S.PJ", "M.P53e"), ("M.P31", "G.p"), ("S.P31", "G.p")],
    );
    r.advance(2.3, false).unwrap();
    assert_eq!(output(&mut r, &rep, "M", "mode"), 1.0, "estágio 1");
    let arm = output(&mut r, &rep, "M", "PIC_phi");
    assert!(arm > 0.05, "fora do repouso: {arm}");
    set(&mut r, &rep, "S", "pos", 4.0);
    r.advance(3.0, false).unwrap();
    assert_eq!(output(&mut r, &rep, "M", "mode"), 2.0, "estágio 2");
    set(&mut r, &rep, "S", "pos", 1.0);
    r.advance(6.0, false).unwrap();
    assert_eq!(output(&mut r, &rep, "M", "mode"), 0.0, "parado");
    assert!(output(&mut r, &rep, "M", "PIC_phi") < 0.01, "no repouso");
}

#[test]
fn alternador_carrega_a_bateria() {
    // Bateria de 12 V com 0,1 Ω; lâmpada de carga (12 Ω) de 15 para L.
    let (mut r, rep) = circuit(
        vec![class("A", "Automotive.Misc.Generator"), resistor("RB", 0.1), resistor("RL", 12.0)],
        &[("A.BP", "RB.p"), ("RB.n", "B12.A"), ("A.BM", "G.p"), ("B12.A", "A.P15"), ("B12.A", "RL.p"), ("RL.n", "A.L")],
    );
    r.advance(0.2, false).unwrap();
    assert!(i(&mut r, &rep, "RB").abs() < 1e-3, "parado não carrega");
    between(i(&mut r, &rep, "RL"), 0.5, 0.6, "lâmpada acesa");
    set(&mut r, &rep, "A", "f", 15.0);
    r.advance(0.5, false).unwrap();
    // (14,2 − 12)/(0,05 + 0,1) A.
    between(i(&mut r, &rep, "RB"), 14.0, 14.8, "carga");
    assert!(i(&mut r, &rep, "RL").abs() < 0.2, "lâmpada apagada");
    between(output(&mut r, &rep, "A", "rpm") / RPM, 899.0, 901.0, "rotação");
}

/// Número de trocas de `out` em `n` amostras até `t1`.
fn toggles(r: &mut Runner, rep: &Report, id: &str, out: &str, t0: f64, t1: f64, n: usize) -> usize {
    let mut last = output(r, rep, id, out) > 0.5;
    let mut count = 0;
    for k in 1..=n {
        r.advance(t0 + (t1 - t0) * k as f64 / n as f64, false).unwrap();
        let now = output(r, rep, id, out) > 0.5;
        count += usize::from(now != last);
        last = now;
    }
    count
}

#[test]
fn sensores_de_rotacao() {
    // Hall a 600 1/min: 4 janelas por volta, 40 Hz, 80 trocas por segundo.
    let (mut r, rep) = circuit(
        vec![with("H", "Automotive.Sensor.Hallsensor", json!({"rpm_in": 600.0 * RPM})), resistor("RS", 1e4)],
        &[("B12.A", "H.p"), ("H.n", "G.p"), ("H.s", "RS.p"), ("RS.n", "G.p")],
    );
    r.advance(0.05, false).unwrap();
    assert_eq!(output(&mut r, &rep, "H", "isConnected"), 1.0);
    let n = toggles(&mut r, &rep, "H", "PIC_phi", 0.05, 1.05, 1000);
    between(n as f64, 78.0, 82.0, "trocas");
    // Sinal alto quase na alimentação (1 kΩ contra 10 kΩ).
    let mut hi: f64 = 0.0;
    for k in 0..50 {
        r.advance(1.05 + 0.001 * f64::from(k), false).unwrap();
        hi = hi.max(output(&mut r, &rep, "RS", "v"));
    }
    between(hi, 10.8, 11.0, "nível alto");

    // Indutivo a 1000 1/min: pico de 2 V em vazio, 1,82 V com 10 kΩ.
    let (mut r, rep) = circuit(
        vec![with("S", "Automotive.Sensor.ReluctanceSpeedSensor", json!({"rpm_in": 1000.0 * RPM})), resistor("RS", 1e4)],
        &[("S.p", "RS.p"), ("RS.n", "G.p"), ("S.n", "G.p")],
    );
    let mut peak: f64 = 0.0;
    for k in 1..=400 {
        r.advance(0.0002 * f64::from(k), false).unwrap();
        peak = peak.max(output(&mut r, &rep, "RS", "v").abs());
    }
    between(peak, 1.78, 1.83, "pico");
    assert_eq!(output(&mut r, &rep, "S", "isConnected"), 1.0);
}

#[test]
fn unidades_pwm() {
    // Chave PWM a 10 Hz e 25 %: corrente média de 0,25 A em 12 Ω.
    let (mut r, rep) = circuit(
        vec![with("P", "Automotive.ControlUnit.PWM_switch", json!({"r_T": 0.25})), resistor("RL", 12.0)],
        &[("B12.A", "P.p"), ("P.n", "RL.p"), ("RL.n", "G.p")],
    );
    let mut sum = 0.0;
    for k in 1..=1000 {
        r.advance(0.001 * f64::from(k), false).unwrap();
        sum += i(&mut r, &rep, "RL");
    }
    between(sum / 1000.0, 0.24, 0.26, "média");
    between(output(&mut r, &rep, "P", "T_on"), 0.0249, 0.0251, "T_on");

    // Unidade PWM com 6 V na entrada (faixa 0 a 12 V): 50 %.
    let (mut r, rep) = circuit(
        vec![class("U", "Automotive.ControlUnit.PWM_01"), resistor("RD", 1.0), resistor("RU", 1.0), resistor("RL", 12.0)],
        &[
            ("B12.A", "U.p"),
            ("U.n", "G.p"),
            ("B12.A", "RU.p"),
            ("RU.n", "U.in_p"),
            ("U.in_p", "RD.p"),
            ("RD.n", "G.p"),
            ("U.out_p", "RL.p"),
            ("RL.n", "U.out_n"),
        ],
    );
    r.advance(0.01, false).unwrap();
    let t = output(&mut r, &rep, "U", "T");
    between(t, 0.999 / 1570.0, 1.001 / 1570.0, "período");
    between(output(&mut r, &rep, "U", "T_on") / t, 0.49, 0.51, "ciclo");
    let mut sum = 0.0;
    for k in 1..=200 {
        r.advance(0.01 + 2e-5 * f64::from(k), false).unwrap();
        sum += i(&mut r, &rep, "RL");
    }
    between(sum / 200.0, 0.45, 0.55, "média na carga");
}

#[test]
fn controle_da_pressao_do_oleo() {
    // B12 com 2 V (2000 1/min): lâmpada apagada e válvula de baixa pressão ligada.
    let (mut r, rep) = circuit(
        vec![
            class("J", "Automotive.ControlUnit.OilPressure_J623_part"),
            with("N", "ET.Source.Pot", json!({"pot": 2.0})),
            resistor("RV", 12.0),
            resistor("RL", 12.0),
        ],
        &[("B12.A", "J.B01"), ("J.A01", "G.p"), ("N.A", "J.B12"), ("B12.A", "RV.p"), ("RV.n", "J.A93"), ("J.A37", "RL.p"), ("RL.n", "G.p")],
    );
    r.advance(0.1, false).unwrap();
    between(output(&mut r, &rep, "J", "rpm") / RPM, 1998.0, 2002.0, "rotação");
    between(i(&mut r, &rep, "RV"), 0.98, 1.0, "válvula");
    assert!(i(&mut r, &rep, "RL").abs() < 1e-6, "lâmpada apagada");
    // Acima de 3500 1/min a válvula desliga; motor parado acende a lâmpada.
    set(&mut r, &rep, "N", "pot", 4.0);
    r.advance(0.2, false).unwrap();
    assert!(i(&mut r, &rep, "RV").abs() < 1e-6, "estágio de alta pressão");
    set(&mut r, &rep, "N", "pot", 0.0);
    r.advance(0.3, false).unwrap();
    between(i(&mut r, &rep, "RL"), 0.98, 1.0, "lâmpada");
}

/// Pedal simples ligado à pinça fixa: `p = F·(r1/r2)/A_mc` e a força
/// circunferencial `μ·K·(p·A − retração da vedação)`.
#[test]
fn freio_de_pe_aciona_o_disco_e_o_tambor() {
    let (mut r, rep) = circuit(
        vec![
            with("P", "Automotive.Animations.FootBrakeSimple", json!({"F_P": 200.0})),
            class("D", "Automotive.Animations.DiscBrakeFixedCalliper"),
            class("M", "Hyd.Sensor.Manometer"),
        ],
        &[("P.A", "D.A"), ("M.A", "D.A")],
    );
    r.advance(1.0, false).unwrap();
    let a_mc = PI * 0.0254 * 0.0254 / 4.0;
    // Mola de retorno: 30 N + 500 N/m vezes o curso.
    let x = output(&mut r, &rep, "P", "x");
    let p_want = (1000.0 - 30.0 - 500.0 * x) / a_mc;
    let p = output(&mut r, &rep, "M", "p");
    between(p, 0.99 * p_want, 1.01 * p_want, "pressão");
    let a = PI * 0.05 * 0.05 / 4.0;
    let seal = 1e5 * a / 0.0005 * output(&mut r, &rep, "D", "x");
    let fu = output(&mut r, &rep, "D", "F_U");
    let want = 0.45 * 2.0 * (p * a - seal);
    between(fu, 0.98 * want, 1.02 * want, "força circunferencial");
    between(output(&mut r, &rep, "P", "F_MC"), 999.0, 1001.0, "força no cilindro mestre");
    assert_eq!(output(&mut r, &rep, "D", "PIC_ventilation"), 0.0);
    // Pedal solto: o furo de compensação alivia a pressão.
    set(&mut r, &rep, "P", "F_P", 0.0);
    r.advance(3.0, false).unwrap();
    assert!(output(&mut r, &rep, "M", "p") < 2e4, "aliviado");
    assert!(output(&mut r, &rep, "D", "F_U") < 1.0, "solto");

    // Tandem com servofreio: os dois circuitos na mesma pressão; tambor num deles.
    let (mut r, rep) = circuit(
        vec![
            with("P", "Automotive.Animations.FootBrakeTandemCylinderBooster", json!({"F_P": 100.0})),
            class("D", "Automotive.Animations.DrumBrake"),
            class("F", "Automotive.Animations.DiscBrakeFloatingCalliper"),
            class("M1", "Hyd.Sensor.Manometer"),
            class("M2", "Hyd.Sensor.Manometer"),
        ],
        &[("P.C1", "F.A"), ("M1.A", "F.A"), ("P.C2", "D.A"), ("M2.A", "D.A")],
    );
    r.advance(1.5, false).unwrap();
    between(output(&mut r, &rep, "P", "F_MC"), 1249.0, 1251.0, "servo");
    let (p1, p2) = (output(&mut r, &rep, "M1", "p"), output(&mut r, &rep, "M2", "p"));
    let a = PI * 0.025 * 0.025 / 4.0;
    between(p1, 0.9 * 1250.0 / a, 1250.0 / a, "primário");
    assert!((p1 - p2).abs() < 0.05 * p1, "{p1} e {p2}");
    assert!(output(&mut r, &rep, "D", "F_U") > 1000.0, "tambor freia");
    assert!(output(&mut r, &rep, "F", "F_U") > 1000.0, "disco flutuante freia");
    assert!(output(&mut r, &rep, "P", "x2") > 0.0 && output(&mut r, &rep, "P", "x1") > output(&mut r, &rep, "P", "x2"));
}

/// Carro acelera, troca marchas e freia com o pedal todo: sem ABS as rodas
/// travam; com o ABS ligado às rodas e ao carro, o escorregamento fica
/// perto da faixa de 10 a 20 % e o carro para antes.
#[test]
fn carro_com_e_sem_abs() {
    let run = |abs: bool| -> (f64, f64, f64) {
        let mut comps = vec![with("C", "Automotive.Animations.Car", json!({"startEngine": 1.0, "driveMode": 1.0, "acceleratorPedal": 1.0}))];
        let mut wires = vec![];
        if abs {
            comps.push(class("A", "Automotive.ControlUnit.ABS"));
            wires.extend([
                ("B12.A", "A.P1"),
                ("B12.A", "A.P2"),
                ("A.P19", "G.p"),
                ("C.W_FL", "A.P3"),
                ("C.W_FR", "A.P4"),
                ("C.W_RL", "A.P5"),
                ("C.W_RR", "A.P7"),
                ("C.CD", "A.CAR"),
                ("A.P10", "C.B_FL"),
                ("A.P11", "C.B_FR"),
                ("A.P18", "C.B_RL"),
                ("A.P21", "C.B_RR"),
            ]);
        }
        let (mut r, rep) = circuit(comps, &wires);
        r.advance(8.0, false).unwrap();
        let v0 = output(&mut r, &rep, "C", "v") * 3.6;
        assert!(output(&mut r, &rep, "C", "gear") >= 3.0, "marcha");
        set(&mut r, &rep, "C", "acceleratorPedal", 0.0);
        set(&mut r, &rep, "C", "brakePedal", 1.0);
        let mut worst: f64 = 0.0;
        for k in 1..=100 {
            r.advance(8.0 + 0.01 * f64::from(k), false).unwrap();
            worst = worst.min(output(&mut r, &rep, "C", "slip_FL"));
        }
        let mut t_stop = 0.0;
        for k in 1..=1000 {
            let t = 9.0 + 0.01 * f64::from(k);
            r.advance(t, false).unwrap();
            if output(&mut r, &rep, "C", "v") < 0.5 {
                t_stop = t - 8.0;
                break;
            }
        }
        (v0, worst, t_stop)
    };
    let (v0, slip, t_lock) = run(false);
    assert!(v0 > 60.0, "velocidade antes de frear: {v0}");
    assert!(slip < -0.9, "rodas travadas sem ABS: {slip}");
    let (v0_abs, slip_abs, t_abs) = run(true);
    assert!((v0_abs - v0).abs() < 1.0);
    assert!(slip_abs > -0.5, "ABS limita o escorregamento: {slip_abs}");
    assert!(t_abs > 0.0 && t_abs < t_lock, "para antes com ABS: {t_abs} contra {t_lock}");
}
