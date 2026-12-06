/* MJ Racing · busca com sugestões
   Mostra motos e peças enquanto o cliente digita no painel de busca do
   cabeçalho. Ctrl+K (ou Cmd+K) e "/" abrem o painel. Enter sem sugestão
   escolhida mantém a busca completa do catálogo. */
(() => {
  const form = document.getElementById('search-form');
  const input = document.getElementById('search');
  const toggle = document.getElementById('search-toggle');
  if (!form || !input || !toggle) return;

  const norm = (v) => String(v).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const compact = (v) => norm(v).replace(/[^a-z0-9]/g, '');
  /* mesmos apelidos da busca do catálogo (app.js) */
  const searchText = (v) => compact(norm(v)
    .replace(/\b(?:pesinhos?|pesos?)\s+(?:de\s+)?guidao\b/g, 'peso guidao')
    .replace(/\bpesinhos?\b/g, 'peso'));
  const STOP = new Set(['de', 'da', 'do', 'para', 'a', 'o', 'e']);
  const money = (v) => v == null ? 'Sob consulta' : v.toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'});
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

  /* ---------- Interface ---------- */
  const list = document.createElement('div');
  list.id = 'search-suggestions';
  list.className = 'search-suggestions';
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', 'Sugestões de busca');
  list.hidden = true;
  form.append(list);
  const hint = document.createElement('p');
  hint.className = 'search-hint';
  hint.innerHTML = 'Dica: <kbd>Ctrl</kbd> <kbd>K</kbd> abre a busca de qualquer página. Use <kbd>↑</kbd> <kbd>↓</kbd> e <kbd>Enter</kbd> para escolher.';
  form.append(hint);
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-autocomplete', 'list');
  input.setAttribute('aria-controls', list.id);
  input.setAttribute('aria-expanded', 'false');
  input.setAttribute('autocomplete', 'off');

  /* ---------- Dados (carregados sob demanda, como o catálogo) ---------- */
  let data = null, loading = null, typed = '';
  const ready = () => {
    if (data) return Promise.resolve(data);
    if (!loading) {
      loading = (window.mjLoadShop ? window.mjLoadShop() : Promise.resolve()).then(() => {
        /* app.js, ao carregar, copia o filtro do catálogo para #search e apagaria o que o cliente já digitou */
        if (typed && input.value !== typed) input.value = typed;
        /* catalogData é declarado por catalogo.js com const: existe no escopo global */
        // eslint-disable-next-line no-undef
        const cat = typeof catalogData !== 'undefined' ? catalogData : null;
        if (!cat) throw new Error('catálogo indisponível');
        const models = [];
        for (const [brandId, brand] of Object.entries(cat.brands)) {
          for (const [id, name] of Object.entries(brand.models)) {
            const full = `${brand.name} ${name}`;
            models.push({id, brandId, full, key: searchText(full), keyModel: searchText(name)});
          }
        }
        const modelById = new Map(models.map((m) => [m.id, m]));
        const counts = new Map();
        const products = cat.products.map((p) => {
          for (const m of p.models) counts.set(m, (counts.get(m) || 0) + 1);
          const fits = p.models.map((id) => modelById.get(id)?.full).filter(Boolean);
          return {
            p, fits,
            key: searchText([p.name, p.sku, p.category, ...fits].join(' ')),
            nameKey: searchText(p.name),
            photo: p.images?.length && cat.photos[p.images[0]] ? `assets/catalogo/${cat.photos[p.images[0]].file}.webp` : '',
          };
        });
        for (const m of models) m.count = counts.get(m.id) || 0;
        data = {models, products, modelById};
        return data;
      });
      loading.catch(() => { loading = null; });
    }
    return loading;
  };

  /* ---------- Busca ---------- */
  const savedModel = () => (typeof motoMJ !== 'undefined' && motoMJ.model) || ''; // eslint-disable-line no-undef

  function suggest(query) {
    const q = query.trim();
    const code = q.replace(/^#\s*/, '');
    const words = norm(q).split(/\s+/).filter((w) => w && !STOP.has(w)).map(searchText).filter(Boolean);
    const out = {models: [], products: []};
    if (/^\d+$/.test(code)) {
      const hit = data.products.find((x) => x.p.id === code);
      if (hit) out.products.push(hit);
    }
    if (!words.length) return out;
    const mine = savedModel();

    out.models = data.models
      .filter((m) => m.count && words.every((w) => m.key.includes(w)))
      .map((m) => ({m, score: (m.keyModel.startsWith(words[0]) ? 2 : 0) + (m.id === mine ? 3 : 0) + Math.min(m.count, 20) / 20}))
      .sort((a, b) => b.score - a.score).slice(0, 3).map((x) => x.m);

    const seen = new Set(out.products.map((x) => x.p.id));
    out.products.push(...data.products
      .filter((x) => !seen.has(x.p.id) && words.every((w) => x.key.includes(w)))
      .map((x) => ({x, score:
        (x.nameKey.startsWith(words[0]) ? 4 : 0) +
        (words.every((w) => x.nameKey.includes(w)) ? 3 : 0) +
        (mine && x.p.models.includes(mine) ? 2 : 0) +
        (x.p.available === false ? -2 : 0)}))
      .sort((a, b) => b.score - a.score).slice(0, 6).map((r) => r.x));
    return out;
  }

  /* ---------- Desenho da lista ---------- */
  let options = [], active = -1, lastQuery = null;

  function render(query) {
    const q = query.trim();
    if (q.length < 2 && !/^#?\d+$/.test(q)) return close();
    if (!data) {
      list.innerHTML = '<p class="search-empty">Carregando o catálogo…</p>';
      open();
      ready().then(() => { if (input.value === query) render(query); }).catch(() => {
        list.innerHTML = '<p class="search-empty">Não foi possível carregar as sugestões. Use Pesquisar.</p>';
      });
      return;
    }
    if (q === lastQuery && !list.hidden) return;
    lastQuery = q;
    const {models, products} = suggest(q);
    let html = '', i = 0;
    const opt = (kind, value, inner) => `<div role="option" id="sug-${i++}" class="sug sug-${kind}" data-kind="${kind}" data-value="${esc(value)}" aria-selected="false">${inner}</div>`;
    if (models.length) {
      html += '<p class="sug-group" role="presentation">Motos</p>';
      for (const m of models) {
        html += opt('model', m.id,
          `<span class="sug-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="6" cy="16" r="3.5"/><circle cx="18" cy="16" r="3.5"/><path d="M6 16l4-7h5l3 7M10 9 8.5 6H6m9 3 1-3h2.5"/></svg></span>` +
          `<span class="sug-main"><strong>${esc(m.full)}</strong><span>${m.count} ${m.count === 1 ? 'peça' : 'peças'} para esta moto</span></span><span class="sug-go" aria-hidden="true">→</span>`);
      }
    }
    if (products.length) {
      html += '<p class="sug-group" role="presentation">Peças</p>';
      for (const x of products) {
        const fit = x.fits.length ? x.fits[0] + (x.fits.length > 1 ? ` + ${x.fits.length - 1}` : '') : 'Linha MJ Racing';
        html += opt('product', x.p.id,
          `<span class="sug-thumb">${x.photo ? `<img src="${esc(x.photo)}" alt="" loading="lazy" width="48" height="48">` : ''}</span>` +
          `<span class="sug-main"><strong>${esc(x.p.name)}</strong><span>${esc(fit)} · Ficha #${esc(x.p.id)}</span></span>` +
          `<span class="sug-price">${esc(money(x.p.price))}</span>`);
      }
    }
    html += opt('all', q, `<span class="sug-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 4.5 4.5"/></svg></span>` +
      `<span class="sug-main"><strong>Ver todos os resultados para “${esc(q)}”</strong><span>${esc(scope())}</span></span>`);
    if (!models.length && !products.length) html = '<p class="search-empty">Nenhuma sugestão. Tente o nome da moto ou da peça.</p>' + html;
    list.innerHTML = html;
    options = [...list.querySelectorAll('[role=option]')];
    setActive(-1);
    open();
  }

  /* a busca completa do catálogo mantém a moto salva como filtro: avise */
  function scope() {
    const bike = data.modelById.get(savedModel());
    if (!bike) return 'Abre o catálogo com a busca completa';
    const q = input.value.trim();
    const words = norm(q).split(/\s+/).filter((w) => w && !STOP.has(w)).map(searchText).filter(Boolean);
    const inBike = data.products.some((x) => x.p.models.includes(bike.id) && words.every((w) => x.key.includes(w)));
    const anywhere = !inBike && data.products.some((x) => words.every((w) => x.key.includes(w)));
    return anywhere ? `Nenhuma para ${bike.full}: busca em todas as motos` : `No catálogo filtrado para ${bike.full}`;
  }

  function open() { list.hidden = false; input.setAttribute('aria-expanded', 'true'); form.classList.add('has-suggestions'); }
  function close() {
    list.hidden = true; list.replaceChildren(); lastQuery = null; options = []; active = -1;
    input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant');
    form.classList.remove('has-suggestions');
  }
  function setActive(i) {
    options.forEach((o, k) => o.setAttribute('aria-selected', String(k === i)));
    active = i;
    if (i >= 0) { input.setAttribute('aria-activedescendant', options[i].id); options[i].scrollIntoView({block: 'nearest'}); }
    else input.removeAttribute('aria-activedescendant');
  }

  /* ---------- Ações ---------- */
  function choose(el) {
    const {kind, value} = el.dataset;
    if (kind === 'all') { close(); form.requestSubmit(); return; }
    close();
    if (kind === 'product') {
      const target = '#catalogo/ficha/' + value;
      if (location.hash === target) window.mjOpenSheet?.(value);
      else location.hash = target;
    } else if (kind === 'model') {
      if (typeof motoMJ !== 'undefined') motoMJ.vehicle(value, ''); // eslint-disable-line no-undef
      if (location.hash === '#catalogo') { window.mjCatalogArea?.(''); toggle.click(); }
      else location.hash = '#catalogo';
    }
  }

  let timer = 0;
  input.addEventListener('input', () => {
    typed = input.value; clearTimeout(timer); timer = setTimeout(() => render(input.value), 90); });
  input.addEventListener('focus', () => { ready().catch(() => {}); if (input.value.trim()) render(input.value); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (list.hidden) { render(input.value); if (list.hidden) return; }
      e.preventDefault();
      if (!options.length) return;
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setActive(active < 0 ? (step > 0 ? 0 : options.length - 1) : (active + step + options.length) % options.length);
    } else if (e.key === 'Enter' && active >= 0) {
      e.preventDefault();
      choose(options[active]);
    } else if (e.key === 'Escape' && !list.hidden) {
      /* primeiro fecha as sugestões; o próximo Esc fecha o painel (inicio.js) */
      e.preventDefault(); e.stopPropagation();
      close();
    }
  });
  list.addEventListener('mousedown', (e) => e.preventDefault()); // mantém o foco no campo
  list.addEventListener('click', (e) => { const el = e.target.closest('[role=option]'); if (el) choose(el); });
  list.addEventListener('mousemove', (e) => {
    const el = e.target.closest('[role=option]');
    const i = options.indexOf(el);
    if (i >= 0 && i !== active) setActive(i);
  });
  form.addEventListener('submit', close);
  new MutationObserver(() => { if (form.hidden) close(); }).observe(form, {attributes: true, attributeFilter: ['hidden']});

  /* Ctrl+K / Cmd+K e "/" abrem o painel de busca */
  document.addEventListener('keydown', (e) => {
    const typing = /^(input|textarea|select)$/i.test(e.target.tagName) || e.target.isContentEditable;
    const combo = (e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k';
    if (!combo && !(e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey)) return;
    if (document.querySelector('dialog[open]:modal')) return;
    e.preventDefault();
    if (form.hidden) toggle.click();
    input.focus(); input.select();
  });
})();
