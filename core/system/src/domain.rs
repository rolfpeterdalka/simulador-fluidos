/// Domínio físico de um conector contínuo (variável de esforço no nó, fluxo nos conectores).
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
pub enum Domain {
    Pneumatic,
    Hydraulic,
    Electric,
    /// Translação: nó de velocidade, fluxo de força.
    Mechanical,
    /// Rotação: nó de velocidade angular, fluxo de torque.
    Rotational,
    Thermal,
    /// Régua (3.1, mecânico linear): nó de posição, sem fluxo físico. Liga a
    /// haste de um cilindro à régua de distância e a codificadores (10.3).
    Position,
    /// Rótulo analógico (D125): nó de valor imposto por uma fonte (tensão de
    /// sensor, ponto de ajuste), sem fluxo físico; os leitores não carregam.
    Signal,
}

impl Domain {
    pub fn effort_kind(self) -> VarKind {
        match self {
            Self::Pneumatic | Self::Hydraulic => VarKind::Pressure,
            Self::Electric => VarKind::Potential,
            Self::Mechanical => VarKind::Velocity,
            Self::Rotational => VarKind::AngularSpeed,
            Self::Thermal => VarKind::Temperature,
            Self::Position => VarKind::Position,
            Self::Signal => VarKind::Potential,
        }
    }

    pub fn flow_kind(self) -> VarKind {
        match self {
            Self::Pneumatic => VarKind::MassFlow,
            Self::Hydraulic => VarKind::VolumeFlow,
            Self::Electric => VarKind::Current,
            Self::Mechanical => VarKind::Force,
            Self::Rotational => VarKind::Torque,
            Self::Thermal => VarKind::HeatFlow,
            Self::Position => VarKind::Force,
            Self::Signal => VarKind::Current,
        }
    }

    pub fn parse(s: &str) -> Option<Self> {
        Some(match s {
            "pneumatic" => Self::Pneumatic,
            "hydraulic" => Self::Hydraulic,
            "electric" => Self::Electric,
            "mechanical" => Self::Mechanical,
            "rotational" => Self::Rotational,
            "thermal" => Self::Thermal,
            "position" => Self::Position,
            "signal" => Self::Signal,
            _ => return None,
        })
    }
}

/// Tipo de variável, que define a tolerância absoluta (18.4).
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum VarKind {
    Pressure,
    Position,
    Velocity,
    Potential,
    Current,
    VolumeFlow,
    MassFlow,
    Temperature,
    Spool,
    Angle,
    AngularSpeed,
    Force,
    Torque,
    HeatFlow,
    Generic,
}

impl VarKind {
    /// Tolerâncias absolutas de 18.4; as que a tabela não cita são Modelo proposto.
    pub fn atol(self) -> f64 {
        match self {
            Self::Pressure => 0.1,
            Self::Position | Self::Velocity | Self::Spool => 1e-9,
            Self::Potential => 1e-6,
            Self::Current => 1e-9,
            Self::VolumeFlow | Self::MassFlow => 1e-12,
            Self::Temperature => 1e-6,
            Self::Angle | Self::AngularSpeed => 1e-9,
            Self::Force | Self::Torque | Self::HeatFlow => 1e-6,
            Self::Generic => 1e-9,
        }
    }
}

/// Fases da iteração de eventos (18.2, passo 3, itens a–e; o item f é a
/// reinicialização das algébricas, feita pelo sistema).
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Phase {
    /// a. Comandos e entradas externas.
    Commands = 0,
    /// b. Modos elétricos: relés, solenoides, sensores, proteções.
    Electrical = 1,
    /// c. Lógica combinacional e flip-flops.
    Logic = 2,
    /// d. GRAFCET (evolução fugaz).
    Grafcet = 3,
    /// e. Modos mecânicos (batentes, aderência) e alvos de válvulas.
    Mechanical = 4,
}

pub const PHASES: [Phase; 5] = [Phase::Commands, Phase::Electrical, Phase::Logic, Phase::Grafcet, Phase::Mechanical];

impl Phase {
    pub fn bit(self) -> u8 {
        1 << (self as u8)
    }
}
