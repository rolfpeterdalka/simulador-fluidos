//! Acoplamento analógico pelos rótulos (14.15, 14.16, 16.8, D125): sensores
//! fluidos com as metades elétricas, conversores de sinal e a válvula 5/3
//! proporcional com o solenoide de controle de posição.

use serde_json::{Value, json};
use sf_acceptance::{output, param, start};
use sf_assembly::Report;
use sf_system::Runner;

const P_ATM: f64 = 101_325.0;

fn circuit(components: Vec<Value>, connections: Vec<[&str; 2]>) -> (Runner, Report) {
    let mut all = vec![json!({"id": "V24", "class": "ET.Source.Pot24V"}), json!({"id": "V0", "class": "ET.Source.Pot0V"})];
    all.extend(components);
    start(json!({"components": all, "connections": connections, "options": {"atmosphericPressure": P_ATM}}))
}

fn set(r: &mut Runner, rep: &Report, id: &str, name: &str, v: f64) {
    let i = param(r, rep, id, name);
    r.set_param(i, v).unwrap();
}

fn close(got: f64, want: f64, tol: f64, what: &str) {
    assert!((got - want).abs() <= tol, "{what}: {got} (esperado {want} ± {tol})");
}

#[test]
fn sensor_de_pressao_leva_a_tensao_pela_metade_eletrica() {
    let (mut r, rep) = circuit(
        vec![
            json!({"id": "S", "class": "Pneu.Supply.AirSupply"}),
            json!({"id": "B", "class": "Pneu.Proportional.PressureSensor"}),
            json!({"id": "E", "class": "ET.Sensor.PressureSensorPneu"}),
            json!({"id": "R", "class": "ET.Basic.Resistor", "params": {"R": 1000.0}}),
        ],
        vec![["S.A", "B.P"], ["B.X", "E.P"], ["V24.A", "E.SP"], ["V0.A", "E.SN"], ["E.Y", "R.p"], ["R.n", "V0.A"]],
    );
    r.advance(1.0, false).unwrap();
    close(output(&mut r, &rep, "B", "U_out"), 6.0, 0.05, "sensor");
    close(output(&mut r, &rep, "E", "U_out"), 6.0, 0.05, "metade elétrica");
    // Sem alimentação, a saída cai.
    set(&mut r, &rep, "V24", "pot", 10.0);
    r.advance(1.1, false).unwrap();
    close(output(&mut r, &rep, "E", "U_out"), 0.0, 1e-9, "sem alimentação");
}

#[test]
fn sensor_de_vazao_mede_o_consumo() {
    let (mut r, rep) = circuit(
        vec![
            json!({"id": "S", "class": "Pneu.Supply.AirSupply"}),
            json!({"id": "F", "class": "Pneu.Proportional.FlowSensor"}),
            json!({"id": "N", "class": "Pneu.FlowValve.Nozzle01"}),
            json!({"id": "Q", "class": "Pneu.Supply.Silencer"}),
            json!({"id": "E", "class": "ET.Sensor.FlowSensorPneu"}),
        ],
        vec![["S.A", "F.A"], ["F.B", "N.A"], ["N.B", "Q.A"], ["F.X", "E.P"], ["V24.A", "E.SP"], ["V0.A", "E.SN"]],
    );
    r.advance(1.0, false).unwrap();
    let q = output(&mut r, &rep, "F", "q_in");
    assert!(q > 0.0, "vazão {q}");
    let u = 10.0 * q * 46405.0 / 1000.0;
    close(output(&mut r, &rep, "E", "U_out"), u, 0.02, "tensão da vazão");
}

#[test]
fn sensor_com_display_comuta_e_leva_a_analogica() {
    let (mut r, rep) = circuit(
        vec![
            json!({"id": "S", "class": "Pneu.Supply.AirSupply"}),
            json!({"id": "B", "class": "Pneu.Sensor.PressureSensor1A1D"}),
            json!({"id": "E", "class": "ET.Sensor.PressureSensor1A1D_Pneu"}),
            json!({"id": "L", "class": "ET.Basic.Resistor", "params": {"R": 1000.0}}),
        ],
        vec![["S.A", "B.P"], ["B.S", "E.S"], ["V24.A", "E.C1"], ["V0.A", "E.C3"], ["E.C4", "L.p"], ["L.n", "V0.A"]],
    );
    r.advance(1.0, false).unwrap();
    assert_eq!(output(&mut r, &rep, "B", "mode"), 1.0, "6 bar ≥ 3 bar");
    assert_eq!(output(&mut r, &rep, "E", "mode"), 1.0);
    close(output(&mut r, &rep, "E", "U_out"), 6.0, 0.05, "analógica");
    // NF inverte a saída.
    set(&mut r, &rep, "B", "outputFunction", 2.0);
    r.advance(1.1, false).unwrap();
    assert_eq!(output(&mut r, &rep, "E", "mode"), 0.0, "NF");
    // Limiar acima da pressão: NF volta a ligar.
    set(&mut r, &rep, "B", "pOn", 7e5);
    r.advance(1.2, false).unwrap();
    assert_eq!(output(&mut r, &rep, "E", "mode"), 1.0, "NF abaixo do limiar");
}

#[test]
fn pressostato_duplo_compara_cada_conector() {
    let (mut r, rep) = circuit(
        vec![
            json!({"id": "S", "class": "Pneu.Supply.AirSupply"}),
            json!({"id": "Q", "class": "Pneu.Supply.Silencer"}),
            json!({"id": "B", "class": "Pneu.Sensor.PressureSensor2D"}),
            json!({"id": "E", "class": "ET.Sensor.PressureSensor2D_Pneu"}),
        ],
        vec![["S.A", "B.p1"], ["Q.A", "B.p2"], ["B.S", "E.S"], ["V24.A", "E.C1"], ["V0.A", "E.C3"]],
    );
    r.advance(1.0, false).unwrap();
    assert_eq!(output(&mut r, &rep, "E", "mode1"), 1.0);
    assert_eq!(output(&mut r, &rep, "E", "mode2"), 0.0);
}

#[test]
fn sensor_hidraulico_com_duas_saidas() {
    let (mut r, rep) = circuit(
        vec![
            json!({"id": "S", "class": "Hyd.Supply.SimpleFlowSource", "params": {"q0": 1.0 / 60_000.0, "p0": 6e6}}),
            json!({"id": "B", "class": "Hyd.Sensor.PressureSensor1A2D"}),
            json!({"id": "E", "class": "ET.Sensor.PressureSensor1A2D_Hyd"}),
        ],
        vec![["S.A", "B.P"], ["B.S", "E.S"], ["V24.A", "E.C1"], ["V0.A", "E.C3"]],
    );
    r.advance(1.0, false).unwrap();
    assert_eq!(output(&mut r, &rep, "E", "modeA"), 1.0);
    set(&mut r, &rep, "B", "pOnB", 8e6);
    set(&mut r, &rep, "B", "pOffB", 9e6);
    set(&mut r, &rep, "B", "switchingFunctionB", 2.0);
    r.advance(1.1, false).unwrap();
    assert_eq!(output(&mut r, &rep, "E", "modeB"), 0.0, "fora da janela");
    close(output(&mut r, &rep, "E", "U_out"), 6.0, 0.1, "analógica");
}

#[test]
fn conversor_de_sinal_com_limiar_e_janela() {
    let (mut r, rep) = circuit(
        vec![json!({"id": "U", "class": "ET.Source.Pot", "params": {"pot": 0.5}}), json!({"id": "K", "class": "ET.Switch.SignalConverter2"})],
        vec![["V24.A", "K.C1"], ["V0.A", "K.C3"], ["U.A", "K.U_S"]],
    );
    r.advance(0.01, false).unwrap();
    assert_eq!(output(&mut r, &rep, "K", "mode_4"), 0.0);
    set(&mut r, &rep, "U", "pot", 2.0);
    r.advance(0.0105, false).unwrap();
    assert_eq!(output(&mut r, &rep, "K", "mode_4"), 0.0, "ainda no atraso de 1 ms");
    r.advance(0.012, false).unwrap();
    assert_eq!(output(&mut r, &rep, "K", "mode_4"), 1.0);
    // Janela de 1 V a 8 V na saída 2.
    set(&mut r, &rep, "K", "switchingFunction_2", 2.0);
    r.advance(0.02, false).unwrap();
    assert_eq!(output(&mut r, &rep, "K", "mode_2"), 1.0, "dentro da janela");
    set(&mut r, &rep, "U", "pot", 9.0);
    r.advance(0.03, false).unwrap();
    assert_eq!(output(&mut r, &rep, "K", "mode_2"), 0.0, "fora da janela");
    assert_eq!(output(&mut r, &rep, "K", "mode_4"), 1.0);
}

#[test]
fn conversor_diferencial_compara_p_com_n() {
    let (mut r, rep) = circuit(
        vec![
            json!({"id": "P", "class": "ET.Source.Pot", "params": {"pot": 3.0}}),
            json!({"id": "N", "class": "ET.Source.Pot", "params": {"pot": 2.5}}),
            json!({"id": "K", "class": "ET.Switch.SignalConverter"}),
        ],
        vec![["V24.A", "K.C1"], ["V0.A", "K.C3"], ["P.A", "K.P"], ["N.A", "K.N"]],
    );
    r.advance(0.01, false).unwrap();
    assert_eq!(output(&mut r, &rep, "K", "mode_4"), 0.0, "0,5 V");
    set(&mut r, &rep, "N", "pot", 1.5);
    r.advance(0.02, false).unwrap();
    assert_eq!(output(&mut r, &rep, "K", "mode_4"), 1.0, "1,5 V");
}

#[test]
fn valvula_proporcional_segue_o_valor_de_ajuste() {
    let (mut r, rep) = circuit(
        vec![
            json!({"id": "S", "class": "Pneu.Supply.AirSupply"}),
            json!({"id": "V", "class": "Pneu.Proportional.MPYE"}),
            json!({"id": "M2", "class": "Pneu.Sensor.Manometer"}),
            json!({"id": "M4", "class": "Pneu.Sensor.Manometer"}),
            json!({"id": "Q3", "class": "Pneu.Supply.Silencer"}),
            json!({"id": "Q5", "class": "Pneu.Supply.Silencer"}),
            json!({"id": "U", "class": "ET.Source.Pot", "params": {"pot": 10.0}}),
            json!({"id": "Y", "class": "ET.Relay.ValveContSolenoid"}),
        ],
        vec![
            ["S.A", "V.C1"],
            ["V.C2", "M2.A"],
            ["V.C4", "M4.A"],
            ["V.C3", "Q3.A"],
            ["V.C5", "Q5.A"],
            ["V24.A", "Y.A"],
            ["V0.A", "Y.B"],
            ["U.A", "Y.C"],
            ["Y.S", "V.S"],
        ],
    );
    r.advance(1.0, false).unwrap();
    close(output(&mut r, &rep, "V", "PIC_DV_x"), 1.0, 1e-3, "carretel");
    close(output(&mut r, &rep, "Y", "i_out"), 0.1, 1e-4, "corrente");
    assert!(output(&mut r, &rep, "M2", "p") > 5.5e5, "C2 alimentado");
    assert!(output(&mut r, &rep, "M4", "p") < 1e4, "C4 em escape");
    set(&mut r, &rep, "U", "pot", 0.0);
    r.advance(2.0, false).unwrap();
    close(output(&mut r, &rep, "V", "PIC_DV_x"), -1.0, 1e-3, "carretel invertido");
    assert!(output(&mut r, &rep, "M4", "p") > 5.5e5, "C4 alimentado");
    assert!(output(&mut r, &rep, "M2", "p") < 1e4, "C2 em escape");
    // Sem a eletrônica alimentada, o carretel volta ao centro.
    set(&mut r, &rep, "V24", "pot", 0.0);
    r.advance(2.1, false).unwrap();
    close(output(&mut r, &rep, "V", "PIC_DV_x"), 0.0, 1e-3, "centro");
}

/// Codificador de deslocamento (10.3, D126): a tradução liga o rótulo X do
/// codificador ao M da régua com a marca de mesmo texto; o curso vem do
/// cilindro pelo canal oculto.
#[test]
fn codificador_le_a_posicao_pela_regua() {
    let (mut r, rep) = circuit(
        vec![
            json!({"id": "Z", "class": "Pneu.Actuator.CYL_CONF", "params": {"xStart": 0.1}}),
            json!({"id": "G", "class": "Mech.FS3.DistanceRule"}),
            json!({"id": "S", "class": "Pneu.Supply.AirSupply"}),
            json!({"id": "Q", "class": "Pneu.Supply.Silencer"}),
            json!({"id": "B", "class": "ET.Sensor.PositionSensor"}),
            json!({"id": "T", "class": "ET.Sensor.PositionTransmitter"}),
            json!({"id": "L", "class": "ET.Basic.Resistor", "params": {"R": 250.0}}),
        ],
        vec![
            ["G.M", "Z.M"],
            ["G.M", "posição:b1"],
            ["B.X", "posição:b1"],
            ["T.X", "posição:b1"],
            ["V24.A", "B.A"],
            ["V0.A", "B.B"],
            ["V24.A", "T.C1"],
            ["V0.A", "T.C3"],
            ["T.C4", "L.p"],
            ["L.n", "V0.A"],
            ["Z.B", "Q.A"],
        ],
    );
    r.advance(0.01, false).unwrap();
    close(output(&mut r, &rep, "B", "U_out"), 5.0, 0.05, "meio curso");
    close(output(&mut r, &rep, "T", "U_out"), 6.0, 0.05, "transmissor, tensão");
    close(output(&mut r, &rep, "T", "I_out"), 0.012, 1e-4, "transmissor, corrente");
    // Avançado: alimentar A.
    let (mut r2, rep2) = circuit(
        vec![
            json!({"id": "Z", "class": "Pneu.Actuator.CYL_CONF"}),
            json!({"id": "S", "class": "Pneu.Supply.AirSupply"}),
            json!({"id": "Q", "class": "Pneu.Supply.Silencer"}),
            json!({"id": "B", "class": "ET.Sensor.PositionSensor"}),
        ],
        vec![["Z.M", "B.X"], ["S.A", "Z.A"], ["Z.B", "Q.A"], ["V24.A", "B.A"], ["V0.A", "B.B"]],
    );
    r2.advance(0.01, false).unwrap();
    assert!(output(&mut r2, &rep2, "B", "U_out") < 1.0, "recuado no início");
    r2.advance(3.0, false).unwrap();
    close(output(&mut r2, &rep2, "B", "U_out"), 10.0, 0.05, "avançado");
}
