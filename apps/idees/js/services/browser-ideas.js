/**
 * Transfère vers l'API les idées que la version 1 gardait dans le navigateur.
 * Chaque idée est retirée du navigateur après son envoi : une interruption ne
 * provoque donc ni perte ni doublon.
 * @param {{load: Function, save: Function}} storage
 * @param {import('../../../../shared/services/api/api.js').Api} api
 */
export async function importBrowserIdeas(storage, api) {
  const ideas = storage.load('ideas', []);
  // La plus récente était en tête ; l'API les conserve de la plus ancienne à la plus récente.
  while (ideas.length > 0) {
    const { title, note, stage } = ideas.at(-1);
    await api.call('createIdea', { body: { title, note, stage } });
    ideas.pop();
    storage.save('ideas', ideas);
  }
}
