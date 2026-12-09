//! Controladores, elementos de regulação, E/S externa e painéis (16.10, 21.7,
//! 21.12, 13.4).

use serde_json::{Value, json};
use sf_acceptance::{output, param, start};

fn close(got: f64, want: f64, tol: f64, what: &str) {
    assert!((got - want).abs() <= tol, "{what}: {got} (esperado {want} ± {tol})");
}

fn circuit(comps: Vec<Value>, conns: Vec<[&str; 2]>) -> Value {
    let mut all = vec![json!({"id": "G", "class": "ET.Source.Ground"})];
    all.extend(comps);
    json!({"components": all, "connections": conns})
}

fn pot(id: &str, v: f64) -> Value {
    json!({"id": id, "class": "ET.Source.Pot", "params": {"pot": v}})
}

/// 21.12: PT1 com T = 0,01 s e K_P = 1, degrau de 1 V: 0,632 V em 10 ms.
#[test]
fn pt1_com_degrau() {
    let (mut r, rep) = start(circuit(vec![pot("U", 1.0), json!({"id": "B", "class": "ET.Blocks.ControllerPT1"})], vec![["U.A", "B.u"]]));
    r.advance(0.01, false).unwrap();
    close(output(&mut r, &rep, "B", "vOut"), 0.632, 0.005, "PT1 em 10 ms");
}

/// 21.12: A1 = +15 V e A2 = −10 V limitam a saída a ±9 V (rendimento 0,9).
#[test]
fn faixa_pelos_potenciais() {
    let (mut r, rep) = start(circuit(
        vec![pot("U", 5.0), pot("P", 15.0), pot("N", -10.0), json!({"id": "K", "class": "ET.Controller.ControllerGain", "params": {"k": 10.0}})],
        vec![["U.A", "K.u"], ["P.A", "K.A1"], ["N.A", "K.A2"]],
    ));
    r.advance(0.01, false).unwrap();
    close(output(&mut r, &rep, "K", "vOut"), 9.0, 0.01, "saturação positiva");
    close(output(&mut r, &rep, "K", "vOutMinCut"), -9.0, 1e-4, "limite inferior");
    r.set_param(param(&r, &rep, "U", "pot"), -5.0).unwrap();
    r.advance(0.02, false).unwrap();
    close(output(&mut r, &rep, "K", "vOut"), -9.0, 0.01, "saturação negativa");
    // Só A1 ligado: o potencial passa para a saída.
    r.set_param(param(&r, &rep, "N", "pot"), 0.0).unwrap();
    r.advance(0.03, false).unwrap();
    close(output(&mut r, &rep, "K", "vOut"), 15.0, 0.01, "só A1");
}

/// Somador, diferencial, integrador e histerese de diagrama de blocos.
#[test]
fn elementos_de_diagrama_de_blocos() {
    let (mut r, rep) = start(circuit(
        vec![
            pot("U", 2.0),
            pot("X", 0.5),
            json!({"id": "S", "class": "ET.Blocks.Add3Amplifier", "params": {"offset": 1.0}}),
            json!({"id": "D", "class": "ET.Blocks.DifferentialAmplifier"}),
            json!({"id": "I", "class": "ET.Blocks.ControllerIntegrator", "params": {"Ki": 10.0}}),
            json!({"id": "H", "class": "ET.Blocks.ControllerHysteresis", "params": {"hyst": 1.0}}),
        ],
        vec![["U.A", "S.u"], ["X.A", "S.x"], ["U.A", "D.u"], ["X.A", "D.x"], ["U.A", "I.u"], ["X.A", "H.u"]],
    ));
    r.advance(0.1, false).unwrap();
    close(output(&mut r, &rep, "S", "vOut"), 3.5, 1e-3, "somador");
    close(output(&mut r, &rep, "D", "vOut"), 1.5, 1e-3, "diferencial");
    close(output(&mut r, &rep, "I", "vOut"), 2.0, 1e-3, "integrador: 10·2 V·0,1 s");
    // 0,5 V dentro da histerese: mantém o nível inicial (baixo).
    close(output(&mut r, &rep, "H", "vOut"), -1.0, 1e-3, "histerese mantida");
    r.set_param(param(&r, &rep, "X", "pot"), 1.5).unwrap();
    r.advance(0.11, false).unwrap();
    close(output(&mut r, &rep, "H", "vOut"), 1.0, 1e-3, "histerese ligada");
}

/// 21.7: comparador com 5 V e histerese de 1 V liga em 5,5 V e desliga em 4,5 V.
#[test]
fn comparador_com_histerese() {
    let (mut r, rep) = start(circuit(
        vec![pot("SP", 24.0), pot("U", 5.4), json!({"id": "C", "class": "ET.Controller.ComparatorCard", "params": {"hyst": 1.0}})],
        vec![["SP.A", "C.SP"], ["C.SN", "G.p"], ["U.A", "C.U"]],
    ));
    let u = param(&r, &rep, "U", "pot");
    let mut t = 0.0;
    for (v, want) in [(5.49, 0.0), (5.51, 1.0), (4.51, 1.0), (4.49, 0.0), (5.49, 0.0)] {
        r.set_param(u, v).unwrap();
        t += 0.01;
        r.advance(t, false).unwrap();
        assert_eq!(output(&mut r, &rep, "C", "state"), want, "comparador com {v} V");
    }
    // Sem alimentação mínima (13 V): desligado.
    r.set_param(u, 8.0).unwrap();
    r.set_param(param(&r, &rep, "SP", "pot"), 12.0).unwrap();
    r.advance(t + 0.01, false).unwrap();
    assert_eq!(output(&mut r, &rep, "C", "state"), 0.0);
}

/// PID proporcional e integral; faixa positiva.
#[test]
fn controlador_pid() {
    let (mut r, rep) = start(circuit(
        vec![
            pot("SP", 24.0),
            pot("W", 3.0),
            pot("X", 1.0),
            json!({"id": "C", "class": "ET.Controller.ControllerPID", "params": {"KP": 2.0, "KI": 5.0, "yOffset": 0.5}}),
        ],
        vec![["SP.A", "C.SP"], ["C.SN", "G.p"], ["W.A", "C.W"], ["X.A", "C.X"]],
    ));
    r.advance(0.1, false).unwrap();
    // 0,5 + 2·2 + 5·2·0,1 = 5,5 V.
    close(output(&mut r, &rep, "C", "y"), 5.5, 0.01, "PID");
    close(output(&mut r, &rep, "C", "e"), 2.0, 1e-6, "desvio");
    r.advance(1.0, false).unwrap();
    close(output(&mut r, &rep, "C", "y"), 10.0, 1e-6, "saturação em 10 V");
    // A integral congelada na saturação: inverter o desvio sai logo do limite.
    r.set_param(param(&r, &rep, "X", "pot"), 5.0).unwrap();
    r.advance(1.01, false).unwrap();
    assert!(output(&mut r, &rep, "C", "y") < 10.0, "sem acúmulo na saturação");
}

/// Amplificadores proporcionais: corrente pela tensão de comando.
#[test]
fn amplificadores_proporcionais() {
    let (mut r, rep) = start(circuit(
        vec![
            pot("SP", 24.0),
            pot("U", 5.0),
            pot("V", -2.5),
            json!({"id": "A", "class": "ET.Controller.PropAmplifier1Ch", "params": {"jumpCurrentRel": 0.2}}),
            json!({"id": "B", "class": "ET.Controller.PropAmplifier2Ch"}),
        ],
        vec![["SP.A", "A.SP"], ["SP.A", "B.SP"], ["A.SN", "G.p"], ["B.SN", "G.p"], ["U.A", "A.U"], ["V.A", "B.U"]],
    ));
    r.advance(0.01, false).unwrap();
    // 0,02 + 0,08·0,5 = 0,06 A.
    close(output(&mut r, &rep, "A", "i_out"), 0.06, 1e-3, "um canal");
    close(output(&mut r, &rep, "B", "i_outA"), 0.0, 1e-12, "canal A");
    close(output(&mut r, &rep, "B", "i_outB"), 0.025, 1e-3, "canal B");
    r.set_param(param(&r, &rep, "U", "pot"), 0.03).unwrap();
    r.advance(0.02, false).unwrap();
    close(output(&mut r, &rep, "A", "i_out"), 0.0, 1e-12, "zona morta");
}

/// Softstarter: rampa de U_0 a 1 em T_r; a parte de potência segue pelo rótulo.
#[test]
fn softstarter() {
    let (mut r, rep) = start(circuit(
        vec![
            pot("P", 24.0),
            json!({"id": "S", "class": "ET.Controller.SoftstarterSupply", "params": {"T_r": 1.0, "actuated": 1}}),
            json!({"id": "Q", "class": "ET.Controller.Softstarter2Phases"}),
        ],
        vec![["P.A", "S.A1"], ["S.A2", "G.p"], ["S.Ud", "Q.Ud"]],
    ));
    r.advance(0.5, false).unwrap();
    assert_eq!(output(&mut r, &rep, "S", "mode"), 1.0);
    close(output(&mut r, &rep, "S", "U"), 0.85, 1e-6, "meio da rampa");
    assert_eq!(output(&mut r, &rep, "Q", "mode"), 1.0);
    r.advance(1.1, false).unwrap();
    assert_eq!(output(&mut r, &rep, "S", "mode"), 2.0);
    assert_eq!(output(&mut r, &rep, "Q", "mode"), 2.0);
}

/// Portas digitais do simulador ligadas uma à outra; E/S do GRAFCET.
#[test]
fn portas_de_e_s() {
    let (mut r, rep) = start(circuit(
        vec![
            json!({"id": "I", "class": "ET.IO.DDEIn", "params": {"BITMASK": 5}}),
            json!({"id": "O", "class": "ET.IO.DDEOut"}),
            json!({"id": "A", "class": "ET.IO.\u{2026}InAnalog", "params": {"v2": 12.0}}),
            json!({"id": "B", "class": "ET.IO.\u{2026}OutAnalog", "params": {"range_mode": 1}}),
            json!({"id": "U", "class": "ET.IO.MultiIO_In", "params": {"mode": 1}}),
            json!({"id": "V", "class": "ET.IO.MultiIO_Out"}),
            json!({"id": "F", "class": "ET.PLC.GrafcetIO_FS4"}),
        ],
        vec![["I.C1", "O.C1"], ["I.C2", "O.C2"], ["I.C3", "O.C3"], ["A.C2", "B.C1"], ["U.A", "V.A"], ["U.A", "F.I0"]],
    ));
    r.advance(0.01, false).unwrap();
    assert_eq!(output(&mut r, &rep, "O", "BITMASK"), 5.0);
    close(output(&mut r, &rep, "B", "v1"), 10.0, 1e-3, "faixa de 0 a 10 V na entrada analógica");
    assert_eq!(output(&mut r, &rep, "V", "mode"), 1.0);
    assert_eq!(output(&mut r, &rep, "F", "in0"), 1.0);
}

/// Bancada (parte elétrica): carga trifásica resistiva em estrela.
#[test]
fn painel_da_bancada() {
    let u = 400.0 / 3f64.sqrt();
    let mut comps = vec![
        json!({"id": "A", "class": "ET.Source.ThreePhaseAlternator", "params": {"stringVoltage": u}}),
        json!({"id": "P", "class": "ET.Misc.DistributorPlateMTL1L2L3PE"}),
    ];
    let mut conns = vec![["A.N", "G.p"], ["A.L1", "P.L11"], ["A.L2", "P.L21"], ["A.L3", "P.L31"]];
    for (k, out) in ["P.L12", "P.L22", "P.L32"].into_iter().enumerate() {
        let id = ["R1", "R2", "R3"][k];
        comps.push(json!({"id": id, "class": "ET.Basic.Resistor", "params": {"R": 100.0}}));
        conns.push([out, ["R1.p", "R2.p", "R3.p"][k]]);
        if k > 0 {
            conns.push([["R1.n", "R2.n", "R3.n"][k], "R1.n"]);
        }
    }
    let (mut r, rep) = start(circuit(comps, conns));
    r.advance(1.0, false).unwrap();
    close(output(&mut r, &rep, "P", "P"), 3.0 * u * u / 100.0, 30.0, "potência");
    close(output(&mut r, &rep, "P", "v"), 400.0, 2.0, "tensão de linha");
    close(output(&mut r, &rep, "P", "cos_phi"), 1.0, 0.01, "fator de potência");
}
