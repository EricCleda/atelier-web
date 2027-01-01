/** Point d'entrée : assemble modèle, vue, contrôleur et API. */
import '../../../shared/views/app-header/app-header.js';
import { connectApi } from '../../../shared/services/api/api.js';
import { AppController } from './controllers/app-controller.js';
import { AppModel } from './models/app-model.js';
import { renderError } from './views/app-view.js';

const screen = document.querySelector('#screen');

try {
  const model = new AppModel(await connectApi(new URL('../openapi.json', import.meta.url)));
  await model.load();
  new AppController(model, screen).start();
} catch (error) {
  renderError(screen, error);
}
