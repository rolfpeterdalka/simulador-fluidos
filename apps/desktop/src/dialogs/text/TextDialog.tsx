/**
 * Texto (5.11): várias linhas, com índice `_{...}` e expoente `^{...}`;
 * altura, fonte, alinhamentos, cor, moldura, largura automática ou fixa,
 * rotação e escala. Com "Ligação de atributo" (5.12), cada linha é uma
 * referência: "texto fixo" entre aspas, um marcador (%PageNumber), um
 * atributo da página (Page.nome) ou do projeto (Project.nome), ou um
 * atributo do objeto ligado (Designation, Description, Type ou o nome de
 * um atributo do usuário), escolhida na árvore de atributos. Só objetos
 * com identificação dada pelo usuário (sem "?") podem ser ligados;
 * "Localizar alvo" grava e seleciona o objeto ligado.
 */
import {
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
  Field,
  Input,
  Select,
  Textarea,
} from '@fluentui/react-components';
import { type HAlign, linkTargets, NEW_TEXT, normalAngle, type PageEditor, readText, type TextStyle, type VAlign } from '@sf/editor';
import { argbToCss, cssToArgb } from '@sf/symbols';
import { type FormEvent, useMemo, useState } from 'react';
import { useFormStyles } from '../component/fields.tsx';
import { ChoiceSelect, ColorField } from '../graphic/controls.tsx';
import { AttributeTree, linkTargetsOf } from './AttributeTree.tsx';

const FONTS = ['Arial', 'Segoe UI', 'Verdana', 'Times New Roman', 'Courier New', 'Consolas'];

/** Unidades de 0,25 mm em milímetros, com vírgula. */
const mm = (units: number) => String(Math.round((units / 4) * 100) / 100).replace('.', ',');
const units = (text: string) => Number(text.replace(',', '.')) * 4;

interface Props {
  editor: PageEditor;
  ident: string;
  /** A caixa acabou de ser posta: Cancelar a retira. */
  fresh: boolean;
  onClose: () => void;
}

export function TextDialog({ editor, ident, fresh, onClose }: Props) {
  const form = useFormStyles();
  const item = editor.itemOf(ident);
  const box = item?.kind === 'text' ? item.object : undefined;
  const initial = useMemo(() => (box ? readText(box) : undefined), [box]);
  const targets = useMemo(() => linkTargetsOf(editor.state.page.objects), [editor]);
  const [text, setText] = useState(initial?.text ?? '');
  const [style, setStyle] = useState<TextStyle | undefined>(initial?.style);
  const [width, setWidth] = useState(box ? mm(box.width) : '');
  const [linked, setLinked] = useState(!!box?.isLink);
  const [target, setTarget] = useState((box ? linkTargets(box)[0] : undefined) ?? '');
  const [rotation, setRotation] = useState(String(normalAngle(box?.rotation ?? 0)));
  const [scale, setScale] = useState(String(Math.round(Math.abs(box?.scaleX ?? 1) * 100)));
  if (!box || !style) return null;

  const set = (p: Partial<TextStyle>) => setStyle({ ...style, ...p });
  const cancel = () => {
    if (fresh) editor.undo();
    onClose();
  };
  const save = () => {
    const fixed = units(width);
    const k = Number(scale) / 100;
    const pose = { rotation: Number(rotation), scaleX: k > 0 ? k : 1, scaleY: k > 0 ? k : 1 };
    editor.batch('Texto', () => {
      editor.applyTextProperties(ident, {
        text,
        style,
        linked,
        ...(style.autoWidth || !(fixed > 0) ? {} : { width: fixed }),
        ...(linked && target ? { link: target } : {}),
      });
      if (pose.rotation !== normalAngle(box.rotation ?? 0) || pose.scaleX !== Math.abs(box.scaleX ?? 1)) editor.setPoses('Girar e escalar', new Map([[ident, pose]]));
    });
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save();
    onClose();
  };
  /** Localizar alvo (5.12): grava, fecha e seleciona o objeto ligado. */
  const locate = () => {
    save();
    onClose();
    editor.reveal(target);
  };
  /** Acrescenta uma referência da árvore como linha do texto. */
  const pick = (ref: string, to?: string) => {
    setText((t) => (t && !t.endsWith('\n') ? `${t}\n${ref}` : `${t}${ref}`));
    if (to) setTarget(to);
  };

  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => !d.open && cancel()}>
      <DialogSurface style={{ width: 540, maxWidth: '95vw' }}>
        <form onSubmit={submit}>
          <DialogBody>
            <DialogTitle>Texto</DialogTitle>
            <DialogContent>
              <div className={form.form}>
                <Field
                  label={linked ? 'Referências (uma por linha)' : 'Texto'}
                  hint={
                    linked
                      ? 'Escolha na árvore abaixo, ou escreva uma referência por linha: "texto fixo" entre aspas, um marcador (%PageNumber), Page.nome ou Project.nome (atributos da página e do projeto), ou um atributo do objeto: Designation, Description, Type ou o nome de um atributo do usuário.'
                      : 'Índice: R_{1}, H_{2}O. Expoente: x^{2}.'
                  }
                >
                  <Textarea value={text} rows={4} resize="vertical" onChange={(_, d) => setText(d.value)} />
                </Field>
                <div className={form.row}>
                  <Checkbox
                    label="Ligação de atributo"
                    checked={linked}
                    onChange={(_, d) => {
                      const on = d.checked === true;
                      setLinked(on);
                      if (on && fresh && text === NEW_TEXT) setText('');
                    }}
                  />
                  {linked && (
                    <Field label="Objeto" className={form.grow}>
                      <Select value={target} onChange={(_, d) => setTarget(d.value)}>
                        <option value="">(nenhum objeto)</option>
                        {target && !targets.some((t) => t.ident === target) && <option value={target}>{target}</option>}
                        {targets.map((t) => (
                          <option key={t.ident} value={t.ident}>
                            {t.label}
                          </option>
                        ))}
                      </Select>
                    </Field>
                  )}
                </div>
                {linked && <AttributeTree scope={editor.textScope} targets={targets} onPick={pick} />}
                <div className={form.row}>
                  <Field label="Altura (mm)">
                    <Input value={mm(style.height)} onChange={(_, d) => units(d.value) > 0 && set({ height: units(d.value) })} style={{ width: 90 }} />
                  </Field>
                  <Field label="Fonte" className={form.grow}>
                    <Select value={style.font} onChange={(_, d) => set({ font: d.value })}>
                      {!FONTS.includes(style.font) && <option value={style.font}>{style.font}</option>}
                      {FONTS.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </div>
                <div className={form.row}>
                  <ChoiceSelect
                    label="Alinhamento horizontal"
                    options={[
                      { value: 'left', label: 'Esquerda' },
                      { value: 'center', label: 'Centro' },
                      { value: 'right', label: 'Direita' },
                    ]}
                    value={style.halign}
                    onChange={(v) => set({ halign: v as HAlign })}
                  />
                  <ChoiceSelect
                    label="Alinhamento vertical"
                    options={[
                      { value: 'top', label: 'Topo' },
                      { value: 'middle', label: 'Meio' },
                      { value: 'bottom', label: 'Base' },
                    ]}
                    value={style.valign}
                    onChange={(v) => set({ valign: v as VAlign })}
                  />
                </div>
                <ColorField
                  label="Cor"
                  value={style.color ? argbToCss(style.color) : undefined}
                  none="Automática"
                  onChange={(c) => {
                    const next = { ...style };
                    if (c) next.color = cssToArgb(c);
                    else delete next.color;
                    setStyle(next);
                  }}
                />
                <div className={form.row}>
                  <Checkbox label="Moldura" checked={style.frame} onChange={(_, d) => set({ frame: d.checked === true })} />
                  <Checkbox label="Largura automática" checked={style.autoWidth} onChange={(_, d) => set({ autoWidth: d.checked === true })} />
                  <Field label="Largura fixa (mm)">
                    <Input value={width} disabled={style.autoWidth} onChange={(_, d) => setWidth(d.value)} style={{ width: 90 }} />
                  </Field>
                </div>
                <div className={form.row}>
                  <ChoiceSelect
                    label="Rotação"
                    options={['0', '90', '180', '270'].map((v) => ({ value: v, label: `${v}°` }))}
                    value={rotation}
                    onChange={setRotation}
                  />
                  <Field label="Escala (%)">
                    <Input type="number" min={10} max={1000} value={scale} onChange={(_, d) => setScale(d.value)} style={{ width: 90 }} />
                  </Field>
                </div>
              </div>
            </DialogContent>
            <DialogActions>
              {linked && target && (
                <Button onClick={locate} style={{ marginRight: 'auto', whiteSpace: 'nowrap' }}>
                  Localizar alvo
                </Button>
              )}
              <Button type="submit" appearance="primary">
                OK
              </Button>
              <Button onClick={cancel}>Cancelar</Button>
            </DialogActions>
          </DialogBody>
        </form>
      </DialogSurface>
    </Dialog>
  );
}
