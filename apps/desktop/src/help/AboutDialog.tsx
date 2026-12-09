/** Sobre (7.5): nome, versão, catálogo e de onde vêm os símbolos e os sons. */
import { Button, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle } from '@fluentui/react-components';
import { catalogInfo } from '@sf/catalog';
import pkg from '../../package.json';

export const APP_NAME = 'Simulador de circuitos';
export const APP_VERSION: string = pkg.version;

export function AboutDialog({ onClose }: { onClose: () => void }) {
  const cat = catalogInfo();
  return (
    <Dialog open modalType="modal" onOpenChange={(_, d) => !d.open && onClose()}>
      <DialogSurface style={{ width: 460, maxWidth: '95vw' }}>
        <DialogBody>
          <DialogTitle>{`Sobre o ${APP_NAME}`}</DialogTitle>
          <DialogContent>
            <p>
              <b>{APP_NAME}</b> — versão {APP_VERSION}
            </p>
            <p>Simulador didático de circuitos pneumáticos, hidráulicos, elétricos, eletrônicos, digitais e GRAFCET.</p>
            <p>{`Catálogo de componentes: ${cat.classes} classes, ${cat.entries} entradas.`}</p>
            <p>Símbolos desenhados a partir das normas públicas de símbolos gráficos; sons produzidos pelo próprio programa.</p>
            <p>{`Ambiente: ${typeof navigator === 'undefined' ? '' : navigator.userAgent.includes('Electron') ? 'aplicativo de desktop' : 'navegador'}.`}</p>
          </DialogContent>
          <DialogActions>
            <Button appearance="primary" onClick={onClose}>
              OK
            </Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  );
}
