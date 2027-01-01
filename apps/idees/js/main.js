/** Point d'entrée : assemble modèle, vue et contrôleur. */
import '../../../shared/views/app-header/app-header.js';
import '../../../shared/views/search-field/search-field.js';
import { createStorage } from '../../../shared/services/storage/storage.js';
import { IdeasController } from './controllers/ideas-controller.js';
import { IdeasModel } from './models/ideas-model.js';

new IdeasController(new IdeasModel(createStorage('idees')), document).start();
