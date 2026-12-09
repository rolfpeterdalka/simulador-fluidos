/** Página Referências cruzadas das opções (4.8): até seis componentes com prefixo, conteúdo e sufixo, e a pré-visualização. */
import { Input, Select } from '@fluentui/react-components';
import { CROSS_REF_CONTENTS, CROSS_REF_SAMPLE, CROSS_REF_SLOTS, type CrossRefContent, type CrossRefPart, type CrossRefSettings, crossRefText } from '../../settings/cross-references.ts';

export function CrossRefsPage({ value, onChange }: { value: CrossRefSettings; onChange: (v: Partial<CrossRefSettings>) => void }) {
  const set = (slot: keyof CrossRefSettings, p: Partial<CrossRefPart>) => onChange({ [slot]: { ...value[slot], ...p } });
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <table>
        <thead>
          <tr>
            <th />
            <th style={{ textAlign: 'left' }}>Prefixo</th>
            <th style={{ textAlign: 'left' }}>Conteúdo</th>
            <th style={{ textAlign: 'left' }}>Sufixo</th>
          </tr>
        </thead>
        <tbody>
          {CROSS_REF_SLOTS.map((slot, i) => (
            <tr key={slot}>
              <td>{i + 1}</td>
              <td>
                <Input style={{ width: 70 }} value={value[slot].prefix} onChange={(_, d) => set(slot, { prefix: d.value })} />
              </td>
              <td>
                <Select value={value[slot].content} onChange={(_, d) => set(slot, { content: d.value as CrossRefContent })}>
                  {CROSS_REF_CONTENTS.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </Select>
              </td>
              <td>
                <Input style={{ width: 70 }} value={value[slot].suffix} onChange={(_, d) => set(slot, { suffix: d.value })} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div>
        Pré-visualização: <strong style={{ fontFamily: 'Consolas, monospace' }}>{crossRefText(value, CROSS_REF_SAMPLE) || '(vazia)'}</strong>
      </div>
      <div style={{ fontSize: 12 }}>Exemplo com a página 3 ("Comando"), coluna 4, linha B, conector 13 do objeto K1, identificação -K1.</div>
    </div>
  );
}
