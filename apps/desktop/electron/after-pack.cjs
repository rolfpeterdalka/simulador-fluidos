// Depois de montar a pasta do aplicativo (D112): tira o aplicativo de
// demonstração que vem com a distribuição do Electron usada no empacotamento.
const { rm } = require('node:fs/promises');
const { join } = require('node:path');

exports.default = async function afterPack(context) {
  await rm(join(context.appOutDir, 'resources', 'default_app.asar'), { force: true });
};
