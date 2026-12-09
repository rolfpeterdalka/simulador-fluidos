/**
 * Aba Quadro de desenho (6.1, 6.2) das propriedades da página e do nó:
 * herdar de cima; escolher um arquivo de quadro ou qualquer página (que
 * serve de quadro com os objetos dela); recarregar o arquivo; editar no
 * editor de quadros; remover o quadro local (os atributos continuam na
 * página ou no nó); recarregar os atributos do quadro. Um quadro novo pede o
 * tamanho da folha dele e acrescenta os atributos dele com o valor padrão.
 */
import { Button, Checkbox, makeStyles, tokens } from '@fluentui/react-components';
import { ArrowClockwiseRegular, DeleteRegular, EditRegular, FolderOpenRegular, TagMultipleRegular } from '@fluentui/react-icons';
import { defaultFrameSpec, type DrawingFrame, hasFrame } from '@sf/document';
import type { TextScope } from '@sf/editor';
import { useState } from 'react';
import type { App } from '../../app/app.ts';
import { useFormStyles } from '../component/fields.tsx';
import { FrameEditor } from './FrameEditor.tsx';
import { FramePreview } from './FramePreview.tsx';
import type { SheetSize } from './SizeForm.tsx';

const useStyles = makeStyles({
  body: { display: 'flex', gap: tokens.spacingHorizontalL, alignItems: 'flex-start' },
  buttons: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalS, alignItems: 'stretch', minWidth: '230px' },
});

export interface FrameTabProps {
  app: App;
  value: DrawingFrame;
  /** Novo quadro; `size`: a folha que ele pede. */
  onChange: (frame: DrawingFrame, size?: SheetSize) => void;
  /** Acrescentar os atributos do quadro que faltam. */
  onAttributes: (frame: DrawingFrame) => void;
  /** O quadro de cima e de onde vem ("do projeto"); ausente no projeto, que não herda. */
  above?: { frame: DrawingFrame | undefined; from: string };
  /** Folha em que a prévia mostra o quadro, em mm. */
  sheet: SheetSize;
  scope: TextScope;
}

/** Cópia própria de um quadro (desmarcar Herdar começa do herdado). */
const own = (f: DrawingFrame | undefined): DrawingFrame => (f ? { ...f, inherit: false } : { inherit: false });

function describe(f: DrawingFrame | undefined): string {
  if (!f || !hasFrame(f)) return 'Nenhum quadro.';
  const what = f.spec ? `Quadro "${f.spec.name}"` : 'Página usada como quadro';
  return f.file ? `${what}, do arquivo ${f.file}.` : `${what}.`;
}

export function FrameTab({ app, value, onChange, onAttributes, above, sheet, scope }: FrameTabProps) {
  const styles = useStyles();
  const form = useFormStyles();
  const [editing, setEditing] = useState(false);
  const inherit = !!above && value.inherit;
  const effective = inherit ? above?.frame : value.inherit ? undefined : value;
  const apply = (got: { frame: DrawingFrame; size: SheetSize } | undefined) => {
    if (!got) return;
    onChange(got.frame, got.size);
    onAttributes(got.frame);
  };

  return (
    <div className={form.form}>
      {above && (
        <Checkbox
          label={`Herdar ${above.from}`}
          checked={inherit}
          onChange={(_, d) => onChange(d.checked ? { inherit: true } : own(above.frame))}
        />
      )}
      <span>{inherit ? `${describe(above?.frame)} (herdado)` : describe(value)}</span>
      <div className={styles.body}>
        <div className={styles.buttons}>
          <Button icon={<FolderOpenRegular />} disabled={inherit} onClick={() => void app.files.chooseFrame().then(apply)}>
            Escolher arquivo…
          </Button>
          <Button icon={<ArrowClockwiseRegular />} disabled={inherit || !value.file || !app.files.canReloadFrame} onClick={() => value.file && void app.files.reloadFrame(value.file).then(apply)}>
            Recarregar arquivo
          </Button>
          <Button icon={<EditRegular />} disabled={inherit} onClick={() => setEditing(true)}>
            Editar no editor de quadros…
          </Button>
          <Button icon={<DeleteRegular />} disabled={inherit || !hasFrame(value)} onClick={() => onChange({ inherit: false })}>
            Remover quadro local
          </Button>
          <Button icon={<TagMultipleRegular />} disabled={!effective || !hasFrame(effective)} onClick={() => effective && onAttributes(effective)}>
            Recarregar atributos do quadro
          </Button>
          <span className={form.note}>Ao remover o quadro, os atributos dele continuam na lista de atributos.</span>
        </div>
        <FramePreview frame={effective} sheet={sheet} scope={scope} width={260} height={300} />
      </div>
      {editing && (
        <FrameEditor
          app={app}
          spec={value.spec ?? (effective?.spec ? effective.spec : defaultFrameSpec())}
          onOk={(spec) => {
            const next: DrawingFrame = { inherit: false, spec, ...(value.objects ? { objects: value.objects } : {}), ...(value.symbols ? { symbols: value.symbols } : {}) };
            onChange(next, { width: spec.width, height: spec.height });
            onAttributes(next);
          }}
          onClose={() => setEditing(false)}
        />
      )}
    </div>
  );
}
