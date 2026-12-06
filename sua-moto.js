/* MJ Racing · "Para a sua moto" no início
   Quando o cliente já escolheu uma moto (Garagem, catálogo ou busca), o
   início mostra as peças dela logo abaixo da abertura. Sem moto salva,
   nada aparece e o catálogo nem é carregado. */
(() => {
  const home = document.getElementById('inicio');
  const ride = document.getElementById('ride');
  if (!home || !ride) return;
  const MAX = 8;
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  // eslint-disable-next-line no-undef
  const saved = () => typeof motoMJ !== 'undefined' ? {model: motoMJ.model, year: motoMJ.year} : {model: '', year: ''};

  const section = document.createElement('section');
  section.className = 'my-bike';
  section.setAttribute('aria-labelledby', 'my-bike-title');
  section.hidden = true;
  ride.after(section);

  /* Mistura categorias: primeiro uma peça de cada tipo, depois o resto */
  function pick(items) {
    const ok = items.filter((x) => x.available);
    const seen = new Set(), first = [], rest = [];
    for (const x of ok) (seen.has(x.category) ? rest : (seen.add(x.category), first)).push(x);
    return [...first, ...rest].slice(0, MAX);
  }

  let shown = '';
  async function update() {
    const {model, year} = saved();
    const key = model + '|' + year;
    if (!model) { section.hidden = true; shown = ''; return; }
    if (key === shown) return;
    /* app.js, ao carregar, reescreve o campo de busca: preserve o que estiver digitado */
    const search = document.getElementById('search');
    const typing = search?.value || '';
    try {
      await window.mjLoadShop?.();
    } catch { return; }
    if (search && typing && search.value !== typing) search.value = typing;
    const result = window.mjPartsFor?.(model, year);
    if (!result || !result.items.length) { section.hidden = true; shown = key; return; }
    shown = key;
    const items = pick(result.items);
    const total = result.items.length;
    const bike = result.bike + (result.year ? ' ' + result.year : '');
    section.innerHTML = `
      <div class="my-bike-head">
        <div>
          <p class="edition">Sua garagem</p>
          <h2 id="my-bike-title">Para a sua <em>${esc(bike)}</em>.</h2>
        </div>
        <p class="my-bike-links">
          <a class="my-bike-all" href="#catalogo">${total > items.length ? `Ver todas as ${total} peças` : 'Abrir no catálogo'} <span aria-hidden="true">→</span></a>
          <a href="#garagem">Trocar moto</a>
        </p>
      </div>
      <ul class="my-bike-list" role="list">
        ${items.map((x) => `
          <li>
            <a class="my-bike-card" href="#catalogo/ficha/${esc(x.id)}">
              <span class="my-bike-photo"><img src="${esc(x.photo)}" alt="" loading="lazy" width="400" height="400"></span>
              <span class="my-bike-kind">${esc(x.category || 'Acessório')}</span>
              <strong>${esc(x.name)}</strong>
              <span class="my-bike-price">${esc(x.price)}${x.pix ? `<small>${esc(x.pix)} no Pix</small>` : ''}</span>
            </a>
          </li>`).join('')}
      </ul>`;
    section.hidden = false;
  }

  /* "Ver todas" deve mostrar todas as peças da moto, sem busca antiga aplicada */
  section.addEventListener('click', (e) => {
    if (e.target.closest('.my-bike-all')) window.mjSearch?.('');
  });

  /* Só carrega o catálogo quando há moto salva, e sem atrasar a abertura */
  const later = window.requestIdleCallback || ((fn) => setTimeout(fn, 600));
  const refresh = () => { if (saved().model) later(() => update()); else update(); };
  addEventListener('hashchange', refresh); // a moto pode ter mudado na Garagem ou no catálogo
  if (document.readyState === 'complete') refresh(); else addEventListener('load', refresh, {once: true});
})();
