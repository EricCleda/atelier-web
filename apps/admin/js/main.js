/** Point d'entrée : assemble modèle, vues et contrôleur. */
import '../../../shared/views/app-header/app-header.js';
import '../../../shared/views/search-field/search-field.js';
import { connectApi } from '../../../shared/services/api/api.js';
import { AdminController } from './controllers/admin-controller.js';
import { AppDataModel } from './models/app-data-model.js';
import { RegistryModel } from './models/registry-model.js';
import { renderLoadError } from './views/load-error-view.js';

const screen = document.querySelector('#screen');

try {
  const api = await connectApi(new URL('../openapi.json', import.meta.url));
  const registry = await api.call('getRegistry');
  const appData = new AppDataModel(api);
  await appData.load();
  new AdminController(new RegistryModel(registry), appData, screen).start();
} catch (error) {
  renderLoadError(screen, error);
}
