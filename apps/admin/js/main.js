/** Point d'entrée : assemble modèle, vues et contrôleur. */
import '../../../shared/views/app-header/app-header.js';
import '../../../shared/views/search-field/search-field.js';
import { getJson } from '../../../shared/services/http/http.js';
import { AdminController } from './controllers/admin-controller.js';
import { RegistryModel } from './models/registry-model.js';
import { renderLoadError } from './views/load-error-view.js';

const screen = document.querySelector('#screen');

try {
  const registry = await getJson(new URL('../../../registry.json', import.meta.url));
  new AdminController(new RegistryModel(registry), screen).start();
} catch (error) {
  renderLoadError(screen, error);
}
