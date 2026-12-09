# Anexo A: catálogo de classes de componentes

Versão 1.0, 5 de dezembro de 2026. Acompanha `especificacao-simulador-fluidos.md`.

## Finalidade

Este anexo lista as 768 classes de componentes do programa de referência com os dados necessários para reproduzir o comportamento visível de cada uma: conectores, parâmetros com unidades, valores padrão e faixas, saídas observáveis, modelos de falha e sons. Foi gerado a partir dos metadados não cifrados do programa de referência (seção 0.1 da especificação). As equações dos componentes estão nas seções 14 a 17 da especificação; o uso dos identificadores nos arquivos, na seção 19; a organização da biblioteca e o núcleo mínimo da primeira versão, na seção 20.

## Como ler cada entrada

- **Título**: nome exibido (em português quando havia tradução; senão, o nome interno) e, entre crases, o identificador da classe, que é o valor gravado no atributo `object-ref` dos arquivos de circuito (19.3). Entradas repetidas com o mesmo identificador são variantes da mesma classe, com outros símbolos ou outros padrões.
- **nome em inglês** e **domínios**: nome de referência e domínios físicos da classe.
- **Símbolos da biblioteca**: nomes dos símbolos que usam a classe e, entre parênteses, a pasta da biblioteca em que aparecem (nomes de pasta em inglês, como na fonte).
- **Conectores**: nome do conector no modelo e, entre parênteses, o número do conector no símbolo ("rótulo N"). É esse número que o arquivo de circuito usa em `con-ref` (19.3).
- **Tabela de parâmetros**:
  - Ident: identificador gravado no arquivo (elementos `parameter` ou `const`, 19.3);
  - Rótulo: texto do diálogo de propriedades;
  - Tipo: Real, Integer, Boolean, String ou nome de uma enumeração (lista no início do anexo);
  - Unidade (tela / modelo): unidade mostrada ao usuário e unidade usada nas equações;
  - Padrão, Mín, Máx: valor padrão e faixa permitida, na unidade de tela;
  - Notas: "parâmetro de simulação" (é passado ao modelo), "controle deslizante em simulação" (ajustável durante a simulação, 8.5), "entrada externa" (pode ser escrito por GRAFCET, OPC ou controle de jogo), "avançado" (nível de usuário 2), "só edição", "variável `x`" (nome da variável no modelo).
  - Parâmetros sem rótulo (por exemplo `k`, `R_a`, `B_m` das máquinas elétricas) são valores internos calculados pela aplicação (16.9) ou constantes do modelo que o usuário não edita.
- **Saídas**: grandezas observáveis com rótulo, unidade e, quando houver, "diagrama N" (posição na lista de grandezas do diagrama de estados, 9.3). Saídas com prefixo `PIC` são variáveis de animação do símbolo (19.4).
- **Modelos de falha (`error_mode`)**: lista numerada dos modelos de falha da classe (11.1); 0 é sempre o estado sem falha. **Parâmetros de falha**: valores ajustáveis nas configurações de falha (19.3).
- **Sons**: arquivos de som tocados pela classe; o nome indica só a categoria (os sons da reescrita devem ser produzidos do zero, 8.7). "Som ao mudar `v`" indica a variável cuja mudança dispara o som; "disparados pelas regras de animação" indica que o som é tocado por uma regra de evento da classe (19.4).

## Convenções

- Números com ponto decimal, como nos arquivos.
- Identificadores que contêm código de produto do fabricante aparecem mascarados com reticências (por exemplo `Pneu.….…_J`). Textos que citavam nomes de produtos foram reescritos de forma genérica (por exemplo "família A" e "família B" nos músculos pneumáticos).
- Rótulos em português são indicativos e podem ser reescritos (regra 3 de 0.2 da especificação). Onde a fonte não tinha tradução, aparece o nome interno em inglês ou a chave de tradução (iniciada por `~`).
- Os valores padrão são obrigatórios para a equivalência funcional (20.2). Onde a ajuda e os metadados divergem, valem os metadados (22.1), salvo indicação contrária na especificação.
- Ordem dos grupos: enumerações; `Animations` (3 classes); `Automotive` (29); `Hyd` (171); `Pneu` (152); `Mech` (7); `ET` (330); `Digital` (70); `Grafcet` (6).

---

## Enumerações

- `ActuationDirection`: Forward = 1; NA = 0; Backward = -1.
- `ConnectionType_ACM`: StarConnection = 1; DeltaConnection = 2.
- `ControlledQuantity`: TorquePassive = 1; TorqueActive = 2; Speed = 3.
- `FluidicMuscleType`: 1 a 3 = família A com diâmetros nominais 10, 20 e 40 mm; 4 a 6 = família B com diâmetros nominais 10, 20 e 40 mm.
- `TrippingCharacteristic`: UserData = 1; FF = 2; F = 3; M = 4; T = 5; TT = 6.
- `GrafcetActionType`: Assignation = 0; ConditionalAssignation = 1; OnActivation = 2; OnDeactivation = 3; AtClearing = 4; OnEvent = 5; ForcingControl = 6.
- `GrafcetActionStatus`: Disabled = -1; Inactive = 0; ActiveGreen = 1; ActiveYellow = 2; ActiveRed = 3.
- `GrafcetStepStatus`: Disabled = -1; Inactive = 0; ActiveGreen = 1.
- `GrafcetTransitionStatus`: Disabled = -1; Inactive = 0; ActiveGreen = 1.
- `HexValue`: 0 = 0; 1 = 1; 2 = 2; 3 = 3; 4 = 4; 5 = 5; 6 = 6; 7 = 7; 8 = 8; 9 = 9; A = A; B = B; C = C; D = D; E = E; F = F.
- `MotorExcitation`: InSeries = 1; InParallel = 2.
- `Orientation`: Left = 1; Right = 2; Top = 3; Bottom = 4; Horizontal = 5; Vertical = 6.
- `OutputFunction`: NormallyOpen = 1; NormallyClosed = 2.
- `PilotType`: NoPilot = 0; InternalPilot = 1; ExternalPilot = 2; AirSpringInternal = 3; AirSpringExternal = 4.
- `PumpControlMode`: FlowRatioControl = 0; SpeedControl = 1.
- `RotationDirection`: Left = 1; Right = 2.
- `SwitchingFunction`: ThresholdValue = 1; WindowComparator = 2.
- `SwitchingOutput`: PNP = 1; NPN = 2.
- `MousePos`: Any = 0; Center = 1; N = 2; E = 3; S = 4; W = 5.
- `Mode`: Inactive = 0; Active = 1.
- `NotchType`: Rectangular = 1; Triangular = 2.
- `RelayMode`: Off = 0; WaitForOn = 1; On = 2; WaitForOff = 3.
- `LogoBoxLocation`: Outside = 0; Inside = 1.
- `VoltageType`: AC = 1; DC = 2.
- `WaveForm`: Square = 1; Sinusoid = 2; Triangular = 3; Constant = 4; Profile = 5.
- `DDEInOutMode`: Normal = 0; Inverse = 2.
- `TriggerMode`: Rising = 0; Falling = 1.

## Grupo de classes `Animations` (3 classes)

### Modulo esteira `Animations.ConveyorModule`

- nome em inglês: Conveyor module; domínios: elétrico.
- Símbolos da biblioteca: Modulo esteira (Electrical engineering/Electronics / Wired programmed controller).
- Conectores: `BG1` (rótulo 1), `BG2` (rótulo 2), `BG3` (rótulo 3), `MB` (rótulo 4), `MRI` (rótulo 5).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `mouseDown` |  | Boolean |  | false |  |  | parâmetro de simulação; entrada externa |
| `motor_transition_ratio` | Relação de transmissão | Real |  | 100 | 1 | 1000 | variável `r` |
| `belt_dist_per_rev` | Distância percorrida por revolução | Real | cm / m | 5 | 0.1 | 100 | variável `dpr` |

- Saídas: `BG1_on`; `BG2_on`; `BG3_on`; `PIC_X_WP`; `PIC_Y_WP`; `PIC_PHI_SEP`; `PIC_X_B`.

### Modulo esteira `Animations.ConveyorModule2`

- nome em inglês: Conveyor module; domínios: elétrico.
- Símbolos da biblioteca: Modulo esteira (Electrical engineering/Electronics / Wired programmed controller).
- Conectores: `BG1` (rótulo 1), `BG2` (rótulo 2), `QAI` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `mouseDown` |  | Boolean |  | false |  |  | parâmetro de simulação; entrada externa |
| `motor_transition_ratio` | Relação de transmissão | Real |  | 100 | 1 | 1000 | variável `r` |
| `belt_dist_per_rev` | Distância percorrida por revolução | Real | cm / m | 5 | 0.1 | 100 | variável `dpr` |

- Saídas: `BG1_on`; `BG2_on`; `PIC_X_WP`; `PIC_Y_WP`; `PIC_X_B`; `x_wp` * Work piece position * [mm].

### Modulo esteira `Animations.ConveyorModule3`

- nome em inglês: Conveyor module; domínios: elétrico.
- Símbolos da biblioteca: Modulo esteira (Electrical engineering/Electronics / Wired programmed controller).
- Conectores: `BG1` (rótulo 1), `BG2` (rótulo 2), `QAI` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `mouseDown` |  | Boolean |  | false |  |  | parâmetro de simulação; entrada externa |
| `motor_transition_ratio` | Relação de transmissão | Real |  | 100 | 1 | 1000 | variável `r` |
| `belt_dist_per_rev` | Distância percorrida por revolução | Real | cm / m | 5 | 0.1 | 100 | variável `dpr` |

- Saídas: `BG1_on`; `BG2_on`; `PIC_X_WP`; `PIC_Y_WP`; `PIC_X_B`; `x_wp` * Work piece position * [mm].

## Grupo de classes `Automotive` (29 classes)

### Unidade de ajuste proporcional `Automotive.Actuator.ProportionalSolenoid`

- nome em inglês: Proportional adjustment unit; domínios: elétrico.
- Símbolos da biblioteca: Unidade de ajuste proporcional (Electrical engineering/Electronics / Automotive technology / Actuators).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `U_N` | Tensão nominal | Real | V / V | 12 | 0.1 | 400 | variável `U_N` |
| `I_N` | Corrente nominal | Real | A / A | 0.125 | 0.001 | 100 | variável `I_N` |
| `tau` | PhysicalTimeConstant (~ET_Basic_Inductor) | Real | ms / s | 2.5 | 0.01 | 1000 | avançado; variável `tau` |

- Saídas: `i` ElectricCurrent (~ET_Basic_Inductor) [A] (diagrama 0); `PIC_r`.

### Motor de partida com relê de engate `Automotive.Actuator.Starter`

- nome em inglês: Starter motor with engagement relay; domínios: elétrico.
- Símbolos da biblioteca: Motor de partida com relê de engate (Electrical engineering/Electronics / Automotive technology / Actuators).
- Conectores: `P50` (rótulo 1), `P30` (rótulo 2), `P31` (rótulo 3).

- Saídas: `PIC_phi`; `rpm` Rotação [1/min] (diagrama 0).

### Motor do limpador, primeiro estágio `Automotive.Actuator.WiperMotorOneStage`

- nome em inglês: Wiper motor, one-stage; domínios: elétrico.
- Símbolos da biblioteca: Motor do limpador, primeiro estágio (Electrical engineering/Electronics / Automotive technology / Actuators).
- Conectores: `P53` (rótulo 1), `P53a` (rótulo 2), `P53e` (rótulo 3), `P31` (rótulo 4).

- Saídas: `PIC_phi` Posição (diagrama 0); `mode` Estado (diagrama 1).

### Motor do limpador, segundo estágio `Automotive.Actuator.WiperMotorTwoStage`

- nome em inglês: Wiper motor, two-stage; domínios: elétrico.
- Símbolos da biblioteca: Motor do limpador, segundo estágio (Electrical engineering/Electronics / Automotive technology / Actuators).
- Conectores: `P53` (rótulo 1), `P53a` (rótulo 2), `P53b` (rótulo 3), `P53e` (rótulo 4), `P31` (rótulo 5).

- Saídas: `PIC_phi` Posição (diagrama 0); `mode` Estado (diagrama 1).

### Passageiro do carro `Automotive.Animations.Car`

- nome em inglês: Passenger car; domínios: elétrico.
- Conectores: `B_FL` (rótulo 1), `B_FR` (rótulo 2), `B_RL` (rótulo 3), `B_RR` (rótulo 4), `W_FL` (rótulo 5), `W_FR` (rótulo 6), `W_RL` (rótulo 7), `W_RR` (rótulo 8), `RD_E` (rótulo 9), `IL_ABS` (rótulo 10), `IL_OP` (rótulo 11), `IL_LB` (rótulo 12), `IL_FOG_F` (rótulo 13), `LB_L` (rótulo 14), `LB_R` (rótulo 15), `FOG_LT_L` (rótulo 16), `FOG_LT_R` (rótulo 17), `R_LT_L` (rótulo 18), `R_LT_R` (rótulo 19), `BRK_LT_L` (rótulo 20), `BRK_LT_R` (rótulo 21), `CD` (rótulo 22).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `startEngine` | Estado do motor | Integer |  | 0 | 0 | 1 | parâmetro de simulação; entrada externa; variável `on` |
| `driveMode` | Modo de direção | Integer |  | 0 | -1 | 1 | parâmetro de simulação; entrada externa; variável `d_mode` |
| `acceleratorPedal` | Pedal acelerador | Real | % / % | 0 | 0 | 100 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `acc` |
| `brakePedal` | Pedal de freio | Real | % / % | 0 | 0 | 100 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `brk` |

- Saídas: `rpm` Rotação [1/min] (diagrama 4); `v` Velocidade [km/h] (diagrama 5); `gear` Cambio (diagrama 6); `slip_FL` PhysicalSlip ~WheelFrontLeft [%] (diagrama 7); `slip_FR` PhysicalSlip ~WheelFrontRight [%] (diagrama 8); `slip_RL` PhysicalSlip ~WheelRearLeft [%] (diagrama 9); `slip_RR` PhysicalSlip ~WheelRearRight [%] (diagrama 10); `v_wheel_FL` PhysicalVelocity ~WheelFrontLeft [km/h]; `v_wheel_FR` PhysicalVelocity ~WheelFrontRight [km/h]; `v_wheel_RL` PhysicalVelocity ~WheelRearLeft [km/h]; `v_wheel_RR` PhysicalVelocity ~WheelRearRight [km/h]; `indicator_oil_pressure`; `indicator_ABS`; `indicator_lowbeam`; `indicator_foglight_F`; `light_LB_L`; `light_LB_R`; `light_FOG_LT_L`; `light_FOG_LT_R`; `light_REAR_LT_L`; `light_REAR_LT_R`; `light_BRK_LT_L`; `light_BRK_LT_R`; `light_startEngine`; `PIC_lane`; `PIC_wheelFL`; `PIC_wheelFR`; `PIC_wheelRL`; `PIC_wheelRR`; `PIC_speed`; `PIC_rpm`; `PIC_gear_lever`.

### Freio a disco da pinça fixa `Automotive.Animations.DiscBrakeFixedCalliper`

- nome em inglês: Fixed calliper disc brake; domínios: hidráulico.
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `K` | Número de cilindros | Real |  | 2 | 2 | 6 | variável `K` |
| `d_piston` | Diâmetro do pistão | Real | mm / cm | 50 | 1 | 1000 | variável `d` |
| `xMax` | Curso máximo | Real | mm / mm | 2 | 1 | 1000 | avançado; variável `x_max` |
| `m_cyl` | Massa em movimento | Real | kg / kg | 0.5 | 0.01 | 100 | avançado; variável `m_cyl` |
| `mu` | Coeficiente de atrito deslizante | Real |  | 0.45 | 0.01 | 0.99 | variável `mu` |
| `r_w` | Raio efetivo do disco de freio | Real | mm / m | 80 | 1 | 1000 | variável `r_w` |

- Saídas: `x` Posição [mm] (diagrama 0); `F_U` Força circunferencial [N] (diagrama 1); `PIC_piston`; `PIC_ventilation`.

### Freio a disco de pinça flutuante `Automotive.Animations.DiscBrakeFloatingCalliper`

- nome em inglês: Floating calliper disc brake; domínios: hidráulico.
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `K` | Número de cilindros | Real |  | 2 | 2 | 4 | variável `K` |
| `d_piston` | Diâmetro do pistão | Real | mm / cm | 50 | 1 | 1000 | variável `d` |
| `xMax` | Curso máximo | Real | mm / mm | 2 | 1 | 1000 | avançado; variável `x_max` |
| `m_cyl` | Massa em movimento | Real | kg / kg | 0.5 | 0.01 | 100 | avançado; variável `m_cyl` |
| `mu` | Coeficiente de atrito deslizante | Real |  | 0.45 | 0.01 | 0.99 | variável `mu` |
| `r_w` | Raio efetivo do disco de freio | Real | mm / m | 80 | 1 | 1000 | variável `r_w` |

- Saídas: `x` Posição [mm] (diagrama 0); `F_U` Força circunferencial [N] (diagrama 1); `PIC_calliper`; `PIC_piston`; `PIC_ventilation`.

### Freio a tambor `Automotive.Animations.DrumBrake`

- nome em inglês: Drum brake; domínios: hidráulico.
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `d_piston` | Diâmetro do pistão | Real | mm / cm | 20 | 1 | 1000 | variável `d` |
| `xMax` | Curso máximo | Real | mm / mm | 2 | 1 | 1000 | avançado; variável `x_max` |
| `m_cyl` | Massa em movimento | Real | kg / kg | 0.2 | 0.01 | 100 | avançado; variável `m_cyl` |
| `C` | Coeficiente de freio | Real |  | 3.3 | 1 | 10 | variável `C` |
| `r_w` | Raio efetivo do freio a tambor | Real | mm / m | 200 | 1 | 1000 | variável `r_w` |

- Saídas: `x` Posição [mm] (diagrama 0); `F_U` Força circunferencial [N] (diagrama 1); `PIC_piston`; `PIC_drum`.

### Freio de pé, simples `Automotive.Animations.FootBrakeSimple`

- nome em inglês: Foot brake, simple; domínios: hidráulico.
- Conectores: `A` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `F_P` | PhysicalForce (~Pedal) | Real | N / N | 0 | 0 | 1000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `F_P` |
| `d_piston` | Diâmetro do pistão | Real | mm / cm | 25.4 | 1 | 1000 | variável `d` |
| `xMax` | Curso máximo | Real | mm / mm | 80 | 1 | 1000 | avançado; variável `x_max` |
| `r1` | PhysicalLeverLength ~Pedal | Real | mm / cm | 250 | 1 | 1000 | variável `r1` |
| `r2` | PhysicalLeverLength ~MainCylinderPiston | Real | mm / cm | 50 | 1 | 1000 | variável `r2` |

- Saídas: `F_MC` PhysicalForce (~MainCylinderPiston) [N] (diagrama 1); `x` Posição [mm] (diagrama 2); `PIC_pedal`; `PIC_piston`.

### Freio de pé, cilindro mestre tandem, auxiliar de freio a vácuo `Automotive.Animations.FootBrakeTandemCylinderBooster`

- nome em inglês: Foot brake, tandem master cylinder, vacuum brake booster; domínios: hidráulico.
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `F_P` | PhysicalForce (~Pedal) | Real | N / N | 0 | 0 | 1000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `F_P` |
| `r1` | PhysicalLeverLength ~Pedal | Real | mm / cm | 250 | 1 | 1000 | variável `r1` |
| `r2` | PhysicalLeverLength ~MainCylinderPiston | Real | mm / cm | 50 | 1 | 1000 | variável `r2` |
| `i_pn` | Fator de ganho | Real |  | 2.5 | 1 | 20 | variável `i_pn` |
| `d1` | Diâmetro do pistão | Real | mm / cm | 25 | 1 | 1000 | variável `d` |
| `xMax1` | Curso máximo | Real | mm / mm | 100 | 1 | 1000 | avançado; variável `x_max` |

- Saídas: `F_MC` PhysicalForce (~MainCylinderPiston) [N] (diagrama 1); `x1` PhysicalPosition ~BrakeCircuit 1 [mm] (diagrama 2); `x2` PhysicalPosition ~BrakeCircuit 2 [mm] (diagrama 3); `PIC_pedal`; `PIC_piston1`; `PIC_spring1`; `PIC_piston2`.

### ControlUnit ABS `Automotive.ControlUnit.ABS`

- domínios: elétrico.
- Conectores: `P1` (rótulo 1), `P2` (rótulo 2), `P3` (rótulo 3), `P4` (rótulo 4), `P5` (rótulo 5), `P7` (rótulo 6), `P10` (rótulo 7), `P11` (rótulo 8), `P18` (rótulo 9), `P19` (rótulo 10), `P21` (rótulo 11), `P24` (rótulo 12), `P25` (rótulo 13), `P28` (rótulo 14), `P35` (rótulo 15), `P36` (rótulo 16), `P37` (rótulo 17), `P38` (rótulo 18), `P39` (rótulo 19), `CAR` (rótulo 20).

- Saídas: `rpm_FL` PhysicalRevolutionsPerMinute ~FrontLeft [1/min] (diagrama 0); `rpm_FR` PhysicalRevolutionsPerMinute ~FrontRight [1/min] (diagrama 1); `rpm_RL` PhysicalRevolutionsPerMinute ~RearLeft [1/min] (diagrama 2); `rpm_RR` PhysicalRevolutionsPerMinute ~RearRight [1/min] (diagrama 3).

### ControlUnit J623 (Öldruckregelung) `Automotive.ControlUnit.OilPressure_J623_part`

- domínios: elétrico.
- Conectores: `A01` (rótulo 1), `A37` (rótulo 2), `A38` (rótulo 3), `A39` (rótulo 4), `A40` (rótulo 5), `A93` (rótulo 6), `A94` (rótulo 7), `A95` (rótulo 8), `B01` (rótulo 9), `B09` (rótulo 10), `B12` (rótulo 11).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `U_N` | Tensão nominal | Real | V / V | 12 | 0.1 | 400 | variável `U_N` |
| `P_N` | Potência nominal | Real | W / W | 0.1 | 0.1 | 1000 | variável `P_N` |

- Saídas: `rpm` Rotação [1/min] (diagrama 0).

### ControlUnit A.527 (PWM) `Automotive.ControlUnit.PWM_01`

- domínios: elétrico.
- Conectores: `p` (rótulo 1), `n` (rótulo 2), `in_p` (rótulo 3), `out_p` (rótulo 4), `out_n` (rótulo 5).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `U_N` | Tensão nominal | Real | V / V | 12 | 0.1 | 400 | variável `U_N` |
| `P_N` | Potência nominal | Real | W / W | 0.1 | 0.1 | 1000 | variável `P_N` |
| `U_in_min` | ElectricVoltage (IN min) | Real | V / V | 0 | 0.1 | 400 | variável `U_in_min` |
| `U_in_max` | ElectricVoltage (IN max) | Real | V / V | 12 | 0.1 | 400 | variável `U_in_max` |
| `frequency` | Frequência | Real | Hz / Hz | 1570 | 0.01 | 100000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `f` |

- Saídas: `T` Tempo de ciclo [ms] (diagrama 2); `T_on` Tempo ligado [ms] (diagrama 3); `T_off` Tempo desligado [ms] (diagrama 4).

### Unidade de controle (PWM) `Automotive.ControlUnit.PWM_switch`

- nome em inglês: Control unit (Pulse Width Modulation); domínios: elétrico.
- Símbolos da biblioteca: Unidade de controle (PWM) (Electrical engineering/Electronics / Power supply); Unidade de controle (PWM) (Electrical engineering/Electronics / Automotive technology / Power supply).
- Conectores: `p` (rótulo 1), `n` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `frequency` | Frequência | Real | Hz / Hz | 10 | 0.01 | 100000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `f` |
| `r_T` | Ciclo de trabalho | Real | % | 50 | 0 | 100 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `r_T` |

- Saídas: `T` Tempo de ciclo [s] (diagrama 2); `T_on` Tempo ligado [s] (diagrama 3); `T_off` Tempo desligado [s] (diagrama 4); `mode` Estado (diagrama 5).

### Alternador `Automotive.Misc.Generator`

- nome em inglês: Generator; domínios: elétrico.
- Símbolos da biblioteca: Alternador (Electrical engineering/Electronics / Automotive technology / Power supply).
- Conectores: `BP` (rótulo 1), `BM` (rótulo 2), `P15` (rótulo 3), `L` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `f` | Frequência | Real | Hz / Hz | 0 | 0 | 20 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `f` |

- Saídas: `PIC_phi`; `rpm` Rotação [1/min].

### Sensor hall `Automotive.Sensor.Hallsensor`

- nome em inglês: Hall sensor; domínios: elétrico.
- Símbolos da biblioteca: Sensor hall (Electrical engineering/Electronics / Automotive technology / Sensors).
- Conectores: `p` (rótulo 1), `n` (rótulo 2), `s` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `rpm_in` | Rotação | Real | 1/min / 1/min | 0 | -8000 | 8000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `n_in` |
| `phi_in` | Posição da roda | Real | deg / deg | 0 | 0 | 360 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `phi_in` |
| `U_N` | Tensão nominal | Real | V / V | 12 | 0.1 | 400 | avançado; variável `U_N` |
| `P_N` | Potência nominal | Real | W / W | 0.1 | 0.1 | 1000 | avançado; variável `P_N` |

- Saídas: `w` Rotação [1/min] (diagrama 0); `isConnected`; `PIC_phi`; `PIC_WHEEL_phi`.

### Sensor indutivo `Automotive.Sensor.ReluctanceSpeedSensor`

- nome em inglês: Reluctance speed sensor; domínios: elétrico.
- Símbolos da biblioteca: Sensor indutivo (Electrical engineering/Electronics / Automotive technology / Sensors).
- Conectores: `p` (rótulo 1), `n` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `rpm_in` | Rotação | Real | 1/min / 1/min | 0 | -8000 | 8000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `n_in` |
| `phi_in` | Posição da roda | Real | deg / deg | 0 | 0 | 360 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `phi_in` |

- Saídas: `w` Rotação [1/min] (diagrama 0); `isConnected`; `PIC_phi`; `PIC_WHEEL_phi`.

### Interruptor de luz de neblina `Automotive.Switch.FogLightSwitch`

- nome em inglês: Fog light switch; domínios: elétrico.
- Símbolos da biblioteca: Interruptor de luz de neblina (Electrical engineering/Electronics / Automotive technology / Switches and contacts / Special switches).
- Conectores: `S6` (rótulo 1), `S7` (rótulo 2), `S8` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `pos` | Posição | Integer |  | 0 | 0 | 2 | parâmetro de simulação; entrada externa; variável `pos` |
| `pos0-layer` |  | String |  | StaticLayer,Pos0 |  |  | só edição |
| `pos1-layer` |  | String |  | StaticLayer,Pos1 |  |  | só edição |
| `pos2-layer` |  | String |  | StaticLayer,Pos2 |  |  | só edição |
- Sons (disparados pelas regras de animação da classe): switch.wav, switch.wav, switch.wav, switch.wav.

### Chave de ignição `Automotive.Switch.IgnitionStarterSwitch`

- nome em inglês: Ignition-starter switch; domínios: elétrico.
- Símbolos da biblioteca: Chave de ignição (Electrical engineering/Electronics / Automotive technology / Switches and contacts / Special switches).
- Conectores: `p` (rótulo 1), `n1` (rótulo 2), `n2` (rótulo 3), `n3` (rótulo 4), `n4` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `pos` | Posição | Integer |  | 0 | 0 | 2 | parâmetro de simulação; entrada externa; variável `pos` |
| `pos0-layer` |  | String |  | StaticLayer,Pos0 |  |  | só edição |
| `pos1-layer` |  | String |  | StaticLayer,Pos1 |  |  | só edição |
| `pos2-layer` |  | String |  | StaticLayer,Pos2 |  |  | só edição |
- Sons (disparados pelas regras de animação da classe): switch.wav, switch.wav, switch.wav.
- Sons (disparados pelas regras de animação da classe): switch.wav.

### Interruptor `Automotive.Switch.LightSwitch`

- nome em inglês: Light switch; domínios: elétrico.
- Símbolos da biblioteca: Interruptor (Electrical engineering/Electronics / Automotive technology / Switches and contacts / Special switches).
- Conectores: `S2` (rótulo 1), `S3` (rótulo 2), `S4` (rótulo 3), `S5` (rótulo 4), `S6` (rótulo 5), `S7` (rótulo 6), `S8` (rótulo 7), `S9` (rótulo 8).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `pos` | Posição | Integer |  | 0 | 0 | 2 | parâmetro de simulação; entrada externa; variável `pos` |
| `pos0-layer` |  | String |  | StaticLayer,Pos0 |  |  | só edição |
| `pos1-layer` |  | String |  | StaticLayer,Pos1 |  |  | só edição |
| `pos2-layer` |  | String |  | StaticLayer,Pos2 |  |  | só edição |
- Sons (disparados pelas regras de animação da classe): switch.wav, switch.wav, switch.wav, switch.wav.

### ElectricThreePositionsSwitch (1-3) `Automotive.Switch.Switch3Positions1_3`

- domínios: elétrico.
- Conectores: `p` (rótulo 1), `n1` (rótulo 2), `n2` (rótulo 3), `n3` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `pos` | Posição | Integer |  | 1 | 1 | 3 | parâmetro de simulação; entrada externa; variável `pos` |
| `pos1-layer` |  | String |  | StaticLayer,Pos1 |  |  | só edição |
| `pos2-layer` |  | String |  | StaticLayer,Pos2 |  |  | só edição |
| `pos3-layer` |  | String |  | StaticLayer,Pos3 |  |  | só edição |
- Sons (disparados pelas regras de animação da classe): switch.wav, switch.wav, switch.wav, switch.wav.

### ElectricFourPositionsSwitch (0-3) `Automotive.Switch.Switch4Positions0_3`

- domínios: elétrico.
- Conectores: `p` (rótulo 1), `n1` (rótulo 2), `n2` (rótulo 3), `n3` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `pos` | Posição | Integer |  | 0 | 0 | 3 | parâmetro de simulação; entrada externa; variável `pos` |
| `pos0-layer` |  | String |  | StaticLayer,Pos0 |  |  | só edição |
| `pos1-layer` |  | String |  | StaticLayer,Pos1 |  |  | só edição |
| `pos2-layer` |  | String |  | StaticLayer,Pos2 |  |  | só edição |
| `pos3-layer` |  | String |  | StaticLayer,Pos3 |  |  | só edição |
- Sons (disparados pelas regras de animação da classe): switch.wav, switch.wav, switch.wav, switch.wav, switch.wav, switch.wav.

### ElectricFourPositionsSwitch (1-4) `Automotive.Switch.Switch4Positions1_4`

- domínios: elétrico.
- Conectores: `p` (rótulo 1), `n1` (rótulo 2), `n2` (rótulo 3), `n3` (rótulo 4), `n4` (rótulo 5).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `pos` | Posição | Integer |  | 1 | 1 | 4 | parâmetro de simulação; entrada externa; variável `pos` |
| `pos1-layer` |  | String |  | StaticLayer,Pos1 |  |  | só edição |
| `pos2-layer` |  | String |  | StaticLayer,Pos2 |  |  | só edição |
| `pos3-layer` |  | String |  | StaticLayer,Pos3 |  |  | só edição |
| `pos4-layer` |  | String |  | StaticLayer,Pos4 |  |  | só edição |
- Sons (disparados pelas regras de animação da classe): switch.wav, switch.wav, switch.wav, switch.wav, switch.wav, switch.wav.

### ElectricFivePositionsSwitch (0-4) `Automotive.Switch.Switch5Positions0_4`

- domínios: elétrico.
- Conectores: `p` (rótulo 1), `n1` (rótulo 2), `n2` (rótulo 3), `n3` (rótulo 4), `n4` (rótulo 5).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `pos` | Posição | Integer |  | 0 | 0 | 4 | parâmetro de simulação; entrada externa; variável `pos` |
| `pos0-layer` |  | String |  | StaticLayer,Pos0 |  |  | só edição |
| `pos1-layer` |  | String |  | StaticLayer,Pos1 |  |  | só edição |
| `pos2-layer` |  | String |  | StaticLayer,Pos2 |  |  | só edição |
| `pos3-layer` |  | String |  | StaticLayer,Pos3 |  |  | só edição |
| `pos4-layer` |  | String |  | StaticLayer,Pos4 |  |  | só edição |
- Sons (disparados pelas regras de animação da classe): switch.wav, switch.wav, switch.wav, switch.wav, switch.wav, switch.wav, switch.wav, switch.wav.

### ElectricFivePositionsSwitch (1-5) `Automotive.Switch.Switch5Positions1_5`

- domínios: elétrico.
- Conectores: `p` (rótulo 1), `n1` (rótulo 2), `n2` (rótulo 3), `n3` (rótulo 4), `n4` (rótulo 5), `n5` (rótulo 6).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `pos` | Posição | Integer |  | 1 | 1 | 5 | parâmetro de simulação; entrada externa; variável `pos` |
| `pos1-layer` |  | String |  | StaticLayer,Pos1 |  |  | só edição |
| `pos2-layer` |  | String |  | StaticLayer,Pos2 |  |  | só edição |
| `pos3-layer` |  | String |  | StaticLayer,Pos3 |  |  | só edição |
| `pos4-layer` |  | String |  | StaticLayer,Pos4 |  |  | só edição |
| `pos5-layer` |  | String |  | StaticLayer,Pos5 |  |  | só edição |
- Sons (disparados pelas regras de animação da classe): switch.wav, switch.wav, switch.wav, switch.wav, switch.wav, switch.wav, switch.wav, switch.wav.

### ElectricSixPositionsSwitch (0-5) `Automotive.Switch.Switch6Positions0_5`

- domínios: elétrico.
- Conectores: `p` (rótulo 1), `n1` (rótulo 2), `n2` (rótulo 3), `n3` (rótulo 4), `n4` (rótulo 5), `n5` (rótulo 6).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `pos` | Posição | Integer |  | 0 | 0 | 5 | parâmetro de simulação; entrada externa; variável `pos` |
| `pos0-layer` |  | String |  | StaticLayer,Pos0 |  |  | só edição |
| `pos1-layer` |  | String |  | StaticLayer,Pos1 |  |  | só edição |
| `pos2-layer` |  | String |  | StaticLayer,Pos2 |  |  | só edição |
| `pos3-layer` |  | String |  | StaticLayer,Pos3 |  |  | só edição |
| `pos4-layer` |  | String |  | StaticLayer,Pos4 |  |  | só edição |
| `pos5-layer` |  | String |  | StaticLayer,Pos5 |  |  | só edição |
- Sons (disparados pelas regras de animação da classe): switch.wav, switch.wav, switch.wav, switch.wav, switch.wav, switch.wav, switch.wav, switch.wav, switch.wav, switch.wav.

### Chave configurável `Automotive.Switch.SwitchConfigurable`

- nome em inglês: Configurable switch; domínios: elétrico.
- Símbolos da biblioteca: Chave configurável (Electrical engineering/Electronics / Automotive technology / Switches and contacts / Configurable).
- Conectores: `IN1` (rótulo 1), `OUT11` (rótulo 2), `OUT12` (rótulo 3), `OUT13` (rótulo 4), `OUT14` (rótulo 5), `OUT15` (rótulo 6), `OUT16` (rótulo 7), `IN2` (rótulo 8), `OUT21` (rótulo 9), `OUT22` (rótulo 10), `OUT23` (rótulo 11), `OUT24` (rótulo 12), `OUT25` (rótulo 13), `OUT26` (rótulo 14), `IN3` (rótulo 15), `OUT31` (rótulo 16), `OUT32` (rótulo 17), `OUT33` (rótulo 18), `OUT34` (rótulo 19), `OUT35` (rótulo 20), `OUT36` (rótulo 21).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `n_in` |  | Integer |  | 1 |  |  |  |
| `n_out` |  | Integer |  | 2 |  |  |  |
| `actuation` |  | Integer |  | 0 |  |  |  |
| `notch` |  | Boolean |  | false |  |  |  |
| `switch_position_numbering_starts_with_zero` |  | Boolean |  | false |  |  |  |
| `switch_pos` |  | Boolean |  | false |  |  |  |
| `pos` | Posição | Integer |  | 1 | 1 | 6 | parâmetro de simulação; entrada externa; variável `pos` |
| `open11` | 1 | Boolean |  | false |  |  |  |
| `open12` | 2 | Boolean |  | false |  |  |  |
| `open13` | 3 | Boolean |  | false |  |  |  |
| `open14` | 4 | Boolean |  | false |  |  |  |
| `open15` | 5 | Boolean |  | false |  |  |  |
| `open16` | 6 | Boolean |  | false |  |  |  |
| `open21` | 1 | Boolean |  | false |  |  |  |
| `open22` | 2 | Boolean |  | false |  |  |  |
| `open23` | 3 | Boolean |  | false |  |  |  |
| `open24` | 4 | Boolean |  | false |  |  |  |
| `open25` | 5 | Boolean |  | false |  |  |  |
| `open26` | 6 | Boolean |  | false |  |  |  |
| `open31` | 1 | Boolean |  | false |  |  |  |
| `open32` | 2 | Boolean |  | false |  |  |  |
| `open33` | 3 | Boolean |  | false |  |  |  |
| `open34` | 4 | Boolean |  | false |  |  |  |
| `open35` | 5 | Boolean |  | false |  |  |  |
| `open36` | 6 | Boolean |  | false |  |  |  |
| `pos1-layer` |  | String |  | Frame,Inputs,Outputs,Positions,Pos1 |  |  |  |
| `pos2-layer` |  | String |  | Frame,Inputs,Outputs,Positions,Pos2 |  |  |  |
| `pos3-layer` |  | String |  | Frame,Inputs,Outputs,Positions,Pos3 |  |  |  |
| `pos4-layer` |  | String |  | Frame,Inputs,Outputs,Positions,Pos4 |  |  |  |
| `pos5-layer` |  | String |  | Frame,Inputs,Outputs,Positions,Pos5 |  |  |  |
| `pos6-layer` |  | String |  | Frame,Inputs,Outputs,Positions,Pos6 |  |  |  |
- Sons (disparados pelas regras de animação da classe): switch.wav, switch.wav, switch.wav, switch.wav, switch.wav, switch.wav, switch.wav, switch.wav, switch.wav, switch.wav.

### Interruptor do pisca alerta `Automotive.Switch.WarningLightSwitch`

- nome em inglês: Warning light switch; domínios: elétrico.
- Símbolos da biblioteca: Interruptor do pisca alerta (Electrical engineering/Electronics / Automotive technology / Switches and contacts / Special switches).
- Conectores: `A17` (rótulo 1), `A30` (rótulo 2), `A15` (rótulo 3), `S9` (rótulo 4), `A` (rótulo 5), `B` (rótulo 6), `C` (rótulo 7).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `pos` | Posição | Integer |  | 0 | 0 | 1 | parâmetro de simulação; entrada externa; variável `pos` |
| `U_N` | RatedElectricVoltage (~ElectricLamp) | Real | V / V | 12 | 0.1 | 400 | variável `U_N` |
| `P_N` | RatedElectricPower (~ElectricLamp) | Real | W / W | 0.1 | 0.1 | 1000 | variável `P_N` |
| `sig_color` | Cor do sinal | Integer |  | 65535 |  |  | variável `color` |
| `pos0-layer` |  | String |  | StaticLayer,Pos0,Indicator |  |  | só edição |
| `pos1-layer` |  | String |  | StaticLayer,Pos1,Indicator |  |  | só edição |

- Saídas: `brightness` Brilho (diagrama 1).
- Sons (disparados pelas regras de animação da classe): switch.wav, switch.wav.

### Interruptor do limpador `Automotive.Switch.WiperSwitch`

- nome em inglês: Wiper switch; domínios: elétrico.
- Símbolos da biblioteca: Interruptor do limpador (Electrical engineering/Electronics / Automotive technology / Switches and contacts / Special switches).
- Conectores: `P15` (rótulo 1), `P31` (rótulo 2), `P53` (rótulo 3), `P53b` (rótulo 4), `PJ` (rótulo 5).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `pos` | Posição | Integer |  | 1 | 1 | 4 | parâmetro de simulação; entrada externa; variável `pos` |
| `pos0-layer` |  | String |  | StaticLayer,Pos0 |  |  | só edição |
| `posJ-layer` |  | String |  | StaticLayer,PosJ |  |  | só edição |
| `pos1-layer` |  | String |  | StaticLayer,Pos1 |  |  | só edição |
| `pos2-layer` |  | String |  | StaticLayer,Pos2 |  |  | só edição |
- Sons (disparados pelas regras de animação da classe): switch.wav, switch.wav, switch.wav, switch.wav, switch.wav, switch.wav.

## Grupo de classes `Hyd` (171 classes)

### Cilindro configurável `Hyd.Actuator.CYL_CONF`

- nome em inglês: Configurable cylinder; domínios: hidráulico.
- Símbolos da biblioteca: Atuador de simples ação (Hydraulic / Actuators); Atuador de dupla ação (Hydraulic / Actuators); Atuador de dupla ação com amortecedor fim de curso (Hydraulic / Actuators); Atuador de dupla ação com haste passante e amortecedor de fim de curso (Hydraulic / Actuators).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `M` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `pos_label` | Sensor linear de posição | String |  |  |  |  | só edição |
| `d_piston` | Diâmetro do pistão | Real | mm / cm | 16 | 1 | 1000 | variável `d1` |
| `d_rod` | Diâmetro da haste | Real | mm / cm | 10 | 0 | 1000 | variável `d2` |
| `A_piston` | Área do êmbolo | Real | cm2 / cm2 | 2.0106 | 0 | 10000 | variável `A1` |
| `A_ring` | Área do anel | Real | cm2 / cm2 | 1.2252 | 0 | 10000 | variável `A2` |
| `xMax` | Curso máximo | Real | mm / mm | 200 | 1 | 5000 | variável `x_max` |
| `xStart` | Posição do Pistão | Real | mm / mm | 0 | 0 | 5000 | variável `x_start` |
| `F_extern_const` | Força externa | Real | N / N | 0 | -1000000 | 1000000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `F_ext` |
| `alpha` | Ângulo de montagem | Real | deg / deg | 0 | 0 | 360 | variável `alpha` |
| `connector_left` |  | Boolean |  | true |  |  |  |
| `connector_right` |  | Boolean |  | true |  |  |  |
| `cylNumber` |  | Integer |  | 1 |  |  |  |
| `use_F_const` |  | Boolean |  | true |  |  | parâmetro de simulação |
| `auto_friction` | Entrada de parâmetro | Boolean |  | true |  |  | parâmetro de simulação; avançado; só edição |
| `auto_mass` | Entrada de parâmetro | Boolean |  | true |  |  | parâmetro de simulação; avançado; só edição |
| `F_var_ex` |  | String |  | {0, 0} |  |  |  |
| `F_var_re` |  | String |  | {0, 0} |  |  |  |
| `rod_left` |  | Boolean |  | false |  |  |  |
| `rod_right` |  | Boolean |  | true |  |  |  |
| `GLeak` | Vazamento | Real | l/(min.bar) / l/(min.bar) | 0 | 0 | 10 | avançado; variável `G_leak` |
| `m_cyl` | Massa em movimento | Real | kg / kg | 0.3 | 0.01 | 1000 | avançado; variável `m_cyl` |
| `m_ext` | Massa em movimento | Real | kg / kg | 0 | 0 | 10000 |  |
| `mu_B_ext` |  | Real |  | 0 | 0 | 2 |  |
| `F_B` | Força de arranque | Real | N / N | 65 | 0 | 10000 | avançado; variável `F_B` |
| `F_M` | Força de atrito em Coulomb | Real | N / N | 55 | 0 | 10000 | avançado; variável `F_M` |
| `tv` | Velocidade | Real | m/s / m/s | 0.1 | 0 | 1 | parâmetro de simulação; só edição |
| `tf` | Força | Real | N / N | 80 | 0 | 250 | parâmetro de simulação; só edição |
| `v_M` |  | Real | m/s / m/s | 0.01 |  |  |  |
| `F_V` | Atrito viscoso | Real | N.s/m / N.s/m | 215 | 0.1 | 10000 | avançado; variável `F_V` |
| `mu_M_ext` |  | Real |  | 0 | 0 | 2 |  |
| `spring_left` |  | Boolean |  | false |  |  |  |
| `spring_right` |  | Boolean |  | false |  |  |  |
| `p_spring_min` | Pressão da mola em x=0 | Real | MPa / bar | 0.4 | 0 | 40 | avançado; variável `ps_min` |
| `p_spring_max` | Pressão da mola em x=x_max | Real | MPa / bar | 1 | 0 | 40 | avançado; variável `ps_max` |
| `damping_left` |  | Boolean |  | false |  |  |  |
| `damping_right` |  | Boolean |  | false |  |  |  |
| `len_damp` | Percurso de amortecimento | Real | mm / mm | 10 | 0 | 100 | avançado; variável `len_damp` |

- Saídas: `x` Posição [mm] (diagrama 0); `v` Velocidade [m/s] (diagrama 1); `a` Aceleração [m/s2] (diagrama 2); `F` Força [N] (diagrama 3); `F_spring` Força física da mola [N] (diagrama 4); `PIC_x`.
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Vazamento interno; 2 = atrito elevado.
- Parâmetros de falha: `GLeak_err` Vazamento [l/(min.bar)] padrão 0.035, faixa 0 a 1000; `Fv_err` Atrito viscoso [N.s/m] padrão 10000, faixa 0 a 10000000.
- Som ao mudar `x`: cylinder.wav.

### Dual function cylinder `Hyd.Actuator.DualFunctionCylinder01`

- domínios: hidráulico.
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3), `T` (rótulo 4), `M` (rótulo 5).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `F_ext` | Força externa | Real | N / N | 0 | -1000000 | 1000000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `F_ext` |
| `alpha` | Ângulo de montagem | Real | deg / rad | 0 | 0 | 360 | variável `alpha` |
| `d1_piston_left` | Diâmetro do pistão | Real | mm / cm | 60 | 1 | 1000 | variável `d1_P` |
| `xStart1` | Posição do Pistão | Real | mm / mm | 0 | 0 | 10000 | variável `x1_start` |
| `x1_max` | Curso máximo | Real | mm / mm | 300 | 1 | 10000 | variável `x1_max` |
| `m1` | Massa em movimento | Real | kg / kg | 1 | 0.01 | 1000 | variável `m1` |
| `auto_friction1` | Entrada de parâmetro | Integer |  | 1 |  |  |  |
| `F_B1` | Força de arranque | Real | N / N | 65 | 0 | 10000 | variável `F_B1` |
| `F_C1` | Força de atrito em Coulomb | Real | N / N | 55 | 0 | 10000 | variável `F_M1` |
| `fvfr1` | Atrito viscoso | Real | N.s/m / N.s/m | 215 | 0.1 | 10000 | variável `F_V1` |
| `len_damp1` | Percurso de amortecimento | Real | mm / mm | 0 | 0 | 1000 | variável `len_damp1` |
| `F_V_damp1` | Damping friction | Real | N.s/m / N.s/m | 10000 | 1 | 1000000 | variável `F_V_damp1` |
| `d2_piston_left` | Diâmetro do pistão | Real | mm / cm | 60 | 1 | 1000 | variável `d2_P` |
| `d2_rod_right` | Diâmetro da haste | Real | mm / cm | 30 | 1 | 1000 | variável `d_R` |
| `xStart` | Posição do Pistão | Real | mm / mm | 0 | 0 | 10000 | variável `x2_start` |
| `x2_min` | Minimum position | Real | mm / mm | 0 | 0 | 10000 | variável `x2_min` |
| `xMax` | Curso máximo | Real | mm / mm | 300 | 1 | 10000 | variável `x2_max` |
| `xMax2` |  | Real | mm / mm | 300 | 1 | 10000 |  |
| `m2` | Massa em movimento | Real | kg / kg | 2 | 0.01 | 1000 | variável `m2` |
| `auto_friction2` | Entrada de parâmetro | Integer |  | 1 |  |  |  |
| `F_B2` | Força de arranque | Real | N / N | 65 | 0 | 10000 | variável `F_B2` |
| `F_C2` | Força de atrito em Coulomb | Real | N / N | 55 | 0 | 10000 | variável `F_M2` |
| `fvfr2` | Atrito viscoso | Real | N.s/m / N.s/m | 215 | 0.1 | 10000 | variável `F_V2` |
| `len_damp2` | Percurso de amortecimento | Real | mm / mm | 0 | 0 | 1000 | variável `len_damp2` |
| `F_V_damp2` | Damping friction | Real | N.s/m / N.s/m | 10000 | 1 | 1000000 | variável `F_V_damp2` |

- Saídas: `x1` PhysicalPosition (~LabelCylinderPiston 1) [mm] (diagrama 1); `v1` PhysicalVelocity (~LabelCylinderPiston 1) [m/s] (diagrama 2); `a1` PhysicalAcceleration (~LabelCylinderPiston 1) [m/s2] (diagrama 3); `x2` PhysicalPosition (~LabelCylinderPiston 2) [mm] (diagrama 4); `v2` PhysicalVelocity (~LabelCylinderPiston 2) [m/s] (diagrama 5); `a2` PhysicalAcceleration (~LabelCylinderPiston 2) [m/s2] (diagrama 6); `PIC_x1`; `PIC_x`.

### Dual function cylinder `Hyd.Actuator.DualFunctionCylinder02`

- domínios: hidráulico.
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3), `T` (rótulo 4), `M` (rótulo 5).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `F_ext` | Força externa | Real | N / N | 0 | -1000000 | 1000000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `F_ext` |
| `alpha` | Ângulo de montagem | Real | deg / rad | 0 | 0 | 360 | variável `alpha` |
| `d1_piston_left` | Diâmetro do pistão | Real | mm / cm | 60 | 1 | 1000 | variável `d1_P` |
| `d1_rod_right` | Diâmetro da haste | Real | mm / cm | 30 | 1 | 1000 | variável `d_R` |
| `xStart1` | Posição do Pistão | Real | mm / mm | 0 | 0 | 10000 | variável `x1_start` |
| `x1_max` | Curso máximo | Real | mm / mm | 300 | 1 | 10000 | variável `x1_max` |
| `m1` | Massa em movimento | Real | kg / kg | 1 | 0.01 | 1000 | variável `m1` |
| `auto_friction1` | Entrada de parâmetro | Integer |  | 1 |  |  |  |
| `F_B1` | Força de arranque | Real | N / N | 65 | 0 | 10000 | variável `F_B1` |
| `F_C1` | Força de atrito em Coulomb | Real | N / N | 55 | 0 | 10000 | variável `F_M1` |
| `fvfr1` | Atrito viscoso | Real | N.s/m / N.s/m | 215 | 0.1 | 10000 | variável `F_V1` |
| `len_damp1` | Percurso de amortecimento | Real | mm / mm | 0 | 0 | 1000 | variável `len_damp1` |
| `F_V_damp1` | Damping friction | Real | N.s/m / N.s/m | 10000 | 1 | 1000000 | variável `F_V_damp1` |
| `d2_piston_left` | Diâmetro do pistão | Real | mm / cm | 60 | 1 | 1000 | variável `d2_P` |
| `xStart` | Posição do Pistão | Real | mm / mm | 0 | 0 | 10000 | variável `x2_start` |
| `x2_min` | Minimum position | Real | mm / mm | 0 | 0 | 10000 | variável `x2_min` |
| `xMax` | Curso máximo | Real | mm / mm | 300 | 1 | 10000 | variável `x2_max` |
| `xMax2` |  | Real | mm / mm | 300 | 1 | 10000 |  |
| `m2` | Massa em movimento | Real | kg / kg | 2 | 0.01 | 1000 | variável `m2` |
| `auto_friction2` | Entrada de parâmetro | Integer |  | 1 |  |  |  |
| `F_B2` | Força de arranque | Real | N / N | 65 | 0 | 10000 | variável `F_B2` |
| `F_C2` | Força de atrito em Coulomb | Real | N / N | 55 | 0 | 10000 | variável `F_M2` |
| `fvfr2` | Atrito viscoso | Real | N.s/m / N.s/m | 215 | 0.1 | 10000 | variável `F_V2` |
| `len_damp2` | Percurso de amortecimento | Real | mm / mm | 0 | 0 | 1000 | variável `len_damp2` |
| `F_V_damp2` | Damping friction | Real | N.s/m / N.s/m | 10000 | 1 | 1000000 | variável `F_V_damp2` |

- Saídas: `x1` PhysicalPosition (~LabelCylinderPiston 1) [mm] (diagrama 1); `v1` PhysicalVelocity (~LabelCylinderPiston 1) [m/s] (diagrama 2); `a1` PhysicalAcceleration (~LabelCylinderPiston 1) [m/s2] (diagrama 3); `x2` PhysicalPosition (~LabelCylinderPiston 2) [mm] (diagrama 4); `v2` PhysicalVelocity (~LabelCylinderPiston 2) [m/s] (diagrama 5); `a2` PhysicalAcceleration (~LabelCylinderPiston 2) [m/s2] (diagrama 6); `PIC_x1`; `PIC_x`.

### Dual function cylinder `Hyd.Actuator.DualFunctionCylinder03`

- domínios: hidráulico.
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3), `TL` (rótulo 4), `TR` (rótulo 5), `M` (rótulo 6).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `F_ext` | Força externa | Real | N / N | 0 | -1000000 | 1000000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `F_ext` |
| `alpha` | Ângulo de montagem | Real | deg / rad | 0 | 0 | 360 | variável `alpha` |
| `d1_piston_left` | Diâmetro do pistão | Real | mm / cm | 60 | 1 | 1000 | variável `d1_P` |
| `d1_rod_left` | PhysicalDiameterPistonRod (~LeftAlignment) | Real | mm / cm | 30 | 1 | 1000 | variável `d_RL` |
| `d1_rod_right` | PhysicalDiameterPistonRod (~RightAlignment) | Real | mm / cm | 30 | 1 | 1000 | variável `d_RR` |
| `xStart1` | Posição do Pistão | Real | mm / mm | 0 | 0 | 10000 | variável `x1_start` |
| `x1_max` | Curso máximo | Real | mm / mm | 300 | 1 | 10000 | variável `x1_max` |
| `m1` | Massa em movimento | Real | kg / kg | 1 | 0.01 | 1000 | variável `m1` |
| `auto_friction1` | Entrada de parâmetro | Integer |  | 1 |  |  |  |
| `F_B1` | Força de arranque | Real | N / N | 65 | 0 | 10000 | variável `F_B1` |
| `F_C1` | Força de atrito em Coulomb | Real | N / N | 55 | 0 | 10000 | variável `F_M1` |
| `fvfr1` | Atrito viscoso | Real | N.s/m / N.s/m | 215 | 0.1 | 10000 | variável `F_V1` |
| `len_damp1` | Percurso de amortecimento | Real | mm / mm | 0 | 0 | 1000 | variável `len_damp1` |
| `F_V_damp1` | Damping friction | Real | N.s/m / N.s/m | 10000 | 1 | 1000000 | variável `F_V_damp1` |
| `d2_piston_left` | Diâmetro do pistão | Real | mm / cm | 60 | 1 | 1000 | variável `d2_P` |
| `xStart` | Posição do Pistão | Real | mm / mm | 0 | 0 | 10000 | variável `x2_start` |
| `x2_min` | Minimum position | Real | mm / mm | 0 | 0 | 10000 | variável `x2_min` |
| `xMax` | Curso máximo | Real | mm / mm | 300 | 1 | 10000 | variável `x2_max` |
| `xMax2` |  | Real | mm / mm | 300 | 1 | 10000 |  |
| `m2` | Massa em movimento | Real | kg / kg | 2 | 0.01 | 1000 | variável `m2` |
| `auto_friction2` | Entrada de parâmetro | Integer |  | 1 |  |  |  |
| `F_B2` | Força de arranque | Real | N / N | 65 | 0 | 10000 | variável `F_B2` |
| `F_C2` | Força de atrito em Coulomb | Real | N / N | 55 | 0 | 10000 | variável `F_M2` |
| `fvfr2` | Atrito viscoso | Real | N.s/m / N.s/m | 215 | 0.1 | 10000 | variável `F_V2` |
| `len_damp2` | Percurso de amortecimento | Real | mm / mm | 0 | 0 | 1000 | variável `len_damp2` |
| `F_V_damp2` | Damping friction | Real | N.s/m / N.s/m | 10000 | 1 | 1000000 | variável `F_V_damp2` |

- Saídas: `x1` PhysicalPosition (~LabelCylinderPiston 1) [mm] (diagrama 1); `v1` PhysicalVelocity (~LabelCylinderPiston 1) [m/s] (diagrama 2); `a1` PhysicalAcceleration (~LabelCylinderPiston 1) [m/s2] (diagrama 3); `x2` PhysicalPosition (~LabelCylinderPiston 2) [mm] (diagrama 4); `v2` PhysicalVelocity (~LabelCylinderPiston 2) [m/s] (diagrama 5); `a2` PhysicalAcceleration (~LabelCylinderPiston 2) [m/s2] (diagrama 6); `PIC_x1`; `PIC_x`.

### Dual function cylinder `Hyd.Actuator.DualFunctionCylinder04`

- domínios: hidráulico.
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3), `TL` (rótulo 4), `TR` (rótulo 5), `M` (rótulo 6).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `F_ext1` | PhysicalExternalForce (~LabelCylinderPiston 1) | Real | N / N | 0 | -1000000 | 1000000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `F_ext1` |
| `F_ext` | PhysicalExternalForce (~LabelCylinderPiston 2) | Real | N / N | 0 | -1000000 | 1000000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `F_ext2` |
| `alpha` | Ângulo de montagem | Real | deg / rad | 0 | 0 | 360 | variável `alpha` |
| `d1_piston_left` | Diâmetro do pistão | Real | mm / cm | 60 | 1 | 1000 | variável `d1_P` |
| `d1_rod_left` | Diâmetro da haste | Real | mm / cm | 30 | 1 | 1000 | variável `d1_R` |
| `xStart1` | Posição do Pistão | Real | mm / mm | 0 | 0 | 10000 | variável `x1_start` |
| `x1_max` | Curso máximo | Real | mm / mm | 300 | 1 | 10000 | variável `x1_max` |
| `m1` | Massa em movimento | Real | kg / kg | 1 | 0.01 | 1000 | variável `m1` |
| `auto_friction1` | Entrada de parâmetro | Integer |  | 1 |  |  |  |
| `F_B1` | Força de arranque | Real | N / N | 65 | 0 | 10000 | variável `F_B1` |
| `F_C1` | Força de atrito em Coulomb | Real | N / N | 55 | 0 | 10000 | variável `F_M1` |
| `fvfr1` | Atrito viscoso | Real | N.s/m / N.s/m | 215 | 0.1 | 10000 | variável `F_V1` |
| `len_damp1` | Percurso de amortecimento | Real | mm / mm | 0 | 0 | 1000 | variável `len_damp1` |
| `F_V_damp1` | Damping friction | Real | N.s/m / N.s/m | 10000 | 1 | 1000000 | variável `F_V_damp1` |
| `d2_piston_left` | Diâmetro do pistão | Real | mm / cm | 60 | 1 | 1000 | variável `d2_P` |
| `d2_rod_right` | Diâmetro da haste | Real | mm / cm | 30 | 1 | 1000 | variável `d2_R` |
| `xStart` | Posição do Pistão | Real | mm / mm | 0 | 0 | 10000 | variável `x2_start` |
| `x2_min` | Minimum position | Real | mm / mm | 0 | 0 | 10000 | variável `x2_min` |
| `xMax` | Curso máximo | Real | mm / mm | 300 | 1 | 10000 | variável `x2_max` |
| `xMax2` |  | Real | mm / mm | 300 | 1 | 10000 |  |
| `m2` | Massa em movimento | Real | kg / kg | 2 | 0.01 | 1000 | variável `m2` |
| `auto_friction2` | Entrada de parâmetro | Integer |  | 1 |  |  |  |
| `F_B2` | Força de arranque | Real | N / N | 65 | 0 | 10000 | variável `F_B2` |
| `F_C2` | Força de atrito em Coulomb | Real | N / N | 55 | 0 | 10000 | variável `F_M2` |
| `fvfr2` | Atrito viscoso | Real | N.s/m / N.s/m | 215 | 0.1 | 10000 | variável `F_V2` |
| `len_damp2` | Percurso de amortecimento | Real | mm / mm | 0 | 0 | 1000 | variável `len_damp2` |
| `F_V_damp2` | Damping friction | Real | N.s/m / N.s/m | 10000 | 1 | 1000000 | variável `F_V_damp2` |

- Saídas: `x1` PhysicalPosition (~LabelCylinderPiston 1) [mm] (diagrama 2); `v1` PhysicalVelocity (~LabelCylinderPiston 1) [m/s] (diagrama 3); `a1` PhysicalAcceleration (~LabelCylinderPiston 1) [m/s2] (diagrama 4); `x2` PhysicalPosition (~LabelCylinderPiston 2) [mm] (diagrama 5); `v2` PhysicalVelocity (~LabelCylinderPiston 2) [m/s] (diagrama 6); `a2` PhysicalAcceleration (~LabelCylinderPiston 2) [m/s2] (diagrama 7); `PIC_x1`; `PIC_x`.

### Unidade de carga/ simulador de carga do cilindro `Hyd.Actuator.LoadingUnit_1`

- nome em inglês: Loading unit/cylinder load simulator; domínios: hidráulico.
- Símbolos da biblioteca: Unidade de carga/ simulador de carga do cilindro (Hydraulic / Actuators); Unidade de carga/ simulador de carga do cilindro (Hydraulic / Mobile hydraulics / Actuators).
- Conectores: `A11` (rótulo 1), `A12` (rótulo 2), `A21` (rótulo 3), `A22` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `d_piston` | Diâmetro do pistão | Real | mm / cm | 16 | 1 | 1000 | variável `d1` |
| `d_rod` | Diâmetro da haste | Real | mm / cm | 10 | 1 | 1000 | variável `d2` |
| `xStart` | Posição do Pistão | Real | mm / mm | 0 | 0 | 5000 | variável `x_start` |
| `xMax` | Curso máximo | Real | mm / mm | 200 | 1 | 10000 | variável `x_max` |
| `alpha` | Ângulo de montagem | Real | deg / deg | 0 | 0 | 360 | avançado; variável `alpha` |
| `m` | Massa em movimento | Real | kg / kg | 0.6 | 0.01 | 1000 | avançado; variável `m` |
| `rT_prv` |  | Real | bar.min2/l2 / bar.min2/l2 | 0.09 |  |  |  |
| `p0_prv` | Pressão de abertura | Real | MPa / bar | 12 | 0 | 40 | variável `p0` |
| `dpEnd_prv` |  | Real | MPa / bar | 3.53 |  |  |  |
| `rT_cv` |  | Real | bar.min2/l2 / bar.min2/l2 | 0.07 |  |  |  |
| `v_M` |  | Real | m/s / m/s | 0.01 |  |  |  |
| `F_V` | Atrito viscoso | Real | N.s/m / N.s/m | 215 | 0.1 | 10000 | avançado; variável `F_V` |
| `F_M` | Força de atrito em Coulomb | Real | N / N | 55 | 0 | 10000 | avançado; variável `F_M` |
| `F_B` | Força de arranque | Real | N / N | 65 | 0 | 10000 | avançado; variável `F_B` |
| `tv` | Velocidade | Real | m/s / m/s | 0.1 | 0 | 1 | parâmetro de simulação; só edição |
| `tf` | Força | Real | N / N | 80 | 0 | 250 | parâmetro de simulação; só edição |

- Saídas: `PIC_x`; `PIC_PV1_x`; `PIC_PV2_x`; `PIC_CV1_x`; `PIC_CV2_x`; `x` Posição [mm] (diagrama 0); `v` Velocidade [m/s] (diagrama 1); `a` Aceleração [m/s2] (diagrama 2).

### Unidade de carga/ simulador de carga do cilindro `Hyd.Actuator.LoadingUnit_2`

- nome em inglês: Loading unit/cylinder load simulator; domínios: hidráulico.
- Símbolos da biblioteca: Unidade de carga/ simulador de carga do cilindro (Hydraulic / Actuators); Unidade de carga/ simulador de carga do cilindro (Hydraulic / Mobile hydraulics / Actuators).
- Conectores: `A11` (rótulo 1), `A12` (rótulo 2), `A21` (rótulo 3), `A22` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `d_piston` | Diâmetro do pistão | Real | mm / cm | 16 | 1 | 1000 | variável `d1` |
| `d_rod` | Diâmetro da haste | Real | mm / cm | 10 | 1 | 1000 | variável `d2` |
| `xStart` | Posição do Pistão | Real | mm / mm | 0 | 0 | 5000 | variável `x_start` |
| `xMax` | Curso máximo | Real | mm / mm | 200 | 1 | 10000 | variável `x_max` |
| `alpha` | Ângulo de montagem | Real | deg / deg | 0 | 0 | 360 | variável `alpha` |
| `m` | Massa em movimento | Real | kg / kg | 0.6 | 0.01 | 1000 | avançado; variável `m` |
| `v_M` |  | Real | m/s / m/s | 0.01 |  |  |  |
| `F_V` | Atrito viscoso | Real | N.s/m / N.s/m | 215 | 0.1 | 10000 | avançado; variável `F_V` |
| `F_M` | Força de atrito em Coulomb | Real | N / N | 55 | 0 | 10000 | avançado; variável `F_M` |
| `F_B` | Força de arranque | Real | N / N | 65 | 0 | 10000 | avançado; variável `F_B` |
| `tv` | Velocidade | Real | m/s / m/s | 0.1 | 0 | 1 | parâmetro de simulação; só edição |
| `tf` | Força | Real | N / N | 80 | 0 | 250 | parâmetro de simulação; só edição |

- Saídas: `PIC_x`; `x` Posição [mm] (diagrama 0); `v` Velocidade [m/s] (diagrama 1); `a` Aceleração [m/s2] (diagrama 2).

### Motor hidráulico `Hyd.Actuator.MotorWithOpticalSensor`

- nome em inglês: Hydraulic motor; domínios: hidráulico.
- Símbolos da biblioteca: Motor hidráulico (Hydraulic / Actuators).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `S` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `M_ext` | Torque externo | Real | N.m / N.m | 0 | -1000 | 1000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `T_ext` |
| `torqueType` | Torque externo | ControlledQuantity |  | TorquePassive |  |  | parâmetro de simulação; entrada externa |
| `displacement` | Deslocamento | Real | cm3 / l | 8.2 | 0.001 | 10000 | variável `V` |
| `f` | Atrito | Real | N.m.s/rad / N.m.s/rad | 0.0108 | 0.001 | 100 | avançado; variável `f` |
| `I` | Momento de inércia | Real | kg.m2 / kg.m2 | 0.0001 | 0.0001 | 10 | avançado; variável `J` |
| `GLeak` | Vazamento | Real | l/(min.bar) / l/(min.bar) | 0.0126 | 0 | 10 | variável `GL` |
| `pulsesPerRevolution` | Pulsos por revolução | Integer |  | 3 | 0 | 20 | variável `ppr` |

- Saídas: `q` Vazão [l/min] (diagrama 1); `rpm` Rotação [1/min] (diagrama 0); `M_ext_act` Torque externo [N.m] (diagrama 2).

### Amplificador de pressão `Hyd.Actuator.PressureIntensifier01`

- nome em inglês: Pressure intensifier; domínios: hidráulico.
- Símbolos da biblioteca: Amplificador de pressão (Hydraulic / Supply elements).
- Conectores: `IN` (rótulo 1), `R` (rótulo 2), `H` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `ratio` | Relação de transmissão | Real |  | 2 | 1.1 | 20 | variável `r` |
| `GLeak` | FluidicLeakage IN-R | Real | l/(min.bar) / l/(min.bar) | 0.05 | 0 | 100 | variável `G_leak` |
| `p_max_lo` | PhysicalMaximumPressure (IN) | Real | bar / bar | 125 | 1 | 500 | variável `p_max_lo` |
| `q_max_lo` | PhysicalMaxVolFlowRate (IN) | Real | l/min / l/min | 14 | 0.1 | 100 | variável `q_max_lo` |
| `q_ref_hi` | PhysicalMaxVolFlowRate (H) | Real | l/min / l/min | 1.3 | 0.1 | 100 | variável `q_max_hi` |

- Saídas: `PIC_CYL_x`; `PIC_DV_x`; `PIC_CV1_x`; `PIC_CV2_x`; `PIC_CV3_x`.

### Motor hidráulico `Hyd.Actuator.RotaryMotor`

- nome em inglês: Hydraulic motor; domínios: hidráulico.
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | 152858.pic |  |  | só edição |
| `M_ext` | Torque externo | Real | N.m / N.m | 0 | -1000 | 1000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `T_ext` |
| `displacement` | Deslocamento | Real | l / l | 0.008 | 0.00001 | 5 | variável `V` |
| `f` | Atrito | Real | N.m.s/rad / N.m.s/rad | 0.0108 | 0.001 | 100 | variável `f` |
| `I` | Momento de inércia | Real | kg.m2 / kg.m2 | 0.0001 | 0.0001 | 10 | variável `J` |
| `GLeak` | Vazamento | Real | l/(min.bar) / l/(min.bar) | 0.0126 | 0 | 10 | variável `GL` |

- Saídas: `q` Vazão [l/min] (diagrama 1); `rpm` Rotação [1/min] (diagrama 0).

### RotaryMotorFS4 `Hyd.Actuator.RotaryMotorFS4`

- domínios: hidráulico.
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `M_ext` | Torque externo | Real | N.m / N.m | 0 | -1000 | 1000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `T_ext` |
| `displacement` | Deslocamento | Real | l / l | 0.008 | 0.00001 | 5 | variável `V` |
| `f` | Atrito | Real | N.m.s/rad / N.m.s/rad | 0.0108 | 0.001 | 100 | variável `f` |
| `I` | Momento de inércia | Real | kg.m2 / kg.m2 | 0.0001 | 0.0001 | 10 | variável `J` |
| `GLeak` | Vazamento | Real | l/(min.bar) / l/(min.bar) | 0 | 0 | 10 | variável `GL` |

- Saídas: `q` Vazão [l/min] (diagrama 1); `rpm` Rotação [1/min] (diagrama 0).

###  `Hyd.Actuator.RotaryMotorFS4`

- domínios: hidráulico.

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | durchfl.pic |  |  | parâmetro de simulação; só edição |

###  `Hyd.Actuator.RotaryMotorFS4`

- domínios: hidráulico.

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | 152858.pic |  |  | parâmetro de simulação; só edição |

###  `Hyd.Actuator.RotaryMotorFS4`

- domínios: hidráulico.

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | 152858.pic |  |  | parâmetro de simulação; só edição |

### Atuador semi-rotativo `Hyd.Actuator.SemiRotaryMotor`

- nome em inglês: Semi-rotary actuator; domínios: hidráulico.
- Símbolos da biblioteca: Atuador semi-rotativo (Hydraulic / Actuators).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `S1` (rótulo 3), `S2` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `M_ext` | Torque externo | Real | N.m / N.m | 0 | -1000 | 1000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `T_ext` |
| `xMax` | PhysicalRotationAngle (max) | Real | deg / deg | 180 | 1 | 360 | variável `x_max` |
| `xStart` | Posição Inicial | Real | deg / deg | 0 | 0 | 360 | variável `x_start` |
| `vol` | Deslocamento | Real | l / l | 0.1 | 0.0001 | 1000 | variável `V` |
| `f` | Atrito | Real | N.m.s/rad / N.m.s/rad | 0.1 | 0.01 | 100 | variável `f` |
| `I` | Momento de inércia | Real | kg.m2 / kg.m2 | 0.0001 | 1e-005 | 1 | variável `J` |
| `x11` |  | Real | deg / deg | 0 |  |  |  |
| `x12` |  | Real | deg / deg | 0 |  |  |  |
| `x21` |  | Real | deg / deg | 180 |  |  |  |
| `x22` |  | Real | deg / deg | 180 |  |  |  |
| `label1` |  | String |  |  |  |  |  |
| `label2` |  | String |  |  |  |  |  |
| `picture` |  | String |  | par1o.pic |  |  | parâmetro de simulação; só edição |

- Saídas: `PIC_x`; `x` Ângulo de rotação [deg] (diagrama 0).

### Atuador semi-rotativo `Hyd.Actuator.SemiRotaryMotor`

- nome em inglês: Semi-rotary actuator; domínios: hidráulico.
- Símbolos da biblioteca: Atuador semi-rotativo (Hydraulic / Actuators).

### Válvula direcional 8/n vias `Hyd.DirectionalValve.EightPins`

- nome em inglês: 8/n-way directional valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula direcional 8/n vias (Hydraulic / Directional valves / Configurable).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3), `C4` (rótulo 4), `C5` (rótulo 5), `C6` (rótulo 6), `C7` (rótulo 7), `C8` (rótulo 8), `HL` (rótulo 9), `HR` (rótulo 10), `EL` (rótulo 11), `ER` (rótulo 12), `ML` (rótulo 13), `MR` (rótulo 14), `SEL` (rótulo 15), `SER` (rótulo 16).
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Atuador bloqueado.

### Válvula 5/n vias `Hyd.DirectionalValve.FivePins`

- nome em inglês: 5/n Way Valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula 5/n vias (Hydraulic / Directional valves / Configurable).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3), `C4` (rótulo 4), `C5` (rótulo 5), `HL` (rótulo 6), `HR` (rótulo 7), `EL` (rótulo 8), `ER` (rótulo 9), `ML` (rótulo 10), `MR` (rótulo 11), `SEL` (rótulo 12), `SER` (rótulo 13).
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Atuador bloqueado.

### Válvula 4/n vias `Hyd.DirectionalValve.FourPins`

- nome em inglês: 4/n Way Valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula 4/n vias (Hydraulic / Directional valves / Configurable); Válvula de alavanca de 4/2 vias (Hydraulic / Directional valves / Mechanically operated); Válvula de alavanca manual de 4/3 vias com centro fechado (Hydraulic / Directional valves / Mechanically operated); Válvula de alavanca de 4/3 vias com centro tandem (Hydraulic / Directional valves / Mechanically operated); Válvula de alavanca de 4/3 vias com A e B abertas para T (Hydraulic / Directional valves / Mechanically operated); Válvula solenóide de 4/2 vias (Hydraulic / Directional valves / Solenoid operated); Válvula de 4/2 vias, duplo solenóide (Hydraulic / Directional valves / Solenoid operated); Válvula solenoide de 4/3 vias com centro fechado (Hydraulic / Directional valves / Solenoid operated); Válvula solenoide de 4/3 vias com centro tandem (Hydraulic / Directional valves / Solenoid operated); Válvula solenoide de 4/3 vias com A e B abertas para T (Hydraulic / Directional valves / Solenoid operated).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3), `C4` (rótulo 4), `HL` (rótulo 5), `HR` (rótulo 6), `EL` (rótulo 7), `ER` (rótulo 8), `ML` (rótulo 9), `MR` (rótulo 10), `SEL` (rótulo 11), `SER` (rótulo 12).
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Atuador bloqueado; 2 = Todas as portas conectadas na posição 2.

### Válvula direcional 7/n vias `Hyd.DirectionalValve.SevenPins`

- nome em inglês: 7/n-way directional valve; domínios: hidráulico.
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3), `C4` (rótulo 4), `C5` (rótulo 5), `C6` (rótulo 6), `C7` (rótulo 7), `HL` (rótulo 8), `HR` (rótulo 9), `EL` (rótulo 10), `ER` (rótulo 11), `ML` (rótulo 12), `MR` (rótulo 13), `SEL` (rótulo 14), `SER` (rótulo 15).
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Atuador bloqueado.

### Válvula direcional 6/n vias `Hyd.DirectionalValve.SixPins`

- nome em inglês: 6/n-way directional valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula direcional 6/n vias (Hydraulic / Directional valves / Configurable).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3), `C4` (rótulo 4), `C5` (rótulo 5), `C6` (rótulo 6), `HL` (rótulo 7), `HR` (rótulo 8), `EL` (rótulo 9), `ER` (rótulo 10), `ML` (rótulo 11), `MR` (rótulo 12), `SEL` (rótulo 13), `SER` (rótulo 14).
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Atuador bloqueado.

### Vávula 3/n vias `Hyd.DirectionalValve.ThreePins`

- nome em inglês: 3/n Way Valve; domínios: hidráulico.
- Símbolos da biblioteca: Vávula 3/n vias (Hydraulic / Directional valves / Configurable); Válvula de alavanca de 3/2 vias (Hydraulic / Directional valves / Mechanically operated).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3), `HL` (rótulo 4), `HR` (rótulo 5), `EL` (rótulo 6), `ER` (rótulo 7), `ML` (rótulo 8), `MR` (rótulo 9), `SEL` (rótulo 10), `SER` (rótulo 11).
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Atuador bloqueado.

### Válvula 2/n vias `Hyd.DirectionalValve.TwoPins`

- nome em inglês: 2/n Way Valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula 2/n vias (Hydraulic / Directional valves / Configurable); Válvula de came de 2/2 vias (Hydraulic / Directional valves / Mechanically operated).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `HL` (rótulo 3), `HR` (rótulo 4), `EL` (rótulo 5), `ER` (rótulo 6), `ML` (rótulo 7), `MR` (rótulo 8), `SEL` (rótulo 9), `SER` (rótulo 10).
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Atuador bloqueado.

### Válvula solenóide de 2/2 vias `Hyd.DirectionalValve2.DirectionalValve_01`

- nome em inglês: 2/2-way solenoid valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula solenóide de 2/2 vias (Hydraulic / Directional valves / Solenoid operated).
- Conectores: `C1` (rótulo 5), `C2` (rótulo 6), `Y` (rótulo 7).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `posNoWanted` | Posição desejada | Integer |  | 0 | 0 | 2 | parâmetro de simulação; entrada externa; variável `pos_set` |
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 7.76e-4 | 1e-6 | 1000 | variável `RT` |
| `vMin` | Tensão mínima | Real | V / V | 20 | 0.1 | 300 | avançado; variável `U_min` |
| `onDelay` | Tempo de ajuste | Real | s / s | 0.02 | 1e-4 | 10 | avançado; variável `t_on` |
| `offDelay` | Tempo de reajuste | Real | s / s | 0.03 | 1e-4 | 10 | avançado; variável `t_off` |
| `tq` | Vazão | Real | l/min / l/min | 120 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | bar / bar | 10 | 0 | 400 | parâmetro de simulação; só edição |

- Saídas: `PIC_x`; `posNo` Posição (diagrama 0).
- Som ao mudar `posNo`: valve.wav.

### Válvula solenóide de 2/2 vias `Hyd.Emb0001.DFDA_1`

- nome em inglês: 2/2-way solenoid valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula solenóide de 2/2 vias (Hydraulic / Directional valves / Solenoid operated).
- Conectores: `C1` (rótulo 5), `C2` (rótulo 6), `Y` (rótulo 7).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `posNoWanted` | Posição desejada | Integer |  | 0 | 0 | 2 | parâmetro de simulação; entrada externa; variável `pos_set` |
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 7.76e-4 | 1e-6 | 1000 | variável `RT` |
| `p0` | Pressão de abertura | Real | MPa / bar | 0.35 | 0.001 | 40 | variável `p0` |
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 0.05 | 0.001 | 10 | avançado; variável `dp` |
| `rT_cv` | HydraulicResistance CV | Real | bar.min2/l2 / bar.min2/l2 | 5.54e-4 | 1e-6 | 1000 | variável `RT_AC` |
| `vMin` | Tensão mínima | Real | V / V | 20 | 0.1 | 300 | avançado; variável `U_min` |
| `onDelay` | Tempo de ajuste | Real | s / s | 0.02 | 1e-4 | 10 | avançado; variável `t_on` |
| `offDelay` | Tempo de reajuste | Real | s / s | 0.03 | 1e-4 | 10 | avançado; variável `t_off` |
| `tq` | Vazão | Real | l/min / l/min | 120 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | bar / bar | 10 | 0 | 400 | parâmetro de simulação; só edição |

- Saídas: `PIC_x`; `PIC_CV_x`; `posNo` Posição (diagrama 0).
- Som ao mudar `posNo`: valve.wav.

### Válvula 2/n vias `Hyd.Emb0001.DFDA_2`

- nome em inglês: 2/n Way Valve; domínios: hidráulico.
- Conectores: `C1` (rótulo 5), `C2` (rótulo 6), `Y` (rótulo 7).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `posNoWanted` | Posição desejada | Integer |  | 0 | 0 | 2 | parâmetro de simulação; entrada externa; variável `pos_set` |
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 7.76e-4 | 1e-6 | 1000 | variável `RT` |
| `p0` | Pressão de abertura | Real | MPa / bar | 0.35 | 0.001 | 40 | variável `p0` |
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 0.05 | 0.001 | 10 | avançado; variável `dp` |
| `rT_cv` | HydraulicResistance CV | Real | bar.min2/l2 / bar.min2/l2 | 5.54e-4 | 1e-6 | 1000 | variável `RT_AC` |
| `vMin` | Tensão mínima | Real | V / V | 20 | 0.1 | 300 | avançado; variável `U_min` |
| `onDelay` | Tempo de ajuste | Real | s / s | 0.02 | 1e-4 | 10 | avançado; variável `t_on` |
| `offDelay` | Tempo de reajuste | Real | s / s | 0.03 | 1e-4 | 10 | avançado; variável `t_off` |
| `tq` | Vazão | Real | l/min / l/min | 120 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | bar / bar | 10 | 0 | 400 | parâmetro de simulação; só edição |

- Saídas: `PIC_x`; `PIC_CV_x`; `posNo` Posição (diagrama 0).
- Som ao mudar `posNo`: valve.wav.

### Válvula de controle de fluxo 2 vias `Hyd.FlowValve.FlowControlValve2Way01`

- nome em inglês: 2-way flow control valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula de controle de fluxo 2 vias (Hydraulic / Flow control valves/Shutoff valves).
- Conectores: `P` (rótulo 1), `A` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `q0` | Vazão nominal | Real | l/min / l/min | 1 | 0 | 500 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `q0` |
| `p0` | Pré-carga de mola | Real | MPa / bar | 0.6 | 0 | 10 | avançado; variável `p0` |
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 0.05 | 0.01 | 10 | avançado; variável `dp` |
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.3 | 1e-6 | 1000 | variável `RT` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Compensador de pressão sem função.

### Válvula de controle de fluxo 2 vias `Hyd.FlowValve.FlowControlValve2Way01`

- nome em inglês: 2-way flow control valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula de controle de fluxo 2 vias (Hydraulic / Flow control valves/Shutoff valves).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | 152851.pic |  |  | só edição |
| `p0` | Pré-carga de mola | Real | MPa / bar | 0.1 | 0 | 10 | avançado; variável `p0` |
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 0.01 | 0.01 | 10 | avançado; variável `dp` |

### Válvula de controle de fluxo 2 vias `Hyd.FlowValve.FlowControlValve2Way02`

- nome em inglês: 2-way flow control valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula de controle de fluxo 2 vias (Hydraulic / Flow control valves/Shutoff valves).
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `q0` | Vazão nominal | Real | l/min / l/min | 1 | 0 | 500 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `q0` |
| `p0` | Pré-carga de mola | Real | MPa / bar | 0.45 | 0 | 10 | avançado; variável `p0` |
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 0.05 | 0.01 | 10 | avançado; variável `dp` |
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.4 | 1e-6 | 1000 | variável `RT1` |
| `rT_cv` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.08 | 1e-6 | 1000 | variável `RT2` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `PIC_x`.
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Válvula de retenção sempre fechada; 2 = Válvula de retenção sempre aberta; 3 = Compensador de pressão sem função.

### Válvula de controle de fluxo 3 vias `Hyd.FlowValve.FlowControlValve3Way01`

- nome em inglês: 3-way flow control valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula de controle de fluxo 3 vias (Hydraulic / Flow control valves/Shutoff valves).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `C` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `q0` | Vazão nominal | Real | l/min / l/min | 1 | 0 | 500 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `q0` |
| `p0` | Pré-carga de mola | Real | MPa / bar | 0.5 | 0 | 10 | avançado; variável `p0` |
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 0.05 | 0.01 | 10 | avançado; variável `dp` |
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.4 | 1e-6 | 1000 | variável `RT` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

### Válvula de controle de fluxo 3 vias `Hyd.FlowValve.FlowControlValve3Way01`

- nome em inglês: 3-way flow control valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula de controle de fluxo 3 vias (Hydraulic / Flow control valves/Shutoff valves).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0` | Pré-carga de mola | Real | MPa / bar | 0.1 | 0 | 10 | avançado; variável `p0` |
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 0.01 | 0.01 | 10 | avançado; variável `dp` |

### Válvula divisora de fluxo `Hyd.FlowValve.FlowDivider`

- nome em inglês: Flow divider valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula divisora de fluxo (Hydraulic / Flow control valves/Shutoff valves).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `P` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | 152967.pic |  |  | só edição |
| `rT_pc` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.375 | 1e-6 | 1000 | variável `RT1` |
| `rT_or` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.537 | 1e-6 | 1000 | variável `RT2` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

### Divisor/Combinador de fluxo `Hyd.FlowValve.FlowDividerCombiner`

- nome em inglês: Flow Divider/Combiner; domínios: hidráulico.
- Símbolos da biblioteca: Divisor/Combinador de fluxo (Hydraulic / Flow control valves/Shutoff valves).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `P` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.01 | 1e-6 | 1000 | variável `RT` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |
| `GLeak` | FluidicLeakage A, B | Real | l/(min.bar) / l/(min.bar) | 0 | 0 | 100 | variável `G_leak` |
| `r` | PhysicalRatio qA : qB | Real |  | 1 | 0.1 | 10 | variável `r` |
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 0.025 | 0.001 | 10 | avançado; variável `dp` |

### Válvula divisora de fluxo de sincronização `Hyd.FlowValve.FlowDividerCombinerSync`

- nome em inglês: Synchronizing flow divider/combiner; domínios: hidráulico.
- Símbolos da biblioteca: Válvula divisora de fluxo de sincronização (Hydraulic / Flow control valves/Shutoff valves).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `P` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.01 | 1e-6 | 1000 | variável `RT` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |
| `GLeak` | FluidicLeakage A, B | Real | l/(min.bar) / l/(min.bar) | 0 | 0 | 100 | variável `G_leak` |
| `r` | PhysicalRatio qA : qB | Real |  | 1 | 0.1 | 10 | variável `r` |
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 0.025 | 0.001 | 10 | avançado; variável `dp` |

### Estrangulamento `Hyd.FlowValve.Orifice01`

- nome em inglês: Nozzle; domínios: hidráulico.
- Símbolos da biblioteca: Estrangulamento (Hydraulic / Flow control valves/Shutoff valves).
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.19 | 1e-6 | 1000 | variável `RT` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

### Placa Orifício `Hyd.FlowValve.Orifice02`

- nome em inglês: Orifice; domínios: hidráulico.
- Símbolos da biblioteca: Placa Orifício (Hydraulic / Flow control valves/Shutoff valves).
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.19 | 1e-6 | 1000 | variável `RT` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

### Válvula de fechamento `Hyd.FlowValve.ShutoffValve`

- nome em inglês: Shutoff valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula de fechamento (Hydraulic / Flow control valves/Shutoff valves).
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | 152844.pic |  |  | só edição |
| `level` | Nível de abertura | Real | % | 100 | 0 | 100 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `level` |
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.1 | 1e-6 | 1000 | variável `RT` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Alavanca manual girada à 90°; 2 = Componente sempre aberto; 3 = Componente sempre fechado.

### Válvula reguladora de fluxo unidirecional `Hyd.FlowValve.ThrottleCheckValve`

- nome em inglês: Throttle check valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula reguladora de fluxo unidirecional (Hydraulic / Flow control valves/Shutoff valves).
- Conectores: `B` (rótulo 1), `A` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `level` | Nível de abertura | Real | % | 100 | 0 | 100 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `level` |
| `rT_orifice` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.07 | 1e-6 | 1000 | variável `RT1` |
| `rT_cv` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.05 | 1e-6 | 1000 | variável `RT2` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `PIC_x`.
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Válvula de retenção sempre fechada; 2 = Válvula de retenção sempre aberta.

### Válvula reguladora de fluxo unidirecional `Hyd.FlowValve.ThrottleCheckValve`

- nome em inglês: Throttle check valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula reguladora de fluxo unidirecional (Hydraulic / Flow control valves/Shutoff valves).

### Válvula reguladora de fluxo unidirecional `Hyd.FlowValve.ThrottleCheckValve`

- nome em inglês: Throttle check valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula reguladora de fluxo unidirecional (Hydraulic / Flow control valves/Shutoff valves).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | 152843.pic |  |  | parâmetro de simulação; só edição |

### Válvula de controle de fluxo `Hyd.FlowValve.ThrottleValve`

- nome em inglês: Flow control valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula de controle de fluxo (Hydraulic / Flow control valves/Shutoff valves).
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | 152842.pic |  |  |  |
| `level` | Nível de abertura | Real | % | 100 | 0 | 100 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `level` |
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.19 | 1e-6 | 1000 | variável `RT` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

### Placa de orifício variável `Hyd.FlowValve.ThrottleValve02`

- nome em inglês: Variable orifice; domínios: hidráulico.
- Símbolos da biblioteca: Placa de orifício variável (Hydraulic / Flow control valves/Shutoff valves).
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `level` | Nível de abertura | Real | % | 100 | 0 | 100 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `level` |
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.19 | 1e-6 | 1000 | variável `RT` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

### Conexão T hidráulica `Hyd.Interface.MultiPin`

- nome em inglês: Hydraulic T-connection; domínios: hidráulico.
- Conectores: `A` (rótulo 1), `A` (rótulo 2), `A` (rótulo 3), `A` (rótulo 4).

### Válvula de fechamento `Hyd.PressureValve.CartridgeValveCloser01`

- nome em inglês: Closing cartridge valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula de fechamento (Hydraulic / Pressure control valves).
- Conectores: `X` (rótulo 1), `A` (rótulo 2), `B` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0` | Pressão de abertura | Real | MPa / bar | 0.5 | 0 | 40 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 0.05 | 0.01 | 10 | avançado; variável `dp` |
| `strokeLimiter` | Tipo | Integer |  | 0 |  |  |  |
| `maxStroke` | Curso máximo | Real | % / % | 100 | 0 | 100 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `x_max` |
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.01 | 1e-6 | 1000 | variável `RT` |
| `area` | Área | Real | cm2 / cm2 | 6 | 0.1 | 100 | variável `A` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `state` Estado (diagrama 0); `PIC_x`.

### Válvula de fechamento `Hyd.PressureValve.CartridgeValveCloser01`

- nome em inglês: Closing cartridge valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula de fechamento (Hydraulic / Pressure control valves).

### Válvula de abertura `Hyd.PressureValve.CartridgeValveOpener01`

- nome em inglês: Opening cartridge valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula de abertura (Hydraulic / Pressure control valves).
- Conectores: `X` (rótulo 1), `A` (rótulo 2), `B` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0` | Pressão de abertura | Real | MPa / bar | 0.5 | 0 | 40 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 0.05 | 0.01 | 10 | avançado; variável `dp` |
| `strokeLimiter` | Tipo | Integer |  | 0 |  |  |  |
| `maxStroke` | Curso máximo | Real | % / % | 100 | 0 | 100 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `x_max` |
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.01 | 1e-6 | 1000 | variável `RT` |
| `A_A` | PhysicalArea A | Real | cm2 / cm2 | 6 | 0.1 | 100 | variável `A_A` |
| `A_B` | PhysicalArea B | Real | cm2 / cm2 | 3 | 0.1 | 100 | variável `A_B` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `state` Estado (diagrama 0); `PIC_x`.

### Válvula de abertura `Hyd.PressureValve.CartridgeValveOpener01`

- nome em inglês: Opening cartridge valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula de abertura (Hydraulic / Pressure control valves).

### Válvula de abertura `Hyd.PressureValve.CartridgeValveOpener02`

- nome em inglês: Opening cartridge valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula de abertura (Hydraulic / Pressure control valves).
- Conectores: `X` (rótulo 1), `A` (rótulo 2), `B` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0` | Pressão de abertura | Real | MPa / bar | 0.5 | 0 | 40 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 0.3 | 0.01 | 10 | avançado; variável `dp` |
| `strokeLimiter` | Tipo | Integer |  | 0 |  |  |  |
| `maxStroke` | Curso máximo | Real | % / % | 100 | 0 | 100 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `x_max` |
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.01 | 1e-6 | 1000 | variável `RT` |
| `A_A` | PhysicalArea A | Real | cm2 / cm2 | 6 | 0.1 | 100 | variável `A_A` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `state` Estado (diagrama 0); `PIC_x`.

### Válvula de abertura `Hyd.PressureValve.CartridgeValveOpener02`

- nome em inglês: Opening cartridge valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula de abertura (Hydraulic / Pressure control valves).

### Válvula de contrabalanço `Hyd.PressureValve.CounterbalanceValve`

- nome em inglês: Counterbalance valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula de contrabalanço (Hydraulic / Pressure control valves); Bloco de controle de pressão (Hydraulic / Mobile hydraulics / Pressure control valves).
- Conectores: `P` (rótulo 1), `T` (rótulo 2), `X` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0` | Pressão de abertura | Real | MPa / bar | 3.0 | 0 | 40 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 1 | 0.01 | 10 | avançado; variável `dp` |
| `rT_cb` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.1 | 1e-6 | 1000 | variável `RT1` |
| `ratio` | Proporção da área | Real |  | 3 | 0.1 | 10 | variável `ratio` |
| `rT_cv` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.1 | 1e-6 | 1000 | variável `RT2` |
| `GLeak` |  | Real | l/(min.bar) / l/(min.bar) | 0 |  |  |  |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `PIC_PV_x`; `PIC_CV_x`.

### Válvula de contrabalanço `Hyd.PressureValve.CounterbalanceValve2`

- nome em inglês: Counterbalance valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula de contrabalanço (Hydraulic / Pressure control valves); Válvula de contrabalanço (Hydraulic / Mobile hydraulics / Pressure control valves).
- Conectores: `P` (rótulo 1), `T` (rótulo 2), `X` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0` | Pressão de abertura | Real | MPa / bar | 3.0 | 0 | 40 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 1 | 0.01 | 10 | avançado; variável `dp` |
| `rT_cb` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.1 | 1e-6 | 1000 | variável `RT1` |
| `ratio` | Proporção da área | Real |  | 3 | 0.1 | 10 | variável `ratio` |
| `rT_cv` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.1 | 1e-6 | 1000 | variável `RT2` |
| `GLeak` |  | Real | l/(min.bar) / l/(min.bar) | 0 |  |  |  |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `PIC_PV_x`; `PIC_CV_x`.

### Válvula Joystick 2x2 canais `Hyd.PressureValve.PilotValvesJoystick`

- nome em inglês: Pilot valves (Joystick), 2x2-channel; domínios: hidráulico.
- Símbolos da biblioteca: Válvula compensadora de pressão variável NF (Hydraulic / Pressure control valves); Válvula de contrabalanço (Hydraulic / Mobile hydraulics / Pressure control valves).
- Conectores: `P` (rótulo 1), `T` (rótulo 2), `X11` (rótulo 3), `X12` (rótulo 4), `X21` (rótulo 5), `X22` (rótulo 6).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `adjustmentLeft` | Volume de deslocamento | Real | % | 0 | -100 | 100 | parâmetro de simulação; entrada externa; variável `pos_L` |
| `adjustmentRight` | Volume de deslocamento | Real | % | 0 | -100 | 100 | parâmetro de simulação; entrada externa; variável `pos_R` |
| `pMax` | Pressão máxima | Real | MPa / bar | 1.5 | 0 | 40 | variável `p_max` |

- Saídas: `adjustmentLeftAni1`; `adjustmentLeftAni11`; `adjustmentLeftAni111`; `adjustmentLeftAni12`; `adjustmentLeftAni121`; `adjustmentRightAni2`; `adjustmentRightAni21`; `adjustmentRightAni211`; `adjustmentRightAni22`; `adjustmentRightAni221`; `PIC_PV1_x`; `PIC_PV2_x`; `PIC_PV3_x`; `PIC_PV4_x`; `PIC_CV_x`.

### Válvula compensadora de pressão NA `Hyd.PressureValve.PressureCompensatorCloser01`

- nome em inglês: Closing pressure compensator; domínios: hidráulico.
- Símbolos da biblioteca: Válvula compensadora de pressão NA (Hydraulic / Pressure control valves).
- Conectores: `B` (rótulo 1), `A` (rótulo 2), `X` (rótulo 3), `XS` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0` | Pressão nominal | Real | MPa / bar | 1 | 0 | 40 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 0.2 | 0.01 | 10 | avançado; variável `dp` |
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.1 | 1e-6 | 1000 | variável `RT` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `PIC_x`.

### Válvula compensadora de pressão NA `Hyd.PressureValve.PressureCompensatorCloser01`

- nome em inglês: Closing pressure compensator; domínios: hidráulico.
- Símbolos da biblioteca: Válvula compensadora de pressão NA (Hydraulic / Pressure control valves).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 0.03 | 0.01 | 10 | avançado; variável `dp` |

### Válvula compensadora de pressão variável NA `Hyd.PressureValve.PressureCompensatorCloser02`

- nome em inglês: Variable closing pressure compensator; domínios: hidráulico.
- Símbolos da biblioteca: Válvula compensadora de pressão variável NA (Hydraulic / Pressure control valves).
- Conectores: `B` (rótulo 1), `A` (rótulo 2), `X` (rótulo 3), `XS` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0` | Pressão nominal | Real | MPa / bar | 1 | 0 | 40 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 0.2 | 0.01 | 10 | avançado; variável `dp` |
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.1 | 1e-6 | 1000 | variável `RT` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `PIC_x`.

### Válvula compensadora de pressão variável NA `Hyd.PressureValve.PressureCompensatorCloser02`

- nome em inglês: Variable closing pressure compensator; domínios: hidráulico.
- Símbolos da biblioteca: Válvula compensadora de pressão variável NA (Hydraulic / Pressure control valves).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 0.03 | 0.01 | 10 | avançado; variável `dp` |

### 2/2-way valve, hydraulically operated, normally open `Hyd.PressureValve.PressureCompensatorCloser03`

- domínios: hidráulico.
- Símbolos da biblioteca: 2/2-way valve, hydraulically operated, normally open (Hydraulic / Directional valves / Hydraulically operated).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0` | Pressão nominal | Real | MPa / bar | 0.28 | 0 | 40 | parâmetro de simulação; variável `p0` |
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 0.04 | 0.01 | 10 | variável `dp` |
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.00362 | 1e-6 | 1000 | variável `RT` |
| `GLeak` | FluidicLeakage 2, 3 | Real | l/(min.bar) / l/(min.bar) | 0 | 0 | 100 | variável `G_leak` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `PIC_x`.

### Compensadora de pressão na saída `Hyd.PressureValve.PressureCompensatorDownstream_1`

- nome em inglês: Pressure compensator, downstream (post); domínios: hidráulico.
- Símbolos da biblioteca: Compensadora de pressão na saída (Hydraulic / Pressure control valves); Válvula de contrabalanço (Hydraulic / Mobile hydraulics / Pressure control valves).
- Conectores: `A` (rótulo 1), `P` (rótulo 2), `X` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0` | Pressão de abertura | Real | MPa / bar | 0.02 | 0 | 40 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 0.018 | 0.01 | 10 | avançado; variável `dp` |
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.058 | 1e-6 | 1000 | variável `RT` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `PIC_x`.

### Compensadora de pressão na saída `Hyd.PressureValve.PressureCompensatorDownstream_2`

- nome em inglês: Pressure compensator, downstream (post); domínios: hidráulico.
- Símbolos da biblioteca: Compensadora de pressão na saída (Hydraulic / Pressure control valves); Válvula de contrabalanço (Hydraulic / Mobile hydraulics / Pressure control valves).
- Conectores: `A` (rótulo 1), `P` (rótulo 2), `X` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0` | Pressão de abertura | Real | MPa / bar | 0.02 | 0 | 40 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 0.018 | 0.01 | 10 | avançado; variável `dp` |
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.058 | 1e-6 | 1000 | variável `RT` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `PIC_x`.

### Válvula compensadora de pressão NF `Hyd.PressureValve.PressureCompensatorOpener01`

- nome em inglês: Opening pressure compensator; domínios: hidráulico.
- Símbolos da biblioteca: Válvula compensadora de pressão NF (Hydraulic / Pressure control valves).
- Conectores: `B` (rótulo 1), `A` (rótulo 2), `X` (rótulo 3), `XS` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0` | Pressão nominal | Real | MPa / bar | 1 | 0 | 40 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 0.2 | 0.01 | 10 | avançado; variável `dp` |
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.1 | 1e-6 | 1000 | variável `RT` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `PIC_x`.

### Válvula compensadora de pressão NF `Hyd.PressureValve.PressureCompensatorOpener01`

- nome em inglês: Opening pressure compensator; domínios: hidráulico.
- Símbolos da biblioteca: Válvula compensadora de pressão NF (Hydraulic / Pressure control valves).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 0.03 | 0.01 | 10 | avançado; variável `dp` |

### Válvula compensadora de pressão variável NF `Hyd.PressureValve.PressureCompensatorOpener02`

- nome em inglês: Variable opening pressure compensator; domínios: hidráulico.
- Símbolos da biblioteca: Válvula compensadora de pressão variável NF (Hydraulic / Pressure control valves).
- Conectores: `B` (rótulo 1), `A` (rótulo 2), `X` (rótulo 3), `XS` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0` | Pressão nominal | Real | MPa / bar | 1 | 0 | 40 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 0.2 | 0.01 | 10 | avançado; variável `dp` |
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.1 | 1e-6 | 1000 | variável `RT` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `PIC_x`.

### Válvula compensadora de pressão variável NF `Hyd.PressureValve.PressureCompensatorOpener02`

- nome em inglês: Variable opening pressure compensator; domínios: hidráulico.
- Símbolos da biblioteca: Válvula compensadora de pressão variável NF (Hydraulic / Pressure control valves).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 0.03 | 0.01 | 10 | avançado; variável `dp` |

### Compensadora de pressão centro aberto `Hyd.PressureValve.PressureCompensatorOpenerLS_1`

- nome em inglês: Load-Sensing Pressure compensator for open centre load sensing; domínios: hidráulico.
- Símbolos da biblioteca: Compensadora de pressão centro aberto (Hydraulic / Pressure control valves); Válvula de contrabalanço (Hydraulic / Mobile hydraulics / Pressure control valves).
- Conectores: `P` (rótulo 1), `T` (rótulo 2), `X` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0` | Pressão de abertura | Real | MPa / bar | 0.4 | 0 | 40 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 0.15 | 0.01 | 10 | avançado; variável `dp` |
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.058 | 1e-6 | 1000 | variável `RT` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `PIC_x`.

### Compensadora de pressão centro aberto `Hyd.PressureValve.PressureCompensatorOpenerLS_2`

- nome em inglês: Load-Sensing Pressure compensator for open centre load sensing; domínios: hidráulico.
- Símbolos da biblioteca: Compensadora de pressão centro aberto (Hydraulic / Pressure control valves); Válvula de contrabalanço (Hydraulic / Mobile hydraulics / Pressure control valves).
- Conectores: `P` (rótulo 1), `T` (rótulo 2), `X` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0` | Pressão de abertura | Real | MPa / bar | 0.4 | 0 | 40 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 0.15 | 0.01 | 10 | avançado; variável `dp` |
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.058 | 1e-6 | 1000 | variável `RT` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `PIC_x`.

### Compensadora de pressão na saída `Hyd.PressureValve.PressureCompensatorUpstream_1`

- nome em inglês: Pressure compensator, upstream (pre); domínios: hidráulico.
- Símbolos da biblioteca: Compensadora de pressão na saída (Hydraulic / Pressure control valves); Válvula de contrabalanço (Hydraulic / Mobile hydraulics / Pressure control valves).
- Conectores: `A` (rótulo 1), `P` (rótulo 2), `X` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0` | Pressão de abertura | Real | MPa / bar | 0.4 | 0 | 40 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 0.15 | 0.01 | 10 | avançado; variável `dp` |
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.06 | 1e-6 | 1000 | variável `RT` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `PIC_x`.

### Compensadora de pressão na saída `Hyd.PressureValve.PressureCompensatorUpstream_2`

- nome em inglês: Pressure compensator, upstream (pre); domínios: hidráulico.
- Símbolos da biblioteca: Compensadora de pressão na saída (Hydraulic / Pressure control valves); Válvula de contrabalanço (Hydraulic / Mobile hydraulics / Pressure control valves).
- Conectores: `A` (rótulo 1), `P` (rótulo 2), `X` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0` | Pressão de abertura | Real | MPa / bar | 0.4 | 0 | 40 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 0.15 | 0.01 | 10 | avançado; variável `dp` |
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.06 | 1e-6 | 1000 | variável `RT` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `PIC_x`.

### Válvula redutora de pressão, pilotada `Hyd.PressureValve.PressureReducingValve3WayPiloted`

- nome em inglês: 3-way pressure reducing valve, piloted.
- Símbolos da biblioteca: Válvula redutora de pressão, pilotada (Hydraulic / Pressure control valves).
- Conectores: `A` (rótulo 1), `P` (rótulo 2), `T` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0_pilot` | Pressão de abertura | Real | MPa / bar | 1 | 0 | 40 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0_P` |
| `rT_pilot` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.1 | 1e-6 | 1000 | variável `RT_P` |
| `dpEnd_pilot` | Faixa de regulagem de pressão | Real | MPa / bar | 0.1 | 0.01 | 10 | avançado; variável `dp_P` |
| `GLeak_pilot` | Vazamento | Real | l/(min.bar) / l/(min.bar) | 0 | 0 | 100 | avançado; variável `G_leak_P` |
| `p0_main` | Pressão nominal | Real | MPa / bar | 0.1 | 0 | 40 | variável `p0_M` |
| `rT_main` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.15 | 1e-6 | 1000 | variável `RT_M` |
| `GLeak_main` | Vazamento | Real | l/(min.bar) / l/(min.bar) | 0 | 0 | 100 | avançado; variável `G_leak_M` |
| `p_reg_main` | Faixa de regulagem de pressão | Real | MPa / bar | 0.5 | 0.01 | 40 | avançado; variável `p_reg_M` |
| `p_tr_main` | Faixa de pressão de transição | Real | MPa / bar | 0 | -5 | 5 | avançado; variável `p_tr_M` |
| `d_or` | Diâmetro | Real | mm / mm | 0.5 | 0.001 | 100 | avançado; variável `d` |
| `alpha_d_or` |  | Real |  | 0.72 |  |  |  |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `PIC_x`.

### Válvula redutora de pressão `Hyd.PressureValve.PressureRegulator2Way01`

- nome em inglês: Pressure reducing valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula redutora de pressão (Hydraulic / Pressure control valves).
- Conectores: `B` (rótulo 1), `A` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0` | Pressão nominal | Real | MPa / bar | 1 | 0 | 40 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 0.2 | 0.01 | 10 | avançado; variável `dp` |
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.1 | 1e-6 | 1000 | variável `RT` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `PIC_x`.

### Válvula redutora de pressão `Hyd.PressureValve.PressureRegulator2Way01`

- nome em inglês: Pressure reducing valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula redutora de pressão (Hydraulic / Pressure control valves).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 0.05 | 0.01 | 10 | avançado; variável `dp` |

### Válvula redutora de pressão variável `Hyd.PressureValve.PressureRegulator2Way02`

- nome em inglês: Variable pressure reducing valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula redutora de pressão variável (Hydraulic / Pressure control valves).
- Conectores: `B` (rótulo 1), `A` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0` | Pressão nominal | Real | MPa / bar | 1 | 0 | 40 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 0.2 | 0.01 | 10 | avançado; variável `dp` |
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.1 | 1e-6 | 1000 | variável `RT` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `PIC_x`.

### Válvula redutora de pressão variável `Hyd.PressureValve.PressureRegulator2Way02`

- nome em inglês: Variable pressure reducing valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula redutora de pressão variável (Hydraulic / Pressure control valves).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 0.05 | 0.01 | 10 | avançado; variável `dp` |

### Regulador de pressão de 3 vias `Hyd.PressureValve.PressureRegulator3Way`

- nome em inglês: 3-way pressure regulator; domínios: hidráulico.
- Símbolos da biblioteca: Regulador de pressão de 3 vias (Hydraulic / Pressure control valves).
- Conectores: `A` (rótulo 1), `P` (rótulo 2), `T` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0` | Pressão nominal | Real | MPa / bar | 3 | 0 | 40 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `dp1` | Faixa de regulagem de pressão | Real | MPa / bar | 1.9 | 0.01 | 10 | avançado; variável `dp1` |
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.1 | 1e-6 | 1000 | variável `RT` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `PIC_x`.

### Regulador de pressão de 3 vias `Hyd.PressureValve.PressureRegulator3Way`

- nome em inglês: 3-way pressure regulator; domínios: hidráulico.
- Símbolos da biblioteca: Regulador de pressão de 3 vias (Hydraulic / Pressure control valves).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `dp1` | Faixa de regulagem de pressão | Real | MPa / bar | 0.1 | 0.01 | 10 | avançado; variável `dp1` |

### Regulador de pressão de 3 vias `Hyd.PressureValve.PressureRegulator3Way`

- nome em inglês: 3-way pressure regulator; domínios: hidráulico.
- Símbolos da biblioteca: Regulador de pressão de 3 vias (Hydraulic / Pressure control valves).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | 152850.pic |  |  | parâmetro de simulação; só edição |
| `dp1` | Faixa de regulagem de pressão | Real | MPa / bar | 0.1 | 0.01 | 10 | avançado; variável `dp1` |

### Válvula de alívio de pressão `Hyd.PressureValve.PressureReliefValve01`

- nome em inglês: Pressure relief valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula de alívio de pressão (Hydraulic / Pressure control valves).
- Conectores: `P` (rótulo 1), `T` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0` | Pressão de abertura | Real | MPa / bar | 3 | 0 | 40 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 3.8 | 0.01 | 10 | avançado; variável `dp` |
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.17 | 1e-6 | 1000 | variável `RT` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `PIC_x`.
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Escala linear.
- Parâmetros de falha: `offset_err` Offset [MPa] padrão 0, faixa -40 a 40; `slope_err` Redução padrão 0.5, faixa 0 a 10.

### Válvula de alívio de pressão `Hyd.PressureValve.PressureReliefValve01`

- nome em inglês: Pressure relief valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula de alívio de pressão (Hydraulic / Pressure control valves).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | 152848.pic |  |  | parâmetro de simulação; só edição |

### Válvula de alívio de pressão `Hyd.PressureValve.PressureReliefValve02`

- nome em inglês: Pressure relief valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula de alívio de pressão (Hydraulic / Pressure control valves).
- Conectores: `P` (rótulo 1), `T` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0_prv` | Pressão de abertura | Real | MPa / bar | 3 | 0 | 40 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `dpEnd_prv` | Faixa de regulagem de pressão | Real | MPa / bar | 3.5 | 0.01 | 10 | avançado; variável `dp` |
| `rT_prv` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.08 | 1e-6 | 1000 | variável `RT1` |
| `rT_cv` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.06 | 1e-6 | 1000 | variável `RT2` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `PIC_PV_x`; `PIC_CV_x`.
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Válvula de retenção sempre fechada; 2 = Válvula de retenção sempre aberta; 3 = Escala linear.
- Parâmetros de falha: `offset_err` Offset [MPa] padrão 0, faixa -40 a 40; `slope_err` Redução padrão 0.5, faixa 0 a 10.

### Regulador de pressão `Hyd.PressureValve.PressureReliefValveBalanced`

- nome em inglês: Pressure regulator, balanced; domínios: hidráulico.
- Símbolos da biblioteca: Regulador de pressão (Hydraulic / Pressure control valves); Bloco de controle de pressão (Hydraulic / Mobile hydraulics / Pressure control valves).
- Conectores: `P` (rótulo 1), `T` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0_prv` | Pressão nominal | Real | MPa / bar | 3 | 0 | 40 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `dpEnd_prv` | Faixa de regulagem de pressão | Real | MPa / bar | 3.5 | 0.01 | 10 | avançado; variável `dp` |
| `rT_prv` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.09 | 1e-6 | 1000 | variável `RT1` |
| `rT_cv` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.7 | 1e-6 | 1000 | variável `RT2` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `PIC_PV_x`; `PIC_CV_x`.

### Válvula de alívio de pressão bidirecional `Hyd.PressureValve.PressureReliefValveBiDirectional`

- nome em inglês: Bi-directional pressure relief valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula de alívio de pressão bidirecional (Hydraulic / Pressure control valves).
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0` | Pressão de abertura | Real | MPa / bar | 10 | 0 | 40 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 2.3 | 0.01 | 10 | avançado; variável `dp` |
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.16 | 1e-6 | 1000 | variável `RT` |
| `GLeak` | Vazamento | Real | l/(min.bar) / l/(min.bar) | 0 | 0 | 100 | variável `G_leak` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `PIC_x`.

### Válvula de alívio de pressão pilotada `Hyd.PressureValve.PressureReliefValvePiloted01`

- nome em inglês: Pressure relief valve, piloted; domínios: hidráulico.
- Símbolos da biblioteca: Válvula de alívio de pressão pilotada (Hydraulic / Pressure control valves).
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0_pilot` | Pressão de abertura | Real | MPa / bar | 3.5 | 0 | 40 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `dpEnd_pilot` | Faixa de regulagem de pressão | Real | MPa / bar | 3.5 | 0.01 | 10 | avançado; variável `dp` |
| `rT_main` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.08 | 1e-6 | 1000 | variável `RT1` |
| `rT_pilot` |  | Real | bar.min2/l2 / bar.min2/l2 | 0.08 |  |  |  |
| `rT_or` |  | Real | bar.min2/l2 / bar.min2/l2 | 55 |  |  |  |
| `GLeak` |  | Real | l/(min.bar) / l/(min.bar) | 0 |  |  |  |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `PIC_x`.

### Válvula de alívio de pressão pilotada `Hyd.PressureValve.PressureReliefValvePiloted01`

- nome em inglês: Pressure relief valve, piloted; domínios: hidráulico.
- Símbolos da biblioteca: Válvula de alívio de pressão pilotada (Hydraulic / Pressure control valves).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | 152849.pic |  |  | parâmetro de simulação; só edição |

### Válvula de alívio de pressão pilotada `Hyd.PressureValve.PressureReliefValvePiloted02`

- nome em inglês: Pressure relief valve, piloted; domínios: hidráulico.
- Símbolos da biblioteca: Válvula de alívio de pressão pilotada (Hydraulic / Pressure control valves).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `X` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0_pilot` | Pressão de abertura | Real | MPa / bar | 3.5 | 0 | 40 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `dpEnd_pilot` | Faixa de regulagem de pressão | Real | MPa / bar | 3.5 | 0.01 | 10 | avançado; variável `dp` |
| `rT_main` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.08 | 1e-6 | 1000 | variável `RT1` |
| `rT_pilot` |  | Real | bar.min2/l2 / bar.min2/l2 | 0.08 |  |  |  |
| `rT_or` |  | Real | bar.min2/l2 / bar.min2/l2 | 55 |  |  |  |
| `GLeak` |  | Real | l/(min.bar) / l/(min.bar) | 0 |  |  |  |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `PIC_x`.

### Válvula de alívio de pressão pilotada `Hyd.PressureValve.PressureReliefValvePiloted02`

- nome em inglês: Pressure relief valve, piloted; domínios: hidráulico.
- Símbolos da biblioteca: Válvula de alívio de pressão pilotada (Hydraulic / Pressure control valves).

### Válvula de alívio de pressão pilotada `Hyd.PressureValve.PressureReliefValvePiloted03`

- nome em inglês: Pressure relief valve, piloted.
- Símbolos da biblioteca: Válvula de alívio de pressão pilotada (Hydraulic / Pressure control valves).
- Conectores: `P` (rótulo 1), `X` (rótulo 2), `T` (rótulo 3), `Y` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0_pilot` | Pressão de abertura | Real | MPa / bar | 1 | 0 | 40 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0_P` |
| `rT_pilot` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 1 | 1e-6 | 1000 | variável `RT_P` |
| `dpEnd_pilot` | Faixa de regulagem de pressão | Real | MPa / bar | 0.1 | 0.01 | 10 | avançado; variável `dp_P` |
| `GLeak_pilot` | Vazamento | Real | l/(min.bar) / l/(min.bar) | 0 | 0 | 100 | avançado; variável `G_leak_P` |
| `p0_main` | Pressão de abertura | Real | MPa / bar | 0.55 | 0 | 40 | variável `p0_M` |
| `rT_main` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.3 | 1e-6 | 1000 | variável `RT_M` |
| `dpEnd_main` | Faixa de regulagem de pressão | Real | MPa / bar | 0.7 | 0.01 | 10 | avançado; variável `dp_M` |
| `GLeak_main` | Vazamento | Real | l/(min.bar) / l/(min.bar) | 0 | 0 | 100 | avançado; variável `G_leak_M` |
| `d_or` | Diâmetro | Real | mm / mm | 0.5 | 0.001 | 100 | variável `d` |
| `alpha_d_or` |  | Real |  | 0.72 |  |  |  |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `PIC_x`.

### Válvula de sequência `Hyd.PressureValve.PressureSequenceValve01`

- nome em inglês: Pressure sequence valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula de sequência (Hydraulic / Pressure control valves); Válvula de contrabalanço (Hydraulic / Mobile hydraulics / Pressure control valves).
- Conectores: `A` (rótulo 1), `P` (rótulo 2), `X` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0` | Pressão de abertura | Real | MPa / bar | 3 | 0 | 40 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 0.7 | 0.01 | 10 | avançado; variável `dp` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `PIC_x`.

### Válvula de sequência `Hyd.PressureValve.PressureSequenceValve02`

- nome em inglês: Pressure sequence valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula de sequência (Hydraulic / Pressure control valves); Válvula de contrabalanço (Hydraulic / Mobile hydraulics / Pressure control valves).
- Conectores: `P` (rótulo 1), `X` (rótulo 2), `A` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0` | Pressão de abertura | Real | MPa / bar | 3 | 0 | 40 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 0.7 | 0.01 | 10 | avançado; variável `dp` |
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.1 | 1e-6 | 1000 | variável `RT` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `PIC_x`.

### Válvula de sequência `Hyd.PressureValve.PressureSequenceValve02`

- nome em inglês: Pressure sequence valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula de sequência (Hydraulic / Pressure control valves); Válvula de contrabalanço (Hydraulic / Mobile hydraulics / Pressure control valves).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | 152968.pic |  |  | parâmetro de simulação; só edição |

### Válvula anti-cavitação e golpe de pressão `Hyd.PressureValve.ShockAndAntiCavitationValve`

- nome em inglês: Shock and anti-cavitation valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula anti-cavitação e golpe de pressão (Hydraulic / Pressure control valves); Válvula de contrabalanço (Hydraulic / Mobile hydraulics / Pressure control valves).
- Conectores: `A1` (rótulo 1), `A2` (rótulo 2), `B1` (rótulo 3), `B2` (rótulo 4), `T` (rótulo 5).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0_prvA` | Pressão de abertura | Real | MPa / bar | 3 | 0 | 40 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p1` |
| `dpEndA` | Faixa de regulagem de pressão | Real | MPa / bar | 3.8 | 0.01 | 10 | avançado; variável `dp1` |
| `rT_prvA` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.08 | 1e-6 | 1000 | variável `RT1` |
| `p0_prvB` | Pressão de abertura | Real | MPa / bar | 3 | 0 | 40 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p2` |
| `dpEndB` | Faixa de regulagem de pressão | Real | MPa / bar | 3.8 | 0.01 | 10 | avançado; variável `dp2` |
| `rT_prvB` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.08 | 1e-6 | 1000 | variável `RT2` |
| `rT_cv` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.06 | 1e-6 | 1000 |  |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `PIC_PV1_x`; `PIC_PV2_x`; `PIC_CV1_x`; `PIC_CV2_x`.

### Válvula proporcional de 4/3 vias `Hyd.Proportional.DirectionalValve43_01`

- nome em inglês: 4/3-way proportional valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula proporcional de 4/3 vias (Hydraulic / Proportional valves).
- Conectores: `P` (rótulo 1), `T` (rótulo 2), `A` (rótulo 3), `B` (rótulo 4), `Y1` (rótulo 5), `Y2` (rótulo 6).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 3.2 | 1e-6 | 1000 | variável `RT` |
| `lap` | Sobreposição relativa do carretel | Real | % | 25 | -50 | 50 | variável `lap` |
| `notchType` | Forma da borda de comando | NotchType |  | Triangular |  |  | variável `type` |
| `GLeak` | Vazamento | Real | l/(min.bar) / l/(min.bar) | 0.001 | 0 | 10 | variável `GL` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `PIC_x` Posição (diagrama 0); `PIC_xn`; `PIC_xp`.

### Válvula de controle de 4/3 vias `Hyd.Proportional.DirectionalValve43_02`

- nome em inglês: 4/3-ways control valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula de controle de 4/3 vias (Hydraulic / Proportional valves).
- Conectores: `P` (rótulo 1), `T` (rótulo 2), `A` (rótulo 3), `B` (rótulo 4), `S` (rótulo 5).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 1.4 | 1e-6 | 1000 | variável `RT` |
| `lap` | Sobreposição relativa do carretel | Real | % | 0 | -50 | 50 | variável `lap` |
| `notchType` | Forma da borda de comando | NotchType |  | Rectangular |  |  | variável `type` |
| `GLeak` | Vazamento | Real | l/(min.bar) / l/(min.bar) | 0.00026 | 0 | 10 | variável `GL` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `PIC_x` Posição (diagrama 0); `PIC_xn`; `PIC_xp`.

### Válvula de controle de 4/3 vias `Hyd.Proportional.DirectionalValve43_02`

- nome em inglês: 4/3-ways control valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula de controle de 4/3 vias (Hydraulic / Proportional valves).
- Conectores: `P` (rótulo 1), `T` (rótulo 2), `A` (rótulo 3), `B` (rótulo 4), `S` (rótulo 5).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 1.4 | 1e-6 | 1000 | variável `RT` |
| `lap` | Sobreposição relativa do carretel | Real | % | 0 | -50 | 50 | variável `lap` |
| `notchType` | Forma da borda de comando | NotchType |  | Rectangular |  |  | variável `type` |
| `GLeak` | Vazamento | Real | l/(min.bar) / l/(min.bar) | 0.00026 | 0 | 10 | variável `GL` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `PIC_x` Posição (diagrama 0); `PIC_xn`; `PIC_xp`.

### Válvula proporcional de 4/3 vias `Hyd.Proportional.DirectionalValve43_04`

- nome em inglês: 4/3-way proportional valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula proporcional de 4/3 vias (Hydraulic / Proportional valves).
- Conectores: `P` (rótulo 1), `T` (rótulo 2), `A` (rótulo 3), `B` (rótulo 4), `Y1` (rótulo 5), `Y2` (rótulo 6).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.045 | 1e-6 | 1000 | variável `RT` |
| `lap_P` | RelativeSpoolOverlap PA, PB | Real | % | 0 | -90 | 90 | variável `lap_P` |
| `lap_T` | RelativeSpoolOverlap TA, TB | Real | % | -20 | -90 | 90 | variável `lap_T` |
| `notchType` | Forma da borda de comando | NotchType |  | Triangular |  |  | variável `type` |
| `GLeak` | Vazamento | Real | l/(min.bar) / l/(min.bar) | 0.0016 | 0 | 10 | variável `GL` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `PIC_x` Posição (diagrama 0); `PIC_xn`; `PIC_xp`.

### Válvula proporcional manual de 6/3 vias `Hyd.Proportional.DirectionalValve63WithHandLever`

- nome em inglês: Proportional 6/3-way hand lever valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula proporcional manual de 6/3 vias (Hydraulic / Mobile hydraulics / Directional valves).
- Conectores: `A` (rótulo 1), `T1` (rótulo 2), `B` (rótulo 3), `P2` (rótulo 4), `P1` (rótulo 5), `T2` (rótulo 6).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `xStep` | Volume de deslocamento | Real | % | 0 | -100 | 100 | parâmetro de simulação; entrada externa; variável `pos` |
| `rT_P1_T1` | HydraulicResistance (P1->T1) | Real | bar.min2/l2 / bar.min2/l2 | 0.045 | 1e-6 | 1000 | avançado; variável `RT1` |
| `rT_P2_AB` | HydraulicResistance (P2->A,B) | Real | bar.min2/l2 / bar.min2/l2 | 0.051 | 1e-6 | 1000 | avançado; variável `RT2` |
| `rT_T2_AB` | HydraulicResistance (T2->A,B) | Real | bar.min2/l2 / bar.min2/l2 | 0.0362 | 1e-6 | 1000 | avançado; variável `RT3` |
| `GLeak` | Vazamento | Real | l/(min.bar) / l/(min.bar) | 5E-06 | 0 | 10 | variável `GL` |
| `rT_CV` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.01 | 1e-6 | 1000 | avançado; variável `RT_CV` |
| `T_2` |  | Real | s / s | 0.1 |  |  |  |
| `actuated` | actuated | Boolean |  | false |  |  | parâmetro de simulação; variável `actuated` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `PIC_DV_x` Posição (diagrama 0); `PIC_DV_xn`; `PIC_DV_xp`; `PIC_CV_x`; `CTRL_x`.

### Medidor de vazão analógico `Hyd.Proportional.FlowSensor`

- nome em inglês: Analog flow meter; domínios: hidráulico.
- Símbolos da biblioteca: Medidor de vazão analógico (Hydraulic / Measuring instruments and sensors).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `X` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `mode` | Direção do fluxo | Integer |  | 1 |  |  |  |
| `q_start` | FluidicFlowRate (min) | Real | l/min / l/min | 0 | -500 | 500 | variável `q1` |
| `q_end` | FluidicFlowRate (max) | Real | l/min / l/min | 10 | -500 | 500 | variável `q2` |
| `U_start` | ElectricVoltage (q1) | Real | V / V | 0 | -100 | 100 | avançado; variável `U1` |
| `U_end` | ElectricVoltage (q2) | Real | V / V | 10 | -100 | 100 | avançado; variável `U2` |
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.001 | 1e-6 | 1000 | variável `RT` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `q_in` Vazão [l/min] (diagrama 0); `U_out` ElectricVoltage (out) [V] (diagrama 1).

### Bloco de controle de pressão `Hyd.Proportional.MobileValveBlockLS`

- nome em inglês: Load-sensing control block; domínios: hidráulico.
- Símbolos da biblioteca: Bloco de controle de pressão (Hydraulic / Mobile hydraulics / Directional valves); Bloco de controle de pressão (Hydraulic / Mobile hydraulics / Pressure control valves).
- Conectores: `LS` (rótulo 1), `P` (rótulo 2), `T` (rótulo 3), `C1` (rótulo 4), `D1` (rótulo 5), `A1` (rótulo 6), `B1` (rótulo 7), `C2` (rótulo 8), `D2` (rótulo 9), `A2` (rótulo 10), `B2` (rótulo 11).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `rT_PAB` |  | Real | bar.min2/l2 / bar.min2/l2 | 0.1 |  |  |  |
| `rT_TAB` |  | Real | bar.min2/l2 / bar.min2/l2 | 0.21 |  |  |  |
| `pS_min` |  | Real | MPa / bar | 0.2 |  |  |  |
| `pS_max` |  | Real | MPa / bar | 1.5 |  |  |  |
| `p0_pc` |  | Real | MPa / bar | 1.05 |  |  |  |
| `dpEnd_pc` |  | Real | MPa / bar | 0.05 |  |  |  |
| `rT_pc` |  | Real | bar.min2/l2 / bar.min2/l2 | 0.2 |  |  |  |
| `rT_SV` |  | Real | bar.min2/l2 / bar.min2/l2 | 0.08 |  |  |  |
| `xStepLeft` | Volume de deslocamento | Real | % | 0 | -100 | 100 | parâmetro de simulação; entrada externa; variável `pos_L` |
| `xStepRight` | Volume de deslocamento | Real | % | 0 | -100 | 100 | parâmetro de simulação; entrada externa; variável `pos_R` |
| `F_manualLeft` |  | Real | N / N | 0 | -100 | 100 | parâmetro de simulação |
| `F_manualRight` |  | Real | N / N | 0 | -100 | 100 | parâmetro de simulação |
| `F_manualMax` |  | Real | N / N | 120 |  |  |  |

- Saídas: `PIC_DV1_x`; `PIC_DV1_xn`; `PIC_DV1_xp`; `PIC_DV2_x`; `PIC_DV2_xn`; `PIC_DV2_xp`; `PIC_PV1_x`; `PIC_PV2_x`; `PIC_SV1_x`; `PIC_SV2_x`; `CTRL_xLeft`; `CTRL_xRight`.

### Válvula redutora de pressão proporcional `Hyd.Proportional.PressureReducingValve3Way`

- nome em inglês: 3-way proportional pressure reducing valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula redutora de pressão proporcional (Hydraulic / Proportional valves).
- Conectores: `P` (rótulo 1), `A` (rótulo 2), `T` (rótulo 3), `S` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p_min` | AbbreviationMin ~PhysicalNominalPressure | Real | bar / bar | 0 | 0 | 400 | variável `p_min` |
| `p_max` | AbbreviationMax ~PhysicalNominalPressure | Real | bar / bar | 110 | 0 | 400 | variável `p_max` |
| `I_min_rel` | AbbreviationMin ~ElectricCurrent (% I_max) | Real | % | 10 | 0 | 100 | variável `I_min_rel` |
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.0625 | 1e-6 | 1000 | variável `RT` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |
| `p_reg` | Faixa de regulagem de pressão | Real | bar / bar | 20 | 0.1 | 400 | variável `p_reg` |
| `p_tr` | Faixa de pressão de transição | Real | bar / bar | 4 | 0 | 400 | variável `p_tr` |

- Saídas: `p_set` Pressão nominal [bar] (diagrama 0); `PIC_x`.

### Válvula Reguladora de pressão proporcional, pilotada `Hyd.Proportional.PressureReducingValvePiloted`

- nome em inglês: Pilot-operated proportional pressure reducing valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula Reguladora de pressão proporcional, pilotada (Hydraulic / Proportional valves).
- Conectores: `B` (rótulo 1), `A` (rótulo 2), `X` (rótulo 3), `S` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p_start` | AbbreviationMin ~PhysicalNominalPressure | Real | MPa / bar | 0 | 0 | 40 | variável `p_min` |
| `p_end` | AbbreviationMax ~PhysicalNominalPressure | Real | MPa / bar | 3 | 0 | 40 | variável `p_max` |
| `dpEnd_main` | Faixa de regulagem de pressão | Real | MPa / bar | 0.1 | 0.01 | 10 | avançado; variável `dp` |
| `rT_main` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.05 | 1e-6 | 1000 | variável `RT` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `p0_total` Pressão nominal [MPa] (diagrama 0); `PIC_x`.

### Válvula Reguladora de pressão proporcional, pilotada `Hyd.Proportional.PressureReducingValvePiloted`

- nome em inglês: Pilot-operated proportional pressure reducing valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula Reguladora de pressão proporcional, pilotada (Hydraulic / Proportional valves).

### Válvula de alívio de pressão proporcional `Hyd.Proportional.PressureReliefValve`

- nome em inglês: Proportional pressure relief valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula de alívio de pressão proporcional (Hydraulic / Proportional valves).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `S` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p_start` | AbbreviationMin ~PhysicalOpeningPressure | Real | MPa / bar | 0 | 0 | 40 | variável `p_min` |
| `p_end` | AbbreviationMax ~PhysicalOpeningPressure | Real | MPa / bar | 10 | 0 | 40 | variável `p_max` |
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 2 | 0.01 | 10 | avançado; variável `dp` |
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.1 | 1e-6 | 1000 | variável `RT` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `p0_total` Pressão de abertura [MPa] (diagrama 0); `PIC_x`.

### Válvula de alívio de pressão proporcional `Hyd.Proportional.PressureReliefValve`

- nome em inglês: Proportional pressure relief valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula de alívio de pressão proporcional (Hydraulic / Proportional valves).

### Válvula de alívio de pressão com piloto proporcional `Hyd.Proportional.PressureReliefValvePiloted`

- nome em inglês: Pilot-operated proportional pressure relief valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula de alívio de pressão com piloto proporcional (Hydraulic / Proportional valves).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `Y` (rótulo 3), `S` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p_start` | AbbreviationMin ~PhysicalOpeningPressure | Real | MPa / bar | 0 | 0 | 40 | variável `p_min` |
| `p_end` | AbbreviationMax ~PhysicalOpeningPressure | Real | MPa / bar | 10 | 0 | 40 | variável `p_max` |
| `dpEnd_main` | Faixa de regulagem de pressão | Real | MPa / bar | 2 | 0.01 | 10 | avançado; variável `dp` |
| `rT_main` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.05 | 1e-6 | 1000 | variável `RT` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `p0_total` Pressão de abertura [MPa] (diagrama 0); `PIC_x`.

### Válvula de alívio de pressão com piloto proporcional `Hyd.Proportional.PressureReliefValvePiloted`

- nome em inglês: Pilot-operated proportional pressure relief valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula de alívio de pressão com piloto proporcional (Hydraulic / Proportional valves).

### Sensor de pressão analógico `Hyd.Proportional.PressureSensor`

- nome em inglês: Analog pressure sensor; domínios: hidráulico.
- Símbolos da biblioteca: Sensor de pressão analógico (Hydraulic / Measuring instruments and sensors).
- Conectores: `P` (rótulo 1), `X` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p_start` | Pressão mínima | Real | MPa / bar | 0 | -40 | 40 | avançado; variável `p1` |
| `p_end` | Pressão máxima | Real | MPa / bar | 10 | -40 | 40 | variável `p2` |
| `U_start` | Tensão em p1 | Real | V / V | 0 | -100 | 100 | avançado; variável `U1` |
| `U_end` | Tensão em p2 | Real | V / V | 10 | -100 | 100 | variável `U2` |

- Saídas: `p` Pressão [MPa] (diagrama 0); `U_out` ElectricVoltage (out) [V] (diagrama 1).

### Sensor de pressão analógico `Hyd.Proportional.PressureSensor02`

- nome em inglês: Analog pressure sensor; domínios: hidráulico.
- Símbolos da biblioteca: Sensor de pressão analógico (Hydraulic / Measuring instruments and sensors).
- Conectores: `X` (rótulo 1), `P` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p_start` | Pressão mínima | Real | MPa / bar | 0 | -40 | 40 | avançado; variável `p1` |
| `p_end` | Pressão máxima | Real | MPa / bar | 10 | -40 | 40 | variável `p2` |
| `U_start` | Tensão em p1 | Real | V / V | 0 | -100 | 100 | avançado; variável `U1` |
| `U_end` | Tensão em p2 | Real | V / V | 10 | -100 | 100 | variável `U2` |

- Saídas: `p` Pressão [MPa] (diagrama 0); `U_out` ElectricVoltage (out) [V] (diagrama 1).

### Válvula prioritária Load Sensing, dinâmica `Hyd.Proportional.PriorityValveLS`

- nome em inglês: Priority valve Load Sensing, dynamic; domínios: hidráulico.
- Símbolos da biblioteca: Válvula prioritária Load Sensing, dinâmica (Hydraulic / Pressure control valves); Válvula de contrabalanço (Hydraulic / Mobile hydraulics / Pressure control valves).
- Conectores: `CF` (rótulo 1), `EF` (rótulo 2), `LS` (rótulo 3), `P` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0` | Pré-carga de mola | Real | MPa / bar | 0.8 | 0 | 40 | controle deslizante em simulação; variável `p0` |
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 0.24 | 0.01 | 10 | avançado; variável `dp` |
| `rT_CF` | HydraulicResistance (P-CF) | Real | bar.min2/l2 / bar.min2/l2 | 0.9 | 1e-6 | 1000 | variável `RT_CF` |
| `rT_EF` | HydraulicResistance (P-EF) | Real | bar.min2/l2 / bar.min2/l2 | 0.9 | 1e-6 | 1000 | variável `RT_EF` |
| `rT_L` | HydraulicResistance (CF) | Real | bar.min2/l2 / bar.min2/l2 | 10 | 1e-6 | 1000 | avançado; variável `RT_L` |
| `rT_R` | HydraulicResistance (LS-EF) | Real | bar.min2/l2 / bar.min2/l2 | 1450 | 1e-6 | 1000 | avançado; variável `RT_R` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `PIC_x`.

### Válvula reguladora de fluxo `Hyd.Proportional.ThrottleValve`

- nome em inglês: Proportional throttle valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula reguladora de fluxo (Hydraulic / Proportional valves).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `S` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.1 | 1e-6 | 1000 | variável `RT` |
| `lap` | Sobreposição relativa do carretel | Real | % | 0 | -50 | 50 | variável `lap` |
| `notchType` | Forma da borda de comando | NotchType |  | Triangular |  |  | variável `type` |
| `GLeak` | Vazamento | Real | l/(min.bar) / l/(min.bar) | 0 | 0 | 10 | variável `GL` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `PIC_x` Posição (diagrama 0).

### Manômetro de pressão diferencial `Hyd.Sensor.DiffManometer`

- nome em inglês: Differential pressure gauge; domínios: hidráulico.
- Símbolos da biblioteca: Manômetro de pressão diferencial (Hydraulic / Measuring instruments and sensors).
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

- Saídas: `dp` Pressão diferencial [MPa] (diagrama 0).

### Medidor de vazão `Hyd.Sensor.Flowmeter`

- nome em inglês: Flow meter; domínios: hidráulico.
- Símbolos da biblioteca: Medidor de vazão (Hydraulic / Measuring instruments and sensors).
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.001 | 1e-6 | 1000 | variável `RT` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `q` Vazão [l/min] (diagrama 0); `vol` Fluxo cumulativo [l] (diagrama 1).

### Medidor de vazão `Hyd.Sensor.Flowmeter_2`

- nome em inglês: Flow meter; domínios: hidráulico.
- Símbolos da biblioteca: Medidor de vazão (Hydraulic / Measuring instruments and sensors).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `X` (rótulo 3), `S` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `displacement` | Deslocamento | Real | cm3 / l | 8.2 | 0.01 | 5000 | variável `V` |
| `f` | Atrito | Real | N.m.s/rad / N.m.s/rad | 0.0108 | 0.001 | 100 | avançado; variável `f` |
| `I` | Momento de inércia | Real | kg.m2 / kg.m2 | 0.0001 | 0.0001 | 10 | avançado; variável `J` |
| `GLeak` | Vazamento | Real | l/(min.bar) / l/(min.bar) | 0.0126 | 0 | 10 | avançado; variável `GL` |
| `pulsesPerRevolution` | Pulsos por revolução | Integer |  | 3 | 0 | 20 | variável `ppr` |
| `mode` | Direção do fluxo | Integer |  | 1 |  |  |  |
| `q_start` | FluidicFlowRate (min) | Real | l/min / l/min | 0 | -500 | 500 | variável `q1` |
| `q_end` | FluidicFlowRate (max) | Real | l/min / l/min | 10 | -500 | 500 | variável `q2` |
| `U_start` | ElectricVoltage (q1) | Real | V / V | 0 | -100 | 100 | avançado; variável `U1` |
| `U_end` | ElectricVoltage (q2) | Real | V / V | 10 | -100 | 100 | avançado; variável `U2` |

- Saídas: `rpm` Rotação [1/min] (diagrama 2); `vol` Fluxo cumulativo [l] (diagrama 2); `q_in` Vazão [l/min] (diagrama 0); `U_out` ElectricVoltage (out) [V] (diagrama 3).

### Medidor de vazão `Hyd.Sensor.Flowmeter03`

- nome em inglês: Flow meter; domínios: hidráulico.
- Símbolos da biblioteca: Medidor de vazão (Hydraulic / Measuring instruments and sensors).
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.001 | 1e-6 | 1000 | variável `RT` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `q` Vazão [l/min] (diagrama 0); `vol` Fluxo cumulativo [l] (diagrama 1).

### FlowmeterFS4 `Hyd.Sensor.FlowmeterFS4`

- domínios: hidráulico.
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | durchfl.pic |  |  | parâmetro de simulação; só edição |
| `displacement` | Deslocamento | Real | cm3 / l | 8.2 | 0.01 | 5000 | variável `V` |
| `f` | Atrito | Real | N.m.s/rad / N.m.s/rad | 0.0108 | 0.001 | 100 | variável `f` |
| `I` | Momento de inércia | Real | kg.m2 / kg.m2 | 0.0001 | 0.0001 | 10 | variável `J` |
| `GLeak` | Vazamento | Real | l/(min.bar) / l/(min.bar) | 0 | 0 | 10 | avançado; variável `GL` |
| `M_ext` | Torque externo | Real | N.m / N.m | 0 | -1000 | 1000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `T_ext` |

- Saídas: `q` Vazão [l/min] (diagrama 0); `rpm` Rotação [1/min] (diagrama 1).

### Manômetro `Hyd.Sensor.Manometer`

- nome em inglês: Pressure gauge; domínios: hidráulico.
- Símbolos da biblioteca: Manômetro (Hydraulic / Measuring instruments and sensors).
- Conectores: `A` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | 152841.pic |  |  | só edição |

- Saídas: `p` Pressão [MPa] (diagrama 0).

### Indicador de pressão `Hyd.Sensor.PressureIndicator`

- nome em inglês: Pressure indicator; domínios: hidráulico.
- Símbolos da biblioteca: Indicador de pressão (Hydraulic / Measuring instruments and sensors).
- Conectores: `A` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0` | Pressão de acionamento | Real | MPa / bar | 3 | -0.1 | 40 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `sig_color` | Cor do sinal | Integer |  | 65535 |  |  | parâmetro de simulação; entrada externa; variável `color` |

- Saídas: `mode` Estado (diagrama 0); `p` Pressão [MPa] (diagrama 1).

### Indicador de pressão `Hyd.Sensor.PressureIndicator`

- nome em inglês: Pressure indicator; domínios: hidráulico.
- Símbolos da biblioteca: Indicador de pressão (Hydraulic / Measuring instruments and sensors).
- Conectores: `A` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0` | Pressão de acionamento | Real | MPa / bar | 3 | -0.1 | 40 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `sig_color` | Cor do sinal | Integer |  | 65535 |  |  | parâmetro de simulação; entrada externa; variável `color` |

- Saídas: `mode` Estado (diagrama 0); `p` Pressão [MPa] (diagrama 1).

### Pressostato, eletrônico `Hyd.Sensor.PressureSensor1A2D`

- nome em inglês: Pressure switch, electronic; domínios: hidráulico.
- Símbolos da biblioteca: Pressostato, eletrônico (Hydraulic / Measuring instruments and sensors).
- Conectores: `P` (rótulo 1), `S` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `vMin` | Tensão mínima | Real | V / V | 18 | 1 | 300 | avançado; variável `U_min` |
| `outputFunctionA` | Função de saída | OutputFunction |  | NormallyOpen |  |  | avançado |
| `switchingFunctionA` | Alterando a função | SwitchingFunction |  | ThresholdValue |  |  |  |
| `pOnA` | PhysicalSwitchingPressure 1 | Real | MPa / bar | 3 | 0 | 40 | variável `SPA1` |
| `pOffA` | PhysicalSwitchingPressure 2 | Real | MPa / bar | 4 | 0 | 40 | variável `SPA2` |
| `hystA` | Histerese | Real | MPa / bar | 0 | 0 | 40 | variável `HYA` |
| `outputFunctionB` | Função de saída | OutputFunction |  | NormallyOpen |  |  | avançado |
| `switchingFunctionB` | Alterando a função | SwitchingFunction |  | ThresholdValue |  |  |  |
| `pOnB` | PhysicalSwitchingPressure 1 | Real | MPa / bar | 3 | 0 | 40 | variável `SPB1` |
| `pOffB` | PhysicalSwitchingPressure 2 | Real | MPa / bar | 4 | 0 | 40 | variável `SPB2` |
| `hystB` | Histerese | Real | MPa / bar | 0 | 0 | 40 | variável `HYB` |
| `p1` | Pressão mínima | Real | MPa / bar | 0 | 0 | 40 | avançado; variável `p1` |
| `p2` | Pressão máxima | Real | MPa / bar | 10 | 0 | 40 | variável `p2` |
| `U1` | Tensão em p1 | Real | V / V | 0 | -100 | 100 | avançado; variável `U1` |
| `U2` | Tensão em p2 | Real | V / V | 10 | -100 | 100 | variável `U2` |

- Saídas: `pRel` Pressão [MPa] (diagrama 0); `modeA` Estado (diagrama 1); `modeB` Estado (diagrama 2); `U_out` ElectricVoltage (out) [V] (diagrama 3).

### Pressostato `Hyd.Sensor.PressureSwitch`

- nome em inglês: Pressure sensor; domínios: hidráulico.
- Símbolos da biblioteca: Pressostato (Hydraulic / Measuring instruments and sensors).
- Conectores: `A` (rótulo 1), `S` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0` | Pressão de acionamento | Real | MPa / bar | 3 | -0.1 | 40 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `p_hyst` | Histerese | Real | MPa / bar | 0 | 0 | 10 | parâmetro de simulação; entrada externa; variável `HY` |
| `picture` |  | String |  | 152840.pic |  |  | parâmetro de simulação; só edição |

- Saídas: `mode` Estado (diagrama 0).

### HydThermometer `Hyd.Sensor.Thermometer`

- domínios: hidráulico.
- Conectores: `A` (rótulo 1).

- Saídas: `T` Temperatura [°C] (diagrama 0); `nu` PhysicalKinematicViscosity [mm2/s] (diagrama 1); `rho` PhysicalDensity [kg/m3] (diagrama 2).

### Válvula de retenção `Hyd.ShutoffValve.CheckValve01`

- nome em inglês: Check valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula de retenção (Hydraulic / Flow control valves/Shutoff valves).
- Conectores: `B` (rótulo 1), `A` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.09 | 1e-6 | 1000 | variável `RT` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `PIC_x`.

### Válvula de retenção `Hyd.ShutoffValve.CheckValve01`

- nome em inglês: Check valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula de retenção (Hydraulic / Flow control valves/Shutoff valves).

### Válvula de retenção `Hyd.ShutoffValve.CheckValve02`

- nome em inglês: Check valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula de retenção (Hydraulic / Flow control valves/Shutoff valves).
- Conectores: `B` (rótulo 1), `A` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0` | Pressão de abertura | Real | MPa / bar | 0.6 | 0 | 40 | variável `p0` |
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 0.864 | 0.01 | 10 | avançado; variável `dp` |
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.09 | 1e-6 | 1000 | variável `RT` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `PIC_x`.

### Válvula de retenção `Hyd.ShutoffValve.CheckValve02`

- nome em inglês: Check valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula de retenção (Hydraulic / Flow control valves/Shutoff valves).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 0.05 | 0.01 | 10 | avançado; variável `dp` |
| `picture` |  | String |  | 152845.pic |  |  | parâmetro de simulação; só edição |

### Válvula de retenção com piloto para fechar `Hyd.ShutoffValve.CheckValvePilotToClose01`

- nome em inglês: Pilot to close check valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula de retenção com piloto para fechar (Hydraulic / Flow control valves/Shutoff valves).
- Conectores: `B` (rótulo 1), `A` (rótulo 2), `X` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.093 | 1e-6 | 1000 | variável `RT` |
| `ratio` | Proporção da área | Real |  | 3.3 | 0.1 | 10 | variável `ratio` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `PIC_x`.

### Válvula de retenção com piloto para fechar `Hyd.ShutoffValve.CheckValvePilotToClose01`

- nome em inglês: Pilot to close check valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula de retenção com piloto para fechar (Hydraulic / Flow control valves/Shutoff valves).

### Válvula de retenção com piloto para fechar `Hyd.ShutoffValve.CheckValvePilotToClose02`

- nome em inglês: Pilot to close spring loaded check valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula de retenção com piloto para fechar (Hydraulic / Flow control valves/Shutoff valves).
- Conectores: `B` (rótulo 1), `A` (rótulo 2), `X` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0` | Pressão de abertura | Real | MPa / bar | 0.2 | 0 | 40 | variável `p0` |
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 0.864 | 0.01 | 10 | avançado; variável `dp` |
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.093 | 1e-6 | 1000 | variável `RT` |
| `ratio` | Proporção da área | Real |  | 3.3 | 0.1 | 10 | variável `ratio` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `PIC_x`.

### Válvula de retenção com piloto para fechar `Hyd.ShutoffValve.CheckValvePilotToClose02`

- nome em inglês: Pilot to close spring loaded check valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula de retenção com piloto para fechar (Hydraulic / Flow control valves/Shutoff valves).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 0.05 | 0.01 | 10 | avançado; variável `dp` |

### Válvula de retenção pilotada `Hyd.ShutoffValve.CheckValvePilotToOpen01`

- nome em inglês: Check valve with pilot control; domínios: hidráulico.
- Símbolos da biblioteca: Válvula de retenção pilotada (Hydraulic / Flow control valves/Shutoff valves).
- Conectores: `B` (rótulo 1), `A` (rótulo 2), `X` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.093 | 1e-6 | 1000 | variável `RT` |
| `ratio` | Proporção da área | Real |  | 3.3 | 0.1 | 10 | variável `ratio` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `PIC_x`.

### Válvula de retenção pilotada `Hyd.ShutoffValve.CheckValvePilotToOpen01`

- nome em inglês: Check valve with pilot control; domínios: hidráulico.
- Símbolos da biblioteca: Válvula de retenção pilotada (Hydraulic / Flow control valves/Shutoff valves).

### Válvula de retenção pilotada `Hyd.ShutoffValve.CheckValvePilotToOpen02`

- nome em inglês: Check valve with pilot control; domínios: hidráulico.
- Símbolos da biblioteca: Válvula de retenção pilotada (Hydraulic / Flow control valves/Shutoff valves).
- Conectores: `B` (rótulo 1), `A` (rótulo 2), `X` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0` | Pressão de abertura | Real | MPa / bar | 0.2 | 0 | 40 | variável `p0` |
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 0.864 | 0.01 | 10 | avançado; variável `dp` |
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.093 | 1e-6 | 1000 | variável `RT` |
| `ratio` | Proporção da área | Real |  | 3.3 | 0.1 | 10 | variável `ratio` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `PIC_x`.

### Válvula de retenção pilotada `Hyd.ShutoffValve.CheckValvePilotToOpen02`

- nome em inglês: Check valve with pilot control; domínios: hidráulico.
- Símbolos da biblioteca: Válvula de retenção pilotada (Hydraulic / Flow control valves/Shutoff valves).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 0.05 | 0.01 | 10 | avançado; variável `dp` |

### Válvula de retenção pilotada `Hyd.ShutoffValve.CheckValvePilotToOpen02`

- nome em inglês: Check valve with pilot control; domínios: hidráulico.
- Símbolos da biblioteca: Válvula de retenção pilotada (Hydraulic / Flow control valves/Shutoff valves).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 0.05 | 0.01 | 10 | avançado; variável `dp` |
| `picture` |  | String |  | 152852.pic |  |  | parâmetro de simulação; só edição |

### Válvula de retenção pilotada, com dreno externo `Hyd.ShutoffValve.CheckValveVentedPilotToOpen`

- nome em inglês: Vented pilot to open check valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula de retenção pilotada, com dreno externo (Hydraulic / Flow control valves/Shutoff valves).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `X` (rótulo 3), `Y` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0` | Pressão de abertura | Real | bar / bar | 5 | 0 | 400 | variável `p0` |
| `dpEnd` | Faixa de regulagem de pressão | Real | bar / bar | 5 | 0 | 100 | avançado; variável `dp` |
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.01 | 1e-6 | 1000 | variável `RT` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |
| `ratio` | PhysicalAreaRatio X : B | Real |  | 3 | 0.1 | 10 | variável `ratio` |

- Saídas: `PIC_x`.

### Válvula de retenção geminada `Hyd.ShutoffValve.DoubleNonReturnValve01`

- nome em inglês: Double non-return valve, delockable; domínios: hidráulico.
- Símbolos da biblioteca: Válvula de retenção geminada (Hydraulic / Flow control valves/Shutoff valves).
- Conectores: `A1` (rótulo 1), `A2` (rótulo 2), `B1` (rótulo 3), `B2` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.093 | 1e-6 | 1000 | variável `RT` |
| `ratio` | Proporção da área | Real |  | 3.3 | 0.1 | 10 | variável `ratio` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `PIC_CV1_x`; `PIC_CV2_x`.

### Válvula de retenção geminada `Hyd.ShutoffValve.DoubleNonReturnValve02`

- nome em inglês: Double non-return valve, delockable; domínios: hidráulico.
- Símbolos da biblioteca: Válvula de retenção geminada (Hydraulic / Flow control valves/Shutoff valves).
- Conectores: `A1` (rótulo 1), `A2` (rótulo 2), `B1` (rótulo 3), `B2` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0` | Pressão de abertura | Real | MPa / bar | 0.2 | 0 | 40 | variável `p0` |
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.093 | 1e-6 | 1000 | variável `RT` |
| `ratio` | Proporção da área | Real |  | 3.3 | 0.1 | 10 | variável `ratio` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `PIC_CV1_x`; `PIC_CV2_x`.

### Válvula de descarga associada a uma válvula limitadora de pressão `Hyd.ShutoffValve.FlushValveWithPRV`

- nome em inglês: Flush valve with pressure relief valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula de descarga associada a uma válvula limitadora de pressão (Hydraulic / Flow control valves/Shutoff valves); Bloco de controle de pressão (Hydraulic / Mobile hydraulics / Pressure control valves).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `T` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0_fv` | Pré-carga de mola | Real | MPa / bar | 0.25 | 0 | 40 | variável `p1` |
| `rT_fv` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.08 | 1e-6 | 1000 | variável `RT1` |
| `p0_prv` | Pressão de abertura | Real | MPa / bar | 0.5 | 0 | 40 | variável `p2` |
| `rT_prv` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.08 | 1e-6 | 1000 | variável `RT2` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `PIC_DV_x`; `PIC_DV_xn`; `PIC_DV_xp`; `PIC_PV_x`.

### Válvula alternadora `Hyd.ShutoffValve.ShuttleValve`

- nome em inglês: Shuttle valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula alternadora (Hydraulic / Flow control valves/Shutoff valves).
- Conectores: `A1` (rótulo 1), `A2` (rótulo 2), `B` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.09 | 1e-6 | 1000 | variável `RT` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `PIC_x`.

### Válvula alternadora `Hyd.ShutoffValve.ShuttleValve`

- nome em inglês: Shuttle valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula alternadora (Hydraulic / Flow control valves/Shutoff valves).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | pvs1h.pic |  |  | parâmetro de simulação; só edição |

### Válvula de simultaniedade `Hyd.ShutoffValve.TwoPressureValve`

- nome em inglês: Two pressure valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula de simultaniedade (Hydraulic / Flow control valves/Shutoff valves).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.09 | 1e-6 | 1000 | variável `RT` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `PIC_x`.

### Válvula de simultaniedade `Hyd.ShutoffValve.TwoPressureValve`

- nome em inglês: Two pressure valve; domínios: hidráulico.
- Símbolos da biblioteca: Válvula de simultaniedade (Hydraulic / Flow control valves/Shutoff valves).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | pvs3h.pic |  |  | parâmetro de simulação; só edição |

### Reservatório `Hyd.Supply.Accumulator01`

- nome em inglês: Reservoir; domínios: hidráulico.
- Símbolos da biblioteca: Reservatório (Hydraulic / Supply elements).
- Conectores: `A` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `k` | Exponente politrópico | Real |  | 1.4 | 0.5 | 3 | avançado; variável `k` |
| `p0` | Pressão de pré-carga | Real | MPa / bar | 1 | 0 | 40 | variável `p0` |
| `V0` | Volume | Real | l / l | 0.32 | 0.01 | 100 | variável `V0` |

- Saídas: `p` Pressão [MPa] (diagrama 0); `Vf` Volume de óleo [l] (diagrama 1).

### Reservatório `Hyd.Supply.Accumulator02`

- nome em inglês: Reservoir; domínios: hidráulico.
- Símbolos da biblioteca: Reservatório (Hydraulic / Supply elements).
- Conectores: `A` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `k` | Exponente politrópico | Real |  | 1.4 | 0.5 | 3 | avançado; variável `k` |
| `p0` | Pressão de pré-carga | Real | MPa / bar | 1 | 0 | 40 | variável `p0` |
| `V0` | Volume | Real | l / l | 0.32 | 0.01 | 100 | variável `V0` |

- Saídas: `p` Pressão [MPa] (diagrama 0); `Vf` Volume de óleo [l] (diagrama 1).

### Acumulador de diafragma com válvula de segurança `Hyd.Supply.AccumulatorWithShutoffBlock`

- nome em inglês: Diaphragm accumulator with shutoff block; domínios: hidráulico.
- Símbolos da biblioteca: Acumulador de diafragma com válvula de segurança (Hydraulic / Supply elements).
- Conectores: `P` (rótulo 1), `T` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `x` |  | Integer |  | 2 | 1 | 3 | parâmetro de simulação |
| `p0_prv` | Pressão de abertura | Real | MPa / bar | 8 | 0 | 35 | variável `p2` |
| `p0_accu` | Pressão de pré-carga | Real | MPa / bar | 1 | 0 | 40 | variável `p1` |
| `V0` | Volume | Real | l / l | 0.32 | 0.01 | 100 | variável `V1` |

- Saídas: `p` Pressão [MPa] (diagrama 0); `Vf` Volume de óleo [l] (diagrama 1); `PIC_DV_x`; `PIC_PV_x`.

### AccumulatorWithShutoffBlockFS4 `Hyd.Supply.AccumulatorWithShutoffBlockFS4`

- domínios: hidráulico.
- Conectores: `T` (rótulo 1), `P` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `x` |  | Integer |  | 2 | 1 | 3 | parâmetro de simulação |
| `p0_prv` | Pressão de abertura | Real | MPa / bar | 8 | 0 | 35 | variável `p2` |
| `p0_accu` | Pressão de pré-carga | Real | MPa / bar | 1 | 0 | 40 | variável `p1` |
| `V0` | Volume | Real | l / l | 0.32 | 0.01 | 100 | variável `V1` |
| `picture` |  | String |  | 152859.pic |  |  | parâmetro de simulação; só edição |

- Saídas: `p` Pressão [MPa] (diagrama 0); `Vf` Volume de óleo [l] (diagrama 1); `PIC_DV_x`; `PIC_PV_x`.

### Blanking plug `Hyd.Supply.BlindPlug`

- domínios: hidráulico.
- Conectores: `A` (rótulo 1).

### Resfriador `Hyd.Supply.Cooler`

- nome em inglês: Cooler; domínios: hidráulico.
- Símbolos da biblioteca: Resfriador (Hydraulic / Supply elements).
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.001 | 1e-6 | 1000 | variável `RT` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

### Distribuidor T `Hyd.Supply.Distributor2x`

- nome em inglês: T distributor; domínios: hidráulico.
- Símbolos da biblioteca: Distribuidor T (Hydraulic / Supply elements).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `C` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.04 | 1e-6 | 1000 | variável `RT` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

### Distribuidor de 4 vias `Hyd.Supply.Distributor4x`

- nome em inglês: 4-way distributor plate; domínios: hidráulico.
- Símbolos da biblioteca: Distribuidor de 4 vias (Hydraulic / Supply elements).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `C` (rótulo 3), `D` (rótulo 4), `E` (rótulo 5).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.04 | 1e-6 | 1000 | variável `RT` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

### Distribuidor de 4 vias com manômetro `Hyd.Supply.Distributor4xWithGauge`

- nome em inglês: 4-way distributor plate, with pressure gauge; domínios: hidráulico.
- Símbolos da biblioteca: Distribuidor de 4 vias com manômetro (Hydraulic / Supply elements).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `C` (rótulo 3), `D` (rótulo 4), `E` (rótulo 5).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.04 | 1e-6 | 1000 | variável `RT` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `p` Pressão [MPa] (diagrama 1).

### Filtro `Hyd.Supply.Filter`

- nome em inglês: Filter; domínios: hidráulico.
- Símbolos da biblioteca: Filtro (Hydraulic / Supply elements).
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.001 | 1e-6 | 1000 | variável `RT` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

### Aquecedor `Hyd.Supply.Heater`

- nome em inglês: Heater; domínios: hidráulico.
- Símbolos da biblioteca: Aquecedor (Hydraulic / Supply elements).
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.001 | 1e-6 | 1000 | variável `RT` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

### Mangueira com engate rápido `Hyd.Supply.HoseLine`

- nome em inglês: Hose with quick-action coupling; domínios: hidráulico.
- Símbolos da biblioteca: Mangueira com engate rápido (Hydraulic / Supply elements).
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.1 | 1e-6 | 1000 | variável `RT` |
| `picture` |  | String |  | 152960.pic |  |  | parâmetro de simulação; só edição |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

### Grupo de acionamento hidráulico com bomba de vazão variável com LS e bomba de vazão constante `Hyd.Supply.LoadSensingPumpUnit`

- nome em inglês: Hydraulic power pack with LS variable and constant displacement pump combination; domínios: hidráulico.
- Símbolos da biblioteca: Grupo de acionamento hidráulico com bomba de vazão variável com LS e bomba de vazão constante (Hydraulic / Supply elements); Grupo de acionamento hidráulico com bomba de vazão variável com LS e bomba de vazão constante (Hydraulic / Mobile hydraulics / Supply elements).
- Conectores: `LS` (rótulo 1), `P1` (rótulo 2), `P2` (rótulo 3), `T1` (rótulo 4), `T2` (rótulo 5), `T3` (rótulo 6), `T4` (rótulo 7), `T5` (rótulo 8), `T6` (rótulo 9).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `rpm` | Rotação | Real | 1/min / 1/min | 910 | 0 | 5000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `rpm` |
| `p0_prvLS` | Pressão de abertura | Real | MPa / bar | 5 | 0 | 40 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0_var` |
| `p0_prvFixed` | Pressão de abertura | Real | MPa / bar | 5 | 0 | 40 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0_fixed` |
| `displacementVP` | Volume de deslocamento | Real | cm3 / l | 5.6044 | 0 | 10000 | variável `d_var` |
| `displacementFP` | Volume de deslocamento | Real | cm3 / l | 4.5055 | 0 | 10000 | variável `d_fixed` |
| `p0` | Pré-carga de mola | Real | MPa / bar | 1.17 | 0.1 | 10 | avançado; variável `p1_var` |
| `GL_VP` | Vazamento | Real | l/(min.bar) / l/(min.bar) | 0.028333 | 0.0001 | 10 | avançado; variável `GL_var` |
| `GL_FP` | Vazamento | Real | l/(min.bar) / l/(min.bar) | 0.003333 | 0.0001 | 10 | avançado; variável `GL_fixed` |
| `dpEnd` |  | Real |  | 0.8 |  |  |  |
| `rT_LS` |  | Real |  | 2400 |  |  |  |
| `rT_prvFixed` |  | Real |  | 0.08 |  |  |  |
| `dpEnd_prvFixed` |  | Real |  | 35 |  |  |  |
| `rT_prvLS` |  | Real |  | 0.08 |  |  |  |
| `dpEnd_prvLS` |  | Real |  | 35 |  |  |  |
| `T_PT1` |  | Real |  | 0.02 |  |  |  |

- Saídas: `PIC_PV1_x`; `PIC_PV2_x`; `PIC_DV_x`; `PIC_PUMP1_x`; `p1` Pressão [MPa] (diagrama 1); `p2` Pressão [MPa] (diagrama 3); `q1` Vazão da bomba [l/min] (diagrama 2); `q2` Vazão da bomba [l/min] (diagrama 4).

### Grupo de acionamento hidráulico com bomba de vazão variável com LS e bomba de vazão constante `Hyd.Supply.LoadSensingPumpUnit2`

- nome em inglês: Hydraulic power pack with LS variable and constant displacement pump combination; domínios: hidráulico.
- Símbolos da biblioteca: Grupo de acionamento hidráulico com bomba de vazão variável com LS e bomba de vazão constante (Hydraulic / Supply elements); Grupo de acionamento hidráulico com bomba de vazão variável com LS e bomba de vazão constante (Hydraulic / Mobile hydraulics / Supply elements).
- Conectores: `LS` (rótulo 1), `P1` (rótulo 2), `P2` (rótulo 3), `T1` (rótulo 4), `T2` (rótulo 5), `T3` (rótulo 6), `T4` (rótulo 7), `T5` (rótulo 8), `T6` (rótulo 9).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `rpm` | Rotação | Real | 1/min / 1/min | 950 | 0 | 5000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `rpm` |
| `displacementVP` | Volume de deslocamento | Real | cm3 / l | 5.3684 | 0 | 10000 | variável `d_var` |
| `GL_VP` | Vazamento | Real | l/(min.bar) / l/(min.bar) | 0.0075 | 0.0001 | 10 | avançado; variável `GL_var` |
| `displacementFP` | Volume de deslocamento | Real | cm3 / l | 4.7368 | 0 | 10000 | variável `d_fixed` |
| `GL_FP` | Vazamento | Real | l/(min.bar) / l/(min.bar) | 0.01375 | 0.0001 | 10 | avançado; variável `GL_fixed` |
| `p0` | Pré-carga de mola | Real | MPa / bar | 1.05 | 0.1 | 10 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p1_var` |
| `pMax` | Pressão máxima | Real | MPa / bar | 6 | 0.1 | 40 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `pMax_var` |
| `p_reg` | Faixa de regulagem de pressão | Real | MPa / bar | 0.1 | 0.01 | 10 | avançado; variável `p_reg` |
| `p0_prv` | Pressão de abertura | Real | MPa / bar | 5 | 0 | 40 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0_fixed` |
| `rT_prv` |  | Real |  | 0.08 |  |  |  |
| `dpEnd_prv` |  | Real |  | 35 |  |  |  |
| `T_PT1` | Constante de tempo | Real | s / s | 0.02 | 0.001 | 10 | avançado; variável `tau` |

- Saídas: `PIC_PV2_x`; `PIC_DV_x`; `PIC_DV2_x`; `PIC_CYL_x`; `p1` Pressão [MPa] (diagrama 3); `p2` Pressão [MPa] (diagrama 5); `q1` Vazão da bomba [l/min] (diagrama 4); `q2` Vazão da bomba [l/min] (diagrama 6).

### Bomba hidráulica `Hyd.Supply.LS_PumpSimple2Stages`

- nome em inglês: Oil pump; domínios: hidráulico.
- Conectores: `T` (rótulo 1), `P` (rótulo 2), `C1` (rótulo 3), `C2` (rótulo 4), `RD` (rótulo 5).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `rpm_in` | Rotação | Real | 1/min / 1/min | 0 | 0 | 8000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `rpm_in` |

- Saídas: `rpm` Rotação [1/min] (diagrama 0); `PIC_x`; `PIC_phi`.

### Bomba de pistão operada pneumaticamente `Hyd.Supply.PistonPump01`

- nome em inglês: Piston pump, pneumatically operated; domínios: hidráulico, pneumático.
- Símbolos da biblioteca: Bomba de pistão operada pneumaticamente (Hydraulic / Supply elements).
- Conectores: `P1` (rótulo 1), `P4` (rótulo 2), `S` (rótulo 3), `P2` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `xMax_restricted_rel` | TotalStroke (%) | Real | % | 100 | 0.1 | 100 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `x_max_rel` |
| `V_max` | Volume de deslocamento | Real | cm3 / l | 0.5 | 0.01 | 10000 | variável `V` |
| `ratio_1_to` | PhysicalRatio 1: | Real |  | 28 | 0.1 | 1000 | variável `r` |
| `p_burst` | Pressão de ruptura | Real | bar / bar | 160 | 0.1 | 1000 | variável `p0` |
| `xMax` | Curso total | Real | mm / mm | 50 | 1 | 1000 | avançado; variável `xMax` |

- Saídas: `PIC_CV_x`; `PIC_CYL_x`; `isBurst`.

### Bomba de deslocamento fixo `Hyd.Supply.Pump01`

- nome em inglês: Fixed displacement pump; domínios: hidráulico.
- Símbolos da biblioteca: Bomba de deslocamento fixo (Hydraulic / Supply elements).
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `rpm` | Rotação | Real | 1/min / 1/min | 1320 | 0 | 5000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `rpm` |
| `displacement` | Volume de deslocamento | Real | cm3 / l | 1.6 | 0.01 | 10000 | parâmetro de simulação; entrada externa; variável `V` |
| `pMax` | Pressão máxima | Real | MPa / bar | 6 | 0.1 | 40 | variável `p_max` |
| `GL` | Vazamento interno | Real | l/(min.bar) / l/(min.bar) | 0 | 0 | 10 | avançado; variável `GL` |

- Saídas: `q` Vazão da bomba [l/min] (diagrama 0); `p` Pressão [MPa] (diagrama 1).

### Bomba de deslocamento variável `Hyd.Supply.Pump02`

- nome em inglês: Variable displacement pump; domínios: hidráulico.
- Símbolos da biblioteca: Bomba de deslocamento variável (Hydraulic / Supply elements).
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `rpm` | Rotação | Real | 1/min / 1/min | 1320 | 0 | 5000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `rpm` |
| `displacement` | Volume de deslocamento | Real | cm3 / l | 1.6 | 0.01 | 10000 | parâmetro de simulação; entrada externa; variável `V` |
| `flowRateRatio` | Taxa de fluxo | Real | % | 100 | 0 | 100 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `ratio` |
| `pMax` | Pressão máxima | Real | MPa / bar | 6 | 0.01 | 40 | variável `p_max` |
| `GL` | Vazamento interno | Real | l/(min.bar) / l/(min.bar) | 0 | 0 | 10 | avançado; variável `GL` |

- Saídas: `q` Vazão da bomba [l/min] (diagrama 0); `p` Pressão [MPa] (diagrama 1).

### Grupo de Acionamento `Hyd.Supply.PumpBlock01`

- nome em inglês: Pump unit; domínios: hidráulico.
- Símbolos da biblioteca: Grupo de Acionamento (Hydraulic / Supply elements).
- Conectores: `P` (rótulo 1), `T` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0` | Pressão de abertura | Real | MPa / bar | 6 | 0 | 40 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 1 | 0.01 | 10 | avançado; variável `dp` |
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.1 | 1e-6 | 1000 | avançado; variável `RT` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 40 | 0 | 100 | parâmetro de simulação; só edição |
| `rpm` | Rotação | Real | 1/min / 1/min | 1450 | 0 | 5000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `rpm` |
| `displacement` | Volume de deslocamento | Real | cm3 / l | 1.6 | 0.01 | 5000 | variável `V` |
| `GL` | Vazamento interno | Real | l/(min.bar) / l/(min.bar) | 0.002 | 0 | 10 | variável `GL` |

- Saídas: `p` Pressão [MPa] (diagrama 0); `q0` Vazão da bomba [l/min] (diagrama 1); `PIC_x`.

### PumpBlockFS4 `Hyd.Supply.PumpBlockFS4`

- domínios: hidráulico.
- Conectores: `P` (rótulo 1), `T` (rótulo 2), `Ts` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `q0` | Vazão da bomba | Real | l/min / l/min | 2 | 0 | 500 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `q0` |
| `p0` | Pressão máxima | Real | MPa / bar | 6 | 0 | 40 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p_max` |
| `GL` | Vazamento interno | Real | l/(min.bar) / l/(min.bar) | 0 | 0 | 10 | avançado; variável `GL` |
| `picture` |  | String |  | 152962a2.pic |  |  | parâmetro de simulação; só edição |

- Saídas: `PIC_x`.

### Bomba / Motor hidráulico reversível de deslocamento e fluxo variável com dreno externo `Hyd.Supply.PumpMotorExternalLeakage`

- nome em inglês: Reversible pump-motor unit with two directions of flow and variable displacement volume, external drain and two directions; domínios: hidráulico.
- Símbolos da biblioteca: Bomba / Motor hidráulico reversível de deslocamento e fluxo variável com dreno externo (Hydraulic / Supply elements).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `L` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `mode` | Modo de operação | Integer |  | 1 | 1 | 2 | parâmetro de simulação; entrada externa; variável `mode` |
| `rpm_in` | Rotação | Real | 1/min / 1/min | 1450 | -5000 | 5000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `rpm_in` |
| `flowRateRatio` | Taxa de fluxo | Real | % | 100 | 0 | 100 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `ratio` |
| `pMax` | Pressão máxima | Real | bar / bar | 160 | 1 | 400 | variável `p_max` |
| `V` | Deslocamento | Real | l / l | 0.008 | 0.00001 | 5 | variável `V` |
| `GL` | Vazamento | Real | l/(min.bar) / l/(min.bar) | 0.01 | 0 | 10 | variável `GL` |
| `M_ext` | Torque externo | Real | N.m / N.m | 0 | -1000 | 1000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `T_ext` |
| `f` | Atrito | Real | N.m.s/rad / N.m.s/rad | 0.0108 | 0.001 | 100 | avançado; variável `f` |
| `I` | Momento de inércia | Real | kg.m2 / kg.m2 | 0.0001 | 0.0001 | 10 | avançado; variável `J` |

- Saídas: `q` Vazão [l/min] (diagrama 1); `rpm` Rotação [1/min] (diagrama 0); `dir`; `modeOut`; `PIC_phi`; `PIC_flowRateRatio`.

### Bomba proporcional ajustável `Hyd.Supply.PumpProportional`

- nome em inglês: Proportional adjustable pump; domínios: hidráulico.
- Símbolos da biblioteca: Bomba proporcional ajustável (Hydraulic / Supply elements).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `S` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `modeOfControl` | Modo de controle | PumpControlMode |  | FlowRatioControl |  |  | variável `type` |
| `displacement` | Volume de deslocamento | Real | cm3 / l | 1.6 | 0.01 | 5000 | variável `V` |
| `rpmStart` | PhysicalRevolutionsPerMinute (min) | Real | 1/min / 1/min | 0 | 0 | 5000 | avançado; variável `rpm_min` |
| `rpmEnd` | PhysicalRevolutionsPerMinute (max) | Real | 1/min / 1/min | 1320 | 0 | 5000 | variável `rpm_max` |
| `flowRatioStart` | PhysicalFlowRateRatio (min) | Real |  | 0 | 0 | 1 | avançado; variável `ratio_min` |
| `flowRatioEnd` | PhysicalFlowRateRatio (max) | Real |  | 1 | 0 | 1 | variável `ratio_max` |
| `pMax` | Pressão máxima | Real | MPa / bar | 6 | 0.01 | 40 | variável `p_max` |
| `GL` | Vazamento interno | Real | l/(min.bar) / l/(min.bar) | 0 | 0 | 10 | variável `GL` |

- Saídas: `q_out` Vazão da bomba [l/min] (diagrama 0); `rpmA` Rotação [1/min] (diagrama 1); `flowRateRatio` Taxa de fluxo (diagrama 2); `PIC_x`.

### Bomba proporcional ajustável `Hyd.Supply.PumpProportional`

- nome em inglês: Proportional adjustable pump; domínios: hidráulico.
- Símbolos da biblioteca: Bomba proporcional ajustável (Hydraulic / Supply elements).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `modeOfControl` | Modo de controle | PumpControlMode |  | SpeedControl |  |  | variável `type` |

### *Rückförderpumpe `Hyd.Supply.ReturnPump`

- domínios: hidráulico.
- Conectores: `PL` (rótulo 1), `TL` (rótulo 2), `PR` (rótulo 3), `TR` (rótulo 4), `MRI` (rótulo 5).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `rpm_in` | Rotação | Real | 1/min / 1/min | 1320 | 0 | 5000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `rpm_in` |
| `V` | Volume de deslocamento | Real | cm3 / l | 1.6 | 0.01 | 10000 | parâmetro de simulação; entrada externa; variável `V` |
| `pMax` | Pressão máxima | Real | bar / bar | 200 | 1 | 400 | variável `p_max` |
| `GL` | Vazamento interno | Real | l/(min.bar) / l/(min.bar) | 0 | 0 | 10 | avançado; variável `GL` |

- Saídas: `rpm` Rotação [1/min] (diagrama 0); `showRotationLayer`; `PIC_phi`.

### Bomba (representação simplificada) `Hyd.Supply.SimpleFlowSource`

- nome em inglês: Pump unit (simplified representation); domínios: hidráulico.
- Símbolos da biblioteca: Bomba (representação simplificada) (Hydraulic / Supply elements).
- Conectores: `A` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `q0` | Vazão da bomba | Real | l/min / l/min | 2 | 0 | 500 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `q0` |
| `p0` | Pressão máxima | Real | MPa / bar | 6 | 0 | 40 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p_max` |
| `GL` | Vazamento interno | Real | l/(min.bar) / l/(min.bar) | 0 | 0 | 10 | avançado; variável `GL` |
| `picture` |  | String |  | 152962.pic |  |  | só edição |

- Saídas: `q` Vazão da bomba [l/min] (diagrama 0); `p` Pressão [MPa] (diagrama 1).

### Direção hidráulica `Hyd.Supply.SteeringUnit_1`

- nome em inglês: Steering unit; domínios: hidráulico.
- Símbolos da biblioteca: Direção hidráulica (Hydraulic / Mobile hydraulics / Directional valves).
- Conectores: `P` (rótulo 1), `E` (rótulo 2), `T` (rótulo 3), `L` (rótulo 4), `R` (rótulo 5).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.1 | 1e-6 | 1000 | avançado; variável `RT` |
| `displacement` | Volume de deslocamento | Real | cm3 / l | 32 | 0 | 10000 | avançado; variável `d` |
| `revolutionMax` |  | Real |  | 2 |  |  |  |
| `dMax` |  | Real |  | 0.183 |  |  |  |
| `M_user` | Torque externo | Real | N.m / N.m | 0 | -10 | 10 | parâmetro de simulação; entrada externa; variável `T_man` |
| `xStep` | Posição da roda | Real | deg | 0 | -1800000 | 1800000 | parâmetro de simulação; entrada externa |
| `M_userMax` |  | Real | N.m / N.m | 10 |  |  |  |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `PIC_DV_x`; `PIC_DV_xn`; `PIC_DV_xp`; `PIC_CV_x`; `FEEDBACK`; `n` Rotações (diagrama 0); `CTRL_x` CTRL_x.

### Direção hidráulica `Hyd.Supply.SteeringUnit_2`

- nome em inglês: Steering unit; domínios: hidráulico.
- Símbolos da biblioteca: Direção hidráulica (Hydraulic / Mobile hydraulics / Directional valves).
- Conectores: `P` (rótulo 1), `E` (rótulo 2), `T` (rótulo 3), `L` (rótulo 4), `R` (rótulo 5).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.1 | 1e-6 | 1000 | avançado; variável `RT` |
| `displacement` | Volume de deslocamento | Real | cm3 / l | 32 | 0 | 10000 | variável `d` |
| `revolutionMax` |  | Real |  | 2 |  |  |  |
| `dMax` |  | Real |  | 0.183 |  |  |  |
| `M_user` | Torque externo | Real | N.m / N.m | 0 | -10 | 10 | parâmetro de simulação; entrada externa; variável `T_man` |
| `xStep` | Posição da roda | Real | deg | 0 | -180000 | 180000 | parâmetro de simulação; entrada externa |
| `M_userMax` |  | Real | N.m / N.m | 10 |  |  |  |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |

- Saídas: `n` Rotações (diagrama 0); `CTRL_x`; `PIC_d`.

### StraightPipe `Hyd.Supply.StraightPipe`

- domínios: hidráulico.
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `L` | Comprimento | Real | m / m | 1 | 0.01 | 1000 | variável `L` |
| `d` | Diâmetro interno | Real | mm / m | 6.3 | 0.1 | 1000 | variável `d` |
| `K` | Rugosidade da superfície | Real | mm / m | 0 | 0 | 100 | variável `k` |
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.08 | 1e-6 | 1000 | variável `RT` |
| `model-type` | Modelo físico | Integer |  | 0 |  |  | só edição; variável `type` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Componente entupido.
- Parâmetros de falha: `rT_err` Resistência hidráulica [bar.min2/l2] padrão 38.4, faixa 1e-6 a 1000.

### StraightPipeSimple `Hyd.Supply.StraightPipeSimple`

- domínios: hidráulico.
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `L` | Comprimento | Real | m / m | 1 | 0.01 | 1000 | variável `L` |
| `d` | Diâmetro interno | Real | mm / m | 6.3 | 0.1 | 1000 | variável `d` |
| `K` | Rugosidade da superfície | Real | mm / m | 0 | 0 | 100 | variável `k` |
| `rT` | Resistência hidráulica | Real | bar.min2/l2 / bar.min2/l2 | 0.08 | 1e-6 | 1000 | variável `RT` |
| `model-type` | Modelo físico | Integer |  | 1 |  |  | só edição; variável `type` |
| `tq` | Vazão | Real | l/min / l/min | 20 | 0 | 1000 | parâmetro de simulação; só edição |
| `tp` | Pressão | Real | MPa / bar | 2 | 0 | 100 | parâmetro de simulação; só edição |
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Componente entupido.
- Parâmetros de falha: `rT_err` Resistência hidráulica [bar.min2/l2] padrão 38.4, faixa 1e-6 a 1000.

### Reservatório `Hyd.Supply.Tank`

- nome em inglês: Tank; domínios: hidráulico.
- Símbolos da biblioteca: Reservatório (Hydraulic / Supply elements).
- Conectores: `A` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | tank.pic |  |  |  |

### Bomba de palhetas variável, pilotada `Hyd.Supply.VariableVanePumpPilotOperated01`

- nome em inglês: Variable vane pump, pilot operated; domínios: hidráulico.
- Símbolos da biblioteca: Bomba de palhetas variável, pilotada (Hydraulic / Supply elements).
- Conectores: `P` (rótulo 1), `S` (rótulo 2), `L` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0` | Pressão nominal | Real | bar / bar | 30 | 0.1 | 400 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `p_reg` | Faixa de regulagem de pressão | Real | bar / bar | 5 | 0.1 | 100 | parâmetro de simulação; entrada externa; avançado; variável `p_reg` |
| `q_max` | Vazão máx. | Real | l/min / l/min | 21 | 1 | 400 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `q_max` |
| `rpm` | Rotação | Real | 1/min / 1/min | 1450 | 0 | 5000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `rpm` |
| `V` | Volume de deslocamento | Real | cm3 / l | 14 | 0.01 | 400 | variável `V` |
| `p_max` | Pressão máxima | Real | bar / bar | 160 | 1 | 400 | variável `p_max` |
| `q_L` | FluidicInternalLeakage @ p_max | Real | l/min / l/min | 2.7 | 0.001 | 100 | variável `q_L` |
| `t_ctr` | ControlTime (Ø) | Real | ms / s | 100 | 1 | 1000 | variável `t_ctr` |

- Saídas: `q_out` Vazão da bomba [l/min] (diagrama 0); `p` Pressão [bar] (diagrama 1); `PIC_x`.

### Bomba de palhetas variável, pilotada `Hyd.Supply.VariableVanePumpPilotOperated02`

- nome em inglês: Variable vane pump, pilot operated; domínios: hidráulico.
- Símbolos da biblioteca: Bomba de palhetas variável, pilotada (Hydraulic / Supply elements).
- Conectores: `P` (rótulo 1), `S` (rótulo 2), `L` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0` | Pressão nominal | Real | bar / bar | 30 | 0.1 | 400 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `p_reg` | Faixa de regulagem de pressão | Real | bar / bar | 5 | 0.1 | 100 | parâmetro de simulação; entrada externa; avançado; variável `p_reg` |
| `q_max` | Vazão máx. | Real | l/min / l/min | 21 | 1 | 400 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `q_max` |
| `rpm` | Rotação | Real | 1/min / 1/min | 1450 | 0 | 5000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `rpm` |
| `V` | Volume de deslocamento | Real | cm3 / l | 14 | 0.01 | 400 | variável `V` |
| `p_max` | Pressão máxima | Real | bar / bar | 160 | 1 | 400 | variável `p_max` |
| `q_L` | FluidicInternalLeakage @ p_max | Real | l/min / l/min | 2.7 | 0.001 | 100 | variável `q_L` |
| `t_ctr` | ControlTime (Ø) | Real | ms / s | 100 | 1 | 1000 | variável `t_ctr` |

- Saídas: `q_out` Vazão da bomba [l/min] (diagrama 0); `p` Pressão [bar] (diagrama 1); `PIC_PUMP_x`; `PIC_DV_x`.

## Grupo de classes `Pneu` (152 classes)

### Cilindro configurável `Pneu.Actuator.CYL_CONF`

- nome em inglês: Configurable cylinder; domínios: pneumático; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: Atuador de simples ação (Pneumatic / Actuators); Atuador de dupla ação (Pneumatic / Actuators); Atuador de dupla ação com haste passante e amortecedor de fim de curso (Pneumatic / Actuators); Atuador linear com acoplamento magnético (Pneumatic / Actuators); Atuador linear pneumático com acoplamento mecânico (Pneumatic / Actuators); Atuador de simples ação, com mola de retorno na câmara de avanço (Pneumatic / Actuators); Atuador sem haste (Pneumatic / Actuators); Atuador linear pneumático com acoplamento mecânico (Pneumatic / Actuators); Atuador de dupla ação com haste dupla e duplo flange de ligação (Pneumatic / Actuators); Atuador com haste dupla (Pneumatic / Actuators); Atuador de dupla ação com haste passante e duplo flange de ligação (Pneumatic / Actuators).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `M` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `pos_label` | Sensor linear de posição | String |  |  |  |  | só edição |
| `d_piston` | Diâmetro do pistão | Real | mm / cm | 20 | 1 | 1000 | variável `d1` |
| `d_rod` | Diâmetro da haste | Real | mm / cm | 8 | 0 | 1000 | variável `d2` |
| `A_piston` | Área do êmbolo | Real | cm2 / cm2 | 2.0106 | 0 | 10000 | variável `A1` |
| `A_ring` | Área do anel | Real | cm2 / cm2 | 1.2252 | 0 | 10000 | variável `A2` |
| `xMax` | Curso máximo | Real | mm / mm | 200 | 1 | 5000 | variável `x_max` |
| `F_extern_const` | Força externa | Real | N / N | 0 | -1000000 | 1000000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `F_ext` |
| `alpha` | Ângulo de montagem | Real | deg / deg | 0 | 0 | 360 | variável `alpha` |
| `connector_left` |  | Boolean |  | true |  |  |  |
| `connector_right` |  | Boolean |  | true |  |  |  |
| `cylNumber` |  | Integer |  | 1 |  |  |  |
| `use_F_const` |  | Boolean |  | False |  |  | parâmetro de simulação |
| `auto_friction` | Entrada de parâmetro | Boolean |  | true |  |  | parâmetro de simulação; avançado; só edição |
| `auto_mass` | Entrada de parâmetro | Boolean |  | true |  |  | parâmetro de simulação; avançado; só edição |
| `F_var_ex` |  | String |  | {0, 0} |  |  |  |
| `F_var_re` |  | String |  | {0, 0} |  |  |  |
| `rod_left` |  | Boolean |  | false |  |  |  |
| `rod_right` |  | Boolean |  | true |  |  |  |
| `xStart` | Posição do Pistão | Real | mm / mm | 0 | 0 | 5000 | variável `x_start` |
| `GLeak` | Vazamento | Real | l/(min.bar) / l/(min.bar) | 0 | 0 | 10 | avançado; variável `GL` |
| `m_cyl` | Massa em movimento | Real | kg / kg | 0.3 | 0.01 | 1000 | avançado; variável `m_cyl` |
| `m_ext` | Massa em movimento | Real | kg / kg | 0 | 0 | 10000 |  |
| `mu_B_ext` |  | Real |  | 0.15 | 0 | 2 |  |
| `mu_M_ext` |  | Real |  | 0.1 | 0 | 2 |  |
| `v_crit` |  | Real | m/s / m/s | 0.01 |  |  |  |
| `dp_ref` | Pressão de referência | Real | bar / bar | 6 | 0.1 | 20 | avançado; variável `dp_ref` |
| `v_ref` | Velocidade de referência | Real | m/s / m/s | 1 | 0.1 | 2 | avançado; variável `v_ref` |
| `F_ref` | Frição em dp_ref | Real | N / N | 120 | 1 | 5000 | avançado; variável `F_ref` |
| `F_stat` | Força de arranque em dp_ref | Real | N / N | 12 | 1 | 5000 | avançado; variável `F_stat` |
| `spring_left` |  | Boolean |  | false |  |  |  |
| `spring_right` |  | Boolean |  | false |  |  |  |
| `p_spring_min` | Pressão da mola em x=0 | Real | MPa / bar | 0.05 | 0 | 10 | avançado; variável `ps_min` |
| `p_spring_max` | Pressão da mola em x=x_max | Real | MPa / bar | 0.1 | 0 | 10 | avançado; variável `ps_max` |
| `damping_left` |  | Boolean |  | false |  |  |  |
| `damping_right` |  | Boolean |  | false |  |  |  |
| `len_damp` | Percurso de amortecimento | Real | mm / mm | 10 | 1 | 100 | avançado; variável `len_damp` |

- Saídas: `x` Posição [mm] (diagrama 0); `v` Velocidade [m/s] (diagrama 1); `a` Aceleração [m/s2] (diagrama 2); `F` Força [N] (diagrama 3); `F_spring` Força física da mola [N] (diagrama 4); `PIC_x`.
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Vazamento interno; 2 = Vazamento A; 3 = Vazamento B; 4 = atrito elevado.
- Parâmetros de falha: `GLeak_err` Vazamento [l/(min.bar)] padrão 1, faixa 0 a 1000; `Fv_err` Atrito [N.s/m] padrão 10000, faixa 0 a 10000000.
- Som ao mudar `x`: cylinder.wav.

### Músculo pneumático `Pneu.Actuator.FluidicMuscle1`

- nome em inglês: Fluidic muscle; domínios: pneumático.
- Símbolos da biblioteca: Músculo pneumático (Pneumatic / Actuators).
- Conectores: `A` (rótulo 1), `S1` (rótulo 2), `S2` (rótulo 3), `S3` (rótulo 4), `S4` (rótulo 5), `S5` (rótulo 6), `S6` (rótulo 7).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `F_extern_const` | Força externa | Real | N / N | 0 | -1000000 | 1000000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `F_ext` |
| `m_ext` | Massa em movimento | Real | kg / kg | 0 | 0 | 10000 | variável `m` |
| `mu_B_ext` | Coeficiente de atrito estático | Real |  | 0 | 0 | 2 | variável `mu_B` |
| `mu_M_ext` | Coeficiente de atrito deslizante | Real |  | 0 | 0 | 2 | variável `mu_M` |
| `alpha` | Ângulo de montagem | Real | deg / deg | 0 | 0 | 360 | variável `alpha` |
| `muscleType` | Tipo | FluidicMuscleType |  | família A 10 mm |  |  |  |
| `len` | Comprimento | Real | mm / mm | 250 | 40 | 9000 | variável `l` |
| `x11` |  | Real | mm / mm | -1 |  |  |  |
| `x12` |  | Real | mm / mm | -1 |  |  |  |
| `x21` |  | Real | mm / mm | -1 |  |  |  |
| `x22` |  | Real | mm / mm | -1 |  |  |  |
| `x31` |  | Real | mm / mm | -1 |  |  |  |
| `x32` |  | Real | mm / mm | -1 |  |  |  |
| `x41` |  | Real | mm / mm | -1 |  |  |  |
| `x42` |  | Real | mm / mm | -1 |  |  |  |
| `x51` |  | Real | mm / mm | -1 |  |  |  |
| `x52` |  | Real | mm / mm | -1 |  |  |  |
| `x61` |  | Real | mm / mm | -1 |  |  |  |
| `x62` |  | Real | mm / mm | -1 |  |  |  |
| `label1` |  | String |  |  |  |  |  |
| `label2` |  | String |  |  |  |  |  |
| `label3` |  | String |  |  |  |  |  |
| `label4` |  | String |  |  |  |  |  |
| `label5` |  | String |  |  |  |  |  |
| `label6` |  | String |  |  |  |  |  |

- Saídas: `h` Retração [%] (diagrama 1); `x` Posição [mm] (diagrama 2); `v` Velocidade [m/s] (diagrama 3); `a` Aceleração [m/s2] (diagrama 4); `PIC_x`.

### Músculo pneumático associado a atuador de dupla ação `Pneu.Actuator.FluidicMuscle2`

- nome em inglês: Fluidic muscle with one double acting cylinder; domínios: pneumático.
- Símbolos da biblioteca: Músculo pneumático associado a atuador de dupla ação (Pneumatic / Actuators).
- Conectores: `AC` (rótulo 1), `BC` (rótulo 2), `AM` (rótulo 3), `S1` (rótulo 4), `S2` (rótulo 5), `S3` (rótulo 6), `S4` (rótulo 7), `S5` (rótulo 8), `S6` (rótulo 9).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `F_extern_const` | Força externa | Real | N / N | 0 | -1000000 | 1000000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `F_ext` |
| `m_ext` | Massa em movimento | Real | kg / kg | 0 | 0 | 10000 | variável `m` |
| `mu_B_ext` | Coeficiente de atrito estático | Real |  | 0 | 0 | 2 | variável `mu_B` |
| `mu_M_ext` | Coeficiente de atrito deslizante | Real |  | 0 | 0 | 2 | variável `mu_M` |
| `alpha` | Ângulo de montagem | Real | deg / deg | 0 | 0 | 360 | variável `alpha` |
| `muscleType` | Tipo | FluidicMuscleType |  | família A 10 mm |  |  |  |
| `len` | Comprimento | Real | mm / mm | 250 | 40 | 9000 | variável `l` |
| `d_piston` | Diâmetro do pistão | Real | mm / cm | 20 | 1 | 1000 | variável `d1` |
| `d_rod` | Diâmetro da haste | Real | mm / cm | 8 | 0 | 1000 | variável `d2` |
| `xMax` | Curso máximo | Real | mm / mm | 200 | 1 | 5000 | variável `x_max` |
| `xStart` | Posição do Pistão | Real | mm / mm | 0 | 0 | 5000 | variável `x_start` |
| `len_damp` | Percurso de amortecimento | Real | mm / mm | 10 | 1 | 100 | avançado; variável `len_damp` |
| `x11` |  | Real | mm / mm | -1 |  |  |  |
| `x12` |  | Real | mm / mm | -1 |  |  |  |
| `x21` |  | Real | mm / mm | -1 |  |  |  |
| `x22` |  | Real | mm / mm | -1 |  |  |  |
| `x31` |  | Real | mm / mm | -1 |  |  |  |
| `x32` |  | Real | mm / mm | -1 |  |  |  |
| `x41` |  | Real | mm / mm | -1 |  |  |  |
| `x42` |  | Real | mm / mm | -1 |  |  |  |
| `x51` |  | Real | mm / mm | -1 |  |  |  |
| `x52` |  | Real | mm / mm | -1 |  |  |  |
| `x61` |  | Real | mm / mm | -1 |  |  |  |
| `x62` |  | Real | mm / mm | -1 |  |  |  |
| `label1` |  | String |  |  |  |  |  |
| `label2` |  | String |  |  |  |  |  |
| `label3` |  | String |  |  |  |  |  |
| `label4` |  | String |  |  |  |  |  |
| `label5` |  | String |  |  |  |  |  |
| `label6` |  | String |  |  |  |  |  |

- Saídas: `h` Retração [%] (diagrama 1); `x` PhysicalPosition (~TitleCylinder) [mm] (diagrama 2); `v` Velocidade [m/s] (diagrama 3); `a` Aceleração [m/s2] (diagrama 4); `PIC_CYL_x`; `PIC_MUS_x`; `PIC_COUP_x`.

### Músculo pneumático associado a dois atuadores de dupla ação `Pneu.Actuator.FluidicMuscle3`

- nome em inglês: Fluidic muscle with two double acting cylinders; domínios: pneumático.
- Símbolos da biblioteca: Músculo pneumático associado a dois atuadores de dupla ação (Pneumatic / Actuators).
- Conectores: `AC` (rótulo 1), `BC` (rótulo 2), `AC2` (rótulo 3), `BC2` (rótulo 4), `AM` (rótulo 5), `S1` (rótulo 6), `S2` (rótulo 7), `S3` (rótulo 8), `S4` (rótulo 9), `S5` (rótulo 10), `S6` (rótulo 11).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `F_extern_const` | Força externa | Real | N / N | 0 | -1000000 | 1000000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `F_ext` |
| `m_ext` | Massa em movimento | Real | kg / kg | 0 | 0 | 10000 | variável `m` |
| `mu_B_ext` | Coeficiente de atrito estático | Real |  | 0 | 0 | 2 | variável `mu_B` |
| `mu_M_ext` | Coeficiente de atrito deslizante | Real |  | 0 | 0 | 2 | variável `mu_M` |
| `alpha` | Ângulo de montagem | Real | deg / deg | 0 | 0 | 360 | variável `alpha` |
| `muscleType` | Tipo | FluidicMuscleType |  | família A 10 mm |  |  |  |
| `len` | Comprimento | Real | mm / mm | 250 | 40 | 9000 | variável `l` |
| `d_piston` | Diâmetro do pistão | Real | mm / cm | 20 | 1 | 1000 | variável `d1` |
| `d_rod` | Diâmetro da haste | Real | mm / cm | 8 | 0 | 1000 | variável `d2` |
| `xMax` | Curso máximo | Real | mm / mm | 200 | 1 | 5000 | variável `x_max` |
| `xStart` | Posição do Pistão | Real | mm / mm | 0 | 0 | 5000 | variável `x_start` |
| `len_damp` | Percurso de amortecimento | Real | mm / mm | 10 | 1 | 100 | avançado; variável `len_damp` |
| `x11` |  | Real | mm / mm | -1 |  |  |  |
| `x12` |  | Real | mm / mm | -1 |  |  |  |
| `x21` |  | Real | mm / mm | -1 |  |  |  |
| `x22` |  | Real | mm / mm | -1 |  |  |  |
| `x31` |  | Real | mm / mm | -1 |  |  |  |
| `x32` |  | Real | mm / mm | -1 |  |  |  |
| `x41` |  | Real | mm / mm | -1 |  |  |  |
| `x42` |  | Real | mm / mm | -1 |  |  |  |
| `x51` |  | Real | mm / mm | -1 |  |  |  |
| `x52` |  | Real | mm / mm | -1 |  |  |  |
| `x61` |  | Real | mm / mm | -1 |  |  |  |
| `x62` |  | Real | mm / mm | -1 |  |  |  |
| `label1` |  | String |  |  |  |  |  |
| `label2` |  | String |  |  |  |  |  |
| `label3` |  | String |  |  |  |  |  |
| `label4` |  | String |  |  |  |  |  |
| `label5` |  | String |  |  |  |  |  |
| `label6` |  | String |  |  |  |  |  |

- Saídas: `h` Retração [%] (diagrama 1); `x` PhysicalPosition (~TitleCylinder) [mm] (diagrama 2); `v` Velocidade [m/s] (diagrama 3); `a` Aceleração [m/s2] (diagrama 4); `PIC_CYL_x`; `PIC_MUS_x`; `PIC_COUP_x`.

### Motor pneumático com exaustão intermediária `Pneu.Actuator.MotorWithMidExhaust`

- nome em inglês: Compressed air motor with mid-exhaust; domínios: pneumático.
- Símbolos da biblioteca: Motor pneumático com exaustão intermediária (Pneumatic / Actuators).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `EX` (rótulo 3), `S` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `M_ext` | Torque externo | Real | N.m / N.m | 0 | -100 | 100 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `T_ext` |
| `torqueType` | Torque externo | ControlledQuantity |  | TorquePassive |  |  | parâmetro de simulação; entrada externa |
| `I` | Momento de inércia | Real | kg.m2 / kg.m2 | 0.002 | 1e-6 | 10 | variável `J` |
| `pulsesPerRevolution` | Pulsos por revolução | Integer |  | 1 | 0 | 20 | variável `ppr` |
| `p_N` | Pressão | Real | MPa / bar | 0.3 | 0.1 | 2 | avançado; variável `p_N` |
| `rpm_N` | Rotação | Real | 1/min / 1/min | 975 | 1 | 10000 | avançado; variável `n_N` |
| `M_N` | Torque | Real | N.m / N.m | 0.62 | 0.01 | 100 | avançado; variável `M_N` |
| `n0_nN` | n_0 : n_N | Real |  | 2 | 1.001 | 10 | avançado; variável `n0_nN` |

- Saídas: `rpm` Rotação [1/min] (diagrama 0); `M_ext_act` Torque externo [N.m] (diagrama 1); `PIC_phi`.

### Atuador de múltiplas posições `Pneu.Actuator.MPositionCylinder2x`

- nome em inglês: Multiposition cylinder; domínios: pneumático.
- Conectores: `P1` (rótulo 1), `P2` (rótulo 2), `P3` (rótulo 3), `M` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `F_Extern` | Força externa | Real | N / N | 0 | -10000 | 10000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `F_ext` |
| `d_piston` | Diâmetro do pistão | Real | mm / cm | 25 | 1 | 1000 | variável `d1` |
| `d_rod` | Diâmetro da haste | Real | mm / cm | 10 | 1 | 1000 | variável `d2` |
| `xMax1` | Curso máximo | Real | mm / mm | 50 | 1 | 2000 | variável `x1_max` |
| `xStart1` | Posição do Pistão | Real | mm / mm | 0 | 0 | 2000 | variável `x1_start` |
| `xMax2` | Curso máximo | Real | mm / mm | 100 | 1 | 2000 | variável `x2_max` |
| `xStart2` | Posição do Pistão | Real | mm / mm | 0 | 0 | 2000 | variável `x2_start` |
| `len_damp` | Percurso de amortecimento | Real | mm / mm | 10 | 0 | 100 | variável `len_damp` |
| `m_ext` | Massa em movimento | Real | kg / kg | 0 | 0 | 10000 | variável `m_ext` |
| `alpha` | Ângulo de montagem | Real | deg / deg | 0 | 0 | 360 | variável `alpha` |

- Saídas: `x1` Posição [mm] (diagrama 0); `x` Posição [mm] (diagrama 2); `v1` Velocidade [m/s] (diagrama 1); `v` Velocidade [m/s] (diagrama 3); `PIC_x1` PIC_x1; `PIC_s1` PIC_s1; `PIC_x2` PIC_x2.

### Atuador de múltiplas posições `Pneu.Actuator.MPositionCylinder3x`

- nome em inglês: Multiposition cylinder; domínios: pneumático.
- Conectores: `P1` (rótulo 1), `P2` (rótulo 2), `P3` (rótulo 3), `P4` (rótulo 4), `M` (rótulo 5).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `F_Extern` | Força externa | Real | N / N | 0 | -10000 | 10000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `F_ext` |
| `d_piston` | Diâmetro do pistão | Real | mm / cm | 25 | 1 | 1000 | variável `d1` |
| `d_rod` | Diâmetro da haste | Real | mm / cm | 10 | 1 | 1000 | variável `d2` |
| `xMax1` | Curso máximo | Real | mm / mm | 50 | 1 | 2000 | variável `x1_max` |
| `xStart1` | Posição do Pistão | Real | mm / mm | 0 | 0 | 2000 | variável `x1_start` |
| `xMax2` | Curso máximo | Real | mm / mm | 100 | 1 | 2000 | variável `x2_max` |
| `xStart2` | Posição do Pistão | Real | mm / mm | 0 | 0 | 2000 | variável `x2_start` |
| `xMax3` | Curso máximo | Real | mm / mm | 150 | 1 | 2000 | variável `x3_max` |
| `xStart3` | Posição do Pistão | Real | mm / mm | 0 | 0 | 2000 | variável `x3_start` |
| `len_damp` | Percurso de amortecimento | Real | mm / mm | 10 | 0 | 100 | variável `len_damp` |
| `m_ext` | Massa em movimento | Real | kg / kg | 0 | 0 | 10000 | variável `m_ext` |
| `alpha` | Ângulo de montagem | Real | deg / deg | 0 | 0 | 360 | variável `alpha` |

- Saídas: `x1` Posição [mm] (diagrama 0); `x2` Posição [mm] (diagrama 2); `x` Posição [mm] (diagrama 4); `v1` Velocidade [m/s] (diagrama 1); `v2` Velocidade [m/s] (diagrama 3); `v` Velocidade [m/s] (diagrama 5); `PIC_x1` PIC_x1; `PIC_s1` PIC_s1; `PIC_x2` PIC_x2; `PIC_s2` PIC_x2; `PIC_x3` PIC_x2.

### Atuador de múltiplas posições `Pneu.Actuator.MPositionCylinder4x`

- nome em inglês: Multiposition cylinder; domínios: pneumático.
- Conectores: `P1` (rótulo 1), `P2` (rótulo 2), `P3` (rótulo 3), `P4` (rótulo 4), `P5` (rótulo 5), `M` (rótulo 6).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `F_Extern` | Força externa | Real | N / N | 0 | -10000 | 10000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `F_ext` |
| `d_piston` | Diâmetro do pistão | Real | mm / cm | 25 | 1 | 1000 | variável `d1` |
| `d_rod` | Diâmetro da haste | Real | mm / cm | 10 | 1 | 1000 | variável `d2` |
| `xMax1` | Curso máximo | Real | mm / mm | 50 | 1 | 2000 | variável `x1_max` |
| `xStart1` | Posição do Pistão | Real | mm / mm | 0 | 0 | 2000 | variável `x1_start` |
| `xMax2` | Curso máximo | Real | mm / mm | 100 | 1 | 2000 | variável `x2_max` |
| `xStart2` | Posição do Pistão | Real | mm / mm | 0 | 0 | 2000 | variável `x2_start` |
| `xMax3` | Curso máximo | Real | mm / mm | 150 | 1 | 2000 | variável `x3_max` |
| `xStart3` | Posição do Pistão | Real | mm / mm | 0 | 0 | 2000 | variável `x3_start` |
| `xMax4` | Curso máximo | Real | mm / mm | 200 | 1 | 2000 | variável `x4_max` |
| `xStart4` | Posição do Pistão | Real | mm / mm | 0 | 0 | 2000 | variável `x4_start` |
| `len_damp` | Percurso de amortecimento | Real | mm / mm | 10 | 0 | 100 | variável `len_damp` |
| `m_ext` | Massa em movimento | Real | kg / kg | 0 | 0 | 10000 | variável `m_ext` |
| `alpha` | Ângulo de montagem | Real | deg / deg | 0 | 0 | 360 | variável `alpha` |

- Saídas: `x1` Posição [mm] (diagrama 0); `x2` Posição [mm] (diagrama 2); `x3` Posição [mm] (diagrama 4); `x` Posição [mm] (diagrama 6); `v1` Velocidade [m/s] (diagrama 1); `v2` Velocidade [m/s] (diagrama 3); `v3` Velocidade [m/s] (diagrama 5); `v` Velocidade [m/s] (diagrama 7); `PIC_x1` PIC_x1; `PIC_s1` PIC_s1; `PIC_x2` PIC_x2; `PIC_s2` PIC_x2; `PIC_x3` PIC_x2; `PIC_s3` PIC_x2; `PIC_x4` PIC_x2.

### Atuador de múltiplas posições `Pneu.Actuator.MPositionCylinder5x`

- nome em inglês: Multiposition cylinder; domínios: pneumático.
- Conectores: `P1` (rótulo 1), `P2` (rótulo 2), `P3` (rótulo 3), `P4` (rótulo 4), `P5` (rótulo 5), `P6` (rótulo 6), `M` (rótulo 7).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `F_Extern` | Força externa | Real | N / N | 0 | -10000 | 10000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `F_ext` |
| `d_piston` | Diâmetro do pistão | Real | mm / cm | 25 | 1 | 1000 | variável `d1` |
| `d_rod` | Diâmetro da haste | Real | mm / cm | 10 | 1 | 1000 | variável `d2` |
| `xMax1` | Curso máximo | Real | mm / mm | 50 | 1 | 2000 | variável `x1_max` |
| `xStart1` | Posição do Pistão | Real | mm / mm | 0 | 0 | 2000 | variável `x1_start` |
| `xMax2` | Curso máximo | Real | mm / mm | 100 | 1 | 2000 | variável `x2_max` |
| `xStart2` | Posição do Pistão | Real | mm / mm | 0 | 0 | 2000 | variável `x2_start` |
| `xMax3` | Curso máximo | Real | mm / mm | 150 | 1 | 2000 | variável `x3_max` |
| `xStart3` | Posição do Pistão | Real | mm / mm | 0 | 0 | 2000 | variável `x3_start` |
| `xMax4` | Curso máximo | Real | mm / mm | 200 | 1 | 2000 | variável `x4_max` |
| `xStart4` | Posição do Pistão | Real | mm / mm | 0 | 0 | 2000 | variável `x4_start` |
| `xMax5` | Curso máximo | Real | mm / mm | 300 | 1 | 2000 | variável `x5_max` |
| `xStart5` | Posição do Pistão | Real | mm / mm | 0 | 0 | 2000 | variável `x5_start` |
| `len_damp` | Percurso de amortecimento | Real | mm / mm | 10 | 0 | 100 | variável `len_damp` |
| `m_ext` | Massa em movimento | Real | kg / kg | 0 | 0 | 10000 | variável `m_ext` |
| `alpha` | Ângulo de montagem | Real | deg / deg | 0 | 0 | 360 | variável `alpha` |

- Saídas: `x1` Posição [mm] (diagrama 0); `x2` Posição [mm] (diagrama 2); `x3` Posição [mm] (diagrama 4); `x4` Posição [mm] (diagrama 6); `x` Posição [mm] (diagrama 8); `v1` Velocidade [m/s] (diagrama 1); `v2` Velocidade [m/s] (diagrama 3); `v3` Velocidade [m/s] (diagrama 5); `v4` Velocidade [m/s] (diagrama 7); `v` Velocidade [m/s] (diagrama 9); `PIC_x1` PIC_x1; `PIC_s1` PIC_s1; `PIC_x2` PIC_x2; `PIC_s2` PIC_x2; `PIC_x3` PIC_x2; `PIC_s3` PIC_x2; `PIC_x4` PIC_x2; `PIC_s4` PIC_x2; `PIC_x5` PIC_x2.

### Atuador de múltiplas posições `Pneu.Actuator.MultiPositionCylinder`

- nome em inglês: Multiple position cylinder, double-acting; domínios: pneumático.
- Símbolos da biblioteca: Atuador de múltiplas posições (Pneumatic / Actuators).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3), `M` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `F_Extern` | Força externa | Real | N / N | 0 | -10000 | 10000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `F` |
| `xMax` | Curso total | Real | mm / mm | 200 | 1 | 2000 | variável `x2_max` |
| `xMax2` |  | Real | mm / mm | 100 | 1 | 1000 |  |
| `xStart` | Posição do Pistão | Real | mm / mm | 0 | 0 | 2000 | variável `x2_start` |
| `xStart1` | Posição intermediária | Real | mm / mm | 0 | 0 | 1000 | variável `x1_start` |
| `d_piston` | Diâmetro do pistão | Real | mm / cm | 20 | 1 | 1000 | variável `d1` |
| `d_rod` | Diâmetro da haste | Real | mm / cm | 8 | 1 | 1000 | variável `d2` |

- Saídas: `x1` PhysicalPosition 1 [mm] (diagrama 0); `v1` PhysicalVelocity 1 [m/s] (diagrama 1); `x` PhysicalPosition 2 [mm] (diagrama 2); `v` PhysicalVelocity 2 [m/s] (diagrama 3); `PIC_x1`; `PIC_x`.
- Som ao mudar `x,x1`: cylinder.wav.

### MultiPositionCylinderFS4 `Pneu.Actuator.MultiPositionCylinderFS4`

- domínios: pneumático.
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3), `M` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `F_Extern` | Força externa | Real | N / N | 0 | -10000 | 10000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `F` |
| `xMax` | Curso total | Real | mm / mm | 200 | 1 | 2000 | variável `x2_max` |
| `xMax2` |  | Real | mm / mm | 100 | 1 | 1000 |  |
| `xStart` | Posição do Pistão | Real | mm / mm | 0 | 0 | 2000 | variável `x2_start` |
| `xStart1` | Posição intermediária | Real | mm / mm | 0 | 0 | 1000 | variável `x1_start` |
| `A_piston` | Área do êmbolo | Real | cm2 / cm2 | 3.14 | 0.25 | 810 | variável `A1` |
| `A_ring` | Área do anel | Real | cm2 / cm2 | 2.64 | 0.1 | 750 | variável `A2` |

- Saídas: `x1` PhysicalPosition 1 [mm] (diagrama 0); `v1` PhysicalVelocity 1 [m/s] (diagrama 1); `x` PhysicalPosition 2 [mm] (diagrama 2); `v` PhysicalVelocity 2 [m/s] (diagrama 3); `PIC_x1`; `PIC_x`.
- Som ao mudar `x,x1`: cylinder.wav.

### Motor pneumático `Pneu.Actuator.RotaryMotor`

- nome em inglês: Air motor; domínios: pneumático.
- Símbolos da biblioteca: Motor pneumático (Pneumatic / Actuators).
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `M_ext` | Torque externo | Real | N.m / N.m | 0 | -1000 | 1000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `T_ext` |
| `displacement` | Deslocamento | Real | l / l | 0.1 | 0.001 | 5 | variável `V` |
| `f` | Atrito | Real | N.m.s/rad / N.m.s/rad | 3 | 0.001 | 100 | variável `f` |
| `I` | Momento de inércia | Real | kg.m2 / kg.m2 | 0.0001 | 0.0001 | 10 | variável `J` |

- Saídas: `rpm` Rotação [1/min] (diagrama 0).

### Motor pneumático `Pneu.Actuator.RotaryMotorFS4`

- nome em inglês: Air motor; domínios: pneumático.
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `M_ext` | Torque externo | Real | N.m / N.m | 0 | -1000 | 1000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `T_ext` |
| `displacement` | Deslocamento | Real | l / l | 0.008 | 0.001 | 5 | variável `V` |
| `f` | Atrito | Real | N.m.s/rad / N.m.s/rad | 0.0108 | 0.001 | 100 | variável `f` |
| `I` | Momento de inércia | Real | kg.m2 / kg.m2 | 0.0001 | 0.0001 | 10 | variável `J` |
| `picture` |  | String |  | par2.pic |  |  | parâmetro de simulação; só edição |

- Saídas: `rpm` Rotação [1/min] (diagrama 0).

### Atuador semi-rotativo `Pneu.Actuator.SemiRotaryMotor`

- nome em inglês: Semi-rotary actuator; domínios: pneumático.
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `S1` (rótulo 3), `S2` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `M_ext` | Torque externo | Real | N.m / N.m | 0 | -1000 | 1000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `T_ext` |
| `xMax` | PhysicalRotationAngle (max) | Real | deg / deg | 180 | 1 | 360 | variável `x_max` |
| `xStart` | Posição Inicial | Real | deg / deg | 0 | 0 | 360 | variável `x_start` |
| `vol` | Deslocamento | Real | l / l | 0.1 | 0.01 | 1000 | variável `V` |
| `f` | Atrito | Real | N.m.s/rad / N.m.s/rad | 0.1 | 0.01 | 100 | variável `f` |
| `I` | Momento de inércia | Real | kg.m2 / kg.m2 | 0.0001 | 1e-005 | 1 | variável `J` |
| `x11` |  | Real | deg / deg | 0 |  |  |  |
| `x12` |  | Real | deg / deg | 0 |  |  |  |
| `x21` |  | Real | deg / deg | 180 |  |  |  |
| `x22` |  | Real | deg / deg | 180 |  |  |  |
| `label1` |  | String |  |  |  |  |  |
| `label2` |  | String |  |  |  |  |  |
| `picture` |  | String |  | par1.pic |  |  | parâmetro de simulação; só edição |

- Saídas: `PIC_x`; `x` Ângulo de rotação [deg] (diagrama 0).

### Atuador semi-rotativo `Pneu.Actuator.SemiRotaryMotor2`

- nome em inglês: Semi-rotary actuator; domínios: pneumático.
- Símbolos da biblioteca: Atuador semi-rotativo (Pneumatic / Actuators).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `S1` (rótulo 3), `S2` (rótulo 4), `S3` (rótulo 5).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `M_ext` | Torque externo | Real | N.m / N.m | 0 | -1000 | 1000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `T_ext` |
| `xMax` | PhysicalRotationAngle (max) | Real | deg / deg | 180 | 1 | 360 | variável `x_max` |
| `xStart` | Posição Inicial | Real | deg / deg | 0 | 0 | 360 | variável `x_start` |
| `M_6bar` | PhysicalTorque (6 bar) | Real | N.m / N.m | 2 | 0.01 | 1000 | variável `T_6bar` |
| `f` | Atrito | Real | N.m.s/rad / N.m.s/rad | 0.1 | 0.01 | 100 | avançado; variável `f` |
| `I` | Momento de inércia | Real | kg.m2 / kg.m2 | 0.0001 | 1e-005 | 1 | variável `J` |
| `axisOrientation` | Eixo de rotação | Orientation |  | Horizontal |  |  |  |
| `massPosition` | Posição | Orientation |  | Left |  |  |  |
| `m_ext` | Massa em movimento | Real | kg / kg | 0 | 0 | 10000 | variável `m` |
| `r` | Distância para o eixo de rotação | Real | mm / mm | 10 | 1 | 10000 | variável `e` |
| `x11` |  | Real | deg / deg | 0 |  |  |  |
| `x12` |  | Real | deg / deg | 0 |  |  |  |
| `x21` |  | Real | deg / deg | 180 |  |  |  |
| `x22` |  | Real | deg / deg | 180 |  |  |  |
| `x31` |  | Real | deg / deg | -1 |  |  |  |
| `x32` |  | Real | deg / deg | -1 |  |  |  |
| `label1` |  | String |  |  |  |  |  |
| `label2` |  | String |  |  |  |  |  |
| `label3` |  | String |  |  |  |  |  |

- Saídas: `PIC_x`; `x` Ângulo de rotação [deg] (diagrama 0).

### TelescopicCylinder2Stages `Pneu.Actuator.TelescopicCylinder2Stages`

- Conectores: `A` (rótulo 1), `B` (rótulo 2), `M` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `F_Extern` | Força externa | Real | N / N | 0 | -1000000 | 1000000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `F_ext` |
| `d_piston1` | Diâmetro do pistão | Real | mm / cm | 45 | 1 | 1000 | variável `d_p_1` |
| `d_rod1` | Diâmetro da haste | Real | mm / cm | 32 | 1 | 1000 | variável `d_r_1` |
| `d_piston2` | Diâmetro do pistão | Real | mm / cm | 28 | 1 | 1000 | variável `d_p_2` |
| `d_rod2` | Diâmetro da haste | Real | mm / cm | 15 | 1 | 1000 | variável `d_r_2` |
| `xMax1` | Curso máximo | Real | mm / mm | 300 | 1 | 2000 | variável `x1_max` |
| `xStart1` | Posição do Pistão | Real | mm / mm | 0 | 0 | 2000 | variável `x1_start` |
| `xStart2` | Posição do Pistão | Real | mm / mm | 0 | 0 | 2000 | variável `x2_start` |
| `m_ext` | Massa em movimento | Real | kg / kg | 0 | 0 | 10000 | variável `m_ext` |
| `alpha` | Ângulo de montagem | Real | deg / deg | 0 | 0 | 360 | variável `alpha` |
| `p0` | Pressão nominal | Real | bar / bar | 100 | 1 | 400 | avançado; variável `p0` |
| `v0` | PhysicalVelocity @ p0 | Real | m/s / m/s | 0.25 | 0.01 | 10 | avançado; variável `v0` |
| `eta0` | Efficiency @ (p0, v0) | Real |  | 0.95 | 0.1 | 0.999 | avançado; variável `eta0` |

- Saídas: `x1` Posição [mm] (diagrama 0); `x2` Posição [mm] (diagrama 1); `x` Posição [mm] (diagrama 2); `v1` Velocidade [m/s] (diagrama 3); `v2` Velocidade [m/s] (diagrama 4); `v` Velocidade [m/s] (diagrama 5); `PIC_x1`; `PIC_x2`.

### TelescopicCylinder2Stages `Pneu.Actuator.TelescopicCylinder2Stages`

- Conectores: `A` (rótulo 1), `B` (rótulo 2), `M` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `F_Extern` | Força externa | Real | N / N | 0 | -10000 | 10000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `F_ext` |
| `d_piston1` | Diâmetro do pistão | Real | mm / cm | 25 | 1 | 1000 | variável `d_p_1` |
| `d_rod1` | Diâmetro da haste | Real | mm / cm | 20 | 1 | 1000 | variável `d_r_1` |
| `d_piston2` | Diâmetro do pistão | Real | mm / cm | 18 | 1 | 1000 | variável `d_p_2` |
| `d_rod2` | Diâmetro da haste | Real | mm / cm | 8 | 1 | 1000 | variável `d_r_2` |
| `xMax1` | Curso máximo | Real | mm / mm | 300 | 1 | 2000 | variável `x1_max` |
| `xStart1` | Posição do Pistão | Real | mm / mm | 0 | 0 | 2000 | variável `x1_start` |
| `xMax2` | Curso máximo | Real | mm / mm | 200 | 1 | 2000 | variável `x2_max` |
| `xStart2` | Posição do Pistão | Real | mm / mm | 0 | 0 | 2000 | variável `x2_start` |
| `m_ext` | Massa em movimento | Real | kg / kg | 0 | 0 | 10000 | variável `m_ext` |
| `alpha` | Ângulo de montagem | Real | deg / deg | 0 | 0 | 360 | variável `alpha` |

- Saídas: `x1` Posição [mm] (diagrama 0); `x2` Posição [mm] (diagrama 1); `x` Posição [mm] (diagrama 2); `v1` Velocidade [m/s] (diagrama 3); `v2` Velocidade [m/s] (diagrama 4); `v` Velocidade [m/s] (diagrama 5); `PIC_x1`; `PIC_x2`.

### Válvula direcional 8/n vias `Pneu.DirectionalValve.EightPins`

- nome em inglês: 8/n-way directional valve; domínios: pneumático.
- Símbolos da biblioteca: Válvula direcional 8/n vias (Pneumatic / Directional valves / Configurable).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3), `C4` (rótulo 4), `C5` (rótulo 5), `C6` (rótulo 6), `C7` (rótulo 7), `C8` (rótulo 8), `PL` (rótulo 9), `PR` (rótulo 10), `EL` (rótulo 11), `ER` (rótulo 12), `ML` (rótulo 13), `MR` (rótulo 14), `SEL` (rótulo 15), `SER` (rótulo 16), `PLE` (rótulo 17), `PRE` (rótulo 18).
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Atuador bloqueado.

### Válvula 5/n vias `Pneu.DirectionalValve.FivePins`

- nome em inglês: 5/n Way Valve; domínios: pneumático; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: Válvula 5/n vias (Pneumatic / Directional valves / Configurable); Válvula de 5/2 vias, com chave seletora (Pneumatic / Directional valves / Mechanically operated); Válvula de 5/2 vias, acionamento pneumático (Pneumatic / Directional valves / Pneumatically operated); Válvula duplo solenoide de 5/2 vias, acionamento pneumático (Pneumatic / Directional valves / Pneumatically operated); Válvula pneumática de 5/3 vias, posição intermediária fechada (Pneumatic / Directional valves / Pneumatically operated); Válvula solenoide de 5/2 vias (Pneumatic / Directional valves / Solenoid operated); Válvula duplo solenoide de 5/2 vias (Pneumatic / Directional valves / Solenoid operated); Válvula solenóide de 5/3 vias, posição central fechada (Pneumatic / Directional valves / Solenoid operated).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3), `C4` (rótulo 4), `C5` (rótulo 5), `PL` (rótulo 6), `PR` (rótulo 7), `EL` (rótulo 8), `ER` (rótulo 9), `ML` (rótulo 10), `MR` (rótulo 11), `SEL` (rótulo 12), `SER` (rótulo 13), `PLE` (rótulo 14), `PRE` (rótulo 15).
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Atuador bloqueado; 2 = Pressurizado em posição intermediária.

### Válvula 4/n vias `Pneu.DirectionalValve.FourPins`

- nome em inglês: 4/n Way Valve; domínios: pneumático; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: Válvula 4/n vias (Pneumatic / Directional valves / Configurable).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3), `C4` (rótulo 4), `PL` (rótulo 5), `PR` (rótulo 6), `EL` (rótulo 7), `ER` (rótulo 8), `ML` (rótulo 9), `MR` (rótulo 10), `SEL` (rótulo 11), `SER` (rótulo 12), `PLE` (rótulo 13), `PRE` (rótulo 14).
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Atuador bloqueado.

### Válvula direcional 6/n vias `Pneu.DirectionalValve.SixPins`

- nome em inglês: 6/n-way directional valve; domínios: pneumático.
- Símbolos da biblioteca: Válvula direcional 6/n vias (Pneumatic / Directional valves / Configurable).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3), `C4` (rótulo 4), `C5` (rótulo 5), `C6` (rótulo 6), `PL` (rótulo 7), `PR` (rótulo 8), `EL` (rótulo 9), `ER` (rótulo 10), `ML` (rótulo 11), `MR` (rótulo 12), `SEL` (rótulo 13), `SER` (rótulo 14), `PLE` (rótulo 15), `PRE` (rótulo 16).
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Atuador bloqueado.

### Vávula 3/n vias `Pneu.DirectionalValve.ThreePins`

- nome em inglês: 3/n Way Valve; domínios: pneumático; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: Vávula 3/n vias (Pneumatic / Directional valves / Configurable); Válvula de 3/2 vias acionada por botão pulsador, normalmente fechada (Pneumatic / Directional valves / Mechanically operated); Válvula de 3/2 vias com chave seletora ou botão de emergência (Pneumatic / Directional valves / Mechanically operated); Válvula de 3/2 vias acionada por botão pulsador, normalmente aberta (Pneumatic / Directional valves / Mechanically operated); Válvula de 3/2 vias com botão cogumelo (Pneumatic / Directional valves / Mechanically operated); Válvula de rolete de 3/2 vias, normalmente fechada (Pneumatic / Directional valves / Mechanically operated); Válvula de rolete de 3/2 vias, normalmente fechada (Pneumatic / Directional valves / Mechanically operated); Válvula de rolete escamoteável de 3/2 vias, normalmente fechada (Pneumatic / Directional valves / Mechanically operated); Sensor de proximidade pneumático, operado por solenoide (Pneumatic / Directional valves / Mechanically operated); Válvula pressurizadora (Pneumatic / Directional valves / Mechanically operated); Válvula de 3/2 vias, acionamento pneumático, normalmente fechada (Pneumatic / Directional valves / Pneumatically operated); Válvula de 3/2 vias, acionamento pneumático, normalmente aberta (Pneumatic / Directional valves / Pneumatically operated); Válvula duplo solenoide de 3/2 vias, acionamento pneumático (Pneumatic / Directional valves / Pneumatically operated); Válvula solenoide de 3/2 vias, normalmente fechada (Pneumatic / Directional valves / Solenoid operated); Válvula solenoide de 3/2 vias, normalmente aberta (Pneumatic / Directional valves / Solenoid operated).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3), `PL` (rótulo 4), `PR` (rótulo 5), `EL` (rótulo 6), `ER` (rótulo 7), `ML` (rótulo 8), `MR` (rótulo 9), `SEL` (rótulo 10), `SER` (rótulo 11), `PLE` (rótulo 12), `PRE` (rótulo 13).
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Atuador bloqueado; 2 = Vazamento entre 1 e 3.
- Parâmetros de falha: `qNN_23_err` Vazão nominal padrão [l/min] padrão 1000, faixa 0 a 5000.

### Válvula 2/n vias `Pneu.DirectionalValve.TwoPins`

- nome em inglês: 2/n Way Valve; domínios: pneumático.
- Símbolos da biblioteca: Válvula 2/n vias (Pneumatic / Directional valves / Configurable).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `PL` (rótulo 3), `PR` (rótulo 4), `EL` (rótulo 5), `ER` (rótulo 6), `ML` (rótulo 7), `MR` (rótulo 8), `SEL` (rótulo 9), `SER` (rótulo 10).
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Atuador bloqueado.

### Válvula solenoide para terminal de válvulas `Pneu.DirectionalValveNC.SolenoidValve_…`

- O identificador completo da classe contém um código de produto ou o nome do programa de referência, aqui trocado por reticências; o importador deve reconhecer a classe pelas partes mostradas.
- domínios: pneumático.
- Símbolos da biblioteca: Válvula solenoide para terminal de válvulas (Pneumatic / Directional valves / Solenoid operated).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3), `C4` (rótulo 4), `C5` (rótulo 5), `C14` (rótulo 6), `E` (rótulo 7), `S` (rótulo 8).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 550 | 0.1 | 5000 | variável `q0` |
| `vMin` | Tensão mínima | Real | V / V | 20 | 0.1 | 300 | avançado; variável `U_min` |
| `onDelay` | Tempo de ajuste | Real | s / s | 0.012 | 1e-4 | 10 | avançado; variável `t_on` |
| `offDelay` | Tempo de reajuste | Real | s / s | 0.038 | 1e-4 | 10 | avançado; variável `t_off` |

- Saídas: `PIC_x`.
- Som ao mudar `PIC_x`: valve.wav.

### Válvula 3/2 vias `Pneu.DirectionalValveNC.ThreeTwo01`

- nome em inglês: 3/2-way valve; domínios: pneumático.
- Símbolos da biblioteca: Válvula 3/2 vias (Pneumatic / Directional valves / Mechanically operated).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `posNo` |  | Integer |  | 1 | 1 | 2 | parâmetro de simulação; entrada externa |
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 500 | 0.1 | 5000 | variável `q0` |

- Saídas: `PIC_x`.
- Sons (disparados pelas regras de animação da classe): valve.wav, valve.wav.

### Válvula 3/2 vias `Pneu.DirectionalValveNC.ThreeTwo02`

- nome em inglês: 3/2-way valve; domínios: pneumático.
- Símbolos da biblioteca: Válvula 3/2 vias (Pneumatic / Directional valves / Mechanically operated).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `posNo` |  | Integer |  | 2 | 1 | 2 | parâmetro de simulação; entrada externa |
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 500 | 0.1 | 5000 | variável `q0` |

- Saídas: `PIC_x`.
- Sons (disparados pelas regras de animação da classe): valve.wav, valve.wav.

### Estrangulamento `Pneu.FlowValve.Nozzle01`

- nome em inglês: Nozzle; domínios: pneumático.
- Símbolos da biblioteca: Estrangulamento (Pneumatic / Flow control valves/Shutoff valves).
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 100 | 0.1 | 5000 | variável `q0` |

### Placa Orifício `Pneu.FlowValve.Nozzle02`

- nome em inglês: Orifice; domínios: pneumático.
- Símbolos da biblioteca: Placa Orifício (Pneumatic / Flow control valves/Shutoff valves).
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 100 | 0.1 | 5000 | variável `q0` |

### Válvula reguladora de fluxo `Pneu.FlowValve.NozzleVariable01`

- nome em inglês: Throttle valve; domínios: pneumático; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: Válvula reguladora de fluxo (Pneumatic / Flow control valves/Shutoff valves).
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `level` | Nível de abertura | Real | % | 100 | 0 | 100 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `level` |
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 100 | 0.1 | 5000 | variável `q0` |

### Placa de orifício variável `Pneu.FlowValve.NozzleVariable02`

- nome em inglês: Variable orifice; domínios: pneumático.
- Símbolos da biblioteca: Placa de orifício variável (Pneumatic / Flow control valves/Shutoff valves).
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `level` | Nível de abertura | Real | % | 100 | 0 | 100 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `level` |
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 100 | 0.1 | 5000 | variável `q0` |

### Válvula reguladora de fluxo unidirecional `Pneu.FlowValve.ThrottleCheckValve`

- nome em inglês: Throttle check valve; domínios: pneumático; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: Válvula reguladora de fluxo unidirecional (Pneumatic / Flow control valves/Shutoff valves).
- Conectores: `B` (rótulo 1), `A` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `level` | Nível de abertura | Real | % | 100 | 0 | 100 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `level` |
| `qNN_n` | Vazão nominal padrão | Real | l/min / l/min | 85 | 0.1 | 5000 | variável `q0_1` |
| `qNN_cv` | Vazão nominal padrão | Real | l/min / l/min | 110 | 0.1 | 5000 | variável `q0_2` |

- Saídas: `PIC_x`.
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Válvula de retenção sempre fechada; 2 = Válvula de retenção sempre aberta.

### Válvula reguladora de fluxo unidirecional `Pneu.FlowValve.ThrottleCheckValve`

- nome em inglês: Throttle check valve; domínios: pneumático.
- Símbolos da biblioteca: Válvula reguladora de fluxo unidirecional (Pneumatic / Flow control valves/Shutoff valves).

### Válvula reguladora de fluxo unidirecional `Pneu.FlowValve.ThrottleCheckValve`

- nome em inglês: Throttle check valve; domínios: pneumático.
- Símbolos da biblioteca: Válvula reguladora de fluxo unidirecional (Pneumatic / Flow control valves/Shutoff valves).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | pvs4.pic |  |  | parâmetro de simulação; só edição |

### Válvula reguladora de fluxo unidirecional `Pneu.FlowValve.ThrottleCheckValve`

- nome em inglês: Throttle check valve; domínios: pneumático.
- Símbolos da biblioteca: Válvula reguladora de fluxo unidirecional (Pneumatic / Flow control valves/Shutoff valves).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | pvs4.pic |  |  | parâmetro de simulação; só edição |

### Válvula reguladora de fluxo unidirecional, x2 `Pneu.FlowValve.TwoThrottleCheckValves`

- nome em inglês: Throttle check valve, x2; domínios: pneumático.
- Símbolos da biblioteca: Válvula reguladora de fluxo unidirecional, x2 (Pneumatic / Flow control valves/Shutoff valves).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `level1` | Nível de abertura | Real | % | 100 | 0 | 100 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `level1` |
| `level2` | Nível de abertura | Real | % | 100 | 0 | 100 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `level2` |
| `qNN_n1` | Vazão nominal padrão | Real | l/min / l/min | 85 | 0.1 | 5000 | variável `q0_tv1` |
| `qNN_cv1` | Vazão nominal padrão | Real | l/min / l/min | 110 | 0.1 | 5000 | variável `q0_cv1` |
| `qNN_n2` | Vazão nominal padrão | Real | l/min / l/min | 85 | 0.1 | 5000 | variável `q0_tv2` |
| `qNN_cv2` | Vazão nominal padrão | Real | l/min / l/min | 110 | 0.1 | 5000 | variável `q0_cv2` |

- Saídas: `PIC_x1`; `PIC_x2`.

### Conexão T pneumática `Pneu.Interface.MultiPin`

- nome em inglês: Pneumatic T-connection; domínios: pneumático; disponível no perfil de mecatrônica básica.
- Conectores: `A` (rótulo 1), `A` (rótulo 2), `A` (rótulo 3), `A` (rótulo 4).

### Conexão T pneumática `Pneu.Interface.MultiPin`

- nome em inglês: Pneumatic T-connection; domínios: pneumático.
- Conectores: `A` (rótulo 1), `A` (rótulo 2), `A` (rótulo 3), `A` (rótulo 4).

### End plate, left `Pneu.….…_EP_L`

- domínios: pneumático.
- Símbolos da biblioteca: End plate, left (Pneumatic / Valve groups).
- Conectores: `C35L` (rótulo 1), `C35R` (rótulo 2), `C8R` (rótulo 3), `C1214R` (rótulo 4), `C1` (rótulo 5), `C1R` (rótulo 6).

### End plate, right `Pneu.….…_EP_R`

- domínios: pneumático.
- Símbolos da biblioteca: End plate, right (Pneumatic / Valve groups).
- Conectores: `C35L` (rótulo 1), `C35R` (rótulo 2), `C8L` (rótulo 3), `C1214L` (rótulo 4), `C1L` (rótulo 5), `C1` (rótulo 6).

### PneumaticValveDisk J `Pneu.….…_J`

- domínios: pneumático.
- Símbolos da biblioteca: PneumaticValveDisk J (Pneumatic / Valve groups).
- Conectores: `C2` (rótulo 1), `C4` (rótulo 2), `C35L` (rótulo 3), `C35R` (rótulo 4), `C8L` (rótulo 5), `C8R` (rótulo 6), `C1214L` (rótulo 7), `C1214R` (rótulo 8), `C1L` (rótulo 9), `C1R` (rótulo 10), `EL` (rótulo 11), `ER` (rótulo 12).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `posNoWanted` |  | Integer |  | 0 | 0 | 1 | parâmetro de simulação; entrada externa |
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 360 | 0.1 | 5000 | variável `q0` |
| `vMin` | Tensão mínima | Real | V / V | 20 | 0.1 | 300 | avançado; variável `U_min` |
| `onDelay` | Tempo de ajuste | Real | s / s | 0.012 | 1e-4 | 10 | avançado; variável `t_on` |
| `offDelay` | Tempo de reajuste | Real | s / s | 0.038 | 1e-4 | 10 | avançado; variável `t_off` |

- Saídas: `posNo` Posição (diagrama 0); `PIC_x`.
- Som ao mudar `PIC_x`: valve.wav.

### PneumaticValveDisk M `Pneu.….…_M`

- domínios: pneumático.
- Símbolos da biblioteca: PneumaticValveDisk M (Pneumatic / Valve groups).
- Conectores: `C2` (rótulo 1), `C4` (rótulo 2), `C35L` (rótulo 3), `C35R` (rótulo 4), `C8L` (rótulo 5), `C8R` (rótulo 6), `C1214L` (rótulo 7), `C1214R` (rótulo 8), `C1L` (rótulo 9), `C1R` (rótulo 10), `E` (rótulo 11).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `posNoWanted` |  | Integer |  | 0 | 0 | 1 | parâmetro de simulação; entrada externa |
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 360 | 0.1 | 5000 | variável `q0` |
| `vMin` | Tensão mínima | Real | V / V | 20 | 0.1 | 300 | avançado; variável `U_min` |
| `onDelay` | Tempo de ajuste | Real | s / s | 0.012 | 1e-4 | 10 | avançado; variável `t_on` |
| `offDelay` | Tempo de reajuste | Real | s / s | 0.038 | 1e-4 | 10 | avançado; variável `t_off` |

- Saídas: `posNo` Posição (diagrama 0); `PIC_x`.
- Som ao mudar `PIC_x`: valve.wav.

### Válvula compensadora de pressão NA `Pneu.PressureValve.PressureCompensatorCloser01`

- nome em inglês: Closing pressure compensator; domínios: pneumático.
- Símbolos da biblioteca: Válvula compensadora de pressão NA (Pneumatic / Pressure control valves).
- Conectores: `B` (rótulo 1), `A` (rótulo 2), `X` (rótulo 3), `XS` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0` | Pressão nominal | Real | MPa / bar | 0.4 | 0 | 2 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 0.05 | 0.01 | 1 | avançado; variável `dp` |
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 300 | 0.1 | 5000 | variável `q0` |

- Saídas: `PIC_x`.

### Válvula compensadora de pressão NA `Pneu.PressureValve.PressureCompensatorCloser01`

- nome em inglês: Closing pressure compensator; domínios: pneumático.
- Símbolos da biblioteca: Válvula compensadora de pressão NA (Pneumatic / Pressure control valves).

### Válvula compensadora de pressão variável NA `Pneu.PressureValve.PressureCompensatorCloser02`

- nome em inglês: Variable closing pressure compensator; domínios: pneumático.
- Símbolos da biblioteca: Válvula compensadora de pressão variável NA (Pneumatic / Pressure control valves).
- Conectores: `B` (rótulo 1), `A` (rótulo 2), `X` (rótulo 3), `XS` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0` | Pressão nominal | Real | MPa / bar | 0.4 | 0 | 2 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 0.05 | 0.01 | 1 | avançado; variável `dp` |
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 300 | 0.1 | 5000 | variável `q0` |

- Saídas: `PIC_x`.

### Válvula compensadora de pressão variável NA `Pneu.PressureValve.PressureCompensatorCloser02`

- nome em inglês: Variable closing pressure compensator; domínios: pneumático.
- Símbolos da biblioteca: Válvula compensadora de pressão variável NA (Pneumatic / Pressure control valves).

### Válvula compensadora de pressão NF `Pneu.PressureValve.PressureCompensatorOpener01`

- nome em inglês: Opening pressure compensator; domínios: pneumático.
- Símbolos da biblioteca: Válvula compensadora de pressão NF (Pneumatic / Pressure control valves).
- Conectores: `B` (rótulo 1), `A` (rótulo 2), `X` (rótulo 3), `XS` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0` | Pressão nominal | Real | MPa / bar | 0.4 | 0 | 2 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 0.05 | 0.01 | 1 | avançado; variável `dp` |
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 300 | 0.1 | 5000 | variável `q0` |

- Saídas: `PIC_x`.

### Válvula compensadora de pressão NF `Pneu.PressureValve.PressureCompensatorOpener01`

- nome em inglês: Opening pressure compensator; domínios: pneumático.
- Símbolos da biblioteca: Válvula compensadora de pressão NF (Pneumatic / Pressure control valves).

### Válvula compensadora de pressão variável NF `Pneu.PressureValve.PressureCompensatorOpener02`

- nome em inglês: Variable opening pressure compensator; domínios: pneumático.
- Símbolos da biblioteca: Válvula compensadora de pressão variável NF (Pneumatic / Pressure control valves).
- Conectores: `B` (rótulo 1), `A` (rótulo 2), `X` (rótulo 3), `XS` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0` | Pressão nominal | Real | MPa / bar | 0.4 | 0 | 2 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 0.05 | 0.01 | 1 | avançado; variável `dp` |
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 300 | 0.1 | 5000 | variável `q0` |

- Saídas: `PIC_x`.

### Válvula compensadora de pressão variável NF `Pneu.PressureValve.PressureCompensatorOpener02`

- nome em inglês: Variable opening pressure compensator; domínios: pneumático.
- Símbolos da biblioteca: Válvula compensadora de pressão variável NF (Pneumatic / Pressure control valves).

### Válvula redutora de pressão `Pneu.PressureValve.PressureReducingValve01`

- nome em inglês: Pressure reducing valve; domínios: pneumático.
- Símbolos da biblioteca: Válvula redutora de pressão (Pneumatic / Pressure control valves).
- Conectores: `B` (rótulo 1), `A` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0` | Pressão nominal | Real | MPa / bar | 0.4 | 0 | 2 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `dp1` | Faixa de regulagem de pressão | Real | MPa / bar | 0.05 | 0.01 | 1 | avançado; variável `dp1` |
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 300 | 0.1 | 5000 | variável `q0` |

- Saídas: `PIC_x`.

### Válvula redutora de pressão `Pneu.PressureValve.PressureReducingValve01`

- nome em inglês: Pressure reducing valve; domínios: pneumático.
- Símbolos da biblioteca: Válvula redutora de pressão (Pneumatic / Pressure control valves).

### Válvula redutora de pressão variável `Pneu.PressureValve.PressureReducingValve02`

- nome em inglês: Variable pressure reducing valve; domínios: pneumático.
- Símbolos da biblioteca: Válvula redutora de pressão variável (Pneumatic / Pressure control valves).
- Conectores: `B` (rótulo 1), `A` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0` | Pressão nominal | Real | MPa / bar | 0.4 | 0 | 2 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `dp1` | Faixa de regulagem de pressão | Real | MPa / bar | 0.05 | 0.01 | 1 | avançado; variável `dp1` |
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 300 | 0.1 | 5000 | variável `q0` |

- Saídas: `PIC_x`.

### Válvula redutora de pressão variável `Pneu.PressureValve.PressureReducingValve02`

- nome em inglês: Variable pressure reducing valve; domínios: pneumático.
- Símbolos da biblioteca: Válvula redutora de pressão variável (Pneumatic / Pressure control valves).

### Válvula reguladora de pressão com manômetro `Pneu.PressureValve.PressureReducingValve03`

- nome em inglês: Pressure control valve with manometer; domínios: pneumático.
- Símbolos da biblioteca: Válvula reguladora de pressão com manômetro (Pneumatic / Pressure control valves).
- Conectores: `B` (rótulo 1), `A` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0` | Pressão nominal | Real | MPa / bar | 0.4 | 0 | 2 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `dp1` | Faixa de regulagem de pressão | Real | MPa / bar | 0.05 | 0.01 | 1 | avançado; variável `dp1` |
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 300 | 0.1 | 5000 | variável `q0` |

- Saídas: `p` Pressão [MPa] (diagrama 0); `PIC_x`.

### Válvula reguladora de pressão com manômetro `Pneu.PressureValve.PressureReducingValve03`

- nome em inglês: Pressure control valve with manometer; domínios: pneumático.
- Símbolos da biblioteca: Válvula reguladora de pressão com manômetro (Pneumatic / Pressure control valves).

### Válvula reguladora de pressão com manômetro `Pneu.PressureValve.PressureReducingValve03`

- nome em inglês: Pressure control valve with manometer; domínios: pneumático.
- Símbolos da biblioteca: Válvula reguladora de pressão com manômetro (Pneumatic / Pressure control valves).
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | prv.pic |  |  | parâmetro de simulação; só edição |

### Válvula reguladora de pressão com manômetro `Pneu.PressureValve.PressureReducingValve03`

- nome em inglês: Pressure control valve with manometer; domínios: pneumático.
- Símbolos da biblioteca: Válvula reguladora de pressão com manômetro (Pneumatic / Pressure control valves).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | pvp1.pic |  |  | parâmetro de simulação; só edição |

### Válvula redutora de pressão `Pneu.PressureValve.PressureRegulator2Way01`

- nome em inglês: Pressure reducing valve; domínios: pneumático.
- Símbolos da biblioteca: Válvula redutora de pressão (Pneumatic / Pressure control valves).
- Conectores: `B` (rótulo 1), `A` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0` | Pressão nominal | Real | MPa / bar | 0.4 | 0 | 2 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 0.05 | 0.01 | 1 | avançado; variável `dp` |
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 300 | 0.1 | 5000 | variável `q0` |

- Saídas: `PIC_x`.

### Válvula redutora de pressão `Pneu.PressureValve.PressureRegulator2Way01`

- nome em inglês: Pressure reducing valve; domínios: pneumático.
- Símbolos da biblioteca: Válvula redutora de pressão (Pneumatic / Pressure control valves).

### Válvula redutora de pressão variável `Pneu.PressureValve.PressureRegulator2Way02`

- nome em inglês: Variable pressure reducing valve; domínios: pneumático.
- Símbolos da biblioteca: Válvula redutora de pressão variável (Pneumatic / Pressure control valves).
- Conectores: `B` (rótulo 1), `A` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0` | Pressão nominal | Real | MPa / bar | 0.4 | 0 | 2 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 0.05 | 0.01 | 1 | avançado; variável `dp` |
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 300 | 0.1 | 5000 | variável `q0` |

- Saídas: `PIC_x`.

### Válvula redutora de pressão variável `Pneu.PressureValve.PressureRegulator2Way02`

- nome em inglês: Variable pressure reducing valve; domínios: pneumático.
- Símbolos da biblioteca: Válvula redutora de pressão variável (Pneumatic / Pressure control valves).

### Válvula de seqüência `Pneu.PressureValve.PressureSequenceValve`

- nome em inglês: Pressure sequence valve; domínios: pneumático; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: Válvula de seqüência (Pneumatic / Valve groups).
- Conectores: `C2` (rótulo 1), `C12` (rótulo 2), `C1` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0` | Pressão de acionamento | Real | bar / bar | 3 | 0 | 20 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 100 | 0.1 | 5000 | variável `q0` |

- Saídas: `PIC_DV_x` Posição (diagrama 0); `PIC_PV_x`.

### Válvula de seqüência `Pneu.PressureValve.PressureSequenceValve`

- nome em inglês: Pressure sequence valve; domínios: pneumático.
- Símbolos da biblioteca: Válvula de seqüência (Pneumatic / Valve groups).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | pvg1.pic |  |  | parâmetro de simulação; só edição |

### Medidor de vazão analógico `Pneu.Proportional.FlowSensor`

- nome em inglês: Analog flow meter; domínios: pneumático.
- Símbolos da biblioteca: Medidor de vazão analógico (Pneumatic / Measuring instruments and sensors).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `X` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `mode` | Direção do fluxo | Integer |  | 1 |  |  |  |
| `q_start` | FluidicFlowRate (min) | Real | l/min / l/min | 0 | -500 | 500 | variável `q1` |
| `q_end` | FluidicFlowRate (max) | Real | l/min / l/min | 1000 | -500 | 500 | variável `q2` |
| `U_start` | ElectricVoltage (q1) | Real | V / V | 0 | -100 | 100 | avançado; variável `U1` |
| `U_end` | ElectricVoltage (q2) | Real | V / V | 10 | -100 | 100 | avançado; variável `U2` |
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 2000 | 0.1 | 5000 | variável `q0_1` |

- Saídas: `q_in` Vazão [l/min] (diagrama 0); `U_out` ElectricVoltage (out) [V] (diagrama 1).

### Válvula direcional proporcional 5/3 vias `Pneu.Proportional.MPYE`

- nome em inglês: Proportional 5/3-way directional valve; domínios: pneumático.
- Símbolos da biblioteca: Válvula direcional proporcional 5/3 vias (Pneumatic / Proportional valves).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3), `C4` (rótulo 4), `C5` (rótulo 5), `S` (rótulo 6).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 773 | 0.1 | 5000 | variável `q0` |

- Saídas: `PIC_DV_x` Posição (diagrama 0); `PIC_DV_xn`; `PIC_DV_xp`.

### Reguladora de pressão proporcional `Pneu.Proportional.PressureRegulator`

- nome em inglês: Proportional pressure regulator; domínios: pneumático.
- Símbolos da biblioteca: Reguladora de pressão proporcional (Pneumatic / Proportional valves).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 850 | 0.1 | 5000 | variável `q0` |
| `U_min` | ElectricVoltage (~AbbreviationMin) | Real | V / V | 0 | 0.1 | 100 | variável `U_min` |
| `U_max` | ElectricVoltage (~AbbreviationMax) | Real | V / V | 10 | 0.1 | 100 | variável `U_max` |
| `p1` | PhysicalNominalPressure (U_min) | Real | bar / bar | 0 | 0 | 20 | variável `p1` |
| `p2` | PhysicalNominalPressure (U_max) | Real | bar / bar | 6 | 0 | 20 | variável `p2` |
| `dp` | Faixa de regulagem de pressão | Real | bar / bar | 0.15 | 0.01 | 10 | avançado; variável `dp` |

- Saídas: `U_in` Tensão [V] (diagrama 0); `p_set` Pressão nominal [bar] (diagrama 1); `PIC_x`.

### Sensor de pressão analógico `Pneu.Proportional.PressureSensor`

- nome em inglês: Analog pressure sensor; domínios: pneumático.
- Símbolos da biblioteca: Sensor de pressão analógico (Pneumatic / Measuring instruments and sensors).
- Conectores: `P` (rótulo 1), `X` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p_start` | Pressão mínima | Real | MPa / bar | 0 | -2 | 2 | avançado; variável `p1` |
| `p_end` | Pressão máxima | Real | MPa / bar | 1 | -2 | 2 | variável `p2` |
| `U_start` | Tensão em p1 | Real | V / V | 0 | -100 | 100 | avançado; variável `U1` |
| `U_end` | Tensão em p2 | Real | V / V | 10 | -100 | 100 | variável `U2` |

- Saídas: `p` Pressão [MPa] (diagrama 0); `U_out` ElectricVoltage (out) [V] (diagrama 1).

### Sensor de pressão analógico `Pneu.Proportional.PressureSensor02`

- nome em inglês: Analog pressure sensor; domínios: pneumático.
- Símbolos da biblioteca: Sensor de pressão analógico (Pneumatic / Measuring instruments and sensors).
- Conectores: `P` (rótulo 1), `X` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p_start` | Pressão mínima | Real | MPa / bar | 0 | -2 | 2 | avançado; variável `p1` |
| `p_end` | Pressão máxima | Real | MPa / bar | 1 | -2 | 2 | variável `p2` |
| `U_start` | Tensão em p1 | Real | V / V | 0 | -100 | 100 | avançado; variável `U1` |
| `U_end` | Tensão em p2 | Real | V / V | 10 | -100 | 100 | variável `U2` |

- Saídas: `p` Pressão [MPa] (diagrama 0); `U_out` ElectricVoltage (out) [V] (diagrama 1).

### Conversor pneumático-elétrico `Pneu.Sensor.DifferentialPressureSwitch`

- nome em inglês: Pneumatic to electric converter; domínios: pneumático.
- Símbolos da biblioteca: Conversor pneumático-elétrico (Pneumatic / Measuring instruments and sensors).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `S` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0` | Pressão de acionamento | Real | MPa / bar | 0.3 | -2 | 2 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `p_hyst` | Histerese | Real | MPa / bar | 0 | 0 | 1 | parâmetro de simulação; entrada externa; variável `HY` |

- Saídas: `mode` Estado (diagrama 0).

### Conversor pneumático-elétrico `Pneu.Sensor.DifferentialPressureSwitchFS4`

- nome em inglês: Pneumatic to electric converter; domínios: pneumático.
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `S` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | pew.pic |  |  | parâmetro de simulação; só edição |
| `p0` | Pressão de acionamento | Real | MPa / bar | 0.3 | -2 | 2 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `p_hyst` | Histerese | Real | MPa / bar | 0 | 0 | 1 | parâmetro de simulação; entrada externa; variável `HY` |

- Saídas: `mode` Estado (diagrama 0).

### Manômetro de pressão diferencial `Pneu.Sensor.DiffManometer`

- nome em inglês: Differential pressure gauge; domínios: pneumático.
- Símbolos da biblioteca: Manômetro de pressão diferencial (Pneumatic / Measuring instruments and sensors).
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

- Saídas: `dp` Pressão diferencial [MPa] (diagrama 0).

### Medidor de vazão `Pneu.Sensor.Flowmeter`

- nome em inglês: Flow meter; domínios: pneumático.
- Símbolos da biblioteca: Medidor de vazão (Pneumatic / Measuring instruments and sensors).
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 2000 | 0.1 | 5000 | variável `q0` |

- Saídas: `m_dot` Vazão [l/min] (diagrama 0); `vol` Fluxo cumulativo [l] (diagrama 1).

### Medidor de vazão `Pneu.Sensor.Flowmeter03`

- nome em inglês: Flow meter; domínios: pneumático.
- Símbolos da biblioteca: Medidor de vazão (Pneumatic / Measuring instruments and sensors).
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 2000 | 0.1 | 5000 | variável `q0` |

- Saídas: `m_dot` Vazão [l/min] (diagrama 0); `vol` Fluxo cumulativo [l] (diagrama 1).

### Sensor de fluxo `Pneu.Sensor.FlowSensor1A2D`

- nome em inglês: Flow sensor; domínios: pneumático.
- Símbolos da biblioteca: Sensor de fluxo (Pneumatic / Measuring instruments and sensors).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `S` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `flowMode` |  | Integer |  | 0 |  |  | parâmetro de simulação |
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 1000 | 0.1 | 5000 | variável `q0` |
| `vMin` | Tensão mínima | Real | V / V | 12 | 1 | 300 | avançado; variável `U_min` |
| `i_idle` | PhysicalIdleCurrent (24 V) | Real | mA / A | 32 | 1 | 10000 | avançado; variável `I_idle` |
| `outputFunctionA` | Função de saída | OutputFunction |  | NormallyOpen |  |  | avançado |
| `switchingFunctionA` | Alterando a função | SwitchingFunction |  | ThresholdValue |  |  | avançado |
| `cumulativeValueA` | Medição de volume | Boolean |  | false |  |  | avançado |
| `qOnA` | SwitchingPoint 1 (~PhysicalFlowRate) | Real | l/min / l/min | 10 | -5000 | 5000 | variável `SP1_q_A` |
| `qOffA` | SwitchingPoint 2 (~PhysicalFlowRate) | Real | l/min / l/min | 20 | -5000 | 5000 | avançado; variável `SP2_q_A` |
| `qHystA` | PhysicalHysteresis (~PhysicalFlowRate) | Real | l/min / l/min | 0 | 0 | 5000 | avançado; variável `HY_q_A` |
| `V_OnA` | SwitchingPoint 1 (~PhysicalVolume) | Real | l / l | 100 | 0 | 100000 | avançado; variável `SP1_V_A` |
| `V_OffA` | SwitchingPoint 2 (~PhysicalVolume) | Real | l / l | 200 | 0 | 100000 | avançado; variável `SP2_V_A` |
| `V_HystA` | PhysicalHysteresis (~PhysicalVolume) | Real | l / l | 0 | 0 | 10000 | avançado; variável `HY_V_A` |
| `outputFunctionB` | Função de saída | OutputFunction |  | NormallyOpen |  |  | avançado |
| `switchingFunctionB` | Alterando a função | SwitchingFunction |  | ThresholdValue |  |  | avançado |
| `cumulativeValueB` | Medição de volume | Boolean |  | false |  |  | avançado |
| `qOnB` | SwitchingPoint 1 (~PhysicalFlowRate) | Real | l/min / l/min | 10 | -5000 | 5000 | variável `SP1_q_B` |
| `qOffB` | SwitchingPoint 2 (~PhysicalFlowRate) | Real | l/min / l/min | 20 | -5000 | 5000 | avançado; variável `SP2_q_B` |
| `qHystB` | PhysicalHysteresis (~PhysicalFlowRate) | Real | l/min / l/min | 0 | 0 | 5000 | avançado; variável `HY_q_B` |
| `V_OnB` | SwitchingPoint 1 (~PhysicalVolume) | Real | l / l | 100 | 0 | 100000 | avançado; variável `SP1_V_B` |
| `V_OffB` | SwitchingPoint 2 (~PhysicalVolume) | Real | l / l | 200 | 0 | 100000 | avançado; variável `SP2_V_B` |
| `V_HystB` | PhysicalHysteresis (~PhysicalVolume) | Real | l / l | 0 | 0 | 10000 | avançado; variável `HY_V_B` |
| `q1` | AbbreviationMin ~PhysicalFlowRate | Real | l/min / l/min | 0 | -5000 | 5000 | variável `q1` |
| `q2` | AbbreviationMax ~PhysicalFlowRate | Real | l/min / l/min | 100 | -5000 | 5000 | variável `q2` |
| `U1` | Tensão AT Q1 | Real | V / V | 0 | -100 | 100 | variável `U1` |
| `U2` | Tensão AT Q2 | Real | V / V | 10 | -100 | 100 | variável `U2` |

- Saídas: `q_in` Vazão [l/min] (diagrama 0); `vol` Fluxo cumulativo [l] (diagrama 1); `modeA` DigitalState (A) (diagrama 2); `modeB` DigitalState (B) (diagrama 3); `U_out` ElectricVoltage (out) [V] (diagrama 4).

### Manômetro `Pneu.Sensor.Manometer`

- nome em inglês: Pressure gauge; domínios: pneumático.
- Símbolos da biblioteca: Manômetro (Pneumatic / Measuring instruments and sensors).
- Conectores: `A` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | pam1.pic,152841.pic |  |  | parâmetro de simulação; só edição |

- Saídas: `p` Pressão [MPa] (diagrama 0).
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Escala linear.
- Parâmetros de falha: `offset_err` Offset [MPa] padrão 0.5, faixa 0 a 100; `slope_err` Redução padrão 1, faixa -10 a 10.

### Indicador de pressão `Pneu.Sensor.PressureIndicator`

- nome em inglês: Pressure indicator; domínios: pneumático.
- Símbolos da biblioteca: Indicador de pressão (Pneumatic / Measuring instruments and sensors).
- Conectores: `A` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0` | Pressão de acionamento | Real | MPa / bar | 0.3 | -0.1 | 2 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `sig_color` | Cor do sinal | Integer |  | 16711680 |  |  | parâmetro de simulação; entrada externa; variável `color` |

- Saídas: `mode` Estado (diagrama 0); `p` Pressão [MPa] (diagrama 1).

### Sensor de pressão com display `Pneu.Sensor.PressureSensor1A1D`

- nome em inglês: Pressure sensor with display; domínios: pneumático.
- Símbolos da biblioteca: Sensor de pressão com display (Pneumatic / Measuring instruments and sensors).
- Conectores: `P` (rótulo 1), `S` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `vMin` | Tensão mínima | Real | V / V | 13 | 1 | 300 | avançado; variável `U_min` |
| `i_idle` | PhysicalIdleCurrent (24 V) | Real | mA / A | 32 | 1 | 10000 | avançado; variável `I_idle` |
| `outputFunction` | Função de saída | OutputFunction |  | NormallyOpen |  |  | avançado |
| `switchingFunction` | Alterando a função | SwitchingFunction |  | ThresholdValue |  |  |  |
| `pOn` | PhysicalSwitchingPressure 1 | Real | MPa / bar | 0.3 | -0.1 | 2 | variável `SP1` |
| `pOff` | PhysicalSwitchingPressure 2 | Real | MPa / bar | 1 | -0.1 | 2 | variável `SP2` |
| `hyst` | Histerese | Real | MPa / bar | 0 | 0 | 2 | variável `HY` |
| `p1` | Pressão mínima | Real | MPa / bar | 0 | -0.1 | 2 | avançado; variável `p1` |
| `p2` | Pressão máxima | Real | MPa / bar | 1 | -0.1 | 2 | variável `p2` |
| `U1` | Tensão em p1 | Real | V / V | 0 | -100 | 100 | avançado; variável `U1` |
| `U2` | Tensão em p2 | Real | V / V | 10 | -100 | 100 | variável `U2` |
| `active-layer` |  | String |  | NO_Active |  |  | só edição |
| `inactive-layer` |  | String |  | NO_Inactive |  |  | só edição |

- Saídas: `pRel` Pressão [MPa] (diagrama 0); `mode` Estado (diagrama 1); `U_out` ElectricVoltage (out) [V] (diagrama 2).

### Sensor de pressão com sinal de saída e display `Pneu.Sensor.PressureSensor2D`

- nome em inglês: Pressure sensor with switching outputs and display; domínios: pneumático.
- Símbolos da biblioteca: Sensor de pressão com sinal de saída e display (Pneumatic / Measuring instruments and sensors).
- Conectores: `p1` (rótulo 1), `p2` (rótulo 2), `S` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `vMin` | Tensão mínima | Real | V / V | 13 | 1 | 300 | avançado; variável `U_min` |
| `i_idle` | PhysicalIdleCurrent (24 V) | Real | mA / A | 32 | 1 | 10000 | avançado; variável `I_idle` |
| `outputFunction1` | Função de saída | OutputFunction |  | NormallyOpen |  |  | avançado |
| `switchingFunction1` | Alterando a função | SwitchingFunction |  | ThresholdValue |  |  |  |
| `pOn1` | PhysicalSwitchingPressure 1 | Real | MPa / bar | 0.3 | -0.1 | 2 | variável `SP1_p1` |
| `pOff1` | PhysicalSwitchingPressure 2 | Real | MPa / bar | 1 | -0.1 | 2 | variável `SP2_p1` |
| `hyst1` | Histerese | Real | MPa / bar | 0 | 0 | 2 | variável `HY_p1` |
| `outputFunction2` | Função de saída | OutputFunction |  | NormallyOpen |  |  | avançado |
| `switchingFunction2` | Alterando a função | SwitchingFunction |  | ThresholdValue |  |  |  |
| `pOn2` | PhysicalSwitchingPressure 1 | Real | MPa / bar | 0.3 | -0.1 | 2 | variável `SP1_p2` |
| `pOff2` | PhysicalSwitchingPressure 2 | Real | MPa / bar | 1 | -0.1 | 2 | variável `SP2_p2` |
| `hyst2` | Histerese | Real | MPa / bar | 0 | 0 | 2 | variável `HY_p2` |

- Saídas: `p1Rel` PhysicalPressure p1 [MPa] (diagrama 0); `p2Rel` PhysicalPressure p2 [MPa] (diagrama 1); `mode1` DigitalState p1 (diagrama 2); `mode2` DigitalState p2 (diagrama 3).

### Pressostato `Pneu.Sensor.PressureSwitch`

- nome em inglês: Pressure sensor; domínios: pneumático; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: Pressostato (Pneumatic / Measuring instruments and sensors).
- Conectores: `A` (rótulo 1), `S` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `switchType` | Tipo | Integer |  | 0 | 0 | 1 |  |
| `p0` | Pressão de acionamento | Real | MPa / bar | 0.3 | -0.1 | 2 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `p_hyst` | Histerese | Real | MPa / bar | 0 | 0 | 1 | parâmetro de simulação; entrada externa; variável `HY` |

- Saídas: `mode` Estado (diagrama 0).

### Pressostato `Pneu.Sensor.PressureSwitchFS4`

- nome em inglês: Pressure sensor; domínios: pneumático; disponível no perfil de mecatrônica básica.
- Conectores: `A` (rótulo 1), `S` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | psw1.pic |  |  | parâmetro de simulação; só edição |
| `switchType` | Tipo | Integer |  | 0 | 0 | 1 |  |
| `p0` | Pressão de acionamento | Real | MPa / bar | 0.3 | -0.1 | 2 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `p_hyst` | Histerese | Real | MPa / bar | 0 | 0 | 1 | parâmetro de simulação; entrada externa; variável `HY` |

- Saídas: `mode` Estado (diagrama 0).

### Sensor de baixa pressão `Pneu.Sensor.RingSensor`

- nome em inglês: Ring sensor; domínios: pneumático.
- Símbolos da biblioteca: Sensor de baixa pressão (Pneumatic / Measuring instruments and sensors).
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | psg2.pic |  |  | parâmetro de simulação; só edição |

### Válvula de retenção `Pneu.ShutoffValve.CheckValve01`

- nome em inglês: Check valve; domínios: pneumático.
- Símbolos da biblioteca: Válvula de retenção (Pneumatic / Flow control valves/Shutoff valves).
- Conectores: `B` (rótulo 1), `A` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 136 | 0.1 | 5000 | variável `q0` |

- Saídas: `PIC_x` Posição (diagrama 0).

### Válvula de retenção `Pneu.ShutoffValve.CheckValve01`

- nome em inglês: Check valve; domínios: pneumático.
- Símbolos da biblioteca: Válvula de retenção (Pneumatic / Flow control valves/Shutoff valves).

### Válvula de retenção com mola `Pneu.ShutoffValve.CheckValve02`

- nome em inglês: Spring loaded check valve; domínios: pneumático.
- Símbolos da biblioteca: Válvula de retenção com mola (Pneumatic / Flow control valves/Shutoff valves).
- Conectores: `B` (rótulo 1), `A` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0` | Pressão de abertura | Real | MPa / bar | 0.1 | 0 | 2 | variável `p0` |
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 0.05 | 0.01 | 1 | avançado; variável `dp` |
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 136 | 0.1 | 5000 | variável `q0` |

- Saídas: `PIC_x` Posição (diagrama 0).

### Válvula de retenção com mola `Pneu.ShutoffValve.CheckValve02`

- nome em inglês: Spring loaded check valve; domínios: pneumático.
- Símbolos da biblioteca: Válvula de retenção com mola (Pneumatic / Flow control valves/Shutoff valves).

### Válvula de retenção com piloto para fechar `Pneu.ShutoffValve.CheckValvePilotToClose01`

- nome em inglês: Pilot to close check valve; domínios: pneumático.
- Símbolos da biblioteca: Válvula de retenção com piloto para fechar (Pneumatic / Flow control valves/Shutoff valves).
- Conectores: `B` (rótulo 1), `A` (rótulo 2), `X` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `ratio` | Proporção da área | Real |  | 3.3 | 0.1 | 10 | variável `ratio` |
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 108 | 0.1 | 5000 | variável `q0` |

- Saídas: `PIC_x` Posição (diagrama 0).

### Válvula de retenção com piloto para fechar `Pneu.ShutoffValve.CheckValvePilotToClose01`

- nome em inglês: Pilot to close check valve; domínios: pneumático.
- Símbolos da biblioteca: Válvula de retenção com piloto para fechar (Pneumatic / Flow control valves/Shutoff valves).

### Válvula de retenção com piloto para fechar `Pneu.ShutoffValve.CheckValvePilotToClose02`

- nome em inglês: Pilot to close spring loaded check valve; domínios: pneumático.
- Símbolos da biblioteca: Válvula de retenção com piloto para fechar (Pneumatic / Flow control valves/Shutoff valves).
- Conectores: `B` (rótulo 1), `A` (rótulo 2), `X` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0` | Pressão de abertura | Real | MPa / bar | 0.1 | 0 | 2 | variável `p0` |
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 0.05 | 0.01 | 1 | avançado; variável `dp` |
| `ratio` | Proporção da área | Real |  | 3.3 | 0.1 | 10 | variável `ratio` |
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 108 | 0.1 | 5000 | variável `q0` |

- Saídas: `PIC_x` Posição (diagrama 0).

### Válvula de retenção com piloto para fechar `Pneu.ShutoffValve.CheckValvePilotToClose02`

- nome em inglês: Pilot to close spring loaded check valve; domínios: pneumático.
- Símbolos da biblioteca: Válvula de retenção com piloto para fechar (Pneumatic / Flow control valves/Shutoff valves).

### Válvula de retenção pilotada `Pneu.ShutoffValve.CheckValvePilotToOpen01`

- nome em inglês: Check valve with pilot control; domínios: pneumático.
- Símbolos da biblioteca: Válvula de retenção pilotada (Pneumatic / Flow control valves/Shutoff valves).
- Conectores: `B` (rótulo 1), `A` (rótulo 2), `X` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `ratio` | Proporção da área | Real |  | 3.3 | 0.1 | 10 | variável `ratio` |
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 108 | 0.1 | 5000 | variável `q0` |

- Saídas: `PIC_x` Posição (diagrama 0).

### Válvula de retenção pilotada `Pneu.ShutoffValve.CheckValvePilotToOpen01`

- nome em inglês: Check valve with pilot control; domínios: pneumático.
- Símbolos da biblioteca: Válvula de retenção pilotada (Pneumatic / Flow control valves/Shutoff valves).

### Válvula de retenção pilotada `Pneu.ShutoffValve.CheckValvePilotToOpen01FS4`

- nome em inglês: Check valve with pilot control; domínios: pneumático.
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `X` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | pvs5.pic |  |  | parâmetro de simulação; só edição |
| `ratio` | Proporção da área | Real |  | 3.3 | 0.1 | 10 | variável `ratio` |
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 108 | 0.1 | 5000 | variável `q0` |

- Saídas: `PIC_x` Posição (diagrama 0).

### Válvula de retenção pilotada com mola `Pneu.ShutoffValve.CheckValvePilotToOpen02`

- nome em inglês: Spring loaded pilot-operated check valve; domínios: pneumático.
- Símbolos da biblioteca: Válvula de retenção pilotada com mola (Pneumatic / Flow control valves/Shutoff valves).
- Conectores: `B` (rótulo 1), `A` (rótulo 2), `X` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0` | Pressão de abertura | Real | MPa / bar | 0.1 | 0 | 2 | variável `p0` |
| `dpEnd` | Faixa de regulagem de pressão | Real | MPa / bar | 0.05 | 0.01 | 1 | avançado; variável `dp` |
| `ratio` | Proporção da área | Real |  | 3.3 | 0.1 | 10 | variável `ratio` |
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 108 | 0.1 | 5000 | variável `q0` |

- Saídas: `PIC_x` Posição (diagrama 0).

### Válvula de retenção pilotada com mola `Pneu.ShutoffValve.CheckValvePilotToOpen02`

- nome em inglês: Spring loaded pilot-operated check valve; domínios: pneumático.
- Símbolos da biblioteca: Válvula de retenção pilotada com mola (Pneumatic / Flow control valves/Shutoff valves).

### Contador pneumático `Pneu.ShutoffValve.PneumaticCounter`

- nome em inglês: Pneumatic counter; domínios: pneumático.
- Símbolos da biblioteca: Contador pneumático (Pneumatic / Flow control valves/Shutoff valves).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3), `C4` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | paz1.pic |  |  | parâmetro de simulação; só edição |
| `mode` |  | Mode |  | Inactive |  |  | parâmetro de simulação; entrada externa |
| `counterEnd` | Contador | Integer |  | 3 | 0 | 9999 | variável `counter_start` |
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 60 | 0.1 | 5000 | variável `q0` |

- Saídas: `counterOut` Contador; `PIC_mode` Estado (diagrama 0).
- Som ao mudar `PIC_mode`: valve.wav, valve.wav.

### Válvula de escape rápido `Pneu.ShutoffValve.QuickExhaust`

- nome em inglês: Quick exhaust valve; domínios: pneumático.
- Símbolos da biblioteca: Válvula de escape rápido (Pneumatic / Flow control valves/Shutoff valves).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `q12NN` | Vazão nominal padrão 1...2 | Real | l/min / l/min | 300 | 0.1 | 5000 | variável `q12` |
| `q23NN` | Vazão nominal padrão 2...3 | Real | l/min / l/min | 550 | 0.1 | 5000 | variável `q23` |

- Saídas: `PIC_x` Posição (diagrama 0).

### Válvula de escape rápido `Pneu.ShutoffValve.QuickExhaust`

- nome em inglês: Quick exhaust valve; domínios: pneumático.
- Símbolos da biblioteca: Válvula de escape rápido (Pneumatic / Flow control valves/Shutoff valves).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | pvs2.pic |  |  | parâmetro de simulação; só edição |

### Válvula alternadora `Pneu.ShutoffValve.ShuttleValve`

- nome em inglês: Shuttle valve; domínios: pneumático; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: Válvula alternadora (Pneumatic / Flow control valves/Shutoff valves).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 500 | 0.1 | 5000 | variável `q0` |

- Saídas: `PIC_x` Posição (diagrama 0).

### Válvula alternadora `Pneu.ShutoffValve.ShuttleValve`

- nome em inglês: Shuttle valve; domínios: pneumático.
- Símbolos da biblioteca: Válvula alternadora (Pneumatic / Flow control valves/Shutoff valves).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | pvs1.pic |  |  | parâmetro de simulação; só edição |

### Temporizador pneumático `Pneu.ShutoffValve.Timer1`

- nome em inglês: Pneumatic timer, normally closed; domínios: pneumático.
- Símbolos da biblioteca: Temporizador pneumático (Pneumatic / Flow control valves/Shutoff valves).
- Conectores: `C2` (rótulo 1), `C1` (rótulo 2), `C3` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `delayTime` | Tempo de retardo | Real | s / s | 3 | 0.1 | 100 | variável `t` |
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 50 | 0.1 | 5000 | variável `q0` |

- Saídas: `switchingTimeRel` Tempo remanescente [s]; `posNo` Posição (diagrama 0); `PIC_x`.

### Temporizador pneumático `Pneu.ShutoffValve.Timer1`

- nome em inglês: Pneumatic timer, normally closed; domínios: pneumático.
- Símbolos da biblioteca: Temporizador pneumático (Pneumatic / Flow control valves/Shutoff valves).

### Temporizador pneumático `Pneu.ShutoffValve.Timer2`

- nome em inglês: Pneumatic timer, normally open; domínios: pneumático.
- Símbolos da biblioteca: Temporizador pneumático (Pneumatic / Flow control valves/Shutoff valves).
- Conectores: `C2` (rótulo 1), `C1` (rótulo 2), `PL` (rótulo 3), `C3` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `delayTime` | Tempo de retardo | Real | s / s | 3 | 0.1 | 100 | variável `t` |
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 50 | 0.1 | 5000 | variável `q0` |

- Saídas: `switchingTimeRel` Tempo remanescente [s]; `posNo` Posição (diagrama 0); `PIC_x`.

### Temporizador pneumático `Pneu.ShutoffValve.Timer2`

- nome em inglês: Pneumatic timer, normally open; domínios: pneumático.
- Símbolos da biblioteca: Temporizador pneumático (Pneumatic / Flow control valves/Shutoff valves).

### Válvula de simultaniedade `Pneu.ShutoffValve.TwoPressureValve`

- nome em inglês: Two pressure valve; domínios: pneumático; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: Válvula de simultaniedade (Pneumatic / Flow control valves/Shutoff valves).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 550 | 0.1 | 5000 | variável `q0` |

- Saídas: `PIC_x` Posição (diagrama 0).

### Válvula de simultaniedade `Pneu.ShutoffValve.TwoPressureValve`

- nome em inglês: Two pressure valve; domínios: pneumático.
- Símbolos da biblioteca: Válvula de simultaniedade (Pneumatic / Flow control valves/Shutoff valves).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | pvs3.pic |  |  | parâmetro de simulação; só edição |

### Reservatório `Pneu.Supply.Accumulator1`

- nome em inglês: Air pressure reservoir; domínios: pneumático.
- Símbolos da biblioteca: Reservatório (Pneumatic / Supply elements).
- Conectores: `A` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `vol` | Volume | Real | l / l | 0.4 | 0.001 | 1000 | variável `V0` |
| `p0` | Pressão de pré-carga | Real | MPa / bar | 0 | 0 | 2 | variável `p0` |

- Saídas: `p` Pressão [MPa] (diagrama 0).

### Reservatório `Pneu.Supply.Accumulator2`

- nome em inglês: Air pressure reservoir; domínios: pneumático.
- Símbolos da biblioteca: Reservatório (Pneumatic / Supply elements).
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `vol` | Volume | Real | l / l | 0.4 | 0.001 | 1000 | variável `V0` |

- Saídas: `p` Pressão [MPa] (diagrama 0).

### Secador `Pneu.Supply.AirDryer`

- nome em inglês: Air Dryer; domínios: pneumático.
- Símbolos da biblioteca: Secador (Pneumatic / Supply elements).
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 1000 | 0.1 | 5000 | variável `q0` |

### Filtro de ar `Pneu.Supply.AirFilter`

- nome em inglês: Air filter; domínios: pneumático.
- Símbolos da biblioteca: Filtro de ar (Pneumatic / Supply elements).
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 1000 | 0.1 | 5000 | variável `q0` |
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Componente entupido.
- Parâmetros de falha: `qNN_err` Vazão nominal padrão [l/min] padrão 10, faixa 0 a 5000.

### Filtro com dreno automático `Pneu.Supply.AirFilterAutomaticDrain`

- nome em inglês: Automatic drain filter; domínios: pneumático.
- Símbolos da biblioteca: Filtro com dreno automático (Pneumatic / Supply elements).
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 1000 | 0.1 | 5000 | variável `q0` |
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Componente entupido.
- Parâmetros de falha: `qNN_err` Vazão nominal padrão [l/min] padrão 10, faixa 0 a 5000.

### Filtro com dreno manual `Pneu.Supply.AirFilterManualDrain`

- nome em inglês: Manual drain filter; domínios: pneumático.
- Símbolos da biblioteca: Filtro com dreno manual (Pneumatic / Supply elements).
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 1000 | 0.1 | 5000 | variável `q0` |
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Componente entupido.
- Parâmetros de falha: `qNN_err` Vazão nominal padrão [l/min] padrão 10, faixa 0 a 5000.

### Unidade de tratamento de ar, representação simplificada `Pneu.Supply.AirServiceUnit01`

- nome em inglês: Air service unit, simplified representation; domínios: pneumático.
- Símbolos da biblioteca: Unidade de tratamento de ar, representação simplificada (Pneumatic / Supply elements).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | ppe2.pic |  |  | só edição |
| `p0_r` | Pressão nominal | Real | MPa / bar | 0.4 | 0 | 2 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `qNN_r` | Vazão nominal padrão | Real | l/min / l/min | 750 | 0.1 | 5000 | variável `q0` |
| `qNN_f` | Vazão nominal padrão | Real | l/min / l/min | 1000 | 0.1 | 5000 | variável `q1` |

- Saídas: `p_manometer` Pressão [MPa] (diagrama 0); `PIC_PV_x`.
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Componente entupido.
- Parâmetros de falha: `qNN_f_err` Vazão nominal padrão [l/min] padrão 10, faixa 0 a 5000.

### Unidade de tratamento de ar `Pneu.Supply.AirServiceUnit02`

- nome em inglês: Air service unit; domínios: pneumático.
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0_r` | Pressão nominal | Real | MPa / bar | 0.4 | 0 | 2 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `qNN_r` | Vazão nominal padrão | Real | l/min / l/min | 750 | 0.1 | 5000 | variável `q0` |
| `qNN_f` | Vazão nominal padrão | Real | l/min / l/min | 1000 | 0.1 | 5000 | variável `q1` |

- Saídas: `p_manometer` Pressão [MPa] (diagrama 0); `PIC_PV_x`.
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Componente entupido.
- Parâmetros de falha: `qNN_f_err` Vazão nominal padrão [l/min] padrão 10, faixa 0 a 5000.

### Unidade de tratamento de ar `Pneu.Supply.AirServiceUnit03`

- nome em inglês: Air service unit; domínios: pneumático.
- Símbolos da biblioteca: Unidade de tratamento de ar (Pneumatic / Supply elements).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p0_r` | Pressão nominal | Real | MPa / bar | 0.4 | 0 | 2 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `qNN_r` | Vazão nominal padrão | Real | l/min / l/min | 750 | 0.1 | 5000 | variável `q0` |
| `qNN_f` | Vazão nominal padrão | Real | l/min / l/min | 1000 | 0.1 | 5000 | variável `q1` |

- Saídas: `p_manometer` Pressão [MPa] (diagrama 0); `PIC_PV_x`.
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Componente entupido.
- Parâmetros de falha: `qNN_f_err` Vazão nominal padrão [l/min] padrão 10, faixa 0 a 5000.

### Compressor `Pneu.Supply.AirSupply`

- nome em inglês: Compressed air supply; domínios: pneumático; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: Compressor (Pneumatic / Supply elements).
- Conectores: `A` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | ppe1.pic |  |  | só edição |
| `pNom` | Pressão de trabalho | Real | MPa / bar | 0.6 | -0.1 | 2 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `qNom` | Vazão máx. | Real | l/min / l/min | 1000 | 0 | 5000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `q0` |
| `vol` | Volume | Real | l / l | 0.1 | 0.001 | 1000 | variável `V0` |

- Saídas: `pNom2` Pressão de trabalho [MPa] (diagrama 0); `p` [MPa].

### Blanking plug `Pneu.Supply.BlindPlug`

- domínios: pneumático.
- Símbolos da biblioteca: Blanking plug (Pneumatic / Supply elements / Silencers and blanking plugs).
- Conectores: `A` (rótulo 1).

### Compressor `Pneu.Supply.Compressor01`

- domínios: pneumático.
- Símbolos da biblioteca: Compressor (Pneumatic / Supply elements).
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `pNom` | Pressão de trabalho | Real | MPa / bar | 0.6 | 0 | 2 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `qNom` | Vazão máx. | Real | l/min / l/min | 1000 | 0 | 5000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `q0` |
| `vol` | Volume | Real | l / l | 0.1 | 0.001 | 1000 | variável `V0` |

- Saídas: `pNom2` Pressão de trabalho [MPa] (diagrama 0).

### Compressor de vazão variável `Pneu.Supply.Compressor02`

- nome em inglês: Variable compressor; domínios: pneumático.
- Símbolos da biblioteca: Compressor de vazão variável (Pneumatic / Supply elements).
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `pNom` | Pressão de trabalho | Real | MPa / bar | 0.6 | 0 | 2 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `qNom` | Vazão máx. | Real | l/min / l/min | 1000 | 0 | 5000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `q0` |
| `vol` | Volume | Real | l / l | 0.1 | 0.001 | 1000 | variável `V0` |

- Saídas: `pNom2` Pressão de trabalho [MPa] (diagrama 0).

### Resfriador `Pneu.Supply.Cooler`

- nome em inglês: Cooler; domínios: pneumático.
- Símbolos da biblioteca: Resfriador (Pneumatic / Supply elements).
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 1000 | 0.1 | 5000 | variável `q0` |

### Dreno automático `Pneu.Supply.DrainAutomatic`

- nome em inglês: Automatic drain; domínios: pneumático.
- Símbolos da biblioteca: Dreno automático (Pneumatic / Supply elements).
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 1000 | 0.1 | 5000 | variável `q0` |

### Dreno manual `Pneu.Supply.DrainManual`

- nome em inglês: Manual drain; domínios: pneumático.
- Símbolos da biblioteca: Dreno manual (Pneumatic / Supply elements).
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 1000 | 0.1 | 5000 | variável `q0` |

### LongLine `Pneu.Supply.LongLine`

- domínios: pneumático.
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `L` | Comprimento | Real | m / m | 0.5 | 0.01 | 1000 | variável `L` |
| `d` | Diâmetro interno | Real | mm / m | 2.5 | 0.1 | 100 | variável `d` |
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 500 | 0.1 | 5000 | variável `q0` |
| `model-type` | Modelo físico | Integer |  | 0 |  |  | só edição; variável `type` |
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Componente entupido.
- Parâmetros de falha: `qNN_err` Vazão nominal padrão [l/min] padrão 10, faixa 0 a 5000.

### Lubrificador `Pneu.Supply.Lubricator`

- nome em inglês: Lubricator; domínios: pneumático.
- Símbolos da biblioteca: Lubrificador (Pneumatic / Supply elements).
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 1000 | 0.1 | 5000 | variável `q0` |

### Bloco distribuidor `Pneu.Supply.ManifoldC8`

- nome em inglês: Manifold; domínios: pneumático.
- Símbolos da biblioteca: Bloco distribuidor (Pneumatic / Supply elements).
- Conectores: `A` (rótulo 1), `C1` (rótulo 2), `C2` (rótulo 3), `C3` (rótulo 4), `C4` (rótulo 5), `C5` (rótulo 6), `C6` (rótulo 7), `C7` (rótulo 8), `C8` (rótulo 9).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `R` |  | Real |  | 0.01 |  |  |  |

- Saídas: `C1_x`; `C2_x`; `C3_x`; `C4_x`; `C5_x`; `C6_x`; `C7_x`; `C8_x`.

### Silencer `Pneu.Supply.Silencer`

- domínios: pneumático; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: Open silencer (Pneumatic / Supply elements / Silencers and blanking plugs); Silencer (Pneumatic / Supply elements / Silencers and blanking plugs); Exhaust (Pneumatic / Supply elements / Silencers and blanking plugs); conexão (Pneumatic / Supply elements / Silencers and blanking plugs); Válvula de 3/2 vias acionada por botão pulsador, normalmente fechada (Pneumatic / Directional valves / Mechanically operated); Válvula de 3/2 vias com chave seletora ou botão de emergência (Pneumatic / Directional valves / Mechanically operated); Válvula de 3/2 vias acionada por botão pulsador, normalmente aberta (Pneumatic / Directional valves / Mechanically operated); Válvula de 3/2 vias com botão cogumelo (Pneumatic / Directional valves / Mechanically operated); Válvula de 5/2 vias, com chave seletora (Pneumatic / Directional valves / Mechanically operated); Válvula de rolete de 3/2 vias, normalmente fechada (Pneumatic / Directional valves / Mechanically operated); Válvula de rolete de 3/2 vias, normalmente fechada (Pneumatic / Directional valves / Mechanically operated); Válvula de rolete escamoteável de 3/2 vias, normalmente fechada (Pneumatic / Directional valves / Mechanically operated); Sensor de proximidade pneumático, operado por solenoide (Pneumatic / Directional valves / Mechanically operated); Válvula pressurizadora (Pneumatic / Directional valves / Mechanically operated); Válvula de 3/2 vias, acionamento pneumático, normalmente fechada (Pneumatic / Directional valves / Pneumatically operated); Válvula de 3/2 vias, acionamento pneumático, normalmente aberta (Pneumatic / Directional valves / Pneumatically operated); Válvula duplo solenoide de 3/2 vias, acionamento pneumático (Pneumatic / Directional valves / Pneumatically operated); Válvula de 5/2 vias, acionamento pneumático (Pneumatic / Directional valves / Pneumatically operated); Válvula duplo solenoide de 5/2 vias, acionamento pneumático (Pneumatic / Directional valves / Pneumatically operated); Válvula pneumática de 5/3 vias, posição intermediária fechada (Pneumatic / Directional valves / Pneumatically operated); Amplificador de baixa pressão, 2 compartimentos (Pneumatic / Directional valves / Pneumatically operated); Válvula solenoide de 3/2 vias, normalmente fechada (Pneumatic / Directional valves / Solenoid operated); Válvula solenoide de 3/2 vias, normalmente aberta (Pneumatic / Directional valves / Solenoid operated); Válvula solenoide de 5/2 vias (Pneumatic / Directional valves / Solenoid operated); Válvula duplo solenoide de 5/2 vias (Pneumatic / Directional valves / Solenoid operated); Válvula solenóide de 5/3 vias, posição central fechada (Pneumatic / Directional valves / Solenoid operated); Temporizador pneumático (Pneumatic / Flow control valves/Shutoff valves); Temporizador pneumático (Pneumatic / Flow control valves/Shutoff valves); Válvula direcional proporcional 5/3 vias (Pneumatic / Proportional valves).
- Conectores: `A` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 2050 | 0.1 | 50000 | variável `q0` |
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Componente entupido.
- Parâmetros de falha: `qNN_err` Vazão nominal padrão [l/min] padrão 10, faixa 0 a 5000.

### Unidade de Conservação com válvula de abertura e fechamento `Pneu.Supply.StartupValve`

- nome em inglês: Start-up valve with filter control valve; domínios: pneumático.
- Símbolos da biblioteca: Unidade de Conservação com válvula de abertura e fechamento (Pneumatic / Supply elements).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `posNo` | Posição Inicial | Integer |  | 1 | 1 | 2 | parâmetro de simulação; entrada externa |
| `p0_r` | Pressão nominal | Real | MPa / bar | 0.4 | 0 | 2 | variável `p0` |
| `qNN_f` | Vazão nominal padrão | Real | l/min / l/min | 1000 | 0.1 | 5000 | variável `q2` |
| `qNN_r` | Vazão nominal padrão | Real | l/min / l/min | 110 | 0.1 | 5000 | variável `q0` |
| `qNN_dv` | Vazão nominal padrão | Real | l/min / l/min | 500 | 0.1 | 5000 | variável `q1` |

- Saídas: `p_manometer` Pressão [MPa] (diagrama 0); `PIC_DV_x`; `PIC_PV_x`.
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Componente entupido.
- Parâmetros de falha: `qNN_f_err` Vazão nominal padrão [l/min] padrão 10, faixa 0 a 5000.

### SystemSeparator `Pneu.Supply.SystemSeparator`

- domínios: pneumático.
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

### Válvula de vácuo, ajustável `Pneu.Vacuum.VacuumActuator`

- nome em inglês: Adjustable vacuum actuator valve; domínios: pneumático; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: Válvula de vácuo, ajustável (Pneumatic / Vacuum technology).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | pvg1v.pic |  |  | parâmetro de simulação; só edição |
| `p0` | Pressão de acionamento | Real | MPa / bar | -0.025 | -0.1 | 0 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 100 | 0.1 | 5000 | variável `q0` |

- Saídas: `PIC_DV_x` Posição (diagrama 0); `PIC_PV_x`.

### Válvula de vácuo, ajustável `Pneu.Vacuum.VacuumActuator`

- nome em inglês: Adjustable vacuum actuator valve; domínios: pneumático.
- Símbolos da biblioteca: Válvula de vácuo, ajustável (Pneumatic / Vacuum technology).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | pvg1v.pic |  |  | parâmetro de simulação; só edição |

### Válvual de vácuo otimizada `Pneu.Vacuum.VacuumEfficiencyValve`

- nome em inglês: Vacuum efficiency valve; domínios: pneumático.
- Símbolos da biblioteca: Válvual de vácuo otimizada (Pneumatic / Vacuum technology).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `ps_min` | Pressão da mola mín. | Real | bar / bar | 0.1 | 0 | 1 | avançado; variável `ps_min` |
| `ps_max` | Pressão da mola máx. | Real | bar / bar | 0.2 | 0.01 | 1 | avançado; variável `ps_max` |
| `q_min` | Vazão mín. a p1-p2 = 50 kPa | Real | l/min / l/min | 1.9 | 0.001 | 1000 | avançado; variável `q_min` |
| `q_max` | Vazão máx. a p1-p2 = 50 kPa | Real | l/min / l/min | 4 | 0.1 | 1000 | avançado; variável `q_max` |

- Saídas: `PIC_x`.

### Geradora de vácuo 05 H `Pneu.Vacuum.VacuumGenerator_05H`

- nome em inglês: Vacuum generator 05 H; domínios: pneumático; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: Geradora de vácuo 05 H (Pneumatic / Vacuum technology).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | pav1.pic |  |  | parâmetro de simulação; só edição |
| `pu_min` | Vácuo máximo | Real | bar / bar | -0.85 | -0.999 | 0 | variável `pu_min` |
| `dp_max` | Pressão operacional para vácuo máx. | Real | bar / bar | 5 | 0.1 | 20 | avançado; variável `dp_max` |
| `qn_ac` | Consumo de ar a 600 kPa | Real | l/min / l/min | 11.6 | 1 | 1000 | avançado; variável `qn_ac` |
| `qns_max` | Taxa de sucção máx. | Real | l/min / l/min | 6 | 0.1 | 1000 | avançado; variável `qns_max` |

### Geradora de vácuo 05 L `Pneu.Vacuum.VacuumGenerator_05L`

- nome em inglês: Vacuum generator 05 L; domínios: pneumático.
- Símbolos da biblioteca: Geradora de vácuo 05 L (Pneumatic / Vacuum technology).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `pu_min` | Vácuo máximo | Real | bar / bar | -0.6 | -0.999 | 0 | variável `pu_min` |
| `dp_max` | Pressão operacional para vácuo máx. | Real | bar / bar | 6 | 0.1 | 20 | avançado; variável `dp_max` |
| `qn_ac` | Consumo de ar a 600 kPa | Real | l/min / l/min | 12 | 1 | 1000 | avançado; variável `qn_ac` |
| `qns_max` | Taxa de sucção máx. | Real | l/min / l/min | 15 | 0.1 | 1000 | avançado; variável `qns_max` |

### Geradora de Vácuo com expulsor `Pneu.Vacuum.VacuumGeneratorEjectorPulseValve`

- nome em inglês: Single-level ejector with push-out unit (Vacuum generator); domínios: pneumático.
- Símbolos da biblioteca: Geradora de Vácuo com expulsor (Pneumatic / Vacuum technology).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `pu_min` | Vácuo máximo | Real | bar / bar | -0.85 | -0.999 | 0 | variável `pu_min` |
| `dp_max` | Pressão operacional para vácuo máx. | Real | bar / bar | 4.25 | 0.1 | 20 | avançado; variável `dp_max` |
| `qn_ac` | Consumo de ar a 600 kPa | Real | l/min / l/min | 11.6 | 1 | 1000 | avançado; variável `qn_ac` |
| `qns_max` | Taxa de sucção máx. | Real | l/min / l/min | 6 | 0.1 | 1000 | avançado; variável `qns_max` |
| `vol` | Volume | Real | l / l | 0.05 | 0.001 | 10 | avançado; variável `Vol` |

- Saídas: `PIC_x`.

### Ventosa `Pneu.Vacuum.VacuumSuctionCup`

- nome em inglês: Vacuum suction cup; domínios: pneumático; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: Ventosa (Pneumatic / Vacuum technology).
- Conectores: `A` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `d` | Diâmetro | Real | mm / cm | 20 | 1 | 1000 | variável `d` |
| `m` | Carga a ser erguida | Real | kg / kg | 0.1 | 0.001 | 1000 | variável `m` |
| `s` | Fator de segurança | Real |  | 1 | 0.1 | 100 | variável `s` |
| `qLeak` | Vazamento | Real | l/min / l/min | 0 | 0 | 1000 | variável `qL` |

- Saídas: `PIC_x`; `PIC_x2`.

### VacuumSuctionCupFS4 `Pneu.Vacuum.VacuumSuctionCupFS4`

- domínios: pneumático; disponível no perfil de mecatrônica básica.
- Conectores: `A` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | pav1s.pic |  |  | parâmetro de simulação; só edição |

### Sensor de vácuo `Pneu.Vacuum.VacuumSwitch`

- nome em inglês: Vacuum switch; domínios: pneumático.
- Símbolos da biblioteca: Sensor de vácuo (Pneumatic / Vacuum technology).
- Conectores: `A` (rótulo 1), `S` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `switchType` | Tipo | Integer |  | 1 | 0 | 1 |  |
| `p0` | Pressão de acionamento | Real | MPa / bar | -0.04 | -0.1 | 2 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p0` |
| `p_hyst` | Histerese | Real | MPa / bar | 0 | 0 | 1 | parâmetro de simulação; entrada externa; variável `HY` |

- Saídas: `mode` Estado (diagrama 0).

### Bloco de comando com função de segurança `Pneu.ValveGroup.ControlBlock_…`

- O identificador completo da classe contém um código de produto ou o nome do programa de referência, aqui trocado por reticências; o importador deve reconhecer a classe pelas partes mostradas.
- domínios: pneumático.
- Símbolos da biblioteca: Bloco de comando com função de segurança (Pneumatic / Valve groups).
- Conectores: `C1` (rótulo 1), `C21` (rótulo 2), `C22` (rótulo 3), `C3` (rótulo 4), `C4` (rótulo 5), `C5` (rótulo 6), `E1` (rótulo 7), `E2` (rótulo 8), `S1` (rótulo 9), `S2` (rótulo 10).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 950 | 0.1 | 5000 | variável `q0` |
| `vMin` | Tensão mínima | Real | V / V | 20 | 0.1 | 300 | avançado; variável `U_min` |
| `onDelay` | Tempo de ajuste | Real | s / s | 0.022 | 1e-4 | 10 | avançado; variável `t_on` |
| `offDelay` | Tempo de reajuste | Real | s / s | 0.056 | 1e-4 | 10 | avançado; variável `t_off` |

- Saídas: `PIC1_x`; `PIC2_x`.
- Som ao mudar `PIC1_x`: valve.wav.
- Som ao mudar `PIC2_x`: valve.wav.

### Bloco de comando com função de segurança `Pneu.ValveGroup.ControlBlock_…`

- O identificador completo da classe contém um código de produto ou o nome do programa de referência, aqui trocado por reticências; o importador deve reconhecer a classe pelas partes mostradas.
- domínios: pneumático.
- Símbolos da biblioteca: Bloco de comando com função de segurança (Pneumatic / Valve groups).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3), `E1` (rótulo 4), `E2` (rótulo 5), `S1` (rótulo 6), `S2` (rótulo 7).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 1050 | 0.1 | 5000 | variável `q0` |
| `vMin` | Tensão mínima | Real | V / V | 20 | 0.1 | 300 | avançado; variável `U_min` |
| `onDelay` | Tempo de ajuste | Real | s / s | 0.024 | 1e-4 | 10 | avançado; variável `t_on` |
| `offDelay` | Tempo de reajuste | Real | s / s | 0.054 | 1e-4 | 10 | avançado; variável `t_off` |

- Saídas: `PIC1_x`; `PIC2_x`.
- Som ao mudar `PIC1_x`: valve.wav.
- Som ao mudar `PIC2_x`: valve.wav.

### Bloco de comando bimanual `Pneu.ValveGroup.ControlBlockForTwoHandStart`

- nome em inglês: Two-hand control block; domínios: pneumático.
- Símbolos da biblioteca: Bloco de comando bimanual (Pneumatic / Valve groups).
- Conectores: `C11` (rótulo 1), `C2` (rótulo 2), `C12` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `level` | Nível de abertura | Real | % | 100 | 0 | 100 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `level` |
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 50 | 0.1 | 5000 | variável `q0` |

- Saídas: `PIC_SV1`; `PIC_SV2`; `PIC_SV3`; `PIC_PV`; `PIC_DV`.

### Amplificador de baixa pressão, 2 compartimentos `Pneu.ValveGroup.LowPressureAmplifier`

- nome em inglês: Low pressure amplifier unit, 2 compartments; domínios: pneumático.
- Símbolos da biblioteca: Amplificador de baixa pressão, 2 compartimentos (Pneumatic / Directional valves / Pneumatically operated).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3), `PL` (rótulo 4), `SEL` (rótulo 5).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 60 | 0.1 | 5000 | variável `q0` |

- Saídas: `PIC_x`.

### Amplificador de baixa pressão, 2 compartimentos `Pneu.ValveGroup.LowPressureAmplifierFS2`

- nome em inglês: Low pressure amplifier unit, 2 compartments; domínios: pneumático.
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `PL` (rótulo 3), `SEL` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | pvwpv.pic |  |  | parâmetro de simulação; só edição |
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 60 | 0.1 | 5000 | variável `q0` |

- Saídas: `PIC_x`.

### sequenciador pneumático compacto `Pneu.ValveGroup.…stepper`

- O identificador completo da classe contém um código de produto ou o nome do programa de referência, aqui trocado por reticências; o importador deve reconhecer a classe pelas partes mostradas.
- domínios: pneumático.
- Símbolos da biblioteca: sequenciador pneumático compacto (Pneumatic / Valve groups).
- Conectores: `A1` (rótulo 1), `A2` (rótulo 2), `A3` (rótulo 3), `A4` (rótulo 4), `A5` (rótulo 5), `A6` (rótulo 6), `A7` (rótulo 7), `A8` (rótulo 8), `A9` (rótulo 9), `A10` (rótulo 10), `A11` (rótulo 11), `A12` (rótulo 12), `X1` (rótulo 13), `X2` (rótulo 14), `X3` (rótulo 15), `X4` (rótulo 16), `X5` (rótulo 17), `X6` (rótulo 18), `X7` (rótulo 19), `X8` (rótulo 20), `X9` (rótulo 21), `X10` (rótulo 22), `X11` (rótulo 23), `X12` (rótulo 24), `P` (rótulo 25), `MAN` (rótulo 26), `AUTO` (rótulo 27), `L` (rótulo 28).

### Válvula alternadora tripla (OU) `Pneu.ValveGroup.ShuttleValve3x`

- nome em inglês: Shuttle (OR) valve, 3-fold; domínios: pneumático.
- Símbolos da biblioteca: Válvula alternadora tripla (OU) (Pneumatic / Valve groups).
- Conectores: `C11` (rótulo 1), `C12` (rótulo 2), `C13` (rótulo 3), `C21` (rótulo 4), `C22` (rótulo 5), `C23` (rótulo 6), `C31` (rótulo 7), `C32` (rótulo 8), `C33` (rótulo 9).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 100 | 0.1 | 5000 | variável `q0` |

- Saídas: `PIC_SV1_x`; `PIC_SV2_x`; `PIC_SV3_x`.

### Módulo passo a passo A `Pneu.ValveGroup.…A_01`

- O identificador completo da classe contém um código de produto ou o nome do programa de referência, aqui trocado por reticências; o importador deve reconhecer a classe pelas partes mostradas.
- nome em inglês: Stepper module, tipo A; domínios: pneumático.
- Símbolos da biblioteca: Módulo passo a passo A (Pneumatic / Valve groups).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3), `C4` (rótulo 4), `C5` (rótulo 5), `C6` (rótulo 6), `C7` (rótulo 7), `C8` (rótulo 8), `C9` (rótulo 9), `C10` (rótulo 10).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `posNoWanted` | Posição desejada | Integer |  | 0 | 0 | 2 | parâmetro de simulação; entrada externa; variável `pos_set` |
| `initialPosNo` | Posição Inicial | Integer |  | 2 | 1 | 2 |  |
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 60 | 0.1 | 5000 | variável `q0` |
| `sig_color` | Cor do sinal | Integer |  | 65535 |  |  | variável `color` |

- Saídas: `PIC_DV1_x`; `PIC_DV2_x`; `PIC_SV_x`; `indMode`; `L1_p` [bar]; `L2_p` [bar]; `L3_p` [bar]; `L4_p` [bar]; `L5_p` [bar]; `L6_p` [bar]; `L7_p` [bar]; `L8_p` [bar]; `L9_p` [bar]; `L10_p` [bar]; `La_p` [bar]; `Lb_p` [bar]; `Lc_p` [bar]; `Ld_p` [bar]; `Le_p` [bar]; `Lf_p` [bar]; `Lg_p` [bar]; `L1_q` [g/s]; `L3_q` [g/s]; `L4_q` [g/s]; `L5_q` [g/s]; `L6_q` [g/s]; `L8_q` [g/s]; `L9_q` [g/s]; `La_q` [g/s]; `Lb_q` [g/s]; `Ld_q` [g/s]; `Lf_q` [g/s].

### Módulo passo a passo A `Pneu.ValveGroup.…A_FS4`

- O identificador completo da classe contém um código de produto ou o nome do programa de referência, aqui trocado por reticências; o importador deve reconhecer a classe pelas partes mostradas.
- nome em inglês: Stepper module, tipo A; domínios: pneumático.
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3), `C4` (rótulo 4), `C5` (rótulo 5), `C6` (rótulo 6), `C7` (rótulo 7), `C8` (rótulo 8), `C9` (rótulo 9), `C10` (rótulo 10).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | pg1dxf.pic |  |  | parâmetro de simulação; só edição |
| `posNoWanted` | Posição desejada | Integer |  | 0 | 0 | 2 | parâmetro de simulação; entrada externa; variável `pos_set` |
| `initialPosNo` | Posição Inicial | Integer |  | 2 | 1 | 2 |  |
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 60 | 0.1 | 5000 | variável `q0` |
| `sig_color` | Cor do sinal | Integer |  | 65535 |  |  | variável `color` |

- Saídas: `PIC_DV1_x`; `PIC_DV2_x`; `PIC_SV_x`; `indMode`; `Le_p` [bar]; `posNo1`; `posNo2`; `posNo3`.
- Som ao mudar `posNo1,posNo2,posNo3`: valve.wav.

### Módulo passo a passo B `Pneu.ValveGroup.…B_01`

- O identificador completo da classe contém um código de produto ou o nome do programa de referência, aqui trocado por reticências; o importador deve reconhecer a classe pelas partes mostradas.
- nome em inglês: Stepper module, tipo B; domínios: pneumático.
- Símbolos da biblioteca: Módulo passo a passo B (Pneumatic / Valve groups).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3), `C4` (rótulo 4), `C5` (rótulo 5), `C6` (rótulo 6), `C7` (rótulo 7), `C8` (rótulo 8), `C9` (rótulo 9), `C10` (rótulo 10).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `posNoWanted` | Posição desejada | Integer |  | 0 | 0 | 2 | parâmetro de simulação; entrada externa; variável `pos_set` |
| `initialPosNo` | Posição Inicial | Integer |  | 1 | 1 | 2 |  |
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 60 | 0.1 | 5000 | variável `q0` |
| `sig_color` | Cor do sinal | Integer |  | 65535 |  |  | variável `color` |

- Saídas: `PIC_DV1_x`; `PIC_DV2_x`; `PIC_SV_x`; `indMode`; `L1_p` [bar]; `L2_p` [bar]; `L3_p` [bar]; `L4_p` [bar]; `L5_p` [bar]; `L6_p` [bar]; `L7_p` [bar]; `L8_p` [bar]; `L9_p` [bar]; `L10_p` [bar]; `La_p` [bar]; `Lb_p` [bar]; `Lc_p` [bar]; `Ld_p` [bar]; `Le_p` [bar]; `Lf_p` [bar]; `Lg_p` [bar]; `Lh_p` [bar]; `L1_q` [g/s]; `L3_q` [g/s]; `L4_q` [g/s]; `L5_q` [g/s]; `L6_q` [g/s]; `L8_q` [g/s]; `L9_q` [g/s]; `La_q` [g/s]; `Lb_q` [g/s]; `Lc_q` [g/s]; `Le_q` [g/s]; `Lg_q` [g/s].

### Módulo passo a passo B `Pneu.ValveGroup.…B_FS4`

- O identificador completo da classe contém um código de produto ou o nome do programa de referência, aqui trocado por reticências; o importador deve reconhecer a classe pelas partes mostradas.
- nome em inglês: Stepper module, tipo B; domínios: pneumático.
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3), `C4` (rótulo 4), `C5` (rótulo 5), `C6` (rótulo 6), `C7` (rótulo 7), `C8` (rótulo 8), `C9` (rótulo 9), `C10` (rótulo 10).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | pg2dxf.pic |  |  | parâmetro de simulação; só edição |
| `posNoWanted` | Posição desejada | Integer |  | 0 | 0 | 2 | parâmetro de simulação; entrada externa; variável `pos_set` |
| `initialPosNo` | Posição Inicial | Integer |  | 2 | 1 | 2 |  |
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 60 | 0.1 | 5000 | variável `q0` |
| `sig_color` | Cor do sinal | Integer |  | 65535 |  |  | variável `color` |

- Saídas: `PIC_DV1_x`; `PIC_DV2_x`; `PIC_SV_x`; `indMode`; `Lf_p` [bar]; `posNo1`; `posNo2`; `posNo3`.
- Som ao mudar `posNo1,posNo2,posNo3`: valve.wav.

### Válvula temporizadora normalmente fechada `Pneu.ValveGroup.Timer3`

- nome em inglês: Time delay valve, normally closed; domínios: pneumático.
- Símbolos da biblioteca: Válvula temporizadora normalmente fechada (Pneumatic / Valve groups).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `level` | Nível de abertura | Real | % | 100 | 0 | 100 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `level` |
| `qNN_nozzle` | Vazão nominal padrão | Real | l/min / l/min | 10 | 0.1 | 5000 | variável `q0_1` |
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 50 | 0.1 | 5000 | variável `q0_2` |
| `vol` | Volume | Real | l / l | 0.01 | 0.001 | 100 | variável `V0` |

- Saídas: `PIC_DV_x` Posição (diagrama 0); `PIC_PV_x`.

### Válvula temporizadora normalmente fechada `Pneu.ValveGroup.Timer3`

- nome em inglês: Time delay valve, normally closed; domínios: pneumático.
- Símbolos da biblioteca: Válvula temporizadora normalmente fechada (Pneumatic / Valve groups).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | pvg2.pic |  |  | parâmetro de simulação; só edição |

### Válvula temporizadora normalmente aberta `Pneu.ValveGroup.Timer4`

- nome em inglês: Time delay valve, normally open; domínios: pneumático.
- Símbolos da biblioteca: Válvula temporizadora normalmente aberta (Pneumatic / Valve groups).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `level` | Nível de abertura | Real | % | 100 | 0 | 100 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `level` |
| `qNN_nozzle` | Vazão nominal padrão | Real | l/min / l/min | 10 | 0.1 | 5000 | variável `q0_1` |
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 50 | 0.1 | 5000 | variável `q0_2` |
| `vol` | Volume | Real | l / l | 0.01 | 0.001 | 100 | variável `V0` |

- Saídas: `PIC_DV_x` Posição (diagrama 0); `PIC_PV_x`.

### Válvula temporizadora normalmente aberta `Pneu.ValveGroup.Timer4`

- nome em inglês: Time delay valve, normally open; domínios: pneumático.
- Símbolos da biblioteca: Válvula temporizadora normalmente aberta (Pneumatic / Valve groups).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | pvg3.pic |  |  | parâmetro de simulação; só edição |

### Válvula de simultaneidade tripla (E) `Pneu.ValveGroup.TwoPressureValve3x`

- nome em inglês: Dual pressure (AND) valve, 3-fold; domínios: pneumático.
- Símbolos da biblioteca: Válvula de simultaneidade tripla (E) (Pneumatic / Valve groups).
- Conectores: `C11` (rótulo 1), `C12` (rótulo 2), `C13` (rótulo 3), `C21` (rótulo 4), `C22` (rótulo 5), `C23` (rótulo 6), `C31` (rótulo 7), `C32` (rótulo 8), `C33` (rótulo 9).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `qNN` | Vazão nominal padrão | Real | l/min / l/min | 100 | 0.1 | 5000 | variável `q0` |

- Saídas: `PIC_SV1_x`; `PIC_SV2_x`; `PIC_SV3_x`.

## Grupo de classes `Mech` (7 classes)

### DistanceRule `Mech.FS3.DistanceRule`

- domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Conectores: `M` (rótulo 1), `S1` (rótulo 2), `S2` (rótulo 3), `S3` (rótulo 4), `S4` (rótulo 5), `S5` (rótulo 6), `S6` (rótulo 7).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | r_schalt.pic |  |  | parâmetro de simulação; só edição |
| `x11` |  | Real | mm / mm | -1 |  |  |  |
| `x12` |  | Real | mm / mm | -1 |  |  |  |
| `x21` |  | Real | mm / mm | -1 |  |  |  |
| `x22` |  | Real | mm / mm | -1 |  |  |  |
| `x31` |  | Real | mm / mm | -1 |  |  |  |
| `x32` |  | Real | mm / mm | -1 |  |  |  |
| `x41` |  | Real | mm / mm | -1 |  |  |  |
| `x42` |  | Real | mm / mm | -1 |  |  |  |
| `x51` |  | Real | mm / mm | -1 |  |  |  |
| `x52` |  | Real | mm / mm | -1 |  |  |  |
| `x61` |  | Real | mm / mm | -1 |  |  |  |
| `x62` |  | Real | mm / mm | -1 |  |  |  |
| `label1` |  | String |  |  |  |  |  |
| `label2` |  | String |  |  |  |  |  |
| `label3` |  | String |  |  |  |  |  |
| `label4` |  | String |  |  |  |  |  |
| `label5` |  | String |  |  |  |  |  |
| `label6` |  | String |  |  |  |  |  |

###  `Mech.FS3.DistanceRule`

- domínios: pneumático, hidráulico, elétrico.
- Conectores: `M` (rótulo 1), `S1` (rótulo 2), `S2` (rótulo 3), `S3` (rótulo 4), `S4` (rótulo 5), `S5` (rótulo 6), `S6` (rótulo 7).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | r_schalt.pic |  |  | parâmetro de simulação; só edição |

###  `Mech.FS3.DistanceRule`

- domínios: pneumático, hidráulico, elétrico.
- Conectores: `M` (rótulo 1), `S1` (rótulo 2), `S2` (rótulo 3), `S3` (rótulo 4), `S4` (rótulo 5), `S5` (rótulo 6), `S6` (rótulo 7).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | r_schalt.pic |  |  | parâmetro de simulação; só edição |

###  `Mech.FS3.DistanceRule`

- domínios: pneumático, hidráulico, elétrico.
- Conectores: `M` (rótulo 1), `S1` (rótulo 2), `S2` (rótulo 3), `S3` (rótulo 4), `S4` (rótulo 5), `S5` (rótulo 6), `S6` (rótulo 7).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | r_schalt.pic |  |  | parâmetro de simulação; só edição |

### RotationalComponent `Mech.RotationalComponent`

- domínios: pneumático, hidráulico, elétrico.
- Conectores: `A` (rótulo 1).

### RotationalComponent2Flanges `Mech.RotationalComponent2Flanges`

- domínios: pneumático, hidráulico, elétrico.
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `reverseRotationDirection` | Inverter o sentido da rotação | Boolean |  | true |  |  |  |

### RigidJoint1D `Mech.Translational.Components.RigidJoint1D`

- domínios: pneumático, hidráulico, elétrico.
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `reverseActingDirection` | Reverse acting direction | Boolean |  | true |  |  |  |

## Grupo de classes `ET` (330 classes)

### Capacitor para motor `ET.Actuator.CapacitorMotor`

- nome em inglês: Capacitor motor; domínios: elétrico.
- Símbolos da biblioteca: Capacitor para motor (Electrical engineering/Electronics / Rotating machines / AC machines).
- Conectores: `L` (rótulo 1), `N` (rótulo 2), `MR` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `params-calculation` |  | Integer |  | 0 |  |  | parâmetro de simulação |
| `B_m` |  | Real |  | 0.0019 |  |  |  |
| `C_m` |  | Real |  | 0.1 |  |  |  |
| `J` |  | Real |  | 1e-2 |  |  |  |
| `P` |  | Real |  | 4 |  |  |  |
| `R_s` |  | Real |  | 1 |  |  |  |
| `R_r` |  | Real |  | 23.0513 |  |  |  |
| `L_ms` |  | Real |  | 0.495508 |  |  |  |
| `L_ls` |  | Real |  | 0.01 |  |  |  |
| `L_lr` |  | Real |  | 0.01 |  |  |  |
| `rotationDirection` | Direção da rotação | RotationDirection |  | Right |  |  |  |
| `P_out_ref` | Potência | Real | kW / W | 0.25 | 0.001 | 100 | variável `P_out_N` |
| `rpm_ref` | Rotação | Real | 1/min / 1/min | 1400 | 1 | 30000 | variável `n_N` |
| `U_ref` | Tensão | Real | V / V | 230 | 1 | 10000 | variável `U_N` |
| `freq` | Frequência | Real | Hz / Hz | 50 | 30 | 100 | variável `f` |
| `i_ref` | Corrente | Real | A / A | 1.86 | 0.01 | 100 | variável `I_N` |
| `tau_ext` | Torque externo | Real | N.m / N.m | 0 | 0 | 100 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `T_ext` |
| `rpm_on` | PhysicalRevolutionsPerMinute (~Switch) | Real | 1/min / 1/min | 1000 | 1 | 100000 | variável `n_on` |
| `rpm_max` | PhysicalRevolutionsPerMinute (~AbbreviationMax) | Real | 1/min / 1/min | 30000 | 1 | 100000 | variável `n_max` |
| `C_A` | PhysicalCapacity (~StartingCapacitor) | Real | uF / F | 25 | 0.1 | 100 | variável `C_A` |
| `C_B` | PhysicalCapacity (~RunningCapacitor) | Real | uF / F | 10 | 0.1 | 100 | variável `C_B` |

- Saídas: `PIC_phi`; `rpm` Rotação [1/min] (diagrama 0); `rpm_mean` PhysicalRevolutionsPerMinute (ø) [1/min] (diagrama 1); `P_out` Potência [kW] (diagrama 2); `T_e` Torque eletromagnético [N.m] (diagrama 6); `mode` Estado (diagrama 4); `C` Capacidade [uF] (diagrama 5).

### Capacitor para motor `ET.Actuator.CapacitorMotor2`

- nome em inglês: Capacitor motor; domínios: elétrico.
- Símbolos da biblioteca: Capacitor para motor (Electrical engineering/Electronics / Rotating machines / AC machines).
- Conectores: `U1` (rótulo 1), `U2` (rótulo 2), `Z1` (rótulo 3), `Z2` (rótulo 4), `CA1` (rótulo 5), `CA2` (rótulo 6), `CB1` (rótulo 7), `CB2` (rótulo 8), `M` (rótulo 9), `T` (rótulo 10), `PE` (rótulo 11), `MR` (rótulo 12).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `params-calculation` |  | Integer |  | 0 |  |  | parâmetro de simulação |
| `B_m` |  | Real |  | 0.0019 |  |  |  |
| `C_m` |  | Real |  | 0.1 |  |  |  |
| `J` |  | Real |  | 1e-2 |  |  |  |
| `P` |  | Real |  | 4 |  |  |  |
| `R_s` |  | Real |  | 1 |  |  |  |
| `R_r` |  | Real |  | 23.0513 |  |  |  |
| `L_ms` |  | Real |  | 0.495508 |  |  |  |
| `L_ls` |  | Real |  | 0.01 |  |  |  |
| `L_lr` |  | Real |  | 0.01 |  |  |  |
| `P_out_ref` | Potência | Real | kW / W | 0.25 | 0.001 | 100 | variável `P_out_N` |
| `rpm_ref` | Rotação | Real | 1/min / 1/min | 1400 | 1 | 30000 | variável `n_N` |
| `U_ref` | Tensão | Real | V / V | 230 | 1 | 10000 | variável `U_N` |
| `freq` | Frequência | Real | Hz / Hz | 50 | 30 | 100 | variável `f` |
| `i_ref` | Corrente | Real | A / A | 1.86 | 0.01 | 100 | variável `I_N` |
| `tau_ext` | Torque externo | Real | N.m / N.m | 0 | 0 | 100 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `T_ext` |
| `rpm_on` | PhysicalRevolutionsPerMinute (~Switch) | Real | 1/min / 1/min | 1000 | 1 | 100000 | variável `n_on` |
| `rpm_max` | PhysicalRevolutionsPerMinute (~AbbreviationMax) | Real | 1/min / 1/min | 30000 | 1 | 100000 | variável `n_max` |
| `C_A` | PhysicalCapacity (~StartingCapacitor) | Real | uF / F | 25 | 0.1 | 100 | variável `C_A` |
| `C_B` | PhysicalCapacity (~RunningCapacitor) | Real | uF / F | 10 | 0.1 | 100 | variável `C_B` |

- Saídas: `PIC_phi`; `rpm` Rotação [1/min] (diagrama 0); `rpm_mean` PhysicalRevolutionsPerMinute (ø) [1/min] (diagrama 1); `P_out` Potência [kW] (diagrama 2); `T_e` Torque eletromagnético [N.m] (diagrama 6); `mode` Estado (diagrama 4); `C` Capacidade [uF] (diagrama 5).
- Som ao mudar `mode`: switch.wav, switch.wav.

### Capacitor para motor `ET.Actuator.CapacitorMotor3`

- nome em inglês: Capacitor motor; domínios: elétrico.
- Símbolos da biblioteca: Capacitor para motor (Electrical engineering/Electronics / Rotating machines / AC machines).
- Conectores: `L` (rótulo 1), `N` (rótulo 2), `MR` (rótulo 3), `PE` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `params-calculation` |  | Integer |  | 0 |  |  | parâmetro de simulação |
| `B_m` |  | Real |  | 0.0019 |  |  |  |
| `C_m` |  | Real |  | 0.1 |  |  |  |
| `J` |  | Real |  | 1e-2 |  |  |  |
| `P` |  | Real |  | 4 |  |  |  |
| `R_s` |  | Real |  | 1 |  |  |  |
| `R_r` |  | Real |  | 23.0513 |  |  |  |
| `L_ms` |  | Real |  | 0.495508 |  |  |  |
| `L_ls` |  | Real |  | 0.01 |  |  |  |
| `L_lr` |  | Real |  | 0.01 |  |  |  |
| `rotationDirection` | Direção da rotação | RotationDirection |  | Right |  |  |  |
| `P_out_ref` | Potência | Real | kW / W | 0.25 | 0.001 | 100 | variável `P_out_N` |
| `rpm_ref` | Rotação | Real | 1/min / 1/min | 1400 | 1 | 30000 | variável `n_N` |
| `U_ref` | Tensão | Real | V / V | 230 | 1 | 10000 | variável `U_N` |
| `freq` | Frequência | Real | Hz / Hz | 50 | 30 | 100 | variável `f` |
| `i_ref` | Corrente | Real | A / A | 1.86 | 0.01 | 100 | variável `I_N` |
| `tau_ext` | Torque externo | Real | N.m / N.m | 0 | 0 | 100 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `T_ext` |
| `rpm_on` | PhysicalRevolutionsPerMinute (~Switch) | Real | 1/min / 1/min | 1000 | 1 | 100000 | variável `n_on` |
| `rpm_max` | PhysicalRevolutionsPerMinute (~AbbreviationMax) | Real | 1/min / 1/min | 30000 | 1 | 100000 | variável `n_max` |
| `C_A` | PhysicalCapacity (~StartingCapacitor) | Real | uF / F | 25 | 0.1 | 100 | variável `C_A` |
| `C_B` | PhysicalCapacity (~RunningCapacitor) | Real | uF / F | 10 | 0.1 | 100 | variável `C_B` |

- Saídas: `PIC_phi`; `rpm` Rotação [1/min] (diagrama 0); `rpm_mean` PhysicalRevolutionsPerMinute (ø) [1/min] (diagrama 1); `P_out` Potência [kW] (diagrama 2); `T_e` Torque eletromagnético [N.m] (diagrama 6); `mode` Estado (diagrama 4); `C` Capacidade [uF] (diagrama 5).

### Motor DC de imã permanente `ET.Actuator.DC_Motor_PermanentMagnet`

- nome em inglês: DC permanent-magnet motor; domínios: elétrico.
- Símbolos da biblioteca: Motor DC de imã permanente (Electrical engineering/Electronics / Rotating machines / Direct current machines); Motor DC de imã permanente (Electrical engineering/Electronics / Automotive technology / Actuators).
- Conectores: `LP` (rótulo 1), `LM` (rótulo 2), `MR` (rótulo 3), `MRI` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `params-calculation` |  | Integer |  | 0 |  |  | parâmetro de simulação |
| `k` |  | Real |  | 0.937941 |  |  |  |
| `R_a` |  | Real |  | 13.0878 |  |  |  |
| `B_m` |  | Real |  | 0.00117408 |  |  |  |
| `C_m` |  | Real |  | 0.01 |  |  |  |
| `J` |  | Real |  | 0.001 |  |  |  |
| `rotationDirection` | Direção da rotação | RotationDirection |  | Right |  |  |  |
| `P_out_ref` | Potência | Real | kW / W | 0.3 | 0.001 | 1000 | variável `P_out_N` |
| `rpm_ref` | Rotação | Real | 1/min / 1/min | 2000 | 1 | 30000 | variável `n_N` |
| `n0_nN` | n_0 : n_N | Real |  | 1.1 | 1.001 | 100 | variável `n0_nN` |
| `U_ref` | Tensão | Real | V / V | 220 | 1 | 10000 | variável `U_N` |
| `i_ref` | Corrente | Real | A / A | 1.8 | 0.01 | 100 | variável `I_N` |
| `tau_ext` | Torque externo | Real | N.m / N.m | 0 | 0 | 100 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `T_ext` |
| `rpm_max` | PhysicalRevolutionsPerMinute (~AbbreviationMax) | Real | 1/min / 1/min | 60000 | 1 | 100000 | variável `n_max` |
| `L_a` | Indutividade | Real | H / H | 0.01 | 0 | 10 | avançado; variável `L_a` |

- Saídas: `rpm` Rotação [1/min] (diagrama 0); `P_out` Potência [kW] (diagrama 1); `T_e` Torque eletromagnético [N.m] (diagrama 2); `PIC_phi`.

### Motor DC com excitação independente `ET.Actuator.DC_Motor_SeparatelyExcited`

- nome em inglês: DC separately excited motor; domínios: elétrico.
- Símbolos da biblioteca: Motor DC com excitação independente (Electrical engineering/Electronics / Rotating machines / Direct current machines).
- Conectores: `A1` (rótulo 1), `A2` (rótulo 2), `DE1` (rótulo 3), `DE2` (rótulo 4), `MR` (rótulo 5), `M` (rótulo 6), `T` (rótulo 7), `PE` (rótulo 8).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `params-calculation` |  | Integer |  | 0 |  |  | parâmetro de simulação |
| `R_f` |  | Real |  | 13.0878 |  |  |  |
| `R_a` |  | Real |  | 13.0878 |  |  |  |
| `L_af` |  | Real |  | 3.12647 |  |  |  |
| `B_m` |  | Real |  | 0.00117408 |  |  |  |
| `C_m` |  | Real |  | 0.01 |  |  |  |
| `J` |  | Real |  | 0.001 |  |  |  |
| `excitation` | Dados característicos | MotorExcitation |  | InParallel |  |  |  |
| `P_out_ref` | Potência | Real | kW / W | 0.3 | 0.001 | 1000 | variável `P_out_N` |
| `rpm_ref` | Rotação | Real | 1/min / 1/min | 2000 | 1 | 30000 | variável `n_N` |
| `n0_nN` | n_0 : n_N | Real |  | 1.1 | 1.001 | 100 | variável `n0_nN` |
| `U_a_ref` | Tensão | Real | V / V | 220 | 1 | 10000 | variável `U_a_N` |
| `i_a_ref` | Corrente | Real | A / A | 1.8 | 0.1 | 100 | variável `I_a_N` |
| `U_f_ref` | Tensão | Real | V / V | 220 | 1 | 10000 | variável `U_f_N` |
| `i_f_ref` | Corrente | Real | A / A | 0.3 | 0.01 | 100 | variável `I_f_N` |
| `tau_ext` | Torque externo | Real | N.m / N.m | 0 | 0 | 100 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `T_ext` |
| `rpm_max` | PhysicalRevolutionsPerMinute (~AbbreviationMax) | Real | 1/min / 1/min | 60000 | 1 | 100000 | variável `n_max` |
| `L_a` | Indutividade | Real | H / H | 0.01 | 1e-6 | 10 | avançado; variável `L_a` |
| `L_f` | Indutividade | Real | H / H | 0.01 | 1e-6 | 10 | avançado; variável `L_f` |

- Saídas: `PIC_phi`; `rpm` Rotação [1/min] (diagrama 0); `P_out` Potência [kW] (diagrama 1); `T_e` Torque eletromagnético [N.m] (diagrama 3).

### Série Motor DC `ET.Actuator.DC_SeriesMotor`

- nome em inglês: DC series motor; domínios: elétrico.
- Símbolos da biblioteca: Série Motor DC (Electrical engineering/Electronics / Rotating machines / Direct current machines); Série Motor DC (Electrical engineering/Electronics / Automotive technology / Actuators).
- Conectores: `LP` (rótulo 1), `LM` (rótulo 2), `MR` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `params-calculation` |  | Integer |  | 0 |  |  | parâmetro de simulação |
| `R_f` |  | Real |  | 13.0878 |  |  |  |
| `R_a` |  | Real |  | 13.0878 |  |  |  |
| `L_af` |  | Real |  | 3.12647 |  |  |  |
| `B_m` |  | Real |  | 0.00117408 |  |  |  |
| `C_m` |  | Real |  | 0.01 |  |  |  |
| `J` |  | Real |  | 0.001 |  |  |  |
| `rotationDirection` | Direção da rotação | RotationDirection |  | Right |  |  |  |
| `P_out_ref` | Potência | Real | kW / W | 0.3 | 0.001 | 1000 | variável `P_out_N` |
| `rpm_ref` | Rotação | Real | 1/min / 1/min | 2000 | 1 | 30000 | variável `n_N` |
| `n0_nN` | n_0 : n_N | Real |  | 1.7 | 1.001 | 100 | variável `n0_nN` |
| `U_a_ref` | Tensão | Real | V / V | 220 | 1 | 10000 | variável `U_N` |
| `i_a_ref` | Corrente | Real | A / A | 1.9 | 0.01 | 100 | variável `I_N` |
| `tau_ext` | Torque externo | Real | N.m / N.m | 0 | 0 | 100 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `T_ext` |
| `rpm_max` | PhysicalRevolutionsPerMinute (~AbbreviationMax) | Real | 1/min / 1/min | 60000 | 1 | 100000 | variável `n_max` |
| `L_a` | Indutividade | Real | H / H | 0.001 | 1e-6 | 10 | avançado; variável `L_a` |
| `L_f` | Indutividade | Real | H / H | 0.001 | 1e-6 | 10 | avançado; variável `L_f` |

- Saídas: `PIC_phi`; `rpm` Rotação [1/min] (diagrama 0); `P_out` Potência [kW] (diagrama 1); `T_e` Torque eletromagnético [N.m] (diagrama 3).

### Motor DC `ET.Actuator.DC_ShuntMotor`

- nome em inglês: DC shunt motor; domínios: elétrico.
- Símbolos da biblioteca: Motor DC (Electrical engineering/Electronics / Rotating machines / Direct current machines); Motor DC (Electrical engineering/Electronics / Automotive technology / Actuators).
- Conectores: `LP` (rótulo 1), `LM` (rótulo 2), `MR` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `params-calculation` |  | Integer |  | 0 |  |  | parâmetro de simulação |
| `R_f` |  | Real |  | 733.333 |  |  |  |
| `R_a` |  | Real |  | 13.0878 |  |  |  |
| `L_af` |  | Real |  | 3.12647 |  |  |  |
| `B_m` |  | Real |  | 0.00117408 |  |  |  |
| `C_m` |  | Real |  | 0.01 |  |  |  |
| `J` |  | Real |  | 0.001 |  |  |  |
| `rotationDirection` | Direção da rotação | RotationDirection |  | Right |  |  |  |
| `P_out_ref` | Potência | Real | kW / W | 0.3 | 0.001 | 1000 | variável `P_out_N` |
| `rpm_ref` | Rotação | Real | 1/min / 1/min | 2000 | 1 | 30000 | variável `n_N` |
| `n0_nN` | n_0 : n_N | Real |  | 1.1 | 1.001 | 100 | variável `n0_nN` |
| `U_a_ref` | Tensão | Real | V / V | 220 | 1 | 10000 | variável `U_a_N` |
| `i_a_ref` | Corrente | Real | A / A | 1.8 | 0.1 | 100 | variável `I_a_N` |
| `U_f_ref` | Tensão | Real | V / V | 220 | 1 | 10000 | variável `U_f_N` |
| `i_f_ref` | Corrente | Real | A / A | 0.3 | 0.01 | 100 | variável `I_f_N` |
| `tau_ext` | Torque externo | Real | N.m / N.m | 0 | 0 | 100 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `T_ext` |
| `rpm_max` | PhysicalRevolutionsPerMinute (~AbbreviationMax) | Real | 1/min / 1/min | 30000 | 1 | 100000 | variável `n_max` |
| `L_a` | Indutividade | Real | H / H | 0.01 | 1e-6 | 10 | avançado; variável `L_a` |
| `L_f` | Indutividade | Real | H / H | 0.01 | 1e-6 | 10 | avançado; variável `L_f` |

- Saídas: `PIC_phi`; `rpm` Rotação [1/min] (diagrama 0); `P_out` Potência [kW] (diagrama 1); `T_e` Torque eletromagnético [N.m] (diagrama 3).

### Motor DC `ET.Actuator.DCMotorSimple`

- nome em inglês: DC Motor; domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: Motor DC (Electrical Controls (IEC) / Actuators); Motor DC (Electrical Controls (ANSI/NEMA) / Actuators).
- Conectores: `p` (rótulo 1), `n` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `MExt` | Torque externo | Real | N.m / N.m | 0 | 0 | 20 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `T_ext` |
| `n_noload` | Rotação de marcha lenta | Real | 1/min / 1/min | 75 | 10 | 20000 | parâmetro de simulação; variável `rpm0` |

- Saídas: `rpm` Rotação [1/min] (diagrama 0).

### Bancada de teste `ET.Actuator.EngineTestBench`

- nome em inglês: Engine test bench; domínios: elétrico.
- Símbolos da biblioteca: Bancada de teste (Electrical engineering/Electronics / Rotating machines / Miscellaneous).
- Conectores: `MR` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `isOn` |  | Boolean |  | false |  |  | parâmetro de simulação; entrada externa |
| `controlledQuantity` | Variável controlada | ControlledQuantity |  | TorquePassive |  |  | parâmetro de simulação; entrada externa |
| `tau_in` | Torque | Real | N.m / N.m | 0 | -100 | 100 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `T_in` |
| `rpm_in` | Rotação | Real | 1/min / 1/min | 0 | -30000 | 30000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `n_in` |
| `tauMax` | PhysicalTorque (max) | Real | N.m / N.m | 100 | 0.1 | 100 | avançado; variável `T_max` |
| `J` | Momento de inércia | Real | kg.m2 / kg.m2 | 0.0001 | 1e-6 | 10 | avançado; variável `J` |

- Saídas: `minusRpm` Rotação [1/min] (diagrama 0); `tau_active` Torque [N.m] (diagrama 1).

### Solenóide `ET.Actuator.LinearSolenoid`

- nome em inglês: Solenoid; domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: Solenóide (Electrical Controls (IEC) / Actuators); Solenóide (Electrical Controls (ANSI/NEMA) / Actuators).
- Conectores: `p` (rótulo 1), `n` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `R` | Resistência | Real | Ohm / Ohm | 20 | 1 | 10000 | parâmetro de simulação; entrada externa; variável `R` |

- Saídas: `v` Tensão [V]; `i` Corrente [A].

### Motor assíncrono trifásico gaiola de esquilo `ET.Actuator.ThreePhaseSquirrelCageInductionMotor`

- nome em inglês: Three-phase current squirrel-cage asynchronous motor; domínios: elétrico.
- Símbolos da biblioteca: Motor assíncrono trifásico gaiola de esquilo (Electrical engineering/Electronics / Rotating machines / 3-phase machines).
- Conectores: `L1` (rótulo 1), `L2` (rótulo 2), `L3` (rótulo 3), `MR` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `params-calculation` |  | Integer |  | 0 |  |  | parâmetro de simulação |
| `B_m` |  | Real |  | 0.0019 |  |  |  |
| `C_m` |  | Real |  | 0.1 |  |  |  |
| `J` |  | Real |  | 0.001 |  |  |  |
| `R_s` |  | Real |  | 9.4 |  |  |  |
| `R_r` |  | Real |  | 7.1 |  |  |  |
| `L_ls` |  | Real |  | 0.032 |  |  |  |
| `L_lr` |  | Real |  | 0.032 |  |  |  |
| `L_ms` |  | Real |  | 0.37 |  |  |  |
| `P` |  | Real |  | 2 |  |  |  |
| `connectionType` | Fiação interna | ConnectionType_ACM |  | DeltaConnection |  |  | parâmetro de simulação; entrada externa |
| `P_out_ref` | Potência | Real | kW / W | 0.25 | 0.001 | 1000 | variável `P_out_N` |
| `rpm_ref` | Rotação | Real | 1/min / 1/min | 1350 | 1 | 10000 | variável `n_N` |
| `cos_phi_ref` | PhysicalPowerFactor cos φ | Real |  | 0.78 | 0.1 | 0.99 | variável `cos_phi_N` |
| `U_ref` | Tensão linha a linha | Real | V / V | 400 | 1 | 10000 | variável `U_N` |
| `i_ref` | Corrente de fase | Real | A / A | 0.77 | 0.1 | 100 | variável `I_N` |
| `freq` | Frequência | Real | Hz / Hz | 50 | 30 | 100 | variável `f` |
| `T0_TN` | T_0 : T_N | Real |  | 1.35 | 0.1 | 10 | avançado; variável `T0_TN` |
| `TB_TN` | T_B : T_N | Real |  | 1.58 | 0.1 | 10 | avançado; variável `TB_TN` |
| `tau_ext` | Torque externo | Real | N.m / N.m | 0 | 0 | 100 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `T_ext` |
| `rpm_max` | PhysicalRevolutionsPerMinute (~AbbreviationMax) | Real | 1/min / 1/min | 30000 | 1 | 100000 | variável `n_max` |

- Saídas: `PIC_phi`; `rpm` Rotação [1/min] (diagrama 0); `P_out` Potência [kW] (diagrama 1); `T_e` Torque eletromagnético [N.m] (diagrama 3).

### Motor assíncrono trifásico gaiola de esquilo `ET.Actuator.ThreePhaseSquirrelCageInductionMotor2`

- nome em inglês: Three-phase current squirrel-cage asynchronous motor; domínios: elétrico.
- Símbolos da biblioteca: Motor assíncrono trifásico gaiola de esquilo (Electrical engineering/Electronics / Rotating machines / 3-phase machines).
- Conectores: `L1` (rótulo 1), `L2` (rótulo 2), `L3` (rótulo 3), `M` (rótulo 4), `T` (rótulo 5), `PE` (rótulo 6), `MR` (rótulo 7).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `params-calculation` |  | Integer |  | 0 |  |  | parâmetro de simulação |
| `B_m` |  | Real |  | 0.0019 |  |  |  |
| `C_m` |  | Real |  | 0.1 |  |  |  |
| `J` |  | Real |  | 0.001 |  |  |  |
| `R_s` |  | Real |  | 9.4 |  |  |  |
| `R_r` |  | Real |  | 7.1 |  |  |  |
| `L_ls` |  | Real |  | 0.032 |  |  |  |
| `L_lr` |  | Real |  | 0.032 |  |  |  |
| `L_ms` |  | Real |  | 0.37 |  |  |  |
| `P` |  | Real |  | 2 |  |  |  |
| `connectionType` | Fiação interna | ConnectionType_ACM |  | DeltaConnection |  |  | parâmetro de simulação; entrada externa |
| `P_out_ref` | Potência | Real | kW / W | 0.25 | 0.001 | 1000 | variável `P_out_N` |
| `rpm_ref` | Rotação | Real | 1/min / 1/min | 1350 | 1 | 10000 | variável `n_N` |
| `cos_phi_ref` | PhysicalPowerFactor cos φ | Real |  | 0.78 | 0.1 | 0.99 | variável `cos_phi_N` |
| `U_ref` | Tensão linha a linha | Real | V / V | 400 | 1 | 10000 | variável `U_N` |
| `i_ref` | Corrente de fase | Real | A / A | 0.77 | 0.1 | 100 | variável `I_N` |
| `freq` | Frequência | Real | Hz / Hz | 50 | 30 | 100 | variável `f` |
| `T0_TN` | T_0 : T_N | Real |  | 1.35 | 0.1 | 10 | avançado; variável `T0_TN` |
| `TB_TN` | T_B : T_N | Real |  | 1.58 | 0.1 | 10 | avançado; variável `TB_TN` |
| `tau_ext` | Torque externo | Real | N.m / N.m | 0 | 0 | 100 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `T_ext` |
| `rpm_max` | PhysicalRevolutionsPerMinute (~AbbreviationMax) | Real | 1/min / 1/min | 30000 | 1 | 100000 | variável `n_max` |

- Saídas: `PIC_phi`; `rpm` Rotação [1/min] (diagrama 0); `P_out` Potência [kW] (diagrama 1); `T_e` Torque eletromagnético [N.m] (diagrama 3).

### Motor assíncrono trifásico gaiola de esquilo `ET.Actuator.ThreePhaseSquirrelCageInductionMotor3`

- nome em inglês: Three-phase current squirrel-cage asynchronous motor; domínios: elétrico.
- Símbolos da biblioteca: Motor assíncrono trifásico gaiola de esquilo (Electrical engineering/Electronics / Rotating machines / 3-phase machines).
- Conectores: `U1` (rótulo 1), `V1` (rótulo 2), `W1` (rótulo 3), `U2` (rótulo 4), `V2` (rótulo 5), `W2` (rótulo 6), `PE` (rótulo 7), `MR` (rótulo 8).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `params-calculation` |  | Integer |  | 0 |  |  | parâmetro de simulação |
| `B_m` |  | Real |  | 0.0019 |  |  |  |
| `C_m` |  | Real |  | 0.1 |  |  |  |
| `J` |  | Real |  | 0.001 |  |  |  |
| `R_s` |  | Real |  | 9.4 |  |  |  |
| `R_r` |  | Real |  | 7.1 |  |  |  |
| `L_ls` |  | Real |  | 0.032 |  |  |  |
| `L_lr` |  | Real |  | 0.032 |  |  |  |
| `L_ms` |  | Real |  | 0.37 |  |  |  |
| `P` |  | Real |  | 2 |  |  |  |
| `connectionType` |  | ConnectionType_ACM |  | DeltaConnection |  |  | parâmetro de simulação; entrada externa |
| `P_out_ref` | Potência | Real | kW / W | 0.25 | 0.001 | 1000 | variável `P_out_N` |
| `rpm_ref` | Rotação | Real | 1/min / 1/min | 1350 | 1 | 10000 | variável `n_N` |
| `cos_phi_ref` | PhysicalPowerFactor cos φ | Real |  | 0.78 | 0.1 | 0.99 | variável `cos_phi_N` |
| `U_ref` | Tensão linha a linha | Real | V / V | 400 | 1 | 10000 | variável `U_N` |
| `i_ref` | Corrente de fase | Real | A / A | 0.77 | 0.1 | 100 | variável `I_N` |
| `freq` | Frequência | Real | Hz / Hz | 50 | 30 | 100 | variável `f` |
| `T0_TN` | T_0 : T_N | Real |  | 1.35 | 0.1 | 10 | avançado; variável `T0_TN` |
| `TB_TN` | T_B : T_N | Real |  | 1.58 | 0.1 | 10 | avançado; variável `TB_TN` |
| `tau_ext` | Torque externo | Real | N.m / N.m | 0 | 0 | 100 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `T_ext` |
| `rpm_max` | PhysicalRevolutionsPerMinute (~AbbreviationMax) | Real | 1/min / 1/min | 30000 | 1 | 100000 | variável `n_max` |

- Saídas: `PIC_phi`; `rpm` Rotação [1/min] (diagrama 0); `P_out` Potência [kW] (diagrama 1); `T_e` Torque eletromagnético [N.m] (diagrama 3).

### Motor assíncrono trifásico gaiola de esquilo `ET.Actuator.ThreePhaseSquirrelCageInductionMotor4`

- nome em inglês: Three-phase current squirrel-cage asynchronous motor; domínios: elétrico.
- Símbolos da biblioteca: Motor assíncrono trifásico gaiola de esquilo (Electrical engineering/Electronics / Rotating machines / 3-phase machines).
- Conectores: `L1` (rótulo 1), `L2` (rótulo 2), `L3` (rótulo 3), `PE` (rótulo 4), `MR` (rótulo 5).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `params-calculation` |  | Integer |  | 0 |  |  | parâmetro de simulação |
| `B_m` |  | Real |  | 0.0019 |  |  |  |
| `C_m` |  | Real |  | 0.1 |  |  |  |
| `J` |  | Real |  | 0.001 |  |  |  |
| `R_s` |  | Real |  | 9.4 |  |  |  |
| `R_r` |  | Real |  | 7.1 |  |  |  |
| `L_ls` |  | Real |  | 0.032 |  |  |  |
| `L_lr` |  | Real |  | 0.032 |  |  |  |
| `L_ms` |  | Real |  | 0.37 |  |  |  |
| `P` |  | Real |  | 2 |  |  |  |
| `connectionType` | Fiação interna | ConnectionType_ACM |  | DeltaConnection |  |  | parâmetro de simulação; entrada externa |
| `P_out_ref` | Potência | Real | kW / W | 0.25 | 0.001 | 1000 | variável `P_out_N` |
| `rpm_ref` | Rotação | Real | 1/min / 1/min | 1350 | 1 | 10000 | variável `n_N` |
| `cos_phi_ref` | PhysicalPowerFactor cos φ | Real |  | 0.78 | 0.1 | 0.99 | variável `cos_phi_N` |
| `U_ref` | Tensão linha a linha | Real | V / V | 400 | 1 | 10000 | variável `U_N` |
| `i_ref` | Corrente de fase | Real | A / A | 0.77 | 0.1 | 100 | variável `I_N` |
| `freq` | Frequência | Real | Hz / Hz | 50 | 30 | 100 | variável `f` |
| `T0_TN` | T_0 : T_N | Real |  | 1.35 | 0.1 | 10 | avançado; variável `T0_TN` |
| `TB_TN` | T_B : T_N | Real |  | 1.58 | 0.1 | 10 | avançado; variável `TB_TN` |
| `tau_ext` | Torque externo | Real | N.m / N.m | 0 | 0 | 100 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `T_ext` |
| `rpm_max` | PhysicalRevolutionsPerMinute (~AbbreviationMax) | Real | 1/min / 1/min | 30000 | 1 | 100000 | variável `n_max` |

- Saídas: `PIC_phi`; `rpm` Rotação [1/min] (diagrama 0); `P_out` Potência [kW] (diagrama 1); `T_e` Torque eletromagnético [N.m] (diagrama 3).

### Motor síncrono `ET.Actuator.ThreePhaseSynchronousMotor`

- nome em inglês: Synchronous motor; domínios: elétrico.
- Símbolos da biblioteca: Motor síncrono (Electrical engineering/Electronics / Rotating machines / 3-phase machines).
- Conectores: `L1` (rótulo 1), `L2` (rótulo 2), `L3` (rótulo 3), `L` (rótulo 4), `N` (rótulo 5), `MR` (rótulo 6).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `params-calculation` |  | Integer |  | 0 |  |  | parâmetro de simulação |
| `B_m` |  | Real |  | 0.0019 |  |  |  |
| `C_m` |  | Real |  | 0.1 |  |  |  |
| `P` |  | Real |  | 4 |  |  |  |
| `J` |  | Real |  | 0.001 |  |  |  |
| `R_s` |  | Real |  | 1 |  |  |  |
| `L_ls` |  | Real |  | 0.001 |  |  |  |
| `L_mq` |  | Real |  | 0.0009 |  |  |  |
| `L_md` |  | Real |  | 0.0009 |  |  |  |
| `L_lfd` |  | Real |  | 0.01 |  |  |  |
| `R_kd` |  | Real |  | 1 |  |  |  |
| `L_lkd` |  | Real |  | 0.0001 |  |  |  |
| `R_kq1` |  | Real |  | 1 |  |  |  |
| `L_lkq1` |  | Real |  | 0.0001 |  |  |  |
| `R_kq2` |  | Real |  | 1 |  |  |  |
| `L_lkq2` |  | Real |  | 0.0001 |  |  |  |
| `connectionType` | Fiação interna | ConnectionType_ACM |  | StarConnection |  |  | parâmetro de simulação; entrada externa |
| `P_out_ref` | Potência | Real | kW / W | 0.3 | 0.001 | 1000 | variável `P_out_N` |
| `rpm_ref` | Rotação | Real | 1/min / 1/min | 1500 | 1 | 10000 | variável `n_N` |
| `cos_phi_ref` | PhysicalPowerFactor cos φ | Real |  | 0.97 | 0.1 | 1 | variável `cos_phi_N` |
| `U_a_ref` | Tensão linha a linha | Real | V / V | 400 | 1 | 10000 | variável `U_a_N` |
| `i_a_ref` | Corrente de fase | Real | A / A | 0.66 | 0.1 | 100 | variável `I_a_N` |
| `freq` | Frequência | Real | Hz / Hz | 50 | 30 | 100 | variável `f` |
| `U_f_max` | ElectricVoltage (~AbbreviationMax) | Real | V / V | 150 | 1 | 10000 | variável `U_f_max` |
| `i_f_max` | ElectricCurrent (~AbbreviationMax) | Real | A / A | 0.95 | 0.1 | 100 | variável `I_f_max` |
| `IfN_Ifmax` | I_f : I_f_max | Real |  | 0.5 | 0.01 | 1 | variável `IfN_Ifmax` |
| `tau_ext` | Torque externo | Real | N.m / N.m | 0 | 0 | 100 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `T_ext` |
| `rpm_max` | PhysicalRevolutionsPerMinute (~AbbreviationMax) | Real | 1/min / 1/min | 30000 | 1 | 100000 | variável `n_max` |

- Saídas: `PIC_phi`; `rpm` Rotação [1/min] (diagrama 0); `P_out` Potência [kW] (diagrama 1); `T_e` Torque eletromagnético [N.m] (diagrama 3).

### Motor síncrono `ET.Actuator.ThreePhaseSynchronousMotor2`

- nome em inglês: Synchronous motor; domínios: elétrico.
- Símbolos da biblioteca: Motor síncrono (Electrical engineering/Electronics / Rotating machines / 3-phase machines).
- Conectores: `L1` (rótulo 1), `L2` (rótulo 2), `L3` (rótulo 3), `L` (rótulo 4), `N` (rótulo 5), `M` (rótulo 6), `T` (rótulo 7), `PE` (rótulo 8), `MR` (rótulo 9).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `params-calculation` |  | Integer |  | 0 |  |  | parâmetro de simulação |
| `B_m` |  | Real |  | 0.0019 |  |  |  |
| `C_m` |  | Real |  | 0.1 |  |  |  |
| `P` |  | Real |  | 4 |  |  |  |
| `J` |  | Real |  | 0.001 |  |  |  |
| `R_s` |  | Real |  | 1 |  |  |  |
| `L_ls` |  | Real |  | 0.001 |  |  |  |
| `L_mq` |  | Real |  | 0.0009 |  |  |  |
| `L_md` |  | Real |  | 0.0009 |  |  |  |
| `L_lfd` |  | Real |  | 0.01 |  |  |  |
| `R_kd` |  | Real |  | 1 |  |  |  |
| `L_lkd` |  | Real |  | 0.0001 |  |  |  |
| `R_kq1` |  | Real |  | 1 |  |  |  |
| `L_lkq1` |  | Real |  | 0.0001 |  |  |  |
| `R_kq2` |  | Real |  | 1 |  |  |  |
| `L_lkq2` |  | Real |  | 0.0001 |  |  |  |
| `connectionType` | Fiação interna | ConnectionType_ACM |  | StarConnection |  |  | parâmetro de simulação; entrada externa |
| `P_out_ref` | Potência | Real | kW / W | 0.3 | 0.001 | 1000 | variável `P_out_N` |
| `rpm_ref` | Rotação | Real | 1/min / 1/min | 1500 | 1 | 10000 | variável `n_N` |
| `cos_phi_ref` | PhysicalPowerFactor cos φ | Real |  | 0.97 | 0.1 | 1 | variável `cos_phi_N` |
| `U_a_ref` | Tensão linha a linha | Real | V / V | 400 | 1 | 10000 | variável `U_a_N` |
| `i_a_ref` | Corrente de fase | Real | A / A | 0.66 | 0.1 | 100 | variável `I_a_N` |
| `freq` | Frequência | Real | Hz / Hz | 50 | 30 | 100 | variável `f` |
| `U_f_max` | ElectricVoltage (~AbbreviationMax) | Real | V / V | 150 | 1 | 10000 | variável `U_f_max` |
| `i_f_max` | ElectricCurrent (~AbbreviationMax) | Real | A / A | 0.95 | 0.1 | 100 | variável `I_f_max` |
| `IfN_Ifmax` | I_f : I_f_max | Real |  | 0.5 | 0.01 | 1 | variável `IfN_Ifmax` |
| `tau_ext` | Torque externo | Real | N.m / N.m | 0 | 0 | 100 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `T_ext` |
| `rpm_max` | PhysicalRevolutionsPerMinute (~AbbreviationMax) | Real | 1/min / 1/min | 30000 | 1 | 100000 | variável `n_max` |

- Saídas: `PIC_phi`; `rpm` Rotação [1/min] (diagrama 0); `P_out` Potência [kW] (diagrama 1); `T_e` Torque eletromagnético [N.m] (diagrama 3).

### Motor assíncrono bifásico gaiola de esquilo `ET.Actuator.TwoPhaseSquirrelCageInductionMotor`

- nome em inglês: Two-phase current squirrel-cage asynchronous motor; domínios: elétrico.
- Conectores: `L1` (rótulo 1), `L2` (rótulo 2), `N` (rótulo 3), `MR` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `tau_ext` | Torque externo | Real | N.m / N.m | 0 | 0 | 100 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `T_ext` |
| `rpm_max` | PhysicalRevolutionsPerMinute (~AbbreviationMax) | Real | 1/min / 1/min | 30000 | 1 | 100000 | variável `rpm_max` |
| `R_s` | Resistência | Real | Ohm / Ohm | 1.2 | 0.01 | 10000 | parâmetro de simulação; variável `R_s` |
| `R_r` | Resistência | Real | Ohm / Ohm | 1.5 | 0.01 | 10000 | parâmetro de simulação; variável `R_r` |
| `L_ls` | Indutancia | Real | H / H | 0.02 | 0.001 | 10 | parâmetro de simulação; variável `L_ls` |
| `L_lr` | Indutancia | Real | H / H | 0.02 | 0.001 | 10 | parâmetro de simulação; variável `L_lr` |
| `L_ms` | Indutância de magnetização | Real | H / H | 0.16 | 0.001 | 10 | parâmetro de simulação; variável `L_ms` |
| `P` | Número de pólos | Real |  | 4 | 2 | 128 | variável `P` |
| `J` | Momento de inércia | Real | kg.m2 / kg.m2 | 0.005 | 1e-6 | 10 | variável `J` |
| `B_m` | Atrito viscoso | Real | N.m.s/rad / N.m.s/rad | 1e-4 | 1e-7 | 0.1 | variável `B_m` |
| `C_m` | Força de atrito em Coulomb | Real | N.m / N.m | 0.01 | 0 | 10 | variável `C_m` |

- Saídas: `PIC_phi`; `rpm` Rotação [1/min] (diagrama 1); `T_e` Torque eletromagnético [N.m] (diagrama 1).

### Motor universal `ET.Actuator.UniversalMotor`

- nome em inglês: Universal motor; domínios: elétrico.
- Símbolos da biblioteca: Motor universal (Electrical engineering/Electronics / Rotating machines / AC machines); Motor universal (Electrical engineering/Electronics / Automotive technology / Actuators).
- Conectores: `LP` (rótulo 1), `LM` (rótulo 2), `MR` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `params-calculation` |  | Integer |  | 0 |  |  | parâmetro de simulação |
| `R` |  | Real |  | 13.0878 |  |  |  |
| `L_af` |  | Real |  | 1 |  |  |  |
| `L` |  | Real |  | 0.1 |  |  |  |
| `B_m` |  | Real |  | 0.00117408 |  |  |  |
| `C_m` |  | Real |  | 0.01 |  |  |  |
| `J` |  | Real |  | 0.001 |  |  |  |
| `voltageType` | Dados característicos | VoltageType |  | AC |  |  |  |
| `rotationDirection` | Direção da rotação | RotationDirection |  | Right |  |  |  |
| `P_out_ref` | Potência | Real | kW / W | 0.2 | 0.001 | 1000 | variável `P_out_N` |
| `rpm_ref` | Rotação | Real | 1/min / 1/min | 3000 | 1 | 30000 | variável `n_N` |
| `UAC_UDC` | U_N_AC : U_N_DC | Real |  | 1.643 | 1 | 10 | variável `UNAC_UNDC` |
| `n0_nN` | n_0 : n_N | Real |  | 1.5 | 1.001 | 100 | variável `n0_nN` |
| `U_ref` | Tensão | Real | V / V | 230 | 1 | 10000 | variável `U_N` |
| `i_ref` | ElectricCurrent (RMS) | Real | A / A | 3 | 0.01 | 100 | variável `I_N` |
| `freq` | Frequência | Real | Hz / Hz | 50 | 30 | 100 | variável `f` |
| `tau_ext` | Torque externo | Real | N.m / N.m | 0 | 0 | 100 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `T_ext` |
| `rpm_max` | PhysicalRevolutionsPerMinute (~AbbreviationMax) | Real | 1/min / 1/min | 60000 | 1 | 100000 | variável `n_max` |

- Saídas: `PIC_phi`; `rpm` Rotação [1/min] (diagrama 0); `rpm_mean` PhysicalRevolutionsPerMinute (ø) [1/min] (diagrama 1); `P_out` Potência [kW] (diagrama 2); `T_e` Torque eletromagnético [N.m] (diagrama 4).

### Motor universal `ET.Actuator.UniversalMotor2`

- nome em inglês: Universal motor; domínios: elétrico.
- Símbolos da biblioteca: Motor universal (Electrical engineering/Electronics / Rotating machines / AC machines).
- Conectores: `A1` (rótulo 1), `A2` (rótulo 2), `DE1` (rótulo 3), `DE2` (rótulo 4), `M` (rótulo 5), `T` (rótulo 6), `PE` (rótulo 7), `MR` (rótulo 8).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `params-calculation` |  | Integer |  | 0 |  |  | parâmetro de simulação |
| `R` |  | Real |  | 13.0878 |  |  |  |
| `L_af` |  | Real |  | 1 |  |  |  |
| `L` |  | Real |  | 0.1 |  |  |  |
| `B_m` |  | Real |  | 0.00117408 |  |  |  |
| `C_m` |  | Real |  | 0.01 |  |  |  |
| `J` |  | Real |  | 0.001 |  |  |  |
| `voltageType` | Dados característicos | VoltageType |  | AC |  |  |  |
| `P_out_ref` | Potência | Real | kW / W | 0.2 | 0.001 | 1000 | variável `P_out_N` |
| `rpm_ref` | Rotação | Real | 1/min / 1/min | 3000 | 1 | 30000 | variável `n_N` |
| `UAC_UDC` | U_N_AC : U_N_DC | Real |  | 1.643 | 1 | 10 | variável `UNAC_UNDC` |
| `n0_nN` | n_0 : n_N | Real |  | 1.5 | 1.001 | 100 | variável `n0_nN` |
| `U_ref` | Tensão | Real | V / V | 230 | 1 | 10000 | variável `U_N` |
| `i_ref` | ElectricCurrent (RMS) | Real | A / A | 3 | 0.01 | 100 | variável `I_N` |
| `freq` | Frequência | Real | Hz / Hz | 50 | 30 | 100 | variável `f` |
| `tau_ext` | Torque externo | Real | N.m / N.m | 0 | 0 | 100 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `T_ext` |
| `rpm_max` | PhysicalRevolutionsPerMinute (~AbbreviationMax) | Real | 1/min / 1/min | 60000 | 1 | 100000 | variável `n_max` |

- Saídas: `PIC_phi`; `rpm` Rotação [1/min] (diagrama 0); `rpm_mean` PhysicalRevolutionsPerMinute (ø) [1/min] (diagrama 1); `P_out` Potência [kW] (diagrama 2); `T_e` Torque eletromagnético [N.m] (diagrama 4).

### Capacitor `ET.Basic.Capacitor`

- domínios: elétrico.
- Símbolos da biblioteca: Capacitor (Electrical engineering/Electronics / Passive components (IEC)); Capacitor (Electrical engineering/Electronics / Passive components (ANSI/NEMA)); Capacitor (Electrical engineering/Electronics / Automotive technology / Passive components (IEC)).
- Conectores: `p` (rótulo 1), `n` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `C` | Capacidade | Real | uF / F | 1 | 1E-4 | 1E7 | parâmetro de simulação; entrada externa; variável `C` |

- Saídas: `v` Tensão [V] (diagrama 0); `i` Corrente [A] (diagrama 1).

### Capacitor polarizado `ET.Basic.CapacitorPol`

- nome em inglês: Capacitor, polarized; domínios: elétrico.
- Símbolos da biblioteca: Capacitor polarizado (Electrical engineering/Electronics / Passive components (IEC)); Capacitor polarizado (Electrical engineering/Electronics / Passive components (ANSI/NEMA)).
- Conectores: `p` (rótulo 1), `n` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `C` | Capacidade | Real | uF / F | 1 | 1E-4 | 1E7 | parâmetro de simulação; entrada externa; variável `C` |

- Saídas: `v` Tensão [V] (diagrama 0); `i` Corrente [A] (diagrama 1).

### Indutor `ET.Basic.Inductor`

- nome em inglês: Inductor; domínios: elétrico.
- Símbolos da biblioteca: Indutor (Electrical engineering/Electronics / Passive components (IEC)); Indutor (Electrical engineering/Electronics / Passive components (ANSI/NEMA)); Indutor (Electrical engineering/Electronics / Automotive technology / Passive components (IEC)).
- Conectores: `p` (rótulo 1), `n` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `L` | Indutividade | Real | mH / H | 100 | 1E-3 | 1E4 | parâmetro de simulação; entrada externa; variável `L` |
| `R` | Resistência | Real | Ohm / Ohm | 0 | 0 | 1E8 | variável `R` |

- Saídas: `v` Tensão [V] (diagrama 0); `i` Corrente [A] (diagrama 1).

### Potenciômetro `ET.Basic.Potentiometer`

- nome em inglês: Potentiometer; domínios: elétrico.
- Símbolos da biblioteca: Potenciômetro (Electrical engineering/Electronics / Passive components (IEC)); Potenciômetro (Electrical engineering/Electronics / Passive components (ANSI/NEMA)); Potenciômetro (Electrical engineering/Electronics / Automotive technology / Passive components (IEC)).
- Conectores: `p` (rótulo 1), `n` (rótulo 2), `d` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `position` | Posição do potenciômetro | Real | % | 0 | 0 | 100 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `pos` |
| `R` | Resistência | Real | kOhm / Ohm | 1 | 1E-4 | 100000 | variável `R` |
| `Rmin` | Resistência de proteção | Real | Ohm / Ohm | 1e-6 | 1E-6 | 1000 | variável `Rs` |

- Saídas: `PIC_x`.
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Valor de resistência incorreto; 2 = Valor de posição incorreto.
- Parâmetros de falha: `R_err` Resistência [Ohm] padrão 10, faixa 1e-3 a 1E8; `pos_err` Posição do potenciômetro [%] padrão 50, faixa 0 a 100.

### Sensor de pressão `ET.Basic.PressureSensor`

- nome em inglês: Pressure sensor; domínios: elétrico.
- Símbolos da biblioteca: Sensor de pressão (Electrical engineering/Electronics / Automotive technology / Sensors).
- Conectores: `p` (rótulo 1), `n` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `F` | Força externa | Real | N / N | 0 | 0 | 10000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `F` |
| `F_min` | PhysicalExternalForce (~AbbreviationMin) | Real | N / N | 0 | 0 | 10000 | avançado; variável `F_min` |
| `F_max` | PhysicalExternalForce (~AbbreviationMax) | Real | N / N | 1 | 1e-3 | 10000 | avançado; variável `F_max` |
| `R1` | ElectricResistance (F_min) | Real | kOhm / Ohm | 900 | 1 | 1e5 | avançado; variável `R1` |
| `R2` | ElectricResistance (F_max) | Real | kOhm / Ohm | 11.1 | 1 | 1e5 | avançado; variável `R2` |
| `A` | Área | Real | cm2 / cm2 | 0.25 | 0.01 | 1000 | variável `A` |

- Saídas: `p_out` Pressão [bar] (diagrama 1); `R` Resistência [Ohm] (diagrama 2); `U` Tensão [V] (diagrama 3); `I` Corrente [A] (diagrama 4); `P` Potência [W] (diagrama 5); `showSimLayers`; `PIC_y`; `PIC_ys`.

### Resistor `ET.Basic.Resistor`

- domínios: elétrico.
- Símbolos da biblioteca: Resistor (Electrical engineering/Electronics / Passive components (IEC)); Resistor (Electrical engineering/Electronics / Passive components (ANSI/NEMA)); Resistor (Electrical engineering/Electronics / Automotive technology / Passive components (IEC)).
- Conectores: `p` (rótulo 1), `n` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `R` | Resistência | Real | Ohm / Ohm | 100 | 1e-3 | 1E8 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `R` |
| `showArrow` | Show arrow | Boolean |  | false |  |  | só edição |

- Saídas: `v` Tensão [V] (diagrama 0); `i` Corrente [A] (diagrama 1); `lossPower` Potência [W] (diagrama 2).
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Valor de resistência incorreto; 2 = Corrente interrompida.
- Parâmetros de falha: `R_err` Resistência [Ohm] padrão 100, faixa 1e-3 a 1E8.

### Resistor HMF `ET.Basic.ResistorHFM`

- nome em inglês: Hot-film air-mass meter; domínios: elétrico.
- Símbolos da biblioteca: Resistor HMF (Electrical engineering/Electronics / Automotive technology / Sensors).
- Conectores: `p` (rótulo 1), `n` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `airflow` | Fluxo de ar | Real |  | 0 | 0 | 1 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `f` |

- Saídas: `T` Temperatura [°C] (diagrama 1); `R` Resistência [Ohm] (diagrama 2); `U` Tensão [V] (diagrama 3); `I` Corrente [A] (diagrama 4); `P` Potência [W] (diagrama 5); `showSimLayers`; `PIC_x`.

### Resistência variável pelo índice de luminosidade (LDR) `ET.Basic.ResistorLDR`

- nome em inglês: Resistor, light-dependent (LDR); domínios: elétrico.
- Símbolos da biblioteca: Resistência variável pelo índice de luminosidade (LDR) (Electrical engineering/Electronics / Passive components (IEC)); Resistência variável pelo índice de luminosidade (LDR) (Electrical engineering/Electronics / Passive components (ANSI/NEMA)); Resistência variável pelo índice de luminosidade (LDR) (Electrical engineering/Electronics / Automotive technology / Passive components (IEC)).
- Conectores: `p` (rótulo 1), `n` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `sig_color` | Cor do sinal | Integer |  | 65535 |  |  | variável `color` |
| `lightIntensity` | Intensidade da luz | Real | % | 0 | 0 | 100 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `level` |
| `R_min` | Resistência Mín. | Real | Ohm / Ohm | 183 | 1 | 1E6 | parâmetro de simulação; entrada externa; variável `R_min` |
| `R_max` | Resistência Máx. | Real | Ohm / Ohm | 34324 | 1 | 1E6 | parâmetro de simulação; entrada externa; variável `R_max` |

- Saídas: `v` Tensão [V] (diagrama 0); `i` Corrente [A] (diagrama 1); `lossPower` Potência [W]; `R` Resistência [Ohm]; `indicatorHalo`; `PIC_Halo`.

### Resistência variável por temperatura (NTC) `ET.Basic.ResistorNTC`

- nome em inglês: Resistor, temperature-dependent (NTC); domínios: elétrico.
- Conectores: `p` (rótulo 1), `n` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `R_ref` | Resistência de Referência | Real | Ohm / Ohm | 5208 | 1 | 1E6 | parâmetro de simulação; entrada externa; variável `R_ref` |
| `alpha` |  | Real | 1/K / 1/K | -0.007 |  |  | parâmetro de simulação; entrada externa |
| `C` |  | Real | J/K / J/K | 0.01 |  |  |  |
| `G` |  | Real | W/K / W/K | 0.01 |  |  |  |
| `T_ref` | Temperatura de referência | Real | °C / K | 23 | 0 | 100 | variável `T_ref` |

- Saídas: `Q_env` [W]; `R` Resistência [Ohm]; `v` Tensão [V] (diagrama 0); `i` Corrente [A] (diagrama 1); `lossPower` Potência [W]; `T` Temperatura [°C] (diagrama 2).

### Resistência variável por temperatura (NTC) `ET.Basic.ResistorNTC2`

- nome em inglês: Resistor, temperature-dependent (NTC); domínios: elétrico.
- Símbolos da biblioteca: Resistência variável por temperatura (NTC) (Electrical engineering/Electronics / Passive components (IEC)); Resistência variável por temperatura (NTC) (Electrical engineering/Electronics / Passive components (ANSI/NEMA)); Resistência variável por temperatura (NTC) (Electrical engineering/Electronics / Automotive technology / Passive components (IEC)).
- Conectores: `p` (rótulo 1), `n` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `T_env` | Temperatura ambiente | Real | °C / K | 22 | -40 | 140 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `T_e` |
| `R1` | ElectricResistanceRef 1 (-40 °C) | Real | Ohm / Ohm | 147560 | 1 | 1E7 | variável `R1` |
| `R2` | ElectricResistanceRef 2 (0 °C) | Real | Ohm / Ohm | 15040 | 1 | 1E7 | variável `R2` |
| `R3` | ElectricResistanceRef 3 (20 °C) | Real | Ohm / Ohm | 5855 | 1 | 1E7 | variável `R3` |
| `R4` | ElectricResistanceRef 4 (120 °C) | Real | Ohm / Ohm | 187.9 | 1 | 1E7 | variável `R4` |
| `tau` | Constante de tempo térmico | Real | s / s | 15 | 0.001 | 1000 | avançado; variável `tau` |
| `delta` | Fator de dissipação | Real | W/K / W/K | 0.0156 | 1e-5 | 1 | avançado; variável `delta` |

- Saídas: `T_env2` Temperatura [°C] (diagrama 0); `T` Temperatura [°C] (diagrama 1); `R` Resistência [Ohm] (diagrama 2); `U` Tensão [V] (diagrama 3); `I` Corrente [A] (diagrama 4); `P` Potência [W] (diagrama 5); `showScale`; `PIC_x`.

### Resistência variável por temperatura (PTC) `ET.Basic.ResistorPTC`

- nome em inglês: Resistor, temperature-dependent (PTC); domínios: elétrico.
- Símbolos da biblioteca: Resistência variável por temperatura (PTC) (Electrical engineering/Electronics / Passive components (IEC)); Resistência variável por temperatura (PTC) (Electrical engineering/Electronics / Passive components (ANSI/NEMA)); Resistência variável por temperatura (PTC) (Electrical engineering/Electronics / Automotive technology / Passive components (IEC)).
- Conectores: `p` (rótulo 1), `n` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `T_env` | Temperatura ambiente | Real | °C / K | 22 | -40 | 140 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `T_e` |
| `T_0` | Temperatura de referência | Real | °C / K | -40 | -80 | 300 | variável `T_0` |
| `R_0` | Resistência de Referência | Real | Ohm / Ohm | 105 | 1 | 1E7 | variável `R_0` |
| `T_C` | Temperatura de referência | Real | °C / K | 20 | -80 | 300 | variável `T_C` |
| `R_C` | Resistência de Referência | Real | Ohm / Ohm | 63 | 1 | 1E7 | variável `R_C` |
| `T_1` | Temperatura de referência | Real | °C / K | 80 | -80 | 300 | variável `T_1` |
| `R_1` | Resistência de Referência | Real | Ohm / Ohm | 22000 | 1 | 1E7 | variável `R_1` |
| `tau` | Constante de tempo térmico | Real | s / s | 5 | 0.001 | 1000 | avançado; variável `tau` |
| `delta` | Fator de dissipação | Real | W/K / W/K | 7.5e-4 | 1e-5 | 1 | avançado; variável `delta` |

- Saídas: `T_env2` Temperatura [°C] (diagrama 0); `T` Temperatura [°C] (diagrama 1); `R` Resistência [Ohm] (diagrama 2); `U` Tensão [V] (diagrama 3); `I` Corrente [A] (diagrama 4); `P` Potência [W] (diagrama 5); `showScale`; `PIC_x`.

### Resistência variável por tensão (VDR) `ET.Basic.ResistorVDR`

- nome em inglês: Resistor, voltage-dependent (VDR); domínios: elétrico.
- Símbolos da biblioteca: Resistência variável por tensão (VDR) (Electrical engineering/Electronics / Passive components (IEC)); Resistência variável por tensão (VDR) (Electrical engineering/Electronics / Passive components (ANSI/NEMA)).
- Conectores: `p` (rótulo 1), `n` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `beta` |  | Real |  | 0.049469338327212210 | 0.01 | 2 |  |
| `C` |  | Real |  | 26.951295678755116 | 0.1 | 100 |  |

- Saídas: `R` Resistência [Ohm]; `v` Tensão [V] (diagrama 0); `i` Corrente [A] (diagrama 1); `lossPower` Potência [W] (diagrama 2).

### Transformador `ET.Basic.Transformer`

- nome em inglês: Transformer; domínios: elétrico.
- Símbolos da biblioteca: Transformador (Electrical engineering/Electronics / Passive components (IEC)); Transformador (Electrical engineering/Electronics / Passive components (ANSI/NEMA)); Transformador (Electrical engineering/Electronics / Electrical installation).
- Conectores: `p1` (rótulo 1), `n1` (rótulo 2), `p2` (rótulo 3), `n2` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `modelLevel` | Modelo físico | Integer |  | 1 |  |  | variável `type` |
| `L1` | PhysicalInductance 1 | Real | mH / H | 595 | 1E-3 | 1E4 | variável `L1` |
| `nc1` | PhysicalWindings 1 | Real |  | 600 | 1E-3 | 5E4 | variável `N1` |
| `nc2` | PhysicalWindings 2 | Real |  | 200 | 1E-3 | 5E4 | variável `N2` |
| `k` | Coeficiente de acoplamento | Real |  | 0.9 | 0 | 1 | variável `k` |
| `R1` | ElectricResistance 1 | Real | Ohm / Ohm | 0.01 | 1e-3 | 1E8 | avançado; variável `R1` |
| `R2` | ElectricResistance 2 | Real | Ohm / Ohm | 0.01 | 1e-3 | 1E8 | avançado; variável `R2` |
| `showCoreLine` | Show iron core line | Boolean |  | true |  |  | só edição |
| `showPolarity` | Show polarity | Boolean |  | true |  |  | só edição |

- Saídas: `v1` [V]; `v2` [V]; `i1` [A]; `i2` [A].

### Transformador `ET.Basic.TransformerPE`

- nome em inglês: Transformer; domínios: elétrico.
- Símbolos da biblioteca: Transformador (Electrical engineering/Electronics / Electrical installation).
- Conectores: `p1` (rótulo 1), `n1` (rótulo 2), `p2` (rótulo 3), `n2` (rótulo 4), `PE` (rótulo 5).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `modelLevel` | Modelo físico | Integer |  | 1 |  |  | variável `type` |
| `L1` | PhysicalInductance 1 | Real | mH / H | 595 | 1E-3 | 1E4 | variável `L1` |
| `nc1` | PhysicalWindings 1 | Real |  | 600 | 1E-3 | 5E4 | variável `N1` |
| `nc2` | PhysicalWindings 2 | Real |  | 200 | 1E-3 | 5E4 | variável `N2` |
| `k` | Coeficiente de acoplamento | Real |  | 0.9 | 0 | 1 | variável `k` |

- Saídas: `v1` [V]; `v2` [V]; `i1` [A]; `i2` [A].

### Wire `ET.Basic.Wire`

- domínios: pneumático, hidráulico, elétrico.
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `L` | Comprimento | Real | m / m | 0.5 | 0.01 | 1000 | só edição; variável `L` |
| `d` | Diâmetro interno | Real | mm / m | 2.5 | 0.1 | 100 | só edição; variável `d` |
| `a` | Corte Transversal | Real | mm2 / mm2 | 4.9087 | 0.007854 | 7854 | só edição; variável `a` |
| `rho` | Resistência específica | Real | Ohm.mm2/m / Ohm.mm2/m | 0.0178 | 0.001 | 1 | só edição; variável `rho` |
| `R` | Resistência | Real | Ohm / Ohm | 0.0018131 | 1e-4 | 1e6 | variável `R` |
| `model-type` | Modelo físico | Integer |  | 0 |  |  | só edição; variável `type` |
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Corrente interrompida; 2 = Valor de resistência incorreto; 3 = Curto circuito para terra.
- Parâmetros de falha: `R_err` Resistência [Ohm] padrão 100, faixa 1e-3 a 1E8.

### Elemento de Adição `ET.Blocks.Add3Amplifier`

- nome em inglês: Add3 element; domínios: elétrico.
- Símbolos da biblioteca: Elemento de Adição (Electrical engineering/Electronics / Controller / Controller (block diagram)).
- Conectores: `u` (rótulo 1), `y` (rótulo 2), `x` (rótulo 5), `w` (rótulo 6).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `R_In` | R In | Real | Ohm / Ohm | 1000000000 |  |  | parâmetro de simulação; entrada externa |
| `R_Out` | R Out | Real | Ohm / Ohm | 100 |  |  | parâmetro de simulação; entrada externa |
| `offset` | Deslocamento y | Real | V / V | 0 | -5 | 5 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `off` |

- Saídas: `vIn` ElectricVoltage (in [1]) [V] (diagrama 0); `vIn2` ElectricVoltage (in [2]) [V] (diagrama 1); `vIn3` ElectricVoltage (in [3]) [V] (diagrama 2); `vOut` ElectricVoltage (out) [V] (diagrama 3).

### Elemento Derivativo `ET.Blocks.ControllerDerivator`

- nome em inglês: Derivation element; domínios: elétrico.
- Símbolos da biblioteca: Elemento Derivativo (Electrical engineering/Electronics / Controller / Controller (block diagram)).
- Conectores: `u` (rótulo 1), `y` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `R_In` | R In | Real | Ohm / Ohm | 1000000000 |  |  | parâmetro de simulação; entrada externa |
| `R_Out` | R Out | Real | Ohm / Ohm | 100 |  |  | parâmetro de simulação; entrada externa |
| `KD` | Ganho de derivação | Real | ms / s | 2 | 1 | 1000 | parâmetro de simulação; controle deslizante em simulação; variável `KD` |
| `TP` | PhysicalTimeConstant (PT1) | Real | ms / s | 0.8 | 0.01 | 100 | avançado; variável `TP` |

- Saídas: `vIn` ElectricVoltage (in) [V] (diagrama 0); `vOut` ElectricVoltage (out) [V] (diagrama 1).

### Elemento Proporcional `ET.Blocks.ControllerGain`

- nome em inglês: Proportional element; domínios: elétrico.
- Símbolos da biblioteca: Elemento Proporcional (Electrical engineering/Electronics / Controller / Controller (block diagram)).
- Conectores: `u` (rótulo 1), `y` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `R_In` | R In | Real | Ohm / Ohm | 1000000000 |  |  | parâmetro de simulação; entrada externa |
| `R_Out` | R Out | Real | Ohm / Ohm | 100 |  |  | parâmetro de simulação; entrada externa |
| `k` | Ganho proporcional | Real |  | 1 | 0 | 1000 | parâmetro de simulação; controle deslizante em simulação; variável `KP` |

- Saídas: `vIn` ElectricVoltage (in) [V] (diagrama 0); `vOut` ElectricVoltage (out) [V] (diagrama 1).

### Histerese `ET.Blocks.ControllerHysteresis`

- nome em inglês: Hysteresis element; domínios: elétrico.
- Símbolos da biblioteca: Histerese (Electrical engineering/Electronics / Controller / Controller (block diagram)).
- Conectores: `u` (rótulo 1), `y` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `R_In` | R In | Real | Ohm / Ohm | 1000000000 |  |  | parâmetro de simulação; entrada externa |
| `R_Out` | R Out | Real | Ohm / Ohm | 100 |  |  | parâmetro de simulação; entrada externa |
| `hyst` | Histerese | Real | V / V | 0 | 0 | 10 | parâmetro de simulação; controle deslizante em simulação; variável `hyst` |
| `yLow` | Tensão mínima de saída | Real | V / V | -1 | -400 | 400 | parâmetro de simulação; variável `U_low` |
| `yHigh` | Tensão máxima de saída | Real | V / V | 1 | -400 | 400 | parâmetro de simulação; variável `U_high` |

- Saídas: `vIn` ElectricVoltage (in) [V] (diagrama 0); `vOut` ElectricVoltage (out) [V] (diagrama 1).

### Elemento Integrador `ET.Blocks.ControllerIntegrator`

- nome em inglês: Integrator element; domínios: elétrico.
- Símbolos da biblioteca: Elemento Integrador (Electrical engineering/Electronics / Controller / Controller (block diagram)).
- Conectores: `u` (rótulo 1), `y` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `R_In` | R In | Real | Ohm / Ohm | 1000000000 |  |  | parâmetro de simulação; entrada externa |
| `R_Out` | R Out | Real | Ohm / Ohm | 100 |  |  | parâmetro de simulação; entrada externa |
| `Ki` | Ganho integral | Real | 1/s / 1/s | 100 | 1 | 1000 | parâmetro de simulação; controle deslizante em simulação; variável `KI` |

- Saídas: `vIn` ElectricVoltage (in) [V] (diagrama 0); `vOut` ElectricVoltage (out) [V] (diagrama 1).

### Limitador `ET.Blocks.ControllerLimiter`

- nome em inglês: Limiter; domínios: elétrico.
- Símbolos da biblioteca: Limitador (Electrical engineering/Electronics / Controller / Controller (block diagram)).
- Conectores: `u` (rótulo 1), `y` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `R_In` | R In | Real | Ohm / Ohm | 1000000000 |  |  | parâmetro de simulação; entrada externa |
| `R_Out` | R Out | Real | Ohm / Ohm | 100 |  |  | parâmetro de simulação; entrada externa |
| `operatingMode` | Modo de operação | Integer |  | 0 |  |  | parâmetro de simulação; entrada externa; variável `operatingMode` |
| `uLow` | ElectricVoltageMin (in) | Real | V / V | -10 | -400 | 400 | parâmetro de simulação; entrada externa; variável `U_min_in` |
| `uHigh` | ElectricVoltageMax (in) | Real | V / V | 10 | -400 | 400 | parâmetro de simulação; entrada externa; variável `U_max_in` |
| `yLow` | ElectricVoltageMin (out) | Real | V / V | -10 | -400 | 400 | parâmetro de simulação; entrada externa; variável `U_min_out` |
| `yHigh` | ElectricVoltageMax (out) | Real | V / V | 10 | -400 | 400 | parâmetro de simulação; entrada externa; variável `U_max_out` |

- Saídas: `vIn` ElectricVoltage (in) [V] (diagrama 0); `vOut` ElectricVoltage (out) [V] (diagrama 1).

### Elemento PT1 `ET.Blocks.ControllerPT1`

- nome em inglês: PT1 element; domínios: elétrico.
- Símbolos da biblioteca: Elemento PT1 (Electrical engineering/Electronics / Controller / Controller (block diagram)).
- Conectores: `u` (rótulo 1), `y` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `R_In` | R In | Real | Ohm / Ohm | 1000000000 |  |  | parâmetro de simulação; entrada externa |
| `R_Out` | R Out | Real | Ohm / Ohm | 100 |  |  | parâmetro de simulação; entrada externa |
| `t` | Constante de tempo | Real | s / s | 0.01 | 0.001 | 1 | parâmetro de simulação; controle deslizante em simulação; variável `T` |
| `k` | Ganho proporcional | Real |  | 1 | 0 | 10 | parâmetro de simulação; controle deslizante em simulação; variável `K` |

- Saídas: `vIn` ElectricVoltage (in) [V] (diagrama 0); `vOut` ElectricVoltage (out) [V] (diagrama 1).

### Elemento PT2 `ET.Blocks.ControllerPT2`

- nome em inglês: PT2 element; domínios: elétrico.
- Símbolos da biblioteca: Elemento PT2 (Electrical engineering/Electronics / Controller / Controller (block diagram)).
- Conectores: `u` (rótulo 1), `y` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `R_In` | R In | Real | Ohm / Ohm | 1000000000 |  |  | parâmetro de simulação; entrada externa |
| `R_Out` | R Out | Real | Ohm / Ohm | 100 |  |  | parâmetro de simulação; entrada externa |
| `T` | Constante de tempo | Real | s / s | 0.01 | 1e-5 | 1 | parâmetro de simulação; controle deslizante em simulação; variável `T` |
| `K` | Ganho proporcional | Real |  | 1 | 0 | 10 | parâmetro de simulação; controle deslizante em simulação; variável `K` |
| `d` | Amortecimento | Real |  | 1 | 1e-5 | 1000 | parâmetro de simulação; controle deslizante em simulação; variável `d` |

- Saídas: `vIn` ElectricVoltage (in) [V] (diagrama 0); `vOut` ElectricVoltage (out) [V] (diagrama 1).

### Amplificador `ET.Blocks.DifferentialAmplifier`

- nome em inglês: Difference amplifier; domínios: elétrico.
- Símbolos da biblioteca: Amplificador (Electrical engineering/Electronics / Controller / Controller (block diagram)).
- Conectores: `u` (rótulo 1), `y` (rótulo 2), `x` (rótulo 5).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `R_In` | R In | Real | Ohm / Ohm | 1000000000 |  |  | parâmetro de simulação; entrada externa |
| `R_Out` | R Out | Real | Ohm / Ohm | 100 |  |  | parâmetro de simulação; entrada externa |

- Saídas: `vIn` ElectricVoltage (in [w]) [V] (diagrama 0); `vIn2` ElectricVoltage (in [x]) [V] (diagrama 1); `vOut` ElectricVoltage (out) [V] (diagrama 2).

### Elemento de Adição `ET.Controller.Add3Amplifier`

- nome em inglês: Add3 element; domínios: elétrico.
- Símbolos da biblioteca: Elemento de Adição (Electrical engineering/Electronics / Controller).
- Conectores: `u` (rótulo 1), `y` (rótulo 2), `A1` (rótulo 3), `A2` (rótulo 4), `x` (rótulo 5), `w` (rótulo 6).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `R_In` | R In | Real | Ohm / Ohm | 1000000000 |  |  | parâmetro de simulação; entrada externa |
| `R_Out` | R Out | Real | Ohm / Ohm | 100 |  |  | parâmetro de simulação; entrada externa |
| `R_SupplyA1` | R Supply A1 | Real | Ohm / Ohm | 750 |  |  | parâmetro de simulação; entrada externa |
| `R_SupplyA2` | R Supply A2 | Real | Ohm / Ohm | 10000 |  |  | parâmetro de simulação; entrada externa |
| `Efficiency` | Eficiência | Real |  | 0.9 | 0 | 1 | parâmetro de simulação; entrada externa; avançado; variável `eff` |
| `offset` | Deslocamento y | Real | V / V | 0 | -5 | 5 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `off` |
| `vMinSupplyA1` | Tensão mínima | Real | V / V | 1.5 | 0 | 10 | parâmetro de simulação; entrada externa; avançado; variável `U_min` |

- Saídas: `vOutMinCut` Tensão mínima de saída [V]; `vOutMaxCut` Tensão máxima de saída [V]; `vIn` ElectricVoltage (in [1]) [V] (diagrama 0); `vIn2` ElectricVoltage (in [2]) [V] (diagrama 1); `vIn3` ElectricVoltage (in [3]) [V] (diagrama 2); `vOut` ElectricVoltage (out) [V] (diagrama 3).

### Comparador `ET.Controller.ComparatorCard`

- nome em inglês: Comparator; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Comparador (Electrical Controls (IEC) / Controller); Comparador (Electrical Controls (ANSI/NEMA) / Controller).
- Conectores: `SP` (rótulo 1), `SN` (rótulo 2), `U` (rótulo 3), `S` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `vSet` | Corrente de valor nominal | Real | V / V | 5 | -300 | 300 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `v0` |
| `hyst` | Histerese | Real | V / V | 0 | 0 | 100 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `HY` |
| `vMin` | Tensão mínima | Real | V / V | 13 | 0.1 | 300 | avançado; variável `U_min` |
| `R` | Resistência | Real | Ohm / Ohm | 100 | 1 | 10000 | avançado; variável `R` |

- Saídas: `U_in` ElectricVoltage (in) [V] (diagrama 0); `state` Estado (diagrama 1).

### Comparador `ET.Controller.ComparatorCard`

- nome em inglês: Comparator; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Comparador (Electrical Controls (IEC) / Controller); Comparador (Electrical Controls (ANSI/NEMA) / Controller).

### Elemento Derivativo `ET.Controller.ControllerDerivator`

- nome em inglês: Derivation element; domínios: elétrico.
- Símbolos da biblioteca: Elemento Derivativo (Electrical engineering/Electronics / Controller).
- Conectores: `u` (rótulo 1), `y` (rótulo 2), `A1` (rótulo 3), `A2` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `R_In` | R In | Real | Ohm / Ohm | 1000000000 |  |  | parâmetro de simulação; entrada externa |
| `R_Out` | R Out | Real | Ohm / Ohm | 100 |  |  | parâmetro de simulação; entrada externa |
| `R_SupplyA1` | R Supply A1 | Real | Ohm / Ohm | 750 |  |  | parâmetro de simulação; entrada externa |
| `R_SupplyA2` | R Supply A2 | Real | Ohm / Ohm | 10000 |  |  | parâmetro de simulação; entrada externa |
| `Efficiency` | Eficiência | Real |  | 0.9 | 0 | 1 | parâmetro de simulação; entrada externa; avançado; variável `eff` |
| `vMinSupplyA1` | Tensão mínima | Real | V / V | 1.5 | 0 | 10 | parâmetro de simulação; entrada externa; avançado; variável `U_min` |
| `KD` | Ganho de derivação | Real | ms / s | 2 | 1 | 1000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `KD` |
| `TP` | PhysicalTimeConstant (PT1) | Real | ms / s | 0.8 | 0.01 | 100 | avançado; variável `TP` |

- Saídas: `vOutMinCut` Tensão mínima de saída [V]; `vOutMaxCut` Tensão máxima de saída [V]; `vIn` ElectricVoltage (in) [V] (diagrama 0); `vOut` ElectricVoltage (out) [V] (diagrama 1).

### Elemento Proporcional `ET.Controller.ControllerGain`

- nome em inglês: Proportional element; domínios: elétrico.
- Símbolos da biblioteca: Elemento Proporcional (Electrical engineering/Electronics / Controller).
- Conectores: `u` (rótulo 1), `y` (rótulo 2), `A1` (rótulo 3), `A2` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `R_In` | R In | Real | Ohm / Ohm | 1000000000 |  |  | parâmetro de simulação; entrada externa |
| `R_Out` | R Out | Real | Ohm / Ohm | 100 |  |  | parâmetro de simulação; entrada externa |
| `R_SupplyA1` | R Supply A1 | Real | Ohm / Ohm | 750 |  |  | parâmetro de simulação; entrada externa |
| `R_SupplyA2` | R Supply A2 | Real | Ohm / Ohm | 10000 |  |  | parâmetro de simulação; entrada externa |
| `Efficiency` | Eficiência | Real |  | 0.9 | 0 | 1 | parâmetro de simulação; entrada externa; avançado; variável `eff` |
| `vMinSupplyA1` | Tensão mínima | Real | V / V | 1.5 | 0 | 10 | parâmetro de simulação; entrada externa; avançado; variável `U_min` |
| `k` | Ganho proporcional | Real |  | 1 | 0 | 1000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `KP` |

- Saídas: `vOutMinCut` Tensão mínima de saída [V]; `vOutMaxCut` Tensão máxima de saída [V]; `vIn` ElectricVoltage (in) [V] (diagrama 0); `vOut` ElectricVoltage (out) [V] (diagrama 1).

### Histerese `ET.Controller.ControllerHysteresis`

- nome em inglês: Hysteresis element; domínios: elétrico.
- Símbolos da biblioteca: Histerese (Electrical engineering/Electronics / Controller).
- Conectores: `u` (rótulo 1), `y` (rótulo 2), `A1` (rótulo 3), `A2` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `R_In` | R In | Real | Ohm / Ohm | 1000000000 |  |  | parâmetro de simulação; entrada externa |
| `R_Out` | R Out | Real | Ohm / Ohm | 100 |  |  | parâmetro de simulação; entrada externa |
| `R_SupplyA1` | R Supply A1 | Real | Ohm / Ohm | 750 |  |  | parâmetro de simulação; entrada externa |
| `R_SupplyA2` | R Supply A2 | Real | Ohm / Ohm | 10000 |  |  | parâmetro de simulação; entrada externa |
| `Efficiency` | Eficiência | Real |  | 0.9 | 0 | 1 | parâmetro de simulação; entrada externa; avançado; variável `eff` |
| `vMinSupplyA1` | Tensão mínima | Real | V / V | 1.5 | 0 | 10 | parâmetro de simulação; entrada externa; avançado; variável `U_min` |
| `hyst` | Histerese | Real | V / V | 0 | 0 | 10 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `hyst` |

- Saídas: `vOutMinCut` Tensão mínima de saída [V]; `vOutMaxCut` Tensão máxima de saída [V]; `vIn` ElectricVoltage (in) [V] (diagrama 0); `vOut` ElectricVoltage (out) [V] (diagrama 1).

### Elemento Integrador `ET.Controller.ControllerIntegrator`

- nome em inglês: Integrator element; domínios: elétrico.
- Símbolos da biblioteca: Elemento Integrador (Electrical engineering/Electronics / Controller).
- Conectores: `u` (rótulo 1), `y` (rótulo 2), `A1` (rótulo 3), `A2` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `R_In` | R In | Real | Ohm / Ohm | 1000000000 |  |  | parâmetro de simulação; entrada externa |
| `R_Out` | R Out | Real | Ohm / Ohm | 100 |  |  | parâmetro de simulação; entrada externa |
| `R_SupplyA1` | R Supply A1 | Real | Ohm / Ohm | 750 |  |  | parâmetro de simulação; entrada externa |
| `R_SupplyA2` | R Supply A2 | Real | Ohm / Ohm | 10000 |  |  | parâmetro de simulação; entrada externa |
| `Efficiency` | Eficiência | Real |  | 0.9 | 0 | 1 | parâmetro de simulação; entrada externa; avançado; variável `eff` |
| `vMinSupplyA1` | Tensão mínima | Real | V / V | 1.5 | 0 | 10 | parâmetro de simulação; entrada externa; avançado; variável `U_min` |
| `Ki` | Ganho integral | Real | 1/s / 1/s | 100 | 1 | 1000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `KI` |

- Saídas: `vOutMinCut` Tensão mínima de saída [V]; `vOutMaxCut` Tensão máxima de saída [V]; `vIn` ElectricVoltage (in) [V] (diagrama 0); `vOut` ElectricVoltage (out) [V] (diagrama 1).

### Limitador `ET.Controller.ControllerLimiter`

- nome em inglês: Limiter; domínios: elétrico.
- Símbolos da biblioteca: Limitador (Electrical engineering/Electronics / Controller).
- Conectores: `u` (rótulo 1), `y` (rótulo 2), `A1` (rótulo 3), `A2` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `R_In` | R In | Real | Ohm / Ohm | 1000000000 |  |  | parâmetro de simulação; entrada externa |
| `R_Out` | R Out | Real | Ohm / Ohm | 100 |  |  | parâmetro de simulação; entrada externa |
| `R_SupplyA1` | R Supply A1 | Real | Ohm / Ohm | 750 |  |  | parâmetro de simulação; entrada externa |
| `R_SupplyA2` | R Supply A2 | Real | Ohm / Ohm | 10000 |  |  | parâmetro de simulação; entrada externa |
| `operatingMode` | Modo de operação | Integer |  | 0 |  |  | parâmetro de simulação; entrada externa; variável `operatingMode` |
| `Efficiency` | Eficiência | Real |  | 0.9 | 0 | 1 | parâmetro de simulação; entrada externa; avançado; variável `eff` |
| `uLow` | ElectricVoltageMin (in) | Real | V / V | -10 | -400 | 400 | parâmetro de simulação; entrada externa; variável `U_min_in` |
| `uHigh` | ElectricVoltageMax (in) | Real | V / V | 10 | -400 | 400 | parâmetro de simulação; entrada externa; variável `U_max_in` |
| `yLow` | ElectricVoltageMin (out) | Real | V / V | -10 | -400 | 400 | parâmetro de simulação; entrada externa; variável `U_min_out` |
| `yHigh` | ElectricVoltageMax (out) | Real | V / V | 10 | -400 | 400 | parâmetro de simulação; entrada externa; variável `U_max_out` |
| `vMinSupplyA1` | Tensão mínima | Real | V / V | 1.5 | 0 | 10 | parâmetro de simulação; entrada externa; avançado; variável `U_min` |

- Saídas: `vOutMinCut` Tensão mínima de saída [V]; `vOutMaxCut` Tensão máxima de saída [V]; `vIn` ElectricVoltage (in) [V] (diagrama 0); `vOut` ElectricVoltage (out) [V] (diagrama 1).

### Controlador PID `ET.Controller.ControllerPID`

- nome em inglês: PID controller; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Controlador PID (Electrical Controls (IEC) / Controller); Controlador PID (Electrical Controls (ANSI/NEMA) / Controller).
- Conectores: `SP` (rótulo 1), `SN` (rótulo 2), `W` (rótulo 3), `X` (rótulo 4), `Y` (rótulo 5).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `outputMode` | Seleção de área | Integer |  | 0 | 0 | 1 | parâmetro de simulação; entrada externa |
| `KP` | Ganho proporcional | Real |  | 1 | 0 | 1000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `KP` |
| `KI` | Ganho integral | Real | 1/s / 1/s | 0 | 0 | 1000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `KI` |
| `KD` | Ganho de derivação | Real | ms / ms | 0 | 0 | 1000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `KD` |
| `yOffset` | Offset da variável de ajuste | Real | V / V | 0 | -7 | 7 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `offset` |
| `vMin` | Tensão mínima | Real | V / V | 21.6 | 0.1 | 300 | avançado; variável `U_min` |
| `R` | Resistência | Real | Ohm / Ohm | 100 | 1 | 10000 | avançado; variável `R` |

- Saídas: `w` Valor de ajuste [V] (diagrama 0); `x` Variável controlada [V] (diagrama 1); `e` Desvio do sistema [V] (diagrama 2); `y` Variável de ajuste [V] (diagrama 3).

### Controlador PID `ET.Controller.ControllerPID`

- nome em inglês: PID controller; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Controlador PID (Electrical Controls (IEC) / Controller); Controlador PID (Electrical Controls (ANSI/NEMA) / Controller).

### Elemento PT1 `ET.Controller.ControllerPT1`

- nome em inglês: PT1 element; domínios: elétrico.
- Símbolos da biblioteca: Elemento PT1 (Electrical engineering/Electronics / Controller).
- Conectores: `u` (rótulo 1), `y` (rótulo 2), `A1` (rótulo 3), `A2` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `R_In` | R In | Real | Ohm / Ohm | 1000000000 |  |  | parâmetro de simulação; entrada externa |
| `R_Out` | R Out | Real | Ohm / Ohm | 100 |  |  | parâmetro de simulação; entrada externa |
| `R_SupplyA1` | R Supply A1 | Real | Ohm / Ohm | 750 |  |  | parâmetro de simulação; entrada externa |
| `R_SupplyA2` | R Supply A2 | Real | Ohm / Ohm | 10000 |  |  | parâmetro de simulação; entrada externa |
| `Efficiency` | Eficiência | Real |  | 0.9 | 0 | 1 | parâmetro de simulação; entrada externa; avançado; variável `eff` |
| `vMinSupplyA1` | Tensão mínima | Real | V / V | 1.5 | 0 | 10 | parâmetro de simulação; entrada externa; avançado; variável `U_min` |
| `t` | Constante de tempo | Real | s / s | 0.01 | 0.001 | 1 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `T` |
| `k` | Ganho proporcional | Real |  | 1 | 0 | 10 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `K` |

- Saídas: `vOutMinCut` Tensão mínima de saída [V]; `vOutMaxCut` Tensão máxima de saída [V]; `vIn` ElectricVoltage (in) [V] (diagrama 0); `vOut` ElectricVoltage (out) [V] (diagrama 1).

### Elemento PT2 `ET.Controller.ControllerPT2`

- nome em inglês: PT2 element; domínios: elétrico.
- Símbolos da biblioteca: Elemento PT2 (Electrical engineering/Electronics / Controller).
- Conectores: `u` (rótulo 1), `y` (rótulo 2), `A1` (rótulo 3), `A2` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `R_In` | R In | Real | Ohm / Ohm | 1000000000 |  |  | parâmetro de simulação; entrada externa |
| `R_Out` | R Out | Real | Ohm / Ohm | 100 |  |  | parâmetro de simulação; entrada externa |
| `R_SupplyA1` | R Supply A1 | Real | Ohm / Ohm | 750 |  |  | parâmetro de simulação; entrada externa |
| `R_SupplyA2` | R Supply A2 | Real | Ohm / Ohm | 10000 |  |  | parâmetro de simulação; entrada externa |
| `Efficiency` | Eficiência | Real |  | 0.9 | 0 | 1 | parâmetro de simulação; entrada externa; avançado; variável `eff` |
| `vMinSupplyA1` | Tensão mínima | Real | V / V | 1.5 | 0 | 10 | parâmetro de simulação; entrada externa; avançado; variável `U_min` |
| `T` | Constante de tempo | Real | s / s | 0.01 | 1e-5 | 1 | parâmetro de simulação; controle deslizante em simulação; variável `T` |
| `K` | Ganho proporcional | Real |  | 1 | 0 | 10 | parâmetro de simulação; controle deslizante em simulação; variável `K` |
| `d` | Amortecimento | Real |  | 1 | 1e-5 | 1000 | parâmetro de simulação; controle deslizante em simulação; variável `d` |

- Saídas: `vOutMinCut` Tensão mínima de saída [V]; `vOutMaxCut` Tensão máxima de saída [V]; `vIn` ElectricVoltage (in) [V] (diagrama 0); `vOut` ElectricVoltage (out) [V] (diagrama 1).

### Loop de Controle `ET.Controller.ControllerS`

- nome em inglês: Loop controller; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Loop de Controle (Electrical Controls (IEC) / Controller); Loop de Controle (Electrical Controls (ANSI/NEMA) / Controller).
- Conectores: `SP` (rótulo 1), `SN` (rótulo 2), `W` (rótulo 3), `X` (rótulo 4), `Y` (rótulo 5).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `outputMode` | Seleção de área | Integer |  | 0 | 0 | 1 | parâmetro de simulação; entrada externa |
| `Kx` | Ganho de desvio | Real |  | 1 | 0 | 10 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `K1` |
| `Kv` | Amortização de velocidade | Real | ms / ms | 0 | 0 | 100 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `K2` |
| `Ka` | Amortização de aceleração | Real | ms2 / ms2 | 0 | 0 | 10 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `K3` |
| `gain` | Ganho total | Real |  | 1 | 0 | 1000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `KT` |
| `yOffset` | Offset da variável de ajuste | Real | V / V | 0 | -7 | 7 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `offset` |
| `vMin` | Tensão mínima | Real | V / V | 21.6 | 0.1 | 300 | avançado; variável `U_min` |
| `R` | Resistência | Real | Ohm / Ohm | 100 | 1 | 10000 | avançado; variável `R` |

- Saídas: `vW` Valor de ajuste [V] (diagrama 0); `vX` Variável controlada [V] (diagrama 1); `e` Desvio do sistema [V] (diagrama 2); `y` Variável de ajuste [V] (diagrama 3).

### Loop de Controle `ET.Controller.ControllerS`

- nome em inglês: Loop controller; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Loop de Controle (Electrical Controls (IEC) / Controller); Loop de Controle (Electrical Controls (ANSI/NEMA) / Controller).

### Amplificador `ET.Controller.DifferentialAmplifier`

- nome em inglês: Difference amplifier; domínios: elétrico.
- Símbolos da biblioteca: Amplificador (Electrical engineering/Electronics / Controller).
- Conectores: `u` (rótulo 1), `y` (rótulo 2), `A1` (rótulo 3), `A2` (rótulo 4), `x` (rótulo 5).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `R_In` | R In | Real | Ohm / Ohm | 1000000000 |  |  | parâmetro de simulação; entrada externa |
| `R_Out` | R Out | Real | Ohm / Ohm | 100 |  |  | parâmetro de simulação; entrada externa |
| `R_SupplyA1` | R Supply A1 | Real | Ohm / Ohm | 750 |  |  | parâmetro de simulação; entrada externa |
| `R_SupplyA2` | R Supply A2 | Real | Ohm / Ohm | 10000 |  |  | parâmetro de simulação; entrada externa |
| `Efficiency` | Eficiência | Real |  | 0.9 | 0 | 1 | parâmetro de simulação; entrada externa; avançado; variável `eff` |
| `vMinSupplyA1` | Tensão mínima | Real | V / V | 1.5 | 0 | 10 | parâmetro de simulação; entrada externa; avançado; variável `U_min` |

- Saídas: `vOutMinCut` Tensão mínima de saída [V]; `vOutMaxCut` Tensão máxima de saída [V]; `vIn` ElectricVoltage (in [w]) [V] (diagrama 0); `vIn2` ElectricVoltage (in [x]) [V] (diagrama 1); `vOut` ElectricVoltage (out) [V] (diagrama 2).

### Amplificador proporcional de 1 canal `ET.Controller.PropAmplifier1Ch`

- nome em inglês: Proportional amplifier, 1-channel; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Amplificador proporcional de 1 canal (Electrical Controls (IEC) / Relays); Amplificador proporcional de 1 canal (Electrical Controls (ANSI/NEMA) / Relays).
- Conectores: `SP` (rótulo 1), `SN` (rótulo 2), `U` (rótulo 3), `A` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `iOutMax` | ElectricCurrent (max) | Real | A / A | 0.1 | 0.01 | 30 | variável `I_out_max` |
| `jumpCurrentRel` | Corrente de Jump | Real | % | 0 | 0 | 25 | variável `I_jump` |
| `R` | Resistência | Real | Ohm / Ohm | 100 | 1 | 10000 | avançado; variável `R` |
| `vMin` | Tensão mínima | Real | V / V | 20 | 0.1 | 300 | avançado; variável `U_min` |

- Saídas: `U_in` ElectricVoltage (in) [V] (diagrama 0); `i_out` ElectricCurrent (out) [A] (diagrama 1).

### Amplificador proporcional de 2 canais `ET.Controller.PropAmplifier2Ch`

- nome em inglês: Proportional amplifier, 2-channel; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Amplificador proporcional de 2 canais (Electrical Controls (IEC) / Relays); Amplificador proporcional de 2 canais (Electrical Controls (ANSI/NEMA) / Relays).
- Conectores: `SP` (rótulo 1), `SN` (rótulo 2), `U` (rótulo 3), `A` (rótulo 4), `B` (rótulo 5).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `iOutMax` | ElectricCurrent (max) | Real | A / A | 0.1 | 0.01 | 30 | variável `I_out_max` |
| `jumpCurrentRel` | Corrente de Jump | Real | % | 0 | 0 | 25 | variável `I_jump` |
| `R` | Resistência | Real | Ohm / Ohm | 100 | 1 | 10000 | avançado; variável `R` |
| `vMin` | Tensão mínima | Real | V / V | 20 | 0.1 | 300 | avançado; variável `U_min` |

- Saídas: `U_in` ElectricVoltage (in) [V] (diagrama 0); `i_outA` ElectricCurrent (out 1) [A] (diagrama 1); `i_outB` ElectricCurrent (out 2) [A] (diagrama 2).

### *** Softstarter2Phases *** `ET.Controller.Softstarter2Phases`

- domínios: elétrico.
- Conectores: `Ud` (rótulo 1).

- Saídas: `mode`.
- Som ao mudar `mode`: switch.wav, switch.wav.

### *** SoftstarterSupply *** `ET.Controller.SoftstarterSupply`

- domínios: elétrico.
- Conectores: `A1` (rótulo 1), `A2` (rótulo 2), `S` (rótulo 3), `Ud` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `U_N` | Tensão nominal | Real | V / V | 24 | 0.1 | 400 | variável `U_N` |
| `P_N` | Potência nominal | Real | W / W | 19 | 0.1 | 10000 | avançado; variável `P_N` |
| `U_0` | *** Relative Startspannung *** | Real | % / % | 70 | 0 | 100 | variável `U_0` |
| `T_r` | *** Ramp-up time *** | Real | s / s | 5 | 0.001 | 1000 | variável `T_r` |
| `actuated` |  | Boolean |  | False |  |  |  |

- Saídas: `mode` Estado (diagrama 0); `U` *** Aktuelle Spannung *** [%] (diagrama 1).
- Som ao mudar `mode`: relay.wav, relay.wav.

### Human `ET.Group.Human`

- domínios: elétrico.
- Símbolos da biblioteca: Human (Electrical engineering/Electronics / Electrical installation).
- Conectores: `AL` (rótulo 1), `AR` (rótulo 2), `LL` (rótulo 3), `LR` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `use_AC_limits` | Limits | Boolean |  | true |  |  |  |

- Saídas: `i` Corrente [mA] (diagrama 0); `color`.

### LDR com lâmpada `ET.Group.LampLDR`

- nome em inglês: Light-dependent resistor (LDR) with lamp; domínios: elétrico.
- Símbolos da biblioteca: LDR com lâmpada (Electrical engineering/Electronics / Automotive technology / Sensors).
- Conectores: `p1` (rótulo 1), `p2` (rótulo 2), `n1` (rótulo 3), `n2` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `c` | Cobertura | Real |  | 0 | 0 | 1 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `c` |
| `sig_color` | Cor do sinal | Integer |  | 65535 |  |  | variável `color` |
| `U_N` | Tensão nominal | Real | V / V | 12 | 0.1 | 400 | variável `U_N` |
| `P_N` | Potência nominal | Real | W / W | 2.4 | 0.1 | 10000 | variável `P_N` |
| `ratio_c_w` | PhysicalRatio R_cold:R_warm | Real |  | 0.1 | 0.001 | 1000 | avançado; variável `r` |
| `R_min` | Resistência Mín. | Real | Ohm / Ohm | 176.5 | 1 | 1E6 | variável `R_min` |
| `R_max` | Resistência Máx. | Real | Ohm / Ohm | 2333.3 | 1 | 1E6 | variável `R_max` |

- Saídas: `brightness` Brilho (diagrama 0); `R_LDR` ElectricResistance, LDR [Ohm] (diagrama 1); `showLayers`; `PIC_alpha`.

### Fotodiodo com lâmpada  `ET.Group.LampPhotodiode`

- nome em inglês: Photodiode with lamp; domínios: elétrico.
- Símbolos da biblioteca: Fotodiodo com lâmpada  (Electrical engineering/Electronics / Automotive technology / Sensors).
- Conectores: `p1` (rótulo 1), `p2` (rótulo 2), `n1` (rótulo 3), `n2` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `c` | Cobertura | Real |  | 0 | 0 | 1 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `c` |
| `sig_color` | Cor do sinal | Integer |  | 65535 |  |  | variável `color` |
| `U_N` | Tensão nominal | Real | V / V | 12 | 0.1 | 400 | variável `U_N` |
| `P_N` | Potência nominal | Real | W / W | 2.4 | 0.1 | 10000 | variável `P_N` |
| `ratio_c_w` | PhysicalRatio R_cold:R_warm | Real |  | 0.1 | 0.001 | 1000 | avançado; variável `r` |
| `ID` | Corrente no escuro | Real | uA / A | 1e-3 | 1e-6 | 1000 | variável `ID` |
| `ISC` | ElectricShortCircuitCurrent (100 lx) | Real | uA / A | 10 | 0.001 | 1000 | variável `ISC` |

- Saídas: `brightness` Brilho (diagrama 0); `showLayers`; `PIC_alpha`.

### Potenciômetro duplo `ET.Group.Potentiometer2x`

- nome em inglês: Double potentiometer; domínios: elétrico.
- Símbolos da biblioteca: Potenciômetro, 2x (Electrical engineering/Electronics / Automotive technology / Passive components (IEC)).
- Conectores: `p1` (rótulo 1), `n1` (rótulo 2), `d1` (rótulo 3), `p2` (rótulo 4), `n2` (rótulo 5), `d2` (rótulo 6).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `position` | Posição do potenciômetro | Real | % | 0 | 0 | 100 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `pos` |
| `R1` | Resistência | Real | kOhm / Ohm | 1 | 1E-4 | 100000 | variável `R1` |
| `R1min` | Resistência de proteção | Real | Ohm / Ohm | 1e-6 | 1E-6 | 1000 | variável `Rs1` |
| `R2` | Resistência | Real | kOhm / Ohm | 1 | 1E-4 | 100000 | variável `R2` |
| `R2min` | Resistência de proteção | Real | Ohm / Ohm | 1e-6 | 1E-6 | 1000 | variável `Rs2` |

- Saídas: `PIC_x`.

### Conexão-T (elétrica) `ET.Interface.MultiPin`

- nome em inglês: T-connection (electric); domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: Painel de conexão (Electrical engineering/Electronics / Rotating machines / Miscellaneous).
- Conectores: `A` (rótulo 1), `A` (rótulo 2), `A` (rótulo 3), `A` (rótulo 4).

### Porta de entrada do simulador `ET.IO.DDEIn`

- nome em inglês: Simulator Input Port; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Porta de entrada do simulador (E/S externa (USB/OPC/DDE)).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3), `C4` (rótulo 4), `C5` (rótulo 5), `C6` (rótulo 6), `C7` (rótulo 7), `C8` (rótulo 8).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `BITMASK` |  | Integer |  | 0 |  |  | parâmetro de simulação |
| `OPC_SERVER` |  | String |  | (servidor OPC do módulo de E/S) |  |  | só edição |
| `OPC_ITEM` |  | String |  | Modulo1.InputPort1 |  |  | só edição |
| `DDE_NAME` |  | String |  | set_0 |  |  | só edição |
| `DDE_TOPIC` |  | String |  | IOPanel |  |  | só edição |
| `DDE_ADDR` |  | Integer |  | 100 |  |  | só edição |
| `FPC_MODE` |  | Boolean |  | False |  |  | só edição |
| `BEHAVIOR` |  | DDEInOutMode |  | Normal |  |  |  |
| `EZP_COM_AUTO` |  | Integer |  | 0 |  |  | só edição |
| `EZP_COM` |  | Integer |  | 0 |  |  | só edição |
| `EZP_MOD` |  | Integer |  | 0 |  |  | só edição |
| `EZP_BYTE` |  | Integer |  | 0 |  |  | só edição |
| `connected_col` |  | Integer |  | 65280 |  |  | só edição |
| `disconnected_col` |  | Integer |  | 255 |  |  | só edição |
| `Buffer` |  | Boolean |  | True |  |  | só edição |

- Saídas: `connected`.

### Porta de saída do simulador `ET.IO.DDEOut`

- nome em inglês: Simulator Output Port; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Porta de saída do simulador (E/S externa (USB/OPC/DDE)).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3), `C4` (rótulo 4), `C5` (rótulo 5), `C6` (rótulo 6), `C7` (rótulo 7), `C8` (rótulo 8).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `OPC_SERVER` |  | String |  | (servidor OPC do módulo de E/S) |  |  | só edição |
| `OPC_ITEM` |  | String |  | Modulo1.OutputPort1 |  |  | só edição |
| `DDE_NAME` |  | String |  | get_0 |  |  | só edição |
| `DDE_TOPIC` |  | String |  | IOPanel |  |  | só edição |
| `DDE_ADDR` |  | Integer |  | 100 |  |  | só edição |
| `FPC_MODE` |  | Boolean |  | False |  |  | só edição |
| `BEHAVIOR` |  | DDEInOutMode |  | Normal |  |  |  |
| `R` |  | Real |  | 1000 | 0.1 | 1000000 | parâmetro de simulação |
| `iMin` |  | Real |  | 0.01 | 1e-6 | 100 | parâmetro de simulação |
| `EZP_COM_AUTO` |  | Integer |  | 0 |  |  | só edição |
| `EZP_COM` |  | Integer |  | 0 |  |  | só edição |
| `EZP_MOD` |  | Integer |  | 0 |  |  | só edição |
| `EZP_BYTE` |  | Integer |  | 0 |  |  | só edição |
| `connected_col` |  | Integer |  | 65535 |  |  | só edição |
| `disconnected_col` |  | Integer |  | 255 |  |  | só edição |
| `Buffer` |  | Boolean |  | True |  |  | só edição |

- Saídas: `BITMASK`; `connected`.

### Porta de entrada do simulador `ET.IO.…InAnalog`

- O identificador completo da classe contém um código de produto ou o nome do programa de referência, aqui trocado por reticências; o importador deve reconhecer a classe pelas partes mostradas.
- nome em inglês: Simulator Input Port; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Porta de entrada do simulador (E/S externa (USB/OPC/DDE)).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3), `C4` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `v1` |  | Real |  | 0 |  |  | parâmetro de simulação |
| `v2` |  | Real |  | 0 |  |  | parâmetro de simulação |
| `v3` |  | Real |  | 0 |  |  | parâmetro de simulação |
| `v4` |  | Real |  | 0 |  |  | parâmetro de simulação |
| `range_mode` |  | Integer |  | 0 |  |  | só edição |
| `OPC_SERVER1` |  | String |  | (servidor OPC do módulo de E/S) |  |  | só edição |
| `OPC_SERVER2` |  | String |  | (servidor OPC do módulo de E/S) |  |  | só edição |
| `OPC_SERVER3` |  | String |  | (servidor OPC do módulo de E/S) |  |  | só edição |
| `OPC_SERVER4` |  | String |  | (servidor OPC do módulo de E/S) |  |  | só edição |
| `OPC_ITEM1` |  | String |  | Modulo1.AnalogIn0 |  |  | só edição |
| `OPC_ITEM2` |  | String |  | Modulo1.AnalogIn1 |  |  | só edição |
| `OPC_ITEM3` |  | String |  | Modulo1.AnalogIn2 |  |  | só edição |
| `OPC_ITEM4` |  | String |  | Modulo1.AnalogIn3 |  |  | só edição |
| `DDE_NAME1` |  | String |  | set_0 |  |  | só edição |
| `DDE_NAME2` |  | String |  | set_1 |  |  | só edição |
| `DDE_NAME3` |  | String |  | set_2 |  |  | só edição |
| `DDE_NAME4` |  | String |  | set_3 |  |  | só edição |
| `DDE_TOPIC1` |  | String |  | IOPanel |  |  | só edição |
| `DDE_TOPIC2` |  | String |  | IOPanel |  |  | só edição |
| `DDE_TOPIC3` |  | String |  | IOPanel |  |  | só edição |
| `DDE_TOPIC4` |  | String |  | IOPanel |  |  | só edição |
| `DDE_ADDR1` |  | Integer |  | 100 |  |  | só edição |
| `DDE_ADDR2` |  | Integer |  | 110 |  |  | só edição |
| `DDE_ADDR3` |  | Integer |  | 120 |  |  | só edição |
| `DDE_ADDR4` |  | Integer |  | 130 |  |  | só edição |
| `FPC_MODE1` |  | Boolean |  | False |  |  | só edição |
| `FPC_MODE2` |  | Boolean |  | False |  |  | só edição |
| `FPC_MODE3` |  | Boolean |  | False |  |  | só edição |
| `FPC_MODE4` |  | Boolean |  | False |  |  | só edição |
| `BEHAVIOR` |  | DDEInOutMode |  | Normal |  |  |  |
| `EZP_COM_AUTO` |  | Integer |  | 0 |  |  | só edição |
| `EZP_COM` |  | Integer |  | 0 |  |  | só edição |
| `EZP_MOD` |  | Integer |  | 0 |  |  | só edição |
| `connected_col` |  | Integer |  | 65280 |  |  | só edição |
| `disconnected_col` |  | Integer |  | 255 |  |  | só edição |

- Saídas: `connected`.

### Porta de saída do simulador `ET.IO.…OutAnalog`

- O identificador completo da classe contém um código de produto ou o nome do programa de referência, aqui trocado por reticências; o importador deve reconhecer a classe pelas partes mostradas.
- nome em inglês: Simulator Output Port; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Porta de saída do simulador (E/S externa (USB/OPC/DDE)).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `range_mode` |  | Integer |  | 0 |  |  |  |
| `OPC_SERVER1` |  | String |  | (servidor OPC do módulo de E/S) |  |  | só edição |
| `OPC_SERVER2` |  | String |  | (servidor OPC do módulo de E/S) |  |  | só edição |
| `OPC_ITEM1` |  | String |  | Modulo1.AnalogOut0 |  |  | só edição |
| `OPC_ITEM2` |  | String |  | Modulo1.AnalogOut1 |  |  | só edição |
| `DDE_NAME1` |  | String |  | get_0 |  |  | só edição |
| `DDE_NAME2` |  | String |  | get_1 |  |  | só edição |
| `DDE_TOPIC1` |  | String |  | IOPanel |  |  | só edição |
| `DDE_TOPIC2` |  | String |  | IOPanel |  |  | só edição |
| `DDE_ADDR1` |  | Integer |  | 100 |  |  | só edição |
| `DDE_ADDR2` |  | Integer |  | 110 |  |  | só edição |
| `FPC_MODE1` |  | Boolean |  | False |  |  | só edição |
| `FPC_MODE2` |  | Boolean |  | False |  |  | só edição |
| `BEHAVIOR` |  | DDEInOutMode |  | Normal |  |  |  |
| `EZP_COM_AUTO` |  | Integer |  | 0 |  |  | só edição |
| `EZP_COM` |  | Integer |  | 0 |  |  | só edição |
| `EZP_MOD` |  | Integer |  | 0 |  |  | só edição |
| `connected_col` |  | Integer |  | 65535 |  |  | só edição |
| `disconnected_col` |  | Integer |  | 255 |  |  | só edição |

- Saídas: `v1` (diagrama 0); `v2` (diagrama 1); `connected`.

### MultiIO_In `ET.IO.MultiIO_In`

- domínios: pneumático, hidráulico, elétrico.
- Conectores: `A` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `mode` | Estado | Integer |  | 0 | 0 | 1 | parâmetro de simulação; variável `state` |
| `no_manual_switch` |  | Boolean |  | False |  |  | só edição |
- Sons (disparados pelas regras de animação da classe): switch.wav.
- Sons (disparados pelas regras de animação da classe): switch.wav.

### Conector elétrico `ET.IO.MultiIO_Out`

- nome em inglês: Universal I/O; domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: Conector elétrico (E/S externa (USB/OPC/DDE)).
- Conectores: `A` (rótulo 1).

- Saídas: `mode` Estado.

### Distribuidor Multipinos `ET.IO.MultiPin`

- nome em inglês: Multi-pin plug distributor; domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: Distribuidor Multipinos (E/S externa (USB/OPC/DDE)).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `BITMASK` |  | Integer |  | 0 |  |  | parâmetro de simulação |
| `BITMASK_OUT` |  | Integer |  | 0 |  |  | parâmetro de simulação |
| `labelI0` |  | String |  |  |  |  | só edição |
| `labelI1` |  | String |  |  |  |  | só edição |
| `labelI2` |  | String |  |  |  |  | só edição |
| `labelI3` |  | String |  |  |  |  | só edição |
| `labelI4` |  | String |  |  |  |  | só edição |
| `labelI5` |  | String |  |  |  |  | só edição |
| `labelO0` |  | String |  |  |  |  | só edição |
| `labelO1` |  | String |  |  |  |  | só edição |
| `labelO2` |  | String |  |  |  |  | só edição |
| `labelO3` |  | String |  |  |  |  | só edição |
| `labelO4` |  | String |  |  |  |  | só edição |
| `labelO5` |  | String |  |  |  |  | só edição |
| `HardwarePrio` |  | Boolean |  | True |  |  | só edição |

- Saídas: `connected`.

### Painel de conexão `ET.Misc.DistributorPlateA1A2E1E2`

- nome em inglês: Connector panel; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Painel de conexão (Electrical engineering/Electronics / Rotating machines / Miscellaneous).
- Conectores: `A11` (rótulo 1), `A12` (rótulo 2), `A21` (rótulo 3), `A22` (rótulo 4), `E11` (rótulo 5), `E12` (rótulo 6), `E21` (rótulo 7), `E22` (rótulo 8), `P` (rótulo 9).

### Bancada de teste (parte elétrica) `ET.Misc.DistributorPlateMTL1L2L3PE`

- nome em inglês: Engine test bench (electrical part); domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Bancada de teste (parte elétrica) (Electrical engineering/Electronics / Rotating machines / Miscellaneous).
- Conectores: `L11` (rótulo 1), `L12` (rótulo 2), `L21` (rótulo 3), `L22` (rótulo 4), `M` (rótulo 5), `T` (rótulo 6), `L31` (rótulo 7), `L32` (rótulo 8), `PE` (rótulo 9).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `TW` | Intervalo de tempo | Real | s / s | 0.1 | 0.001 | 100 | avançado; variável `T` |

- Saídas: `P` Potência efetiva [W] (diagrama 0); `S` Potência aparente [VA] (diagrama 1); `Q` Potência reatíva [var] (diagrama 2); `cos_phi` PhysicalPowerFactor cos φ (diagrama 3); `v` Tensão linha a linha [V] (diagrama 4); `i` Corrente de fase [A] (diagrama 5).

### GRAFCET I/O `ET.PLC.GrafcetIO_FS4`

- domínios: pneumático, hidráulico, elétrico.
- Conectores: `I0` (rótulo 1), `I1` (rótulo 2), `I2` (rótulo 3), `I3` (rótulo 4), `I4` (rótulo 5), `I5` (rótulo 6), `I6` (rótulo 7), `I7` (rótulo 8), `Q0` (rótulo 9), `Q1` (rótulo 10), `Q2` (rótulo 11), `Q3` (rótulo 12), `Q4` (rótulo 13), `Q5` (rótulo 14), `Q6` (rótulo 15), `Q7` (rótulo 16).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `LabelIn0` |  | String |  |  |  |  | só edição |
| `LabelIn1` |  | String |  |  |  |  | só edição |
| `LabelIn2` |  | String |  |  |  |  | só edição |
| `LabelIn3` |  | String |  |  |  |  | só edição |
| `LabelIn4` |  | String |  |  |  |  | só edição |
| `LabelIn5` |  | String |  |  |  |  | só edição |
| `LabelIn6` |  | String |  |  |  |  | só edição |
| `LabelIn7` |  | String |  |  |  |  | só edição |
| `LabelOut0` |  | String |  |  |  |  | só edição |
| `LabelOut1` |  | String |  |  |  |  | só edição |
| `LabelOut2` |  | String |  |  |  |  | só edição |
| `LabelOut3` |  | String |  |  |  |  | só edição |
| `LabelOut4` |  | String |  |  |  |  | só edição |
| `LabelOut5` |  | String |  |  |  |  | só edição |
| `LabelOut6` |  | String |  |  |  |  | só edição |
| `LabelOut7` |  | String |  |  |  |  | só edição |

- Saídas: `in0`; `in1`; `in2`; `in3`; `in4`; `in5`; `in6`; `in7`.

### GRAFCET PLC `ET.PLC.GrafcetPLC_16I16Q`

- domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: GRAFCET PLC (GRAFCET).
- Conectores: `p` (rótulo 1), `n` (rótulo 2), `I0` (rótulo 3), `I1` (rótulo 4), `I2` (rótulo 5), `I3` (rótulo 6), `I4` (rótulo 7), `I5` (rótulo 8), `I6` (rótulo 9), `I7` (rótulo 10), `I8` (rótulo 11), `I9` (rótulo 12), `I10` (rótulo 13), `I11` (rótulo 14), `I12` (rótulo 15), `I13` (rótulo 16), `I14` (rótulo 17), `I15` (rótulo 18), `Q0` (rótulo 19), `Q1` (rótulo 20), `Q2` (rótulo 21), `Q3` (rótulo 22), `Q4` (rótulo 23), `Q5` (rótulo 24), `Q6` (rótulo 25), `Q7` (rótulo 26), `Q8` (rótulo 27), `Q9` (rótulo 28), `Q10` (rótulo 29), `Q11` (rótulo 30), `Q12` (rótulo 31), `Q13` (rótulo 32), `Q14` (rótulo 33), `Q15` (rótulo 34).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `related_grafcet_pages` |  | String |  |  |  |  | só edição |
| `state` |  | Mode |  | Inactive |  |  | parâmetro de simulação; só edição; variável `state` |
| `AnalogIn0` |  | Boolean |  | false |  |  |  |
| `AnalogIn1` |  | Boolean |  | false |  |  |  |
| `AnalogIn2` |  | Boolean |  | false |  |  |  |
| `AnalogIn3` |  | Boolean |  | false |  |  |  |
| `AnalogIn4` |  | Boolean |  | false |  |  |  |
| `AnalogIn5` |  | Boolean |  | false |  |  |  |
| `AnalogIn6` |  | Boolean |  | false |  |  |  |
| `AnalogIn7` |  | Boolean |  | false |  |  |  |
| `AnalogIn8` |  | Boolean |  | false |  |  |  |
| `AnalogIn9` |  | Boolean |  | false |  |  |  |
| `AnalogIn10` |  | Boolean |  | false |  |  |  |
| `AnalogIn11` |  | Boolean |  | false |  |  |  |
| `AnalogIn12` |  | Boolean |  | false |  |  |  |
| `AnalogIn13` |  | Boolean |  | false |  |  |  |
| `AnalogIn14` |  | Boolean |  | false |  |  |  |
| `AnalogIn15` |  | Boolean |  | false |  |  |  |
| `AnalogOut0` |  | Boolean |  | false |  |  |  |
| `AnalogOut1` |  | Boolean |  | false |  |  |  |
| `AnalogOut2` |  | Boolean |  | false |  |  |  |
| `AnalogOut3` |  | Boolean |  | false |  |  |  |
| `AnalogOut4` |  | Boolean |  | false |  |  |  |
| `AnalogOut5` |  | Boolean |  | false |  |  |  |
| `AnalogOut6` |  | Boolean |  | false |  |  |  |
| `AnalogOut7` |  | Boolean |  | false |  |  |  |
| `AnalogOut8` |  | Boolean |  | false |  |  |  |
| `AnalogOut9` |  | Boolean |  | false |  |  |  |
| `AnalogOut10` |  | Boolean |  | false |  |  |  |
| `AnalogOut11` |  | Boolean |  | false |  |  |  |
| `AnalogOut12` |  | Boolean |  | false |  |  |  |
| `AnalogOut13` |  | Boolean |  | false |  |  |  |
| `AnalogOut14` |  | Boolean |  | false |  |  |  |
| `AnalogOut15` |  | Boolean |  | false |  |  |  |
| `LabelOut0` |  | String |  |  |  |  | só edição |
| `LabelOut1` |  | String |  |  |  |  | só edição |
| `LabelOut2` |  | String |  |  |  |  | só edição |
| `LabelOut3` |  | String |  |  |  |  | só edição |
| `LabelOut4` |  | String |  |  |  |  | só edição |
| `LabelOut5` |  | String |  |  |  |  | só edição |
| `LabelOut6` |  | String |  |  |  |  | só edição |
| `LabelOut7` |  | String |  |  |  |  | só edição |
| `LabelOut8` |  | String |  |  |  |  | só edição |
| `LabelOut9` |  | String |  |  |  |  | só edição |
| `LabelOut10` |  | String |  |  |  |  | só edição |
| `LabelOut11` |  | String |  |  |  |  | só edição |
| `LabelOut12` |  | String |  |  |  |  | só edição |
| `LabelOut13` |  | String |  |  |  |  | só edição |
| `LabelOut14` |  | String |  |  |  |  | só edição |
| `LabelOut15` |  | String |  |  |  |  | só edição |
| `LabelIn0` |  | String |  |  |  |  | só edição |
| `LabelIn1` |  | String |  |  |  |  | só edição |
| `LabelIn2` |  | String |  |  |  |  | só edição |
| `LabelIn3` |  | String |  |  |  |  | só edição |
| `LabelIn4` |  | String |  |  |  |  | só edição |
| `LabelIn5` |  | String |  |  |  |  | só edição |
| `LabelIn6` |  | String |  |  |  |  | só edição |
| `LabelIn7` |  | String |  |  |  |  | só edição |
| `LabelIn8` |  | String |  |  |  |  | só edição |
| `LabelIn9` |  | String |  |  |  |  | só edição |
| `LabelIn10` |  | String |  |  |  |  | só edição |
| `LabelIn11` |  | String |  |  |  |  | só edição |
| `LabelIn12` |  | String |  |  |  |  | só edição |
| `LabelIn13` |  | String |  |  |  |  | só edição |
| `LabelIn14` |  | String |  |  |  |  | só edição |
| `LabelIn15` |  | String |  |  |  |  | só edição |

- Saídas: `in0` Input 0; `in1` Input 1; `in2` Input 2; `in3` Input 3; `in4` Input 4; `in5` Input 5; `in6` Input 6; `in7` Input 7; `in8` Input 8; `in9` Input 9; `in10` Input 10; `in11` Input 11; `in12` Input 12; `in13` Input 13; `in14` Input 14; `in15` Input 15.

### GRAFCET PLC `ET.PLC.GrafcetPLC_32I32Q`

- domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: GRAFCET PLC (GRAFCET).
- Conectores: `p` (rótulo 1), `n` (rótulo 2), `I0` (rótulo 3), `I1` (rótulo 4), `I2` (rótulo 5), `I3` (rótulo 6), `I4` (rótulo 7), `I5` (rótulo 8), `I6` (rótulo 9), `I7` (rótulo 10), `I8` (rótulo 11), `I9` (rótulo 12), `I10` (rótulo 13), `I11` (rótulo 14), `I12` (rótulo 15), `I13` (rótulo 16), `I14` (rótulo 17), `I15` (rótulo 18), `I16` (rótulo 19), `I17` (rótulo 20), `I18` (rótulo 21), `I19` (rótulo 22), `I20` (rótulo 23), `I21` (rótulo 24), `I22` (rótulo 25), `I23` (rótulo 26), `I24` (rótulo 27), `I25` (rótulo 28), `I26` (rótulo 29), `I27` (rótulo 30), `I28` (rótulo 31), `I29` (rótulo 32), `I30` (rótulo 33), `I31` (rótulo 34), `Q0` (rótulo 19), `Q1` (rótulo 20), `Q2` (rótulo 21), `Q3` (rótulo 22), `Q4` (rótulo 23), `Q5` (rótulo 24), `Q6` (rótulo 25), `Q7` (rótulo 26), `Q8` (rótulo 27), `Q9` (rótulo 28), `Q10` (rótulo 29), `Q11` (rótulo 30), `Q12` (rótulo 31), `Q13` (rótulo 32), `Q14` (rótulo 33), `Q15` (rótulo 34), `Q16` (rótulo 35), `Q17` (rótulo 36), `Q18` (rótulo 37), `Q19` (rótulo 38), `Q20` (rótulo 39), `Q21` (rótulo 40), `Q22` (rótulo 41), `Q23` (rótulo 42), `Q24` (rótulo 43), `Q25` (rótulo 44), `Q26` (rótulo 45), `Q27` (rótulo 46), `Q28` (rótulo 47), `Q29` (rótulo 48), `Q30` (rótulo 49), `Q31` (rótulo 50).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `related_grafcet_pages` |  | String |  |  |  |  | só edição |
| `state` |  | Mode |  | Inactive |  |  | parâmetro de simulação; só edição; variável `state` |
| `AnalogIn0` |  | Boolean |  | false |  |  |  |
| `AnalogIn1` |  | Boolean |  | false |  |  |  |
| `AnalogIn2` |  | Boolean |  | false |  |  |  |
| `AnalogIn3` |  | Boolean |  | false |  |  |  |
| `AnalogIn4` |  | Boolean |  | false |  |  |  |
| `AnalogIn5` |  | Boolean |  | false |  |  |  |
| `AnalogIn6` |  | Boolean |  | false |  |  |  |
| `AnalogIn7` |  | Boolean |  | false |  |  |  |
| `AnalogIn8` |  | Boolean |  | false |  |  |  |
| `AnalogIn9` |  | Boolean |  | false |  |  |  |
| `AnalogIn10` |  | Boolean |  | false |  |  |  |
| `AnalogIn11` |  | Boolean |  | false |  |  |  |
| `AnalogIn12` |  | Boolean |  | false |  |  |  |
| `AnalogIn13` |  | Boolean |  | false |  |  |  |
| `AnalogIn14` |  | Boolean |  | false |  |  |  |
| `AnalogIn15` |  | Boolean |  | false |  |  |  |
| `AnalogIn16` |  | Boolean |  | false |  |  |  |
| `AnalogIn17` |  | Boolean |  | false |  |  |  |
| `AnalogIn18` |  | Boolean |  | false |  |  |  |
| `AnalogIn19` |  | Boolean |  | false |  |  |  |
| `AnalogIn20` |  | Boolean |  | false |  |  |  |
| `AnalogIn21` |  | Boolean |  | false |  |  |  |
| `AnalogIn22` |  | Boolean |  | false |  |  |  |
| `AnalogIn23` |  | Boolean |  | false |  |  |  |
| `AnalogIn24` |  | Boolean |  | false |  |  |  |
| `AnalogIn25` |  | Boolean |  | false |  |  |  |
| `AnalogIn26` |  | Boolean |  | false |  |  |  |
| `AnalogIn27` |  | Boolean |  | false |  |  |  |
| `AnalogIn28` |  | Boolean |  | false |  |  |  |
| `AnalogIn29` |  | Boolean |  | false |  |  |  |
| `AnalogIn30` |  | Boolean |  | false |  |  |  |
| `AnalogIn31` |  | Boolean |  | false |  |  |  |
| `AnalogOut0` |  | Boolean |  | false |  |  |  |
| `AnalogOut1` |  | Boolean |  | false |  |  |  |
| `AnalogOut2` |  | Boolean |  | false |  |  |  |
| `AnalogOut3` |  | Boolean |  | false |  |  |  |
| `AnalogOut4` |  | Boolean |  | false |  |  |  |
| `AnalogOut5` |  | Boolean |  | false |  |  |  |
| `AnalogOut6` |  | Boolean |  | false |  |  |  |
| `AnalogOut7` |  | Boolean |  | false |  |  |  |
| `AnalogOut8` |  | Boolean |  | false |  |  |  |
| `AnalogOut9` |  | Boolean |  | false |  |  |  |
| `AnalogOut10` |  | Boolean |  | false |  |  |  |
| `AnalogOut11` |  | Boolean |  | false |  |  |  |
| `AnalogOut12` |  | Boolean |  | false |  |  |  |
| `AnalogOut13` |  | Boolean |  | false |  |  |  |
| `AnalogOut14` |  | Boolean |  | false |  |  |  |
| `AnalogOut15` |  | Boolean |  | false |  |  |  |
| `AnalogOut16` |  | Boolean |  | false |  |  |  |
| `AnalogOut17` |  | Boolean |  | false |  |  |  |
| `AnalogOut18` |  | Boolean |  | false |  |  |  |
| `AnalogOut19` |  | Boolean |  | false |  |  |  |
| `AnalogOut20` |  | Boolean |  | false |  |  |  |
| `AnalogOut21` |  | Boolean |  | false |  |  |  |
| `AnalogOut22` |  | Boolean |  | false |  |  |  |
| `AnalogOut23` |  | Boolean |  | false |  |  |  |
| `AnalogOut24` |  | Boolean |  | false |  |  |  |
| `AnalogOut25` |  | Boolean |  | false |  |  |  |
| `AnalogOut26` |  | Boolean |  | false |  |  |  |
| `AnalogOut27` |  | Boolean |  | false |  |  |  |
| `AnalogOut28` |  | Boolean |  | false |  |  |  |
| `AnalogOut29` |  | Boolean |  | false |  |  |  |
| `AnalogOut30` |  | Boolean |  | false |  |  |  |
| `AnalogOut31` |  | Boolean |  | false |  |  |  |
| `LabelOut0` |  | String |  |  |  |  | só edição |
| `LabelOut1` |  | String |  |  |  |  | só edição |
| `LabelOut2` |  | String |  |  |  |  | só edição |
| `LabelOut3` |  | String |  |  |  |  | só edição |
| `LabelOut4` |  | String |  |  |  |  | só edição |
| `LabelOut5` |  | String |  |  |  |  | só edição |
| `LabelOut6` |  | String |  |  |  |  | só edição |
| `LabelOut7` |  | String |  |  |  |  | só edição |
| `LabelOut8` |  | String |  |  |  |  | só edição |
| `LabelOut9` |  | String |  |  |  |  | só edição |
| `LabelOut10` |  | String |  |  |  |  | só edição |
| `LabelOut11` |  | String |  |  |  |  | só edição |
| `LabelOut12` |  | String |  |  |  |  | só edição |
| `LabelOut13` |  | String |  |  |  |  | só edição |
| `LabelOut14` |  | String |  |  |  |  | só edição |
| `LabelOut15` |  | String |  |  |  |  | só edição |
| `LabelOut16` |  | String |  |  |  |  | só edição |
| `LabelOut17` |  | String |  |  |  |  | só edição |
| `LabelOut18` |  | String |  |  |  |  | só edição |
| `LabelOut19` |  | String |  |  |  |  | só edição |
| `LabelOut20` |  | String |  |  |  |  | só edição |
| `LabelOut21` |  | String |  |  |  |  | só edição |
| `LabelOut22` |  | String |  |  |  |  | só edição |
| `LabelOut23` |  | String |  |  |  |  | só edição |
| `LabelOut24` |  | String |  |  |  |  | só edição |
| `LabelOut25` |  | String |  |  |  |  | só edição |
| `LabelOut26` |  | String |  |  |  |  | só edição |
| `LabelOut27` |  | String |  |  |  |  | só edição |
| `LabelOut28` |  | String |  |  |  |  | só edição |
| `LabelOut29` |  | String |  |  |  |  | só edição |
| `LabelOut30` |  | String |  |  |  |  | só edição |
| `LabelOut31` |  | String |  |  |  |  | só edição |
| `LabelIn0` |  | String |  |  |  |  | só edição |
| `LabelIn1` |  | String |  |  |  |  | só edição |
| `LabelIn2` |  | String |  |  |  |  | só edição |
| `LabelIn3` |  | String |  |  |  |  | só edição |
| `LabelIn4` |  | String |  |  |  |  | só edição |
| `LabelIn5` |  | String |  |  |  |  | só edição |
| `LabelIn6` |  | String |  |  |  |  | só edição |
| `LabelIn7` |  | String |  |  |  |  | só edição |
| `LabelIn8` |  | String |  |  |  |  | só edição |
| `LabelIn9` |  | String |  |  |  |  | só edição |
| `LabelIn10` |  | String |  |  |  |  | só edição |
| `LabelIn11` |  | String |  |  |  |  | só edição |
| `LabelIn12` |  | String |  |  |  |  | só edição |
| `LabelIn13` |  | String |  |  |  |  | só edição |
| `LabelIn14` |  | String |  |  |  |  | só edição |
| `LabelIn15` |  | String |  |  |  |  | só edição |
| `LabelIn16` |  | String |  |  |  |  | só edição |
| `LabelIn17` |  | String |  |  |  |  | só edição |
| `LabelIn18` |  | String |  |  |  |  | só edição |
| `LabelIn19` |  | String |  |  |  |  | só edição |
| `LabelIn20` |  | String |  |  |  |  | só edição |
| `LabelIn21` |  | String |  |  |  |  | só edição |
| `LabelIn22` |  | String |  |  |  |  | só edição |
| `LabelIn23` |  | String |  |  |  |  | só edição |
| `LabelIn24` |  | String |  |  |  |  | só edição |
| `LabelIn25` |  | String |  |  |  |  | só edição |
| `LabelIn26` |  | String |  |  |  |  | só edição |
| `LabelIn27` |  | String |  |  |  |  | só edição |
| `LabelIn28` |  | String |  |  |  |  | só edição |
| `LabelIn29` |  | String |  |  |  |  | só edição |
| `LabelIn30` |  | String |  |  |  |  | só edição |
| `LabelIn31` |  | String |  |  |  |  | só edição |

- Saídas: `in0` Input 0; `in1` Input 1; `in2` Input 2; `in3` Input 3; `in4` Input 4; `in5` Input 5; `in6` Input 6; `in7` Input 7; `in8` Input 8; `in9` Input 9; `in10` Input 10; `in11` Input 11; `in12` Input 12; `in13` Input 13; `in14` Input 14; `in15` Input 15; `in16` Input 16; `in17` Input 17; `in18` Input 18; `in19` Input 19; `in20` Input 20; `in21` Input 21; `in22` Input 22; `in23` Input 23; `in24` Input 24; `in25` Input 25; `in26` Input 26; `in27` Input 27; `in28` Input 27; `in29` Input 29; `in30` Input 30; `in31` Input 31.

### GRAFCET PLC `ET.PLC.GrafcetPLC_8I8Q`

- domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: GRAFCET PLC (GRAFCET).
- Conectores: `p` (rótulo 1), `n` (rótulo 2), `I0` (rótulo 3), `I1` (rótulo 4), `I2` (rótulo 5), `I3` (rótulo 6), `I4` (rótulo 7), `I5` (rótulo 8), `I6` (rótulo 9), `I7` (rótulo 10), `Q0` (rótulo 11), `Q1` (rótulo 12), `Q2` (rótulo 13), `Q3` (rótulo 14), `Q4` (rótulo 15), `Q5` (rótulo 16), `Q6` (rótulo 17), `Q7` (rótulo 18).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `related_grafcet_pages` |  | String |  |  |  |  | só edição |
| `state` |  | Mode |  | Inactive |  |  | parâmetro de simulação; só edição; variável `state` |
| `AnalogIn0` |  | Boolean |  | false |  |  |  |
| `AnalogIn1` |  | Boolean |  | false |  |  |  |
| `AnalogIn2` |  | Boolean |  | false |  |  |  |
| `AnalogIn3` |  | Boolean |  | false |  |  |  |
| `AnalogIn4` |  | Boolean |  | false |  |  |  |
| `AnalogIn5` |  | Boolean |  | false |  |  |  |
| `AnalogIn6` |  | Boolean |  | false |  |  |  |
| `AnalogIn7` |  | Boolean |  | false |  |  |  |
| `AnalogOut0` |  | Boolean |  | false |  |  |  |
| `AnalogOut1` |  | Boolean |  | false |  |  |  |
| `AnalogOut2` |  | Boolean |  | false |  |  |  |
| `AnalogOut3` |  | Boolean |  | false |  |  |  |
| `AnalogOut4` |  | Boolean |  | false |  |  |  |
| `AnalogOut5` |  | Boolean |  | false |  |  |  |
| `AnalogOut6` |  | Boolean |  | false |  |  |  |
| `AnalogOut7` |  | Boolean |  | false |  |  |  |
| `LabelOut0` |  | String |  |  |  |  | só edição |
| `LabelOut1` |  | String |  |  |  |  | só edição |
| `LabelOut2` |  | String |  |  |  |  | só edição |
| `LabelOut3` |  | String |  |  |  |  | só edição |
| `LabelOut4` |  | String |  |  |  |  | só edição |
| `LabelOut5` |  | String |  |  |  |  | só edição |
| `LabelOut6` |  | String |  |  |  |  | só edição |
| `LabelOut7` |  | String |  |  |  |  | só edição |
| `LabelIn0` |  | String |  |  |  |  | só edição |
| `LabelIn1` |  | String |  |  |  |  | só edição |
| `LabelIn2` |  | String |  |  |  |  | só edição |
| `LabelIn3` |  | String |  |  |  |  | só edição |
| `LabelIn4` |  | String |  |  |  |  | só edição |
| `LabelIn5` |  | String |  |  |  |  | só edição |
| `LabelIn6` |  | String |  |  |  |  | só edição |
| `LabelIn7` |  | String |  |  |  |  | só edição |

- Saídas: `in0` Input 0; `in1` Input 1; `in2` Input 2; `in3` Input 3; `in4` Input 4; `in5` Input 5; `in6` Input 6; `in7` Input 7.

### Fusível `ET.Protection.Fuse`

- nome em inglês: Fuse; domínios: elétrico.
- Símbolos da biblioteca: Fusível (Electrical engineering/Electronics / Passive components (IEC)); Fusível (Electrical engineering/Electronics / Passive components (ANSI/NEMA)); 1 A M ~ET_Protection_Fuse (Electrical engineering/Electronics / Automotive technology / Fuses); 1 A F ~ET_Protection_Fuse (Electrical engineering/Electronics / Automotive technology / Fuses); 2 A F ~ET_Protection_Fuse (Electrical engineering/Electronics / Automotive technology / Fuses); 5 A F ~ET_Protection_Fuse (Electrical engineering/Electronics / Automotive technology / Fuses); 7.5 A F ~ET_Protection_Fuse (Electrical engineering/Electronics / Automotive technology / Fuses); 10 A F ~ET_Protection_Fuse (Electrical engineering/Electronics / Automotive technology / Fuses); 15 A F ~ET_Protection_Fuse (Electrical engineering/Electronics / Automotive technology / Fuses); 20 A F ~ET_Protection_Fuse (Electrical engineering/Electronics / Automotive technology / Fuses).
- Conectores: `p` (rótulo 1), `n` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `tripChar` | Característica de desarme | TrippingCharacteristic |  | M |  |  |  |
| `I_N` | Corrente nominal | Real | A / A | 5 | 0.01 | 10000 | variável `I_N` |
| `t1` | TrippingTime (10*I_N) | Real | s / s | 0.02 | 0.0001 | 10 | variável `T1` |
| `c2` | LabelDimensionFactor ~RatedCurrent (~TrippingTime 1h) | Real |  | 1.5 | 1.21 | 9.9 | avançado; variável `c1h` |
| `R` | Resistência | Real | Ohm / Ohm | 0.01 | 0.0001 | 100 | avançado; variável `R` |

- Saídas: `U` Tensão [V] (diagrama 0); `I` Corrente [A] (diagrama 1); `P` Potência [W] (diagrama 2); `tripped`; `noAnimation`.
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Fusível queimado; 2 = Poor contact.
- Parâmetros de falha: `R_err` Resistência [Ohm] padrão 750, faixa 1e-3 a 1E8.

### Plugue e soquete `ET.Protection.PlugAndSocket`

- nome em inglês: Plug and socket; domínios: elétrico.
- Símbolos da biblioteca: Plugue e soquete (Electrical engineering/Electronics / Power supply); Plugue e soquete (Electrical engineering/Electronics / Automotive technology / Power supply).
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `pluggedIn` | Conectado | Boolean |  | true |  |  | parâmetro de simulação; entrada externa |
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Corrente interrompida; 2 = Valor de resistência incorreto; 3 = Curto circuito para terra.
- Parâmetros de falha: `R_err` Resistência [Ohm] padrão 100, faixa 1e-3 a 1E8.
- Sons (disparados pelas regras de animação da classe): switch.wav, switch.wav.

### Relê de pisca alerta `ET.Relay.FlasherUnit`

- nome em inglês: Flasher relay; domínios: elétrico.
- Símbolos da biblioteca: Relê de pisca alerta (Electrical engineering/Electronics / Automotive technology / Relays / Special relays).
- Conectores: `P49` (rótulo 1), `P49a` (rótulo 2), `P31` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `f` | Frequência | Real | Hz / Hz | 1.5 | 0.1 | 100 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `f` |
| `U_N` | Tensão nominal | Real | V / V | 12 | 0.1 | 400 | variável `U_N` |
| `P_N` | Potência nominal | Real | W / W | 1 | 0.01 | 100 | avançado; variável `P_N` |
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Componente sem função ; 2 = Falha na frequência.
- Parâmetros de falha: `f_err` Frequência [Hz] padrão 3, faixa 0.1 a 100.

### Injetor `ET.Relay.Injector`

- nome em inglês: Injector; domínios: elétrico.
- Símbolos da biblioteca: Injetor (Electrical engineering/Electronics / Automotive technology / Actuators).
- Conectores: `p` (rótulo 1), `n` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `U_N` | Tensão nominal | Real | V / V | 12 | 0.1 | 400 | variável `U_N` |
| `I_N` | Corrente nominal | Real | A / A | 0.125 | 0.001 | 100 | variável `I_N` |
| `tau` | PhysicalTimeConstant (~ET_Basic_Inductor) | Real | ms / s | 2.5 | 0.01 | 1000 | avançado; variável `tau` |

- Saídas: `mode` Estado (diagrama 0); `i` Corrente [A] (diagrama 1).

### ElectricalImpulseRelay (~ElectricAC) `ET.Relay.PulseRelayAC`

- domínios: elétrico.
- Símbolos da biblioteca: ElectricalImpulseRelay (~ElectricAC) (Electrical engineering/Electronics / Electrical installation).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C4` (rótulo 3), `C4` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `U_N` | Tensão efetiva (RMS) | Real | V / V | 230 | 0.1 | 600 | variável `U` |
| `S_N` | Potência aparente | Real | VA / VA | 15 | 0.1 | 10000 | avançado; variável `S` |
| `cos_phi_N` | PhysicalPowerFactor cos φ | Real |  | 0.35 | 0.001 | 1 | avançado; variável `cos_phi` |
| `f_N` | Frequência | Real | Hz / Hz | 50 | 30 | 100 | variável `f` |

- Saídas: `mode` Estado (diagrama 0); `R` Resistência [Ohm]; `L` Indutividade [H].
- Som ao mudar `mode`: relay.wav, relay.wav.

### Relé `ET.Relay.Relay`

- nome em inglês: Relay; domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: Relé (Electrical Controls (IEC) / Relays).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `S` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `onDelayTime` | Com retardo na ativação | Real | ms / s | 10 | 0.01 | 10000 | avançado; variável `t_on` |
| `offDelayTime` | Com retardo na desativação | Real | ms / s | 8 | 0.01 | 10000 | avançado; variável `t_off` |
| `R` | Resistência | Real | Ohm / Ohm | 550 | 1 | 10000 | avançado; variável `R` |
| `vMin` | Tensão mínima | Real | V / V | 20 | 0.1 | 300 | avançado; variável `U_min` |
| `actuated` |  | Boolean |  | False |  |  |  |

- Saídas: `mode` Estado (diagrama 0).
- Som ao mudar `mode`: relay.wav, relay.wav.

###  `ET.Relay.Relay`

- domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Relé (Electrical Controls (IEC) / Relays).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | e_k001.pic |  |  | parâmetro de simulação; só edição |

###  `ET.Relay.Relay`

- domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Relé (Electrical Controls (IEC) / Relays).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | e_k001.pic |  |  | parâmetro de simulação; só edição |

### Relé `ET.Relay.Relay2Coils`

- nome em inglês: Relay; domínios: pneumático, hidráulico, elétrico.
- Conectores: `A1` (rótulo 1), `A2` (rótulo 2), `B1` (rótulo 3), `B2` (rótulo 4), `S` (rótulo 5).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `actuated` |  | Boolean |  | False |  |  |  |

- Saídas: `mode` Estado (diagrama 0).
- Som ao mudar `mode`: relay.wav, relay.wav.

### Relé `ET.Relay.RelayCoil`

- nome em inglês: Relay; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Relé (Electrical Controls (IEC) / Relays); 12V ~ElectricRelayCoil (Electrical engineering/Electronics / Automotive technology / Relays / General relays); 24V ~ElectricRelayCoil (Electrical engineering/Electronics / Automotive technology / Relays / General relays).
- Conectores: `A1` (rótulo 1), `A2` (rótulo 2), `S` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `U_N` | Tensão nominal | Real | V / V | 24 | 0.1 | 400 | variável `U_N` |
| `P_N` | Potência nominal | Real | W / W | 1.5 | 0.1 | 10000 | avançado; variável `P_N` |
| `onDelayTime` | Com retardo na ativação | Real | ms / s | 10 | 0.01 | 10000 | avançado; variável `t_on` |
| `offDelayTime` | Com retardo na desativação | Real | ms / s | 8 | 0.01 | 10000 | avançado; variável `t_off` |
| `ratio_pick_up` | Tensão de acionamento | Real | % | 70 | 0 | 100 | avançado; variável `r_pu` |
| `ratio_drop_out` | Queda de tensão | Real | % | 30 | 0 | 100 | avançado; variável `r_do` |
| `actuated` |  | Boolean |  | False |  |  |  |

- Saídas: `mode` Estado (diagrama 0).
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Bobina do relê danificada; 5 = Curto-circuito na bobina do relê; 2 = Relê acionado permanentemente; 3 = Relê não comuta; 4 = Relê não desaciona o contato.
- Parâmetros de falha: `R_err` Resistência [Ohm] padrão 1, faixa 1e-3 a 1E8.
- Som ao mudar `mode`: relay.wav, relay.wav.

### Bobina do relê (AC) `ET.Relay.RelayCoil_AC`

- nome em inglês: Relay coil (AC); domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Bobina do relê (AC) (Electrical Controls (IEC) / Relays).
- Conectores: `A1` (rótulo 1), `A2` (rótulo 2), `S` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `U_N` | Tensão efetiva (RMS) | Real | V / V | 230 | 0.1 | 600 | variável `U` |
| `S_N` | Potência aparente | Real | VA / VA | 15 | 0.1 | 10000 | variável `S` |
| `cos_phi_N` | PhysicalPowerFactor cos φ | Real |  | 0.35 | 0.001 | 1 | variável `cos_phi` |
| `f_N` | Frequência | Real | Hz / Hz | 50 | 30 | 100 | variável `f` |
| `actuated` |  | Boolean |  | False |  |  |  |

- Saídas: `mode` Estado (diagrama 0); `R` Resistência [Ohm]; `L` Indutividade [H].
- Som ao mudar `mode`: relay.wav, relay.wav.

### Relé `ET.Relay.RelayCoil_NEMA`

- nome em inglês: Relay; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Relé (Electrical Controls (ANSI/NEMA) / Relays).
- Conectores: `A1` (rótulo 1), `A2` (rótulo 2), `S` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `U_N` | Tensão nominal | Real | V / V | 24 | 0.1 | 400 | variável `U_N` |
| `P_N` | Potência nominal | Real | W / W | 1.5 | 0.1 | 10000 | avançado; variável `P_N` |
| `onDelayTime` | Com retardo na ativação | Real | ms / s | 10 | 0.01 | 10000 | avançado; variável `t_on` |
| `offDelayTime` | Com retardo na desativação | Real | ms / s | 8 | 0.01 | 10000 | avançado; variável `t_off` |
| `ratio_pick_up` | Tensão de acionamento | Real | % | 70 | 0 | 100 | avançado; variável `r_pu` |
| `ratio_drop_out` | Queda de tensão | Real | % | 30 | 0 | 100 | avançado; variável `r_do` |
| `actuated` |  | Boolean |  | False |  |  |  |

- Saídas: `mode` Estado (diagrama 0).
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Bobina do relê danificada; 5 = Curto-circuito na bobina do relê; 2 = Relê acionado permanentemente; 3 = Relê não comuta; 4 = Relê não desaciona o contato.
- Parâmetros de falha: `R_err` Resistência [Ohm] padrão 1, faixa 1e-3 a 1E8.
- Som ao mudar `mode`: relay.wav, relay.wav.

### Relé com retardo na desativação `ET.Relay.RelayCoil3PinsDelayOff`

- nome em inglês: Relay with switch-off delay; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Relé com retardo na desativação (Electrical Controls (IEC) / Relays).
- Conectores: `A1` (rótulo 1), `A2` (rótulo 2), `B1` (rótulo 3), `S` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `U_N` | Tensão nominal | Real | V / V | 24 | 0.1 | 400 | variável `U_N` |
| `offDelayTime` | Tempo de retardo | Real | s / s | 5 | 0 | 999 | variável `t_off` |
| `P_N` | Potência nominal | Real | W / W | 1.5 | 0.1 | 10000 | avançado; variável `P_N` |
| `actuated` |  | Boolean |  | False |  |  | só edição |

- Saídas: `mode` Estado (diagrama 0); `switchingTimeRel` Tempo remanescente [s].
- Som ao mudar `mode`: relay.wav, relay.wav.

### Relé com retardo na ativação `ET.Relay.RelayCoil3PinsDelayOn`

- nome em inglês: Relay with switch-on delay; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Relé com retardo na ativação (Electrical Controls (IEC) / Relays).
- Conectores: `A1` (rótulo 1), `A2` (rótulo 2), `B1` (rótulo 3), `S` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `U_N` | Tensão nominal | Real | V / V | 24 | 0.1 | 400 | variável `U_N` |
| `onDelayTime` | Tempo de retardo | Real | s / s | 5 | 0 | 999 | variável `t_on` |
| `P_N` | Potência nominal | Real | W / W | 1.5 | 0.1 | 10000 | avançado; variável `P_N` |
| `actuated` |  | Boolean |  | False |  |  | só edição |

- Saídas: `mode` Estado (diagrama 0); `switchingTimeRel` Tempo remanescente [s].
- Som ao mudar `mode`: relay.wav, relay.wav.

### Relay coil with switch-off delay (AC) `ET.Relay.RelayCoilDelayOff_AC`

- domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Relay coil with switch-off delay (AC) (Electrical Controls (IEC) / Relays).
- Conectores: `A1` (rótulo 1), `A2` (rótulo 2), `S` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `offDelayTime` | Tempo de retardo | Real | s / s | 5 | 0 | 999 | variável `t_off` |
| `U_N` | Tensão efetiva (RMS) | Real | V / V | 230 | 0.1 | 600 | variável `U` |
| `S_N` | Potência aparente | Real | VA / VA | 15 | 0.1 | 10000 | variável `S` |
| `cos_phi_N` | PhysicalPowerFactor cos φ | Real |  | 0.35 | 0.001 | 1 | variável `cos_phi` |
| `f_N` | Frequência | Real | Hz / Hz | 50 | 30 | 100 | variável `f` |
| `actuated` |  | Boolean |  | False |  |  |  |

- Saídas: `mode` Estado (diagrama 0); `R` Resistência [Ohm]; `L` Indutividade [H]; `switchingTimeRel` Tempo remanescente [s].
- Som ao mudar `mode`: relay.wav, relay.wav.

### Relay coil with switch-on delay (AC) `ET.Relay.RelayCoilDelayOn_AC`

- domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Relay coil with switch-on delay (AC) (Electrical Controls (IEC) / Relays).
- Conectores: `A1` (rótulo 1), `A2` (rótulo 2), `S` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `onDelayTime` | Tempo de retardo | Real | s / s | 5 | 0 | 999 | variável `t_on` |
| `U_N` | Tensão efetiva (RMS) | Real | V / V | 230 | 0.1 | 600 | variável `U` |
| `S_N` | Potência aparente | Real | VA / VA | 15 | 0.1 | 10000 | variável `S` |
| `cos_phi_N` | PhysicalPowerFactor cos φ | Real |  | 0.35 | 0.001 | 1 | variável `cos_phi` |
| `f_N` | Frequência | Real | Hz / Hz | 50 | 30 | 100 | variável `f` |
| `actuated` |  | Boolean |  | False |  |  |  |

- Saídas: `mode` Estado (diagrama 0); `R` Resistência [Ohm]; `L` Indutividade [H]; `switchingTimeRel` Tempo remanescente [s].
- Som ao mudar `mode`: relay.wav, relay.wav.

### Relé contador `ET.Relay.RelayCounter`

- nome em inglês: Relay counter; domínios: pneumático, hidráulico, elétrico.
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `C` (rótulo 3), `D` (rótulo 4), `S` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `R` | Resistência | Real | Ohm / Ohm | 550 | 1 | 10000 | avançado; variável `R` |
| `vMin` | Tensão mínima | Real | V / V | 20 | 0.1 | 300 | avançado; variável `U_min` |
| `counterStart` | Contador | Integer |  | 5 | 0 | 9999 | parâmetro de simulação; entrada externa; variável `counter_start` |
| `picture` |  | String |  | e_p010.pic |  |  | parâmetro de simulação; só edição |
| `actuated` |  | Boolean |  | False |  |  | só edição |

- Saídas: `mode` Estado (diagrama 0); `counter` Contador.
- Sons (disparados pelas regras de animação da classe): relay.wav.
- Som ao mudar `mode`: relay.wav, relay.wav.

### Relé contador `ET.Relay.RelayCounter`

- nome em inglês: Relay counter; domínios: pneumático, hidráulico, elétrico.

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | e_p010.pic |  |  | só edição |

### Relé contador `ET.Relay.RelayCounter_NEMA`

- nome em inglês: Relay counter; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Relé contador (Electrical Controls (ANSI/NEMA) / Relays).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `C` (rótulo 3), `D` (rótulo 4), `S` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `counterStart` | Contador | Integer |  | 5 | 0 | 9999 | parâmetro de simulação; entrada externa; variável `counter_start` |
| `R` | Resistência | Real | Ohm / Ohm | 550 | 1 | 10000 | avançado; variável `R` |
| `vMin` | Tensão mínima | Real | V / V | 20 | 0.1 | 300 | avançado; variável `U_min` |
| `actuated` |  | Boolean |  | False |  |  | só edição |

- Saídas: `mode` Estado (diagrama 0); `counter` Contador.
- Sons (disparados pelas regras de animação da classe): relay.wav.
- Som ao mudar `mode`: relay.wav, relay.wav.

### Relé contador `ET.Relay.RelayCounter2`

- nome em inglês: Relay counter; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Relé contador (Electrical Controls (IEC) / Relays).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `C` (rótulo 3), `D` (rótulo 4), `S` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `counterStart` | Contador | Integer |  | 5 | 0 | 9999 | parâmetro de simulação; entrada externa; variável `counter_start` |
| `R` | Resistência | Real | Ohm / Ohm | 550 | 1 | 10000 | avançado; variável `R` |
| `vMin` | Tensão mínima | Real | V / V | 20 | 0.1 | 300 | avançado; variável `U_min` |
| `actuated` |  | Boolean |  | False |  |  | só edição |

- Saídas: `mode` Estado (diagrama 0); `counter` Contador.
- Sons (disparados pelas regras de animação da classe): relay.wav.
- Som ao mudar `mode`: relay.wav, relay.wav.

### Relé com retardo na desativação `ET.Relay.RelayDelayOff`

- nome em inglês: Relay with switch-off delay; domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: Relé com retardo na desativação (Electrical Controls (IEC) / Relays).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `S` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `offDelayTime` | Tempo de retardo | Real | s / s | 5 | 0 | 999 | variável `t_off` |
| `R` | Resistência | Real | Ohm / Ohm | 550 | 1 | 10000 | avançado; variável `R` |
| `vMin` | Tensão mínima | Real | V / V | 20 | 0.1 | 300 | avançado; variável `U_min` |
| `actuated` |  | Boolean |  | False |  |  | só edição |

- Saídas: `mode` Estado (diagrama 0); `switchingTimeRel` Tempo remanescente [s].
- Som ao mudar `mode`: relay.wav, relay.wav.

### Relé com retardo na desativação `ET.Relay.RelayDelayOff`

- nome em inglês: Relay with switch-off delay; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Relé com retardo na desativação (Electrical Controls (IEC) / Relays).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | e_k007.pic |  |  | parâmetro de simulação; só edição |

### Relé com retardo na desativação `ET.Relay.RelayDelayOff`

- nome em inglês: Relay with switch-off delay; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Relé com retardo na desativação (Electrical Controls (IEC) / Relays).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | e_k007.pic |  |  | parâmetro de simulação; só edição |

### Relé com retardo na desativação `ET.Relay.RelayDelayOff`

- nome em inglês: Relay with switch-off delay; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Relé com retardo na desativação (Electrical Controls (IEC) / Relays).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | e_k007.pic |  |  | parâmetro de simulação; só edição |

### ET_Relay_RelayDelayOff (~ElectricAC) `ET.Relay.RelayDelayOff_AC`

- domínios: elétrico.
- Símbolos da biblioteca: ET_Relay_RelayDelayOff (~ElectricAC) (Electrical engineering/Electronics / Electrical installation).
- Conectores: `N` (rótulo 1), `L` (rótulo 2), `C3` (rótulo 3), `C4` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `U_N` | Tensão efetiva (RMS) | Real | V / V | 230 | 0.1 | 600 | variável `U` |
| `S_N` | Potência aparente | Real | VA / VA | 15 | 0.1 | 10000 | avançado; variável `S` |
| `cos_phi_N` | PhysicalPowerFactor cos φ | Real |  | 0.35 | 0.001 | 1 | avançado; variável `cos_phi` |
| `f_N` | Frequência | Real | Hz / Hz | 50 | 30 | 100 | variável `f` |
| `offDelayTime` | Tempo de retardo | Real | s / s | 5 | 0.1 | 10000 | variável `t_off` |

- Saídas: `mode` Estado (diagrama 0); `switchingTimeRel` Tempo remanescente [s].
- Som ao mudar `mode`: relay.wav, relay.wav.

### Relé com retardo na desativação `ET.Relay.RelayDelayOffLadder`

- nome em inglês: Relay with switch-off delay; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Relé com retardo na desativação (Electrical Controls (ANSI/NEMA) / Relays).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `S` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `offDelayTime` | Tempo de retardo | Real | s / s | 5 | 0 | 999 | variável `t_off` |
| `R` | Resistência | Real | Ohm / Ohm | 550 | 1 | 10000 | avançado; variável `R` |
| `vMin` | Tensão mínima | Real | V / V | 20 | 0.1 | 300 | avançado; variável `U_min` |
| `actuated` |  | Boolean |  | False |  |  | só edição |

- Saídas: `mode` Estado (diagrama 0); `switchingTimeRel` Tempo remanescente [s].
- Som ao mudar `mode`: relay.wav, relay.wav.

### Relé com retardo na ativação `ET.Relay.RelayDelayOn`

- nome em inglês: Relay with switch-on delay; domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: Relé com retardo na ativação (Electrical Controls (IEC) / Relays).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `S` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `onDelayTime` | Tempo de retardo | Real | s / s | 5 | 0 | 999 | variável `t_on` |
| `R` | Resistência | Real | Ohm / Ohm | 550 | 1 | 10000 | avançado; variável `R` |
| `vMin` | Tensão mínima | Real | V / V | 20 | 0.1 | 300 | avançado; variável `U_min` |
| `actuated` |  | Boolean |  | False |  |  | só edição |

- Saídas: `mode` Estado (diagrama 0); `switchingTimeRel` Tempo remanescente [s].
- Som ao mudar `mode`: relay.wav, relay.wav.

### Relé com retardo na ativação `ET.Relay.RelayDelayOn`

- nome em inglês: Relay with switch-on delay; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Relé com retardo na ativação (Electrical Controls (IEC) / Relays).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | e_k008.pic |  |  | parâmetro de simulação; só edição |

### Relé com retardo na ativação `ET.Relay.RelayDelayOn`

- nome em inglês: Relay with switch-on delay; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Relé com retardo na ativação (Electrical Controls (IEC) / Relays).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | e_k008.pic |  |  | parâmetro de simulação; só edição |

### Relé com retardo na ativação `ET.Relay.RelayDelayOn`

- nome em inglês: Relay with switch-on delay; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Relé com retardo na ativação (Electrical Controls (IEC) / Relays).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | e_k008.pic |  |  | parâmetro de simulação; só edição |

### Relé com retardo na ativação `ET.Relay.RelayDelayOnLadder`

- nome em inglês: Relay with switch-on delay; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Relé com retardo na ativação (Electrical Controls (ANSI/NEMA) / Relays).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `S` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `onDelayTime` | Tempo de retardo | Real | s / s | 5 | 0 | 999 | variável `t_on` |
| `R` | Resistência | Real | Ohm / Ohm | 550 | 1 | 10000 | avançado; variável `R` |
| `vMin` | Tensão mínima | Real | V / V | 20 | 0.1 | 300 | avançado; variável `U_min` |
| `actuated` |  | Boolean |  | False |  |  | só edição |

- Saídas: `mode` Estado (diagrama 0); `switchingTimeRel` Tempo remanescente [s].
- Som ao mudar `mode`: relay.wav, relay.wav.

### Relé `ET.Relay.RelayLadder`

- nome em inglês: Relay; domínios: pneumático, hidráulico, elétrico.
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `S` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `onDelayTime` | Com retardo na ativação | Real | ms / s | 10 | 0.01 | 10000 | avançado; variável `t_on` |
| `offDelayTime` | Com retardo na desativação | Real | ms / s | 8 | 0.01 | 10000 | avançado; variável `t_off` |
| `R` | Resistência | Real | Ohm / Ohm | 550 | 1 | 10000 | avançado; variável `R` |
| `vMin` | Tensão mínima | Real | V / V | 20 | 0.1 | 300 | avançado; variável `U_min` |
| `actuated` |  | Boolean |  | False |  |  |  |

- Saídas: `mode` Estado (diagrama 0).
- Som ao mudar `mode`: relay.wav, relay.wav.

### Relê com contato normalmente fechado `ET.Relay.RelayWithBreakContact`

- nome em inglês: Relay with break contact; domínios: elétrico.
- Símbolos da biblioteca: Relê com contato normalmente fechado (Electrical engineering/Electronics / Automotive technology / Relays / Special relays).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3), `C4` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `U_N` | Tensão nominal | Real | V / V | 12 | 0.1 | 400 | variável `U_N` |
| `P_N` | Potência nominal | Real | W / W | 1.5 | 0.1 | 10000 | avançado; variável `P_N` |
| `tau` | PhysicalTimeConstant (~ET_Basic_Inductor) | Real | ms / s | 2.5 | 0.01 | 1000 | avançado; variável `tau` |

- Saídas: `mode` Estado (diagrama 0); `i` ElectricCurrent (~ET_Basic_Inductor) [A] (diagrama 1).
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Bobina do relê danificada; 5 = Curto-circuito na bobina do relê; 2 = Relê acionado permanentemente; 3 = Relê não comuta; 4 = Relê não desaciona o contato.
- Parâmetros de falha: `R_err` Resistência [Ohm] padrão 1, faixa 1e-3 a 1E8.
- Som ao mudar `mode`: relay.wav, relay.wav.

### Relê com contato comutador `ET.Relay.RelayWithChangeoverContact`

- nome em inglês: Relay with changeover contact; domínios: elétrico.
- Símbolos da biblioteca: Relê com contato comutador (Electrical engineering/Electronics / Automotive technology / Relays / Special relays).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3), `C4` (rótulo 4), `C5` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `U_N` | Tensão nominal | Real | V / V | 12 | 0.1 | 400 | variável `U_N` |
| `P_N` | Potência nominal | Real | W / W | 1.5 | 0.1 | 10000 | avançado; variável `P_N` |
| `tau` | PhysicalTimeConstant (~ET_Basic_Inductor) | Real | ms / s | 2.5 | 0.01 | 1000 | avançado; variável `tau` |

- Saídas: `mode` Estado (diagrama 0); `i` ElectricCurrent (~ET_Basic_Inductor) [A] (diagrama 1).
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Bobina do relê danificada; 5 = Curto-circuito na bobina do relê; 2 = Relê acionado permanentemente; 3 = Relê não comuta; 4 = Relê não desaciona o contato.
- Parâmetros de falha: `R_err` Resistência [Ohm] padrão 1, faixa 1e-3 a 1E8.
- Som ao mudar `mode`: relay.wav, relay.wav.

### Relê com contato normalmente aberto `ET.Relay.RelayWithMakeContact`

- nome em inglês: Relay with make contact; domínios: elétrico.
- Símbolos da biblioteca: Relê com contato normalmente aberto (Electrical engineering/Electronics / Automotive technology / Relays / Special relays).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3), `C4` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `U_N` | Tensão nominal | Real | V / V | 12 | 0.1 | 400 | variável `U_N` |
| `P_N` | Potência nominal | Real | W / W | 1.5 | 0.1 | 10000 | avançado; variável `P_N` |
| `tau` | PhysicalTimeConstant (~ET_Basic_Inductor) | Real | ms / s | 2.5 | 0.01 | 1000 | avançado; variável `tau` |

- Saídas: `mode` Estado (diagrama 0); `i` ElectricCurrent (~ET_Basic_Inductor) [A] (diagrama 1).
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Bobina do relê danificada; 5 = Curto-circuito na bobina do relê; 2 = Relê acionado permanentemente; 3 = Relê não comuta; 4 = Relê não desaciona o contato.
- Parâmetros de falha: `R_err` Resistência [Ohm] padrão 1, faixa 1e-3 a 1E8.
- Som ao mudar `mode`: relay.wav, relay.wav.

### Relé de proteção `ET.Relay.StartingCurrentLimiter`

- nome em inglês: Starting current limiter; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Relé de proteção (Electrical Controls (IEC) / Relays); Relé de proteção (Electrical Controls (ANSI/NEMA) / Relays).
- Conectores: `pL` (rótulo 1), `nL` (rótulo 2), `pC` (rótulo 3), `nC` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `maxLimitingTime` | Duração | Real | ms / s | 0.05 | 1 | 10000 | parâmetro de simulação; variável `t` |
| `iLimit` | Limite da corrente | Real | A / A | 2 | 0.01 | 100 | parâmetro de simulação; variável `I_limit` |

- Saídas: `active`.

### Relé de proteção `ET.Relay.StartingCurrentLimiter`

- nome em inglês: Starting current limiter; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Relé de proteção (Electrical Controls (IEC) / Relays); Relé de proteção (Electrical Controls (ANSI/NEMA) / Relays).

### Solenóide de válvula proporcional, posição controlada `ET.Relay.ValveContSolenoid`

- nome em inglês: Proportional valve solenoid, position controlled; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Solenóide de válvula proporcional, posição controlada (Pneumatic / Proportional valves); Solenóide de válvula proporcional, posição controlada (Electrical Controls (IEC) / Relays); Solenóide de válvula proporcional, posição controlada (Electrical Controls (ANSI/NEMA) / Relays).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `C` (rótulo 3), `S` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `R` | Resistência | Real | Ohm / Ohm | 128 | 1 | 10000 | avançado; variável `R` |
| `vMin` | Tensão mínima | Real | V / V | 20 | 0.1 | 300 | avançado; variável `U_min` |
| `iOutMax` | ElectricCurrent (max) | Real | A / A | 0.1 | 0.01 | 10 | variável `I_out_max` |

- Saídas: `U_in` ElectricVoltage (in) [V] (diagrama 0); `i_out` ElectricCurrent (out) [A] (diagrama 1).

### Válvula solenóide `ET.Relay.ValveSolenoid`

- nome em inglês: Valve solenoid; domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: Válvula solenóide (Pneumatic / Directional valves / Solenoid operated); Válvula solenóide (Hydraulic / Directional valves / Solenoid operated); Válvula solenóide (Electrical Controls (IEC) / Relays).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `E` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `R` | Resistência | Real | Ohm / Ohm | 90 | 1 | 10000 | avançado; variável `R` |
| `vMin` | Tensão mínima | Real | V / V | 20 | 0.1 | 300 | avançado; variável `U_min` |
| `actuated` |  | Boolean |  | False |  |  | só edição |

- Saídas: `mode` Estado (diagrama 0).

### Válvula solenóide `ET.Relay.ValveSolenoid`

- nome em inglês: Valve solenoid; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Válvula solenóide (Pneumatic / Directional valves / Solenoid operated); Válvula solenóide (Hydraulic / Directional valves / Solenoid operated); Válvula solenóide (Electrical Controls (IEC) / Relays).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | e_y001.pic |  |  | parâmetro de simulação; só edição |

### Válvula solenóide `ET.Relay.ValveSolenoid`

- nome em inglês: Valve solenoid; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Válvula solenóide (Pneumatic / Directional valves / Solenoid operated); Válvula solenóide (Hydraulic / Directional valves / Solenoid operated); Válvula solenóide (Electrical Controls (IEC) / Relays).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | e_y001.pic |  |  | parâmetro de simulação; só edição |

### Válvula solenóide `ET.Relay.ValveSolenoidLadder`

- nome em inglês: Valve solenoid; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Válvula solenóide (Electrical Controls (ANSI/NEMA) / Relays).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `E` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `R` | Resistência | Real | Ohm / Ohm | 90 | 1 | 10000 | avançado; variável `R` |
| `vMin` | Tensão mínima | Real | V / V | 20 | 0.1 | 300 | avançado; variável `U_min` |
| `actuated` |  | Boolean |  | False |  |  | só edição |

- Saídas: `mode` Estado (diagrama 0).

### Relê de acionamento do limpador `ET.Relay.WindshieldWiperRelay`

- nome em inglês: Windshield wiper interval relay; domínios: elétrico.
- Símbolos da biblioteca: Relê de acionamento do limpador (Electrical engineering/Electronics / Automotive technology / Relays / Special relays).
- Conectores: `PI` (rótulo 1), `PT` (rótulo 2), `P15` (rótulo 3), `P31` (rótulo 4), `P53M` (rótulo 5), `P53S` (rótulo 6).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `U_N` | Tensão nominal | Real | V / V | 12 | 0.1 | 400 | variável `U_N` |
| `P_N` | Potência nominal | Real | W / W | 1 | 0.1 | 10000 | avançado; variável `P_N` |
| `f` | Frequência | Real | Hz / Hz | 0.2 | 0.01 | 10 | parâmetro de simulação; entrada externa; variável `f` |

- Saídas: `mode` Estado (diagrama 0).
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Relê não comuta; 2 = Relê acionado permanentemente; 3 = Falha na frequência.
- Parâmetros de falha: `f_err` Frequência [Hz] padrão 1, faixa 0.01 a 10.
- Som ao mudar `mode`: relay.wav, relay.wav.

### Transistor MOSFET canal P BS250 `ET.Semiconductor.BS250`

- nome em inglês: BS250, P-channel MOSFET transistor; domínios: elétrico.
- Símbolos da biblioteca: Transistor MOSFET canal P BS250 (Electrical engineering/Electronics / Semiconductors (IEC)); Transistor MOSFET canal P BS250 (Electrical engineering/Electronics / Semiconductors (ANSI/NEMA)); Transistor MOSFET canal P BS250 (Electrical engineering/Electronics / Automotive technology / Semiconductors (IEC)).
- Conectores: `D` (rótulo 1), `G` (rótulo 2), `S` (rótulo 3).

### Transistor MOSFET canal N BUZ10 `ET.Semiconductor.BUZ10`

- nome em inglês: BUZ10, N-channel MOSFET transistor; domínios: elétrico.
- Símbolos da biblioteca: Transistor MOSFET canal N BUZ10 (Electrical engineering/Electronics / Semiconductors (IEC)); Transistor MOSFET canal N BUZ10 (Electrical engineering/Electronics / Semiconductors (ANSI/NEMA)); Transistor MOSFET canal N BUZ10 (Electrical engineering/Electronics / Automotive technology / Semiconductors (IEC)).
- Conectores: `D` (rótulo 1), `G` (rótulo 2), `S` (rótulo 3).

### Diac `ET.Semiconductor.Diac`

- domínios: elétrico.
- Símbolos da biblioteca: Diac (Electrical engineering/Electronics / Semiconductors (IEC)); Diac (Electrical engineering/Electronics / Semiconductors (ANSI/NEMA)).
- Conectores: `A1` (rótulo 1), `A2` (rótulo 2).

### Diodo `ET.Semiconductor.Diode`

- nome em inglês: Diode; domínios: elétrico.
- Conectores: `p` (rótulo 1), `n` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `P_max` | Potência máxima | Real | W / W | 1000 | 0.1 | 100000 | variável `P_max` |
| `vRef` | Tensão de referência | Real | V / V | 0.7 | 0.1 | 100 | variável `U_ref` |
| `iRef` | Corrente de referência | Real | mA / A | 12.6 | 1 | 10000 | variável `I_ref` |
| `R` | Resistência em série | Real | Ohm / Ohm | 0.0341512 | 0.001 | 1000 | avançado; variável `R` |
| `Ids` | Corrente de saturação | Real | A / A | 7.02767e-9 | 1e-15 | 100 | avançado; variável `IDS` |

- Saídas: `v` Tensão [V] (diagrama 0); `i` Corrente [mA] (diagrama 1); `broken`; `noAnimation`.

### Diodo, 1N4007 `ET.Semiconductor.Diode_1N4007`

- nome em inglês: 1N4007, Diode; domínios: elétrico.
- Símbolos da biblioteca: Diodo, 1N4007 (Electrical engineering/Electronics / Semiconductors (IEC)); Diodo, 1N4007 (Electrical engineering/Electronics / Semiconductors (ANSI/NEMA)); 1N4007, ~ET_Semiconductor_Diode (Electrical engineering/Electronics / Automotive technology / Semiconductors (IEC)).
- Conectores: `p` (rótulo 1), `n` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `P_max` | Potência máxima | Real | W / W | 1000 | 0.1 | 100000 | variável `P_max` |
| `vRef` | Tensão de referência | Real | V / V | 0.7 | 0.1 | 100 | variável `U_ref` |
| `iRef` | Corrente de referência | Real | mA / A | 12.6 | 1 | 10000 | variável `I_ref` |
| `R` | Resistência em série | Real | Ohm / Ohm | 0.0341512 | 0.001 | 1000 | avançado; variável `R` |
| `Ids` | Corrente de saturação | Real | A / A | 7.02767e-9 | 1e-15 | 100 | avançado; variável `IDS` |

- Saídas: `v` Tensão [V] (diagrama 0); `i` Corrente [mA] (diagrama 1); `broken`; `noAnimation`.

### LED azul `ET.Semiconductor.LED_blue`

- nome em inglês: LED, blue; domínios: elétrico.
- Símbolos da biblioteca: LED azul (Electrical engineering/Electronics / Semiconductors (IEC)); LED azul (Electrical engineering/Electronics / Semiconductors (ANSI/NEMA)); LED azul (Electrical engineering/Electronics / Automotive technology / Lamps / Indicator lights); LED azul (Electrical engineering/Electronics / Automotive technology / Semiconductors (IEC)).
- Conectores: `p` (rótulo 1), `n` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `P_max` | Potência máxima | Real | W / W | 1000 | 0.1 | 100000 | variável `P_max` |
| `vRef` | Tensão de referência | Real | V / V | 4 | 0.1 | 100 | variável `U_ref` |
| `iRef` | Corrente de referência | Real | mA / A | 35 | 1 | 10000 | variável `I_ref` |
| `R` | Resistência em série | Real | Ohm / Ohm | 12.5 | 0.001 | 1000 | avançado; variável `R` |
| `Ids` | Corrente de saturação | Real | A / A | 1e-12 | 1e-15 | 100 | avançado; variável `IDS` |
| `sig_color` | Cor do sinal | Integer |  | 16744448 |  |  | parâmetro de simulação; entrada externa; variável `color` |
| `reverseArrowDirection` | Reverse arrow direction | Boolean |  | false |  |  | só edição |

- Saídas: `v` Tensão [V] (diagrama 0); `i` Corrente [mA] (diagrama 1); `brightness` Brilho (diagrama 2); `broken`; `noAnimation`.

### LED verde `ET.Semiconductor.LED_green`

- nome em inglês: LED, green; domínios: elétrico.
- Símbolos da biblioteca: LED verde (Electrical engineering/Electronics / Semiconductors (IEC)); LED verde (Electrical engineering/Electronics / Semiconductors (ANSI/NEMA)); LED verde (Electrical engineering/Electronics / Automotive technology / Lamps / Indicator lights); LED verde (Electrical engineering/Electronics / Automotive technology / Semiconductors (IEC)).
- Conectores: `p` (rótulo 1), `n` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `P_max` | Potência máxima | Real | W / W | 1000 | 0.1 | 100000 | variável `P_max` |
| `vRef` | Tensão de referência | Real | V / V | 2.2 | 0.1 | 100 | variável `U_ref` |
| `iRef` | Corrente de referência | Real | mA / A | 30 | 1 | 10000 | variável `I_ref` |
| `R` | Resistência em série | Real | Ohm / Ohm | 9 | 0.001 | 1000 | avançado; variável `R` |
| `Ids` | Corrente de saturação | Real | A / A | 1e-12 | 1e-15 | 100 | avançado; variável `IDS` |
| `sig_color` | Cor do sinal | Integer |  | 4259584 |  |  | parâmetro de simulação; entrada externa; variável `color` |
| `reverseArrowDirection` | Reverse arrow direction | Boolean |  | false |  |  | só edição |

- Saídas: `v` Tensão [V] (diagrama 0); `i` Corrente [mA] (diagrama 1); `brightness` Brilho (diagrama 2); `broken`; `noAnimation`.

### LED vermelho e verde `ET.Semiconductor.LED_green_red`

- nome em inglês: LED, red or green; domínios: elétrico.
- Símbolos da biblioteca: LED vermelho e verde (Electrical engineering/Electronics / Semiconductors (IEC)); LED vermelho e verde (Electrical engineering/Electronics / Semiconductors (ANSI/NEMA)).
- Conectores: `p` (rótulo 1), `n` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `P_max` | Potência máxima | Real | W / W | 1000 | 0.1 | 100000 | variável `P_max` |
| `R` | Resistência em série | Real | Ohm / Ohm | 9 | 0.001 | 1000 | avançado; variável `R` |
| `vRefG` | Tensão de referência | Real | V / V | 2.2 | 0.1 | 100 | variável `U_ref_G` |
| `iRefG` | Corrente de referência | Real | mA / A | 30 | 1 | 10000 | variável `I_ref_G` |
| `IdsG` | Corrente de saturação | Real | A / A | 1e-12 | 1e-15 | 100 | avançado; variável `IDS_G` |
| `vRefR` | Tensão de referência | Real | V / V | 2 | 0.1 | 100 | variável `U_ref_R` |
| `iRefR` | Corrente de referência | Real | mA / A | 25 | 1 | 10000 | variável `I_ref_R` |
| `IdsR` | Corrente de saturação | Real | A / A | 1e-12 | 1e-15 | 100 | avançado; variável `IDS_R` |
| `reverseArrowDirection` | Reverse arrow direction | Boolean |  | false |  |  | só edição |

- Saídas: `v` Tensão [V] (diagrama 0); `i` Corrente [mA] (diagrama 1); `brightnessG` Brilho (diagrama 3); `brightnessR` Brilho (diagrama 2); `brokenG`; `brokenR`; `noAnimation`.

### LED vermelho `ET.Semiconductor.LED_red`

- nome em inglês: LED, red; domínios: elétrico.
- Símbolos da biblioteca: LED vermelho (Electrical engineering/Electronics / Semiconductors (IEC)); LED vermelho (Electrical engineering/Electronics / Semiconductors (ANSI/NEMA)); LED vermelho (Electrical engineering/Electronics / Automotive technology / Lamps / Indicator lights); LED vermelho (Electrical engineering/Electronics / Automotive technology / Semiconductors (IEC)).
- Conectores: `p` (rótulo 1), `n` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `P_max` | Potência máxima | Real | W / W | 1000 | 0.1 | 100000 | variável `P_max` |
| `vRef` | Tensão de referência | Real | V / V | 2 | 0.1 | 100 | variável `U_ref` |
| `iRef` | Corrente de referência | Real | mA / A | 25 | 1 | 10000 | variável `I_ref` |
| `R` | Resistência em série | Real | Ohm / Ohm | 9 | 0.001 | 1000 | avançado; variável `R` |
| `Ids` | Corrente de saturação | Real | A / A | 1e-12 | 1e-15 | 100 | avançado; variável `IDS` |
| `sig_color` | Cor do sinal | Integer |  | 255 |  |  | parâmetro de simulação; entrada externa; variável `color` |
| `reverseArrowDirection` | Reverse arrow direction | Boolean |  | false |  |  | só edição |

- Saídas: `v` Tensão [V] (diagrama 0); `i` Corrente [mA] (diagrama 1); `brightness` Brilho (diagrama 2); `broken`; `noAnimation`.

### Transistor JFET canal N `ET.Semiconductor.NJFET`

- nome em inglês: N-channel JFET transistor; domínios: elétrico.
- Conectores: `D` (rótulo 1), `G` (rótulo 2), `S` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `vt0` | Tensão limiar | Real | V / V | -3 | -20 | 0 | avançado; variável `Vto` |
| `beta` | Parâmetro de transcondução | Real | A/V2 / A/V2 | 1.304e-3 | 1e-6 | 1e-1 | avançado; variável `Beta` |
| `lambda` | Parâmetro de modulação na extensão do canal | Real | 1/V / 1/V | 2.25e-3 | 1e-6 | 1e-1 | avançado; variável `Lambda` |

### Transistor JFET canal N 2N3819 `ET.Semiconductor.NJFET_2N3819`

- nome em inglês: 2N3819, N-channel JFET transistor; domínios: elétrico.
- Símbolos da biblioteca: Transistor JFET canal N 2N3819 (Electrical engineering/Electronics / Semiconductors (IEC)); Transistor JFET canal N 2N3819 (Electrical engineering/Electronics / Semiconductors (ANSI/NEMA)).
- Conectores: `D` (rótulo 1), `G` (rótulo 2), `S` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `vt0` | Tensão limiar | Real | V / V | -3 | -20 | 0 | avançado; variável `Vto` |
| `beta` | Parâmetro de transcondução | Real | A/V2 / A/V2 | 1.304e-3 | 1e-6 | 1e-1 | avançado; variável `Beta` |
| `lambda` | Parâmetro de modulação na extensão do canal | Real | 1/V / 1/V | 2.25e-3 | 1e-6 | 1e-1 | avançado; variável `Lambda` |

### Transistor NPN `ET.Semiconductor.NPN`

- nome em inglês: NPN transistor; domínios: elétrico.
- Conectores: `C` (rótulo 1), `B` (rótulo 2), `E` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `Bf` | Ganho de corrente de avanço | Real |  | 120 | 0.1 | 1000 | parâmetro de simulação; variável `BF` |
| `Br` | Ganho de corrente reversa | Real |  | 1 | 0.1 | 1000 | parâmetro de simulação; avançado; variável `BR` |
| `Is` | Corrente de saturação | Real | A / A | 8.81138e-14 | 1e-16 | 1e-3 | parâmetro de simulação; avançado; variável `IS` |
| `Vaf` | Avançar tensão inicial | Real | V / V | 64 | 1 | 1000 | parâmetro de simulação; avançado; variável `VAF` |

### Transistor NPN BC140 `ET.Semiconductor.NPN_BC140`

- nome em inglês: BC140, NPN transistor; domínios: elétrico.
- Símbolos da biblioteca: Transistor NPN BC140 (Electrical engineering/Electronics / Semiconductors (IEC)); Transistor NPN BC140 (Electrical engineering/Electronics / Semiconductors (ANSI/NEMA)); Transistor NPN BC140 (Electrical engineering/Electronics / Automotive technology / Semiconductors (IEC)).
- Conectores: `C` (rótulo 1), `B` (rótulo 2), `E` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `Bf` | Ganho de corrente de avanço | Real |  | 120 | 0.1 | 1000 | parâmetro de simulação; variável `BF` |
| `Br` | Ganho de corrente reversa | Real |  | 1 | 0.1 | 1000 | parâmetro de simulação; avançado; variável `BR` |
| `Is` | Corrente de saturação | Real | A / A | 8.81138e-14 | 1e-16 | 1e-3 | parâmetro de simulação; avançado; variável `IS` |
| `Vaf` | Avançar tensão inicial | Real | V / V | 64 | 1 | 1000 | parâmetro de simulação; avançado; variável `VAF` |

### Transistor NPN BC457 `ET.Semiconductor.NPN_BC547`

- nome em inglês: BC547, NPN transistor; domínios: elétrico.
- Símbolos da biblioteca: Transistor NPN BC457 (Electrical engineering/Electronics / Semiconductors (IEC)); Transistor NPN BC457 (Electrical engineering/Electronics / Semiconductors (ANSI/NEMA)).
- Conectores: `C` (rótulo 1), `B` (rótulo 2), `E` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `Bf` | Ganho de corrente de avanço | Real |  | 294.3 | 0.1 | 1000 | parâmetro de simulação; variável `BF` |
| `Br` | Ganho de corrente reversa | Real |  | 7.946 | 0.1 | 1000 | parâmetro de simulação; avançado; variável `BR` |
| `Is` | Corrente de saturação | Real | A / A | 2.39E-14 | 1e-16 | 1e-3 | parâmetro de simulação; avançado; variável `IS` |
| `Vaf` | Avançar tensão inicial | Real | V / V | 63.2 | 1 | 1000 | parâmetro de simulação; avançado; variável `VAF` |

### Amplificador operacional `ET.Semiconductor.OpAmp`

- nome em inglês: Operational amplifier; domínios: elétrico.
- Conectores: `in_p` (rótulo 1), `in_n` (rótulo 2), `out` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `modelType` | Modelo físico | Integer |  | 1 |  |  | variável `mode` |
| `Slope` | Ganho de malha aberta | Real |  | 10000 | 1 | 1e7 | variável `V0` |
| `R_in` | Resistência de entrada | Real | Ohm / Ohm | 1e6 | 1 | 1e9 | variável `R_in` |
| `R_out` | Resistência de saída | Real | Ohm / Ohm | 100 | 1 | 1000 | variável `R_out` |
| `v_max` | Tensão máx. | Real | V / V | 12 | -400 | 400 | variável `US_p` |
| `v_min` | Tensão mín. | Real | V / V | -12 | -400 | 400 | variável `US_n` |
| `outputControlLimit_max` | Max. control limit | Real | % / V | 92 | 1 | 100 | avançado; variável `LIM_p` |
| `outputControlLimit_min` | Min. control limit | Real | % / V | 83 | 1 | 100 | avançado; variável `LIM_n` |
| `T` | Constante de tempo | Real | ms / s | 0.1 | 0.001 | 1 | avançado; variável `T` |

- Saídas: `v_in` Tensão [mV] (diagrama 0); `v_out` Tensão [V] (diagrama 1).

### Amplificador operacional com pinos de alimentação `ET.Semiconductor.OpAmp2`

- nome em inglês: Operational amplifier with power supply pins; domínios: elétrico.
- Conectores: `in_p` (rótulo 1), `in_n` (rótulo 2), `out` (rótulo 3), `VMax` (rótulo 4), `VMin` (rótulo 5).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `modelType` | Modelo físico | Integer |  | 1 |  |  | variável `mode` |
| `Slope` | Ganho de malha aberta | Real |  | 10000 | 1 | 1e7 | variável `V0` |
| `R_in` | Resistência de entrada | Real | Ohm / Ohm | 1e6 | 1 | 1e9 | variável `R_in` |
| `R_out` | Resistência de saída | Real | Ohm / Ohm | 10 | 1 | 1000 | variável `R_out` |
| `outputControlLimit_max` | Max. control limit | Real | % / V | 92 | 1 | 100 | avançado; variável `LIM_p` |
| `outputControlLimit_min` | Min. control limit | Real | % / V | 83 | 1 | 100 | avançado; variável `LIM_n` |
| `T` | Constante de tempo | Real | ms / s | 0.1 | 0.001 | 1 | avançado; variável `T` |

- Saídas: `v_in` Tensão [mV] (diagrama 0); `v_out` Tensão [V] (diagrama 1).

### Amplificador operacional `ET.Semiconductor.OpAmp3`

- nome em inglês: Operational amplifier; domínios: elétrico.
- Símbolos da biblioteca: Amplificador operacional (Electrical engineering/Electronics / Integrated circuits).
- Conectores: `in_p` (rótulo 1), `in_n` (rótulo 2), `out` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `modelType` | Modelo físico | Integer |  | 1 |  |  | variável `mode` |
| `Slope` | Ganho de malha aberta | Real |  | 200000 | 1 | 1e7 | variável `V0` |
| `R_in` | Resistência de entrada | Real | MOhm / Ohm | 6.3 | 0.001 | 1e3 | variável `R_in` |
| `R_out` | Resistência de saída | Real | Ohm / Ohm | 10 | 1 | 1000 | variável `R_out` |
| `v_max` | Tensão máx. | Real | V / V | 15 | -400 | 400 | variável `US_p` |
| `v_min` | Tensão mín. | Real | V / V | -15 | -400 | 400 | variável `US_n` |
| `outputControlLimit_max` | Max. control limit | Real | % / V | 92 | 1 | 100 | avançado; variável `LIM_p` |
| `outputControlLimit_min` | Min. control limit | Real | % / V | 83 | 1 | 100 | avançado; variável `LIM_n` |
| `U_off` | Offset voltage | Real | V / V | 0 | -10 | 10 | avançado; variável `U_off` |
| `SR` | Slew rate | Real | V/us / V/us | 0.5 | 0.01 | 100000 | avançado; variável `SR` |

- Saídas: `v_in` Tensão [mV] (diagrama 0); `v_out` Tensão [V] (diagrama 1).

### Amplificador operacional com pinos de alimentação `ET.Semiconductor.OpAmp4`

- nome em inglês: Operational amplifier with power supply pins; domínios: elétrico.
- Símbolos da biblioteca: Amplificador operacional com pinos de alimentação (Electrical engineering/Electronics / Integrated circuits).
- Conectores: `in_p` (rótulo 1), `in_n` (rótulo 2), `out` (rótulo 3), `VMax` (rótulo 4), `VMin` (rótulo 5).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `modelType` | Modelo físico | Integer |  | 1 |  |  | variável `mode` |
| `Slope` | Ganho de malha aberta | Real |  | 200000 | 1 | 1e7 | variável `V0` |
| `R_in` | Resistência de entrada | Real | MOhm / Ohm | 6.3 | 0.001 | 1e3 | variável `R_in` |
| `R_out` | Resistência de saída | Real | Ohm / Ohm | 10 | 1 | 1000 | variável `R_out` |
| `outputControlLimit_max` | Max. control limit | Real | % / V | 92 | 1 | 100 | avançado; variável `LIM_p` |
| `outputControlLimit_min` | Min. control limit | Real | % / V | 83 | 1 | 100 | avançado; variável `LIM_n` |
| `U_off` | Offset voltage | Real | V / V | 0 | -10 | 10 | avançado; variável `U_off` |
| `SR` | Slew rate | Real | V/us / V/us | 0.5 | 0.01 | 100000 | avançado; variável `SR` |

- Saídas: `v_in` Tensão [mV] (diagrama 0); `v_out` Tensão [V] (diagrama 1).

### Opto-SCR `ET.Semiconductor.Opto_SCR`

- domínios: elétrico.
- Símbolos da biblioteca: Opto-SCR (Electrical engineering/Electronics / Semiconductors (IEC)); Opto-SCR (Electrical engineering/Electronics / Semiconductors (ANSI/NEMA)).
- Conectores: `p` (rótulo 1), `n` (rótulo 2), `A` (rótulo 3), `K` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `vRef` | Tensão de referência | Real | V / V | 2 | 0.1 | 100 | variável `U_ref_led` |
| `iRef` | Corrente de referência | Real | mA / A | 25 | 1 | 10000 | variável `I_ref_led` |
| `VTM` | Conducting voltage | Real | V / V | 1.7 | 0.001 | 10000 | avançado; variável `VTM` |
| `ITM` | Conducting current | Real | A / A | 30 | 1e-6 | 10000 | avançado; variável `ITM` |
| `VH` | Holding voltage | Real | V / V | 0.5 | 0.001 | 10000 | avançado; variável `VH` |
| `IH` | Holding current | Real | A / A | 6e-3 | 1e-6 | 10000 | avançado; variável `IH` |
| `sig_color` | Cor do sinal | Integer |  | 255 |  |  | parâmetro de simulação; entrada externa; variável `color` |
| `outline_type` | Outline | Integer |  | 0 |  |  |  |
| `reverseArrowDirection` | Reverse arrow direction | Boolean |  | false |  |  | só edição |

- Saídas: `brightness` Brilho; `state` Estado (diagrama 1).

### Opto-triac `ET.Semiconductor.OptoTriac`

- domínios: elétrico.
- Símbolos da biblioteca: Opto-triac (Electrical engineering/Electronics / Semiconductors (IEC)); Opto-triac (Electrical engineering/Electronics / Semiconductors (ANSI/NEMA)).
- Conectores: `p` (rótulo 1), `n` (rótulo 2), `MT1` (rótulo 3), `MT2` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `vRef` | Tensão de referência | Real | V / V | 2 | 0.1 | 100 | variável `U_ref_led` |
| `iRef` | Corrente de referência | Real | mA / A | 25 | 1 | 10000 | variável `I_ref_led` |
| `zero_crossing` | Zero crossing | Boolean |  | false |  |  |  |
| `VDRM` | Forward breakthrough voltage | Real | V / V | 400 | 0.001 | 10000 | avançado; variável `VDRM` |
| `IDRM` | Repetitive peak off-state current | Real | A / A | 1e-3 | 1e-6 | 10000 | avançado; variável `IDRM` |
| `VT` | On-state voltage | Real | V / V | 1.4 | 0.001 | 10000 | avançado; variável `VT` |
| `IT` | On-state current | Real | A / A | 4.2 | 1e-6 | 10000 | avançado; variável `IT` |
| `IH` | Holding current | Real | A / A | 1.5e-3 | 1e-6 | 10000 | avançado; variável `IH` |
| `sig_color` | Cor do sinal | Integer |  | 255 |  |  | parâmetro de simulação; entrada externa; variável `color` |
| `outline_type` | Outline | Integer |  | 0 |  |  |  |
| `reverseArrowDirection` | Reverse arrow direction | Boolean |  | false |  |  | só edição |

- Saídas: `brightness` Brilho; `state` Estado (diagrama 1).

### Fotodiodo `ET.Semiconductor.Photodiode`

- nome em inglês: Photodiode; domínios: elétrico.
- Símbolos da biblioteca: Fotodiodo (Electrical engineering/Electronics / Automotive technology / Sensors).
- Conectores: `p` (rótulo 1), `n` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `sig_color` | Cor do sinal | Integer |  | 65535 |  |  | variável `color` |
| `illuminance` | Iluminância | Real | lx | 0 | 0 | 100000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `Ev` |
| `iMax` |  | Real | lx / lx | 100000 | 1 | 1e8 |  |
| `ID` | Corrente no escuro | Real | uA / A | 1e-3 | 1e-6 | 1000 | variável `ID` |
| `ISC` | ElectricShortCircuitCurrent (100 lx) | Real | uA / A | 2 | 0.001 | 1000 | variável `ISC` |

- Saídas: `v` Tensão [V] (diagrama 1); `i` Corrente [mA] (diagrama 2); `indicatorHalo`; `PIC_Halo`.

### Transistor JFET canal P `ET.Semiconductor.PJFET`

- nome em inglês: P-channel JFET transistor; domínios: elétrico.
- Conectores: `D` (rótulo 1), `G` (rótulo 2), `S` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `vt0` | Tensão limiar | Real | V / V | 2.5 | 0 | 20 | avançado; variável `Vto` |
| `beta` | Parâmetro de transcondução | Real | A/V2 / A/V2 | 1.271e-3 | 1e-6 | 1e-1 | avançado; variável `Beta` |
| `lambda` | Parâmetro de modulação na extensão do canal | Real | 1/V / 1/V | 0.04 | 1e-6 | 1e-1 | avançado; variável `Lambda` |

### Transistor JFET canal P 2N3820 `ET.Semiconductor.PJFET_2N3820`

- nome em inglês: 2N3820, P-channel JFET transistor; domínios: elétrico.
- Símbolos da biblioteca: Transistor JFET canal P 2N3820 (Electrical engineering/Electronics / Semiconductors (IEC)); Transistor JFET canal P 2N3820 (Electrical engineering/Electronics / Semiconductors (ANSI/NEMA)).
- Conectores: `D` (rótulo 1), `G` (rótulo 2), `S` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `vt0` | Tensão limiar | Real | V / V | 2.5 | 0 | 20 | avançado; variável `Vto` |
| `beta` | Parâmetro de transcondução | Real | A/V2 / A/V2 | 1.271e-3 | 1e-6 | 1e-1 | avançado; variável `Beta` |
| `lambda` | Parâmetro de modulação na extensão do canal | Real | 1/V / 1/V | 0.04 | 1e-6 | 1e-1 | avançado; variável `Lambda` |

### Transistor PNP `ET.Semiconductor.PNP`

- nome em inglês: PNP transistor; domínios: elétrico.
- Conectores: `C` (rótulo 1), `B` (rótulo 2), `E` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `Bf` | Ganho de corrente de avanço | Real |  | 230 | 0.1 | 1000 | parâmetro de simulação; variável `BF` |
| `Br` | Ganho de corrente reversa | Real |  | 1 | 0.1 | 1000 | parâmetro de simulação; avançado; variável `BR` |
| `Is` | Corrente de saturação | Real | A / A | 8.81138e-14 | 1e-16 | 1e-3 | parâmetro de simulação; avançado; variável `IS` |
| `Vaf` | Avançar tensão inicial | Real | V / V | 64 | 1 | 1000 | parâmetro de simulação; avançado; variável `VAF` |

### Transistor PNP BC160 `ET.Semiconductor.PNP_BC160`

- nome em inglês: BC160, PNP transistor; domínios: elétrico.
- Símbolos da biblioteca: Transistor PNP BC160 (Electrical engineering/Electronics / Semiconductors (IEC)); Transistor PNP BC160 (Electrical engineering/Electronics / Semiconductors (ANSI/NEMA)); Transistor PNP BC160 (Electrical engineering/Electronics / Automotive technology / Semiconductors (IEC)).
- Conectores: `C` (rótulo 1), `B` (rótulo 2), `E` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `Bf` | Ganho de corrente de avanço | Real |  | 230 | 0.1 | 1000 | parâmetro de simulação; variável `BF` |
| `Br` | Ganho de corrente reversa | Real |  | 1 | 0.1 | 1000 | parâmetro de simulação; avançado; variável `BR` |
| `Is` | Corrente de saturação | Real | A / A | 8.81138e-14 | 1e-16 | 1e-3 | parâmetro de simulação; avançado; variável `IS` |
| `Vaf` | Avançar tensão inicial | Real | V / V | 64 | 1 | 1000 | parâmetro de simulação; avançado; variável `VAF` |

### Tiristor `ET.Semiconductor.Thyristor`

- nome em inglês: Thyristor; domínios: elétrico.
- Símbolos da biblioteca: Tiristor (Electrical engineering/Electronics / Semiconductors (IEC)); Tiristor (Electrical engineering/Electronics / Semiconductors (ANSI/NEMA)).
- Conectores: `A` (rótulo 1), `K` (rótulo 2), `G` (rótulo 3).

### Triac `ET.Semiconductor.Triac`

- domínios: elétrico.
- Símbolos da biblioteca: Triac (Electrical engineering/Electronics / Semiconductors (IEC)); Triac (Electrical engineering/Electronics / Semiconductors (ANSI/NEMA)).
- Conectores: `MT1` (rótulo 1), `MT2` (rótulo 2), `G` (rótulo 3).

### Transistor de Unijunção `ET.Semiconductor.UJT`

- nome em inglês: Unijunction transistor; domínios: elétrico.
- Símbolos da biblioteca: Transistor de Unijunção (Electrical engineering/Electronics / Semiconductors (IEC)); Transistor de Unijunção (Electrical engineering/Electronics / Semiconductors (ANSI/NEMA)).
- Conectores: `B1` (rótulo 1), `B2` (rótulo 2), `E` (rótulo 3).

### Diodo Zener `ET.Semiconductor.ZDiode`

- nome em inglês: Z-diode; domínios: elétrico.
- Símbolos da biblioteca: Diodo Zener (Electrical engineering/Electronics / Semiconductors (IEC)); Diodo Zener (Electrical engineering/Electronics / Semiconductors (ANSI/NEMA)); Diodo Zener (Electrical engineering/Electronics / Automotive technology / Semiconductors (IEC)).
- Conectores: `p` (rótulo 1), `n` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `vRef` | Tensão de referência | Real | V / V | 0.7 | 0.1 | 100 | parâmetro de simulação; variável `U_ref` |
| `iRef` | Corrente de referência | Real | mA / A | 9 | 1 | 10000 | parâmetro de simulação; variável `I_ref` |
| `Ids` | Corrente de saturação | Real | A / A | 1e-10 | 1e-10 | 100 | parâmetro de simulação; variável `IDS` |
| `Bv` | Tensão Z | Real | V / V | 10 | 0.1 | 100 | parâmetro de simulação; variável `BV` |
| `Ibv` | Corrente na tensão Z | Real | mA / A | 15 | 1 | 10000 | parâmetro de simulação; variável `IBV` |

- Saídas: `v` Tensão [V] (diagrama 0); `i` Corrente [A] (diagrama 1).

### Amperímetro `ET.Sensor.AmpereMeter`

- nome em inglês: Ammeter; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Amperímetro (Electrical Controls (IEC) / Measuring instruments and sensors); Amperímetro (Electrical Controls (ANSI/NEMA) / Measuring instruments and sensors); Amperímetro (Electrical engineering/Electronics / Measuring instruments and sensors); Amperímetro (Electrical engineering/Electronics / Measuring instruments and sensors / Large symbols); Amperímetro (Electrical engineering/Electronics / Automotive technology / Measuring instruments).
- Conectores: `p` (rótulo 1), `n` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `rms` | Modo de medição | Integer |  | 0 |  |  | variável `type` |
| `T` | Intervalo de tempo | Real | s / s | 0.1 | 0.001 | 100 | avançado; variável `T` |
| `R` | Resistência | Real | Ohm / Ohm | 1e-3 | 1e-6 | 10 | variável `R` |

- Saídas: `i` Corrente [A] (diagrama 0); `i_dc` ElectricCurrent, ~ElectricDC_component [A] (diagrama 1).

### Indicador luminoso `ET.Sensor.BlinkingIndicator`

- nome em inglês: Indicator light; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Indicador luminoso (Electrical Controls (IEC) / Measuring instruments and sensors); Indicador luminoso (Electrical Controls (ANSI/NEMA) / Measuring instruments and sensors).
- Conectores: `p1` (rótulo 1), `p2` (rótulo 2), `n` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `sig_color` | Cor do sinal | Integer |  | 4259584 |  |  | variável `color` |
| `freq` | Frequência | Real | Hz / Hz | 1 | 0.1 | 10 | avançado; variável `f` |
| `R` | Resistência | Real | Ohm / Ohm | 200 | 0.01 | 1E4 | avançado; variável `R` |
| `vMin` | Tensão mínima | Real | V / V | 10 | 0.1 | 300 | avançado; variável `U_min` |

- Saídas: `mode` Estado (diagrama 0); `brightness` Brilho (diagrama 1).

### Medidor de vazão analógico `ET.Sensor.FlowSensor`

- nome em inglês: Analog flow meter; domínios: pneumático, hidráulico, elétrico.
- Conectores: `SP` (rótulo 1), `SN` (rótulo 2), `Y` (rótulo 3), `P` (rótulo 4).

- Saídas: `U_out` ElectricVoltage (out) [V] (diagrama 0).

### Sensor de vazão (elétrico) `ET.Sensor.FlowSensor1A2D_Pneu`

- nome em inglês: Flow sensor (electrical part); domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Sensor de vazão (elétrico) (Electrical Controls (IEC) / Measuring instruments and sensors).
- Conectores: `S` (rótulo 1), `C1` (rótulo 2), `C2` (rótulo 3), `C3` (rótulo 4), `C4` (rótulo 5), `C5` (rótulo 6).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `linked-comp` |  | String |  |  |  |  | só edição |
| `linked-comp-id` |  | Integer |  | 0 |  |  | só edição |
| `active-layerA` |  | String |  | NO4_Active |  |  | só edição |
| `inactive-layerA` |  | String |  | NO4_Inactive |  |  | só edição |
| `active-layerB` |  | String |  | NO2_Active |  |  | só edição |
| `inactive-layerB` |  | String |  | NO2_Inactive |  |  | só edição |
| `outputFunctionA` |  | OutputFunction |  | NormallyOpen |  |  | só edição |
| `outputFunctionB` |  | OutputFunction |  | NormallyOpen |  |  | só edição |

- Saídas: `modeA` DigitalState A (4) (diagrama 0); `modeB` DigitalState B (2) (diagrama 1); `U_out` Tensão [V] (diagrama 2).

### Medidor de vazão hidráulico, analógico (parte elétrica) `ET.Sensor.FlowSensorHyd`

- nome em inglês: Hydraulic analog flow meter (electrical part); domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Medidor de vazão hidráulico, analógico (parte elétrica) (Electrical Controls (IEC) / Measuring instruments and sensors); Medidor de vazão hidráulico, analógico (parte elétrica) (Electrical Controls (ANSI/NEMA) / Measuring instruments and sensors).
- Conectores: `SP` (rótulo 1), `SN` (rótulo 2), `Y` (rótulo 3), `P` (rótulo 4).

- Saídas: `U_out` ElectricVoltage (out) [V] (diagrama 0).

### Medidor de vazão pneumático, analógico (parte elétrica) `ET.Sensor.FlowSensorPneu`

- nome em inglês: Pneumatic analog flow meter (electrical part); domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Medidor de vazão pneumático, analógico (parte elétrica) (Electrical Controls (IEC) / Measuring instruments and sensors); Medidor de vazão pneumático, analógico (parte elétrica) (Electrical Controls (ANSI/NEMA) / Measuring instruments and sensors).
- Conectores: `SP` (rótulo 1), `SN` (rótulo 2), `Y` (rótulo 3), `P` (rótulo 4).

- Saídas: `U_out` ElectricVoltage (out) [V] (diagrama 0).

### Indicador sonoro `ET.Sensor.IndicatorBuzzer`

- nome em inglês: Buzzer; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Indicador sonoro (Electrical Controls (IEC) / Measuring instruments and sensors); Indicador sonoro (Electrical Controls (ANSI/NEMA) / Measuring instruments and sensors); Alto-falante (Electrical engineering/Electronics / Automotive technology / Acoustic actuators); Buzina (Electrical engineering/Electronics / Automotive technology / Acoustic actuators).
- Conectores: `p` (rótulo 1), `n` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `R` | Resistência | Real | Ohm / Ohm | 100 | 0.01 | 1E4 | parâmetro de simulação; entrada externa; variável `R` |
| `vMin` | Tensão mínima | Real | V / V | 5 | 0.1 | 300 | avançado; variável `U_min` |
| `picture` |  | String |  | e_h005.pic |  |  | parâmetro de simulação |
| `actuated` |  | Boolean |  | False |  |  | só edição |

- Saídas: `mode` Estado (diagrama 0); `v` Tensão [V]; `i` Corrente [A]; `lossPower` Potência [W].
- Som ao mudar `mode`: horn.wav.

### Indicador luminoso `ET.Sensor.IndicatorLight`

- nome em inglês: Lamp; domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Conectores: `p` (rótulo 1), `n` (rótulo 2), `AI` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `R` | Resistência | Real | Ohm / Ohm | 193.5 | 0.01 | 1E4 | parâmetro de simulação; entrada externa; variável `R` |
| `constantResistance` |  | Boolean |  | true |  |  |  |
| `vMin` | Tensão mínima | Real | V / V | 5 | 0.1 | 300 | avançado; variável `U_min` |
| `sig_color` | Cor do sinal | Integer |  | 65535 |  |  | parâmetro de simulação; entrada externa; variável `color` |
| `picture` |  | String |  | e_h001.pic |  |  | parâmetro de simulação; só edição |

- Saídas: `v` Tensão [V] (diagrama 1); `i` Corrente [A] (diagrama 2); `lossPower` Potência [W]; `brightness` Brilho; `mode` Estado (diagrama 0).

### Indicador luminoso `ET.Sensor.IndicatorLight_NEMA`

- nome em inglês: Lamp; domínios: pneumático, hidráulico, elétrico.
- Conectores: `p` (rótulo 1), `n` (rótulo 2), `AI` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `R` | Resistência | Real | Ohm / Ohm | 193.5 | 0.01 | 1E4 | parâmetro de simulação; entrada externa; variável `R` |
| `constantResistance` |  | Boolean |  | true |  |  |  |
| `vMin` | Tensão mínima | Real | V / V | 5 | 0.1 | 300 | avançado; variável `U_min` |
| `sig_color` | Cor do sinal | Integer |  | 65535 |  |  | parâmetro de simulação; entrada externa; variável `color` |

- Saídas: `v` Tensão [V] (diagrama 1); `i` Corrente [A] (diagrama 2); `lossPower` Potência [W]; `brightness` Brilho; `mode` Estado (diagrama 0).

### Sensor de toque `ET.Sensor.KnockSensor`

- nome em inglês: Knock sensor; domínios: elétrico.
- Símbolos da biblioteca: Sensor de toque (Electrical engineering/Electronics / Automotive technology / Sensors).
- Conectores: `p` (rótulo 1), `n` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `knocked` |  | Boolean |  | false |  |  | parâmetro de simulação; entrada externa |

- Saídas: `v` Tensão [V] (diagrama 0); `showSpeakerLayer`; `soundWavesLayer`; `PIC_x`.

### Ohmímetro `ET.Sensor.OhmMeter`

- nome em inglês: Ohmmeter; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Ohmímetro (Electrical engineering/Electronics / Measuring instruments and sensors); Ohmímetro (Electrical engineering/Electronics / Measuring instruments and sensors / Large symbols); Ohmímetro (Electrical engineering/Electronics / Automotive technology / Measuring instruments).
- Conectores: `p` (rótulo 1), `n` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `v` | Tensão | Real | V / V | 9 | 0.1 | 9 | variável `U` |
| `R1` | Resistência em série | Real | kOhm / Ohm | 47 | 1 | 1000 | variável `R1` |

- Saídas: `R` Resistência [Ohm] (diagrama 0).

### Osciloscópio `ET.Sensor.Oscilloscope`

- nome em inglês: Oscilloscope; domínios: elétrico.
- Símbolos da biblioteca: Osciloscópio (Electrical engineering/Electronics / Measuring instruments and sensors); Osciloscópio (Electrical engineering/Electronics / Measuring instruments and sensors / Large symbols); Osciloscópio (Electrical engineering/Electronics / Automotive technology / Measuring instruments).
- Conectores: `p` (rótulo 1), `n` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `draw_ch1` |  | Boolean |  | True |  |  | parâmetro de simulação; só edição |
| `draw_ch2` |  | Boolean |  | True |  |  | parâmetro de simulação; só edição |
| `draw_ch3` |  | Boolean |  | True |  |  | parâmetro de simulação; só edição |
| `draw_ch4` |  | Boolean |  | True |  |  | parâmetro de simulação; só edição |
| `draw_add` |  | Boolean |  | False |  |  | parâmetro de simulação; só edição |
| `draw_xy` |  | Boolean |  | False |  |  | parâmetro de simulação; só edição |
| `draw_xyz` |  | Boolean |  | False |  |  | parâmetro de simulação; só edição |
| `invert_ch1` |  | Boolean |  | False |  |  | parâmetro de simulação; só edição |
| `invert_ch2` |  | Boolean |  | False |  |  | parâmetro de simulação; só edição |
| `invert_ch3` |  | Boolean |  | False |  |  | parâmetro de simulação; só edição |
| `invert_ch4` |  | Boolean |  | False |  |  | parâmetro de simulação; só edição |
| `ac_coupling_ch1` |  | Boolean |  | False |  |  | parâmetro de simulação; só edição |
| `ac_coupling_ch2` |  | Boolean |  | False |  |  | parâmetro de simulação; só edição |
| `ac_coupling_ch3` |  | Boolean |  | False |  |  | parâmetro de simulação; só edição |
| `ac_coupling_ch4` |  | Boolean |  | False |  |  | parâmetro de simulação; só edição |
| `position_x` |  | Real | s | 0 | -200 | 200 | parâmetro de simulação; só edição |
| `position_y` |  | Real | V | 0 | -200 | 200 | parâmetro de simulação; só edição |
| `position_y2` |  | Real | V | 0 | -200 | 200 | parâmetro de simulação; só edição |
| `position_y3` |  | Real | V | 0 | -200 | 200 | parâmetro de simulação; só edição |
| `position_y4` |  | Real | V | 0 | -200 | 200 | parâmetro de simulação; só edição |
| `range_x` |  | Real | s | 0.1 | -100 | 100 | parâmetro de simulação; só edição |
| `range_y` |  | Real | V | 10 | -200 | 200 | parâmetro de simulação; só edição |
| `range_y2` |  | Real | V | 10 | -200 | 200 | parâmetro de simulação; só edição |
| `range_y3` |  | Real | V | 10 | -200 | 200 | parâmetro de simulação; só edição |
| `range_y4` |  | Real | V | 10 | -200 | 200 | parâmetro de simulação; só edição |
| `trigger_value` |  | Real | V | 0 | -200 | 200 | parâmetro de simulação; só edição |
| `trigger_mode` |  | TriggerMode |  | Rising |  |  | parâmetro de simulação; só edição |
| `trigger_active` |  | Boolean |  | True |  |  | parâmetro de simulação; só edição |
| `trigger_active2` |  | Boolean |  | False |  |  | parâmetro de simulação; só edição |
| `color_bg` | Cor do Plano de Fundo | Integer |  | 0 |  |  | parâmetro de simulação; variável `color_bg` |
| `color_ch1` | Color | Integer |  | 16777215 |  |  | parâmetro de simulação; variável `color_ch1` |
| `color_ch2` | Color | Integer |  | 3329330 |  |  | parâmetro de simulação; variável `color_ch2` |
| `color_ch3` | Color | Integer |  | 65535 |  |  | parâmetro de simulação; variável `color_ch3` |
| `color_ch4` | Color | Integer |  | 16711680 |  |  | parâmetro de simulação; variável `color_ch4` |
| `color_add` | Color | Integer |  | 255 |  |  | parâmetro de simulação; variável `color_add` |
| `color_xy` | Color | Integer |  | 42495 |  |  | parâmetro de simulação; variável `color_xy` |
| `color_xyz` | Color | Integer |  | 16776960 |  |  | parâmetro de simulação; variável `color_xyz` |
| `R` | Resistência | Real | MOhm / Ohm | 10 | 1E-3 | 10 | avançado; variável `R` |
| `CH2` | Canal 2 | String |  |  |  |  | só edição; variável `CH2` |
| `CH3` | Canal 3 | String |  |  |  |  | só edição; variável `CH3` |
| `CH4` | Canal 4 | String |  |  |  |  | só edição; variável `CH4` |
| `CH2-ref` |  | Integer |  |  |  |  | só edição |
| `CH3-ref` |  | Integer |  |  |  |  | só edição |
| `CH4-ref` |  | Integer |  |  |  |  | só edição |

- Saídas: `v` Tensão [V] (diagrama 0); `vn` [V].

### Régua potenciométrica `ET.Sensor.PositionSensor`

- nome em inglês: Displacement encoder; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Sensor de vazão (elétrico) (Electrical Controls (IEC) / Measuring instruments and sensors); Medidor de vazão hidráulico, analógico (parte elétrica) (Electrical Controls (ANSI/NEMA) / Measuring instruments and sensors).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `S` (rótulo 3), `X` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `U_start` | ElectricVoltage ~LabelCylinderRetracted | Real | V / V | 0 | -10 | 10 | variável `U1` |
| `U_end` | ElectricVoltage ~LabelCylinderExtracted | Real | V / V | 10 | -10 | 10 | variável `U2` |
| `vMinAB` | Tensão mínima | Real | V / V | 13 | 0.1 | 300 | avançado; variável `U_min` |
| `R` | Resistência | Real | Ohm / Ohm | 100 | 1 | 10000 | avançado; variável `R` |

- Saídas: `U_out` ElectricVoltage (out) [V] (diagrama 0).

### Régua potenciométrica `ET.Sensor.PositionSensor`

- nome em inglês: Displacement encoder; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Sensor de vazão (elétrico) (Electrical Controls (IEC) / Measuring instruments and sensors); Medidor de vazão hidráulico, analógico (parte elétrica) (Electrical Controls (ANSI/NEMA) / Measuring instruments and sensors).

### Transmissor de posição `ET.Sensor.PositionTransmitter`

- nome em inglês: Position transmitter; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Sensor de vazão (elétrico) (Electrical Controls (IEC) / Measuring instruments and sensors); Medidor de vazão hidráulico, analógico (parte elétrica) (Electrical Controls (ANSI/NEMA) / Measuring instruments and sensors).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3), `C4` (rótulo 4), `X` (rótulo 5).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `U1` | ElectricVoltage ~LabelCylinderRetracted | Real | V / V | 2 | -100 | 100 | variável `U1` |
| `U2` | ElectricVoltage ~LabelCylinderExtracted | Real | V / V | 10 | -100 | 100 | variável `U2` |
| `I1` | ElectricCurrent ~LabelCylinderRetracted | Real | mA / A | 4 | -10000 | 10000 | variável `I1` |
| `I2` | ElectricCurrent ~LabelCylinderExtracted | Real | mA / A | 20 | -10000 | 10000 | variável `I2` |
| `vMin` | Tensão mínima | Real | V / V | 15 | 1 | 300 | avançado; variável `U_min` |
| `i_idle` | PhysicalIdleCurrent (24 V) | Real | mA / A | 32 | 1 | 10000 | avançado; variável `I_idle` |

- Saídas: `U_out` ElectricVoltage (out) [V] (diagrama 0); `I_out` ElectricCurrent (out) [mA] (diagrama 1).

### Medição do fator de potência `ET.Sensor.PowerFactorMeter`

- nome em inglês: Power factor meter; domínios: elétrico.
- Símbolos da biblioteca: Medição do fator de potência (Electrical engineering/Electronics / Measuring instruments and sensors); Medição do fator de potência (Electrical engineering/Electronics / Measuring instruments and sensors / Large symbols).
- Conectores: `I1` (rótulo 1), `I2` (rótulo 2), `U1` (rótulo 3), `U2` (rótulo 4).

- Saídas: `cos_phi` PhysicalPowerFactor cos φ (diagrama 0).

### Sensor de pressão analógico `ET.Sensor.PressureSensor`

- nome em inglês: Analog pressure sensor; domínios: pneumático, hidráulico, elétrico.
- Conectores: `SP` (rótulo 1), `SN` (rótulo 2), `Y` (rótulo 3), `P` (rótulo 4).

- Saídas: `U_out` ElectricVoltage (out) [V] (diagrama 0).

### Sensor de pressão com display (elétrico) `ET.Sensor.PressureSensor1A1D_Pneu`

- nome em inglês: Pressure sensor with display (electrical part); domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Sensor de pressão com display (elétrico) (Electrical Controls (IEC) / Measuring instruments and sensors); Sensor de pressão com display (elétrico) (Electrical Controls (ANSI/NEMA) / Measuring instruments and sensors).
- Conectores: `S` (rótulo 1), `C1` (rótulo 2), `C2` (rótulo 3), `C3` (rótulo 4), `C4` (rótulo 5).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `linked-comp` |  | String |  |  |  |  | só edição |
| `linked-comp-id` |  | Integer |  | 0 |  |  | só edição |
| `active-layer` |  | String |  | NO_Active,ActiveArrow |  |  | só edição |
| `inactive-layer` |  | String |  | NO_Inactive |  |  | só edição |
| `outputFunction` |  | OutputFunction |  | NormallyOpen |  |  | só edição |

- Saídas: `mode` Estado (diagrama 0); `U_out` Tensão [V] (diagrama 1).

### Pressostato, eletrônico (parte elétrica) `ET.Sensor.PressureSensor1A2D_Hyd`

- nome em inglês: Pressure switch, electronic (electrical part); domínios: hidráulico, elétrico.
- Símbolos da biblioteca: Pressostato, eletrônico (parte elétrica) (Electrical Controls (IEC) / Measuring instruments and sensors); Pressostato, eletrônico (parte elétrica) (Electrical Controls (ANSI/NEMA) / Measuring instruments and sensors).
- Conectores: `S` (rótulo 1), `C1` (rótulo 2), `C2` (rótulo 3), `C3` (rótulo 4), `C4` (rótulo 5), `C5` (rótulo 6).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `linked-comp` |  | String |  |  |  |  | só edição |
| `linked-comp-id` |  | Integer |  | 0 |  |  | só edição |
| `active-layerA` |  | String |  | NO4_Active |  |  | só edição |
| `inactive-layerA` |  | String |  | NO4_Inactive |  |  | só edição |
| `active-layerB` |  | String |  | NO5_Active |  |  | só edição |
| `inactive-layerB` |  | String |  | NO5_Inactive |  |  | só edição |
| `outputFunctionA` |  | OutputFunction |  | NormallyOpen |  |  | só edição |
| `outputFunctionB` |  | OutputFunction |  | NormallyOpen |  |  | só edição |

- Saídas: `modeA` DigitalState A (4) (diagrama 0); `modeB` DigitalState B (5) (diagrama 1); `U_out` Tensão [V] (diagrama 2).

### Sensor de pressão diferencial com display (elétrico) `ET.Sensor.PressureSensor2D_Pneu`

- nome em inglês: Pressure sensor with switching outputs and display (electrical part); domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Sensor de pressão diferencial com display (elétrico) (Electrical Controls (IEC) / Measuring instruments and sensors); Sensor de pressão diferencial com display (elétrico) (Electrical Controls (ANSI/NEMA) / Measuring instruments and sensors).
- Conectores: `S` (rótulo 1), `C1` (rótulo 2), `C2` (rótulo 3), `C3` (rótulo 4), `C4` (rótulo 5).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `linked-comp` |  | String |  |  |  |  | só edição |
| `linked-comp-id` |  | Integer |  | 0 |  |  | só edição |
| `active-layer1` |  | String |  | NO4_Active |  |  | só edição |
| `inactive-layer1` |  | String |  | NO4_Inactive |  |  | só edição |
| `active-layer2` |  | String |  | NO2_Active |  |  | só edição |
| `inactive-layer2` |  | String |  | NO2_Inactive |  |  | só edição |
| `outputFunction1` |  | OutputFunction |  | NormallyOpen |  |  | só edição |
| `outputFunction2` |  | OutputFunction |  | NormallyOpen |  |  | só edição |

- Saídas: `mode1` Estado (diagrama 0); `mode2` Estado (diagrama 1).

### Sensor de pressão hidráulica, analógico (parte elétrica) `ET.Sensor.PressureSensorHyd`

- nome em inglês: Hydraulic analog pressure sensor (electrical part); domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Sensor de pressão hidráulica, analógico (parte elétrica) (Electrical Controls (IEC) / Measuring instruments and sensors); Sensor de pressão hidráulica, analógico (parte elétrica) (Electrical Controls (ANSI/NEMA) / Measuring instruments and sensors).
- Conectores: `SP` (rótulo 1), `SN` (rótulo 2), `Y` (rótulo 3), `P` (rótulo 4).

- Saídas: `U_out` ElectricVoltage (out) [V] (diagrama 0).

### Sensor de pressão pneumática, analógico (parte elétrica) `ET.Sensor.PressureSensorPneu`

- nome em inglês: Pneumatic analog pressure sensor (electrical part); domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Sensor de pressão pneumática, analógico (parte elétrica) (Electrical Controls (IEC) / Measuring instruments and sensors); Sensor de pressão pneumática, analógico (parte elétrica) (Electrical Controls (ANSI/NEMA) / Measuring instruments and sensors).
- Conectores: `SP` (rótulo 1), `SN` (rótulo 2), `Y` (rótulo 3), `P` (rótulo 4).

- Saídas: `U_out` ElectricVoltage (out) [V] (diagrama 0).

### Pressostato automotivo `ET.Sensor.PseudoPressureSwitch`

- nome em inglês: Pressure switch, automotive specific; domínios: elétrico.
- Símbolos da biblioteca: Pressostato automotivo (Electrical engineering/Electronics / Automotive technology / Switches and contacts / Special switches).
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `p_in` | Entrada de pressão | Real | bar / bar | 0 | -1 | 1000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `p_in` |
| `outputFunction` | Função de saída | OutputFunction |  | NormallyOpen |  |  | avançado |
| `switchingFunction` | Alterando a função | SwitchingFunction |  | ThresholdValue |  |  |  |
| `pOn` | PhysicalSwitchingPressure 1 | Real | bar / bar | 30 | -1 | 1000 | variável `SP1` |
| `pOff` | PhysicalSwitchingPressure 2 | Real | bar / bar | 40 | -1 | 1000 | variável `SP2` |
| `hyst` | Histerese | Real | bar / bar | 0 | 0 | 1000 | variável `HY` |
| `inactive-layer` |  | String |  | NO_Inactive |  |  | só edição |
| `active-layer` |  | String |  | NO_Active |  |  | só edição |

- Saídas: `mode` Estado (diagrama 1).
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Componente não aciona; 2 = Componente sempre comuta; 3 = Valor de comutação incorreto.
- Parâmetros de falha: `pOn_err` PhysicalSwitchingPressure 1 [bar] padrão 3, faixa -1 a 1000; `pOff_err` PhysicalSwitchingPressure 2 [bar] padrão 10, faixa -1 a 1000; `hyst_err` Histerese [bar] padrão 0, faixa 0 a 1000.
- Som ao mudar `mode`: switch.wav, switch.wav.

### Cronômetro `ET.Sensor.Stopwatch`

- nome em inglês: Stopwatch; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Cronômetro (Electrical Controls (IEC) / Measuring instruments and sensors); Cronômetro (Electrical Controls (ANSI/NEMA) / Measuring instruments and sensors).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `S1` (rótulo 3), `S2` (rótulo 4), `R` (rótulo 5).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `startOrStopWatchMan` |  | Boolean |  | false |  |  | parâmetro de simulação; entrada externa |
| `resetWatchMan` |  | Boolean |  | false |  |  | parâmetro de simulação; entrada externa |
| `U_min` | Tensão mínima | Real | V / V | 15 | 0.1 | 30 | variável `U_min` |

- Saídas: `initP`; `runtime` Tempo [s] (diagrama 0).

### Three-phase energy meter `ET.Sensor.ThreePhaseEnergyMeter`

- domínios: elétrico.
- Símbolos da biblioteca: Three-phase energy meter (Electrical engineering/Electronics / Measuring instruments and sensors); Three-phase energy meter (Electrical engineering/Electronics / Electrical installation).
- Conectores: `L1p` (rótulo 1), `L2p` (rótulo 2), `L3p` (rótulo 3), `L1n` (rótulo 4), `L2n` (rótulo 5), `L3n` (rótulo 6), `Np` (rótulo 7), `Nn` (rótulo 8).

- Saídas: `E` Energy [Wh] (diagrama 0).

### Lâmpada de dois filamentos `ET.Sensor.TwoFilamentLamp`

- nome em inglês: Two-filament lamp; domínios: elétrico.
- Símbolos da biblioteca: Lâmpada de dois filamentos (Electrical engineering/Electronics / Automotive technology / Lamps / General); H4 (Electrical engineering/Electronics / Automotive technology / Lamps / Automotive specific); P21/5W (Electrical engineering/Electronics / Automotive technology / Lamps / Automotive specific).
- Conectores: `p` (rótulo 1), `n` (rótulo 2), `AI` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `sig_color` | Cor do sinal | Integer |  | 65535 |  |  | variável `color` |
| `modelType` | Modelo físico | Integer |  | 2 |  |  | variável `modelType` |
| `U_N` | Tensão nominal | Real | V / V | 12 | 0.1 | 400 | parâmetro de simulação; entrada externa; variável `U_N` |
| `P_N1` | Potência nominal | Real | W / W | 21 | 0.1 | 10000 | parâmetro de simulação; entrada externa; variável `P_N1` |
| `P_N2` | Potência nominal | Real | W / W | 5 | 0.1 | 10000 | parâmetro de simulação; entrada externa; variável `P_N2` |
| `ratio_c_w1` | PhysicalRatio R_cold:R_warm | Real |  | 0.1 | 0.001 | 1000 | parâmetro de simulação; entrada externa; avançado; variável `r1` |
| `ratio_c_w2` | PhysicalRatio R_cold:R_warm | Real |  | 0.1 | 0.001 | 1000 | parâmetro de simulação; entrada externa; avançado; variável `r2` |

- Saídas: `brightness1` Brightness 1 (diagrama 0); `brightness2` Brightness 2 (diagrama 1).
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = ElectricFilamentBlown 1; 2 = ElectricFilamentBlown 2; 3 = ElectricFaultyPowerValue 1; 4 = ElectricFaultyPowerValue 2; 5 = ElectricShortCircuit 1; 6 = ElectricShortCircuit 2.
- Parâmetros de falha: `P_N_err1` RatedElectricPower 1 [W] padrão 1, faixa 0.1 a 10000; `P_N_err2` RatedElectricPower 2 [W] padrão 1, faixa 0.1 a 10000.

### Lâmpada `ET.Sensor.UniversalLamp`

- nome em inglês: Lamp; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Lâmpada (Electrical Controls (IEC) / Measuring instruments and sensors); Lâmpada (Electrical engineering/Electronics / Measuring instruments and sensors); Lâmpada (Electrical engineering/Electronics / Automotive technology / Lamps / General); 12V/3W (Electrical engineering/Electronics / Automotive technology / Lamps / General); 12V/1.2W (Electrical engineering/Electronics / Automotive technology / Lamps / General); 4V/0.16W (Electrical engineering/Electronics / Automotive technology / Lamps / General); H3 (Electrical engineering/Electronics / Automotive technology / Lamps / Automotive specific); H7 (Electrical engineering/Electronics / Automotive technology / Lamps / Automotive specific); H9 (Electrical engineering/Electronics / Automotive technology / Lamps / Automotive specific); P21W (Electrical engineering/Electronics / Automotive technology / Lamps / Automotive specific); D1S (Electrical engineering/Electronics / Automotive technology / Lamps / Automotive specific); ElectricLamp, ~ColorYellow (Electrical engineering/Electronics / Automotive technology / Lamps / Indicator lights); ElectricLamp, ~ColorRed (Electrical engineering/Electronics / Automotive technology / Lamps / Indicator lights); ElectricLamp, ~ColorGreen (Electrical engineering/Electronics / Automotive technology / Lamps / Indicator lights); ElectricLamp, ~ColorBlue (Electrical engineering/Electronics / Automotive technology / Lamps / Indicator lights).
- Conectores: `p` (rótulo 1), `n` (rótulo 2), `AI` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `sig_color` | Cor do sinal | Integer |  | 65535 |  |  | variável `color` |
| `modelType` | Modelo físico | Integer |  | 1 |  |  | variável `modelType` |
| `U_N` | Tensão nominal | Real | V / V | 12 | 0.1 | 400 | parâmetro de simulação; entrada externa; variável `U_N` |
| `P_N` | Potência nominal | Real | W / W | 5 | 0.1 | 10000 | parâmetro de simulação; entrada externa; variável `P_N` |
| `ratio_c_w` | PhysicalRatio R_cold:R_warm | Real |  | 0.1 | 0.001 | 1000 | parâmetro de simulação; entrada externa; avançado; variável `r` |

- Saídas: `brightness` Brilho (diagrama 0); `U` Tensão [V] (diagrama 1); `R` Resistência [Ohm] (diagrama 2); `I` Corrente [A] (diagrama 3); `P` Potência [W] (diagrama 4); `indicatorHalo`.
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Filamento queimado; 3 = Curto circuito; 4 = Valor de tensão incorreto; 2 = Valor de energia incorreto; 5 = Poor contact.
- Parâmetros de falha: `P_N_err` Potência nominal [W] padrão 1, faixa 0.1 a 10000; `U_N_err` Tensão nominal [V] padrão 30, faixa 0.1 a 400; `Rs_err` Resistência em série [Ohm] padrão 50, faixa 0.001 a 1000.

### Lâmpada `ET.Sensor.UniversalLamp_NEMA`

- nome em inglês: Lamp; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Lâmpada (Electrical Controls (ANSI/NEMA) / Measuring instruments and sensors); Lâmpada (Electrical engineering/Electronics / Measuring instruments and sensors).
- Conectores: `p` (rótulo 1), `n` (rótulo 2), `AI` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `sig_color` | Cor do sinal | Integer |  | 65535 |  |  | variável `color` |
| `modelType` | Modelo físico | Integer |  | 1 |  |  | variável `modelType` |
| `U_N` | Tensão nominal | Real | V / V | 12 | 0.1 | 400 | parâmetro de simulação; entrada externa; variável `U_N` |
| `P_N` | Potência nominal | Real | W / W | 5 | 0.1 | 10000 | parâmetro de simulação; entrada externa; variável `P_N` |
| `ratio_c_w` | PhysicalRatio R_cold:R_warm | Real |  | 0.1 | 0.001 | 1000 | parâmetro de simulação; entrada externa; avançado; variável `r` |

- Saídas: `brightness` Brilho (diagrama 0); `U` Tensão [V] (diagrama 1); `R` Resistência [Ohm] (diagrama 2); `I` Corrente [A] (diagrama 3); `P` Potência [W] (diagrama 4); `indicatorHalo`.
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Filamento queimado; 3 = Curto circuito; 4 = Valor de tensão incorreto; 2 = Valor de energia incorreto; 5 = Poor contact.
- Parâmetros de falha: `P_N_err` Potência nominal [W] padrão 1, faixa 0.1 a 10000; `U_N_err` Tensão nominal [V] padrão 30, faixa 0.1 a 400; `Rs_err` Resistência em série [Ohm] padrão 50, faixa 0.001 a 1000.

### Lâmpada `ET.Sensor.UniversalLamp2`

- nome em inglês: Lamp; domínios: elétrico.
- Símbolos da biblioteca: Lâmpada (Electrical engineering/Electronics / Electrical installation).
- Conectores: `p` (rótulo 1), `n` (rótulo 2), `AI` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `sig_color` | Cor do sinal | Integer |  | 65535 |  |  | variável `color` |
| `U_N` | Tensão nominal | Real | V / V | 230 | 0.1 | 400 | parâmetro de simulação; entrada externa; variável `U_N` |
| `P_N` | Potência nominal | Real | W / W | 50 | 0.1 | 10000 | parâmetro de simulação; entrada externa; variável `P_N` |

- Saídas: `brightness` Brilho (diagrama 0); `U` Tensão [V] (diagrama 1); `R` Resistência [Ohm] (diagrama 2); `I` Corrente [A] (diagrama 3); `P` Potência [W] (diagrama 4); `indicatorHalo`.
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Filamento queimado; 3 = Curto circuito; 4 = Valor de tensão incorreto; 2 = Valor de energia incorreto; 5 = Poor contact; 6 = Residual current via PE port.
- Parâmetros de falha: `P_N_err` Potência nominal [W] padrão 1, faixa 0.1 a 10000; `U_N_err` Tensão nominal [V] padrão 30, faixa 0.1 a 400; `Rs_err` Resistência em série [Ohm] padrão 50, faixa 0.001 a 1000; `Rrc_err` Resistance for residual current [Ohm] padrão 1, faixa 0.0001 a 1000.

### Voltímetro `ET.Sensor.Voltmeter`

- nome em inglês: Voltmeter; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Voltímetro (Electrical Controls (IEC) / Measuring instruments and sensors); Voltímetro (Electrical Controls (ANSI/NEMA) / Measuring instruments and sensors); Voltímetro (Electrical engineering/Electronics / Measuring instruments and sensors); Voltímetro (Electrical engineering/Electronics / Measuring instruments and sensors / Large symbols); Voltímetro (Electrical engineering/Electronics / Automotive technology / Measuring instruments).
- Conectores: `p` (rótulo 1), `n` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `rms` | Modo de medição | Integer |  | 0 |  |  | variável `type` |
| `T` | Intervalo de tempo | Real | s / s | 0.1 | 0.001 | 100 | avançado; variável `T` |
| `R` | Resistência | Real | MOhm / Ohm | 1 | 1E-3 | 10 | avançado; variável `R` |

- Saídas: `v` Tensão [V] (diagrama 0); `v_dc` ElectricVoltage, ~ElectricDC_component [V] (diagrama 1).

### Watímetro `ET.Sensor.WattMeter`

- nome em inglês: Wattmeter; domínios: elétrico.
- Símbolos da biblioteca: Watímetro (Electrical engineering/Electronics / Measuring instruments and sensors); Watímetro (Electrical engineering/Electronics / Measuring instruments and sensors / Large symbols).
- Conectores: `I1` (rótulo 1), `I2` (rótulo 2), `U1` (rótulo 3), `U2` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `T` | Intervalo de tempo | Real | s / s | 0.1 | 0.001 | 100 | avançado; variável `T` |

- Saídas: `P` Potência efetiva [W] (diagrama 0); `S` Potência aparente [VA] (diagrama 1); `Q` Potência reatíva [var] (diagrama 2); `cos_phi` Fator de potência (diagrama 3); `i_rms` Corrente efetiva (RMS) [A] (diagrama 4); `v_rms` Tensão efetiva (RMS) [V] (diagrama 5).

### Wattmeter, three-wire system `ET.Sensor.WattMeter3Lines`

- domínios: elétrico.
- Símbolos da biblioteca: Wattmeter, three-wire system (Electrical engineering/Electronics / Measuring instruments and sensors); Wattmeter, three-wire system (Electrical engineering/Electronics / Measuring instruments and sensors / Large symbols).
- Conectores: `L1p` (rótulo 1), `L2p` (rótulo 2), `L3p` (rótulo 3), `L1n` (rótulo 4), `L2n` (rótulo 5), `L3n` (rótulo 6).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `T` | Intervalo de tempo | Real | s / s | 0.1 | 0.001 | 100 | avançado; variável `T` |

- Saídas: `P` Potência efetiva [W] (diagrama 0); `S` Potência aparente [VA] (diagrama 1); `Q` Potência reatíva [var] (diagrama 2); `cos_phi` PhysicalPowerFactor cos φ (diagrama 3); `U_12` OptionRMS_voltage L1-L2 [V] (diagrama 4); `U_23` OptionRMS_voltage L2-L3 [V] (diagrama 5); `U_31` OptionRMS_voltage L3-L1 [V] (diagrama 6); `I_1` OptionRMS_current L1 [A] (diagrama 7); `I_2` OptionRMS_current L2 [A] (diagrama 8); `I_3` OptionRMS_current L3 [A] (diagrama 9).

### Wattmeter, three-wire system `ET.Sensor.WattMeter3LinesB`

- domínios: elétrico.
- Conectores: `L1p` (rótulo 1), `L2p` (rótulo 2), `L3p` (rótulo 3), `L1n` (rótulo 4), `L2n` (rótulo 5), `L3n` (rótulo 6).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `T` | Intervalo de tempo | Real | s / s | 0.1 | 0.001 | 100 | avançado; variável `T` |

- Saídas: `P` Potência efetiva [W] (diagrama 0); `S` Potência aparente [VA] (diagrama 1); `Q` Potência reatíva [var] (diagrama 2); `cos_phi` PhysicalPowerFactor cos φ (diagrama 3); `U_12` OptionRMS_voltage L1-L2 [V] (diagrama 4); `U_23` OptionRMS_voltage L2-L3 [V] (diagrama 5); `U_31` OptionRMS_voltage L3-L1 [V] (diagrama 6); `I_1` OptionRMS_current L1 [A] (diagrama 7); `I_2` OptionRMS_current L2 [A] (diagrama 8); `I_3` OptionRMS_current L3 [A] (diagrama 9).

### Wattmeter, four-wire system `ET.Sensor.WattMeter4Lines`

- domínios: elétrico.
- Símbolos da biblioteca: Wattmeter, four-wire system (Electrical engineering/Electronics / Measuring instruments and sensors).
- Conectores: `L1p` (rótulo 1), `L2p` (rótulo 2), `L3p` (rótulo 3), `L1n` (rótulo 4), `L2n` (rótulo 5), `L3n` (rótulo 6), `N` (rótulo 7).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `T` | Intervalo de tempo | Real | s / s | 0.1 | 0.001 | 100 | avançado; variável `T` |

- Saídas: `P` Potência efetiva [W] (diagrama 0); `S` Potência aparente [VA] (diagrama 1); `Q` Potência reatíva [var] (diagrama 2); `cos_phi` PhysicalPowerFactor cos φ (diagrama 3).

### Fonte DC `ET.Source.AC_DC_Transformer`

- nome em inglês: DC power supply; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Fonte DC (Electrical engineering/Electronics / Power supply); Fonte DC (Electrical engineering/Electronics / Automotive technology / Power supply).
- Conectores: `L1` (rótulo 1), `L2` (rótulo 2), `LP` (rótulo 3), `LM` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `voltage_DC` | ElectricVoltage (DC) | Real | V / V | 12 | 0 | 400 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `U` |
| `efficiency` | Eficiência | Real |  | 0.9 | 0.1 | 1 | variável `eta` |
| `voltage_AC_min` | OptionRMS_voltage (min) | Real | V / V | 90 | 10 | 400 | avançado; variável `U_in_min` |
| `frequency_AC_min` | AC ~PhysicalFrequency (min) | Real | Hz / Hz | 30 | 10 | 100 | avançado; variável `freq_in_min` |

### AC power source `ET.Source.AC_PowerSource`

- domínios: elétrico.
- Símbolos da biblioteca: AC power source (Electrical engineering/Electronics / Power supply).
- Conectores: `p` (rótulo 1), `n` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `frequency` | Frequência | Real | Hz / Hz | 50 | 0.01 | 100000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `f` |
| `amplitude` | Amplitude | Real | V / V | 10 | 0 | 400 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `U_S` |
| `yOffset` | Deslocamento y | Real | V / V | 0 | -400 | 400 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `U_offset` |
| `showArrow` | Show arrow | Boolean |  | true |  |  | só edição |
| `showPolarity` | Show polarity | Boolean |  | false |  |  | só edição |

- Saídas: `v` Tensão [V] (diagrama 0).

### Fonte de tensão constante `ET.Source.ConstantVoltage`

- nome em inglês: Constant voltage source; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Fonte de tensão constante (Electrical engineering/Electronics / Power supply); Bateria de partida (Electrical engineering/Electronics / Automotive technology / Power supply).
- Conectores: `p` (rótulo 1), `n` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `v` | Tensão | Real | V / V | 12 | 0 | 400 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `U` |
| `showArrow` | Show arrow | Boolean |  | true |  |  | só edição |
| `showPolarity` | Show polarity | Boolean |  | true |  |  | só edição |
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Valor de tensão incorreto.
- Parâmetros de falha: `U_err` Tensão [V] padrão 0, faixa 0 a 400.

### Transformador DC/DC `ET.Source.DC_DC_Transformer1I1O`

- nome em inglês: Transformer DC/DC; domínios: elétrico.
- Símbolos da biblioteca: Transformador DC/DC (Electrical engineering/Electronics / Automotive technology / Power supply).
- Conectores: `IN` (rótulo 1), `OUT` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `U_out` | Tensão | Real | V / V | 5 | 0.1 | 400 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `U` |

### Terra `ET.Source.Ground`

- nome em inglês: Ground; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Terra (Electrical engineering/Electronics / Power supply); Terra (Electrical engineering/Electronics / Electrical installation); Terra (Electrical engineering/Electronics / Automotive technology / Power supply).
- Conectores: `p` (rótulo 1).

### Fonte de corrente constante `ET.Source.IndependentCurrentSource`

- nome em inglês: Constant current source; domínios: elétrico.
- Símbolos da biblioteca: Fonte de corrente constante (Electrical engineering/Electronics / Power supply).
- Conectores: `p` (rótulo 1), `n` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `i` | Corrente nominal | Real | A / A | 1 | 0 | 10000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `I` |
| `R` | Parallel resistance | Real | Ohm / Ohm | 1e6 | 1e-6 | 1e9 | parâmetro de simulação; avançado; variável `R` |
| `showPolarity` | Show polarity | Boolean |  | true |  |  | só edição |
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Faulty current value.
- Parâmetros de falha: `I_err` Corrente [A] padrão 0, faixa 0 a 10000.

### Fonte de tensão constante `ET.Source.IndependentVoltageSource`

- nome em inglês: Constant voltage source; domínios: elétrico.
- Símbolos da biblioteca: Fonte de tensão constante (Electrical engineering/Electronics / Power supply).
- Conectores: `p` (rótulo 1), `n` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `v` | Tensão | Real | V / V | 12 | 0 | 400 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `U` |
| `showPolarity` | Show polarity | Boolean |  | true |  |  | só edição |
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Valor de tensão incorreto.
- Parâmetros de falha: `U_err` Tensão [V] padrão 0, faixa 0 a 400.

### Condutor fase `ET.Source.L1`

- nome em inglês: Phase conductor; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Condutor fase (Electrical engineering/Electronics / Power supply); Condutor fase (Electrical engineering/Electronics / Automotive technology / Power supply).
- Conectores: `L` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `rmsVoltage` | Tensão efetiva (RMS) | Real | V / V | 230 | 0 | 400 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `U_rms` |
| `frequency` | Frequência | Real | Hz / Hz | 50 | 1 | 100 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `f` |
| `phaseShift` | Mudança de fase | Real | deg / rad | 0 | 0 | 360 | variável `s` |

- Saídas: `v` Tensão [V] (diagrama 0).

### Condutor fase `ET.Source.L2`

- nome em inglês: Phase conductor; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Condutor fase (Electrical engineering/Electronics / Power supply); Condutor fase (Electrical engineering/Electronics / Automotive technology / Power supply).
- Conectores: `L` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `rmsVoltage` | Tensão efetiva (RMS) | Real | V / V | 230 | 0 | 400 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `U_rms` |
| `frequency` | Frequência | Real | Hz / Hz | 50 | 1 | 100 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `f` |
| `phaseShift` | Mudança de fase | Real | deg / rad | 120 | 0 | 360 | variável `s` |

- Saídas: `v` Tensão [V] (diagrama 0).

### Condutor fase `ET.Source.L3`

- nome em inglês: Phase conductor; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Condutor fase (Electrical engineering/Electronics / Power supply); Condutor fase (Electrical engineering/Electronics / Automotive technology / Power supply).
- Conectores: `L` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `rmsVoltage` | Tensão efetiva (RMS) | Real | V / V | 230 | 0 | 400 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `U_rms` |
| `frequency` | Frequência | Real | Hz / Hz | 50 | 1 | 100 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `f` |
| `phaseShift` | Mudança de fase | Real | deg / rad | 240 | 0 | 360 | variável `s` |

- Saídas: `v` Tensão [V] (diagrama 0).

### Potencial/Terminal `ET.Source.LineOrPotential`

- nome em inglês: Potential/Terminal; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Potencial (Electrical engineering/Electronics / Automotive technology / Power supply); TitleElectricTerminal 30 (Electrical engineering/Electronics / Automotive technology / Power supply); TitleElectricTerminal 15 (Electrical engineering/Electronics / Automotive technology / Power supply); TitleElectricTerminal 31 (Electrical engineering/Electronics / Automotive technology / Power supply).
- Conectores: `A` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `terminal_no` | Terminal | String |  | 30 |  |  | variável `no` |
| `connToPot` | Conectado em potencial | Boolean |  | true |  |  |  |
| `pot` | Tensão | Real | V / V | 12 | 0 | 400 | parâmetro de simulação; entrada externa; variável `U_in` |
| `switchedOn` | Ligado | Boolean |  | true |  |  | parâmetro de simulação; entrada externa |

- Saídas: `v` Tensão [V] (diagrama 0).
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Valor de tensão incorreto.
- Parâmetros de falha: `U_err` Tensão [V] padrão 0, faixa 0 a 400.
- Sons (disparados pelas regras de animação da classe): switch.wav, switch.wav.

### Condutor neutro `ET.Source.N`

- nome em inglês: Neutral conductor; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Condutor neutro (Electrical engineering/Electronics / Power supply); Condutor neutro (Electrical engineering/Electronics / Automotive technology / Power supply).
- Conectores: `N` (rótulo 1).

- Saídas: `v` Tensão [V] (diagrama 0).

### Condutor terra de proteção `ET.Source.PE`

- nome em inglês: Protective earth conductor; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Condutor terra de proteção (Electrical engineering/Electronics / Power supply); Condutor terra de proteção (Electrical engineering/Electronics / Automotive technology / Power supply).
- Conectores: `PE` (rótulo 1).

- Saídas: `v` Tensão [V] (diagrama 0).

### Protective earth neutral conductor `ET.Source.PEN`

- domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Protective earth neutral conductor (Electrical engineering/Electronics / Power supply).
- Conectores: `PEN` (rótulo 1).

- Saídas: `v` Tensão [V] (diagrama 0).

### Potencial `ET.Source.Pot`

- nome em inglês: Potential; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Potencial (Electrical engineering/Electronics / Power supply).
- Conectores: `A` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `pot` | Tensão | Real | V / V | 5 | -400 | 400 | variável `U` |

### Conexão elétrica 0V `ET.Source.Pot0V`

- nome em inglês: Electrical connection 0V; domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: Conexão elétrica 0V (Electrical Controls (IEC) / Power supply).
- Conectores: `A` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `pot` | Tensão | Real | V / V | 0 | -400 | 400 | variável `U` |

### Conexão elétrica 0V `ET.Source.Pot0V`

- nome em inglês: Electrical connection 0V; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Conexão elétrica 0V (Electrical Controls (IEC) / Power supply).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | e_g005.pic |  |  | parâmetro de simulação; só edição |

### Conexão elétrica 0V `ET.Source.Pot0V`

- nome em inglês: Electrical connection 0V; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Conexão elétrica 0V (Electrical Controls (IEC) / Power supply).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | e_g005.pic |  |  | parâmetro de simulação; só edição |

### Conexão elétrica 0V `ET.Source.Pot0V_ladder`

- nome em inglês: Electrical connection 0V; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Conexão elétrica 0V (Electrical Controls (ANSI/NEMA) / Power supply).
- Conectores: `A` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `pot` | Tensão | Real | V / V | 0 | -400 | 400 | variável `U` |

### Conexão elétrica 24V `ET.Source.Pot24V`

- nome em inglês: Electrical connection 24V; domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: Conexão elétrica 24V (Electrical Controls (IEC) / Power supply).
- Conectores: `A` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `pot` | Tensão | Real | V / V | 24 | -400 | 400 | variável `U` |

### Conexão elétrica 24V `ET.Source.Pot24V`

- nome em inglês: Electrical connection 24V; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Conexão elétrica 24V (Electrical Controls (IEC) / Power supply).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | e_g005.pic |  |  | parâmetro de simulação; só edição |

### Conexão elétrica 24V `ET.Source.Pot24V`

- nome em inglês: Electrical connection 24V; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Conexão elétrica 24V (Electrical Controls (IEC) / Power supply).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | e_g005.pic |  |  | parâmetro de simulação; só edição |

### Conexão elétrica 24V `ET.Source.Pot24V_ladder`

- nome em inglês: Electrical connection 24V; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Conexão elétrica 24V (Electrical Controls (ANSI/NEMA) / Power supply).
- Conectores: `A` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `pot` | Tensão | Real | V / V | 24 | -400 | 400 | variável `U` |

### Plug socket with ground contact `ET.Source.ProtectiveContactSocket`

- domínios: elétrico.
- Símbolos da biblioteca: Plug socket with ground contact (Electrical engineering/Electronics / Electrical installation).
- Conectores: `L` (rótulo 1), `PE` (rótulo 2), `N` (rótulo 3).

### Gerador (PWM) `ET.Source.PulseWidthGenerator1I1O`

- nome em inglês: Generator (Pulse Width Modulation); domínios: elétrico.
- Símbolos da biblioteca: Gerador (PWM) (Electrical engineering/Electronics / Power supply); Gerador (PWM) (Electrical engineering/Electronics / Automotive technology / Power supply).
- Conectores: `IN` (rótulo 1), `OUT` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `frequency` | Frequência | Real | Hz / Hz | 1 | 0.01 | 10000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `f` |
| `r_T` | Ciclo de trabalho | Real | % | 50 | 0 | 100 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `r_T` |
| `amplitude` | Amplitude | Real | V / V | 5 | 0 | 400 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `U_S` |
| `showArrow` | Show arrow | Boolean |  | false |  |  | só edição |

- Saídas: `U` Tensão [V] (diagrama 0); `T_on` Tempo ligado [s] (diagrama 4); `T_off` Tempo desligado [s] (diagrama 5).

### Placa de Setpoint `ET.Source.SetPointGenerator`

- nome em inglês: Setpoint value card; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Placa de Setpoint (Electrical Controls (IEC) / Power supply); Gerador de função (Electrical Controls (ANSI/NEMA) / Power supply).
- Conectores: `I1` (rótulo 1), `I2` (rótulo 2), `I3` (rótulo 3), `Q` (rótulo 4), `SP` (rótulo 5), `SN` (rótulo 6).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `mode` |  | Integer |  | 1 | 1 | 3 |  |
| `numOfSetPoints` |  | Integer |  | 1 | 1 | 8 |  |
| `W1` |  | Real | V / V | 0 | -10 | 10 |  |
| `W2` |  | Real | V / V | 0 | -10 | 10 |  |
| `W3` |  | Real | V / V | 0 | -10 | 10 |  |
| `W4` |  | Real | V / V | 0 | -10 | 10 |  |
| `W5` |  | Real | V / V | 0 | -10 | 10 |  |
| `W6` |  | Real | V / V | 0 | -10 | 10 |  |
| `W7` |  | Real | V / V | 0 | -10 | 10 |  |
| `W8` |  | Real | V / V | 0 | -10 | 10 |  |
| `R1` |  | Real | s/V / s/V | 0 | 0 | 10 |  |
| `R2` |  | Real | s/V / s/V | 0 | 0 | 10 |  |
| `R3` |  | Real | s/V / s/V | 0 | 0 | 10 |  |
| `R4` |  | Real | s/V / s/V | 0 | 0 | 10 |  |
| `switchingTime` |  | Real | s / s | 1 | 0.01 | 100 |  |

- Saídas: `w` ElectricVoltage (out) [V] (diagrama 0).

### Placa de Setpoint `ET.Source.SetPointGenerator`

- nome em inglês: Setpoint value card; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Placa de Setpoint (Electrical Controls (IEC) / Power supply); Gerador de função (Electrical Controls (ANSI/NEMA) / Power supply).

### Terminator `ET.Source.Terminator`

- domínios: pneumático, hidráulico, elétrico.
- Conectores: `A` (rótulo 1).

### Alternador trifásico `ET.Source.ThreePhaseAlternator`

- nome em inglês: Three-phase alternator; domínios: elétrico.
- Símbolos da biblioteca: Alternador trifásico (Electrical engineering/Electronics / Power supply); Alternador trifásico (Electrical engineering/Electronics / Automotive technology / Power supply).
- Conectores: `L1` (rótulo 1), `L2` (rótulo 2), `L3` (rótulo 3), `N` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `frequency` | Frequência | Real | Hz / Hz | 50 | 0.01 | 1000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `f` |
| `stringVoltage` | Tensão da extensão | Real | V / V | 7 | 0 | 400 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `U_S` |

- Saídas: `v1` Fase L1 [V] (diagrama 0); `v2` Fase L2 [V] (diagrama 1); `v3` Fase L3 [V] (diagrama 2).

### Gerador de função `ET.Source.WaveformGenerator`

- nome em inglês: Function generator; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Gerador de função (Electrical Controls (IEC) / Power supply); Gerador de função (Electrical Controls (ANSI/NEMA) / Power supply); Gerador de função (Electrical engineering/Electronics / Power supply); Gerador de função (Electrical engineering/Electronics / Automotive technology / Power supply).
- Conectores: `p` (rótulo 1), `n` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `waveForm` | Tipo de sinal | WaveForm |  | Sinusoid |  |  | parâmetro de simulação; entrada externa |
| `frequency` | Frequência | Real | Hz / Hz | 1 | 0.01 | 100000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `f` |
| `amplitude` | Amplitude | Real | V / V | 5 | 0 | 400 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `U_S` |
| `yOffset` | Deslocamento y | Real | V / V | 0 | -400 | 400 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `U_offset` |
| `repeat` |  | Boolean |  | false |  |  | parâmetro de simulação |
| `tp` | Tempo | Real | s / s | 10 | 0 | 1000 | parâmetro de simulação; só edição |
| `up` | Tensão | Real | V / V | 0 | -400 | 400 | parâmetro de simulação; só edição |
| `profile_x` |  | String |  | {0} |  |  |  |
| `profile_y` |  | String |  | {0} |  |  |  |
| `vMin` | Tensão mín. | Real | V / V | -400 | -400 | 400 | avançado; variável `U_cut_min` |
| `vMax` | Tensão máx. | Real | V / V | 400 | -400 | 400 | avançado; variável `U_cut_max` |

- Saídas: `v` Tensão [V] (diagrama 0).

### Gerador de função `ET.Source.WaveformGenerator02`

- nome em inglês: Function generator; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Gerador de função (Electrical Controls (IEC) / Power supply); Gerador de função (Electrical Controls (ANSI/NEMA) / Power supply); Gerador de função (Electrical engineering/Electronics / Power supply); Gerador de função (Electrical engineering/Electronics / Automotive technology / Power supply).
- Conectores: `S` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `waveForm` | Tipo de sinal | WaveForm |  | Sinusoid |  |  | parâmetro de simulação; entrada externa |
| `frequency` | Frequência | Real | Hz / Hz | 1 | 0.01 | 100000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `f` |
| `amplitude` | Amplitude | Real | V / V | 5 | 0 | 400 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `U_S` |
| `yOffset` | Deslocamento y | Real | V / V | 0 | -400 | 400 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `U_offset` |
| `repeat` |  | Boolean |  | false |  |  | parâmetro de simulação |
| `tp` | Tempo | Real | s / s | 10 | 0 | 1000 | parâmetro de simulação; só edição |
| `up` | Tensão | Real | V / V | 0 | -400 | 400 | parâmetro de simulação; só edição |
| `profile_x` |  | String |  | {0} |  |  |  |
| `profile_y` |  | String |  | {0} |  |  |  |
| `vMin` | Tensão mín. | Real | V / V | -400 | -400 | 400 | avançado; variável `U_cut_min` |
| `vMax` | Tensão máx. | Real | V / V | 400 | -400 | 400 | avançado; variável `U_cut_max` |

- Saídas: `v` Tensão [V] (diagrama 0).

### Gerador de função `ET.Source.WaveformGenerator03`

- nome em inglês: Function generator; domínios: pneumático, hidráulico, elétrico.
- Conectores: `p` (rótulo 1), `n` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `waveForm` | Tipo de sinal | WaveForm |  | Sinusoid |  |  | parâmetro de simulação; entrada externa |
| `frequency` | Frequência | Real | Hz / Hz | 1 | 0.01 | 100000 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `f` |
| `amplitude` | Amplitude | Real | V / V | 5 | 0 | 400 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `U_S` |
| `yOffset` | Deslocamento y | Real | V / V | 0 | -400 | 400 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `U_offset` |
| `repeat` |  | Boolean |  | false |  |  | parâmetro de simulação |
| `tp` | Tempo | Real | s / s | 10 | 0 | 1000 | parâmetro de simulação; só edição |
| `up` | Tensão | Real | V / V | 0 | -400 | 400 | parâmetro de simulação; só edição |
| `profile_x` |  | String |  | {0} |  |  |  |
| `profile_y` |  | String |  | {0} |  |  |  |
| `vMin` | Tensão mín. | Real | V / V | -400 | -400 | 400 | avançado; variável `U_cut_min` |
| `vMax` | Tensão máx. | Real | V / V | 400 | -400 | 400 | avançado; variável `U_cut_max` |
| `showArrow` | Show arrow | Boolean |  | true |  |  | só edição |
| `showPolarity` | Show polarity | Boolean |  | false |  |  | só edição |

- Saídas: `v` Tensão [V] (diagrama 0).

### Contato abridor `ET.Switch.BreakContact_NEMA`

- nome em inglês: Normally closed switch (NC); domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Contato abridor (Electrical Controls (ANSI/NEMA) / Switches and contacts / Contacts/General switches).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `S` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `number` |  | String |  |  |  |  |  |
| `switch-type` |  | Integer |  | 0 |  |  | só edição |
| `actuated` |  | Boolean |  | False |  |  | só edição |
| `idle-actuated` |  | Boolean |  | False |  |  | só edição |
| `linked-comp` |  | String |  |  |  |  | só edição |
| `active-layer` |  | String |  | StaticLayer,Basic,ActiveArrow,SimpleActive |  |  | só edição |
| `inactive-layer` |  | String |  | StaticLayer,Basic,SimpleInactive |  |  | só edição |

- Saídas: `mode` Estado (diagrama 0).
- Som ao mudar `mode`: switch.wav, switch.wav.

### Contato normalmente fechado `ET.Switch.BreakSwitch`

- nome em inglês: Break contact; domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: Contato abridor (Electrical Controls (IEC) / Switches and contacts / Contacts/General switches); Contato abridor (Electrical engineering/Electronics / Automotive technology / Switches and contacts / Contacts (Relays, Sensors, etc.)); Contato normalmente fechado (Electrical engineering/Electronics / Automotive technology / Relays / General relays).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `S` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `number` |  | String |  |  |  |  |  |
| `switch-type` |  | Integer |  | 0 |  |  | só edição |
| `actuated` |  | Boolean |  | False |  |  | só edição |
| `idle-actuated` |  | Boolean |  | False |  |  | só edição |
| `linked-comp` |  | String |  |  |  |  | só edição |
| `active-layer` |  | String |  | StaticLayer,BasicActive |  |  | só edição |
| `inactive-layer` |  | String |  | StaticLayer,BasicInactive |  |  | só edição |

- Saídas: `mode` Estado (diagrama 0).
- Som ao mudar `mode`: switch.wav, switch.wav.

### BreakSwitchBouncing `ET.Switch.BreakSwitchBouncing`

- domínios: pneumático, hidráulico, elétrico.
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `actuated` |  | Boolean |  | False |  |  | só edição |
| `minNumOfBouncing` |  | Integer |  | 2 |  |  |  |
| `maxNumOfBouncing` |  | Integer |  | 5 |  |  |  |

- Saídas: `modeOut` (diagrama 1).
- Sons (disparados pelas regras de animação da classe): switch.wav.
- Sons (disparados pelas regras de animação da classe): switch.wav.
- Som ao mudar `mode`: switch.wav, switch.wav.

### BreakSwitchFS4 `ET.Switch.BreakSwitchFS4`

- domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `S` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `number` |  | String |  |  |  |  |  |
| `picture` |  | String |  | e_s002.pic |  |  | parâmetro de simulação; só edição |
| `switch-type` |  | Integer |  | 0 |  |  | só edição |
| `actuated` |  | Boolean |  | False |  |  | só edição |
| `linked-comp` |  | String |  |  |  |  | só edição |
| `idle-actuated` |  | Boolean |  | False |  |  | só edição |
| `active-picture` |  | String |  | e_s002r |  |  | só edição |
| `inactive-picture` |  | String |  | e_s002 |  |  | só edição |

- Saídas: `mode` Estado (diagrama 0).
- Som ao mudar `mode`: switch.wav, switch.wav.

###  `ET.Switch.BreakSwitchFS4`

- domínios: pneumático, hidráulico, elétrico.

###  `ET.Switch.BreakSwitchFS4`

- domínios: pneumático, hidráulico, elétrico.

### BreakSwitchLadder `ET.Switch.BreakSwitchLadder`

- domínios: pneumático, hidráulico, elétrico.
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `S` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `switch-type` |  | Integer |  | 0 |  |  | só edição |
| `actuated` |  | Boolean |  | False |  |  | só edição |
| `idle-actuated` |  | Boolean |  | False |  |  | só edição |
| `linked-comp` |  | String |  |  |  |  | só edição |
| `active-layer` |  | String |  | default1,CAM |  |  | só edição |
| `inactive-layer` |  | String |  | default |  |  | só edição |

- Saídas: `mode` Estado (diagrama 0).
- Som ao mudar `mode`: switch.wav, switch.wav.

### Botão com detente abridor `ET.Switch.BreakSwitchManualDetent`

- nome em inglês: Detent switch (break); domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: Botão com detente abridor (Electrical Controls (IEC) / Switches and contacts / Manually operated); Botão com detente abridor (Electrical engineering/Electronics / Automotive technology / Switches and contacts / Manually operated).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `S` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `actuated` |  | Boolean |  | False |  |  | só edição |

- Saídas: `signal` Sinal (diagrama 1).
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Curto circuito; 2 = Corrente interrompida.
- Sons (disparados pelas regras de animação da classe): switch.wav, switch.wav.
- Som ao mudar `mode`: switch.wav, switch.wav.

### Botão com detente abridor `ET.Switch.BreakSwitchManualDetent_NEMA`

- nome em inglês: Detent switch (break); domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Botão com detente abridor (Electrical Controls (ANSI/NEMA) / Switches and contacts / Manually operated).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `S` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `actuated` |  | Boolean |  | False |  |  | só edição |

- Saídas: `signal` Sinal (diagrama 1).
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Curto circuito; 2 = Corrente interrompida.
- Sons (disparados pelas regras de animação da classe): switch.wav, switch.wav.
- Som ao mudar `mode`: switch.wav, switch.wav.

### Botão pulsador abridor `ET.Switch.BreakSwitchManualFS4`

- nome em inglês: Pushbutton (break); domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `S` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `actuated` |  | Boolean |  | False |  |  | só edição |

- Saídas: `signal` Sinal (diagrama 1).

### Botão pulsador abridor `ET.Switch.BreakSwitchManualFS4`

- nome em inglês: Pushbutton (break); domínios: pneumático, hidráulico, elétrico.

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | e_s012.pic |  |  | parâmetro de simulação; só edição |
- Sons (disparados pelas regras de animação da classe): switch.wav.
- Sons (disparados pelas regras de animação da classe): switch.wav.
- Som ao mudar `mode`: switch.wav, switch.wav.

### Botão pulsador abridor `ET.Switch.BreakSwitchManualFS4`

- nome em inglês: Pushbutton (break); domínios: pneumático, hidráulico, elétrico.

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | e_s012.pic |  |  | parâmetro de simulação; só edição |
- Sons (disparados pelas regras de animação da classe): switch.wav.
- Sons (disparados pelas regras de animação da classe): switch.wav.
- Som ao mudar `mode`: switch.wav, switch.wav.

### Botão pulsador abridor `ET.Switch.BreakSwitchManualFS4`

- nome em inglês: Pushbutton (break); domínios: pneumático, hidráulico, elétrico.
- Sons (disparados pelas regras de animação da classe): switch.wav, switch.wav.
- Sons (disparados pelas regras de animação da classe): switch.wav.
- Som ao mudar `mode`: switch.wav, switch.wav.

### Botão pulsador abridor `ET.Switch.BreakSwitchManualFS4`

- nome em inglês: Pushbutton (break); domínios: pneumático, hidráulico, elétrico.

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | e_s012.pic |  |  | parâmetro de simulação; só edição |
- Sons (disparados pelas regras de animação da classe): switch.wav.
- Sons (disparados pelas regras de animação da classe): switch.wav.
- Som ao mudar `mode`: switch.wav, switch.wav.

### Botão pulsador abridor `ET.Switch.BreakSwitchManualFS4`

- nome em inglês: Pushbutton (break); domínios: pneumático, hidráulico, elétrico.

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | e_s032.pic |  |  | parâmetro de simulação; só edição |
- Sons (disparados pelas regras de animação da classe): switch.wav, switch.wav.
- Som ao mudar `mode`: switch.wav, switch.wav.

### Botão pulsador abridor `ET.Switch.BreakSwitchManualFS4`

- nome em inglês: Pushbutton (break); domínios: pneumático, hidráulico, elétrico.

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | e_s032.pic |  |  | parâmetro de simulação; só edição |
- Sons (disparados pelas regras de animação da classe): switch.wav, switch.wav.
- Som ao mudar `mode`: switch.wav, switch.wav.

### Botão pulsador abridor `ET.Switch.BreakSwitchManualFS4`

- nome em inglês: Pushbutton (break); domínios: pneumático, hidráulico, elétrico.

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | e_s032.pic |  |  | parâmetro de simulação; só edição |
- Sons (disparados pelas regras de animação da classe): switch.wav, switch.wav.
- Som ao mudar `mode`: switch.wav, switch.wav.

### Botão pulsador abridor `ET.Switch.BreakSwitchManualNoDetent`

- nome em inglês: Pushbutton (break); domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: Botão pulsador abridor (Electrical Controls (IEC) / Switches and contacts / Manually operated); Botão pulsador abridor (Electrical engineering/Electronics / Automotive technology / Switches and contacts / Manually operated).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `S` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `actuated` |  | Boolean |  | False |  |  | só edição |

- Saídas: `signal` Sinal (diagrama 1).
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Curto circuito; 2 = Corrente interrompida.
- Sons (disparados pelas regras de animação da classe): switch.wav.
- Sons (disparados pelas regras de animação da classe): switch.wav.
- Som ao mudar `mode`: switch.wav, switch.wav.

### Botão pulsador abridor `ET.Switch.BreakSwitchManualNoDetent_NEMA`

- nome em inglês: Pushbutton (break); domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Botão pulsador abridor (Electrical Controls (ANSI/NEMA) / Switches and contacts / Manually operated).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `S` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `actuated` |  | Boolean |  | False |  |  | só edição |

- Saídas: `signal` Sinal (diagrama 1).
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Curto circuito; 2 = Corrente interrompida.
- Sons (disparados pelas regras de animação da classe): switch.wav.
- Sons (disparados pelas regras de animação da classe): switch.wav.
- Som ao mudar `mode`: switch.wav, switch.wav.

### Contato comutador `ET.Switch.ChangeoverContact_NEMA`

- nome em inglês: Changeover switch; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Contato comutador (Electrical Controls (ANSI/NEMA) / Switches and contacts / Contacts/General switches).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `C` (rótulo 3), `S` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `number` |  | String |  |  |  |  |  |
| `switch-type` |  | Integer |  | 0 |  |  | só edição |
| `actuated` |  | Boolean |  | False |  |  | só edição |
| `idle-actuated` |  | Boolean |  | False |  |  | só edição |
| `linked-comp` |  | String |  |  |  |  | só edição |
| `active-layer` |  | String |  | StaticLayer,Basic,ActiveArrow,SimpleActive |  |  | só edição |
| `inactive-layer` |  | String |  | StaticLayer,Basic,SimpleInactive |  |  | só edição |

- Saídas: `mode` Estado (diagrama 0).
- Som ao mudar `mode`: switch.wav, switch.wav.

### Contato comutador `ET.Switch.ChangeoverSwitch`

- nome em inglês: Changeover contact; domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: Contato comutador (Electrical Controls (IEC) / Switches and contacts / Contacts/General switches); Contato comutador (Electrical engineering/Electronics / Automotive technology / Switches and contacts / Contacts (Relays, Sensors, etc.)); Contato comutador (Electrical engineering/Electronics / Automotive technology / Relays / General relays).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `C` (rótulo 3), `S` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `number` |  | String |  |  |  |  |  |
| `switch-type` |  | Integer |  | 0 |  |  | só edição |
| `actuated` |  | Boolean |  | False |  |  | só edição |
| `linked-comp` |  | String |  |  |  |  | só edição |
| `active-layer` |  | String |  | StaticLayer,BasicActive |  |  | só edição |
| `inactive-layer` |  | String |  | StaticLayer,BasicInactive |  |  | só edição |

- Saídas: `mode` Estado (diagrama 0).
- Som ao mudar `mode`: switch.wav, switch.wav.

### Chave com efeito bouncing `ET.Switch.ChangeoverSwitchBouncing`

- nome em inglês: Bouncing changeover switch; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Chave com efeito bouncing (Digital technology / Digital components with electrical signals / Miscellaneous).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `C` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `actuated` |  | Boolean |  | False |  |  | só edição |
| `minNumOfBouncing` |  | Integer |  | 2 |  |  |  |
| `maxNumOfBouncing` |  | Integer |  | 5 |  |  |  |

- Saídas: `modeOut` Estado (diagrama 1).
- Sons (disparados pelas regras de animação da classe): switch.wav.
- Sons (disparados pelas regras de animação da classe): switch.wav.
- Som ao mudar `mode`: switch.wav, switch.wav.

### ChangeoverSwitchFS4 `ET.Switch.ChangeoverSwitchFS4`

- domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `C` (rótulo 3), `S` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `number` |  | String |  |  |  |  |  |
| `picture` |  | String |  | e_s003.pic |  |  | parâmetro de simulação; só edição |
| `switch-type` |  | Integer |  | 0 |  |  | só edição |
| `actuated` |  | Boolean |  | False |  |  | só edição |
| `linked-comp` |  | String |  |  |  |  | só edição |
| `active-picture` |  | String |  | e_s003r |  |  | só edição |
| `inactive-picture` |  | String |  | e_s003 |  |  | só edição |

- Saídas: `mode` Estado (diagrama 0).
- Som ao mudar `mode`: switch.wav, switch.wav.

###  `ET.Switch.ChangeoverSwitchFS4`

- domínios: pneumático, hidráulico, elétrico.

###  `ET.Switch.ChangeoverSwitchFS4`

- domínios: pneumático, hidráulico, elétrico.

### Botão com detente comutador `ET.Switch.ChangeoverSwitchManualDetent`

- nome em inglês: Detent switch (changeover); domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: Botão com detente comutador (Electrical Controls (IEC) / Switches and contacts / Manually operated); Botão com detente comutador (Electrical engineering/Electronics / Electrical installation); Botão com detente comutador (Electrical engineering/Electronics / Automotive technology / Switches and contacts / Manually operated).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `C` (rótulo 3), `S` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `actuated` |  | Boolean |  | False |  |  | só edição |

- Saídas: `signal_12` ElectricSignal 1-2 (diagrama 1); `signal_14` ElectricSignal 1-4 (diagrama 2).
- Sons (disparados pelas regras de animação da classe): switch.wav, switch.wav.
- Som ao mudar `mode`: switch.wav, switch.wav.

### Botão com detente comutador `ET.Switch.ChangeoverSwitchManualDetent_NEMA`

- nome em inglês: Detent switch (changeover); domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Botão com detente comutador (Electrical Controls (ANSI/NEMA) / Switches and contacts / Manually operated).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `C` (rótulo 3), `S` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `actuated` |  | Boolean |  | False |  |  | só edição |

- Saídas: `signal_12` ElectricSignal 1-2 (diagrama 1); `signal_14` ElectricSignal 1-4 (diagrama 2).
- Sons (disparados pelas regras de animação da classe): switch.wav, switch.wav.
- Som ao mudar `mode`: switch.wav, switch.wav.

### ChangeoverSwitchManualFS4 `ET.Switch.ChangeoverSwitchManualFS4`

- domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `C` (rótulo 3), `S` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `actuated` |  | Boolean |  | False |  |  | só edição |

- Saídas: `signal_12` ElectricSignal 1-2 (diagrama 1); `signal_14` ElectricSignal 1-4 (diagrama 2).

###  `ET.Switch.ChangeoverSwitchManualFS4`

- domínios: pneumático, hidráulico, elétrico.

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | e_s013.pic |  |  | parâmetro de simulação; só edição |
- Sons (disparados pelas regras de animação da classe): switch.wav.
- Sons (disparados pelas regras de animação da classe): switch.wav.
- Som ao mudar `mode`: switch.wav, switch.wav.

###  `ET.Switch.ChangeoverSwitchManualFS4`

- domínios: pneumático, hidráulico, elétrico.

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | e_s013.pic |  |  | parâmetro de simulação; só edição |
- Sons (disparados pelas regras de animação da classe): switch.wav.
- Sons (disparados pelas regras de animação da classe): switch.wav.
- Som ao mudar `mode`: switch.wav, switch.wav.

###  `ET.Switch.ChangeoverSwitchManualFS4`

- domínios: pneumático, hidráulico, elétrico.

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | e_s013.pic |  |  | parâmetro de simulação; só edição |
- Sons (disparados pelas regras de animação da classe): switch.wav.
- Sons (disparados pelas regras de animação da classe): switch.wav.
- Som ao mudar `mode`: switch.wav, switch.wav.

###  `ET.Switch.ChangeoverSwitchManualFS4`

- domínios: pneumático, hidráulico, elétrico.

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | e_s013.pic |  |  | parâmetro de simulação; só edição |
- Sons (disparados pelas regras de animação da classe): switch.wav.
- Sons (disparados pelas regras de animação da classe): switch.wav.
- Som ao mudar `mode`: switch.wav, switch.wav.

###  `ET.Switch.ChangeoverSwitchManualFS4`

- domínios: pneumático, hidráulico, elétrico.

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | e_s033.pic |  |  | parâmetro de simulação; só edição |
- Sons (disparados pelas regras de animação da classe): switch.wav, switch.wav.
- Som ao mudar `mode`: switch.wav, switch.wav.

###  `ET.Switch.ChangeoverSwitchManualFS4`

- domínios: pneumático, hidráulico, elétrico.

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | e_s033.pic |  |  | parâmetro de simulação; só edição |
- Sons (disparados pelas regras de animação da classe): switch.wav, switch.wav.
- Som ao mudar `mode`: switch.wav, switch.wav.

###  `ET.Switch.ChangeoverSwitchManualFS4`

- domínios: pneumático, hidráulico, elétrico.

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | e_s033.pic |  |  | parâmetro de simulação; só edição |
- Sons (disparados pelas regras de animação da classe): switch.wav, switch.wav.
- Som ao mudar `mode`: switch.wav, switch.wav.

### ChangeoverSwitchManualLadder `ET.Switch.ChangeoverSwitchManualLadder`

- domínios: pneumático, hidráulico, elétrico.
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `C` (rótulo 3), `D` (rótulo 4), `S` (rótulo 5).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `actuated` |  | Boolean |  | False |  |  | só edição |
- Sons (disparados pelas regras de animação da classe): switch.wav, switch.wav.
- Sons (disparados pelas regras de animação da classe): switch.wav.
- Som ao mudar `mode`: switch.wav, switch.wav.

###  `ET.Switch.ChangeoverSwitchManualLadder`

- domínios: pneumático, hidráulico, elétrico.

### Botão pulsador comutador `ET.Switch.ChangeoverSwitchManualLadder2`

- nome em inglês: Pushbutton (changeover); domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Botão pulsador comutador (Electrical Controls (ANSI/NEMA) / Switches and contacts / Manually operated).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `C` (rótulo 3), `D` (rótulo 4), `S` (rótulo 5).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `actuated` |  | Boolean |  | False |  |  | só edição |
- Sons (disparados pelas regras de animação da classe): switch.wav.
- Sons (disparados pelas regras de animação da classe): switch.wav.
- Som ao mudar `mode`: switch.wav, switch.wav.

### Botão pulsador comutador `ET.Switch.ChangeoverSwitchManualNoDetent`

- nome em inglês: Pushbutton (changeover); domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: Botão pulsador comutador (Electrical Controls (IEC) / Switches and contacts / Manually operated); Botão pulsador comutador (Electrical engineering/Electronics / Automotive technology / Switches and contacts / Manually operated).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `C` (rótulo 3), `S` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `actuated` |  | Boolean |  | False |  |  | só edição |

- Saídas: `signal_12` ElectricSignal 1-2 (diagrama 1); `signal_14` ElectricSignal 1-4 (diagrama 2).
- Sons (disparados pelas regras de animação da classe): switch.wav.
- Sons (disparados pelas regras de animação da classe): switch.wav.
- Som ao mudar `mode`: switch.wav, switch.wav.

### Botão pulsador comutador `ET.Switch.ChangeoverSwitchManualNoDetent_NEMA`

- nome em inglês: Pushbutton (changeover); domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Botão pulsador comutador (Electrical Controls (ANSI/NEMA) / Switches and contacts / Manually operated).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `C` (rótulo 3), `S` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `actuated` |  | Boolean |  | False |  |  | só edição |

- Saídas: `signal_12` ElectricSignal 1-2 (diagrama 1); `signal_14` ElectricSignal 1-4 (diagrama 2).
- Sons (disparados pelas regras de animação da classe): switch.wav.
- Sons (disparados pelas regras de animação da classe): switch.wav.
- Som ao mudar `mode`: switch.wav, switch.wav.

### Disjuntor `ET.Switch.CircuitBreakerSimple`

- nome em inglês: Circuit breaker; domínios: elétrico.
- Símbolos da biblioteca: Disjuntor (Electrical engineering/Electronics / Switches and contacts).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `tripping_Charachteristic` | Característica de desarme | Integer |  | 0 |  |  | variável `trip` |
| `ratedCurrent` | Corrente nominal | Real | A / A | 4 | 0.1 | 100 | variável `I_n` |
| `I1_Factor` | Corrente nominal múltipla | Real |  | 2 | 1.5 | 10 | avançado; variável `I1_factor` |
| `t1` | Tempo de desarme | Real | s / s | 30 | 0.1 | 100 | avançado; variável `t1` |
| `T_trip` | Temperatura de desarme | Real | °C / K | 80 | 50 | 150 | avançado; variável `T_trip` |

- Saídas: `switchOperatingMode` Estado (diagrama 0); `circuitBreakerSimpleBase.T` Temperatura [°C] (diagrama 1).
- Som ao mudar `switchOperatingMode`: switch.wav, switch.wav.

### Disjuntor trifásico `ET.Switch.CircuitBreakerSimpleThreePhase`

- nome em inglês: Circuit breaker three phase; domínios: elétrico.
- Símbolos da biblioteca: Disjuntor trifásico (Electrical engineering/Electronics / Switches and contacts).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3), `C4` (rótulo 4), `C5` (rótulo 5), `C6` (rótulo 6).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `tripping_Charachteristic` | Característica de desarme | Integer |  | 0 |  |  | variável `trip` |
| `ratedCurrent` | Corrente nominal | Real | A / A | 10 | 0.1 | 100 | variável `I_n` |
| `I1_Factor` | Corrente nominal múltipla | Real |  | 2 | 1.5 | 10 | avançado; variável `I1_factor` |
| `t1` | Tempo de desarme | Real | s / s | 30 | 0.1 | 100 | avançado; variável `t1` |
| `T_trip` | Temperatura de desarme | Real | °C / K | 80 | 50 | 150 | avançado; variável `T_trip` |

- Saídas: `switchOperatingMode` Estado (diagrama 0); `circuitBreakerPhase1.T` Temperatura Fase 1 [°C] (diagrama 1); `circuitBreakerPhase2.T` Temperatura Fase 2 [°C] (diagrama 2); `circuitBreakerPhase3.T` Temperatura Fase 3 [°C] (diagrama 3).
- Som ao mudar `switchOperatingMode`: switch.wav, switch.wav.

### Chave cruzada `ET.Switch.CrossoverSwitch`

- nome em inglês: Crossover switch; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Chave cruzada (Electrical Controls (IEC) / Switches and contacts / Manually operated); Chave cruzada (Electrical engineering/Electronics / Electrical installation).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3), `C4` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `actuated` |  | Boolean |  | False |  |  | só edição |
- Sons (disparados pelas regras de animação da classe): switch.wav, switch.wav.

### Conversor pneumático-elétrico (parte elétrica) `ET.Switch.DiffPressureSwitchFS4`

- nome em inglês: Pneumatic to electric converter (electrical part); domínios: pneumático, hidráulico, elétrico.
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `C` (rótulo 3), `S` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | e_b002x.pic |  |  | parâmetro de simulação; só edição |

- Saídas: `mode` Estado (diagrama 0).

### Contato fechador `ET.Switch.MakeContact_NEMA`

- nome em inglês: Normally open switch (NO); domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Contato fechador (Electrical Controls (ANSI/NEMA) / Switches and contacts / Contacts/General switches).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `S` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `number` |  | String |  |  |  |  |  |
| `switch-type` |  | Integer |  | 0 |  |  | só edição |
| `actuated` |  | Boolean |  | False |  |  | só edição |
| `idle-actuated` |  | Boolean |  | False |  |  | só edição |
| `linked-comp` |  | String |  |  |  |  | só edição |
| `active-layer` |  | String |  | StaticLayer,Basic,ActiveArrow,SimpleActive |  |  | só edição |
| `inactive-layer` |  | String |  | StaticLayer,Basic,SimpleInactive |  |  | só edição |

- Saídas: `mode` Estado (diagrama 0).
- Som ao mudar `mode`: switch.wav, switch.wav.

### Contato normalmente aberto, 3x `ET.Switch.MakeContact3x`

- nome em inglês: Normally open contacts (NO, x 3); domínios: elétrico.
- Símbolos da biblioteca: Contato normalmente aberto, 3x (Electrical Controls (IEC) / Switches and contacts / Contacts/General switches).
- Conectores: `C1` (rótulo 1), `C1` (rótulo 2), `C1` (rótulo 3), `C1` (rótulo 4), `C1` (rótulo 5), `C1` (rótulo 6), `S` (rótulo 7).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `switch-type` |  | Integer |  | 0 |  |  | só edição |
| `actuated` |  | Boolean |  | False |  |  | só edição |
| `idle-actuated` |  | Boolean |  | False |  |  | só edição |
| `linked-comp` |  | String |  |  |  |  | só edição |
| `active-layer` |  | String |  | StaticLayer,Active |  |  | só edição |
| `inactive-layer` |  | String |  | StaticLayer,Inactive |  |  | só edição |

- Saídas: `mode` Estado (diagrama 0).
- Som ao mudar `mode`: switch.wav, switch.wav.

### Contato normalmente aberto `ET.Switch.MakeSwitch`

- nome em inglês: Make contact; domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: Contato fechador (Electrical Controls (IEC) / Switches and contacts / Contacts/General switches); Contato fechador (Electrical engineering/Electronics / Automotive technology / Switches and contacts / Contacts (Relays, Sensors, etc.)); Contato normalmente aberto (Electrical engineering/Electronics / Automotive technology / Relays / General relays).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `S` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `number` |  | String |  |  |  |  |  |
| `switch-type` |  | Integer |  | 0 |  |  | só edição |
| `actuated` |  | Boolean |  | False |  |  | só edição |
| `idle-actuated` |  | Boolean |  | False |  |  | só edição |
| `linked-comp` |  | String |  |  |  |  | só edição |
| `active-layer` |  | String |  | StaticLayer,BasicActive |  |  | só edição |
| `inactive-layer` |  | String |  | StaticLayer,BasicInactive |  |  | só edição |

- Saídas: `mode` Estado (diagrama 0).
- Som ao mudar `mode`: switch.wav, switch.wav.

### MakeSwitchBouncing `ET.Switch.MakeSwitchBouncing`

- domínios: pneumático, hidráulico, elétrico.
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `S` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `actuated` |  | Boolean |  | False |  |  | só edição |
| `minNumOfBouncing` |  | Integer |  | 2 |  |  |  |
| `maxNumOfBouncing` |  | Integer |  | 5 |  |  |  |

- Saídas: `modeOut` (diagrama 1).
- Sons (disparados pelas regras de animação da classe): switch.wav.
- Sons (disparados pelas regras de animação da classe): switch.wav.
- Som ao mudar `mode`: switch.wav, switch.wav.

### MakeSwitchFS4 `ET.Switch.MakeSwitchFS4`

- domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `S` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `number` |  | String |  |  |  |  |  |
| `picture` |  | String |  | e_s001.pic |  |  | parâmetro de simulação; só edição |
| `switch-type` |  | Integer |  | 0 |  |  | só edição |
| `actuated` |  | Boolean |  | False |  |  | só edição |
| `linked-comp` |  | String |  |  |  |  | só edição |
| `idle-actuated` |  | Boolean |  | False |  |  | só edição |
| `active-picture` |  | String |  | e_s001r |  |  | só edição |
| `inactive-picture` |  | String |  | e_s001 |  |  | só edição |

- Saídas: `mode` Estado (diagrama 0).
- Som ao mudar `mode`: switch.wav, switch.wav.

###  `ET.Switch.MakeSwitchFS4`

- domínios: pneumático, hidráulico, elétrico.

###  `ET.Switch.MakeSwitchFS4`

- domínios: pneumático, hidráulico, elétrico.

### MakeSwitchLadder `ET.Switch.MakeSwitchLadder`

- domínios: pneumático, hidráulico, elétrico.
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `S` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `switch-type` |  | Integer |  | 0 |  |  | só edição |
| `actuated` |  | Boolean |  | False |  |  | só edição |
| `idle-actuated` |  | Boolean |  | False |  |  | só edição |
| `linked-comp` |  | String |  |  |  |  | só edição |
| `active-layer` |  | String |  | default1,CAM |  |  | só edição |
| `inactive-layer` |  | String |  | default |  |  | só edição |

- Saídas: `mode` Estado (diagrama 0).
- Som ao mudar `mode`: switch.wav, switch.wav.

### Botão comutador com detente `ET.Switch.MakeSwitchManualDetent`

- nome em inglês: Detent switch (make); domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: Botão comutador com detente (Electrical Controls (IEC) / Switches and contacts / Manually operated); Botão comutador com detente (Electrical engineering/Electronics / Electrical installation); Botão comutador com detente (Electrical engineering/Electronics / Automotive technology / Switches and contacts / Manually operated).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `S` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `actuated` |  | Boolean |  | False |  |  | só edição |

- Saídas: `signal` Sinal (diagrama 1).
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Curto circuito; 2 = Corrente interrompida.
- Sons (disparados pelas regras de animação da classe): switch.wav, switch.wav.
- Som ao mudar `mode`: switch.wav, switch.wav.

### Botão pulsador fechador `ET.Switch.MakeSwitchManualDetent_NEMA`

- nome em inglês: Pushbutton (make); domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Botão pulsador fechador (Electrical Controls (ANSI/NEMA) / Switches and contacts / Manually operated).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `S` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `actuated` |  | Boolean |  | False |  |  | só edição |

- Saídas: `signal` Sinal (diagrama 1).
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Curto circuito; 2 = Corrente interrompida.
- Sons (disparados pelas regras de animação da classe): switch.wav, switch.wav.
- Som ao mudar `mode`: switch.wav, switch.wav.

### Chave seccionadora, 3 polos `ET.Switch.MakeSwitchManualDetent3x`

- nome em inglês: Switch-disconnector, 3 poles; domínios: elétrico.
- Símbolos da biblioteca: Chave seccionadora, 3 polos (Electrical engineering/Electronics / Switches and contacts).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3), `C4` (rótulo 4), `C5` (rótulo 5), `C6` (rótulo 6), `S` (rótulo 7).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `actuated` |  | Boolean |  | False |  |  | só edição |

- Saídas: `signal` Sinal (diagrama 1).
- Sons (disparados pelas regras de animação da classe): switch.wav, switch.wav.
- Som ao mudar `mode`: switch.wav, switch.wav.

### Chave seccionadora, 4 polos `ET.Switch.MakeSwitchManualDetent4x`

- nome em inglês: Switch-disconnector, 4 poles; domínios: elétrico.
- Símbolos da biblioteca: Chave seccionadora, 4 polos (Electrical engineering/Electronics / Switches and contacts).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3), `C4` (rótulo 4), `C5` (rótulo 5), `C6` (rótulo 6), `C7` (rótulo 7), `C8` (rótulo 8), `S` (rótulo 9).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `actuated` |  | Boolean |  | False |  |  | só edição |

- Saídas: `signal` Sinal (diagrama 1).
- Sons (disparados pelas regras de animação da classe): switch.wav, switch.wav.
- Som ao mudar `mode`: switch.wav, switch.wav.

### MakeSwitchManualFS4 `ET.Switch.MakeSwitchManualFS4`

- domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `S` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `actuated` |  | Boolean |  | False |  |  | só edição |

- Saídas: `signal` Sinal (diagrama 1).

###  `ET.Switch.MakeSwitchManualFS4`

- domínios: pneumático, hidráulico, elétrico.

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | e_s011.pic |  |  | parâmetro de simulação; só edição |
- Sons (disparados pelas regras de animação da classe): switch.wav.
- Sons (disparados pelas regras de animação da classe): switch.wav.
- Som ao mudar `mode`: switch.wav, switch.wav.

###  `ET.Switch.MakeSwitchManualFS4`

- domínios: pneumático, hidráulico, elétrico.

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | e_s011.pic |  |  | parâmetro de simulação; só edição |
- Sons (disparados pelas regras de animação da classe): switch.wav.
- Sons (disparados pelas regras de animação da classe): switch.wav.
- Som ao mudar `mode`: switch.wav, switch.wav.

###  `ET.Switch.MakeSwitchManualFS4`

- domínios: pneumático, hidráulico, elétrico.

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | e_s011.pic |  |  | parâmetro de simulação; só edição |
- Sons (disparados pelas regras de animação da classe): switch.wav.
- Sons (disparados pelas regras de animação da classe): switch.wav.
- Som ao mudar `mode`: switch.wav, switch.wav.

###  `ET.Switch.MakeSwitchManualFS4`

- domínios: pneumático, hidráulico, elétrico.

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | e_s011.pic |  |  | parâmetro de simulação; só edição |
- Sons (disparados pelas regras de animação da classe): switch.wav.
- Sons (disparados pelas regras de animação da classe): switch.wav.
- Som ao mudar `mode`: switch.wav, switch.wav.

###  `ET.Switch.MakeSwitchManualFS4`

- domínios: pneumático, hidráulico, elétrico.
- Sons (disparados pelas regras de animação da classe): switch.wav, switch.wav.
- Sons (disparados pelas regras de animação da classe): switch.wav.
- Som ao mudar `mode`: switch.wav, switch.wav.

###  `ET.Switch.MakeSwitchManualFS4`

- domínios: pneumático, hidráulico, elétrico.

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | e_s031.pic |  |  | parâmetro de simulação; só edição |
- Sons (disparados pelas regras de animação da classe): switch.wav, switch.wav.
- Som ao mudar `mode`: switch.wav, switch.wav.

###  `ET.Switch.MakeSwitchManualFS4`

- domínios: pneumático, hidráulico, elétrico.

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | e_s031.pic |  |  | parâmetro de simulação; só edição |
- Sons (disparados pelas regras de animação da classe): switch.wav, switch.wav.
- Som ao mudar `mode`: switch.wav, switch.wav.

### Botão pulsador fechador `ET.Switch.MakeSwitchManualNoDetent`

- nome em inglês: Pushbutton (make); domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: Botão pulsador fechador (Electrical Controls (IEC) / Switches and contacts / Manually operated); Botão pulsador fechador (Electrical engineering/Electronics / Electrical installation); Botão pulsador fechador (Electrical engineering/Electronics / Automotive technology / Switches and contacts / Manually operated).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `S` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `actuated` |  | Boolean |  | False |  |  | só edição |

- Saídas: `signal` Sinal (diagrama 1).
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Curto circuito; 2 = Corrente interrompida.
- Sons (disparados pelas regras de animação da classe): switch.wav.
- Sons (disparados pelas regras de animação da classe): switch.wav.
- Som ao mudar `mode`: switch.wav, switch.wav.

### Botão pulsador fechador `ET.Switch.MakeSwitchManualNoDetent_NEMA`

- nome em inglês: Pushbutton (make); domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Botão pulsador fechador (Electrical Controls (ANSI/NEMA) / Switches and contacts / Manually operated).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `S` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `actuated` |  | Boolean |  | False |  |  | só edição |

- Saídas: `signal` Sinal (diagrama 1).
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Curto circuito; 2 = Corrente interrompida.
- Sons (disparados pelas regras de animação da classe): switch.wav.
- Sons (disparados pelas regras de animação da classe): switch.wav.
- Som ao mudar `mode`: switch.wav, switch.wav.

### Disjuntor do Motor `ET.Switch.MotorCircuitBreaker`

- nome em inglês: Motor circuit breaker; domínios: elétrico.
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3), `C4` (rótulo 4), `C5` (rótulo 5), `C6` (rótulo 6), `S` (rótulo 7).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `ratedCurrent` | Corrente nominal | Real | A / A | 0.5 | 0.1 | 100 | variável `I_u` |
| `T_trip` | Temperatura de desarme | Real | °C / K | 80 | 50 | 150 | avançado; variável `T_trip` |

- Saídas: `switchOperatingMode` Estado (diagrama 0); `circuitBreakerPhase1.T` Temperatura Fase 1 [°C] (diagrama 1); `circuitBreakerPhase2.T` Temperatura Fase 2 [°C] (diagrama 2); `circuitBreakerPhase3.T` Temperatura Fase 3 [°C] (diagrama 3).
- Som ao mudar `switchOperatingMode`: switch.wav, switch.wav.

### Disjuntor do Motor `ET.Switch.MotorCircuitBreaker02`

- nome em inglês: Motor circuit breaker; domínios: elétrico.
- Símbolos da biblioteca: Disjuntor do Motor (Electrical engineering/Electronics / Switches and contacts).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3), `C4` (rótulo 4), `C5` (rótulo 5), `C6` (rótulo 6), `S` (rótulo 7).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `ratedCurrent` | Corrente nominal | Real | A / A | 0.5 | 0.1 | 100 | variável `I_u` |
| `T_trip` | Temperatura de desarme | Real | °C / K | 80 | 50 | 150 | avançado; variável `T_trip` |

- Saídas: `switchOperatingMode` Estado (diagrama 0); `circuitBreakerPhase1.T` Temperatura Fase 1 [°C] (diagrama 1); `circuitBreakerPhase2.T` Temperatura Fase 2 [°C] (diagrama 2); `circuitBreakerPhase3.T` Temperatura Fase 3 [°C] (diagrama 3).
- Som ao mudar `switchOperatingMode`: switch.wav, switch.wav.

### Relé de proteção do motor `ET.Switch.MotorProtectionRelay`

- nome em inglês: Motor protection relay; domínios: elétrico.
- Símbolos da biblioteca: Relé de proteção do motor (Electrical engineering/Electronics / Switches and contacts).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3), `C4` (rótulo 4), `C5` (rótulo 5), `C6` (rótulo 6), `S` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `actuated` |  | Boolean |  | False |  |  | só edição |
| `ratedCurrent` | Corrente nominal | Real | A / A | 1 | 0.1 | 100 | variável `I_u` |
| `T_trip` | Temperatura de desarme | Real | °C / K | 80 | 50 | 150 | avançado; variável `T_trip` |

- Saídas: `mode` Estado (diagrama 0); `circuitBreakerPhase1.T` Temperatura Fase 1 [°C] (diagrama 1); `circuitBreakerPhase2.T` Temperatura Fase 2 [°C] (diagrama 2); `circuitBreakerPhase3.T` Temperatura Fase 3 [°C] (diagrama 3).
- Som ao mudar `mode`: relay.wav, relay.wav.

### Botão de emergência NF `ET.Switch.MushroomHeadSafetyBreakSwitchManual`

- nome em inglês: Mushroom-head safety switch (break); domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Botão de emergência NF (Electrical Controls (IEC) / Switches and contacts / Manually operated).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `S` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `actuated` |  | Boolean |  | False |  |  | só edição |
- Sons (disparados pelas regras de animação da classe): switch.wav, switch.wav.
- Som ao mudar `mode`: switch.wav, switch.wav.

### Botão de emergência NF `ET.Switch.MushroomHeadSafetyBreakSwitchManual_NEMA`

- nome em inglês: Mushroom-head safety switch (break); domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Botão de emergência NF (Electrical Controls (ANSI/NEMA) / Switches and contacts / Manually operated).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `S` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `actuated` |  | Boolean |  | False |  |  | só edição |
- Sons (disparados pelas regras de animação da classe): switch.wav, switch.wav.
- Som ao mudar `mode`: switch.wav, switch.wav.

### Botão de emergência NA `ET.Switch.MushroomHeadSafetyMakeSwitchManual`

- nome em inglês: Mushroom-head safety switch (make); domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Botão de emergência NA (Electrical Controls (IEC) / Switches and contacts / Manually operated).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `S` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `actuated` |  | Boolean |  | False |  |  | só edição |
- Sons (disparados pelas regras de animação da classe): switch.wav, switch.wav.
- Som ao mudar `mode`: switch.wav, switch.wav.

### Botão de emergência NA `ET.Switch.MushroomHeadSafetyMakeSwitchManual_NEMA`

- nome em inglês: Mushroom-head safety switch (make); domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Botão de emergência NA (Electrical Controls (ANSI/NEMA) / Switches and contacts / Manually operated).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `S` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `actuated` |  | Boolean |  | False |  |  | só edição |
- Sons (disparados pelas regras de animação da classe): switch.wav, switch.wav.
- Som ao mudar `mode`: switch.wav, switch.wav.

### Neutral conductor isolator `ET.Switch.NeutralConductorIsolator`

- domínios: elétrico.
- Símbolos da biblioteca: Neutral conductor isolator (Electrical engineering/Electronics / Switches and contacts).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `tripping_Charachteristic` | Característica de desarme | Integer |  | 0 |  |  | variável `trip` |
| `ratedCurrent` | Corrente nominal | Real | A / A | 4 | 0.1 | 100 | variável `I_n` |
| `I1_Factor` | Corrente nominal múltipla | Real |  | 2 | 1.5 | 10 | avançado; variável `I1_factor` |
| `t1` | Tempo de desarme | Real | s / s | 30 | 0.1 | 100 | avançado; variável `t1` |
| `T_trip` | Temperatura de desarme | Real | °C / K | 80 | 50 | 150 | avançado; variável `T_trip` |

- Saídas: `switchOperatingMode` Estado (diagrama 0); `circuitBreakerSimpleBase.T` Temperatura [°C] (diagrama 1).
- Som ao mudar `switchOperatingMode`: switch.wav, switch.wav.

### Pressostato `ET.Switch.PressureSwitchFS4`

- nome em inglês: Pressure sensor; domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `C` (rótulo 3), `S` (rótulo 1).

- Saídas: `mode` Estado (diagrama 0).

###  `ET.Switch.PressureSwitchFS4`

- domínios: pneumático, hidráulico, elétrico.
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `C` (rótulo 3), `S` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `actuated` |  | Boolean |  | False |  |  | só edição |

### Sensor de pressão hidráulico (parte elétrica) `ET.Switch.PressureSwitchHyd`

- nome em inglês: Hydraulic pressure sensor (electrical part); domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Sensor de pressão hidráulico (parte elétrica) (Electrical Controls (IEC) / Measuring instruments and sensors); Sensor de pressão hidráulico (parte elétrica) (Electrical Controls (ANSI/NEMA) / Measuring instruments and sensors).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `C` (rótulo 3), `S` (rótulo 4).

- Saídas: `mode` Estado (diagrama 0).

### Sensor de pressão pneumático (parte elétrica) `ET.Switch.PressureSwitchPneu`

- nome em inglês: Pneumatic pressure sensor (electrical part); domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: Sensor de pressão pneumático (parte elétrica) (Electrical Controls (IEC) / Measuring instruments and sensors); Sensor de pressão pneumático (parte elétrica) (Electrical Controls (ANSI/NEMA) / Measuring instruments and sensors).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `C` (rótulo 3), `S` (rótulo 4).

- Saídas: `mode` Estado (diagrama 0).

### Conversor pneumático-elétrico (parte elétrica) `ET.Switch.PressureSwitchPneu02`

- nome em inglês: Pneumatic to electric converter (electrical part); domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Conversor pneumático-elétrico (parte elétrica) (Electrical Controls (IEC) / Measuring instruments and sensors); Conversor pneumático-elétrico (parte elétrica) (Electrical Controls (ANSI/NEMA) / Measuring instruments and sensors).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `C` (rótulo 3), `S` (rótulo 4).

- Saídas: `mode` Estado (diagrama 0).

### Sensor capacitivo `ET.Switch.ProximitySwitch_cap`

- nome em inglês: Capacitive proximity switch; domínios: pneumático, hidráulico, elétrico.
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `C` (rótulo 3), `S` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `actuated` |  | Boolean |  | False |  |  | só edição |

- Saídas: `mode` Estado (diagrama 0).

### Sensor capacitivo `ET.Switch.ProximitySwitch_cap_NEMA`

- nome em inglês: Capacitive proximity switch; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Sensor capacitivo (Electrical Controls (ANSI/NEMA) / Measuring instruments and sensors).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `C` (rótulo 3), `S` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `onOffDelaySwitch` | Tempo de comutação | Real | s / s | 0.001 | 1e-5 | 10 | avançado; variável `t0` |
| `vMin` | Tensão mínima | Real | V / V | 10 | 1 | 300 | avançado; variável `U_min` |
| `i_idle` | PhysicalIdleCurrent (24 V) | Real | mA / A | 32 | 1 | 10000 | avançado; variável `I_idle` |
| `switchingOutput` | Alterando a saída | SwitchingOutput |  | PNP |  |  |  |
| `outputFunction` | Função de saída | OutputFunction |  | NormallyOpen |  |  |  |
| `actuated` |  | Boolean |  | False |  |  | só edição |
| `active-layer` |  | String |  | NO_Active |  |  | só edição |
| `inactive-layer` |  | String |  | NO_Inactive |  |  | só edição |

- Saídas: `onP`; `mode` Estado (diagrama 0).

### Sensor capacitivo `ET.Switch.ProximitySwitch_cap2`

- nome em inglês: Capacitive proximity switch; domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: Sensor capacitivo (Electrical Controls (IEC) / Measuring instruments and sensors).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `C` (rótulo 3), `S` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `onOffDelaySwitch` | Tempo de comutação | Real | s / s | 0.001 | 1e-5 | 10 | avançado; variável `t0` |
| `vMin` | Tensão mínima | Real | V / V | 10 | 1 | 300 | avançado; variável `U_min` |
| `i_idle` | PhysicalIdleCurrent (24 V) | Real | mA / A | 32 | 1 | 10000 | avançado; variável `I_idle` |
| `switchingOutput` | Alterando a saída | SwitchingOutput |  | PNP |  |  |  |
| `outputFunction` | Função de saída | OutputFunction |  | NormallyOpen |  |  |  |
| `actuated` |  | Boolean |  | False |  |  | só edição |
| `active-layer` |  | String |  | NO_Active |  |  | só edição |
| `inactive-layer` |  | String |  | NO_Inactive |  |  | só edição |

- Saídas: `onP`; `mode` Estado (diagrama 0).

### Sensor indutivo `ET.Switch.ProximitySwitch_ind`

- nome em inglês: Inductive proximity switch; domínios: pneumático, hidráulico, elétrico.
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `C` (rótulo 3), `S` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `actuated` |  | Boolean |  | False |  |  | só edição |

- Saídas: `mode` Estado (diagrama 0).

### Sensor indutivo `ET.Switch.ProximitySwitch_ind_NEMA`

- nome em inglês: Inductive proximity switch; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Sensor indutivo (Electrical Controls (ANSI/NEMA) / Measuring instruments and sensors).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `C` (rótulo 3), `S` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `onOffDelaySwitch` | Tempo de comutação | Real | s / s | 0.001 | 1e-5 | 10 | avançado; variável `t0` |
| `vMin` | Tensão mínima | Real | V / V | 10 | 1 | 300 | avançado; variável `U_min` |
| `i_idle` | PhysicalIdleCurrent (24 V) | Real | mA / A | 32 | 1 | 10000 | avançado; variável `I_idle` |
| `switchingOutput` | Alterando a saída | SwitchingOutput |  | PNP |  |  |  |
| `outputFunction` | Função de saída | OutputFunction |  | NormallyOpen |  |  |  |
| `actuated` |  | Boolean |  | False |  |  | só edição |
| `active-layer` |  | String |  | NO_Active |  |  | só edição |
| `inactive-layer` |  | String |  | NO_Inactive |  |  | só edição |

- Saídas: `onP`; `mode` Estado (diagrama 0).

### Sensor indutivo `ET.Switch.ProximitySwitch_ind2`

- nome em inglês: Inductive proximity switch; domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: Sensor indutivo (Electrical Controls (IEC) / Measuring instruments and sensors).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `C` (rótulo 3), `S` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `onOffDelaySwitch` | Tempo de comutação | Real | s / s | 0.001 | 1e-5 | 10 | avançado; variável `t0` |
| `vMin` | Tensão mínima | Real | V / V | 10 | 1 | 300 | avançado; variável `U_min` |
| `i_idle` | PhysicalIdleCurrent (24 V) | Real | mA / A | 32 | 1 | 10000 | avançado; variável `I_idle` |
| `switchingOutput` | Alterando a saída | SwitchingOutput |  | PNP |  |  |  |
| `outputFunction` | Função de saída | OutputFunction |  | NormallyOpen |  |  |  |
| `actuated` |  | Boolean |  | False |  |  | só edição |
| `active-layer` |  | String |  | NO_Active |  |  | só edição |
| `inactive-layer` |  | String |  | NO_Inactive |  |  | só edição |

- Saídas: `onP`; `mode` Estado (diagrama 0).

### Sensor magnético `ET.Switch.ProximitySwitch_mag`

- nome em inglês: Magnetic proximity switch; domínios: pneumático, hidráulico, elétrico.
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `C` (rótulo 3), `S` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `actuated` |  | Boolean |  | False |  |  | só edição |

- Saídas: `mode` Estado (diagrama 0).

### Sensor magnético `ET.Switch.ProximitySwitch_mag_NEMA`

- nome em inglês: Magnetic proximity switch; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Sensor magnético (Electrical Controls (ANSI/NEMA) / Measuring instruments and sensors).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `C` (rótulo 3), `S` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `onOffDelaySwitch` | Tempo de comutação | Real | s / s | 0.001 | 1e-5 | 10 | avançado; variável `t0` |
| `vMin` | Tensão mínima | Real | V / V | 10 | 1 | 300 | avançado; variável `U_min` |
| `i_idle` | PhysicalIdleCurrent (24 V) | Real | mA / A | 32 | 1 | 10000 | avançado; variável `I_idle` |
| `switchingOutput` | Alterando a saída | SwitchingOutput |  | PNP |  |  |  |
| `outputFunction` | Função de saída | OutputFunction |  | NormallyOpen |  |  |  |
| `actuated` |  | Boolean |  | False |  |  | só edição |
| `active-layer` |  | String |  | NO_Active |  |  | só edição |
| `inactive-layer` |  | String |  | NO_Inactive |  |  | só edição |

- Saídas: `onP`; `mode` Estado (diagrama 0).

### Sensor magnético `ET.Switch.ProximitySwitch_mag2`

- nome em inglês: Magnetic proximity switch; domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: Sensor magnético (Electrical Controls (IEC) / Measuring instruments and sensors).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `C` (rótulo 3), `S` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `onOffDelaySwitch` | Tempo de comutação | Real | s / s | 0.001 | 1e-5 | 10 | avançado; variável `t0` |
| `vMin` | Tensão mínima | Real | V / V | 10 | 1 | 300 | avançado; variável `U_min` |
| `i_idle` | PhysicalIdleCurrent (24 V) | Real | mA / A | 32 | 1 | 10000 | avançado; variável `I_idle` |
| `switchingOutput` | Alterando a saída | SwitchingOutput |  | PNP |  |  |  |
| `outputFunction` | Função de saída | OutputFunction |  | NormallyOpen |  |  |  |
| `actuated` |  | Boolean |  | False |  |  | só edição |
| `active-layer` |  | String |  | NO_Active |  |  | só edição |
| `inactive-layer` |  | String |  | NO_Inactive |  |  | só edição |

- Saídas: `onP`; `mode` Estado (diagrama 0).

### Sensor óptico `ET.Switch.ProximitySwitch_opt`

- nome em inglês: Optical proximity switch; domínios: pneumático, hidráulico, elétrico.
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `C` (rótulo 3), `S` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `actuated` |  | Boolean |  | False |  |  | só edição |

- Saídas: `mode` Estado (diagrama 0).

### Sensor óptico `ET.Switch.ProximitySwitch_opt_NEMA`

- nome em inglês: Optical proximity switch; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Sensor óptico (Electrical Controls (ANSI/NEMA) / Measuring instruments and sensors).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `C` (rótulo 3), `S` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `onOffDelaySwitch` | Tempo de comutação | Real | s / s | 0.001 | 1e-5 | 10 | avançado; variável `t0` |
| `vMin` | Tensão mínima | Real | V / V | 10 | 1 | 300 | avançado; variável `U_min` |
| `i_idle` | PhysicalIdleCurrent (24 V) | Real | mA / A | 32 | 1 | 10000 | avançado; variável `I_idle` |
| `switchingOutput` | Alterando a saída | SwitchingOutput |  | PNP |  |  |  |
| `outputFunction` | Função de saída | OutputFunction |  | NormallyOpen |  |  |  |
| `actuated` |  | Boolean |  | False |  |  | só edição |
| `active-layer` |  | String |  | NO_Active |  |  | só edição |
| `inactive-layer` |  | String |  | NO_Inactive |  |  | só edição |

- Saídas: `onP`; `mode` Estado (diagrama 0).

### Sensor óptico `ET.Switch.ProximitySwitch_opt2`

- nome em inglês: Optical proximity switch; domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: Sensor óptico (Electrical Controls (IEC) / Measuring instruments and sensors).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `C` (rótulo 3), `S` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `onOffDelaySwitch` | Tempo de comutação | Real | s / s | 0.001 | 1e-5 | 10 | avançado; variável `t0` |
| `vMin` | Tensão mínima | Real | V / V | 10 | 1 | 300 | avançado; variável `U_min` |
| `i_idle` | PhysicalIdleCurrent (24 V) | Real | mA / A | 32 | 1 | 10000 | avançado; variável `I_idle` |
| `switchingOutput` | Alterando a saída | SwitchingOutput |  | PNP |  |  |  |
| `outputFunction` | Função de saída | OutputFunction |  | NormallyOpen |  |  |  |
| `actuated` |  | Boolean |  | False |  |  | só edição |
| `active-layer` |  | String |  | NO_Active |  |  | só edição |
| `inactive-layer` |  | String |  | NO_Inactive |  |  | só edição |

- Saídas: `onP`; `mode` Estado (diagrama 0).

### ProximitySwitchFS4 `ET.Switch.ProximitySwitchFS4`

- domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `C` (rótulo 3), `S` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `actuated` |  | Boolean |  | False |  |  | só edição |

- Saídas: `mode` Estado (diagrama 0).

###  `ET.Switch.ProximitySwitchFS4`

- domínios: pneumático, hidráulico, elétrico.

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | e_b001.pic |  |  | parâmetro de simulação; só edição |

###  `ET.Switch.ProximitySwitchFS4`

- domínios: pneumático, hidráulico, elétrico.

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | e_b003.pic |  |  | parâmetro de simulação; só edição |

###  `ET.Switch.ProximitySwitchFS4`

- domínios: pneumático, hidráulico, elétrico.

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | e_b002.pic |  |  | parâmetro de simulação; só edição |

###  `ET.Switch.ProximitySwitchFS4`

- domínios: pneumático, hidráulico, elétrico.

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | e_b008.pic |  |  | parâmetro de simulação; só edição |

###  `ET.Switch.ProximitySwitchFS4`

- domínios: pneumático, hidráulico, elétrico.

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | e_b002.pic |  |  | parâmetro de simulação; só edição |

###  `ET.Switch.ProximitySwitchFS4`

- domínios: pneumático, hidráulico, elétrico.

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | e_b003.pic |  |  | parâmetro de simulação; só edição |

###  `ET.Switch.ProximitySwitchFS4`

- domínios: pneumático, hidráulico, elétrico.

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | e_b008.pic |  |  | parâmetro de simulação; só edição |

###  `ET.Switch.ProximitySwitchFS4`

- domínios: pneumático, hidráulico, elétrico.

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `picture` |  | String |  | e_b001.pic |  |  | parâmetro de simulação; só edição |

### RCD (Residual-current device) `ET.Switch.RCD_2Lines`

- domínios: elétrico.
- Símbolos da biblioteca: RCD (Residual-current device) (Electrical engineering/Electronics / Electrical installation).
- Conectores: `A1` (rótulo 1), `A2` (rótulo 2), `D1` (rótulo 3), `D2` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `switchType` | Tipo | Integer |  | 1 |  |  |  |
| `I_Dn` | Rated residual current | Real | mA / A | 30 | 1 | 100000 | variável `I_Dn` |
| `f` | Power grid frequency | Real | Hz / Hz | 50 | 30 | 100 | variável `f` |

- Saídas: `switchOperatingMode` Estado (diagrama 0); `iR` Rated residual current [mA] (diagrama 1).
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Does not trip; 2 = Always trips.
- Som ao mudar `switchOperatingMode`: switch.wav, switch.wav.

### RCD (Residual-current device) `ET.Switch.RCD_4Lines`

- domínios: elétrico.
- Símbolos da biblioteca: RCD (Residual-current device) (Electrical engineering/Electronics / Electrical installation).
- Conectores: `A1` (rótulo 1), `A2` (rótulo 2), `B1` (rótulo 3), `B2` (rótulo 4), `C1` (rótulo 5), `C2` (rótulo 6), `D1` (rótulo 7), `D2` (rótulo 8).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `switchType` | Tipo | Integer |  | 1 |  |  |  |
| `I_Dn` | Rated residual current | Real | mA / A | 30 | 1 | 100000 | variável `I_Dn` |
| `f` | Power grid frequency | Real | Hz / Hz | 50 | 30 | 100 | variável `f` |

- Saídas: `switchOperatingMode` Estado (diagrama 0); `iR` Rated residual current [mA] (diagrama 1).
- Modelos de falha (`error_mode`): 0 = Livre de falhas; 1 = Does not trip; 2 = Always trips.
- Som ao mudar `switchOperatingMode`: switch.wav, switch.wav.

### Chave rotativa, 5 polos `ET.Switch.RotaryCamSwitch5x`

- nome em inglês: Rotary cam switch, 5 poles; domínios: elétrico.
- Símbolos da biblioteca: Chave rotativa, 5 polos (Electrical engineering/Electronics / Switches and contacts).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3), `C4` (rótulo 4), `C5` (rótulo 5), `C6` (rótulo 6), `C7` (rótulo 7), `C8` (rótulo 8), `C9` (rótulo 9), `C10` (rótulo 10).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `pos` | Posição | Integer |  | 2 | 1 | 3 | parâmetro de simulação; entrada externa; variável `pos` |
| `pos1-layer` |  | String |  | StaticLayer,Pos1 |  |  | só edição |
| `pos2-layer` |  | String |  | StaticLayer,Pos2 |  |  | só edição |
| `pos3-layer` |  | String |  | StaticLayer,Pos3 |  |  | só edição |
- Sons (disparados pelas regras de animação da classe): switch.wav, switch.wav, switch.wav, switch.wav.

### Relé de segurança `ET.Switch.SafetyRelay_…`

- O identificador completo da classe contém um código de produto ou o nome do programa de referência, aqui trocado por reticências; o importador deve reconhecer a classe pelas partes mostradas.
- nome em inglês: Safety relay; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Relé de segurança (Electrical Controls (IEC) / Relays); Relé de segurança (Electrical Controls (ANSI/NEMA) / Relays).
- Conectores: `A1` (rótulo 1), `A2` (rótulo 2), `S11` (rótulo 3), `S12` (rótulo 4), `S21` (rótulo 5), `S22` (rótulo 6), `C1` (rótulo 7), `C3` (rótulo 8), `C5` (rótulo 9), `C7` (rótulo 10), `S34` (rótulo 11), `C2` (rótulo 12), `C4` (rótulo 13), `C6` (rótulo 14), `C8` (rótulo 15), `Y32` (rótulo 16).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `vMin` | Tensão mín. | Real | V / V | 21.6 | 0.1 | 100 | avançado |
| `operatingMode` | Modo de operação | Integer |  | 0 |  |  | parâmetro de simulação; entrada externa; variável `operatingMode` |

- Saídas: `modeK1`; `modeK2`; `mode` Estado (diagrama 0).
- Som ao mudar `modeK1`: switch.wav, switch.wav.
- Som ao mudar `modeK2`: switch.wav, switch.wav.

### Seletor de 3 posições `ET.Switch.SelectorSwitch3Position`

- nome em inglês: 3 position selector switch; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Seletor de 3 posições (Electrical Controls (IEC) / Switches and contacts / Manually operated); Seletor de 3 posições (Electrical engineering/Electronics / Automotive technology / Switches and contacts / Manually operated).
- Conectores: `A1L` (rótulo 1), `A1R` (rótulo 2), `A2L` (rótulo 3), `A2R` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `pos` | Posição | Integer |  | 2 | 1 | 3 | parâmetro de simulação; entrada externa; variável `pos` |
| `pos1-layer` |  | String |  | StaticLayer,Pos1 |  |  | só edição |
| `pos2-layer` |  | String |  | StaticLayer,Pos2 |  |  | só edição |
| `pos3-layer` |  | String |  | StaticLayer,Pos3 |  |  | só edição |
- Sons (disparados pelas regras de animação da classe): switch.wav, switch.wav, switch.wav.

### Seletor de 3 posições `ET.Switch.SelectorSwitch3Position_JIC`

- nome em inglês: 3 position selector switch; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Seletor de 3 posições (Electrical Controls (ANSI/NEMA) / Switches and contacts / Manually operated).
- Conectores: `A1L` (rótulo 1), `A1R` (rótulo 2), `A2L` (rótulo 3), `A2R` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `pos` | Posição | Integer |  | 2 | 1 | 3 | parâmetro de simulação; entrada externa; variável `pos` |
| `pos1-layer` |  | String |  | StaticLayer,Pos1 |  |  | só edição |
| `pos2-layer` |  | String |  | StaticLayer,Pos2 |  |  | só edição |
| `pos3-layer` |  | String |  | StaticLayer,Pos3 |  |  | só edição |
- Sons (disparados pelas regras de animação da classe): switch.wav, switch.wav, switch.wav.

### Series switch `ET.Switch.SeriesSwitch`

- domínios: elétrico.
- Símbolos da biblioteca: Series switch (Electrical engineering/Electronics / Electrical installation).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `error_mode` | Modelo de falha | Integer |  | 0 |  |  | parâmetro de simulação |
- Sons (disparados pelas regras de animação da classe): switch.wav, switch.wav.
- Sons (disparados pelas regras de animação da classe): switch.wav, switch.wav.

### Conversor de sinal `ET.Switch.SignalConverter`

- nome em inglês: Signal converter; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Conversor de sinal (Electrical Controls (IEC) / Switches and contacts / Miscellaneous); Conversor de sinal (Electrical Controls (ANSI/NEMA) / Switches and contacts / Miscellaneous).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3), `C4` (rótulo 4), `P` (rótulo 5), `NA` (rótulo 6), `N` (rótulo 7), `S` (rótulo 8).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `onOffDelaySwitch` | Tempo de comutação | Real | s / s | 0.001 | 1e-5 | 10 | avançado; variável `t0` |
| `vMin` | Tensão mínima | Real | V / V | 15 | 1 | 300 | avançado; variável `U_min` |
| `i_idle` | PhysicalIdleCurrent (24 V) | Real | mA / A | 32 | 1 | 10000 | avançado; variável `I_idle` |
| `outputFunction_4` | Função de saída | OutputFunction |  | NormallyOpen |  |  | avançado |
| `switchingFunction_4` | Alterando a função | SwitchingFunction |  | ThresholdValue |  |  |  |
| `vOn_4` | SwitchingPoint 1 | Real | V / V | 1 | -100 | 100 | variável `SP1_A` |
| `vOff_4` | SwitchingPoint 2 | Real | V / V | 8 | -100 | 100 | variável `SP2_A` |
| `hyst_4` | Histerese | Real | V / V | 0 | 0 | 100 | variável `HY_A` |
| `outputFunction_2` | Função de saída | OutputFunction |  | NormallyOpen |  |  | avançado |
| `switchingFunction_2` | Alterando a função | SwitchingFunction |  | ThresholdValue |  |  |  |
| `vOn_2` | SwitchingPoint 1 | Real | V / V | 1 | -100 | 100 | variável `SP1_B` |
| `vOff_2` | SwitchingPoint 2 | Real | V / V | 8 | -100 | 100 | variável `SP2_B` |
| `hyst_2` | Histerese | Real | V / V | 0 | 0 | 100 | variável `HY_B` |
| `active-layer_4` |  | String |  | NO4_Active |  |  | só edição |
| `inactive-layer_4` |  | String |  | NO4_Inactive |  |  | só edição |
| `active-layer_2` |  | String |  | NO2_Active |  |  | só edição |
| `inactive-layer_2` |  | String |  | NO2_Inactive |  |  | só edição |

- Saídas: `mode_4` DigitalState A (diagrama 0); `mode_2` DigitalState B (diagrama 1).

### Conversor de sinal `ET.Switch.SignalConverter2`

- nome em inglês: Signal converter; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Conversor de sinal (Electrical Controls (IEC) / Switches and contacts / Miscellaneous); Conversor de sinal (Electrical Controls (ANSI/NEMA) / Switches and contacts / Miscellaneous).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3), `C4` (rótulo 4), `U_S` (rótulo 5).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `onOffDelaySwitch` | Tempo de comutação | Real | s / s | 0.001 | 1e-5 | 10 | avançado; variável `t0` |
| `vMin` | Tensão mínima | Real | V / V | 15 | 1 | 300 | avançado; variável `U_min` |
| `i_idle` | PhysicalIdleCurrent (24 V) | Real | mA / A | 32 | 1 | 10000 | avançado; variável `I_idle` |
| `outputFunction_4` | Função de saída | OutputFunction |  | NormallyOpen |  |  | avançado |
| `switchingFunction_4` | Alterando a função | SwitchingFunction |  | ThresholdValue |  |  |  |
| `vOn_4` | SwitchingPoint 1 | Real | V / V | 1 | -100 | 100 | variável `SP1_A` |
| `vOff_4` | SwitchingPoint 2 | Real | V / V | 8 | -100 | 100 | variável `SP2_A` |
| `hyst_4` | Histerese | Real | V / V | 0 | 0 | 100 | variável `HY_A` |
| `outputFunction_2` | Função de saída | OutputFunction |  | NormallyOpen |  |  | avançado |
| `switchingFunction_2` | Alterando a função | SwitchingFunction |  | ThresholdValue |  |  |  |
| `vOn_2` | SwitchingPoint 1 | Real | V / V | 1 | -100 | 100 | variável `SP1_B` |
| `vOff_2` | SwitchingPoint 2 | Real | V / V | 8 | -100 | 100 | variável `SP2_B` |
| `hyst_2` | Histerese | Real | V / V | 0 | 0 | 100 | variável `HY_B` |
| `active-layer_4` |  | String |  | NO4_Active |  |  | só edição |
| `inactive-layer_4` |  | String |  | NO4_Inactive |  |  | só edição |
| `active-layer_2` |  | String |  | NO2_Active |  |  | só edição |
| `inactive-layer_2` |  | String |  | NO2_Inactive |  |  | só edição |

- Saídas: `mode_4` DigitalState A (diagrama 0); `mode_2` DigitalState B (diagrama 1).

### Termostato `ET.Switch.ThermalBreakSwitch`

- nome em inglês: Thermal switch; domínios: elétrico.
- Símbolos da biblioteca: Termostato (Electrical engineering/Electronics / Automotive technology / Switches and contacts / Special switches).
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `T_env` | Temperatura ambiente | Real | °C / K | 22 | -40 | 140 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `T_e` |
| `T_0` | Temperatura de desarme | Real | °C / K | 40 | -40 | 140 | variável `T_0` |
| `hyst` | Histerese | Real | °C / K | 0 | 0 | 20 | variável `hyst` |

- Saídas: `mode` Estado (diagrama 1); `showScale`; `PIC_x_a`; `PIC_x_th`.
- Som ao mudar `mode`: switch.wav, switch.wav.

### Termostato `ET.Switch.ThermalMakeSwitch`

- nome em inglês: Thermal switch; domínios: elétrico.
- Símbolos da biblioteca: Termostato (Electrical engineering/Electronics / Automotive technology / Switches and contacts / Special switches).
- Conectores: `A` (rótulo 1), `B` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `T_env` | Temperatura ambiente | Real | °C / K | 22 | -40 | 140 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `T_e` |
| `T_0` | Temperatura de desarme | Real | °C / K | 40 | -40 | 140 | variável `T_0` |
| `hyst` | Histerese | Real | °C / K | 0 | 0 | 20 | variável `hyst` |

- Saídas: `mode` Estado (diagrama 1); `showScale`; `PIC_x_a`; `PIC_x_th`.
- Som ao mudar `mode`: switch.wav, switch.wav.

### Termostato, 2 estágios `ET.Switch.ThermalSwitch2Stages`

- nome em inglês: Thermal switch, 2 stages; domínios: elétrico.
- Símbolos da biblioteca: Termostato, 2 estágios (Electrical engineering/Electronics / Automotive technology / Switches and contacts / Special switches).
- Conectores: `C1` (rótulo 1), `C2` (rótulo 2), `C3` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `T_env` | Temperatura ambiente | Real | °C / K | 22 | -40 | 140 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `T_e` |
| `T_01` | Temperatura de desarme | Real | °C / K | 60 | -40 | 140 | variável `T_01` |
| `hyst1` | Histerese | Real | °C / K | 0 | 0 | 20 | variável `hyst1` |
| `T_02` | Temperatura de desarme | Real | °C / K | 100 | -40 | 140 | variável `T_02` |
| `hyst2` | Histerese | Real | °C / K | 0 | 0 | 20 | variável `hyst2` |

- Saídas: `mode1` DigitalState 1 (diagrama 1); `mode2` DigitalState 2 (diagrama 2); `showScale`; `PIC_x_a`; `PIC_x_th1`; `PIC_x_th2`.
- Som ao mudar `mode1`: switch.wav, switch.wav.
- Som ao mudar `mode2`: switch.wav.

## Grupo de classes `Digital` (70 classes)

### AND `Digital.Electric_IO.AND`

- domínios: elétrico.
- Símbolos da biblioteca: AND (Digital technology / Digital components with electrical signals / Basic symbols).
- Conectores: `I0` (rótulo 1), `I1` (rótulo 2), `Q` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `color` |  | Integer |  | 65280 |  |  |  |
| `v_in_lo` | VoltageLevel (lo) | Real | V / V | 0.8 | 0.1 | 24 | variável `V_in_lo` |
| `v_in_hi` | VoltageLevel (hi) | Real | V / V | 2 | 0.1 | 24 | variável `V_in_hi` |
| `v_out_lo` | VoltageLevel (lo) | Real | V / V | 0 | 0 | 24 | variável `V_out_lo` |
| `v_out_hi` | VoltageLevel (hi) | Real | V / V | 5 | 0.1 | 24 | variável `V_out_hi` |
| `R_out` | Resistência | Real | Ohm / Ohm | 60 | 0.1 | 1000 | variável `R_out` |

### AND `Digital.Electric_IO.AND_3IN`

- domínios: elétrico.
- Símbolos da biblioteca: AND (Digital technology / Digital components with electrical signals / Basic symbols).
- Conectores: `I0` (rótulo 1), `I1` (rótulo 2), `I2` (rótulo 3), `Q` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `color` |  | Integer |  | 65280 |  |  |  |
| `v_in_lo` | VoltageLevel (lo) | Real | V / V | 0.8 | 0.1 | 24 | variável `V_in_lo` |
| `v_in_hi` | VoltageLevel (hi) | Real | V / V | 2 | 0.1 | 24 | variável `V_in_hi` |
| `v_out_lo` | VoltageLevel (lo) | Real | V / V | 0 | 0 | 24 | variável `V_out_lo` |
| `v_out_hi` | VoltageLevel (hi) | Real | V / V | 5 | 0.1 | 24 | variável `V_out_hi` |
| `R_out` | Resistência | Real | Ohm / Ohm | 60 | 0.1 | 1000 | variável `R_out` |

### AND `Digital.Electric_IO.AND_4IN`

- domínios: elétrico.
- Símbolos da biblioteca: AND (Digital technology / Digital components with electrical signals / Basic symbols).
- Conectores: `I0` (rótulo 1), `I1` (rótulo 2), `I2` (rótulo 3), `I3` (rótulo 4), `Q` (rótulo 5).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `color` |  | Integer |  | 65280 |  |  |  |
| `v_in_lo` | VoltageLevel (lo) | Real | V / V | 0.8 | 0.1 | 24 | variável `V_in_lo` |
| `v_in_hi` | VoltageLevel (hi) | Real | V / V | 2 | 0.1 | 24 | variável `V_in_hi` |
| `v_out_lo` | VoltageLevel (lo) | Real | V / V | 0 | 0 | 24 | variável `V_out_lo` |
| `v_out_hi` | VoltageLevel (hi) | Real | V / V | 5 | 0.1 | 24 | variável `V_out_hi` |
| `R_out` | Resistência | Real | Ohm / Ohm | 60 | 0.1 | 1000 | variável `R_out` |

### Somador completo 4bits `Digital.Electric_IO.BinaryFullAdder_4Bit`

- nome em inglês: 4-bit full adder; domínios: elétrico.
- Símbolos da biblioteca: Somador completo 4bits (Digital technology / Digital components with electrical signals / Miscellaneous).
- Conectores: `CI` (rótulo 1), `CO` (rótulo 2), `P0` (rótulo 3), `P1` (rótulo 4), `P2` (rótulo 5), `P3` (rótulo 6), `Q0` (rótulo 7), `Q1` (rótulo 8), `Q2` (rótulo 9), `Q3` (rótulo 10), `S0` (rótulo 11), `S1` (rótulo 12), `S2` (rótulo 13), `S3` (rótulo 14).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `v_in_lo` | VoltageLevel (lo) | Real | V / V | 0.8 | 0.1 | 24 | variável `V_in_lo` |
| `v_in_hi` | VoltageLevel (hi) | Real | V / V | 2 | 0.1 | 24 | variável `V_in_hi` |
| `v_out_lo` | VoltageLevel (lo) | Real | V / V | 0 | 0 | 24 | variável `V_out_lo` |
| `v_out_hi` | VoltageLevel (hi) | Real | V / V | 5 | 0.1 | 24 | variável `V_out_hi` |
| `R_out` | Resistência | Real | Ohm / Ohm | 35 | 0.1 | 1000 | variável `R_out` |

### Contador 4 bits `Digital.Electric_IO.CTR4`

- nome em inglês: 4-bit counter; domínios: elétrico.
- Símbolos da biblioteca: Contador 4 bits (Digital technology / Digital components with electrical signals / Miscellaneous).
- Conectores: `C` (rótulo 1), `I` (rótulo 2), `Q0` (rótulo 3), `Q1` (rótulo 4), `Q2` (rótulo 5), `Q3` (rótulo 6).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `color` |  | Integer |  | 65280 |  |  |  |
| `v_in_lo` | VoltageLevel (lo) | Real | V / V | 0.8 | 0.1 | 24 | variável `V_in_lo` |
| `v_in_hi` | VoltageLevel (hi) | Real | V / V | 2 | 0.1 | 24 | variável `V_in_hi` |
| `v_out_lo` | VoltageLevel (lo) | Real | V / V | 0 | 0 | 24 | variável `V_out_lo` |
| `v_out_hi` | VoltageLevel (hi) | Real | V / V | 5 | 0.1 | 24 | variável `V_out_hi` |
| `R_out` | Resistência | Real | Ohm / Ohm | 30 | 0.1 | 1000 | variável `R_out` |

### Flip-flop D `Digital.Electric_IO.D_Flipflop`

- nome em inglês: D flip-flop; domínios: elétrico.
- Símbolos da biblioteca: Flip-flop D (Digital technology / Digital components with electrical signals / Flip-flops).
- Conectores: `D` (rótulo 1), `C` (rótulo 2), `Q1` (rótulo 3), `Q2` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `v_in_lo` | VoltageLevel (lo) | Real | V / V | 0.8 | 0.1 | 24 | variável `V_in_lo` |
| `v_in_hi` | VoltageLevel (hi) | Real | V / V | 2 | 0.1 | 24 | variável `V_in_hi` |
| `v_out_lo` | VoltageLevel (lo) | Real | V / V | 0 | 0 | 24 | variável `V_out_lo` |
| `v_out_hi` | VoltageLevel (hi) | Real | V / V | 5 | 0.1 | 24 | variável `V_out_hi` |
| `R_out` | Resistência | Real | Ohm / Ohm | 50 | 0.1 | 1000 | variável `R_out` |
| `Q1_start_value` |  | Integer |  | 0 | 0 | 1 |  |

### Flip-flop D, edge triggered `Digital.Electric_IO.D_Flipflop_edgeTriggered`

- nome em inglês: D flip-flop, edge triggered; domínios: elétrico.
- Símbolos da biblioteca: Flip-flop D, edge triggered (Digital technology / Digital components with electrical signals / Flip-flops).
- Conectores: `D` (rótulo 1), `C` (rótulo 2), `Q1` (rótulo 3), `Q2` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `v_in_lo` | VoltageLevel (lo) | Real | V / V | 0.8 | 0.1 | 24 | variável `V_in_lo` |
| `v_in_hi` | VoltageLevel (hi) | Real | V / V | 2 | 0.1 | 24 | variável `V_in_hi` |
| `v_out_lo` | VoltageLevel (lo) | Real | V / V | 0 | 0 | 24 | variável `V_out_lo` |
| `v_out_hi` | VoltageLevel (hi) | Real | V / V | 5 | 0.1 | 24 | variável `V_out_hi` |
| `R_out` | Resistência | Real | Ohm / Ohm | 50 | 0.1 | 1000 | variável `R_out` |
| `Q1_start_value` |  | Integer |  | 0 | 0 | 1 |  |

### Flip-flop D com entradas Set e CLR `Digital.Electric_IO.D_Flipflop_invCLR_SET`

- nome em inglês: D flip-flop with SET and CLR inputs; domínios: elétrico.
- Símbolos da biblioteca: Flip-flop D com entradas Set e CLR (Digital technology / Digital components with electrical signals / Flip-flops).
- Conectores: `D` (rótulo 1), `C` (rótulo 2), `CLR` (rótulo 3), `SET` (rótulo 4), `Q1` (rótulo 5), `Q2` (rótulo 6).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `v_in_lo` | VoltageLevel (lo) | Real | V / V | 0.8 | 0.1 | 24 | variável `V_in_lo` |
| `v_in_hi` | VoltageLevel (hi) | Real | V / V | 2 | 0.1 | 24 | variável `V_in_hi` |
| `v_out_lo` | VoltageLevel (lo) | Real | V / V | 0 | 0 | 24 | variável `V_out_lo` |
| `v_out_hi` | VoltageLevel (hi) | Real | V / V | 5 | 0.1 | 24 | variável `V_out_hi` |
| `R_out` | Resistência | Real | Ohm / Ohm | 50 | 0.1 | 1000 | variável `R_out` |
| `Q1_start_value` |  | Integer |  | 0 | 0 | 1 |  |

### Flip-flop D com entrada CLR `Digital.Electric_IO.D_Flipflop_with_CLR`

- nome em inglês: D flip-flop with CLR input; domínios: elétrico.
- Símbolos da biblioteca: Flip-flop D com entrada CLR (Digital technology / Digital components with electrical signals / Flip-flops).
- Conectores: `D` (rótulo 1), `C` (rótulo 2), `CLR` (rótulo 3), `Q1` (rótulo 4), `Q2` (rótulo 5).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `v_in_lo` | VoltageLevel (lo) | Real | V / V | 0.8 | 0.1 | 24 | variável `V_in_lo` |
| `v_in_hi` | VoltageLevel (hi) | Real | V / V | 2 | 0.1 | 24 | variável `V_in_hi` |
| `v_out_lo` | VoltageLevel (lo) | Real | V / V | 0 | 0 | 24 | variável `V_out_lo` |
| `v_out_hi` | VoltageLevel (hi) | Real | V / V | 5 | 0.1 | 24 | variável `V_out_hi` |
| `R_out` | Resistência | Real | Ohm / Ohm | 50 | 0.1 | 1000 | variável `R_out` |
| `Q1_start_value` |  | Integer |  | 0 | 0 | 1 |  |

### Somador completo `Digital.Electric_IO.FullAdder`

- nome em inglês: Full adder; domínios: elétrico.
- Símbolos da biblioteca: Somador completo (Digital technology / Digital components with electrical signals / Miscellaneous).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `CI` (rótulo 3), `S` (rótulo 4), `CO` (rótulo 5).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `v_in_lo` | VoltageLevel (lo) | Real | V / V | 0.8 | 0.1 | 24 | variável `V_in_lo` |
| `v_in_hi` | VoltageLevel (hi) | Real | V / V | 2 | 0.1 | 24 | variável `V_in_hi` |
| `v_out_lo` | VoltageLevel (lo) | Real | V / V | 0 | 0 | 24 | variável `V_out_lo` |
| `v_out_hi` | VoltageLevel (hi) | Real | V / V | 5 | 0.1 | 24 | variável `V_out_hi` |
| `R_out` | Resistência | Real | Ohm / Ohm | 50 | 0.1 | 1000 | variável `R_out` |

### Somador parcial `Digital.Electric_IO.HalfAdder`

- nome em inglês: Half adder; domínios: elétrico.
- Símbolos da biblioteca: Somador parcial (Digital technology / Digital components with electrical signals / Miscellaneous).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `S` (rótulo 3), `C` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `v_in_lo` | VoltageLevel (lo) | Real | V / V | 0.8 | 0.1 | 24 | variável `V_in_lo` |
| `v_in_hi` | VoltageLevel (hi) | Real | V / V | 2 | 0.1 | 24 | variável `V_in_hi` |
| `v_out_lo` | VoltageLevel (lo) | Real | V / V | 0 | 0 | 24 | variável `V_out_lo` |
| `v_out_hi` | VoltageLevel (hi) | Real | V / V | 5 | 0.1 | 24 | variável `V_out_hi` |
| `R_out` | Resistência | Real | Ohm / Ohm | 50 | 0.1 | 1000 | variável `R_out` |

### Chave Hexadecimal `Digital.Electric_IO.HEX_switch`

- nome em inglês: Hex switch; domínios: elétrico.
- Símbolos da biblioteca: Chave Hexadecimal (Digital technology / Digital components with electrical signals / Miscellaneous).
- Conectores: `Q0` (rótulo 1), `Q1` (rótulo 2), `Q2` (rótulo 3), `Q3` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `byte` | HexadecimalValue (0..F) | HexValue |  | 0 |  |  | parâmetro de simulação; entrada externa |
| `v_out_lo` | VoltageLevel (lo) | Real | V / V | 0 | 0 | 24 | variável `V_out_lo` |
| `v_out_hi` | VoltageLevel (hi) | Real | V / V | 5 | 0.1 | 24 | variável `V_out_hi` |
| `R_out` | Resistência | Real | Ohm / Ohm | 1 | 0.1 | 1000 | variável `R_out` |

### Flip-flop JK com entradas SET e RESET, edge triggered `Digital.Electric_IO.IC06_74HC109`

- nome em inglês: JK flip-flop with SET and RESET inputs, edge triggered; domínios: elétrico.
- Símbolos da biblioteca: Flip-flop JK com entradas SET e RESET, edge triggered (Digital technology / Digital components with electrical signals / Flip-flops).
- Conectores: `J` (rótulo 1), `C` (rótulo 2), `K` (rótulo 3), `R` (rótulo 4), `S` (rótulo 5), `Q` (rótulo 6), `QINV` (rótulo 7).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `color` |  | Integer |  | 65280 |  |  |  |
| `v_in_lo` | VoltageLevel (lo) | Real | V / V | 0.8 | 0.1 | 24 | variável `V_in_lo` |
| `v_in_hi` | VoltageLevel (hi) | Real | V / V | 2 | 0.1 | 24 | variável `V_in_hi` |
| `v_out_lo` | VoltageLevel (lo) | Real | V / V | 0 | 0 | 24 | variável `V_out_lo` |
| `v_out_hi` | VoltageLevel (hi) | Real | V / V | 5 | 0.1 | 24 | variável `V_out_hi` |
| `R_out` | Resistência | Real | Ohm / Ohm | 55 | 0.1 | 1000 | variável `R_out` |

### Flip-flop D com entrada SET e RESET, edge triggered `Digital.Electric_IO.IC06_74HC74`

- nome em inglês: D flip-flop with SET and RESET inputs, edge triggered; domínios: elétrico.
- Símbolos da biblioteca: Flip-flop D com entrada SET e RESET, edge triggered (Digital technology / Digital components with electrical signals / Flip-flops).
- Conectores: `S` (rótulo 1), `C` (rótulo 2), `D` (rótulo 3), `R` (rótulo 4), `Q` (rótulo 5), `QINV` (rótulo 6).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `color` |  | Integer |  | 65280 |  |  |  |
| `v_in_lo` | VoltageLevel (lo) | Real | V / V | 0.8 | 0.1 | 24 | variável `V_in_lo` |
| `v_in_hi` | VoltageLevel (hi) | Real | V / V | 2 | 0.1 | 24 | variável `V_in_hi` |
| `v_out_lo` | VoltageLevel (lo) | Real | V / V | 0 | 0 | 24 | variável `V_out_lo` |
| `v_out_hi` | VoltageLevel (hi) | Real | V / V | 5 | 0.1 | 24 | variável `V_out_hi` |
| `R_out` | Resistência | Real | Ohm / Ohm | 50 | 0.1 | 1000 | variável `R_out` |

### Inversora (NOT) `Digital.Electric_IO.Inverter`

- nome em inglês: Inverter (NOT); domínios: elétrico.
- Símbolos da biblioteca: Inversora (NOT) (Digital technology / Digital components with electrical signals / Basic symbols).
- Conectores: `I` (rótulo 1), `Q` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `color` |  | Integer |  | 65280 |  |  |  |
| `v_in_lo` | VoltageLevel (lo) | Real | V / V | 0.8 | 0.1 | 24 | variável `V_in_lo` |
| `v_in_hi` | VoltageLevel (hi) | Real | V / V | 2 | 0.1 | 24 | variável `V_in_hi` |
| `v_out_lo` | VoltageLevel (lo) | Real | V / V | 0 | 0 | 24 | variável `V_out_lo` |
| `v_out_hi` | VoltageLevel (hi) | Real | V / V | 5 | 0.1 | 24 | variável `V_out_hi` |
| `R_out` | Resistência | Real | Ohm / Ohm | 45 | 0.1 | 1000 | avançado; variável `R_out` |
| `T_var` |  | Real |  | 0 | -25 | 25 |  |

### Flip-flop JK, edge triggered `Digital.Electric_IO.JK_Flipflop`

- nome em inglês: JK flip-flop, edge triggered; domínios: elétrico.
- Símbolos da biblioteca: Flip-flop JK, edge triggered (Digital technology / Digital components with electrical signals / Flip-flops).
- Conectores: `J` (rótulo 1), `K` (rótulo 2), `C` (rótulo 3), `Q1` (rótulo 4), `Q2` (rótulo 5).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `v_in_lo` | VoltageLevel (lo) | Real | V / V | 0.8 | 0.1 | 24 | variável `V_in_lo` |
| `v_in_hi` | VoltageLevel (hi) | Real | V / V | 2 | 0.1 | 24 | variável `V_in_hi` |
| `v_out_lo` | VoltageLevel (lo) | Real | V / V | 0 | 0 | 24 | variável `V_out_lo` |
| `v_out_hi` | VoltageLevel (hi) | Real | V / V | 5 | 0.1 | 24 | variável `V_out_hi` |
| `R_out` | Resistência | Real | Ohm / Ohm | 50 | 0.1 | 1000 | variável `R_out` |
| `Q1_start_value` |  | Integer |  | 0 | 0 | 1 |  |

### Flip-flop JK, edge triggered, K invertido `Digital.Electric_IO.JK_Flipflop_invK`

- nome em inglês: JK flip-flop, edge triggered, K inverted; domínios: elétrico.
- Símbolos da biblioteca: Flip-flop JK, edge triggered, K invertido (Digital technology / Digital components with electrical signals / Flip-flops).
- Conectores: `J` (rótulo 1), `K` (rótulo 2), `C` (rótulo 3), `Q1` (rótulo 4), `Q2` (rótulo 5).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `v_in_lo` | VoltageLevel (lo) | Real | V / V | 0.8 | 0.1 | 24 | variável `V_in_lo` |
| `v_in_hi` | VoltageLevel (hi) | Real | V / V | 2 | 0.1 | 24 | variável `V_in_hi` |
| `v_out_lo` | VoltageLevel (lo) | Real | V / V | 0 | 0 | 24 | variável `V_out_lo` |
| `v_out_hi` | VoltageLevel (hi) | Real | V / V | 5 | 0.1 | 24 | variável `V_out_hi` |
| `R_out` | Resistência | Real | Ohm / Ohm | 50 | 0.1 | 1000 | variável `R_out` |
| `Q1_start_value` |  | Integer |  | 0 | 0 | 1 |  |

### Flip-flop JK MS `Digital.Electric_IO.JK_MS_Flipflop`

- nome em inglês: JK MS flip-flop; domínios: elétrico.
- Símbolos da biblioteca: Flip-flop JK MS (Digital technology / Digital components with electrical signals / Flip-flops).
- Conectores: `J` (rótulo 1), `K` (rótulo 2), `C` (rótulo 3), `Q1` (rótulo 4), `Q2` (rótulo 5).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `v_in_lo` | VoltageLevel (lo) | Real | V / V | 0.8 | 0.1 | 24 | variável `V_in_lo` |
| `v_in_hi` | VoltageLevel (hi) | Real | V / V | 2 | 0.1 | 24 | variável `V_in_hi` |
| `v_out_lo` | VoltageLevel (lo) | Real | V / V | 0 | 0 | 24 | variável `V_out_lo` |
| `v_out_hi` | VoltageLevel (hi) | Real | V / V | 5 | 0.1 | 24 | variável `V_out_hi` |
| `R_out` | Resistência | Real | Ohm / Ohm | 50 | 0.1 | 1000 | variável `R_out` |
| `Q1_start_value` |  | Integer |  | 0 | 0 | 1 |  |

### Monoflop com trigger de subida `Digital.Electric_IO.Monoflop`

- nome em inglês: Positive edge-triggered monoflop; domínios: elétrico.
- Símbolos da biblioteca: Monoflop com trigger de subida (Digital technology / Digital components with electrical signals / Flip-flops).
- Conectores: `I` (rótulo 1), `Q1` (rótulo 2), `Q2` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `v_in_lo` | VoltageLevel (lo) | Real | V / V | 0.8 | 0.1 | 24 | variável `V_in_lo` |
| `v_in_hi` | VoltageLevel (hi) | Real | V / V | 2 | 0.1 | 24 | variável `V_in_hi` |
| `v_out_lo` | VoltageLevel (lo) | Real | V / V | 0 | 0 | 24 | variável `V_out_lo` |
| `v_out_hi` | VoltageLevel (hi) | Real | V / V | 5 | 0.1 | 24 | variável `V_out_hi` |
| `R_out` | Resistência | Real | Ohm / Ohm | 50 | 0.1 | 1000 | variável `R_out` |
| `delayTime` | Tempo de retardo | Real | ms / s | 10 | 0.001 | 10000 | variável `T` |
| `retriggerable` | Rearmavel | Boolean |  | false |  |  | variável `R` |

### Monoflop com trigger de descida `Digital.Electric_IO.MonoflopInvertedInput`

- nome em inglês: Negative edge-triggered monoflop; domínios: elétrico.
- Símbolos da biblioteca: Monoflop com trigger de descida (Digital technology / Digital components with electrical signals / Flip-flops).
- Conectores: `I` (rótulo 1), `Q1` (rótulo 2), `Q2` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `v_in_lo` | VoltageLevel (lo) | Real | V / V | 0.8 | 0.1 | 24 | variável `V_in_lo` |
| `v_in_hi` | VoltageLevel (hi) | Real | V / V | 2 | 0.1 | 24 | variável `V_in_hi` |
| `v_out_lo` | VoltageLevel (lo) | Real | V / V | 0 | 0 | 24 | variável `V_out_lo` |
| `v_out_hi` | VoltageLevel (hi) | Real | V / V | 5 | 0.1 | 24 | variável `V_out_hi` |
| `R_out` | Resistência | Real | Ohm / Ohm | 50 | 0.1 | 1000 | variável `R_out` |
| `delayTime` | Tempo de retardo | Real | ms / s | 10 | 0.001 | 10000 | variável `T` |
| `retriggerable` | Rearmavel | Boolean |  | false |  |  | variável `R` |

### NAND `Digital.Electric_IO.NAND`

- domínios: elétrico.
- Símbolos da biblioteca: NAND (Digital technology / Digital components with electrical signals / Basic symbols).
- Conectores: `I0` (rótulo 1), `I1` (rótulo 2), `Q` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `color` |  | Integer |  | 65280 |  |  |  |
| `v_in_lo` | VoltageLevel (lo) | Real | V / V | 0.8 | 0.1 | 24 | variável `V_in_lo` |
| `v_in_hi` | VoltageLevel (hi) | Real | V / V | 2 | 0.1 | 24 | variável `V_in_hi` |
| `v_out_lo` | VoltageLevel (lo) | Real | V / V | 0 | 0 | 24 | variável `V_out_lo` |
| `v_out_hi` | VoltageLevel (hi) | Real | V / V | 5 | 0.1 | 24 | variável `V_out_hi` |
| `R_out` | Resistência | Real | Ohm / Ohm | 40 | 0.1 | 1000 | variável `R_out` |
| `T_var` |  | Real |  | 0 | -25 | 25 |  |

### NOR `Digital.Electric_IO.NOR`

- domínios: elétrico.
- Símbolos da biblioteca: NOR (Digital technology / Digital components with electrical signals / Basic symbols).
- Conectores: `I0` (rótulo 1), `I1` (rótulo 2), `Q` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `color` |  | Integer |  | 65280 |  |  |  |
| `v_in_lo` | VoltageLevel (lo) | Real | V / V | 0.8 | 0.1 | 24 | variável `V_in_lo` |
| `v_in_hi` | VoltageLevel (hi) | Real | V / V | 2 | 0.1 | 24 | variável `V_in_hi` |
| `v_out_lo` | VoltageLevel (lo) | Real | V / V | 0 | 0 | 24 | variável `V_out_lo` |
| `v_out_hi` | VoltageLevel (hi) | Real | V / V | 5 | 0.1 | 24 | variável `V_out_hi` |
| `R_out` | Resistência | Real | Ohm / Ohm | 45 | 0.1 | 1000 | variável `R_out` |
| `T_var` |  | Real |  | 0 | -25 | 25 |  |

### OR `Digital.Electric_IO.OR`

- domínios: elétrico.
- Símbolos da biblioteca: OR (Digital technology / Digital components with electrical signals / Basic symbols).
- Conectores: `I0` (rótulo 1), `I1` (rótulo 2), `Q` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `color` |  | Integer |  | 65280 |  |  |  |
| `v_in_lo` | VoltageLevel (lo) | Real | V / V | 0.8 | 0.1 | 24 | variável `V_in_lo` |
| `v_in_hi` | VoltageLevel (hi) | Real | V / V | 2 | 0.1 | 24 | variável `V_in_hi` |
| `v_out_lo` | VoltageLevel (lo) | Real | V / V | 0 | 0 | 24 | variável `V_out_lo` |
| `v_out_hi` | VoltageLevel (hi) | Real | V / V | 5 | 0.1 | 24 | variável `V_out_hi` |
| `R_out` | Resistência | Real | Ohm / Ohm | 45 | 0.1 | 1000 | variável `R_out` |

### OR `Digital.Electric_IO.OR_3IN`

- domínios: elétrico.
- Símbolos da biblioteca: OR (Digital technology / Digital components with electrical signals / Basic symbols).
- Conectores: `I0` (rótulo 1), `I1` (rótulo 2), `I2` (rótulo 3), `Q` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `color` |  | Integer |  | 65280 |  |  |  |
| `v_in_lo` | VoltageLevel (lo) | Real | V / V | 0.8 | 0.1 | 24 | variável `V_in_lo` |
| `v_in_hi` | VoltageLevel (hi) | Real | V / V | 2 | 0.1 | 24 | variável `V_in_hi` |
| `v_out_lo` | VoltageLevel (lo) | Real | V / V | 0 | 0 | 24 | variável `V_out_lo` |
| `v_out_hi` | VoltageLevel (hi) | Real | V / V | 5 | 0.1 | 24 | variável `V_out_hi` |
| `R_out` | Resistência | Real | Ohm / Ohm | 45 | 0.1 | 1000 | variável `R_out` |

### OR `Digital.Electric_IO.OR_4IN`

- domínios: elétrico.
- Símbolos da biblioteca: OR (Digital technology / Digital components with electrical signals / Basic symbols).
- Conectores: `I0` (rótulo 1), `I1` (rótulo 2), `I2` (rótulo 3), `I3` (rótulo 4), `Q` (rótulo 5).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `color` |  | Integer |  | 65280 |  |  |  |
| `v_in_lo` | VoltageLevel (lo) | Real | V / V | 0.8 | 0.1 | 24 | variável `V_in_lo` |
| `v_in_hi` | VoltageLevel (hi) | Real | V / V | 2 | 0.1 | 24 | variável `V_in_hi` |
| `v_out_lo` | VoltageLevel (lo) | Real | V / V | 0 | 0 | 24 | variável `V_out_lo` |
| `v_out_hi` | VoltageLevel (hi) | Real | V / V | 5 | 0.1 | 24 | variável `V_out_hi` |
| `R_out` | Resistência | Real | Ohm / Ohm | 45 | 0.1 | 1000 | variável `R_out` |

### Flip-flop RS `Digital.Electric_IO.RS_Flipflop`

- nome em inglês: RS flip-flop; domínios: elétrico.
- Símbolos da biblioteca: Flip-flop RS (Digital technology / Digital components with electrical signals / Flip-flops).
- Conectores: `S` (rótulo 1), `R` (rótulo 2), `Q1` (rótulo 3), `Q2` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `v_in_lo` | VoltageLevel (lo) | Real | V / V | 0.8 | 0.1 | 24 | variável `V_in_lo` |
| `v_in_hi` | VoltageLevel (hi) | Real | V / V | 2 | 0.1 | 24 | variável `V_in_hi` |
| `v_out_lo` | VoltageLevel (lo) | Real | V / V | 0 | 0 | 24 | variável `V_out_lo` |
| `v_out_hi` | VoltageLevel (hi) | Real | V / V | 5 | 0.1 | 24 | variável `V_out_hi` |
| `R_out` | Resistência | Real | Ohm / Ohm | 50 | 0.1 | 1000 | variável `R_out` |
| `Q1_start_value` |  | Integer |  | 0 | 0 | 1 |  |

### Flip-flop RS com entradas invertidas `Digital.Electric_IO.RS_FlipflopWithInvertedInputs`

- nome em inglês: RS flip-flop with inverted inputs; domínios: elétrico.
- Símbolos da biblioteca: Flip-flop RS com entradas invertidas (Digital technology / Digital components with electrical signals / Flip-flops).
- Conectores: `S` (rótulo 1), `R` (rótulo 2), `Q1` (rótulo 3), `Q2` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `v_in_lo` | VoltageLevel (lo) | Real | V / V | 0.8 | 0.1 | 24 | variável `V_in_lo` |
| `v_in_hi` | VoltageLevel (hi) | Real | V / V | 2 | 0.1 | 24 | variável `V_in_hi` |
| `v_out_lo` | VoltageLevel (lo) | Real | V / V | 0 | 0 | 24 | variável `V_out_lo` |
| `v_out_hi` | VoltageLevel (hi) | Real | V / V | 5 | 0.1 | 24 | variável `V_out_hi` |
| `R_out` | Resistência | Real | Ohm / Ohm | 50 | 0.1 | 1000 | variável `R_out` |
| `Q1_start_value` |  | Integer |  | 0 | 0 | 1 |  |

### Inverter / Schmitt trigger `Digital.Electric_IO.SchmittTriggerInverting`

- domínios: elétrico.
- Símbolos da biblioteca: Inverter / Schmitt trigger (Digital technology / Digital components with electrical signals / Basic symbols).
- Conectores: `I` (rótulo 1), `Q` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `color` |  | Integer |  | 65280 |  |  |  |
| `v_in_lo` | VoltageLevel (lo) | Real | V / V | 2.1 | 0.1 | 24 | variável `V_in_lo` |
| `v_in_hi` | VoltageLevel (hi) | Real | V / V | 2.4 | 0.1 | 24 | variável `V_in_hi` |
| `v_out_lo` | VoltageLevel (lo) | Real | V / V | 0 | 0 | 24 | variável `V_out_lo` |
| `v_out_hi` | VoltageLevel (hi) | Real | V / V | 5 | 0.1 | 24 | variável `V_out_hi` |
| `R_out` | Resistência | Real | Ohm / Ohm | 45 | 0.1 | 1000 | variável `R_out` |
| `T_var` |  | Real |  | 0 | -25 | 25 |  |

### Display de 7 segmentos `Digital.Electric_IO.SevenSegmentDisplay`

- nome em inglês: 7-segment display; domínios: elétrico.
- Símbolos da biblioteca: Display de 7 segmentos (Digital technology / Digital components with electrical signals / Miscellaneous).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `C` (rótulo 3), `D` (rótulo 4), `E` (rótulo 5), `F` (rótulo 6), `G` (rótulo 7), `DP` (rótulo 8), `BCD` (rótulo 9), `SEG` (rótulo 10).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `sig_color` | Cor do sinal | Integer |  | 65280 |  |  | variável `color` |
| `v_in_lo` | VoltageLevel (lo) | Real | V / V | 0.8 | 0.1 | 24 | variável `V_in_lo` |
| `v_in_hi` | VoltageLevel (hi) | Real | V / V | 2 | 0.1 | 24 | variável `V_in_hi` |

- Saídas: `a`; `b`; `c`; `d`; `e`; `f`; `g`; `dp`; `initP`.

### Display de 7 segmentos `Digital.Electric_IO.SevenSegmentDisplay5Pins`

- nome em inglês: 7-segment display; domínios: elétrico.
- Símbolos da biblioteca: Display de 7 segmentos (Digital technology / Digital components with electrical signals / Miscellaneous).
- Conectores: `I0` (rótulo 1), `I1` (rótulo 2), `I2` (rótulo 3), `I3` (rótulo 4), `BCD` (rótulo 5).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `sig_color` | Cor do sinal | Integer |  | 65280 |  |  | variável `color` |
| `v_in_lo` | VoltageLevel (lo) | Real | V / V | 0.8 | 0.1 | 24 | variável `V_in_lo` |
| `v_in_hi` | VoltageLevel (hi) | Real | V / V | 2 | 0.1 | 24 | variável `V_in_hi` |

- Saídas: `initP`; `a`; `b`; `c`; `d`; `e`; `f`; `g`.

### shift register de 8bits, paralelo-série `Digital.Electric_IO.ShiftRegister_PISO_8Bit`

- nome em inglês: 8-bit shift register, parallel-serial; domínios: elétrico.
- Símbolos da biblioteca: shift register de 8bits, paralelo-série (Digital technology / Digital components with electrical signals / Miscellaneous).
- Conectores: `I1` (rótulo 1), `I2` (rótulo 2), `I3` (rótulo 3), `I4` (rótulo 4), `I5` (rótulo 5), `I6` (rótulo 6), `I7` (rótulo 7), `M` (rótulo 8), `C` (rótulo 9), `Q7` (rótulo 10), `I0` (rótulo 11), `R` (rótulo 12).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `sig_color` | Cor do sinal | Integer |  | 65280 |  |  | variável `color` |
| `v_in_lo` | VoltageLevel (lo) | Real | V / V | 0.8 | 0.1 | 24 | variável `V_in_lo` |
| `v_in_hi` | VoltageLevel (hi) | Real | V / V | 2 | 0.1 | 24 | variável `V_in_hi` |
| `v_out_lo` | VoltageLevel (lo) | Real | V / V | 0 | 0 | 24 | variável `V_out_lo` |
| `v_out_hi` | VoltageLevel (hi) | Real | V / V | 5 | 0.1 | 24 | variável `V_out_hi` |
| `R_out` | Resistência | Real | Ohm / Ohm | 55 | 0.1 | 1000 | variável `R_out` |

- Saídas: `s0`; `s1`; `s2`; `s3`; `s4`; `s5`; `s6`; `s7`; `byte`.

### shift register de 8bits, série-paralelo `Digital.Electric_IO.ShiftRegister_SIPO_8Bit`

- nome em inglês: 8-bit shift register, serial-parallel; domínios: elétrico.
- Símbolos da biblioteca: shift register de 8bits, série-paralelo (Digital technology / Digital components with electrical signals / Miscellaneous).
- Conectores: `C` (rótulo 1), `R` (rótulo 2), `I0` (rótulo 3), `Q1` (rótulo 4), `Q2` (rótulo 5), `Q3` (rótulo 6), `Q4` (rótulo 7), `Q5` (rótulo 8), `Q6` (rótulo 9), `Q7` (rótulo 10), `Q0` (rótulo 11).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `sig_color` | Cor do sinal | Integer |  | 65280 |  |  | variável `color` |
| `v_in_lo` | VoltageLevel (lo) | Real | V / V | 0.8 | 0.1 | 24 | variável `V_in_lo` |
| `v_in_hi` | VoltageLevel (hi) | Real | V / V | 2 | 0.1 | 24 | variável `V_in_hi` |
| `v_out_lo` | VoltageLevel (lo) | Real | V / V | 0 | 0 | 24 | variável `V_out_lo` |
| `v_out_hi` | VoltageLevel (hi) | Real | V / V | 5 | 0.1 | 24 | variável `V_out_hi` |
| `R_out` | Resistência | Real | Ohm / Ohm | 45 | 0.1 | 1000 | variável `R_out` |

- Saídas: `s0`; `s1`; `s2`; `s3`; `s4`; `s5`; `s6`; `s7`; `byte`.

### Flip-flop RS síncrono `Digital.Electric_IO.Synchronous_RS_Flipflop`

- nome em inglês: Synchronous RS flip-flop; domínios: elétrico.
- Símbolos da biblioteca: Flip-flop RS síncrono (Digital technology / Digital components with electrical signals / Flip-flops).
- Conectores: `S` (rótulo 1), `R` (rótulo 2), `C` (rótulo 3), `Q1` (rótulo 4), `Q2` (rótulo 5).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `v_in_lo` | VoltageLevel (lo) | Real | V / V | 0.8 | 0.1 | 24 | variável `V_in_lo` |
| `v_in_hi` | VoltageLevel (hi) | Real | V / V | 2 | 0.1 | 24 | variável `V_in_hi` |
| `v_out_lo` | VoltageLevel (lo) | Real | V / V | 0 | 0 | 24 | variável `V_out_lo` |
| `v_out_hi` | VoltageLevel (hi) | Real | V / V | 5 | 0.1 | 24 | variável `V_out_hi` |
| `R_out` | Resistência | Real | Ohm / Ohm | 50 | 0.1 | 1000 | variável `R_out` |
| `Q1_start_value` |  | Integer |  | 0 | 0 | 1 |  |

### Flip-flop T `Digital.Electric_IO.T_Flipflop`

- nome em inglês: T flip-flop; domínios: elétrico.
- Símbolos da biblioteca: Flip-flop T (Digital technology / Digital components with electrical signals / Flip-flops).
- Conectores: `T` (rótulo 1), `Q1` (rótulo 2), `Q2` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `v_in_lo` | VoltageLevel (lo) | Real | V / V | 0.8 | 0.1 | 24 | variável `V_in_lo` |
| `v_in_hi` | VoltageLevel (hi) | Real | V / V | 2 | 0.1 | 24 | variável `V_in_hi` |
| `v_out_lo` | VoltageLevel (lo) | Real | V / V | 0 | 0 | 24 | variável `V_out_lo` |
| `v_out_hi` | VoltageLevel (hi) | Real | V / V | 5 | 0.1 | 24 | variável `V_out_hi` |
| `R_out` | Resistência | Real | Ohm / Ohm | 50 | 0.1 | 1000 | variável `R_out` |
| `Q1_start_value` |  | Integer |  | 0 | 0 | 1 |  |

### Flip-flop T com entrada RESET invertida `Digital.Electric_IO.T_Flipflop_withInvertedReset`

- nome em inglês: T flip-flop with inverted RESET input; domínios: elétrico.
- Símbolos da biblioteca: Flip-flop T com entrada RESET invertida (Digital technology / Digital components with electrical signals / Flip-flops).
- Conectores: `T` (rótulo 1), `SR` (rótulo 2), `Q1` (rótulo 3), `Q2` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `v_in_lo` | VoltageLevel (lo) | Real | V / V | 0.8 | 0.1 | 24 | variável `V_in_lo` |
| `v_in_hi` | VoltageLevel (hi) | Real | V / V | 2 | 0.1 | 24 | variável `V_in_hi` |
| `v_out_lo` | VoltageLevel (lo) | Real | V / V | 0 | 0 | 24 | variável `V_out_lo` |
| `v_out_hi` | VoltageLevel (hi) | Real | V / V | 5 | 0.1 | 24 | variável `V_out_hi` |
| `R_out` | Resistência | Real | Ohm / Ohm | 50 | 0.1 | 1000 | variável `R_out` |
| `Q1_start_value` |  | Integer |  | 0 | 0 | 1 |  |

### Flip-flop T com entrada SET invertida `Digital.Electric_IO.T_Flipflop_withInvertedSet`

- nome em inglês: T flip-flop with inverted SET input; domínios: elétrico.
- Símbolos da biblioteca: Flip-flop T com entrada SET invertida (Digital technology / Digital components with electrical signals / Flip-flops).
- Conectores: `T` (rótulo 1), `SR` (rótulo 2), `Q1` (rótulo 3), `Q2` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `v_in_lo` | VoltageLevel (lo) | Real | V / V | 0.8 | 0.1 | 24 | variável `V_in_lo` |
| `v_in_hi` | VoltageLevel (hi) | Real | V / V | 2 | 0.1 | 24 | variável `V_in_hi` |
| `v_out_lo` | VoltageLevel (lo) | Real | V / V | 0 | 0 | 24 | variável `V_out_lo` |
| `v_out_hi` | VoltageLevel (hi) | Real | V / V | 5 | 0.1 | 24 | variável `V_out_hi` |
| `R_out` | Resistência | Real | Ohm / Ohm | 50 | 0.1 | 1000 | variável `R_out` |
| `Q1_start_value` |  | Integer |  | 0 | 0 | 1 |  |

### Flip-flop T com entrada RESET `Digital.Electric_IO.T_Flipflop_withReset`

- nome em inglês: T flip-flop with RESET input; domínios: elétrico.
- Símbolos da biblioteca: Flip-flop T com entrada RESET (Digital technology / Digital components with electrical signals / Flip-flops).
- Conectores: `T` (rótulo 1), `SR` (rótulo 2), `Q1` (rótulo 3), `Q2` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `v_in_lo` | VoltageLevel (lo) | Real | V / V | 0.8 | 0.1 | 24 | variável `V_in_lo` |
| `v_in_hi` | VoltageLevel (hi) | Real | V / V | 2 | 0.1 | 24 | variável `V_in_hi` |
| `v_out_lo` | VoltageLevel (lo) | Real | V / V | 0 | 0 | 24 | variável `V_out_lo` |
| `v_out_hi` | VoltageLevel (hi) | Real | V / V | 5 | 0.1 | 24 | variável `V_out_hi` |
| `R_out` | Resistência | Real | Ohm / Ohm | 50 | 0.1 | 1000 | variável `R_out` |
| `Q1_start_value` |  | Integer |  | 0 | 0 | 1 |  |

### XOR `Digital.Electric_IO.XOR`

- domínios: elétrico.
- Símbolos da biblioteca: XOR (Digital technology / Digital components with electrical signals / Basic symbols).
- Conectores: `I0` (rótulo 1), `I1` (rótulo 2), `Q` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `color` |  | Integer |  | 65280 |  |  |  |
| `v_in_lo` | VoltageLevel (lo) | Real | V / V | 0.8 | 0.1 | 24 | variável `V_in_lo` |
| `v_in_hi` | VoltageLevel (hi) | Real | V / V | 2 | 0.1 | 24 | variável `V_in_hi` |
| `v_out_lo` | VoltageLevel (lo) | Real | V / V | 0 | 0 | 24 | variável `V_out_lo` |
| `v_out_hi` | VoltageLevel (hi) | Real | V / V | 5 | 0.1 | 24 | variável `V_out_hi` |
| `R_out` | Resistência | Real | Ohm / Ohm | 45 | 0.1 | 1000 | variável `R_out` |
| `T_var` |  | Real |  | 0 | -25 | 25 |  |

### AND `Digital.Logo.AndThreeInputs`

- domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: AND (Digital technology / Logic components).
- Conectores: `I1` (rótulo 1), `I2` (rótulo 2), `I3` (rótulo 3), `Q` (rótulo 4).

### AND com borda de subida `Digital.Logo.AndThreeInputsWithRamp`

- nome em inglês: AND with edge triggering; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: AND com borda de subida (Digital technology / Logic components).
- Conectores: `I1` (rótulo 1), `I2` (rótulo 2), `I3` (rótulo 3), `Q` (rótulo 4).

### Gerador de pulso assíncrono `Digital.Logo.AsynchronousImpulseGenerator`

- nome em inglês: Asynchronous pulse generator; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Gerador de pulso assíncrono (Digital technology / Logic components).
- Conectores: `I1` (rótulo 1), `I2` (rótulo 2), `Q` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `delayOn` | Tempo de impulso | Real | s / s | 3 | 0.01 | 100 | variável `TH` |
| `delayOff` | Tempo de pausa do impulso | Real | s / s | 1 | 0.01 | 100 | variável `TL` |

### Armazenamento `Digital.Logo.BufferD`

- nome em inglês: Buffer; domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: Armazenamento (Digital technology / Logic components).
- Conectores: `I` (rótulo 1), `Q` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `startValue` | Estado inicial = Alto | Boolean |  | false |  |  | parâmetro de simulação |

- Saídas: `Q_Value` Estado (diagrama 0).

### Relê de atraso na desativação `Digital.Logo.EdgeWipingRelay`

- nome em inglês: Edge-triggered wiping relay; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Relê de atraso na desativação (Digital technology / Logic components).
- Conectores: `I` (rótulo 1), `Q` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `delay` | Tempo de retardo | Real | s / s | 3 | 0 | 100 | variável `T` |

- Saídas: `switchingTimeRel` Tempo remanescente [s].

### Contator de Incremento e decremento `Digital.Logo.ForAndBackCounter`

- nome em inglês: Up and down counter; domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: Contator de Incremento e decremento (Digital technology / Logic components).
- Conectores: `I1` (rótulo 1), `I2` (rótulo 2), `I3` (rótulo 3), `Q` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `counterEnd` | Contador | Integer |  | 5 | 0 | 9999 | variável `n` |

- Saídas: `counter` Contador.

### Gerador de frequencia `Digital.Logo.FrequencySwitch`

- nome em inglês: Frequency trigger; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Gerador de frequencia (Digital technology / Logic components).
- Conectores: `I` (rótulo 1), `Q` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `TH` | Frequência de conexão | Real | Hz / Hz | 6 | 0.01 | 9999 | variável `On` |
| `TL` | Frequência de desconexão | Real | Hz / Hz | 2 | 0.01 | 9999 | variável `Off` |
| `gateTime` | Intervalo de tempo | Real | s / s | 5 | 0.001 | 100 | variável `G_T` |

### Nível Alto `Digital.Logo.Hi`

- nome em inglês: Hi Level; domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: Nível Alto (Digital technology / Logic components).

### Gerador de pulso simétrico `Digital.Logo.ImpulseGenerator`

- nome em inglês: Symmetric clock generator; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Gerador de pulso simétrico (Digital technology / Logic components).
- Conectores: `I` (rótulo 1), `Q` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `delay` | Tempo de impulso | Real | s / s | 0.5 | 0.0005 | 100 | parâmetro de simulação; controle deslizante em simulação; entrada externa; variável `T` |

### Relê de pulso `Digital.Logo.ImpulseRelay`

- nome em inglês: Pulse relay; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Relê de pulso (Digital technology / Logic components).
- Conectores: `I1` (rótulo 1), `I2` (rótulo 2), `Q` (rótulo 3).

### Nível Baixo `Digital.Logo.Lo`

- nome em inglês: Lo level; domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: Nível Baixo (Digital technology / Logic components).
- Conectores: `Q` (rótulo 1).

### Bloco Lógico `Digital.Logo.Logobox`

- nome em inglês: Logic module; domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: Bloco Lógico (Digital technology / Logic components).
- Conectores: `p` (rótulo 17), `n` (rótulo 18).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `R` |  | Real |  | 250 |  |  |  |

### Bloco Lógico `Digital.Logo.Logobox`

- nome em inglês: Logic module; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Bloco Lógico (Digital technology / Logic components).
- Conectores: `I0` (rótulo 1), `I1` (rótulo 2), `I2` (rótulo 3), `I3` (rótulo 4), `I4` (rótulo 5), `I5` (rótulo 6), `I6` (rótulo 7), `I7` (rótulo 8), `O0` (rótulo 9), `O1` (rótulo 10), `O2` (rótulo 11), `O3` (rótulo 12), `O4` (rótulo 13), `O5` (rótulo 14), `O6` (rótulo 15), `O7` (rótulo 16), `p` (rótulo 17), `n` (rótulo 18).

### Bloco Lógico `Digital.Logo.Logobox`

- nome em inglês: Logic module; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Bloco Lógico (Digital technology / Logic components).
- Conectores: `I0` (rótulo 1), `I1` (rótulo 2), `I2` (rótulo 3), `I3` (rótulo 4), `I4` (rótulo 5), `I5` (rótulo 6), `I6` (rótulo 7), `I7` (rótulo 8), `I8` (rótulo 9), `I9` (rótulo 10), `I10` (rótulo 11), `I11` (rótulo 12), `I12` (rótulo 13), `I13` (rótulo 14), `I14` (rótulo 15), `I15` (rótulo 16), `O0` (rótulo 17), `O1` (rótulo 18), `O2` (rótulo 19), `O3` (rótulo 20), `O4` (rótulo 21), `O5` (rótulo 22), `O6` (rótulo 23), `O7` (rótulo 24), `O8` (rótulo 25), `O9` (rótulo 26), `O10` (rótulo 17), `O11` (rótulo 18), `O12` (rótulo 29), `O13` (rótulo 30), `O14` (rótulo 31), `O15` (rótulo 32), `p` (rótulo 33), `n` (rótulo 34).

### Bloco Lógico `Digital.Logo.Logobox`

- nome em inglês: Logic module; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Bloco Lógico (Digital technology / Logic components).
- Conectores: `I0` (rótulo 1), `I1` (rótulo 2), `I2` (rótulo 3), `I3` (rótulo 4), `I4` (rótulo 5), `I5` (rótulo 6), `O0` (rótulo 7), `O1` (rótulo 8), `O2` (rótulo 9), `O3` (rótulo 10), `O4` (rótulo 11), `O5` (rótulo 12), `p` (rótulo 13), `n` (rótulo 14).

### NAND `Digital.Logo.NandThreeInputs`

- domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: NAND (Digital technology / Logic components).
- Conectores: `I1` (rótulo 1), `I2` (rótulo 2), `I3` (rótulo 3), `Q` (rótulo 4).

### NAND com borda de subida `Digital.Logo.NandThreeInputsWithRamp`

- nome em inglês: NAND with edge triggering; domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: NAND com borda de subida (Digital technology / Logic components).
- Conectores: `I1` (rótulo 1), `I2` (rótulo 2), `I3` (rótulo 3), `Q` (rótulo 4).

### NOR `Digital.Logo.NorThreeInputs`

- domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: NOR (Digital technology / Logic components).
- Conectores: `I1` (rótulo 1), `I2` (rótulo 2), `I3` (rótulo 3), `Q` (rótulo 4).

### NOT `Digital.Logo.Not`

- domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: NOT (Digital technology / Logic components).
- Conectores: `I` (rótulo 1), `Q` (rótulo 2).

### OR `Digital.Logo.OrThreeInputs`

- domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: OR (Digital technology / Logic components).
- Conectores: `I1` (rótulo 1), `I2` (rótulo 2), `I3` (rótulo 3), `Q` (rótulo 4).

### Saída `Digital.Logo.OutputQ`

- nome em inglês: Output; domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: Bloco Lógico (Digital technology / Logic components); Saída (Digital technology / Logic components).
- Conectores: `I` (rótulo 1), `Q` (rótulo 2), `A` (rótulo 3), `B` (rótulo 4), `C` (rótulo 5).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `location` |  | LogoBoxLocation |  | Outside |  |  |  |

- Saídas: `Q_Value` Estado (diagrama 0).

### Auto retenção `Digital.Logo.SelfMaintainingRelay`

- nome em inglês: Latching relay; domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: Auto retenção (Digital technology / Logic components).
- Conectores: `I1` (rótulo 1), `I2` (rótulo 2), `Q` (rótulo 3).

### Entrada `Digital.Logo.Switch`

- nome em inglês: Input; domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: Bloco Lógico (Digital technology / Logic components); Entrada (Digital technology / Logic components).
- Conectores: `A` (rótulo 1), `B` (rótulo 2), `C` (rótulo 3), `D` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `mode` | Estado | Mode |  | Inactive |  |  | parâmetro de simulação; entrada externa; variável `state` |
| `location` |  | LogoBoxLocation |  | Outside |  |  |  |
| `actuated` |  | Boolean |  | False |  |  | só edição |

- Saídas: `Q_Value` Sinal (diagrama 0).

### Retardo na desativação `Digital.Logo.SwitchOffDelay`

- nome em inglês: Off delay; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Retardo na desativação (Digital technology / Logic components).
- Conectores: `I1` (rótulo 1), `I2` (rótulo 2), `Q` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `delay` | Tempo de retardo | Real | s / s | 3 | 0 | 100 | variável `T` |

- Saídas: `switchingTimeRel` Tempo remanescente [s].

### Retardo na ativação `Digital.Logo.SwitchOnDelay`

- nome em inglês: On delay; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Retardo na ativação (Digital technology / Logic components).
- Conectores: `I` (rótulo 1), `Q` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `delay` | Tempo de retardo | Real | s / s | 3 | 0 | 100 | variável `T` |

- Saídas: `switchingTimeRel` Tempo remanescente [s].

### Retardo na ativação/desativação `Digital.Logo.SwitchOnOffDelay`

- nome em inglês: On/off delay; domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: Retardo na ativação/desativação (Digital technology / Logic components).
- Conectores: `I` (rótulo 1), `Q` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `delayOn` | Tempo de retardo na ativação | Real | s / s | 3 | 0 | 100 | variável `TH` |
| `delayOff` | Tempo de retardo na desativação | Real | s / s | 6 | 0 | 100 | variável `TL` |

- Saídas: `switchingTimeRel` Tempo remanescente [s].

### Atraso da ativação `Digital.Logo.SwitchSaveOnDelay`

- nome em inglês: Retentive on delay; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Atraso da ativação (Digital technology / Logic components).
- Conectores: `I1` (rótulo 1), `I2` (rótulo 2), `Q` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `delay` | Tempo de retardo | Real | s / s | 3 | 0 | 100 | variável `T` |

- Saídas: `switchingTimeRel` Tempo remanescente [s].

### Temporizador `Digital.Logo.TimeSwitch`

- nome em inglês: Timer switch; domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: Temporizador (Digital technology / Logic components).
- Conectores: `Q` (rótulo 1).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `onTime` | Tempo de conexão | Real | s / s | 10 | 0 | 1000 | variável `T_ON` |
| `offTime` | Tempo de desconexão | Real | s / s | 30 | 0.1 | 1000 | variável `T_OFF` |
| `repetitionTime` | Repetir a cada | Real | s / s | 60 | 0.1 | 1000 | variável `T_R` |
| `BITMASK` |  | Integer |  | 7 |  |  |  |

- Saídas: `switchingTimeRel` Tempo remanescente [s].

### Relê temporizador de pulso `Digital.Logo.WipingRelay`

- nome em inglês: Wiping Relay - Pulse Output; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Relê temporizador de pulso (Digital technology / Logic components).
- Conectores: `I` (rótulo 1), `Q` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `delay` | Tempo de retardo | Real | s / s | 3 | 0 | 100 | variável `T` |

- Saídas: `switchingTimeRel` Tempo remanescente [s].

### XOR `Digital.Logo.Xor`

- domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: XOR (Digital technology / Logic components).
- Conectores: `I1` (rótulo 1), `I2` (rótulo 2), `Q` (rótulo 3).

### MultiPin `Digital.MultiPin`

- domínios: pneumático, hidráulico, elétrico; disponível no perfil de mecatrônica básica.
- Conectores: `A` (rótulo 1), `A` (rótulo 2), `A` (rótulo 3), `A` (rótulo 4).

###  `Digital.MultiPin`

- domínios: pneumático, hidráulico, elétrico.
- Conectores: `A` (rótulo 1), `A` (rótulo 2), `A` (rótulo 3), `A` (rótulo 4).

## Grupo de classes `Grafcet` (6 classes)

### Ação `Grafcet.Action`

- nome em inglês: Action; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Ação (GRAFCET).
- Conectores: `GC_A_S1` (rótulo 1), `GC_A_S2` (rótulo 2), `GC_A_S3` (rótulo 3), `GC_A_S4` (rótulo 4).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `actionType` |  | GrafcetActionType |  | Assignation |  |  |  |
| `var` |  | String |  |  |  |  |  |
| `condition` |  | String |  |  |  |  |  |
| `cond-descr` |  | String |  |  |  |  | só edição |
| `show-cond-descr` |  | Boolean |  | False |  |  | só edição |
| `allocation` |  | String |  |  |  |  |  |
| `alloc-descr` |  | String |  |  |  |  | só edição |
| `show-alloc-descr` |  | Boolean |  | False |  |  | só edição |
| `sub-grafcet` |  | String |  |  |  |  | só edição |
| `steps` |  | String |  |  |  |  | só edição |
| `toleranceTime` | Tempo de tolerância | Real | s / s | 0 |  |  |  |
| `monitoringCondition` | Condição de monitoramento | String |  |  |  |  |  |
| `color1` |  | Integer |  | 0 |  |  | parâmetro de simulação; só edição |
| `color2` |  | Integer |  | 0 |  |  | parâmetro de simulação; só edição |
| `color3` |  | Integer |  | 0 |  |  | parâmetro de simulação; só edição |
| `pause_on_false` |  | Boolean |  | False |  |  | parâmetro de simulação; só edição |
| `sound_on_false` |  | Boolean |  | False |  |  | parâmetro de simulação; só edição |

- Saídas: `active`; `value`.

### Conexão T (GRAFCET) `Grafcet.MultiPin`

- nome em inglês: T-connection (GRAFCET); domínios: pneumático, hidráulico, elétrico.
- Conectores: `A` (rótulo 1), `A` (rótulo 2), `A` (rótulo 3), `A` (rótulo 4).

### Passo `Grafcet.Step`

- nome em inglês: Step; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Passo (GRAFCET).
- Conectores: `GC_S_in` (rótulo 1), `GC_S_out` (rótulo 2), `GC_S_A` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `name` |  | String |  |  |  |  |  |
| `subGrafcet` |  | String |  |  |  |  |  |
| `flags` |  | String |  |  |  |  |  |
| `enclosedSubs` |  | String |  |  |  |  |  |
| `color1` |  | Integer |  | 0 |  |  | parâmetro de simulação; só edição |

- Saídas: `active`.

### Identificação GRAFCET `Grafcet.SubGrafcet`

- nome em inglês: Partial GRAFCET; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Identificação GRAFCET (GRAFCET).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `name` |  | String |  |  |  |  | só edição |

### Sincronização `Grafcet.SyncRule`

- nome em inglês: Synchronization; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Sincronização (GRAFCET).

### Transição `Grafcet.Transition`

- nome em inglês: Transition; domínios: pneumático, hidráulico, elétrico.
- Símbolos da biblioteca: Transição (GRAFCET).
- Conectores: `GC_T_in` (rótulo 1), `GC_T_out` (rótulo 2), `GC_T_A` (rótulo 3).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| `name` |  | String |  |  |  |  |  |
| `subGrafcet` |  | String |  |  |  |  | só edição |
| `condition` |  | String |  |  |  |  |  |
| `cond-descr` |  | String |  |  |  |  | só edição |
| `show-cond-descr` |  | Boolean |  | False |  |  | só edição |
| `target-info` |  | String |  |  |  |  | só edição |
| `color1` |  | Integer |  | 0 |  |  | parâmetro de simulação; só edição |

- Saídas: `active`; `enabled`.
