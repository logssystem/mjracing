(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const menu = byId('navigation');
  const menuButton = byId('menu-toggle');
  const search = byId('search-form');
  const searchButton = byId('search-toggle');
  const intro = byId('brand-intro');
  const sound = byId('lion-roar');
  const soundButton = byId('intro-sound');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const scripts = new Map();
  const release = new URL(document.currentScript.src).search;
  let fadeTimer, closeTimer, soundAttempt = 0;
  let currentView, routeVersion = 0, requestedProduct, requestedSearch;

  function read(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  function rememberMute(mute) {
    try { localStorage.setItem('mj.abertura.muda', String(mute)); } catch {}
  }
  function stopSound() {
    soundAttempt++;
    sound.pause();
    sound.currentTime = 0;
    soundButton.textContent = 'Ativar som';
  }
  function finishIntro() {
    clearTimeout(fadeTimer);
    clearTimeout(closeTimer);
    stopSound();
    if (intro.open) intro.close();
    intro.classList.remove('docking', 'playing');
    document.body.classList.remove('intro-open');
    document.body.classList.add('presentation-ready');
  }
  function startIntro(withSound) {
    if (!intro.showModal) return;
    clearTimeout(fadeTimer);
    clearTimeout(closeTimer);
    stopSound();
    intro.classList.remove('docking', 'playing');
    if (!intro.open) intro.showModal();
    document.body.classList.add('intro-open');
    // Restart the movement when someone enables the recording during the opening.
    void intro.offsetWidth;
    intro.classList.add('playing');
    if (withSound) {
      const attempt = soundAttempt;
      sound.volume = 0.74;
      sound.play().then(() => {
        if (attempt === soundAttempt) soundButton.textContent = 'Silenciar';
      }).catch(() => {
        if (attempt === soundAttempt) soundButton.textContent = 'Ativar som';
      });
    }
    fadeTimer = setTimeout(() => {
      const origin = intro.querySelector('.intro-flight').getBoundingClientRect();
      const target = document.querySelector('.header .brand-logo').getBoundingClientRect();
      intro.style.setProperty('--dock-x', (target.left + target.width / 2 - origin.left - origin.width / 2) + 'px');
      intro.style.setProperty('--dock-y', (target.top + target.height / 2 - origin.top - origin.height / 2) + 'px');
      intro.style.setProperty('--dock-scale', String(target.width / origin.width));
      intro.classList.add('docking');
      document.body.classList.add('presentation-ready');
      closeTimer = setTimeout(finishIntro, reduceMotion.matches ? 0 : 650);
    }, reduceMotion.matches ? 2300 : 1330);
  }
  byId('intro-skip').onclick = finishIntro;
  intro.addEventListener('cancel', event => { event.preventDefault(); finishIntro(); });
  soundButton.onclick = () => {
    if (!sound.paused) {
      rememberMute(true);
      stopSound();
    } else {
      rememberMute(false);
      startIntro(true);
    }
  };
  byId('replay-intro').onclick = () => startIntro(true);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && intro.open) finishIntro();
  });
  window.addEventListener('pagehide', () => { if (intro.open) finishIntro(); });

  function loadScript(path) {
    if (!scripts.has(path)) {
      const task = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = path + release;
        script.onload = resolve;
        script.onerror = () => {
          script.remove();
          scripts.delete(path);
          reject(new Error(path));
        };
        document.head.append(script);
      });
      scripts.set(path, task);
    }
    return scripts.get(path);
  }
  async function loadShop() {
    await Promise.all([loadScript('catalogo.js'),loadScript('aplicacoes.js')]);
    await loadScript('app.js');
  }
  window.mjLoadShop = loadShop;
  async function loadGarage() {
    await loadShop();
    await Promise.all(['perspectiva.js', 'peca-3d.js'].map(loadScript));
    await loadScript('garage.js');
  }
  function toggleMenu(open) {
    menu.classList.toggle('open', open);
    menuButton.setAttribute('aria-expanded', String(open));
    menuButton.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
  }
  function toggleSearch(open) {
    search.hidden = !open;
    searchButton.setAttribute('aria-expanded', String(open));
    if (open) byId('search').focus();
  }
  function showError(retry) {
    const status = byId('route-status');
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Tentar novamente';
    button.onclick = retry;
    status.replaceChildren('Não foi possível carregar esta área. ', button);
    status.hidden = false;
  }
  function anchor() { return location.hash.slice(1).split('/')[0] || 'inicio'; }
  function getView(id) {
    const group = byId(id)?.closest('[data-view]');
    return group?.dataset.view || 'inicio';
  }
  function moveTo(element, focus) {
    if (focus) {
      if (!element.hasAttribute('tabindex')) element.tabIndex = -1;
      element.focus({preventScroll:true});
    }
    element.scrollIntoView({block:'start', behavior:'instant'});
  }
  async function render(focus) {
    const id = anchor();
    const version = ++routeVersion;
    currentView = getView(id);
    const view = currentView;
    document.body.classList.toggle('home-page', view === 'inicio');
    const status = byId('route-status');
    status.hidden = true;
    if (view !== 'garagem') requestedProduct = undefined;
    if (view !== 'catalogo') requestedSearch = undefined;
    if (byId('product-dialog').open && !location.hash.startsWith('#catalogo/ficha/')) byId('product-dialog').close();
    for (const region of document.querySelectorAll('[data-view]')) region.hidden = region.dataset.view !== view;
    const active = id === 'contato' ? id : ['marca','avaliacoes'].includes(id) ? 'marca' : view;
    for (const link of menu.querySelectorAll('a')) {
      if (link.hash === '#' + active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    toggleMenu(false);
    toggleSearch(false);
    document.title = ({inicio:'MJ Racing — Acessórios para motos',catalogo:'Catálogo de acessórios | MJ Racing',garagem:'Garagem | MJ Racing',caderno:'BMW S1000 RR · Caderno de montagem | MJ Racing'})[view];
    const target = byId(id)?.closest('[data-view]') ? byId(id) : byId(view);
    if (focus || id !== 'inicio') moveTo(target, focus);
    try {
      if (view === 'catalogo') await loadShop();
      if (view === 'garagem') {
        if(!window.resumeGarage)byId('model-match-count').textContent='Carregando os modelos da MJ…';
        await loadGarage();
      }
      if (version !== routeVersion) return;
      if (view === 'catalogo') {
        const [,area,code]=location.hash.split('/');
        window.mjCatalogArea(area || '');
        if(area==='ficha' && byId('product-dialog') && window.mjOpenSheet(code)) return;
      }
      if (requestedSearch !== undefined) {
        window.mjSearch(requestedSearch);
        requestedSearch = undefined;
      }
      if (requestedProduct) {
        window.showInGarage(requestedProduct.id, requestedProduct.model, requestedProduct.preferences, requestedProduct.companion);
        requestedProduct = undefined;
      } else if (view === 'garagem') {
        const [route,options]=location.hash.split('?');
        const [,model,id]=route.split('/');
        const item=id && window.garageListsProduct(id,model);
        if(item){
          window.openSharedPiece(id,model,new URLSearchParams(options));
          history.replaceState(history.state,'','#garagem');
        }
        else window.resumeGarage();
      }
      if (view === 'inicio') window.restoreShowBike?.();
    } catch {
      if (version === routeVersion) showError(() => render(true));
    }
  }
  function navigate(id) {
    if (location.hash === '#' + id) render(true);
    else location.hash = id;
  }
  window.openGarageProduct = (id,model,preferences,companion) => {
    requestedProduct = {id,model,preferences,companion};
    navigate('garagem');
  };
  search.onsubmit = event => {
    event.preventDefault();
    requestedSearch = byId('search').value.trim();
    navigate('catalogo');
  };
  searchButton.setAttribute('aria-controls', 'search-form');
  searchButton.onclick = () => { toggleMenu(false); toggleSearch(search.hidden); };
  menuButton.onclick = () => { toggleSearch(false); toggleMenu(!menu.classList.contains('open')); };
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (!search.hidden) { toggleSearch(false); searchButton.focus(); }
    else if (menu.classList.contains('open')) { toggleMenu(false); menuButton.focus(); }
  });
  try {
    const rows = JSON.parse(read('mj-racing.cart.v1') || '[]');
    if (Array.isArray(rows)) byId('cart-count').textContent = rows.reduce((sum, row) => sum + Math.min(99, Math.max(0, Math.floor(Number(row?.qty)) || 0)), 0);
  } catch {}
  async function openCart() {
    toggleMenu(false);
    toggleSearch(false);
    try {
      await loadShop();
      const cart = byId('cart-dialog');
      if (!cart.open) cart.showModal();
    } catch { showError(openCart); }
  }
  byId('cart-toggle').onclick = openCart;
  document.querySelector('.skip').onclick = event => {
    event.preventDefault();
    moveTo(byId('conteudo'), true);
  };
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (link && link.hash === location.hash && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      render(true);
    }
  });
  window.addEventListener('hashchange', () => {
    if (intro.open) finishIntro();
    render(true);
  });
  render(false);
  let sawIntro=false;
  try { sawIntro=sessionStorage.getItem('mj.intro.seen')==='1'; } catch {}
  if (!sawIntro && anchor() === 'inicio' && !motoMJ.model && !reduceMotion.matches && !document.hidden && intro.showModal) {
    try { sessionStorage.setItem('mj.intro.seen','1'); } catch {}
    startIntro(read('mj.abertura.muda') !== 'true');
  } else {
    document.body.classList.add('presentation-ready');
  }
})();
