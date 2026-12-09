//! Técnica digital (17.1 e 17.2): componentes com pinos elétricos e blocos do
//! módulo lógico. Os blocos se ligam por ligações de sinal ("B1.Q" com
//! "B2.I1"); entradas e saídas do módulo têm conector elétrico.

use crate::registry::{Instance, Registry};
use sf_models::digital::arithmetic::{Adder4, FullAdder, HalfAdder};
use sf_models::digital::flipflops::{FfKind, FlipFlop};
use sf_models::digital::gates::{Gate, GateKind};
use sf_models::digital::indicators::{HexSwitch, SevenSegment, SevenSegmentCode};
use sf_models::digital::registers::{ShiftPiso, ShiftSipo};
use sf_models::digital::sequential::{Counter4, Monoflop};
use sf_models::digital::{Chip, Logic};
use sf_models::generic::Junction;
use sf_models::logic::blocks::{Constant, EdgeGate, Gate as BlockGate, ImpulseRelay, Latch, Marker, UpDownCounter};
use sf_models::logic::io::{Input, Module, Output};
use sf_models::logic::plc::GrafcetPlc;
use sf_models::logic::timers::{ClockGenerator, Delay, FrequencyTrigger, Pulse, PulseGenerator, RetentiveOnDelay, TimeSwitch};
use sf_models::ttl_params;
use sf_system::Domain;

const COLOR: (&str, f64) = ("color", 65_280.0);
/// A mesma cor com o ident das classes de registradores e mostradores.
const SIG_COLOR: (&str, f64) = ("sig_color", 65_280.0);
const T_VAR: (&str, f64) = ("T_var", 0.0);
const START: (&str, f64) = ("Q1_start_value", 0.0);

fn chip<L: Logic>(logic: L, params: &'static [(&'static str, f64)]) -> Instance {
    Instance::new(Chip { logic, params })
}

fn gate(kind: GateKind, inputs: &'static [&'static str], params: &'static [(&'static str, f64)]) -> Instance {
    chip(Gate { kind, inputs }, params)
}

fn ff(kind: FfKind, inputs: &'static [&'static str]) -> Instance {
    chip(FlipFlop { kind, inputs, outputs: &["Q1", "Q2"] }, ttl_params!(50.0, START))
}

fn block(kind: GateKind, inputs: &'static [&'static str]) -> Instance {
    Instance::new(BlockGate { kind, inputs })
}

pub fn register(r: &mut Registry) {
    // Portas (17.1).
    r.register("Digital.Electric_IO.AND", |_, _| Ok(gate(GateKind::And, &["I0", "I1"], ttl_params!(60.0, COLOR))));
    r.register("Digital.Electric_IO.AND_3IN", |_, _| Ok(gate(GateKind::And, &["I0", "I1", "I2"], ttl_params!(60.0, COLOR))));
    r.register("Digital.Electric_IO.AND_4IN", |_, _| Ok(gate(GateKind::And, &["I0", "I1", "I2", "I3"], ttl_params!(60.0, COLOR))));
    r.register("Digital.Electric_IO.OR", |_, _| Ok(gate(GateKind::Or, &["I0", "I1"], ttl_params!(45.0, COLOR))));
    r.register("Digital.Electric_IO.OR_3IN", |_, _| Ok(gate(GateKind::Or, &["I0", "I1", "I2"], ttl_params!(45.0, COLOR))));
    r.register("Digital.Electric_IO.OR_4IN", |_, _| Ok(gate(GateKind::Or, &["I0", "I1", "I2", "I3"], ttl_params!(45.0, COLOR))));
    r.register("Digital.Electric_IO.NAND", |_, _| Ok(gate(GateKind::Nand, &["I0", "I1"], ttl_params!(40.0, COLOR, T_VAR))));
    r.register("Digital.Electric_IO.NOR", |_, _| Ok(gate(GateKind::Nor, &["I0", "I1"], ttl_params!(45.0, COLOR, T_VAR))));
    r.register("Digital.Electric_IO.XOR", |_, _| Ok(gate(GateKind::Xor, &["I0", "I1"], ttl_params!(45.0, COLOR, T_VAR))));
    r.register("Digital.Electric_IO.Inverter", |_, _| Ok(gate(GateKind::Not, &["I"], ttl_params!(45.0, COLOR, T_VAR))));
    r.register("Digital.Electric_IO.SchmittTriggerInverting", |_, _| {
        Ok(gate(GateKind::Not, &["I"], &[COLOR, ("v_in_lo", 2.1), ("v_in_hi", 2.4), ("v_out_lo", 0.0), ("v_out_hi", 5.0), ("R_out", 45.0), T_VAR]))
    });

    // Flip-flops (17.1).
    r.register("Digital.Electric_IO.RS_Flipflop", |_, _| Ok(ff(FfKind::Rs, &["S", "R"])));
    r.register("Digital.Electric_IO.RS_FlipflopWithInvertedInputs", |_, _| Ok(ff(FfKind::RsInverted, &["S", "R"])));
    r.register("Digital.Electric_IO.Synchronous_RS_Flipflop", |_, _| Ok(ff(FfKind::RsSync, &["S", "R", "C"])));
    r.register("Digital.Electric_IO.D_Flipflop", |_, _| Ok(ff(FfKind::DLatch, &["D", "C"])));
    r.register("Digital.Electric_IO.D_Flipflop_edgeTriggered", |_, _| Ok(ff(FfKind::DEdge, &["D", "C"])));
    r.register("Digital.Electric_IO.D_Flipflop_with_CLR", |_, _| Ok(ff(FfKind::DClear, &["D", "C", "CLR"])));
    r.register("Digital.Electric_IO.D_Flipflop_invCLR_SET", |_, _| Ok(ff(FfKind::DClearSetInverted, &["D", "C", "CLR", "SET"])));
    r.register("Digital.Electric_IO.JK_Flipflop", |_, _| Ok(ff(FfKind::Jk, &["J", "K", "C"])));
    r.register("Digital.Electric_IO.JK_Flipflop_invK", |_, _| Ok(ff(FfKind::JkInvertedK, &["J", "K", "C"])));
    r.register("Digital.Electric_IO.JK_MS_Flipflop", |_, _| Ok(ff(FfKind::JkMasterSlave, &["J", "K", "C"])));
    r.register("Digital.Electric_IO.T_Flipflop", |_, _| Ok(ff(FfKind::T, &["T"])));
    r.register("Digital.Electric_IO.T_Flipflop_withReset", |_, _| Ok(ff(FfKind::TReset, &["T", "SR"])));
    r.register("Digital.Electric_IO.T_Flipflop_withInvertedReset", |_, _| Ok(ff(FfKind::TResetInverted, &["T", "SR"])));
    r.register("Digital.Electric_IO.T_Flipflop_withInvertedSet", |_, _| Ok(ff(FfKind::TSetInverted, &["T", "SR"])));
    r.register("Digital.Electric_IO.IC06_74HC74", |_, _| {
        Ok(chip(FlipFlop { kind: FfKind::DPresetClear, inputs: &["S", "C", "D", "R"], outputs: &["Q", "QINV"] }, ttl_params!(50.0, COLOR)))
    });
    r.register("Digital.Electric_IO.IC06_74HC109", |_, _| {
        Ok(chip(FlipFlop { kind: FfKind::JkPresetClear, inputs: &["J", "C", "K", "R", "S"], outputs: &["Q", "QINV"] }, ttl_params!(55.0, COLOR)))
    });

    // Monoestáveis e contador (17.1).
    r.register("Digital.Electric_IO.Monoflop", |_, _| {
        Ok(chip(Monoflop { inverted_input: false }, ttl_params!(50.0, ("delayTime", 0.01), ("retriggerable", 0.0))))
    });
    r.register("Digital.Electric_IO.MonoflopInvertedInput", |_, _| {
        Ok(chip(Monoflop { inverted_input: true }, ttl_params!(50.0, ("delayTime", 0.01), ("retriggerable", 0.0))))
    });
    r.register("Digital.Electric_IO.CTR4", |_, _| Ok(chip(Counter4, ttl_params!(30.0, COLOR))));

    // Somadores, registradores, chave hexadecimal e mostradores (17.1).
    r.register("Digital.Electric_IO.HalfAdder", |_, _| Ok(chip(HalfAdder, ttl_params!(50.0))));
    r.register("Digital.Electric_IO.FullAdder", |_, _| Ok(chip(FullAdder, ttl_params!(50.0))));
    r.register("Digital.Electric_IO.BinaryFullAdder_4Bit", |_, _| Ok(chip(Adder4, ttl_params!(35.0))));
    r.register("Digital.Electric_IO.ShiftRegister_PISO_8Bit", |_, _| Ok(chip(ShiftPiso, ttl_params!(55.0, SIG_COLOR))));
    r.register("Digital.Electric_IO.ShiftRegister_SIPO_8Bit", |_, _| Ok(chip(ShiftSipo, ttl_params!(45.0, SIG_COLOR))));
    r.register("Digital.Electric_IO.HEX_switch", |_, _| Ok(Instance::new(HexSwitch)));
    r.register("Digital.Electric_IO.SevenSegmentDisplay", |_, _| Ok(chip(SevenSegment, &[SIG_COLOR, ("v_in_lo", 0.8), ("v_in_hi", 2.0)])));
    r.register("Digital.Electric_IO.SevenSegmentDisplay5Pins", |_, _| Ok(chip(SevenSegmentCode, &[SIG_COLOR, ("v_in_lo", 0.8), ("v_in_hi", 2.0)])));
    r.register("Digital.MultiPin", |_, _| {
        let mut i = Instance::new(Junction { domain: Domain::Electric, ports: vec!["A".into(); 4], outputs: Vec::new() });
        for k in 1..4 {
            i = i.with_bridge(0, k);
        }
        Ok(i)
    });

    // Módulo lógico (17.2): blocos.
    r.register("Digital.Logo.AndThreeInputs", |_, _| Ok(block(GateKind::And, &["I1", "I2", "I3"])));
    r.register("Digital.Logo.NandThreeInputs", |_, _| Ok(block(GateKind::Nand, &["I1", "I2", "I3"])));
    r.register("Digital.Logo.OrThreeInputs", |_, _| Ok(block(GateKind::Or, &["I1", "I2", "I3"])));
    r.register("Digital.Logo.NorThreeInputs", |_, _| Ok(block(GateKind::Nor, &["I1", "I2", "I3"])));
    r.register("Digital.Logo.Xor", |_, _| Ok(block(GateKind::Xor, &["I1", "I2"])));
    r.register("Digital.Logo.Not", |_, _| Ok(block(GateKind::Not, &["I"])));
    r.register("Digital.Logo.AndThreeInputsWithRamp", |_, _| Ok(Instance::new(EdgeGate { nand: false })));
    r.register("Digital.Logo.NandThreeInputsWithRamp", |_, _| Ok(Instance::new(EdgeGate { nand: true })));
    r.register("Digital.Logo.Hi", |_, _| Ok(Instance::new(Constant { high: true })));
    r.register("Digital.Logo.Lo", |_, _| Ok(Instance::new(Constant { high: false })));
    r.register("Digital.Logo.BufferD", |_, _| Ok(Instance::new(Marker)));
    r.register("Digital.Logo.SelfMaintainingRelay", |_, _| Ok(Instance::new(Latch)));
    r.register("Digital.Logo.ImpulseRelay", |_, _| Ok(Instance::new(ImpulseRelay)));
    r.register("Digital.Logo.ForAndBackCounter", |_, _| Ok(Instance::new(UpDownCounter)));
    r.register("Digital.Logo.SwitchOnDelay", |_, _| {
        Ok(Instance::new(Delay { trigger: "I", reset: false, params: &[("delay", 3.0)], on: Some(0), off: None }))
    });
    r.register("Digital.Logo.SwitchOffDelay", |_, _| {
        Ok(Instance::new(Delay { trigger: "I1", reset: true, params: &[("delay", 3.0)], on: None, off: Some(0) }))
    });
    r.register("Digital.Logo.SwitchOnOffDelay", |_, _| {
        Ok(Instance::new(Delay { trigger: "I", reset: false, params: &[("delayOn", 3.0), ("delayOff", 6.0)], on: Some(0), off: Some(1) }))
    });
    r.register("Digital.Logo.SwitchSaveOnDelay", |_, _| Ok(Instance::new(RetentiveOnDelay)));
    r.register("Digital.Logo.WipingRelay", |_, _| Ok(Instance::new(Pulse { edge: false })));
    r.register("Digital.Logo.EdgeWipingRelay", |_, _| Ok(Instance::new(Pulse { edge: true })));
    r.register("Digital.Logo.ImpulseGenerator", |_, _| Ok(Instance::new(ClockGenerator)));
    r.register("Digital.Logo.AsynchronousImpulseGenerator", |_, _| Ok(Instance::new(PulseGenerator)));
    r.register("Digital.Logo.TimeSwitch", |_, _| Ok(Instance::new(TimeSwitch)));
    r.register("Digital.Logo.FrequencySwitch", |_, _| Ok(Instance::new(FrequencyTrigger)));

    // Entradas, saídas e o módulo (17.2).
    r.register("Digital.Logo.Switch", |_, _| Ok(Instance::new(Input)));
    r.register("Digital.Logo.OutputQ", |_, _| Ok(Instance::new(Output).with_bridge(0, 1).with_bridge(0, 2)));
    r.register("Digital.Logo.Logobox", |d, _| {
        let terminals = match d.options.get("terminals").map(String::as_str) {
            None => 8,
            Some(text) => text
                .parse::<usize>()
                .ok()
                .filter(|n| [0, 6, 8, 16].contains(n))
                .ok_or_else(|| format!("módulo lógico com {text} terminais (use 0, 6, 8 ou 16)"))?,
        };
        Ok(Instance::new(Module { terminals }))
    });

    // CLP-GRAFCET (12.7): o GRAFCET ligado roda no laço da simulação.
    r.register("ET.PLC.GrafcetPLC_8I8Q", |_, _| Ok(Instance::new(GrafcetPlc { channels: 8, supplied: true })));
    r.register("ET.PLC.GrafcetPLC_16I16Q", |_, _| Ok(Instance::new(GrafcetPlc { channels: 16, supplied: true })));
    r.register("ET.PLC.GrafcetPLC_32I32Q", |_, _| Ok(Instance::new(GrafcetPlc { channels: 32, supplied: true })));
    r.register("ET.PLC.GrafcetIO_FS4", |_, _| Ok(Instance::new(GrafcetPlc { channels: 8, supplied: false })));
}
