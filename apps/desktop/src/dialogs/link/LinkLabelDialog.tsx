/**
 * Diálogo do rótulo de ligação (3.5, 10.6), aberto com duplo clique no
 * texto do rótulo: o texto (até 32 caracteres, com os rótulos em uso do
 * mesmo tipo como sugestões), o principal ao qual o conector fica
 * vinculado (5.12), a moldura (a da exibição, com ou sem), a volta à
 * posição automática e "Localizar alvo", que grava e seleciona o dono.
 */
import { Button, Checkbox, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle, Field, Select } from '@fluentui/react-components';
import { bindingIndex } from '@sf/document';
import { labelsInUse, type LinkLabelChange, mainCandidates, type PageEditor, shortName } from '@sf/editor';
import { type FormEvent, useMemo, useState } from 'react';
import { useFormStyles } from '../component/fields.tsx';
import { LABEL_KIND, LabelInput, MainSelect } from './fields.tsx';

interface Props {
  editor: PageEditor;
  ident: string;
  connectorKey: string;
  onClose: () => void;
}

export function LinkLabelDialog({ editor, ident, connectorKey, onClose }: Props) {
  const form = useFormStyles();
  const scene = editor.state.scene;
  const item = scene.components.get(ident);
  const connector = item?.connectors.find((c) => c.key === connectorKey);
  const binding = item?.object.connectors[bindingIndex(item.object.connectors, connectorKey)];
  const [text, setText] = useState(binding?.label ?? '');
  const [link, setLink] = useState(binding?.labelLink ?? '');
  const [frame, setFrame] = useState(binding?.labelFrame === undefined ? '' : binding.labelFrame ? 'on' : 'off');
  const [automatic, setAutomatic] = useState(false);
  const options = useMemo(() => (connector ? labelsInUse(scene, connector.type) : []), [scene, connector]);
  const candidates = useMemo(() => mainCandidates(scene, { ident, key: connectorKey }), [scene, ident, connectorKey]);
  if (!item || !connector || !binding) return null;

  const main = link ? candidates.find((c) => `${c.ident}.${c.key}` === link) : undefined;
  const shown = main?.text || text;
  const moved = binding.labelDx !== undefined || binding.labelDy !== undefined;

  /** Grava só o que mudou. */
  const save = () => {
    const change: LinkLabelChange = {};
    if (shown.trim() !== (binding.label ?? '')) change.label = shown;
    const f = frame === '' ? undefined : frame === 'on';
    if (f !== binding.labelFrame) change.frame = f;
    if (automatic) change.automatic = true;
    if (link !== (binding.labelLink ?? '')) change.link = link || undefined;
    if (Object.keys(change).length) editor.applyLinkLabels([{ ident, key: connectorKey, ...change }]);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save();
    onClose();
  };
  const locate = (target: string) => {
    save();
    onClose();
    editor.reveal(target);
  };

  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => !d.open && onClose()}>
      <DialogSurface style={{ width: 460, maxWidth: '95vw' }}>
        <form onSubmit={submit}>
          <DialogBody>
            <DialogTitle>{`Rótulo do conector ${connector.name} de ${shortName(item.object, ident)}`}</DialogTitle>
            <DialogContent>
              <div className={form.form}>
                <span className={form.note}>{`Rótulo ${LABEL_KIND[connector.type] ?? connector.type}: liga os conectores do mesmo tipo com o mesmo texto.`}</span>
                <Field label="Rótulo" hint={main?.text ? 'Segue o principal.' : undefined}>
                  <LabelInput value={shown} options={options} disabled={!!main?.text} onChange={setText} />
                </Field>
                <div className={form.row}>
                  <Field label="Principal (vincular)" className={form.grow} hint="O rótulo e a identificação seguem os do principal.">
                    <MainSelect
                      value={link}
                      candidates={candidates}
                      onChange={(v) => {
                        setLink(v);
                        const m = candidates.find((c) => `${c.ident}.${c.key}` === v);
                        if (m?.text) setText(m.text);
                      }}
                    />
                  </Field>
                  <Button disabled={!main} onClick={() => main && locate(main.ident)}>
                    Localizar
                  </Button>
                </div>
                <Field label="Moldura">
                  <Select value={frame} onChange={(_, d) => setFrame(d.value)}>
                    <option value="">Como na exibição</option>
                    <option value="on">Com moldura</option>
                    <option value="off">Sem moldura</option>
                  </Select>
                </Field>
                <Checkbox label="Voltar à posição automática" checked={automatic} disabled={!moved} onChange={(_, d) => setAutomatic(d.checked === true)} />
              </div>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => locate(ident)}>Localizar alvo</Button>
              <Button type="submit" appearance="primary">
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
