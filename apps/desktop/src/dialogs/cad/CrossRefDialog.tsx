/**
 * Referência cruzada (6.4): criar a partir dos símbolos selecionados ou
 * editar uma existente. Rótulo; ligação a um objeto do projeto
 * (unidirecional) ou par pelo rótulo; exibir o texto do alvo (posição no
 * formato das opções, Referências cruzadas); fonte, altura, cor e
 * alinhamento dos dois textos; saltar para o alvo.
 */
import { Button, Checkbox, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, Field, Input, Select } from '@fluentui/react-components';
import type { PageEditor, TextStyle } from '@sf/editor';
import { type FormEvent, useMemo, useState } from 'react';
import type { App } from '../../app/app.ts';
import { FONT_CHOICES } from '../../settings/appearance.ts';
import { useFormStyles } from '../component/fields.tsx';

interface Props {
  app: App;
  editor: PageEditor;
  /** Grupo da referência; ausente, cria a partir da seleção. */
  ident?: string;
  onClose: () => void;
}

const UNITS_PER_MM = 4;
const toArgb = (hex: string) => `#FF${hex.slice(1).toUpperCase()}`;
const toHex = (argb: string | undefined) => (argb && argb.length === 9 ? `#${argb.slice(3)}` : '#000000');

export function CrossRefDialog({ app, editor, ident, onClose }: Props) {
  const form = useFormStyles();
  const group = ident ? editor.itemOf(ident) : undefined;
  const xref = group?.kind === 'group' ? group.object.crossRef : undefined;
  const texts = ident ? editor.crossRefTexts(ident) : {};
  const firstText = texts.label ? editor.itemOf(texts.label) : undefined;
  const base: Partial<TextStyle> = firstText?.kind === 'text' ? firstText.style : {};
  const targetText = texts.target ? editor.itemOf(texts.target) : undefined;
  const [label, setLabel] = useState(xref?.label ?? '');
  const [linked, setLinked] = useState(!!xref?.target);
  const [target, setTarget] = useState(xref?.target ?? '');
  const [showTarget, setShowTarget] = useState(targetText?.kind === 'text' ? targetText.object.visible !== false : true);
  const [font, setFont] = useState(base.font ?? app.settings.value.appearance.font);
  const [height, setHeight] = useState(String(((base.height ?? 8) / UNITS_PER_MM).toLocaleString('pt-BR')));
  const [color, setColor] = useState(toHex(base.color));
  const [halign, setHalign] = useState<TextStyle['halign']>(base.halign ?? 'left');
  const choices = useMemo(() => app.references.targets(editor), [app, editor]);
  const rows = useMemo(() => (ident ? app.references.rows(editor) : []), [app, editor, ident]);
  const creating = !ident;
  const empty = creating && editor.state.selection.size === 0;

  const destination = (): { page: number; ident: string } | undefined => {
    if (linked && target) return app.references.locate(editor, target);
    const self = rows.find((r) => r.ident === ident && r.kind === 'crossref');
    const other = self ? rows.find((r) => r !== self && r.kind === 'crossref' && !r.target && r.label === self.label) : undefined;
    return other ? { page: other.page, ident: other.ident } : undefined;
  };

  const style = (): Partial<TextStyle> => {
    const h = Number(height.replace(',', '.'));
    return { font, halign, color: toArgb(color), ...(Number.isFinite(h) && h > 0 ? { height: h * UNITS_PER_MM } : {}) };
  };

  const save = (): string | undefined => {
    const t = linked && target ? target : undefined;
    let id = ident;
    editor.history.group('Referência cruzada', () => {
      if (!id) id = editor.createCrossReference(label.trim(), { ...(t ? { target: t } : {}), showTarget });
      else editor.applyCrossReference(id, { label: label.trim(), ...(t ? { target: t } : {}), showTarget });
      if (!id) return;
      const ts = editor.crossRefTexts(id);
      const list = [ts.label, ts.target].filter((x): x is string => !!x);
      if (list.length) editor.applyTextStyles(list, style());
    });
    return id;
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (empty) return;
    save();
    onClose();
  };

  const jump = () => {
    save();
    const d = destination();
    onClose();
    if (d) app.references.jump(editor, d.page, d.ident);
  };

  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => !d.open && onClose()}>
      <DialogSurface style={{ width: 480, maxWidth: '95vw' }}>
        <form onSubmit={submit}>
          <DialogBody>
            <DialogTitle>{creating ? 'Criar referência cruzada' : `Referência cruzada ${xref?.label ?? ''}`}</DialogTitle>
            <DialogContent>
              <div className={form.form}>
                {empty && <span className={form.note}>Selecione os símbolos que formam a referência (por exemplo uma seta) antes de criar.</span>}
                <Field label="Rótulo" hint="Duas referências com o mesmo rótulo apontam uma para a outra.">
                  <Input value={label} onChange={(_, d) => setLabel(d.value)} />
                </Field>
                <Checkbox label="Ligar a um objeto do projeto (unidirecional)" checked={linked} onChange={(_, d) => setLinked(d.checked === true)} />
                <Field label="Objeto alvo">
                  <Select value={target} disabled={!linked} onChange={(_, d) => setTarget(d.value)}>
                    <option value="">(escolha)</option>
                    {choices.map((c) => (
                      <option key={c.key} value={c.key}>
                        {c.label}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Checkbox label="Exibir o texto do alvo (posição)" checked={showTarget} onChange={(_, d) => setShowTarget(d.checked === true)} />
                <div className={form.row}>
                  <Field label="Fonte" className={form.grow}>
                    <Select value={font} onChange={(_, d) => setFont(d.value)}>
                      {FONT_CHOICES.map((f) => (
                        <option key={f}>{f}</option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Altura (mm)">
                    <Input value={height} style={{ width: 80 }} onChange={(_, d) => setHeight(d.value)} />
                  </Field>
                  <Field label="Cor">
                    <input type="color" value={color} onChange={(e) => setColor(e.target.value)} aria-label="Cor" />
                  </Field>
                  <Field label="Alinhamento">
                    <Select value={halign} onChange={(_, d) => setHalign(d.value as TextStyle['halign'])}>
                      <option value="left">Esquerda</option>
                      <option value="center">Centro</option>
                      <option value="right">Direita</option>
                    </Select>
                  </Field>
                </div>
              </div>
            </DialogContent>
            <DialogActions>
              {!creating && (
                <Button disabled={!destination()} onClick={jump}>
                  Saltar para o alvo
                </Button>
              )}
              <Button type="submit" appearance="primary" disabled={empty}>
                OK
              </Button>
              <Button onClick={onClose}>Cancelar</Button>
            </DialogActions>
          </DialogBody>
        </form>
      </DialogSurface>
    </Dialog>
  );
}
