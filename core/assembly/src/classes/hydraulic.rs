//! Hidráulica (15): classes do núcleo mínimo (20.3) e as variantes com o
//! mesmo modelo.

use super::{flag, param, valve_config};
use crate::description::ComponentDesc;
use crate::env::Env;
use crate::registry::{Instance, Registry};
use sf_models::constants::V_NODE_HYDRAULIC;
use sf_models::directional::SecondFault;
use sf_models::fault::ERROR_MODE;
use sf_models::gauge::{Manometer, PressureSwitch};
use sf_models::generic::{Closed, Junction};
use sf_models::hydraulic::accumulator::Accumulator;
use sf_models::hydraulic::actuators::{DualCylinder, Intensifier, LoadingUnit};
use sf_models::hydraulic::check::{
    CheckValve, DoublePilotCheck, FlushValve, HydShuttle, HydTwoPressure, PilotCheck, ThrottleCheck, VentedPilotCheck,
};
use sf_models::hydraulic::compensator::{
    Cartridge, CartridgeKind, Counterbalance, LsCompensator, LsKind, PilotedNormallyOpen, PriorityLs, TwoWayCompensator,
};
use sf_models::hydraulic::cylinder::{HydCylinder, HydCylinderConfig};
use sf_models::hydraulic::directional::HydDirectional;
use sf_models::hydraulic::flow_control::{DividerCombiner, FlowControl2Way, FlowControl3Way, FlowDivider};
use sf_models::hydraulic::motor::{GearFlowmeter, HydMotor, PulseMotor};
use sf_models::hydraulic::pipe::Pipe;
use sf_models::hydraulic::pressure::{
    BalancedRelief, BiDirectionalRelief, PilotedKind, PilotedReducer3Way, PilotedRelief, Reducer, Regulator3Way, Relief, ReliefCheck, Sequence,
    ShockAntiCavitation,
};
use sf_models::hydraulic::proportional::{
    Continuous43, ContinuousValve43, HandLever63, MobileBlockLs, PilotJoystick, PropPressure, ProportionalPressure, ProportionalThrottle, Solenoid22,
    SolenoidValve22,
};
use sf_models::hydraulic::pumps::{
    AccumulatorBlock, AirPistonPump, LsPowerPack, OilPump2Stage, ProportionalPump, PumpBlockFs4, PumpMotor, ReturnPump, SteeringUnit, VanePump,
};
use sf_models::hydraulic::restriction::{BAR_MIN2_L2, Distributor, Restriction, RestrictionFault};
use sf_models::hydraulic::sensors::{Flowmeter, Thermometer};
use sf_models::hydraulic::supply::{NodeCompliance, Pump, PumpUnit, SimpleSource, Tank};
use sf_models::pneumatic::rotary::SemiRotary;
use sf_models::sensing::{AnalogFlow, AnalogPressure, DisplayKind, DisplaySensor};
use sf_system::Domain;

const H: Domain = Domain::Hydraulic;

fn p_atm(env: &Env) -> f64 {
    env.atmospheric_pressure
}

/// Tubo (15.10) pelo `model-type`: ideal, resistência simples R_H ou físico (L, d, K) com o volume do tubo.
fn pipe(d: &ComponentDesc, default_type: f64) -> Instance {
    // Com falha configurada (11.1), o tubo ideal vira uma restrição quase nula que a falha "entupido" troca
    // pela resistência de falha (a ideal une os nós na montagem).
    match param(d, "model-type", default_type).round() as i64 {
        1 => restriction_with(0.08, false, RestrictionFault::Clog),
        0 if d.params.contains_key(ERROR_MODE) => restriction_with(IDEAL_PIPE_RT, false, RestrictionFault::Clog),
        2 => {
            let (l, dd) = (param(d, "L", 1.0), param(d, "d", 0.0063));
            let v = std::f64::consts::PI * dd * dd / 4.0 * l;
            Instance::new(Pipe).with_volume(0, v / 2.0).with_volume(1, v / 2.0)
        }
        _ => Instance::new(Junction { domain: H, ports: vec!["A".into(), "B".into()], outputs: Vec::new() }).with_bridge(0, 1),
    }
}

fn restriction(r_h_bar: f64, adjustable: bool) -> Instance {
    restriction_with(r_h_bar, adjustable, RestrictionFault::None)
}

fn restriction_with(r_h_bar: f64, adjustable: bool, fault: RestrictionFault) -> Instance {
    Instance::new(Restriction { r_h: r_h_bar * BAR_MIN2_L2, adjustable, fault })
}

/// R_H (bar·min²/l²) do tubo ideal com falha configurada: queda desprezível nas vazões usuais.
const IDEAL_PIPE_RT: f64 = 1e-6;

pub fn register(r: &mut Registry) {
    // Conector livre: fechado, com aviso (3.4).
    r.register_terminator(H, |_, _| Ok(Instance::new(Closed { domain: H })));
    // Todo nó: amolecimento perto da pressão de vapor (15.3).
    r.register_node_model(H, |d, env| {
        Ok(Instance::new(NodeCompliance { p_atm: p_atm(env), bulk: env.bulk_modulus, volume: param(d, "V", V_NODE_HYDRAULIC) }))
    });

    // Alimentação (15.4, 15.5).
    r.register("Hyd.Supply.SimpleFlowSource", |_, env| Ok(Instance::new(SimpleSource { p_atm: p_atm(env) })));
    r.register("Hyd.Supply.Pump01", |_, env| Ok(Instance::new(Pump { p_atm: p_atm(env), variable: false })));
    r.register("Hyd.Supply.PumpBlock01", |_, env| Ok(Instance::new(PumpUnit { p_atm: p_atm(env) })));
    // Bombas e unidades de alimentação fora do núcleo mínimo (D134).
    r.register("Hyd.Supply.Pump02", |_, env| Ok(Instance::new(Pump { p_atm: p_atm(env), variable: true })));
    r.register("Hyd.Supply.AccumulatorWithShutoffBlock", |_, env| Ok(Instance::new(AccumulatorBlock { p_atm: p_atm(env), fs4: false })));
    r.register("Hyd.Supply.AccumulatorWithShutoffBlockFS4", |_, env| Ok(Instance::new(AccumulatorBlock { p_atm: p_atm(env), fs4: true })));
    r.register("Hyd.Supply.LoadSensingPumpUnit", |_, env| Ok(Instance::new(LsPowerPack { p_atm: p_atm(env), v2: false })));
    r.register("Hyd.Supply.LoadSensingPumpUnit2", |_, env| Ok(Instance::new(LsPowerPack { p_atm: p_atm(env), v2: true })));
    r.register("Hyd.Supply.LS_PumpSimple2Stages", |_, env| {
        Ok(Instance::new(OilPump2Stage { p_atm: p_atm(env) }).closed_when_free(2).closed_when_free(3))
    });
    r.register("Hyd.Supply.PistonPump01", |_, env| Ok(Instance::new(AirPistonPump { p_atm: p_atm(env) })));
    r.register("Hyd.Supply.PumpBlockFS4", |_, env| Ok(Instance::new(PumpBlockFs4 { p_atm: p_atm(env) })));
    r.register("Hyd.Supply.PumpMotorExternalLeakage", |_, env| Ok(Instance::new(PumpMotor { p_atm: p_atm(env) })));
    r.register("Hyd.Supply.PumpProportional", |_, env| Ok(Instance::new(ProportionalPump { p_atm: p_atm(env) })));
    r.register("Hyd.Supply.ReturnPump", |_, env| Ok(Instance::new(ReturnPump { p_atm: p_atm(env) }).closed_when_free(4)));
    r.register("Hyd.Supply.SteeringUnit_1", |_, _| Ok(Instance::new(SteeringUnit { v2: false })));
    r.register("Hyd.Supply.SteeringUnit_2", |_, _| Ok(Instance::new(SteeringUnit { v2: true })));
    r.register("Hyd.Supply.VariableVanePumpPilotOperated01", |_, env| Ok(Instance::new(VanePump { p_atm: p_atm(env), v2: false })));
    r.register("Hyd.Supply.VariableVanePumpPilotOperated02", |_, env| Ok(Instance::new(VanePump { p_atm: p_atm(env), v2: true })));
    r.register("Hyd.Supply.Tank", |_, env| Ok(Instance::new(Tank { p_atm: p_atm(env) })));
    r.register("Hyd.Supply.Accumulator01", |_, env| Ok(Instance::new(Accumulator { p_atm: p_atm(env) })));
    r.register("Hyd.Supply.Accumulator02", |_, env| Ok(Instance::new(Accumulator { p_atm: p_atm(env) })));
    r.register("Hyd.Supply.BlindPlug", |_, _| Ok(Instance::new(Closed { domain: H })));

    // Passagens (15.6): filtro, resfriador, aquecedor, mangueira, distribuidores.
    for class in ["Hyd.Supply.Filter", "Hyd.Supply.Cooler", "Hyd.Supply.Heater"] {
        r.register(class, |_, _| Ok(restriction(0.001, false)));
    }
    r.register("Hyd.Supply.HoseLine", |_, _| Ok(restriction(0.1, false)));
    r.register("Hyd.Supply.StraightPipe", |d, _| Ok(pipe(d, 0.0)));
    r.register("Hyd.Supply.StraightPipeSimple", |d, _| Ok(pipe(d, 1.0)));
    r.register("Hyd.Supply.Distributor2x", |_, env| Ok(distributor(env, vec!["A", "B", "C"], false)));
    r.register("Hyd.Supply.Distributor4x", |_, env| Ok(distributor(env, vec!["A", "B", "C", "D", "E"], false)));
    r.register("Hyd.Supply.Distributor4xWithGauge", |_, env| Ok(distributor(env, vec!["A", "B", "C", "D", "E"], true)));
    r.register("Hyd.Interface.MultiPin", |_, _| {
        let mut i = Instance::new(Junction { domain: H, ports: vec!["A".into(); 4], outputs: Vec::new() });
        for k in 1..4 {
            i = i.with_bridge(0, k);
        }
        Ok(i)
    });

    // Válvulas de fluxo (15.6, 15.8).
    r.register("Hyd.FlowValve.Orifice01", |_, _| Ok(restriction(0.19, false)));
    r.register("Hyd.FlowValve.Orifice02", |_, _| Ok(restriction(0.19, false)));
    r.register("Hyd.FlowValve.ThrottleValve", |_, _| Ok(restriction(0.19, true)));
    r.register("Hyd.FlowValve.ThrottleValve02", |_, _| Ok(restriction(0.19, true)));
    r.register("Hyd.FlowValve.ShutoffValve", |_, _| Ok(restriction_with(0.1, true, RestrictionFault::Shutoff)));
    r.register("Hyd.FlowValve.ThrottleCheckValve", |_, _| Ok(Instance::new(ThrottleCheck)));
    r.register("Hyd.FlowValve.FlowControlValve2Way01", |_, env| Ok(Instance::new(FlowControl2Way { p_atm: p_atm(env), check: false })));
    r.register("Hyd.FlowValve.FlowControlValve2Way02", |_, env| Ok(Instance::new(FlowControl2Way { p_atm: p_atm(env), check: true })));
    r.register("Hyd.FlowValve.FlowControlValve3Way01", |_, _| Ok(Instance::new(FlowControl3Way)));

    // Retenções (15.7): o piloto X livre fica fechado.
    r.register("Hyd.ShutoffValve.CheckValve01", |_, _| Ok(Instance::new(CheckValve { spring: false })));
    r.register("Hyd.ShutoffValve.CheckValve02", |_, _| Ok(Instance::new(CheckValve { spring: true })));
    r.register("Hyd.ShutoffValve.CheckValvePilotToOpen01", |_, env| Ok(pilot_check(env, true, false)));
    r.register("Hyd.ShutoffValve.CheckValvePilotToOpen02", |_, env| Ok(pilot_check(env, true, true)));
    r.register("Hyd.ShutoffValve.CheckValvePilotToClose01", |_, env| Ok(pilot_check(env, false, false)));
    r.register("Hyd.ShutoffValve.CheckValvePilotToClose02", |_, env| Ok(pilot_check(env, false, true)));

    // Válvulas de pressão (15.7, 15.9).
    r.register("Hyd.PressureValve.PressureReliefValve01", |_, _| Ok(Instance::new(Relief)));
    r.register("Hyd.PressureValve.PressureReliefValve02", |_, _| Ok(Instance::new(ReliefCheck)));
    r.register("Hyd.PressureValve.PressureReliefValvePiloted01", |_, env| Ok(piloted(env, PilotedKind::Internal, None)));
    r.register("Hyd.PressureValve.PressureReliefValvePiloted02", |_, env| Ok(piloted(env, PilotedKind::Remote, Some(2))));
    r.register("Hyd.PressureValve.PressureReliefValvePiloted03", |_, env| Ok(piloted(env, PilotedKind::Drained, Some(1))));
    r.register("Hyd.PressureValve.PressureRegulator2Way01", |_, env| Ok(Instance::new(Reducer { p_atm: p_atm(env) })));
    r.register("Hyd.PressureValve.PressureRegulator2Way02", |_, env| Ok(Instance::new(Reducer { p_atm: p_atm(env) })));
    r.register("Hyd.PressureValve.PressureRegulator3Way", |_, env| Ok(Instance::new(Regulator3Way { p_atm: p_atm(env) })));
    r.register("Hyd.PressureValve.PressureSequenceValve01", |_, env| Ok(sequence(env, ["A", "P", "X"], false)));
    r.register("Hyd.PressureValve.PressureSequenceValve02", |_, env| Ok(sequence(env, ["P", "X", "A"], true)));

    // Válvulas de balanço de pressões fora do núcleo mínimo (15.7, D131): os pilotos livres ficam fechados.
    r.register("Hyd.PressureValve.PressureCompensatorCloser01", |_, _| Ok(two_way_compensator(false)));
    r.register("Hyd.PressureValve.PressureCompensatorCloser02", |_, _| Ok(two_way_compensator(false)));
    r.register("Hyd.PressureValve.PressureCompensatorOpener01", |_, _| Ok(two_way_compensator(true)));
    r.register("Hyd.PressureValve.PressureCompensatorOpener02", |_, _| Ok(two_way_compensator(true)));
    r.register("Hyd.PressureValve.PressureCompensatorCloser03", |_, _| Ok(Instance::new(PilotedNormallyOpen).closed_when_free(2)));
    for k in ["1", "2"] {
        r.register(&format!("Hyd.PressureValve.PressureCompensatorUpstream_{k}"), |_, _| Ok(ls_compensator(LsKind::Upstream)));
        r.register(&format!("Hyd.PressureValve.PressureCompensatorDownstream_{k}"), |_, _| Ok(ls_compensator(LsKind::Downstream)));
        r.register(&format!("Hyd.PressureValve.PressureCompensatorOpenerLS_{k}"), |_, _| Ok(ls_compensator(LsKind::OpenCentre)));
    }
    r.register("Hyd.PressureValve.CartridgeValveCloser01", |_, _| Ok(Instance::new(Cartridge { kind: CartridgeKind::Closer }).closed_when_free(0)));
    r.register("Hyd.PressureValve.CartridgeValveOpener01", |_, _| Ok(Instance::new(Cartridge { kind: CartridgeKind::Opener }).closed_when_free(0)));
    r.register("Hyd.PressureValve.CartridgeValveOpener02", |_, _| {
        Ok(Instance::new(Cartridge { kind: CartridgeKind::OpenerSingle }).closed_when_free(0))
    });
    for class in ["Hyd.PressureValve.CounterbalanceValve", "Hyd.PressureValve.CounterbalanceValve2"] {
        r.register(class, |_, env| Ok(Instance::new(Counterbalance { p_atm: p_atm(env) }).closed_when_free(2)));
    }
    r.register("Hyd.Proportional.PriorityValveLS", |_, _| Ok(Instance::new(PriorityLs).closed_when_free(2)));
    r.register("Hyd.PressureValve.PressureReliefValveBalanced", |_, _| Ok(Instance::new(BalancedRelief)));
    r.register("Hyd.PressureValve.PressureReliefValveBiDirectional", |_, _| Ok(Instance::new(BiDirectionalRelief)));
    r.register("Hyd.PressureValve.ShockAndAntiCavitationValve", |_, _| Ok(Instance::new(ShockAntiCavitation).with_bridge(0, 1).with_bridge(2, 3)));
    r.register("Hyd.PressureValve.PressureReducingValve3WayPiloted", |_, env| Ok(Instance::new(PilotedReducer3Way { p_atm: p_atm(env) })));

    // Retenções e válvulas de bloqueio fora do núcleo mínimo (15.7, D131).
    r.register("Hyd.ShutoffValve.CheckValveVentedPilotToOpen", |_, _| Ok(Instance::new(VentedPilotCheck).closed_when_free(2).closed_when_free(3)));
    r.register("Hyd.ShutoffValve.DoubleNonReturnValve01", |_, env| Ok(Instance::new(DoublePilotCheck { p_atm: p_atm(env), spring: false })));
    r.register("Hyd.ShutoffValve.DoubleNonReturnValve02", |_, env| Ok(Instance::new(DoublePilotCheck { p_atm: p_atm(env), spring: true })));
    r.register("Hyd.ShutoffValve.ShuttleValve", |_, _| Ok(Instance::new(HydShuttle)));
    r.register("Hyd.ShutoffValve.TwoPressureValve", |_, _| Ok(Instance::new(HydTwoPressure)));
    r.register("Hyd.ShutoffValve.FlushValveWithPRV", |_, _| Ok(Instance::new(FlushValve)));

    // Divisoras de fluxo (15.8, D131).
    r.register("Hyd.FlowValve.FlowDivider", |_, env| Ok(Instance::new(FlowDivider { p_atm: p_atm(env) })));
    r.register("Hyd.FlowValve.FlowDividerCombiner", |_, env| Ok(Instance::new(DividerCombiner { p_atm: p_atm(env), sync: false })));
    r.register("Hyd.FlowValve.FlowDividerCombinerSync", |_, env| Ok(Instance::new(DividerCombiner { p_atm: p_atm(env), sync: true })));

    // Solenoides de 2/2 vias, contínuas e hidráulica móbil (15.11, 15.12, D132).
    r.register("Hyd.DirectionalValve2.DirectionalValve_01", |_, _| Ok(Instance::new(SolenoidValve22 { kind: Solenoid22::Closed })));
    r.register("Hyd.Emb0001.DFDA_1", |_, _| Ok(Instance::new(SolenoidValve22 { kind: Solenoid22::ClosedCheck })));
    r.register("Hyd.Emb0001.DFDA_2", |_, _| Ok(Instance::new(SolenoidValve22 { kind: Solenoid22::OpenCheck })));
    r.register("Hyd.Proportional.DirectionalValve43_01", |_, _| Ok(Instance::new(ContinuousValve43 { kind: Continuous43::Proportional })));
    r.register("Hyd.Proportional.DirectionalValve43_02", |_, _| Ok(Instance::new(ContinuousValve43 { kind: Continuous43::Control })));
    r.register("Hyd.Proportional.DirectionalValve43_04", |_, _| Ok(Instance::new(ContinuousValve43 { kind: Continuous43::SplitLap })));
    r.register("Hyd.Proportional.ThrottleValve", |_, _| Ok(Instance::new(ProportionalThrottle)));
    r.register("Hyd.Proportional.PressureReliefValve", |_, _| Ok(Instance::new(ProportionalPressure { kind: PropPressure::Relief })));
    r.register("Hyd.Proportional.PressureReliefValvePiloted", |_, _| {
        Ok(Instance::new(ProportionalPressure { kind: PropPressure::ReliefPiloted }).closed_when_free(2))
    });
    r.register("Hyd.Proportional.PressureReducingValvePiloted", |_, _| {
        Ok(Instance::new(ProportionalPressure { kind: PropPressure::ReducerPiloted }).closed_when_free(2))
    });
    r.register("Hyd.Proportional.PressureReducingValve3Way", |_, _| Ok(Instance::new(ProportionalPressure { kind: PropPressure::Reducer3Way })));
    r.register("Hyd.Proportional.DirectionalValve63WithHandLever", |_, _| Ok(Instance::new(HandLever63)));
    r.register("Hyd.Proportional.MobileValveBlockLS", |_, env| {
        let mut i = Instance::new(MobileBlockLs { p_atm: p_atm(env) });
        for port in [3, 4, 7, 8] {
            i = i.closed_when_free(port);
        }
        Ok(i)
    });
    r.register("Hyd.PressureValve.PilotValvesJoystick", |_, _| Ok(Instance::new(PilotJoystick)));

    // Válvulas direcionais configuráveis (15.11).
    r.register("Hyd.DirectionalValve.TwoPins", |d, env| directional(d, env, 2));
    r.register("Hyd.DirectionalValve.ThreePins", |d, env| directional(d, env, 3));
    r.register("Hyd.DirectionalValve.FourPins", |d, env| directional(d, env, 4));
    r.register("Hyd.DirectionalValve.FivePins", |d, env| directional(d, env, 5));
    r.register("Hyd.DirectionalValve.SixPins", |d, env| directional(d, env, 6));
    r.register("Hyd.DirectionalValve.SevenPins", |d, env| directional(d, env, 7));
    r.register("Hyd.DirectionalValve.EightPins", |d, env| directional(d, env, 8));

    // Atuadores (15.13, 15.14).
    r.register("Hyd.Actuator.CYL_CONF", cylinder);
    r.register("Hyd.Actuator.RotaryMotor", |_, _| Ok(Instance::new(HydMotor { leak: 2.1e-12, displacement: 8e-6 })));
    // Motor com sensor óptico, semi-rotativo, medidores e termômetro (15.14, 15.15, D133).
    r.register("Hyd.Actuator.MotorWithOpticalSensor", |_, _| Ok(Instance::new(PulseMotor)));
    r.register("Hyd.Actuator.SemiRotaryMotor", |_, _| Ok(Instance::new(SemiRotary { v2: false, hydraulic: true })));
    r.register("Hyd.Sensor.Flowmeter_2", |_, _| Ok(Instance::new(GearFlowmeter)));
    r.register("Hyd.Sensor.FlowmeterFS4", |_, _| Ok(Instance::new(HydMotor { leak: 0.0, displacement: 8.2e-6 })));
    r.register("Hyd.Sensor.Thermometer", |_, env| Ok(Instance::new(Thermometer { t: env.ambient_temperature })));
    // Cilindros de dupla função, unidades de carga e intensificador (15.13, D133).
    r.register("Hyd.Actuator.DualFunctionCylinder01", |_, env| Ok(dual_cylinder(1, env)));
    r.register("Hyd.Actuator.DualFunctionCylinder02", |_, env| Ok(dual_cylinder(2, env)));
    r.register("Hyd.Actuator.DualFunctionCylinder03", |_, env| Ok(dual_cylinder(3, env)));
    r.register("Hyd.Actuator.DualFunctionCylinder04", |_, env| Ok(dual_cylinder(4, env)));
    r.register("Hyd.Actuator.LoadingUnit_1", |_, env| {
        Ok(Instance::new(LoadingUnit { p_atm: p_atm(env), bulk: env.bulk_modulus, valves: true }).closed_when_free(0).closed_when_free(2))
    });
    r.register("Hyd.Actuator.LoadingUnit_2", |_, env| {
        Ok(Instance::new(LoadingUnit { p_atm: p_atm(env), bulk: env.bulk_modulus, valves: false }).with_bridge(0, 1).with_bridge(2, 3))
    });
    r.register("Hyd.Actuator.PressureIntensifier01", |_, _| Ok(Instance::new(Intensifier)));
    r.register("Hyd.Actuator.RotaryMotorFS4", |_, _| Ok(Instance::new(HydMotor { leak: 0.0, displacement: 8e-6 })));

    // Sensores e instrumentos (15.15).
    // Sensores com saída por rótulo (14.16, D125).
    r.register("Hyd.Proportional.PressureSensor", |_, env| Ok(Instance::new(AnalogPressure { p_atm: p_atm(env), domain: H, x_first: false })));
    r.register("Hyd.Proportional.PressureSensor02", |_, env| Ok(Instance::new(AnalogPressure { p_atm: p_atm(env), domain: H, x_first: true })));
    r.register("Hyd.Proportional.FlowSensor", |_, _| Ok(Instance::new(AnalogFlow { domain: H })));
    r.register("Hyd.Sensor.PressureSensor1A2D", |_, env| Ok(Instance::new(DisplaySensor { p_atm: p_atm(env), kind: DisplayKind::HydPressure1A2D })));
    r.register("Hyd.Sensor.Manometer", |_, env| Ok(Instance::new(Manometer { p_atm: p_atm(env), domain: H, differential: false, faults: false })));
    r.register("Hyd.Sensor.DiffManometer", |_, env| Ok(Instance::new(Manometer { p_atm: p_atm(env), domain: H, differential: true, faults: false })));
    r.register("Hyd.Sensor.PressureSwitch", |_, env| Ok(Instance::new(PressureSwitch::hydraulic_switch(p_atm(env)))));
    r.register("Hyd.Sensor.PressureIndicator", |_, env| Ok(Instance::new(PressureSwitch::indicator(p_atm(env), H))));
    r.register("Hyd.Sensor.Flowmeter", |_, _| Ok(Instance::new(Flowmeter)));
    r.register("Hyd.Sensor.Flowmeter03", |_, _| Ok(Instance::new(Flowmeter)));
}

/// Compensadora de 2 vias: as tomadas X e XS livres ficam fechadas.
fn two_way_compensator(opener: bool) -> Instance {
    Instance::new(TwoWayCompensator { opener }).closed_when_free(2).closed_when_free(3)
}

/// Compensadora de load sensing: o piloto X livre fica fechado.
fn ls_compensator(kind: LsKind) -> Instance {
    Instance::new(LsCompensator { kind }).closed_when_free(2)
}

/// Distribuidor: passagem ideal, todos os conectores no mesmo nó (15.6).
fn distributor(env: &Env, ports: Vec<&'static str>, gauge: bool) -> Instance {
    let n = ports.len();
    let mut i = Instance::new(Distributor { p_atm: p_atm(env), ports, gauge });
    for k in 1..n {
        i = i.with_bridge(0, k);
    }
    i
}

/// Retenção pilotada: o piloto X (conector 2) livre fica fechado.
fn pilot_check(env: &Env, to_open: bool, spring: bool) -> Instance {
    Instance::new(PilotCheck { p_atm: p_atm(env), to_open, spring }).closed_when_free(2)
}

fn piloted(env: &Env, kind: PilotedKind, x: Option<usize>) -> Instance {
    let i = Instance::new(PilotedRelief { p_atm: p_atm(env), kind });
    match x {
        Some(x) => i.closed_when_free(x),
        None => i,
    }
}

/// Válvula de sequência: o piloto externo X livre fica fechado.
fn sequence(env: &Env, ports: [&'static str; 3], with_rt: bool) -> Instance {
    let x = ports.iter().position(|p| *p == "X").unwrap_or(2);
    Instance::new(Sequence { p_atm: p_atm(env), ports, with_rt }).closed_when_free(x)
}

/// Válvula n/m vias: conectores C1..Cn; pilotagem interna tomada de P (C1)
/// nas de 2 a 4 vias e de A (C2) nas demais (15.11).
fn directional(d: &ComponentDesc, env: &Env, n: usize) -> Result<Instance, String> {
    let names: Vec<String> = (1..=n).map(|i| format!("C{i}")).collect();
    let ports: Vec<&str> = names.iter().map(String::as_str).collect();
    let cfg = valve_config::parse(d.config.as_ref(), &ports)?;
    let supply = if n <= 4 { 0 } else { 1 };
    // Falha 2 (11.1) da 4/n: todas as vias ligadas na posição 2.
    let second = if n == 4 { SecondFault::AllConnectedInBox(1) } else { SecondFault::None };
    Ok(Instance::new(HydDirectional::new(p_atm(env), cfg, supply)?.with_second_fault(second)))
}

/// Cilindro configurável: estrutura pelos parâmetros booleanos da classe.
fn cylinder(d: &ComponentDesc, env: &Env) -> Result<Instance, String> {
    let cfg = HydCylinderConfig {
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
    };
    if !cfg.port_a && !cfg.port_b {
        return Err("cilindro sem conectores de óleo".into());
    }
    Ok(Instance::new(HydCylinder::new(p_atm(env), env.bulk_modulus, cfg)))
}

/// Cilindro de dupla função: drenos das gaxetas fechados quando livres.
fn dual_cylinder(variant: u8, env: &Env) -> Instance {
    let mut i = Instance::new(DualCylinder::new(variant, p_atm(env), env.bulk_modulus));
    for t in 0..if variant >= 3 { 2 } else { 1 } {
        i = i.closed_when_free(3 + t);
    }
    i
}
