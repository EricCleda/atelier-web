/** Point d'entrée : assemble modèle, vue et contrôleur. */
import '../../../shared/views/app-header/app-header.js';
import { AppController } from './controllers/app-controller.js';
import { AppModel } from './models/app-model.js';

new AppController(new AppModel(), document.querySelector('#screen')).start();
