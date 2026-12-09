//! Componentes automotivos (17.4, D135) e módulos de esteira (17.3, D136).

use crate::registry::{Instance, Registry};
use sf_models::animations::Conveyor;
use sf_models::automotive::brakes::{DiscBrake, DrumBrake, FootBrake, TandemBrake};
use sf_models::automotive::car::Car;
use sf_models::automotive::control::{AbsUnit, OilPressureUnit, PwmSwitch, PwmUnit};
use sf_models::automotive::machines::{Generator, ProportionalSolenoid, Starter, WiperMotor};
use sf_models::automotive::sensors::{HallSensor, ReluctanceSensor};
use sf_models::automotive::switches::{ConfigurableSwitch, FOG_LIGHT, IGNITION, LIGHT, WARNING_LIGHT, WIPER, selector};

pub fn register(r: &mut Registry) {
    // Chaves.
    r.register("Automotive.Switch.Switch3Positions1_3", |_, _| Ok(Instance::new(selector(3, 1.0, 1.0))));
    r.register("Automotive.Switch.Switch4Positions0_3", |_, _| Ok(Instance::new(selector(3, 0.0, 0.0))));
    r.register("Automotive.Switch.Switch4Positions1_4", |_, _| Ok(Instance::new(selector(4, 1.0, 1.0))));
    r.register("Automotive.Switch.Switch5Positions0_4", |_, _| Ok(Instance::new(selector(4, 0.0, 0.0))));
    r.register("Automotive.Switch.Switch5Positions1_5", |_, _| Ok(Instance::new(selector(5, 1.0, 1.0))));
    r.register("Automotive.Switch.Switch6Positions0_5", |_, _| Ok(Instance::new(selector(5, 0.0, 0.0))));
    r.register("Automotive.Switch.FogLightSwitch", |_, _| Ok(Instance::new(FOG_LIGHT)));
    r.register("Automotive.Switch.IgnitionStarterSwitch", |_, _| Ok(Instance::new(IGNITION)));
    r.register("Automotive.Switch.LightSwitch", |_, _| Ok(Instance::new(LIGHT)));
    r.register("Automotive.Switch.WarningLightSwitch", |_, _| Ok(Instance::new(WARNING_LIGHT)));
    r.register("Automotive.Switch.WiperSwitch", |_, _| Ok(Instance::new(WIPER)));
    r.register("Automotive.Switch.SwitchConfigurable", |_, _| Ok(Instance::new(ConfigurableSwitch)));

    // Atuadores e máquinas.
    r.register("Automotive.Actuator.ProportionalSolenoid", |_, _| Ok(Instance::new(ProportionalSolenoid)));
    r.register("Automotive.Actuator.Starter", |_, _| Ok(Instance::new(Starter)));
    r.register("Automotive.Actuator.WiperMotorOneStage", |_, _| Ok(Instance::new(WiperMotor { two_stage: false })));
    r.register("Automotive.Actuator.WiperMotorTwoStage", |_, _| Ok(Instance::new(WiperMotor { two_stage: true })));
    r.register("Automotive.Misc.Generator", |_, _| Ok(Instance::new(Generator)));

    // Sensores.
    r.register("Automotive.Sensor.Hallsensor", |_, _| Ok(Instance::new(HallSensor)));
    r.register("Automotive.Sensor.ReluctanceSpeedSensor", |_, _| Ok(Instance::new(ReluctanceSensor)));

    // Unidades de controle.
    r.register("Automotive.ControlUnit.PWM_switch", |_, _| Ok(Instance::new(PwmSwitch)));
    r.register("Automotive.ControlUnit.PWM_01", |_, _| Ok(Instance::new(PwmUnit)));
    r.register("Automotive.ControlUnit.OilPressure_J623_part", |_, _| Ok(Instance::new(OilPressureUnit)));
    r.register("Automotive.ControlUnit.ABS", |_, _| Ok(Instance::new(AbsUnit)));

    // Freios (conectores livres fechados: circuito de freio estanque).
    r.register("Automotive.Animations.DiscBrakeFixedCalliper", |_, env| {
        let m = DiscBrake { floating: false, p_atm: env.atmospheric_pressure, bulk: env.bulk_modulus };
        Ok(Instance::new(m).closed_when_free(0).closed_when_free(1))
    });
    r.register("Automotive.Animations.DiscBrakeFloatingCalliper", |_, env| {
        let m = DiscBrake { floating: true, p_atm: env.atmospheric_pressure, bulk: env.bulk_modulus };
        Ok(Instance::new(m).closed_when_free(0).closed_when_free(1))
    });
    r.register("Automotive.Animations.DrumBrake", |_, env| {
        let m = DrumBrake { p_atm: env.atmospheric_pressure, bulk: env.bulk_modulus };
        Ok(Instance::new(m).closed_when_free(0).closed_when_free(1))
    });
    r.register("Automotive.Animations.FootBrakeSimple", |_, env| {
        Ok(Instance::new(FootBrake { p_atm: env.atmospheric_pressure, bulk: env.bulk_modulus }).closed_when_free(0))
    });
    r.register("Automotive.Animations.FootBrakeTandemCylinderBooster", |_, env| {
        let m = TandemBrake { p_atm: env.atmospheric_pressure, bulk: env.bulk_modulus };
        Ok(Instance::new(m).closed_when_free(0).closed_when_free(1))
    });
    r.register("Automotive.Animations.Car", |_, _| Ok(Instance::new(Car)));

    // Módulos de esteira.
    r.register("Animations.ConveyorModule", |_, _| Ok(Instance::new(Conveyor { separator: true })));
    r.register("Animations.ConveyorModule2", |_, _| Ok(Instance::new(Conveyor { separator: false })));
    r.register("Animations.ConveyorModule3", |_, _| Ok(Instance::new(Conveyor { separator: false })));
}
