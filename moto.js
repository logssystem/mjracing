// The showcase, catalog and garage share a vehicle. Draft builds stay separate per model.
const motoMJ = (() => {
  const key = 'mj.montagens.v1';
  const exemplos = {cb1000:'233', f800:'345', s1000:'347'};
  let state;
  try { state = JSON.parse(localStorage.getItem(key)); } catch {}
  if (!state || typeof state !== 'object' || Array.isArray(state)) state = {};
  if (!state.builds || typeof state.builds !== 'object' || Array.isArray(state.builds)) state.builds = {};
  function save() { try { localStorage.setItem(key, JSON.stringify(state)); } catch {} }
  function vehicle(model, year = '') {
    state.model = String(model || '');
    state.year = /^\d{4}$/.test(year) ? String(year) : '';
    save();
  }
  return {
    exemplos, vehicle,
    get model() { return typeof state.model === 'string' ? state.model : ''; },
    get year() { return String(state.year || ''); },
    draft(model) { return state.builds[model || 'geral'] || {}; },
    store(model, choice, kit) {
      state.builds[model || 'geral'] = {choice, kit};
      save();
    }
  };
})();
