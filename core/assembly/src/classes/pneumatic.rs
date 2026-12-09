//! Pneumática (14): classes do núcleo mínimo (20.3) e as variantes com o
//! mesmo modelo.

use super::{flag, param, valve_config};
use crate::description::ComponentDesc;
use crate::env::Env;
use crate::registry::{Instance, Registry};
use sf_models::constants::LPM_PER_GPS;
use sf_models::directional::SecondFault;
use sf_models::fault::ERROR_MODE;
use sf_models::generic::{Closed, Junction};
use sf_models::laws::parse_pairs;
use sf_models::pneumatic::check::{CheckValve, PilotCheck, ThrottleCheck};
use sf_models::pneumatic::cylinder::{Cylinder, CylinderConfig};
use sf_models::pneumatic::directional::PneuDirectional;
use sf_models::pneumatic::groups::{DelayGroup, Diverter, LowPressureAmplifier, TripleBall, TwinThrottleCheck, TwoHandBlock};
use sf_models::pneumatic::line::{LongLine, tube_volume};
use sf_models::pneumatic::logic::{BallValve, QuickExhaust, RingSensor};
use sf_models::pneumatic::multi_cylinder::{Chain, PistonChain, Telescopic};
use sf_models::pneumatic::muscle::FluidicMuscle;
use sf_models::pneumatic::pressure::{Compensator, Reducer, SequenceValve};
use sf_models::pneumatic::proportional::{ProportionalRegulator, ProportionalValve53};
use sf_models::pneumatic::restriction::{CLOG_QNN, Restriction, Vent, VentKind};
use sf_models::pneumatic::rotary::{AirMotor, MidExhaustMotor, SemiRotary};
use sf_models::pneumatic::sensors::{Flowmeter, Manometer, PressureSwitch};
use sf_models::pneumatic::stepper::{Sequencer, StepModule};
use sf_models::pneumatic::supply::{AirSupply, Reservoir, ServiceUnit, StartupValve, SystemSeparator};
use sf_models::pneumatic::terminal::{SafetyBlock, TerminalKind, TerminalValve};
use sf_models::pneumatic::timing::{Counter, Timer};
use sf_models::pneumatic::vacuum::{EfficiencyValve, EjectorPulse, SuctionCup, SuctionCupFs4, VacuumGenerator, VacuumValve};
use sf_models::sensing::{AnalogFlow, AnalogPressure, DisplayKind, DisplaySensor};
use sf_models::valve::Pilot;
use sf_system::Domain;

/// Vazão normal em l/min -> vazão mássica em kg/s (3.2).
fn lpm(q: f64) -> f64 {
    q / (LPM_PER_GPS * 1000.0)
}

fn p_atm(env: &Env) -> f64 {
    env.atmospheric_pressure
}

/// q_nN (l/min) da linha ideal com falha configurada: queda desprezível nas vazões usuais.
const IDEAL_LINE_QNN: f64 = 20_000.0;

pub fn register(r: &mut Registry) {
    // Conector livre: descarga para a atmosfera (3.4).
    r.register_terminator(Domain::Pneumatic, |_, env| Ok(Instance::new(Vent { p_atm: p_atm(env), kind: VentKind::Free })));

    // Alimentação e tratamento do ar (14.4, 14.8).
    r.register("Pneu.Supply.AirSupply", |d, env| Ok(supply(d, env, false)));
    r.register("Pneu.Supply.Compressor01", |d, env| Ok(supply(d, env, true)));
    r.register("Pneu.Supply.Compressor02", |d, env| Ok(supply(d, env, true)));
    r.register("Pneu.Supply.Accumulator1", |_, env| Ok(Instance::new(Reservoir { p_atm: p_atm(env), ports: vec!["A"], with_p0: true })));
    r.register("Pneu.Supply.Accumulator2", |_, env| Ok(Instance::new(Reservoir { p_atm: p_atm(env), ports: vec!["A", "B"], with_p0: false })));
    r.register("Pneu.Supply.AirServiceUnit01", |_, env| Ok(Instance::new(ServiceUnit { p_atm: p_atm(env) })));
    r.register("Pneu.Supply.AirServiceUnit02", |_, env| Ok(Instance::new(ServiceUnit { p_atm: p_atm(env) })));
    r.register("Pneu.Supply.AirServiceUnit03", |_, env| Ok(Instance::new(ServiceUnit { p_atm: p_atm(env) })));
    r.register("Pneu.Supply.StartupValve", |_, env| Ok(Instance::new(StartupValve { p_atm: p_atm(env) })));
    // Modelo de linha sem passagem (D124): as pontas não escapam quando livres.
    r.register("Pneu.Supply.SystemSeparator", |_, _| Ok(Instance::new(SystemSeparator).closed_when_free(0).closed_when_free(1)));
    // Filtros: falha 1 entupido (11.1), com o q_nN de falha.
    for class in ["Pneu.Supply.AirFilter", "Pneu.Supply.AirFilterManualDrain", "Pneu.Supply.AirFilterAutomaticDrain"] {
        r.register(class, |_, _| Ok(Instance::new(Restriction { q_nn: lpm(1000.0), adjustable: false, clog: Some(("qNN_err", CLOG_QNN)) })));
    }
    for class in ["Pneu.Supply.Lubricator", "Pneu.Supply.AirDryer", "Pneu.Supply.Cooler", "Pneu.Supply.DrainManual", "Pneu.Supply.DrainAutomatic"] {
        r.register(class, |_, _| Ok(Instance::new(Restriction { q_nn: lpm(1000.0), adjustable: false, clog: None })));
    }
    r.register("Pneu.Supply.Silencer", |_, env| Ok(Instance::new(Vent { p_atm: p_atm(env), kind: VentKind::Silencer })));
    r.register("Pneu.Supply.BlindPlug", |_, _| Ok(Instance::new(Closed { domain: Domain::Pneumatic })));
    r.register("Pneu.Interface.MultiPin", |_, _| Ok(junction(vec!["A"; 4], Vec::new())));
    r.register("Pneu.Supply.ManifoldC8", |_, _| {
        let ports = ["A", "C1", "C2", "C3", "C4", "C5", "C6", "C7", "C8"];
        let outputs = (1..=8).map(|i| format!("C{i}_x")).collect();
        Ok(junction(ports.to_vec(), outputs))
    });

    // Válvulas de fluxo e de bloqueio (14.5, 14.6).
    // Linha longa (14.9): ideal, resistência simples (q_nN, b = 0,4) ou empírica (L, d) com o volume do tubo.
    // Com falha configurada (11.1), a ideal vira uma restrição de q_nN muito alto, que a falha "entupida" troca
    // pelo q_nN de falha: a ideal une os nós na montagem e não poderia entupir nem voltar no reparo.
    r.register("Pneu.Supply.LongLine", |d, _| {
        let clog = Some(("qNN_err", CLOG_QNN));
        let faulty = d.params.contains_key(ERROR_MODE);
        Ok(match param(d, "model-type", 0.0).round() as i64 {
            1 => Instance::new(Restriction { q_nn: lpm(500.0), adjustable: false, clog }),
            0 if faulty => Instance::new(Restriction { q_nn: lpm(IDEAL_LINE_QNN), adjustable: false, clog }),
            2 => {
                let v = tube_volume(param(d, "L", 0.5), param(d, "d", 0.0025));
                Instance::new(LongLine { q_nn: lpm(500.0) }).with_volume(0, v / 2.0).with_volume(1, v / 2.0)
            }
            _ => Instance::new(Junction { domain: Domain::Pneumatic, ports: vec!["A".into(), "B".into()], outputs: Vec::new() }).with_bridge(0, 1),
        })
    });
    r.register("Pneu.FlowValve.Nozzle01", |_, _| Ok(Instance::new(Restriction { q_nn: lpm(100.0), adjustable: false, clog: None })));
    r.register("Pneu.FlowValve.Nozzle02", |_, _| Ok(Instance::new(Restriction { q_nn: lpm(100.0), adjustable: false, clog: None })));
    r.register("Pneu.FlowValve.NozzleVariable01", |_, _| Ok(Instance::new(Restriction { q_nn: lpm(100.0), adjustable: true, clog: None })));
    r.register("Pneu.FlowValve.NozzleVariable02", |_, _| Ok(Instance::new(Restriction { q_nn: lpm(100.0), adjustable: true, clog: None })));
    r.register("Pneu.FlowValve.ThrottleCheckValve", |_, _| Ok(Instance::new(ThrottleCheck)));
    r.register("Pneu.ShutoffValve.CheckValve01", |_, _| Ok(Instance::new(CheckValve { spring: false })));
    r.register("Pneu.ShutoffValve.CheckValve02", |_, _| Ok(Instance::new(CheckValve { spring: true })));
    r.register("Pneu.ShutoffValve.CheckValvePilotToOpen01", |_, env| Ok(pilot_check(env, true, false)));
    r.register("Pneu.ShutoffValve.CheckValvePilotToOpen01FS4", |_, env| Ok(pilot_check(env, true, false)));
    r.register("Pneu.ShutoffValve.CheckValvePilotToOpen02", |_, env| Ok(pilot_check(env, true, true)));
    r.register("Pneu.ShutoffValve.CheckValvePilotToClose01", |_, env| Ok(pilot_check(env, false, false)));
    r.register("Pneu.ShutoffValve.CheckValvePilotToClose02", |_, env| Ok(pilot_check(env, false, true)));
    r.register("Pneu.ShutoffValve.ShuttleValve", |_, _| Ok(Instance::new(BallValve { and: false, q_nn: lpm(500.0) })));
    r.register("Pneu.ShutoffValve.TwoPressureValve", |_, _| Ok(Instance::new(BallValve { and: true, q_nn: lpm(550.0) })));
    r.register("Pneu.ShutoffValve.QuickExhaust", |_, env| Ok(Instance::new(QuickExhaust { p_atm: p_atm(env) })));

    // Válvulas de pressão (14.6).
    r.register("Pneu.PressureValve.PressureReducingValve01", |_, env| Ok(reducer(env, true, "dp1", false)));
    r.register("Pneu.PressureValve.PressureReducingValve02", |_, env| Ok(reducer(env, true, "dp1", false)));
    r.register("Pneu.PressureValve.PressureReducingValve03", |_, env| Ok(reducer(env, true, "dp1", true)));
    r.register("Pneu.PressureValve.PressureRegulator2Way01", |_, env| Ok(reducer(env, false, "dpEnd", false)));
    r.register("Pneu.PressureValve.PressureRegulator2Way02", |_, env| Ok(reducer(env, false, "dpEnd", false)));
    r.register("Pneu.PressureValve.PressureCompensatorOpener01", |_, _| Ok(compensator(true)));
    r.register("Pneu.PressureValve.PressureCompensatorOpener02", |_, _| Ok(compensator(true)));
    r.register("Pneu.PressureValve.PressureCompensatorCloser01", |_, _| Ok(compensator(false)));
    r.register("Pneu.PressureValve.PressureCompensatorCloser02", |_, _| Ok(compensator(false)));
    r.register("Pneu.PressureValve.PressureSequenceValve", |_, env| Ok(Instance::new(SequenceValve { p_atm: p_atm(env) })));

    // Válvulas direcionais configuráveis (14.7).
    r.register("Pneu.DirectionalValve.TwoPins", |d, env| directional(d, env, 2));
    r.register("Pneu.DirectionalValve.ThreePins", |d, env| directional(d, env, 3));
    r.register("Pneu.DirectionalValve.FourPins", |d, env| directional(d, env, 4));
    r.register("Pneu.DirectionalValve.FivePins", |d, env| directional(d, env, 5));
    r.register("Pneu.DirectionalValve.SixPins", |d, env| directional(d, env, 6));
    r.register("Pneu.DirectionalValve.EightPins", |d, env| directional(d, env, 8));

    // Atuadores (14.10, 14.11).
    r.register("Pneu.Actuator.CYL_CONF", cylinder);
    r.register("Pneu.Actuator.RotaryMotor", |_, _| Ok(Instance::new(AirMotor { displacement: 1e-4, friction: 3.0 })));
    r.register("Pneu.Actuator.RotaryMotorFS4", |_, _| Ok(Instance::new(AirMotor { displacement: 8e-6, friction: 0.0108 })));
    r.register("Pneu.Actuator.SemiRotaryMotor", |_, _| Ok(Instance::new(SemiRotary { v2: false, hydraulic: false })));
    r.register("Pneu.Actuator.SemiRotaryMotor2", |_, _| Ok(Instance::new(SemiRotary { v2: true, hydraulic: false })));

    // Temporizador e contador (14.13, 14.14).
    r.register("Pneu.ShutoffValve.Timer1", |_, env| Ok(Instance::new(Timer { p_atm: p_atm(env), normally_open: false })));
    r.register("Pneu.ShutoffValve.Timer2", |_, env| Ok(Instance::new(Timer { p_atm: p_atm(env), normally_open: true })));

    // Grupos de válvulas (14.14, D123).
    r.register("Pneu.ValveGroup.ShuttleValve3x", |_, _| Ok(Instance::new(TripleBall { and: false })));
    r.register("Pneu.ValveGroup.TwoPressureValve3x", |_, _| Ok(Instance::new(TripleBall { and: true })));
    r.register("Pneu.FlowValve.TwoThrottleCheckValves", |_, env| Ok(Instance::new(TwinThrottleCheck { p_atm: p_atm(env) })));
    r.register("Pneu.ValveGroup.Timer3", |_, env| Ok(Instance::new(DelayGroup { p_atm: p_atm(env), normally_open: false })));
    r.register("Pneu.ValveGroup.Timer4", |_, env| Ok(Instance::new(DelayGroup { p_atm: p_atm(env), normally_open: true })));
    r.register("Pneu.DirectionalValveNC.ThreeTwo01", |_, _| Ok(Instance::new(Diverter { pos: 1.0 })));
    r.register("Pneu.DirectionalValveNC.ThreeTwo02", |_, _| Ok(Instance::new(Diverter { pos: 2.0 })));
    r.register("Pneu.ValveGroup.LowPressureAmplifier", |_, env| Ok(Instance::new(LowPressureAmplifier { p_atm: p_atm(env), exhaust_port: true })));
    r.register("Pneu.ValveGroup.LowPressureAmplifierFS2", |_, env| {
        Ok(Instance::new(LowPressureAmplifier { p_atm: p_atm(env), exhaust_port: false }))
    });
    r.register("Pneu.ValveGroup.ControlBlockForTwoHandStart", |_, env| Ok(Instance::new(TwoHandBlock { p_atm: p_atm(env) })));

    // Terminal de válvulas e bloco de segurança (D123). Ids mascarados no catálogo, usados como estão.
    r.register("Pneu.DirectionalValveNC.SolenoidValve_…", |_, _| Ok(Instance::new(TerminalValve { kind: TerminalKind::Valve })));
    r.register("Pneu.….…_J", |_, _| Ok(disk(TerminalKind::DiskJ)));
    r.register("Pneu.….…_M", |_, _| Ok(disk(TerminalKind::DiskM)));
    r.register("Pneu.….…_EP_L", |_, _| Ok(end_plate(&["C35L", "C35R", "C8R", "C1214R", "C1", "C1R"], &[(0, 1), (4, 5)], &[2, 3])));
    r.register("Pneu.….…_EP_R", |_, _| Ok(end_plate(&["C35L", "C35R", "C8L", "C1214L", "C1L", "C1"], &[(0, 1), (4, 5)], &[2, 3])));
    r.register("Pneu.ValveGroup.ControlBlock_…", |d, _| {
        let five_two = d.options.get("variant").is_none_or(|v| v != "1");
        let i = Instance::new(SafetyBlock { five_two });
        Ok(if five_two { i.with_bridge(1, 2) } else { i })
    });
    r.register("Pneu.ShutoffValve.PneumaticCounter", |_, env| Ok(Instance::new(Counter { p_atm: p_atm(env) })));

    // Sensores e instrumentos (14.16).
    r.register("Pneu.Sensor.Manometer", |_, env| {
        Ok(Instance::new(Manometer { p_atm: p_atm(env), domain: Domain::Pneumatic, differential: false, faults: true }))
    });
    r.register("Pneu.Sensor.DiffManometer", |_, env| {
        Ok(Instance::new(Manometer { p_atm: p_atm(env), domain: Domain::Pneumatic, differential: true, faults: false }))
    });
    r.register("Pneu.Sensor.PressureSwitch", |_, env| Ok(Instance::new(PressureSwitch::pneumatic_switch(p_atm(env)))));
    r.register("Pneu.Sensor.PressureSwitchFS4", |_, env| Ok(Instance::new(PressureSwitch::pneumatic_switch(p_atm(env)))));
    r.register("Pneu.Sensor.DifferentialPressureSwitch", |_, env| Ok(Instance::new(PressureSwitch::differential(p_atm(env)))));
    r.register("Pneu.Sensor.DifferentialPressureSwitchFS4", |_, env| Ok(Instance::new(PressureSwitch::differential(p_atm(env)))));
    r.register("Pneu.Sensor.PressureIndicator", |_, env| Ok(Instance::new(PressureSwitch::indicator(p_atm(env), Domain::Pneumatic))));
    r.register("Pneu.Sensor.Flowmeter", |_, _| Ok(Instance::new(Flowmeter)));
    r.register("Pneu.Sensor.Flowmeter03", |_, _| Ok(Instance::new(Flowmeter)));

    // Sensores com saída por rótulo e válvula proporcional 5/3 (14.15, 14.16, D125).
    r.register("Pneu.Proportional.PressureSensor", |_, env| {
        Ok(Instance::new(AnalogPressure { p_atm: p_atm(env), domain: Domain::Pneumatic, x_first: false }))
    });
    r.register("Pneu.Proportional.PressureSensor02", |_, env| {
        Ok(Instance::new(AnalogPressure { p_atm: p_atm(env), domain: Domain::Pneumatic, x_first: false }))
    });
    r.register("Pneu.Proportional.FlowSensor", |_, _| Ok(Instance::new(AnalogFlow { domain: Domain::Pneumatic })));
    r.register("Pneu.Sensor.PressureSensor1A1D", |_, env| Ok(Instance::new(DisplaySensor { p_atm: p_atm(env), kind: DisplayKind::Pressure1A1D })));
    r.register("Pneu.Sensor.PressureSensor2D", |_, env| Ok(Instance::new(DisplaySensor { p_atm: p_atm(env), kind: DisplayKind::Pressure2D })));
    r.register("Pneu.Sensor.FlowSensor1A2D", |_, env| Ok(Instance::new(DisplaySensor { p_atm: p_atm(env), kind: DisplayKind::Flow1A2D })));
    r.register("Pneu.Proportional.MPYE", |_, _| Ok(Instance::new(ProportionalValve53)));
    r.register("Pneu.Proportional.PressureRegulator", |_, env| Ok(Instance::new(ProportionalRegulator { p_atm: p_atm(env) })));
    r.register("Pneu.Sensor.RingSensor", |_, env| Ok(Instance::new(RingSensor { p_atm: p_atm(env) })));
    // Número de êmbolos pelo nome da classe (MPositionCylinder2x a 5x).
    for id in [
        "Pneu.Actuator.MPositionCylinder2x",
        "Pneu.Actuator.MPositionCylinder3x",
        "Pneu.Actuator.MPositionCylinder4x",
        "Pneu.Actuator.MPositionCylinder5x",
    ] {
        r.register(id, |d, env| {
            let n = d.class.trim_end_matches('x').chars().last().and_then(|c| c.to_digit(10)).unwrap_or(2) as usize;
            Ok(Instance::new(PistonChain { p_atm: p_atm(env), chain: Chain::Positions(n) }))
        });
    }
    r.register("Pneu.Actuator.MultiPositionCylinder", |_, env| {
        Ok(Instance::new(PistonChain { p_atm: p_atm(env), chain: Chain::Free { fs4: false } }))
    });
    r.register("Pneu.Actuator.MultiPositionCylinderFS4", |_, env| {
        Ok(Instance::new(PistonChain { p_atm: p_atm(env), chain: Chain::Free { fs4: true } }))
    });
    // Módulos passo a passo: P e L passam de um lado ao outro, Zn é a saída A (D128).
    r.register("Pneu.ValveGroup.…A_01", |_, env| Ok(step_module(env, false, false)));
    r.register("Pneu.ValveGroup.…A_FS4", |_, env| Ok(step_module(env, false, true)));
    r.register("Pneu.ValveGroup.…B_01", |_, env| Ok(step_module(env, true, false)));
    r.register("Pneu.ValveGroup.…B_FS4", |_, env| Ok(step_module(env, true, true)));
    // Sequenciador: as condições X_k livres ficam fechadas, para que o laço
    // A_k–X_k que pula um passo não use não escape (D128).
    r.register("Pneu.ValveGroup.…stepper", |_, env| Ok((12..24).fold(Instance::new(Sequencer { p_atm: p_atm(env) }), Instance::closed_when_free)));
    r.register("Pneu.Actuator.FluidicMuscle1", |_, env| Ok(Instance::new(FluidicMuscle { p_atm: p_atm(env), cylinders: 0 })));
    r.register("Pneu.Actuator.FluidicMuscle2", |_, env| Ok(Instance::new(FluidicMuscle { p_atm: p_atm(env), cylinders: 1 })));
    r.register("Pneu.Actuator.FluidicMuscle3", |_, env| Ok(Instance::new(FluidicMuscle { p_atm: p_atm(env), cylinders: 2 })));
    r.register("Pneu.Actuator.TelescopicCylinder2Stages", |_, env| Ok(Instance::new(Telescopic { p_atm: p_atm(env) })));
    r.register("Pneu.Actuator.MotorWithMidExhaust", |_, _| Ok(Instance::new(MidExhaustMotor)));

    // Vácuo (14.12).
    r.register("Pneu.Vacuum.VacuumGenerator_05H", |_, env| {
        Ok(Instance::new(VacuumGenerator { p_atm: p_atm(env), defaults: VacuumGenerator::TYPE_05H }))
    });
    r.register("Pneu.Vacuum.VacuumGenerator_05L", |_, env| {
        Ok(Instance::new(VacuumGenerator { p_atm: p_atm(env), defaults: VacuumGenerator::TYPE_05L }))
    });
    r.register("Pneu.Vacuum.VacuumSuctionCup", |_, env| Ok(Instance::new(SuctionCup { p_atm: p_atm(env) })));
    r.register("Pneu.Vacuum.VacuumSuctionCupFS4", |_, env| Ok(Instance::new(SuctionCupFs4 { p_atm: p_atm(env) })));
    r.register("Pneu.Vacuum.VacuumGeneratorEjectorPulseValve", |_, env| Ok(Instance::new(EjectorPulse { p_atm: p_atm(env) })));
    r.register("Pneu.Vacuum.VacuumActuator", |_, env| Ok(Instance::new(VacuumValve { p_atm: p_atm(env) })));
    r.register("Pneu.Vacuum.VacuumEfficiencyValve", |_, env| Ok(Instance::new(EfficiencyValve { p_atm: p_atm(env) })));
    r.register("Pneu.Vacuum.VacuumSwitch", |_, env| Ok(Instance::new(PressureSwitch::vacuum_switch(p_atm(env)))));
}

/// Fonte de ar ou compressor: o volume `vol` soma no nó da saída; a
/// aspiração B do compressor, livre, fica fechada.
fn supply(d: &ComponentDesc, env: &Env, intake: bool) -> Instance {
    let i = Instance::new(AirSupply { p_atm: p_atm(env), intake }).with_volume(0, param(d, "vol", 1e-4));
    if intake { i.closed_when_free(1) } else { i }
}

/// Junção ideal: todos os conectores no mesmo nó.
fn junction(ports: Vec<&str>, outputs: Vec<String>) -> Instance {
    let n = ports.len();
    let mut i = Instance::new(Junction { domain: Domain::Pneumatic, ports: ports.into_iter().map(String::from).collect(), outputs });
    for k in 1..n {
        i = i.with_bridge(0, k);
    }
    i
}

fn pilot_check(env: &Env, to_open: bool, spring: bool) -> Instance {
    Instance::new(PilotCheck { p_atm: p_atm(env), to_open, spring })
}

fn reducer(env: &Env, relieving: bool, dp_name: &'static str, manometer: bool) -> Instance {
    Instance::new(Reducer { p_atm: p_atm(env), relieving, dp_name, manometer })
}

/// Compensadora: a tomada XS livre fica fechada (pressão atmosférica).
fn compensator(opener: bool) -> Instance {
    Instance::new(Compensator { opener }).closed_when_free(3)
}

/// Válvula n/m vias: conectores C1..Cn; alimentação interna do piloto em C1,
/// ou C3 nas de 8 vias (14.7).
fn directional(d: &ComponentDesc, env: &Env, n: usize) -> Result<Instance, String> {
    let names: Vec<String> = (1..=n).map(|i| format!("C{i}")).collect();
    let ports: Vec<&str> = names.iter().map(String::as_str).collect();
    let cfg = valve_config::parse(d.config.as_ref(), &ports)?;
    if n == 2 && (cfg.left.pilot == Pilot::External || cfg.right.pilot == Pilot::External) {
        return Err("a válvula de 2 vias não tem conector de alimentação externa do piloto".into());
    }
    let supply = if n == 8 { 2 } else { 0 };
    // Falha 2 (11.1): 3/n vazamento entre 1 e 3 (q_nN de falha 1000 l/min); 5/n pressurizada na posição intermediária.
    let second = match n {
        3 => SecondFault::Leak { a: 0, b: 2, param: ("qNN_23_err", 1000.0 / 46405.0) },
        5 => SecondFault::AllConnected,
        _ => SecondFault::None,
    };
    Ok(Instance::new(PneuDirectional::new(p_atm(env), cfg, supply)?.with_second_fault(second)))
}

fn step_module(env: &Env, first: bool, fs4: bool) -> Instance {
    Instance::new(StepModule { p_atm: p_atm(env), first, fs4 })
        .with_bridge(2, 6)
        .with_bridge(3, 7)
        .with_bridge(1, 8)
        .closed_when_free(2)
        .closed_when_free(3)
}

/// Cilindro configurável: a estrutura vem dos parâmetros booleanos da classe
/// e os perfis de força das opções `F_var_ex` e `F_var_re` (mm, N).
fn cylinder(d: &ComponentDesc, env: &Env) -> Result<Instance, String> {
    let profile = |name: &str| d.options.get(name).map_or(Ok(Vec::new()), |text| parse_pairs(text, 1e-3, 1.0));
    let cfg = CylinderConfig {
        port_a: flag(d, "connector_left", true),
        port_b: flag(d, "connector_right", true),
        rod_left: flag(d, "rod_left", false),
        rod_right: flag(d, "rod_right", true),
        spring_left: flag(d, "spring_left", false),
        spring_right: flag(d, "spring_right", false),
        damp_left: flag(d, "damping_left", false),
        damp_right: flag(d, "damping_right", false),
        auto_friction: flag(d, "auto_friction", true),
        auto_mass: flag(d, "auto_mass", true),
        profile_ex: profile("F_var_ex")?,
        profile_re: profile("F_var_re")?,
    };
    if !cfg.port_a && !cfg.port_b {
        return Err("cilindro sem conectores de ar".into());
    }
    Ok(Instance::new(Cylinder::new(p_atm(env), cfg)))
}

/// Disco do terminal de válvulas: os canais passam de um lado ao outro.
fn disk(kind: TerminalKind) -> Instance {
    Instance::new(TerminalValve { kind }).with_bridge(2, 3).with_bridge(4, 5).with_bridge(6, 7).with_bridge(8, 9)
}

/// Placa de fim do terminal: pontes entre os conectores dados; os de piloto terminam fechados.
fn end_plate(ports: &[&str], bridges: &[(usize, usize)], closed: &[usize]) -> Instance {
    let mut i = Instance::new(Junction { domain: Domain::Pneumatic, ports: ports.iter().map(|p| (*p).to_string()).collect(), outputs: vec![] });
    for &(a, b) in bridges {
        i = i.with_bridge(a, b);
    }
    for &k in closed {
        i = i.closed_when_free(k);
    }
    i
}
