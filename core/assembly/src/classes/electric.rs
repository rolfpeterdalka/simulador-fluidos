//! Elétrica (16): classes do núcleo mínimo (20.3) e as variantes com o
//! mesmo modelo. Rótulos (10.1) chegam como ligações de sinal: S das bobinas,
//! chaves e réguas para S dos contatos, E dos solenoides para as válvulas.

use crate::registry::{Instance, Registry};
use sf_models::electric::analog_io::{AnalogHalf, DisplayHalf, HalfOut, PositionEncoder, SignalConverter, ValveContSolenoid};
use sf_models::electric::contacts::{CONTACT_PARAMS, Contact, ContactKind, MANUAL_FAULT_PARAMS, MANUAL_PARAMS, ProximitySensor};
use sf_models::electric::diodes::{BicolorLed, Photodiode, ZenerDiode};
use sf_models::electric::fets::Fet;
use sf_models::electric::fuse::Fuse;
use sf_models::electric::generators::{
    AcDcSupply, Alternator, Conductor, DcDcConverter, FunctionGenerator, PwmGenerator, SetPointCard, Socket, Terminator, parse_list,
};
use sf_models::electric::instruments::{Meter, Oscilloscope};
use sf_models::electric::lamps::{BUZZER_PARAMS, Indicator, LIGHT_PARAMS, UNIVERSAL_PARAMS, UNIVERSAL2_PARAMS, UniversalLamp};
use sf_models::electric::machines::bench::{EngineTestBench, LinearSolenoid};
use sf_models::electric::machines::dc::{DC_PM, DC_SEPARATE, DC_SERIES, DC_SHUNT, DcKind, DcMachine, UNIVERSAL, UNIVERSAL2};
use sf_models::electric::machines::induction::{CAPACITOR, CAPACITOR2, InductionKind, InductionMachine, THREE_PHASE, TWO_PHASE};
use sf_models::electric::machines::synchronous::SynchronousMachine;
use sf_models::electric::meters::{AutoPressureSwitch, KnockSensor, Ohmmeter, PowerKind, PowerMeter, Stopwatch};
use sf_models::electric::motor::SimpleDcMotor;
use sf_models::electric::opamp::{OPAMP, OPAMP2, OPAMP3, OPAMP4, OpAmp};
use sf_models::electric::passive::{Capacitor, Inductor, Potentiometer, Resistor, Wire};
use sf_models::electric::relay::{Relay, RelayCounter, Timing};
use sf_models::electric::relay_units::{
    AC_COIL, AC_COIL_OFF, AC_COIL_ON, AC_DELAY_OFF, AC_PULSE, AcKind, AcRelay, CoilRelay, FlasherUnit, OwnContact, Relay2Coils,
    StartingCurrentLimiter, TIMER3_OFF, TIMER3_ON, Timer3, WiperRelay,
};
use sf_models::electric::semiconductor::{Bjt, Diode};
use sf_models::electric::solenoid::ValveSolenoid;
use sf_models::electric::sources::{AcVoltageSource, CurrentSource, Potential, VoltageSource};
use sf_models::electric::special::{
    BlinkingIndicator, DoublePotentiometer, ForceSensor, HotFilm, Human, LampGroup, Ldr, LinearThermistor, Thermistor, Transformer, TwoFilamentLamp,
    Vdr,
};
use sf_models::electric::switches::{
    BREAKER, BREAKER3, Bouncing, Breaker, BreakerKind, MOTOR_BREAKER, PROTECTION_RELAY, PlugAndSocket, PositionSwitch, Rcd, SafetyRelay, Selector,
    Thermostat,
};
use sf_models::electric::thyristors::{Diac, Optocoupler, Thyristor, Ujt};
use sf_models::generic::Junction;
use sf_system::Domain;

const E: Domain = Domain::Electric;

const RELAY: &[(&str, f64)] = &[("onDelayTime", 0.01), ("offDelayTime", 0.008), ("R", 550.0), ("vMin", 20.0), ("actuated", 0.0)];
const RELAY_COIL: &[(&str, f64)] = &[
    ("U_N", 24.0),
    ("P_N", 1.5),
    ("onDelayTime", 0.01),
    ("offDelayTime", 0.008),
    ("ratio_pick_up", 0.7),
    ("ratio_drop_out", 0.3),
    ("actuated", 0.0),
    ("error_mode", 0.0),
    ("R_err", 1.0),
];
const RELAY_ON: &[(&str, f64)] = &[("onDelayTime", 5.0), ("R", 550.0), ("vMin", 20.0), ("actuated", 0.0)];
const RELAY_OFF: &[(&str, f64)] = &[("offDelayTime", 5.0), ("R", 550.0), ("vMin", 20.0), ("actuated", 0.0)];
const COUNTER: &[(&str, f64)] = &[("R", 550.0), ("vMin", 20.0), ("counterStart", 5.0), ("actuated", 0.0)];
const COUNTER2: &[(&str, f64)] = &[("counterStart", 5.0), ("R", 550.0), ("vMin", 20.0), ("actuated", 0.0)];

fn potential(port: &'static str, default: f64) -> Instance {
    Instance::new(Potential { port, default, switchable: false, faults: false })
}

fn contact(kind: ContactKind) -> Instance {
    Instance::new(Contact { kind, manual: false, params: CONTACT_PARAMS, outputs: &["mode"] })
}

fn manual(kind: ContactKind, outputs: &'static [&'static str]) -> Instance {
    Instance::new(Contact { kind, manual: true, params: MANUAL_PARAMS, outputs })
}

/// Chave manual com os modelos de falha do Anexo A (11.1).
fn manual_faulty(kind: ContactKind) -> Instance {
    Instance::new(Contact { kind, manual: true, params: MANUAL_FAULT_PARAMS, outputs: &["signal"] })
}

fn relay(ports: [&'static str; 2], params: &'static [(&'static str, f64)], timing: Timing) -> Instance {
    Instance::new(Relay { ports, params, timing })
}

/// Condutor da rede pela classe (16.1): fases com a defasagem padrão, neutro e terras em 0 V.
fn conductor(class: &str) -> Conductor {
    let third = std::f64::consts::TAU / 3.0;
    match class {
        "ET.Source.L1" => Conductor { port: "L", phase: Some(0.0) },
        "ET.Source.L2" => Conductor { port: "L", phase: Some(third) },
        "ET.Source.L3" => Conductor { port: "L", phase: Some(2.0 * third) },
        "ET.Source.N" => Conductor { port: "N", phase: None },
        "ET.Source.PE" => Conductor { port: "PE", phase: None },
        _ => Conductor { port: "PEN", phase: None },
    }
}

/// Metades elétricas dos sensores, conversores de sinal e solenoide proporcional (D125).
fn register_analog_io(r: &mut Registry) {
    use HalfOut::{A, B, U};
    for id in [
        "ET.Sensor.PressureSensor",
        "ET.Sensor.PressureSensorPneu",
        "ET.Sensor.PressureSensorHyd",
        "ET.Sensor.FlowSensor",
        "ET.Sensor.FlowSensorPneu",
        "ET.Sensor.FlowSensorHyd",
    ] {
        r.register(id, |_, _| Ok(Instance::new(AnalogHalf)));
    }
    r.register("ET.Sensor.PressureSensor1A1D_Pneu", |_, _| {
        Ok(Instance::new(DisplayHalf { pins: 4, qa: 4, qb: None, analog: Some(2), outputs: &[("mode", A), ("U_out", U)] }))
    });
    r.register("ET.Sensor.PressureSensor2D_Pneu", |_, _| {
        Ok(Instance::new(DisplayHalf { pins: 4, qa: 4, qb: Some(2), analog: None, outputs: &[("mode1", A), ("mode2", B)] }))
    });
    r.register("ET.Sensor.FlowSensor1A2D_Pneu", |_, _| {
        Ok(Instance::new(DisplayHalf { pins: 5, qa: 4, qb: Some(2), analog: Some(5), outputs: &[("modeA", A), ("modeB", B), ("U_out", U)] }))
    });
    r.register("ET.Sensor.PressureSensor1A2D_Hyd", |_, _| {
        Ok(Instance::new(DisplayHalf { pins: 5, qa: 4, qb: Some(5), analog: Some(2), outputs: &[("modeA", A), ("modeB", B), ("U_out", U)] }))
    });
    r.register("ET.Switch.SignalConverter", |_, _| Ok(Instance::new(SignalConverter { differential: true })));
    r.register("ET.Switch.SignalConverter2", |_, _| Ok(Instance::new(SignalConverter { differential: false })));
    r.register("ET.Relay.ValveContSolenoid", |_, _| Ok(Instance::new(ValveContSolenoid)));
    r.register("ET.Sensor.PositionSensor", |_, _| Ok(Instance::new(PositionEncoder { transmitter: false })));
    r.register("ET.Sensor.PositionTransmitter", |_, _| Ok(Instance::new(PositionEncoder { transmitter: true })));
}

pub fn register(r: &mut Registry) {
    // Fontes (16.1, 16.2).
    r.register("ET.Source.ConstantVoltage", |_, _| Ok(Instance::new(VoltageSource)));
    r.register("ET.Source.IndependentVoltageSource", |_, _| Ok(Instance::new(VoltageSource)));
    r.register("ET.Source.AC_PowerSource", |_, _| Ok(Instance::new(AcVoltageSource)));
    r.register("ET.Source.IndependentCurrentSource", |_, _| Ok(Instance::new(CurrentSource)));
    r.register("ET.Source.Pot24V", |_, _| Ok(potential("A", 24.0)));
    r.register("ET.Source.Pot24V_ladder", |_, _| Ok(potential("A", 24.0)));
    r.register("ET.Source.Pot0V", |_, _| Ok(potential("A", 0.0)));
    r.register("ET.Source.Pot0V_ladder", |_, _| Ok(potential("A", 0.0)));
    r.register("ET.Source.Pot", |_, _| Ok(potential("A", 5.0)));
    r.register("ET.Source.Ground", |_, _| Ok(potential("p", 0.0)));
    r.register("ET.Source.LineOrPotential", |_, _| Ok(Instance::new(Potential { port: "A", default: 12.0, switchable: true, faults: true })));
    r.register("ET.Interface.MultiPin", |_, _| {
        let mut i = Instance::new(Junction { domain: E, ports: vec!["A".into(); 4], outputs: Vec::new() });
        for k in 1..4 {
            i = i.with_bridge(0, k);
        }
        Ok(i)
    });

    // Passivos (16.3).
    r.register("ET.Basic.Resistor", |_, _| Ok(Instance::new(Resistor)));
    r.register("ET.Basic.Wire", |_, _| Ok(Instance::new(Wire)));
    r.register("ET.Basic.Capacitor", |_, _| Ok(Instance::new(Capacitor { polarized: false })));
    r.register("ET.Basic.CapacitorPol", |_, _| Ok(Instance::new(Capacitor { polarized: true })));
    r.register("ET.Basic.Inductor", |_, _| Ok(Instance::new(Inductor)));
    r.register("ET.Basic.Potentiometer", |_, _| Ok(Instance::new(Potentiometer)));

    // Contatos acionados por rótulo (10.1, 10.2): bobinas, réguas, chaves, pressostatos.
    for class in ["ET.Switch.MakeSwitch", "ET.Switch.MakeSwitchFS4", "ET.Switch.MakeSwitchLadder", "ET.Switch.MakeContact_NEMA"] {
        r.register(class, |_, _| Ok(contact(ContactKind::Make)));
    }
    for class in ["ET.Switch.BreakSwitch", "ET.Switch.BreakSwitchFS4", "ET.Switch.BreakSwitchLadder", "ET.Switch.BreakContact_NEMA"] {
        r.register(class, |_, _| Ok(contact(ContactKind::Break)));
    }
    r.register("ET.Switch.ChangeoverContact_NEMA", |_, _| Ok(contact(ContactKind::Changeover)));
    // O comutador simples e o FS4 não têm `idle-actuated`.
    for class in ["ET.Switch.ChangeoverSwitch", "ET.Switch.ChangeoverSwitchFS4"] {
        r.register(class, |_, _| {
            Ok(Instance::new(Contact {
                kind: ContactKind::Changeover,
                manual: false,
                params: &[("switch-type", 0.0), ("actuated", 0.0)],
                outputs: &["mode"],
            }))
        });
    }

    // Chaves manuais (16.5): origem do rótulo dos contatos acoplados.
    for class in [
        "ET.Switch.MakeSwitchManualNoDetent",
        "ET.Switch.MakeSwitchManualNoDetent_NEMA",
        "ET.Switch.MakeSwitchManualDetent",
        "ET.Switch.MakeSwitchManualDetent_NEMA",
    ] {
        r.register(class, |_, _| Ok(manual_faulty(ContactKind::Make)));
    }
    // As FS4 não têm modelos de falha no Anexo A.
    r.register("ET.Switch.MakeSwitchManualFS4", |_, _| Ok(manual(ContactKind::Make, &["signal"])));
    r.register("ET.Switch.BreakSwitchManualFS4", |_, _| Ok(manual(ContactKind::Break, &["signal"])));
    for class in [
        "ET.Switch.BreakSwitchManualNoDetent",
        "ET.Switch.BreakSwitchManualNoDetent_NEMA",
        "ET.Switch.BreakSwitchManualDetent",
        "ET.Switch.BreakSwitchManualDetent_NEMA",
    ] {
        r.register(class, |_, _| Ok(manual_faulty(ContactKind::Break)));
    }
    for class in [
        "ET.Switch.ChangeoverSwitchManualNoDetent",
        "ET.Switch.ChangeoverSwitchManualNoDetent_NEMA",
        "ET.Switch.ChangeoverSwitchManualDetent",
        "ET.Switch.ChangeoverSwitchManualDetent_NEMA",
        "ET.Switch.ChangeoverSwitchManualFS4",
    ] {
        r.register(class, |_, _| Ok(manual(ContactKind::Changeover, &["signal_12", "signal_14"])));
    }
    for class in ["ET.Switch.MushroomHeadSafetyMakeSwitchManual", "ET.Switch.MushroomHeadSafetyMakeSwitchManual_NEMA"] {
        r.register(class, |_, _| Ok(manual(ContactKind::Make, &[])));
    }
    for class in ["ET.Switch.MushroomHeadSafetyBreakSwitchManual", "ET.Switch.MushroomHeadSafetyBreakSwitchManual_NEMA"] {
        r.register(class, |_, _| Ok(manual(ContactKind::Break, &[])));
    }

    // Sensores de proximidade (16.5).
    for class in [
        "ET.Switch.ProximitySwitch_cap",
        "ET.Switch.ProximitySwitch_ind",
        "ET.Switch.ProximitySwitch_mag",
        "ET.Switch.ProximitySwitch_opt",
        "ET.Switch.ProximitySwitchFS4",
    ] {
        r.register(class, |_, _| Ok(Instance::new(ProximitySensor { full: false })));
    }
    for class in [
        "ET.Switch.ProximitySwitch_cap2",
        "ET.Switch.ProximitySwitch_cap_NEMA",
        "ET.Switch.ProximitySwitch_ind2",
        "ET.Switch.ProximitySwitch_ind_NEMA",
        "ET.Switch.ProximitySwitch_mag2",
        "ET.Switch.ProximitySwitch_mag_NEMA",
        "ET.Switch.ProximitySwitch_opt2",
        "ET.Switch.ProximitySwitch_opt_NEMA",
    ] {
        r.register(class, |_, _| Ok(Instance::new(ProximitySensor { full: true })));
    }

    // Relés (16.4).
    r.register("ET.Relay.Relay", |_, _| Ok(relay(["A", "B"], RELAY, Timing::Plain)));
    r.register("ET.Relay.RelayLadder", |_, _| Ok(relay(["A", "B"], RELAY, Timing::Plain)));
    r.register("ET.Relay.RelayCoil", |_, _| Ok(relay(["A1", "A2"], RELAY_COIL, Timing::Plain)));
    r.register("ET.Relay.RelayCoil_NEMA", |_, _| Ok(relay(["A1", "A2"], RELAY_COIL, Timing::Plain)));
    r.register("ET.Relay.RelayDelayOn", |_, _| Ok(relay(["A", "B"], RELAY_ON, Timing::DelayOn)));
    r.register("ET.Relay.RelayDelayOnLadder", |_, _| Ok(relay(["A", "B"], RELAY_ON, Timing::DelayOn)));
    r.register("ET.Relay.RelayDelayOff", |_, _| Ok(relay(["A", "B"], RELAY_OFF, Timing::DelayOff)));
    r.register("ET.Relay.RelayDelayOffLadder", |_, _| Ok(relay(["A", "B"], RELAY_OFF, Timing::DelayOff)));
    r.register("ET.Relay.RelayCounter", |_, _| Ok(Instance::new(RelayCounter { params: COUNTER })));
    r.register("ET.Relay.RelayCounter_NEMA", |_, _| Ok(Instance::new(RelayCounter { params: COUNTER2 })));
    r.register("ET.Relay.RelayCounter2", |_, _| Ok(Instance::new(RelayCounter { params: COUNTER2 })));
    r.register("ET.Relay.RelayCoil_AC", |_, _| {
        Ok(Instance::new(AcRelay { kind: AcKind::Coil, ports: &["A1", "A2"], params: AC_COIL, timing: Timing::Plain }))
    });
    r.register("ET.Relay.RelayCoilDelayOff_AC", |_, _| {
        Ok(Instance::new(AcRelay { kind: AcKind::Coil, ports: &["A1", "A2"], params: AC_COIL_OFF, timing: Timing::DelayOff }))
    });
    r.register("ET.Relay.RelayCoilDelayOn_AC", |_, _| {
        Ok(Instance::new(AcRelay { kind: AcKind::Coil, ports: &["A1", "A2"], params: AC_COIL_ON, timing: Timing::DelayOn }))
    });
    r.register("ET.Relay.PulseRelayAC", |_, _| {
        Ok(Instance::new(AcRelay { kind: AcKind::Pulse, ports: &["C1", "C2", "C4", "C4"], params: AC_PULSE, timing: Timing::Plain }))
    });
    r.register("ET.Relay.RelayDelayOff_AC", |_, _| {
        Ok(Instance::new(AcRelay { kind: AcKind::DelayOffContact, ports: &["N", "L", "C3", "C4"], params: AC_DELAY_OFF, timing: Timing::DelayOff }))
    });
    r.register("ET.Relay.RelayWithMakeContact", |_, _| Ok(Instance::new(CoilRelay { contact: OwnContact::Make })));
    r.register("ET.Relay.RelayWithBreakContact", |_, _| Ok(Instance::new(CoilRelay { contact: OwnContact::Break })));
    r.register("ET.Relay.RelayWithChangeoverContact", |_, _| Ok(Instance::new(CoilRelay { contact: OwnContact::Changeover })));
    r.register("ET.Relay.Injector", |_, _| Ok(Instance::new(CoilRelay { contact: OwnContact::None })));
    r.register("ET.Relay.RelayCoil3PinsDelayOff", |_, _| Ok(Instance::new(Timer3 { timing: Timing::DelayOff, params: TIMER3_OFF })));
    r.register("ET.Relay.RelayCoil3PinsDelayOn", |_, _| Ok(Instance::new(Timer3 { timing: Timing::DelayOn, params: TIMER3_ON })));
    r.register("ET.Relay.Relay2Coils", |_, _| Ok(Instance::new(Relay2Coils)));
    r.register("ET.Relay.FlasherUnit", |_, _| Ok(Instance::new(FlasherUnit)));
    r.register("ET.Relay.WindshieldWiperRelay", |_, _| Ok(Instance::new(WiperRelay)));
    r.register("ET.Relay.StartingCurrentLimiter", |_, _| Ok(Instance::new(StartingCurrentLimiter)));
    register_switches(r);
    r.register("ET.Relay.ValveSolenoid", |_, _| Ok(Instance::new(ValveSolenoid)));
    r.register("ET.Relay.ValveSolenoidLadder", |_, _| Ok(Instance::new(ValveSolenoid)));

    // Lâmpadas e sinalizadores (16.3).
    for class in ["ET.Sensor.IndicatorLight", "ET.Sensor.IndicatorLight_NEMA"] {
        r.register(class, |_, _| Ok(Instance::new(Indicator { lamp: true, params: LIGHT_PARAMS })));
    }
    r.register("ET.Sensor.IndicatorBuzzer", |_, _| Ok(Instance::new(Indicator { lamp: false, params: BUZZER_PARAMS })));
    for class in ["ET.Sensor.UniversalLamp", "ET.Sensor.UniversalLamp_NEMA"] {
        r.register(class, |_, _| Ok(Instance::new(UniversalLamp { params: UNIVERSAL_PARAMS })));
    }
    r.register("ET.Sensor.UniversalLamp2", |_, _| Ok(Instance::new(UniversalLamp { params: UNIVERSAL2_PARAMS })));

    // Semicondutores (16.6).
    r.register("ET.Semiconductor.Diode", |_, _| Ok(Instance::new(Diode { led: None, defaults: Diode::STANDARD })));
    r.register("ET.Semiconductor.Diode_1N4007", |_, _| Ok(Instance::new(Diode { led: None, defaults: Diode::STANDARD })));
    r.register("ET.Semiconductor.LED_red", |_, _| Ok(Instance::new(Diode { led: Some(255.0), defaults: Diode::LED_RED })));
    r.register("ET.Semiconductor.LED_green", |_, _| Ok(Instance::new(Diode { led: Some(4_259_584.0), defaults: Diode::LED_GREEN })));
    r.register("ET.Semiconductor.LED_blue", |_, _| Ok(Instance::new(Diode { led: Some(16_744_448.0), defaults: Diode::LED_BLUE })));
    r.register("ET.Semiconductor.NPN", |_, _| Ok(Instance::new(Bjt { pnp: false, defaults: Bjt::GENERIC_NPN })));
    r.register("ET.Semiconductor.NPN_BC140", |_, _| Ok(Instance::new(Bjt { pnp: false, defaults: Bjt::GENERIC_NPN })));
    r.register("ET.Semiconductor.NPN_BC547", |_, _| Ok(Instance::new(Bjt { pnp: false, defaults: Bjt::BC547 })));
    r.register("ET.Semiconductor.PNP", |_, _| Ok(Instance::new(Bjt { pnp: true, defaults: Bjt::GENERIC_PNP })));
    r.register("ET.Semiconductor.ZDiode", |_, _| Ok(Instance::new(ZenerDiode)));
    r.register("ET.Semiconductor.Photodiode", |_, _| Ok(Instance::new(Photodiode)));
    r.register("ET.Semiconductor.LED_green_red", |_, _| Ok(Instance::new(BicolorLed)));
    r.register("ET.Semiconductor.Thyristor", |_, _| Ok(Instance::new(Thyristor { triac: false })));
    r.register("ET.Semiconductor.Triac", |_, _| Ok(Instance::new(Thyristor { triac: true })));
    r.register("ET.Semiconductor.Diac", |_, _| Ok(Instance::new(Diac)));
    r.register("ET.Semiconductor.UJT", |_, _| Ok(Instance::new(Ujt)));
    r.register("ET.Semiconductor.Opto_SCR", |_, _| Ok(Instance::new(Optocoupler { triac: false })));
    r.register("ET.Semiconductor.OptoTriac", |_, _| Ok(Instance::new(Optocoupler { triac: true })));
    for class in ["ET.Semiconductor.NJFET", "ET.Semiconductor.NJFET_2N3819"] {
        r.register(class, |_, _| Ok(Instance::new(Fet { p_channel: false, jfet: true, defaults: Fet::NJFET })));
    }
    for class in ["ET.Semiconductor.PJFET", "ET.Semiconductor.PJFET_2N3820"] {
        r.register(class, |_, _| Ok(Instance::new(Fet { p_channel: true, jfet: true, defaults: Fet::PJFET })));
    }
    r.register("ET.Semiconductor.BUZ10", |_, _| Ok(Instance::new(Fet { p_channel: false, jfet: false, defaults: Fet::BUZ10 })));
    r.register("ET.Semiconductor.BS250", |_, _| Ok(Instance::new(Fet { p_channel: true, jfet: false, defaults: Fet::BS250 })));
    r.register("ET.Semiconductor.OpAmp", |_, _| Ok(Instance::new(OpAmp { params: OPAMP, supply_pins: false })));
    r.register("ET.Semiconductor.OpAmp2", |_, _| Ok(Instance::new(OpAmp { params: OPAMP2, supply_pins: true })));
    r.register("ET.Semiconductor.OpAmp3", |_, _| Ok(Instance::new(OpAmp { params: OPAMP3, supply_pins: false })));
    r.register("ET.Semiconductor.OpAmp4", |_, _| Ok(Instance::new(OpAmp { params: OPAMP4, supply_pins: true })));
    r.register("ET.Semiconductor.PNP_BC160", |_, _| Ok(Instance::new(Bjt { pnp: true, defaults: Bjt::GENERIC_PNP })));

    // Instrumentos, proteção e motor (16.3, 16.8, 16.9).
    r.register("ET.Sensor.Voltmeter", |_, _| Ok(Instance::new(Meter { ammeter: false })));
    r.register("ET.Sensor.AmpereMeter", |_, _| Ok(Instance::new(Meter { ammeter: true })));
    r.register("ET.Sensor.Oscilloscope", |_, _| Ok(Instance::new(Oscilloscope)));
    r.register("ET.Sensor.OhmMeter", |_, _| Ok(Instance::new(Ohmmeter)));
    r.register("ET.Sensor.WattMeter", |_, _| Ok(Instance::new(PowerMeter { kind: PowerKind::Single })));
    r.register("ET.Sensor.PowerFactorMeter", |_, _| Ok(Instance::new(PowerMeter { kind: PowerKind::PowerFactor })));
    for class in ["ET.Sensor.WattMeter3Lines", "ET.Sensor.WattMeter3LinesB"] {
        r.register(class, |_, _| Ok(Instance::new(PowerMeter { kind: PowerKind::ThreeWire })));
    }
    r.register("ET.Sensor.WattMeter4Lines", |_, _| Ok(Instance::new(PowerMeter { kind: PowerKind::FourWire })));
    r.register("ET.Sensor.ThreePhaseEnergyMeter", |_, _| Ok(Instance::new(PowerMeter { kind: PowerKind::Energy })));
    r.register("ET.Sensor.Stopwatch", |_, _| Ok(Instance::new(Stopwatch)));
    register_analog_io(r);
    r.register("ET.Sensor.KnockSensor", |_, _| Ok(Instance::new(KnockSensor)));
    r.register("ET.Sensor.PseudoPressureSwitch", |_, _| Ok(Instance::new(AutoPressureSwitch)));
    r.register("ET.Protection.Fuse", |_, _| Ok(Instance::new(Fuse)));
    r.register("ET.Actuator.DCMotorSimple", |_, _| Ok(Instance::new(SimpleDcMotor)));
    register_machines(r);
    register_control(r);

    // Rede e geradores (16.1, 16.2).
    for class in ["ET.Source.L1", "ET.Source.L2", "ET.Source.L3", "ET.Source.N", "ET.Source.PE", "ET.Source.PEN"] {
        r.register(class, |d, _| Ok(Instance::new(conductor(&d.class))));
    }
    r.register("ET.Source.ProtectiveContactSocket", |_, _| Ok(Instance::new(Socket)));
    r.register("ET.Source.ThreePhaseAlternator", |_, _| Ok(Instance::new(Alternator)));
    r.register("ET.Source.AC_DC_Transformer", |_, _| Ok(Instance::new(AcDcSupply)));
    r.register("ET.Source.DC_DC_Transformer1I1O", |_, _| Ok(Instance::new(DcDcConverter)));
    r.register("ET.Source.PulseWidthGenerator1I1O", |_, _| Ok(Instance::new(PwmGenerator)));
    r.register("ET.Source.SetPointGenerator", |_, _| Ok(Instance::new(SetPointCard)));
    r.register("ET.Source.Terminator", |_, _| Ok(Instance::new(Terminator)));
    for class in ["ET.Source.WaveformGenerator", "ET.Source.WaveformGenerator02", "ET.Source.WaveformGenerator03"] {
        r.register(class, |d, _| {
            let list = |name: &str| parse_list(d.options.get(name).map_or("{0}", String::as_str));
            let two_pins = d.class != "ET.Source.WaveformGenerator02";
            Ok(Instance::new(FunctionGenerator::new(two_pins, &list("profile_x"), &list("profile_y"))))
        });
    }

    // Resistores especiais, transformador e grupos (16.3, 16.5).
    r.register("ET.Basic.ResistorLDR", |_, _| Ok(Instance::new(Ldr)));
    r.register("ET.Basic.ResistorNTC", |_, env| Ok(Instance::new(LinearThermistor { ambient: env.ambient_temperature })));
    r.register("ET.Basic.ResistorNTC2", |_, _| Ok(Instance::new(Thermistor { ptc: false })));
    r.register("ET.Basic.ResistorPTC", |_, _| Ok(Instance::new(Thermistor { ptc: true })));
    r.register("ET.Basic.ResistorVDR", |_, _| Ok(Instance::new(Vdr)));
    r.register("ET.Basic.ResistorHFM", |_, env| Ok(Instance::new(HotFilm { ambient: env.ambient_temperature })));
    r.register("ET.Basic.PressureSensor", |_, _| Ok(Instance::new(ForceSensor)));
    r.register("ET.Basic.Transformer", |_, _| Ok(Instance::new(Transformer { pe: false })));
    r.register("ET.Basic.TransformerPE", |_, _| Ok(Instance::new(Transformer { pe: true })));
    r.register("ET.Group.Human", |_, _| Ok(Instance::new(Human)));
    r.register("ET.Group.Potentiometer2x", |_, _| Ok(Instance::new(DoublePotentiometer)));
    r.register("ET.Group.LampLDR", |_, _| Ok(Instance::new(LampGroup { photodiode: false })));
    r.register("ET.Group.LampPhotodiode", |_, _| Ok(Instance::new(LampGroup { photodiode: true })));
    r.register("ET.Sensor.TwoFilamentLamp", |_, _| Ok(Instance::new(TwoFilamentLamp)));
    r.register("ET.Sensor.BlinkingIndicator", |_, _| Ok(Instance::new(BlinkingIndicator)));
}

/// Chaves e proteções fora do núcleo mínimo (16.5).
fn register_switches(r: &mut Registry) {
    r.register("ET.Switch.MakeSwitchBouncing", |_, _| Ok(Instance::new(Bouncing { kind: ContactKind::Make })));
    r.register("ET.Switch.BreakSwitchBouncing", |_, _| Ok(Instance::new(Bouncing { kind: ContactKind::Break })));
    r.register("ET.Switch.ChangeoverSwitchBouncing", |_, _| Ok(Instance::new(Bouncing { kind: ContactKind::Changeover })));
    for class in ["ET.Switch.ChangeoverSwitchManualLadder", "ET.Switch.ChangeoverSwitchManualLadder2"] {
        r.register(class, |_, _| {
            Ok(Instance::new(PositionSwitch {
                ports: &["A", "B", "C", "D"],
                paths: &[(0, 1, 0b01), (2, 3, 0b10)],
                params: MANUAL_PARAMS,
                selector: Selector::Manual,
                outputs: &[],
            }))
        });
    }
    r.register("ET.Switch.CrossoverSwitch", |_, _| {
        Ok(Instance::new(PositionSwitch {
            ports: &["C1", "C2", "C3", "C4"],
            paths: &[(0, 1, 0b01), (2, 3, 0b01), (0, 3, 0b10), (2, 1, 0b10)],
            params: MANUAL_PARAMS,
            selector: Selector::ManualNoLabel,
            outputs: &[],
        }))
    });
    r.register("ET.Switch.MakeContact3x", |_, _| {
        Ok(Instance::new(PositionSwitch {
            ports: &["C1", "C1", "C1", "C1", "C1", "C1"],
            paths: &[(0, 1, 0b10), (2, 3, 0b10), (4, 5, 0b10)],
            params: CONTACT_PARAMS,
            selector: Selector::Label,
            outputs: &["mode"],
        }))
    });
    r.register("ET.Switch.MakeSwitchManualDetent3x", |_, _| {
        Ok(Instance::new(PositionSwitch {
            ports: &["C1", "C2", "C3", "C4", "C5", "C6"],
            paths: &[(0, 1, 0b10), (2, 3, 0b10), (4, 5, 0b10)],
            params: MANUAL_PARAMS,
            selector: Selector::Manual,
            outputs: &["signal"],
        }))
    });
    r.register("ET.Switch.MakeSwitchManualDetent4x", |_, _| {
        Ok(Instance::new(PositionSwitch {
            ports: &["C1", "C2", "C3", "C4", "C5", "C6", "C7", "C8"],
            paths: &[(0, 1, 0b10), (2, 3, 0b10), (4, 5, 0b10), (6, 7, 0b10)],
            params: MANUAL_PARAMS,
            selector: Selector::Manual,
            outputs: &["signal"],
        }))
    });
    r.register("ET.Switch.RotaryCamSwitch5x", |_, _| {
        Ok(Instance::new(PositionSwitch {
            ports: &["C1", "C2", "C3", "C4", "C5", "C6", "C7", "C8", "C9", "C10"],
            paths: &[(0, 1, 0b001), (2, 3, 0b001), (4, 5, 0b100), (6, 7, 0b100), (8, 9, 0b101)],
            params: &[("pos", 2.0)],
            selector: Selector::Position,
            outputs: &[],
        }))
    });
    for class in ["ET.Switch.SelectorSwitch3Position", "ET.Switch.SelectorSwitch3Position_JIC"] {
        r.register(class, |_, _| {
            Ok(Instance::new(PositionSwitch {
                ports: &["A1L", "A1R", "A2L", "A2R"],
                paths: &[(0, 2, 0b001), (1, 3, 0b100)],
                params: &[("pos", 2.0)],
                selector: Selector::Position,
                outputs: &[],
            }))
        });
    }
    r.register("ET.Switch.SeriesSwitch", |_, _| {
        Ok(Instance::new(PositionSwitch {
            ports: &["C1", "C2", "C3"],
            paths: &[(0, 1, 0b1010), (0, 2, 0b1100)],
            params: &[("pos", 1.0)],
            selector: Selector::Position,
            outputs: &[],
        }))
    });
    for class in ["ET.Switch.CircuitBreakerSimple", "ET.Switch.NeutralConductorIsolator"] {
        r.register(class, |_, env| {
            Ok(Instance::new(Breaker { kind: BreakerKind::Line, poles: 1, params: BREAKER, ambient: env.ambient_temperature, label: false }))
        });
    }
    r.register("ET.Switch.CircuitBreakerSimpleThreePhase", |_, env| {
        Ok(Instance::new(Breaker { kind: BreakerKind::Line, poles: 3, params: BREAKER3, ambient: env.ambient_temperature, label: false }))
    });
    for class in ["ET.Switch.MotorCircuitBreaker", "ET.Switch.MotorCircuitBreaker02"] {
        r.register(class, |_, env| {
            Ok(Instance::new(Breaker { kind: BreakerKind::Motor, poles: 3, params: MOTOR_BREAKER, ambient: env.ambient_temperature, label: true }))
        });
    }
    r.register("ET.Switch.MotorProtectionRelay", |_, env| {
        Ok(Instance::new(Breaker {
            kind: BreakerKind::ProtectionRelay,
            poles: 3,
            params: PROTECTION_RELAY,
            ambient: env.ambient_temperature,
            label: true,
        }))
    });
    r.register("ET.Switch.RCD_2Lines", |_, _| Ok(Instance::new(Rcd { poles: 2 })));
    r.register("ET.Switch.RCD_4Lines", |_, _| Ok(Instance::new(Rcd { poles: 4 })));
    r.register("ET.Switch.ThermalMakeSwitch", |_, _| Ok(Instance::new(Thermostat { stages: 1, make: true })));
    r.register("ET.Switch.ThermalBreakSwitch", |_, _| Ok(Instance::new(Thermostat { stages: 1, make: false })));
    r.register("ET.Switch.ThermalSwitch2Stages", |_, _| Ok(Instance::new(Thermostat { stages: 2, make: true })));
    for class in [
        "ET.Switch.PressureSwitchFS4",
        "ET.Switch.PressureSwitchHyd",
        "ET.Switch.PressureSwitchPneu",
        "ET.Switch.PressureSwitchPneu02",
        "ET.Switch.DiffPressureSwitchFS4",
    ] {
        r.register(class, |_, _| Ok(Instance::new(Contact { kind: ContactKind::Changeover, manual: false, params: &[], outputs: &["mode"] })));
    }
    r.register("ET.Protection.PlugAndSocket", |_, _| Ok(Instance::new(PlugAndSocket)));
    r.register("ET.Switch.SafetyRelay_…", |_, _| Ok(Instance::new(SafetyRelay)));
}

/// Máquinas elétricas (16.9).
fn register_machines(r: &mut Registry) {
    r.register("ET.Actuator.DC_Motor_PermanentMagnet", |_, _| {
        Ok(Instance::new(DcMachine { kind: DcKind::PermanentMagnet, params: DC_PM }).with_bridge(2, 3))
    });
    r.register("ET.Actuator.DC_Motor_SeparatelyExcited", |_, _| {
        Ok(Instance::new(DcMachine { kind: DcKind::SeparatelyExcited, params: DC_SEPARATE }))
    });
    r.register("ET.Actuator.DC_SeriesMotor", |_, _| Ok(Instance::new(DcMachine { kind: DcKind::Series, params: DC_SERIES })));
    r.register("ET.Actuator.DC_ShuntMotor", |_, _| Ok(Instance::new(DcMachine { kind: DcKind::Shunt, params: DC_SHUNT })));
    r.register("ET.Actuator.UniversalMotor", |_, _| Ok(Instance::new(DcMachine { kind: DcKind::Universal, params: UNIVERSAL })));
    r.register("ET.Actuator.UniversalMotor2", |_, _| Ok(Instance::new(DcMachine { kind: DcKind::Universal2, params: UNIVERSAL2 })));
    r.register("ET.Actuator.ThreePhaseSquirrelCageInductionMotor", |_, _| {
        Ok(Instance::new(InductionMachine {
            kind: InductionKind::ThreePhase { board: false },
            ports: &["L1", "L2", "L3", "MR"],
            params: THREE_PHASE,
        }))
    });
    r.register("ET.Actuator.ThreePhaseSquirrelCageInductionMotor2", |_, _| {
        Ok(Instance::new(InductionMachine {
            kind: InductionKind::ThreePhase { board: false },
            ports: &["L1", "L2", "L3", "M", "T", "PE", "MR"],
            params: THREE_PHASE,
        }))
    });
    r.register("ET.Actuator.ThreePhaseSquirrelCageInductionMotor3", |_, _| {
        Ok(Instance::new(InductionMachine {
            kind: InductionKind::ThreePhase { board: true },
            ports: &["U1", "V1", "W1", "U2", "V2", "W2", "PE", "MR"],
            params: THREE_PHASE,
        }))
    });
    r.register("ET.Actuator.ThreePhaseSquirrelCageInductionMotor4", |_, _| {
        Ok(Instance::new(InductionMachine {
            kind: InductionKind::ThreePhase { board: false },
            ports: &["L1", "L2", "L3", "PE", "MR"],
            params: THREE_PHASE,
        }))
    });
    r.register("ET.Actuator.TwoPhaseSquirrelCageInductionMotor", |_, _| {
        Ok(Instance::new(InductionMachine { kind: InductionKind::TwoPhase, ports: &["L1", "L2", "N", "MR"], params: TWO_PHASE }))
    });
    r.register("ET.Actuator.CapacitorMotor", |_, _| {
        Ok(Instance::new(InductionMachine { kind: InductionKind::Capacitor { board: false }, ports: &["L", "N", "MR"], params: CAPACITOR }))
    });
    r.register("ET.Actuator.CapacitorMotor2", |_, _| {
        Ok(Instance::new(InductionMachine {
            kind: InductionKind::Capacitor { board: true },
            ports: &["U1", "U2", "Z1", "Z2", "CA1", "CA2", "CB1", "CB2", "M", "T", "PE", "MR"],
            params: CAPACITOR2,
        }))
    });
    r.register("ET.Actuator.CapacitorMotor3", |_, _| {
        Ok(Instance::new(InductionMachine { kind: InductionKind::Capacitor { board: false }, ports: &["L", "N", "MR", "PE"], params: CAPACITOR }))
    });
    r.register("ET.Actuator.ThreePhaseSynchronousMotor", |_, _| Ok(Instance::new(SynchronousMachine { ports: &["L1", "L2", "L3", "L", "N", "MR"] })));
    r.register("ET.Actuator.ThreePhaseSynchronousMotor2", |_, _| {
        Ok(Instance::new(SynchronousMachine { ports: &["L1", "L2", "L3", "L", "N", "M", "T", "PE", "MR"] }))
    });
    r.register("ET.Actuator.EngineTestBench", |_, _| Ok(Instance::new(EngineTestBench)));
    r.register("ET.Actuator.LinearSolenoid", |_, _| Ok(Instance::new(LinearSolenoid)));
}

/// Passo 5 da etapa 4: elementos de regulação, cartões, softstarter, E/S
/// externa e painéis (16.10, 13.3, 13.4).
fn register_control(r: &mut Registry) {
    use sf_models::electric::cards::{ComparatorCard, PidCard, PropAmplifier, SoftstarterPower, SoftstarterSupply, StateController};
    use sf_models::electric::control::{ControlElement, ElementKind};
    use sf_models::electric::io_ports::{AnalogInPort, AnalogOutPort, DigitalInPort, DigitalOutPort, MultiPinPlug, UniversalIo};
    macro_rules! element {
        ($name:literal, $kind:ident) => {
            r.register(concat!("ET.Blocks.", $name), |_, _| Ok(Instance::new(ControlElement { kind: ElementKind::$kind, supplied: false })));
            r.register(concat!("ET.Controller.", $name), |_, _| Ok(Instance::new(ControlElement { kind: ElementKind::$kind, supplied: true })));
        };
    }
    element!("Add3Amplifier", Add3);
    element!("ControllerDerivator", Derivator);
    element!("ControllerGain", Gain);
    element!("ControllerHysteresis", Hysteresis);
    element!("ControllerIntegrator", Integrator);
    element!("ControllerLimiter", Limiter);
    element!("ControllerPT1", Pt1);
    element!("ControllerPT2", Pt2);
    element!("DifferentialAmplifier", Differential);
    r.register("ET.Controller.ComparatorCard", |_, _| Ok(Instance::new(ComparatorCard)));
    r.register("ET.Controller.ControllerPID", |_, _| Ok(Instance::new(PidCard)));
    r.register("ET.Controller.ControllerS", |_, _| Ok(Instance::new(StateController)));
    r.register("ET.Controller.PropAmplifier1Ch", |_, _| Ok(Instance::new(PropAmplifier { channels: 1 })));
    r.register("ET.Controller.PropAmplifier2Ch", |_, _| Ok(Instance::new(PropAmplifier { channels: 2 })));
    r.register("ET.Controller.SoftstarterSupply", |_, _| Ok(Instance::new(SoftstarterSupply)));
    r.register("ET.Controller.Softstarter2Phases", |_, _| Ok(Instance::new(SoftstarterPower)));
    r.register("ET.IO.DDEIn", |_, _| Ok(Instance::new(DigitalInPort)));
    r.register("ET.IO.DDEOut", |_, _| Ok(Instance::new(DigitalOutPort)));
    r.register("ET.IO.…InAnalog", |_, _| Ok(Instance::new(AnalogInPort)));
    r.register("ET.IO.…OutAnalog", |_, _| Ok(Instance::new(AnalogOutPort)));
    r.register("ET.IO.MultiIO_In", |_, _| Ok(Instance::new(UniversalIo { input: true })));
    r.register("ET.IO.MultiIO_Out", |_, _| Ok(Instance::new(UniversalIo { input: false })));
    r.register("ET.IO.MultiPin", |_, _| Ok(Instance::new(MultiPinPlug)));
    // Painel de conexão: pares de bornes ligados (Modelo proposto); P isolado.
    r.register("ET.Misc.DistributorPlateA1A2E1E2", |_, _| {
        let ports = ["A11", "A12", "A21", "A22", "E11", "E12", "E21", "E22", "P"].map(String::from).to_vec();
        let mut i = Instance::new(Junction { domain: E, ports, outputs: Vec::new() });
        for k in 0..4 {
            i = i.with_bridge(2 * k, 2 * k + 1);
        }
        Ok(i)
    });
    r.register("ET.Misc.DistributorPlateMTL1L2L3PE", |_, _| Ok(Instance::new(PowerMeter { kind: PowerKind::Panel })));
}
