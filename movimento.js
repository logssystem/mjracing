(() => {
  const ride = document.getElementById('ride');
  const pictures = [...ride.querySelectorAll('.ride-images img')];
  const tabs = [...ride.querySelectorAll('[data-scene]')];
  const caption = document.getElementById('ride-caption');
  const captions = [caption.textContent, 'De perfil, o suporte da placa acompanha a parte inferior da rabeta.', 'A faixa de luz acompanha o recorte da rabeta da S1000 RR.'];
  const toggle = document.getElementById('ride-play');
  document.getElementById('ride-whole').addEventListener('click', () => {
    select(0);
    document.getElementById('camera-reset').click();
  });
  const filmButton = document.getElementById('load-lamp-film');
  filmButton.onclick = () => {
    const screen = document.getElementById('lamp-screen');
    const existing = screen.querySelector('iframe');
    if (existing) {
      existing.remove();
      filmButton.textContent = '▷ Assistir ao vídeo da MJ · BMW 2020/2021';
      return;
    }
    const player = document.createElement('iframe');
    player.src = 'https://www.youtube-nocookie.com/embed/u4FGbejDoyk?autoplay=1';
    player.title = 'Vídeo da MJ Racing sobre a lanterna da BMW S1000 RR';
    player.allow = 'autoplay; fullscreen; picture-in-picture';
    player.allowFullscreen = true;
    screen.append(player);
    filmButton.textContent = 'Fechar vídeo';
  };
  window.addEventListener('hashchange', () => {
    if (document.querySelector('#lamp-screen iframe')) filmButton.click();
  });
  const lightbox = document.getElementById('piece-photo');
  const story = document.getElementById('photo-story');
  const detail = document.getElementById('story-caption');
  const steps = Array.from(document.querySelectorAll('.factory-strip figure'));
  let activeStep = 0;
  function showStep(index) {
    activeStep = (index + steps.length) % steps.length;
    const figure = steps[activeStep];
    const source = figure.querySelector('img');
    const full = lightbox.querySelector('img');
    full.src = source.currentSrc || source.src;
    full.alt = source.alt;
    document.getElementById('piece-photo-name').textContent = figure.querySelector('figcaption').firstChild.textContent;
    detail.textContent = figure.dataset.description;
    document.getElementById('story-position').textContent = (activeStep + 1) + ' de ' + steps.length;
    story.hidden = false;
    if (!lightbox.open) lightbox.showModal();
  }
  steps.forEach((figure,index) => {
    const frame = document.createElement('button');
    frame.type = 'button';
    frame.className = 'story-frame';
    frame.setAttribute('aria-label','Ampliar foto: ' + figure.querySelector('img').alt);
    frame.setAttribute('aria-haspopup','dialog');
    figure.prepend(frame);
    frame.append(figure.querySelector('img'));
    frame.onclick = () => showStep(index);
  });
  story.querySelector('[data-back]').onclick = () => showStep(activeStep - 1);
  story.querySelector('[data-next]').onclick = () => showStep(activeStep + 1);
  lightbox.addEventListener('keydown', event => {
    if (story.hidden || !['ArrowLeft','ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    showStep(activeStep + (event.key === 'ArrowRight' ? 1 : -1));
  });
  lightbox.addEventListener('close', () => { story.hidden = true; });
  document.querySelectorAll('.piece-frame').forEach(button => {
    button.addEventListener('click', () => {
      const image = button.querySelector('img');
      const full = lightbox.querySelector('img');
      full.src = image.currentSrc || image.src;
      full.alt = image.alt;
      document.getElementById('piece-photo-name').textContent = image.alt;
      lightbox.showModal();
    });
  });
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = motion.matches;
  let visible = false;
  let current = 0;
  let timer;

  function schedule() {
    clearTimeout(timer);
    const running = visible && !paused && !document.hidden && !document.querySelector('dialog[open]') && document.getElementById('search-form').hidden;
    ride.classList.toggle('running', running);
    toggle.textContent = paused ? '▷' : 'Ⅱ';
    toggle.setAttribute('aria-label', paused ? 'Reproduzir cenas' : 'Pausar cenas');
    if (running) timer = setTimeout(() => show(current + 1), 7200);
  }
  function show(index) {
    current = (index + tabs.length) % tabs.length;
    tabs.forEach((tab, i) => {
      const selected = i === current;
      tab.setAttribute('aria-pressed', String(selected));
      pictures[i].classList.toggle('on', selected);
      pictures[i].setAttribute('aria-hidden', String(!selected));
    });
    caption.textContent = captions[current];
    schedule();
  }
  function select(index) {
    paused = true;
    show(index);
  }
  tabs.forEach((tab, i) => tab.addEventListener('click', () => select(i)));
  toggle.addEventListener('click', () => { paused = !paused; schedule(); });
  let touch;
  ride.addEventListener('touchstart', event => { touch = event.touches.length === 1 ? event.touches[0] : null; }, {passive:true});
  ride.addEventListener('touchend', event => {
    if (!touch) return;
    const end = event.changedTouches[0];
    const dx = end.clientX - touch.clientX;
    if (Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(end.clientY - touch.clientY)) select(current + (dx < 0 ? 1 : -1));
    touch = null;
  }, {passive:true});
  ride.addEventListener('touchcancel', () => { touch = null; });
  motion.addEventListener('change', () => { paused = motion.matches; schedule(); });
  document.addEventListener('visibilitychange', schedule);
  const overlayObserver = new MutationObserver(schedule);
  document.querySelectorAll('dialog,#search-form').forEach(el => overlayObserver.observe(el, {attributes:true, attributeFilter:['open','hidden']}));
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; schedule(); }, {threshold:.25}).observe(ride);
  schedule();
})();
