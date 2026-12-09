/** Página Pastas das opções (4.8): onde cada diálogo de arquivo começa. */
import { Button, Field, Input } from '@fluentui/react-components';
import { desktopApi } from '../../desktop/api.ts';
import { FOLDER_KINDS, type FolderSettings } from '../../settings/folders.ts';

export function FoldersPage({ value, onChange }: { value: FolderSettings; onChange: (v: Partial<FolderSettings>) => void }) {
  const api = desktopApi();
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {FOLDER_KINDS.map((f) => (
        <Field key={f.kind} label={f.label}>
          <div style={{ display: 'flex', gap: 6 }}>
            <Input style={{ flex: 1 }} value={value[f.kind]} placeholder="A última pasta usada" onChange={(_, d) => onChange({ [f.kind]: d.value })} />
            {api && (
              <Button
                onClick={() =>
                  void api.pickFolder(f.label).then((p) => {
                    if (p) onChange({ [f.kind]: p });
                  })
                }
              >
                Procurar…
              </Button>
            )}
          </div>
        </Field>
      ))}
      <div style={{ fontSize: 12 }}>Os diálogos de abrir e salvar começam na pasta do tipo de arquivo; vazia, na última pasta usada.</div>
    </div>
  );
}
