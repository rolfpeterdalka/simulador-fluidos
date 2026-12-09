/** Páginas Aparência e Aparência do projeto das opções (4.8). */
import { Checkbox, Field, Input, Radio, RadioGroup, Select } from '@fluentui/react-components';
import { useState } from 'react';
import { type AppearanceSettings, FONT_CHOICES, type ThemeChoice, themeChoice } from '../../settings/appearance.ts';
import type { ProjectAppearance } from '../../settings/project-appearance.ts';
import { WIDTH_OPTIONS, widthLabel } from '../graphic/stroke-options.ts';

const col = { display: 'flex', flexDirection: 'column', gap: 6 } as const;
const row = { display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' } as const;
const decimal = (v: number) => String(v).replace('.', ',');
const parse = (t: string) => Number(t.trim().replace(',', '.'));

export function FontSelect({ value, onChange, inherit }: { value: string; onChange: (v: string) => void; inherit?: string }) {
  return (
    <Select value={value} onChange={(_, d) => onChange(d.value)}>
      {inherit !== undefined && <option value="">{inherit}</option>}
      {value && !(FONT_CHOICES as readonly string[]).includes(value) && <option value={value}>{value}</option>}
      {FONT_CHOICES.map((f) => (
        <option key={f} value={f}>
          {f}
        </option>
      ))}
    </Select>
  );
}

export function AppearancePage({ value: a, onChange, preview, onPreview }: { value: AppearanceSettings; onChange: (v: Partial<AppearanceSettings>) => void; preview: boolean; onPreview: (on: boolean) => void }) {
  const [grid, setGrid] = useState(() => decimal(a.gridWidth));
  return (
    <div style={col}>
      <Field label="Tema">
        <RadioGroup layout="horizontal" value={themeChoice(a)} onChange={(_, d) => onChange({ theme: d.value as ThemeChoice })}>
          <Radio value="system" label="O do sistema" />
          <Radio value="light" label="Claro" />
          <Radio value="dark" label="Escuro" />
        </RadioGroup>
      </Field>
      <div style={row}>
        <Field label="Fonte padrão">
          <FontSelect value={a.font} onChange={(font) => onChange({ font })} />
        </Field>
        <Field label="Espessura de traço padrão">
          <Select value={String(a.strokeWidth)} onChange={(_, d) => onChange({ strokeWidth: Number(d.value) })}>
            {WIDTH_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {widthLabel(Number(o.value), a.strokeUnit)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Unidade da espessura">
          <Select value={a.strokeUnit} onChange={(_, d) => onChange({ strokeUnit: d.value as AppearanceSettings['strokeUnit'] })}>
            <option value="mm">mm</option>
            <option value="pt">pt</option>
          </Select>
        </Field>
      </div>
      <Checkbox label="Dica com as propriedades do componente sob o mouse" checked={a.propertiesTooltip} onChange={(_, d) => onChange({ propertiesTooltip: d.checked === true })} />
      <Checkbox label="Moldura em volta da identificação dos componentes pneumáticos e hidráulicos" checked={a.fluidFrame} onChange={(_, d) => onChange({ fluidFrame: d.checked === true })} />
      <Checkbox label="Moldura em volta da identificação dos componentes elétricos" checked={a.electricFrame} onChange={(_, d) => onChange({ electricFrame: d.checked === true })} />
      <Checkbox label="Mostrar o raio de encaixe" checked={a.showSnapRadius} onChange={(_, d) => onChange({ showSnapRadius: d.checked === true })} />
      <Checkbox label="Mostrar o número dos contatos" checked={a.contactNumbers} onChange={(_, d) => onChange({ contactNumbers: d.checked === true })} />
      <Checkbox label="Mostrar contato NA atuado na posição de repouso como NF" checked={a.openAsClosed} onChange={(_, d) => onChange({ openAsClosed: d.checked === true })} />
      <div style={row}>
        <Field label="Zoom com a roda do mouse">
          <Select value={a.zoomKey} onChange={(_, d) => onChange({ zoomKey: d.value as AppearanceSettings['zoomKey'] })}>
            <option value="ctrl">Com Ctrl (a roda sozinha rola)</option>
            <option value="none">Sem tecla (Ctrl e a roda rolam)</option>
          </Select>
        </Field>
        <Checkbox label="Inverter o sentido da roda" checked={a.invertWheel} onChange={(_, d) => onChange({ invertWheel: d.checked === true })} />
      </div>
      <div style={row}>
        <Field label="Largura da grade" validationMessage={parse(grid) > 0 ? undefined : 'Digite um número maior que zero.'}>
          <Input
            style={{ width: 90 }}
            value={grid}
            onChange={(_, d) => {
              setGrid(d.value);
              if (parse(d.value) > 0) onChange({ gridWidth: parse(d.value) });
            }}
          />
        </Field>
        <Field label="Unidade">
          <Select value={a.gridUnit} onChange={(_, d) => onChange({ gridUnit: d.value as AppearanceSettings['gridUnit'] })}>
            <option value="mm">mm</option>
            <option value="in">pol</option>
          </Select>
        </Field>
        <Field label="Estilo da grade">
          <RadioGroup layout="horizontal" value={a.gridStyle} onChange={(_, d) => onChange({ gridStyle: d.value as AppearanceSettings['gridStyle'] })}>
            <Radio value="dots" label="Pontos" />
            <Radio value="lines" label="Linhas" />
          </RadioGroup>
        </Field>
      </div>
      <Checkbox label="Pré-visualização das páginas na árvore do projeto" checked={preview} onChange={(_, d) => onPreview(d.checked === true)} />
    </div>
  );
}

export function ProjectAppearancePage({ value: p, onChange }: { value: ProjectAppearance; onChange: (v: Partial<ProjectAppearance>) => void }) {
  return (
    <div style={col}>
      <Checkbox label="Mostrar saltos de linha onde as linhas se cruzam" checked={p.lineJumps} onChange={(_, d) => onChange({ lineJumps: d.checked === true })} />
      <div style={row}>
        <Checkbox label="Permitir vários atributos numa linha de texto" checked={p.multiAttributes} onChange={(_, d) => onChange({ multiAttributes: d.checked === true })} />
        <Field label="Separador">
          <Input style={{ width: 60 }} maxLength={3} disabled={!p.multiAttributes} value={p.separator} onChange={(_, d) => d.value.trim() && onChange({ separator: d.value })} />
        </Field>
      </div>
      <Checkbox label="Numerar as portas digitais a partir de 1" checked={p.digitalFromOne} onChange={(_, d) => onChange({ digitalFromOne: d.checked === true })} />
      <Checkbox label="Numerar as portas digitais e analógicas do módulo de E/S a partir de 1" checked={p.ioModuleFromOne} onChange={(_, d) => onChange({ ioModuleFromOne: d.checked === true })} />
    </div>
  );
}
