/**
 * Aba Configurar cilindro (5.7): tipo, mola de retorno, haste, amortecimento,
 * ímã e posição do êmbolo no desenho, com o símbolo redesenhado na hora.
 */
import { Checkbox, Field, MessageBar, MessageBarBody, Radio, RadioGroup, Select } from '@fluentui/react-components';
import { cylinderEditor } from '@sf/editor';
import { cylinderSymbol } from '@sf/symbols';
import { useMemo } from 'react';
import { useFormStyles } from './fields.tsx';
import { SymbolPreview } from './SymbolPreview.tsx';

type Setup = cylinderEditor.CylinderSetup;

interface Props {
  classId: string;
  /** Parâmetros gravados (para os que o editor não muda, como o curso). */
  params: Readonly<Record<string, string>>;
  setup: Setup;
  onChange: (s: Setup) => void;
}

export function CylinderTab({ classId, params, setup, onChange }: Props) {
  const form = useFormStyles();
  const symbol = useMemo(() => {
    const { params: written, config } = cylinderEditor.cylinderWrite(setup);
    const all: Record<string, string> = { ...params };
    for (const [k, v] of written) all[k] = v.value;
    return cylinderSymbol(classId, all, config);
  }, [classId, params, setup]);
  const issue = cylinderEditor.cylinderIssue(setup);
  const set = (s: Partial<Setup>) => onChange({ ...setup, ...s });
  return (
    <div className={form.form}>
      <SymbolPreview symbol={symbol} width={560} height={140} />
      <div className={form.row}>
        <Field label="Tipo" className={form.grow}>
          <RadioGroup layout="horizontal" value={setup.action} onChange={(_, d) => set({ action: d.value as Setup['action'] })}>
            <Radio value="double" label="Dupla ação" />
            <Radio value="single" label="Simples ação" />
          </RadioGroup>
        </Field>
        <Field label="Mola de retorno" className={form.grow}>
          <Select value={setup.spring} onChange={(_, d) => set({ spring: d.value as Setup['spring'] })}>
            <option value="none">Nenhuma</option>
            <option value="left">Na câmara esquerda</option>
            <option value="right">Na câmara direita</option>
          </Select>
        </Field>
      </div>
      <div className={form.row}>
        <Field label="Haste" className={form.grow}>
          <Select value={setup.rod} onChange={(_, d) => set({ rod: d.value as Setup['rod'] })}>
            <option value="right">De um lado, à direita</option>
            <option value="left">De um lado, à esquerda</option>
            <option value="through">Passante (dos dois lados)</option>
            <option value="none">Sem haste</option>
          </Select>
        </Field>
        {setup.rod === 'none' && (
          <Field label="Carro" className={form.grow}>
            <Select value={setup.coupling} onChange={(_, d) => set({ coupling: d.value as Setup['coupling'] })}>
              <option value="carriage">Preso ao êmbolo pela fenda</option>
              <option value="magnetic">Acoplamento magnético</option>
            </Select>
          </Field>
        )}
        <Field label="Amortecimento de fim de curso" className={form.grow}>
          <Select value={setup.damping} onChange={(_, d) => set({ damping: d.value as Setup['damping'] })}>
            <option value="none">Nenhum</option>
            <option value="left">Na câmara esquerda</option>
            <option value="right">Na câmara direita</option>
            <option value="both">Nas duas câmaras</option>
          </Select>
        </Field>
      </div>
      <div className={form.row}>
        <Checkbox label="Amortecimento ajustável" disabled={setup.damping === 'none'} checked={setup.adjustable && setup.damping !== 'none'} onChange={(_, d) => set({ adjustable: d.checked === true })} />
        <Checkbox label="Êmbolo com ímã para sensores" checked={setup.magnet} onChange={(_, d) => set({ magnet: d.checked === true })} />
      </div>
      <Field label="Posição do êmbolo no desenho" hint="Só o desenho; a posição inicial da simulação é o parâmetro Posição do pistão.">
        <RadioGroup layout="horizontal" value={String(setup.drawn)} onChange={(_, d) => set({ drawn: Number(d.value) })}>
          {cylinderEditor.DRAWN_STEPS.map((v) => (
            <Radio key={v} value={String(v)} label={`${v * 100} %`} />
          ))}
        </RadioGroup>
      </Field>
      {issue && (
        <MessageBar intent="error">
          <MessageBarBody>{issue}</MessageBarBody>
        </MessageBar>
      )}
    </div>
  );
}
