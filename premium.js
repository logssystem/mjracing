/* MJ Racing · camada premium: cabeçalho ao rolar, spotlight, revelação e
   resposta visual do carrinho. Progressivo: sem este arquivo, nada quebra. */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');

  /* Cabeçalho com vidro depois de rolar */
  const header = document.querySelector('.header');
  if (header) {
    const sync = () => header.classList.toggle('is-scrolled', scrollY > 8);
    addEventListener('scroll', sync, {passive: true});
    sync();
  }

  /* Spotlight: grava a posição do ponteiro em --mx/--my (com rAF) */
  const track = (el) => {
    let frame = 0;
    el.addEventListener('pointermove', (e) => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const r = el.getBoundingClientRect();
        el.style.setProperty('--mx', `${e.clientX - r.left}px`);
        el.style.setProperty('--my', `${e.clientY - r.top}px`);
      });
    }, {passive: true});
  };

  const ride = document.querySelector('.ride');
  if (ride && finePointer.matches && !reduce.matches) {
    const spot = document.createElement('div');
    spot.className = 'fx-spotlight';
    spot.setAttribute('aria-hidden', 'true');
    ride.append(spot);
    track(ride);
  }

  /* Exemplos da garagem: spotlight por cartão (delegado, sobrevive a re-render) */
  const examples = document.getElementById('garage-examples');
  if (examples && finePointer.matches) {
    examples.addEventListener('pointermove', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const r = b.getBoundingClientRect();
      b.style.setProperty('--mx', `${e.clientX - r.left}px`);
      b.style.setProperty('--my', `${e.clientY - r.top}px`);
    }, {passive: true});
  }

  /* Carrinho: pulso quando o número de itens muda */
  const bagCount = document.querySelector('.header .bag span');
  if (bagCount && !reduce.matches) {
    let last = bagCount.textContent;
    new MutationObserver(() => {
      if (bagCount.textContent === last) return;
      last = bagCount.textContent;
      const bag = bagCount.closest('.bag');
      bag.classList.remove('is-bumped');
      void bag.offsetWidth;
      bag.classList.add('is-bumped');
      setTimeout(() => bag.classList.remove('is-bumped'), 380);
    }).observe(bagCount, {childList: true, characterData: true, subtree: true});
  }

  /* Barra flutuante do carrinho no celular: espelha #cart-count e #cart-total */
  const count = document.getElementById('cart-count');
  const total = document.getElementById('cart-total');
  const toggle = document.getElementById('cart-toggle');
  if (count && total && toggle) {
    const bar = document.createElement('button');
    bar.type = 'button';
    bar.className = 'cart-bar';
    bar.hidden = true;
    bar.innerHTML = '<span class="cart-bar-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 8h12l-1 12H7L6 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg><b></b></span>'
      + '<span class="cart-bar-text"><strong></strong><span></span></span>'
      + '<span class="cart-bar-cta">Ver carrinho <span aria-hidden="true">→</span></span>';
    document.body.append(bar);
    const [badge, title, sum] = [bar.querySelector('b'), bar.querySelector('strong'), bar.querySelector('.cart-bar-text span')];
    let lastN = 0;
    const syncBar = () => {
      const n = parseInt(count.textContent, 10) || 0;
      const label = n === 1 ? '1 peça' : `${n} peças`;
      badge.textContent = n;
      title.textContent = label;
      sum.textContent = total.textContent;
      bar.setAttribute('aria-label', `Abrir carrinho: ${label}, ${total.textContent}`);
      bar.hidden = n === 0;
      document.documentElement.classList.toggle('has-cart-bar', n > 0);
      if (n > lastN && lastN !== 0 && !reduce.matches) {
        bar.classList.remove('is-bumped'); void bar.offsetWidth; bar.classList.add('is-bumped');
      }
      lastN = n;
    };
    bar.addEventListener('click', () => toggle.click());
    const watch = new MutationObserver(syncBar);
    watch.observe(count, {childList: true, characterData: true, subtree: true});
    watch.observe(total, {childList: true, characterData: true, subtree: true});
    syncBar();
  }

  /* Silhueta das fotos do catálogo: marca o cartão quando a foto chega */
  const markLoaded = (img) => img.closest('.product-image')?.classList.add('is-loaded');
  const watchImages = () => document.querySelectorAll('.product-image:not(.is-loaded) img').forEach((img) => {
    if (img.complete) markLoaded(img); // já carregada (ou com erro): nunca deixar escondida
  });
  document.addEventListener('load', (e) => { if (e.target.matches?.('.product-image img')) markLoaded(e.target); }, true);
  document.addEventListener('error', (e) => { if (e.target.matches?.('.product-image img')) markLoaded(e.target); }, true);
  let imgQueued = 0;
  new MutationObserver(() => {
    if (imgQueued) return;
    imgQueued = requestAnimationFrame(() => { imgQueued = 0; watchImages(); });
  }).observe(document.body, {childList: true, subtree: true, attributes: true, attributeFilter: ['src']});
  watchImages();
  document.documentElement.classList.add('fx-ready');

  /* Revelação ao rolar: títulos de seção, avaliações e exemplos da garagem */
  if (reduce.matches || !('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('is-in');
      io.unobserve(entry.target);
    }
  }, {rootMargin: '0px 0px -8% 0px', threshold: 0.08});

  const SELECTOR = [
    '.section-wrap > h2', '.section-wrap > h1', '.lookbook h2', '.production h2',
    '.review-list > *', '#garage-examples button', '#garage-examples h2'
  ].join(',');

  const prepare = (root = document) => {
    const found = [...root.querySelectorAll(SELECTOR)].filter((el) => !el.classList.contains('fx-reveal'));
    found.forEach((el, i) => {
      const r = el.getBoundingClientRect();
      if (r.top < innerHeight && r.bottom > 0) return; // já visível: não esconder
      el.classList.add('fx-reveal');
      el.style.setProperty('--fx-delay', `${Math.min(i % 6, 5) * 70}ms`);
      io.observe(el);
    });
  };

  document.documentElement.classList.add('fx-ready');
  prepare();
  /* A garagem e o caderno são preenchidos depois; observe novos blocos */
  let queued = 0;
  new MutationObserver(() => {
    if (queued) return;
    queued = requestAnimationFrame(() => { queued = 0; prepare(); });
  }).observe(document.getElementById('conteudo') || document.body, {childList: true, subtree: true});
  /* Garantia: nada fica escondido se o observer falhar */
  addEventListener('hashchange', () => setTimeout(() => {
    document.querySelectorAll('.fx-reveal:not(.is-in)').forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.top < innerHeight && r.bottom > 0) el.classList.add('is-in');
    });
  }, 400));
})();
