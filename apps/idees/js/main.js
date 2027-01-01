/** Point d'entrée : assemble modèle, vue, contrôleur et API. */
import '../../../shared/views/app-header/app-header.js';
import '../../../shared/views/search-field/search-field.js';
import { connectApi } from '../../../shared/services/api/api.js';
import { createStorage } from '../../../shared/services/storage/storage.js';
import { IdeasController } from './controllers/ideas-controller.js';
import { IdeasModel } from './models/ideas-model.js';
import { importBrowserIdeas } from './services/browser-ideas.js';
import { renderError } from './views/ideas-view.js';

try {
  const api = await connectApi(new URL('../openapi.json', import.meta.url));
  await importBrowserIdeas(createStorage('idees'), api);
  const model = new IdeasModel(api);
  await model.load();
  new IdeasController(model, document).start();
} catch (error) {
  // Sans API, rien ne peut être enregistré : mieux vaut bloquer la saisie que la perdre.
  document.querySelector('#idea-form button').disabled = true;
  renderError(document.querySelector('#idea-error'), error);
}
