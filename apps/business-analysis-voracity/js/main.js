/** Point d'entrée : assemble modèle, vues, contrôleur et API. */
import '../../../shared/views/app-header/app-header.js';
import '../../../shared/views/search-field/search-field.js';
import { connectApi } from '../../../shared/services/api/api.js';
import { CookbookController } from './controllers/cookbook-controller.js';
import { CookbookModel } from './models/cookbook-model.js';
import { renderLoadError } from './views/load-error-view.js';

try {
  const model = new CookbookModel(await connectApi(new URL('../openapi.json', import.meta.url)));
  await model.load();
  new CookbookController(model, document).start();
} catch (error) {
  renderLoadError(document.querySelector('#screen'), error);
}
