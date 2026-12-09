import { describe, expect, it } from 'vitest';
import { parseAnnex } from '../src/parse.ts';

const SAMPLE = `# Anexo A

Versão 2.3, data.

## Enumerações

- \`Dir\`: Forward = 1; NA = 0; Backward = -1.

## Grupo de classes \`Pneu\` (2 classes)

### Cilindro \`Pneu.Test.Cyl\`

- nome em inglês: Test cylinder; domínios: pneumático, elétrico; disponível no perfil de mecatrônica básica.
- Símbolos da biblioteca: Cilindro (Pneumatic / Actuators); Outro (A / B (C)).
- Conectores: \`A\` (rótulo 1), \`B\` (rótulo 2).

| Ident | Rótulo | Tipo | Unidade (tela / modelo) | Padrão | Mín | Máx | Notas |
|---|---|---|---|---|---|---|---|
| \`d\` | Diâmetro | Real | mm / cm | 20 | 1 | 1000 | parâmetro de simulação; avançado; variável \`d1\` |
| \`lvl\` | Abertura | Real | % | 50 | 0 | 100 | controle deslizante em simulação |
| \`dir\` |  | Dir |  | 1 |  |  |  |
- Sons (disparados pelas regras de animação da classe): a.wav, b.wav.

- Saídas: \`x\` Posição [mm] (diagrama 0); \`PIC_x\`; \`x_wp\` * Work piece * [mm].
- Modelos de falha (\`error_mode\`): 0 = Livre de falhas; 1 = Vazamento interno.
- Parâmetros de falha: \`GLeak_err\` Vazamento [l/(min.bar)] padrão 0.035, faixa 0 a 1000; \`k\` Fator padrão 2; \`q_err\` Vazão nominal padrão [l/min] padrão 10, faixa 0 a 5000.
- Som ao mudar \`x\`: cylinder.wav.

### Cilindro \`Pneu.Test.Cyl\`

- domínios: pneumático.
`;

describe('leitura do Anexo A', () => {
  const r = parseAnnex(SAMPLE);
  const c = r.classes[0];

  it('lê versão, enumerações e variantes', () => {
    expect(r.warnings).toEqual([]);
    expect(r.sourceVersion).toBe('2.3');
    expect(r.enumerations[0]?.members).toEqual([
      { name: 'Forward', value: '1' },
      { name: 'NA', value: '0' },
      { name: 'Backward', value: '-1' },
    ]);
    expect(r.classes.map((x) => x.variant)).toEqual([0, 1]);
  });

  it('lê o cabeçalho da classe', () => {
    expect(c).toMatchObject({
      id: 'Pneu.Test.Cyl',
      group: 'Pneu',
      title: 'Cilindro',
      englishName: 'Test cylinder',
      domains: ['pneumatic', 'electric'],
      profiles: ['mecatrônica básica'],
    });
    expect(c?.symbols).toEqual([
      { name: 'Cilindro', folder: 'Pneumatic / Actuators' },
      { name: 'Outro', folder: 'A / B (C)' },
    ]);
    expect(c?.connectors).toEqual([
      { ident: 'A', label: '1' },
      { ident: 'B', label: '2' },
    ]);
  });

  it('lê a tabela de parâmetros com notas e unidades', () => {
    expect(c?.parameters[0]).toMatchObject({
      ident: 'd',
      unit: 'mm',
      modelUnit: 'cm',
      default: '20',
      simParam: true,
      advanced: true,
      varName: 'd1',
    });
    expect(c?.parameters[1]).toMatchObject({ ident: 'lvl', unit: '%', modelUnit: '%', slider: true });
    expect(c?.parameters[2]).toMatchObject({ ident: 'dir', type: 'Dir', default: '1' });
    expect(c?.parameters[2]?.unit).toBeUndefined();
  });

  it('lê saídas, falhas e sons', () => {
    expect(c?.outputs).toEqual([
      { ident: 'x', label: 'Posição', unit: 'mm', diagram: 0 },
      { ident: 'PIC_x', label: '' },
      { ident: 'x_wp', label: 'Work piece', unit: 'mm' },
    ]);
    expect(c?.failureModes).toEqual([
      { index: 0, label: 'Livre de falhas' },
      { index: 1, label: 'Vazamento interno' },
    ]);
    expect(c?.failureParameters).toEqual([
      { ident: 'GLeak_err', label: 'Vazamento', unit: 'l/(min.bar)', default: '0.035', min: '0', max: '1000' },
      { ident: 'k', label: 'Fator', default: '2' },
      { ident: 'q_err', label: 'Vazão nominal padrão', unit: 'l/min', default: '10', min: '0', max: '5000' },
    ]);
    expect(c?.sounds).toEqual([
      { trigger: 'animation', files: ['a.wav', 'b.wav'] },
      { trigger: 'x', files: ['cylinder.wav'] },
    ]);
  });
});
