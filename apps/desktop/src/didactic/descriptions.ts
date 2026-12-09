/**
 * Descrições didáticas por família de componentes (7.4), escritas para este
 * programa. A família é o começo do id da classe; vale a mais longa que
 * casar. O tópico do componente na ajuda junta a descrição ao símbolo, aos
 * conectores e aos parâmetros.
 */

const FAMILIES: readonly [prefix: string, text: string][] = [
  ['Pneu.Supply', 'Elemento de alimentação e tratamento do ar comprimido: produz, guarda, filtra, seca ou lubrifica o ar antes que ele chegue às válvulas. A pressão de trabalho usual na indústria fica entre 6 e 8 bar.'],
  ['Pneu.Actuator', 'Atuador pneumático: transforma a energia do ar comprimido em movimento. Cilindros dão movimento linear; motores e atuadores rotativos dão giro. A força de um cilindro é a pressão vezes a área útil do êmbolo, menos o atrito.'],
  ['Pneu.DirectionalValve', 'Válvula direcional pneumática: abre, fecha e muda os caminhos do ar entre as vias. É nomeada pelo número de vias e de posições (por exemplo 5/2: cinco vias, duas posições) e pelo acionamento (manual, mecânico, pneumático ou elétrico).'],
  ['Pneu.FlowValve', 'Válvula de controle de vazão pneumática: estrangula a passagem do ar para regular a velocidade dos atuadores. A versão unidirecional deixa o ar passar livre num sentido, pela válvula de retenção.'],
  ['Pneu.PressureValve', 'Válvula de pressão pneumática: limita, regula ou sequencia pela pressão. A reguladora mantém a pressão de saída constante mesmo com a entrada variando.'],
  ['Pneu.Sensor', 'Sensor ou instrumento pneumático: mede pressão, vazão ou posição, ou gera um sinal quando um limite é atingido.'],
  ['Pneu', 'Componente pneumático: trabalha com ar comprimido, um fluido compressível; por isso os movimentos dependem da carga e da vazão disponível.'],
  ['Hyd.Supply', 'Unidade de alimentação hidráulica: bomba, motor de acionamento, tanque e filtros. A bomba gera vazão; a pressão aparece quando o óleo encontra resistência.'],
  ['Hyd.Actuator', 'Atuador hidráulico: cilindros e motores movidos a óleo sob pressão. Como o óleo é quase incompressível, os movimentos são firmes e a força pode ser muito grande.'],
  ['Hyd.DirectionalValve', 'Válvula direcional hidráulica: liga a bomba e o tanque às vias do atuador. A posição central das válvulas de três posições (fechada, tandem, flutuante) define o que acontece com o atuador parado.'],
  ['Hyd.FlowValve', 'Válvula de controle de vazão hidráulica: regula a velocidade dos atuadores. As compensadas mantêm a vazão mesmo com a carga mudando.'],
  ['Hyd.PressureValve', 'Válvula de pressão hidráulica: a de alívio protege o circuito abrindo para o tanque no ajuste; redutoras, de sequência e de contrabalanço controlam a pressão em partes do circuito.'],
  ['Hyd', 'Componente hidráulico: trabalha com óleo, praticamente incompressível. A viscosidade do óleo muda com a temperatura e influi nas perdas de carga.'],
  ['ET.Source', 'Fonte elétrica: fornece tensão ou corrente ao circuito. Num circuito de comando típico, os potenciais são +24 V e 0 V.'],
  ['ET.Switch', 'Chave ou contato: abre ou fecha o caminho da corrente. Contato normalmente aberto (fechador) conduz só acionado; normalmente fechado (abridor) conduz em repouso.'],
  ['ET.Relay', 'Relé ou contator: a bobina energizada move os contatos ligados a ela pelo mesmo rótulo. Serve para comandar cargas, fazer memórias (autorretenção) e temporizações.'],
  ['ET.Sensor', 'Sensor ou carga de sinalização elétrica: lâmpadas, sensores de proximidade e transdutores que convertem uma grandeza física em sinal elétrico.'],
  ['ET.Basic', 'Componente passivo: resistor, capacitor ou indutor. Obedecem às leis de Ohm e de Kirchhoff; capacitores e indutores guardam energia e dão comportamento no tempo.'],
  ['ET.Semiconductor', 'Semicondutor: diodos, transistores e afins. Conduzem de forma não linear, dependendo do sentido da tensão ou de um sinal de comando.'],
  ['ET.Meter', 'Instrumento elétrico: mede tensão, corrente, potência e outras grandezas durante a simulação.'],
  ['ET.Machine', 'Máquina elétrica: motores e geradores. Convertem energia elétrica em mecânica (ou o contrário) pelo campo magnético.'],
  ['ET.Controller', 'Elemento de regulação: compara um valor medido com um valor desejado e calcula o sinal de correção (P, I, D e combinações).'],
  ['ET', 'Componente elétrico ou eletrônico.'],
  ['Digital', 'Componente digital: trabalha com dois níveis de sinal, 0 e 1. Portas lógicas combinam sinais; memórias e contadores guardam estados.'],
  ['Grafcet', 'Elemento de GRAFCET: etapas, transições e ações descrevem a sequência de um comando de forma gráfica e normalizada.'],
  ['Mech', 'Componente mecânico: massas, molas, alavancas e acoplamentos que transmitem movimento entre os atuadores e a carga.'],
  ['Automotive', 'Componente automotivo: partes elétricas, pneumáticas e hidráulicas de veículos, como freios, ignição e iluminação.'],
  ['Animations', 'Modelo animado de uma máquina simples, para mostrar o efeito do circuito no movimento.'],
];

/** Descrição da família da classe, ou vazia. */
export function familyDescription(classId: string): string {
  let best = '';
  let text = '';
  for (const [prefix, t] of FAMILIES) if ((classId === prefix || classId.startsWith(`${prefix}.`)) && prefix.length > best.length) [best, text] = [prefix, t];
  return text;
}
