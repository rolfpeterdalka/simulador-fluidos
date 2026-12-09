/** Página Camadas das opções (4.8): a tabela padrão das 256 camadas, copiada para cada projeto novo, e "manter a camada ao colar" (5.10). */
import { Checkbox } from '@fluentui/react-components';
import { factoryLayers } from '@sf/editor';
import { useMemo } from 'react';
import { layerSettings, layersOf, type LayerSettings } from '../../settings/layers.ts';
import { LayerTable } from '../layers/LayerTable.tsx';

const FACTORY = factoryLayers();

export function LayersPage({ value, onChange }: { value: LayerSettings; onChange: (v: Partial<LayerSettings>) => void }) {
  const list = useMemo(() => layersOf(value), [value]);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <Checkbox label="Ao colar, manter a camada original dos objetos (desligado: a camada ativa)" checked={value.keepOnPaste} onChange={(_, d) => onChange({ keepOnPaste: d.checked === true })} />
      <LayerTable value={list} inherited={FACTORY} onChange={(l) => onChange({ table: layerSettings(l) })} height={330} from="de fábrica" />
      <div style={{ fontSize: 12 }}>A tabela vale para as páginas avulsas e é copiada para cada projeto novo; o projeto, as pastas e as páginas podem mudá-la.</div>
    </div>
  );
}
