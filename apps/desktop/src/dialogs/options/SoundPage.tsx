/**
 * Página Som das opções (4.8): habilitar som e, para cada categoria (chave
 * ou contato, relé, válvula, cilindro, campainha), ligar ou desligar e
 * escolher o arquivo de som (8.7). O arquivo fica nas opções como URL de
 * dados, até `MAX_BYTES`; Ouvir toca a escolha ainda não confirmada.
 */
import { Button, Checkbox, makeStyles, MessageBar, MessageBarBody, tokens } from '@fluentui/react-components';
import { Speaker2Regular } from '@fluentui/react-icons';
import { useRef, useState } from 'react';
import type { App } from '../../app/app.ts';
import { SOUND_CATEGORIES, type SoundCategory, type SoundChoice, type SoundSettings } from '../../settings/settings.ts';
import { useFormStyles } from '../component/fields.tsx';

/** Tamanho máximo de um arquivo de som (as opções ficam no armazenamento local). */
const MAX_BYTES = 512 * 1024;

const useStyles = makeStyles({
  table: { display: 'grid', gridTemplateColumns: 'minmax(150px, auto) minmax(0, 1fr) auto auto auto', gap: `${tokens.spacingVerticalXS} ${tokens.spacingHorizontalS}`, alignItems: 'center' },
  file: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: tokens.colorNeutralForeground2 },
  hidden: { display: 'none' },
});

function readDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error ?? new Error('leitura do arquivo falhou'));
    r.readAsDataURL(file);
  });
}

export function SoundPage({ app, value, onChange }: { app: App; value: SoundSettings; onChange: (v: Partial<SoundSettings>) => void }) {
  const styles = useStyles();
  const form = useFormStyles();
  const input = useRef<HTMLInputElement>(null);
  const [picking, setPicking] = useState<SoundCategory>();
  const [error, setError] = useState<string>();
  const set = (c: SoundCategory, v: Partial<SoundChoice>) => onChange({ categories: { ...value.categories, [c]: { ...value.categories[c], ...v } } });

  const pick = async (file: File | undefined) => {
    const c = picking;
    setPicking(undefined);
    if (!c || !file) return;
    if (file.size > MAX_BYTES) {
      setError(`O arquivo ${file.name} tem ${Math.round(file.size / 1024)} kB; o limite é ${MAX_BYTES / 1024} kB.`);
      return;
    }
    try {
      set(c, { file: await readDataUrl(file), name: file.name });
      setError(undefined);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <div className={form.form}>
      <Checkbox label="Habilitar som" checked={value.enabled} onChange={(_, d) => onChange({ enabled: d.checked === true })} />
      <div className={styles.table}>
        {SOUND_CATEGORIES.map(({ id, label }) => {
          const c = value.categories[id];
          return (
            <div key={id} style={{ display: 'contents' }}>
              <Checkbox label={label} disabled={!value.enabled} checked={c.on} onChange={(_, d) => set(id, { on: d.checked === true })} />
              <span className={styles.file} title={c.name || undefined}>
                {c.file ? c.name || 'Arquivo próprio' : 'Som do programa'}
              </span>
              <Button
                size="small"
                onClick={() => {
                  setPicking(id);
                  input.current?.click();
                }}
              >
                Arquivo…
              </Button>
              <Button size="small" disabled={!c.file} onClick={() => set(id, { file: '', name: '' })}>
                Padrão
              </Button>
              <Button size="small" icon={<Speaker2Regular />} aria-label={`Ouvir: ${label}`} title="Ouvir" onClick={() => app.sounds.play(id, { file: c.file })} />
            </div>
          );
        })}
      </div>
      {error && (
        <MessageBar intent="error">
          <MessageBarBody>{error}</MessageBarBody>
        </MessageBar>
      )}
      <input
        ref={input}
        className={styles.hidden}
        type="file"
        accept="audio/*,.wav,.mp3,.ogg"
        onChange={(e) => {
          void pick(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
    </div>
  );
}
