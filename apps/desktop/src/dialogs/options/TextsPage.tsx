/** Página Textos das opções (4.8): fonte e tamanho de cada tipo de texto. */
import { Input } from '@fluentui/react-components';
import { useState } from 'react';
import { TEXT_ROLES, type TextFont, type TextSettings } from '../../settings/texts.ts';
import { FontSelect } from './AppearancePage.tsx';

const parse = (t: string) => Number(t.trim().replace(',', '.'));

function SizeInput({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const [text, setText] = useState(() => String(value).replace('.', ','));
  return (
    <Input
      style={{ width: 80 }}
      value={text}
      aria-invalid={!(parse(text) > 0)}
      onChange={(_, d) => {
        setText(d.value);
        if (parse(d.value) > 0) onChange(parse(d.value));
      }}
    />
  );
}

export function TextsPage({ value, onChange, defaultFont }: { value: TextSettings; onChange: (v: Partial<TextSettings>) => void; defaultFont: string }) {
  const set = (role: keyof TextSettings, f: Partial<TextFont>) => onChange({ [role]: { ...value[role], ...f } });
  return (
    <table style={{ borderCollapse: 'collapse' }}>
      <thead>
        <tr>
          <th style={{ textAlign: 'left' }}>Texto</th>
          <th style={{ textAlign: 'left' }}>Fonte</th>
          <th style={{ textAlign: 'left' }}>Tamanho (mm)</th>
        </tr>
      </thead>
      <tbody>
        {TEXT_ROLES.map((r) => (
          <tr key={r.role}>
            <td style={{ paddingRight: 12 }}>{r.label}</td>
            <td style={{ padding: '2px 8px 2px 0' }}>
              <FontSelect value={value[r.role].font} inherit={`Padrão (${defaultFont})`} onChange={(font) => set(r.role, { font })} />
            </td>
            <td>
              <SizeInput key={`${r.role}${value[r.role].size}`} value={value[r.role].size} onChange={(size) => set(r.role, { size })} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
