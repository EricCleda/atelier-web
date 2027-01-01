import { Observable } from '../../../../shared/models/observable/observable.js';

/** Données et règles métier. */
export class AppModel extends Observable {
  constructor() {
    super({ count: 0 });
  }

  increment() {
    this.update({ count: this.state.count + 1 });
  }
}
