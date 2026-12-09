/** Opções de camada para os campos "Camada" dos diálogos de propriedades (5.10): a tabela em vigor na página. */
import type { LayerDef } from '@sf/editor';

/** As camadas ocultas ou sem "editar" ficam desabilitadas, menos a atual. */
export function LayerOptions({ layers, current }: { layers: readonly LayerDef[]; current?: string | undefined }) {
  return (
    <>
      {layers.map((l) => (
        <option key={l.ident} value={l.ident} disabled={(!l.editable || !l.visible) && l.ident !== current}>
          {`${l.ident} – ${l.name}`}
        </option>
      ))}
    </>
  );
}
