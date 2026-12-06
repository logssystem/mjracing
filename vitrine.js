(() => {
  const stage = document.querySelector('#inicio');
  const board = stage.querySelector('.part-board');
  const frames = [...board.querySelectorAll('[data-frame]')];
  const choices = [...stage.querySelectorAll('[data-area]')];
  const play = document.querySelector('#show-play');
  const zoom = document.querySelector('#zoom-part');
  const photo = document.querySelector('#part-window');
  const link = document.querySelector('#area-catalog');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const areas = [
    {key:'guidao', title:'Peso de guidão', action:'Ver peças de guidão'},
    {key:'motor', title:'Slider de motor', action:'Ver peças de motor'},
    {key:'traseira', title:'Lanterna integrada', action:'Ver peças de traseira'},
    {key:'roda', title:'Tampa da válvula do pneu', action:'Ver peças de roda'}
  ];
  let index = 0;
  let paused = motion.matches;
  let visible = false;
  let timer, pointerFrame;
  for (const frame of frames) {
    const detail = frame.querySelector('img').cloneNode();
    detail.className = 'depth-layer';
    detail.setAttribute('aria-hidden','true');
    detail.alt = '';
    frame.append(detail);
  }
  function schedule() {
    clearTimeout(timer);
    play.textContent = paused ? 'Reproduzir sequência' : 'Pausar sequência';
    play.classList.toggle('paused', paused);
    if (paused || !visible || document.hidden || document.querySelector('dialog[open]') ||
        !document.querySelector('#search-form').hidden || stage.closest('[data-view]').hidden) return;
    timer = setTimeout(() => show((index + 1) % areas.length), 5200);
  }
  function magnify(on) {
    photo.classList.toggle('magnified', on);
    zoom.setAttribute('aria-pressed', String(on));
    zoom.textContent = on ? 'Ver foto inteira' : 'Ampliar detalhe';
  }
  function show(next) {
    index = next;
    const area = areas[index];
    magnify(false);
    for (const frame of frames) {
      const selected = frame.dataset.frame === area.key;
      frame.classList.toggle('current', selected);
      frame.setAttribute('aria-hidden', String(!selected));
    }
    for (const button of choices) button.setAttribute('aria-pressed', String(button.dataset.area === area.key));
    document.querySelector('#part-name').textContent = area.title;
    link.textContent = area.action;
    link.href = '#catalogo/' + area.key;
    setCamera(area.key);
    schedule();
  }
  for (const button of choices) button.onclick = () => {
    paused = true;
    if (button.classList.contains('pin')) board.querySelector('[data-area="'+button.dataset.area+'"]').focus({preventScroll:true});
    show(areas.findIndex(area => area.key === button.dataset.area));
  };
  zoom.onclick = () => {
    paused = true;
    magnify(!photo.classList.contains('magnified'));
    schedule();
  };
  play.onclick = () => {
    paused = !paused;
    if (!paused) show((index + 1) % areas.length);
    else schedule();
  };
  stage.addEventListener('focusin', event => {
    if (event.target !== play && event.target !== stage) { paused = true; schedule(); }
  });
  function resetDepth() {
    cancelAnimationFrame(pointerFrame);
    photo.style.setProperty('--dx','0px');
    photo.style.setProperty('--dy','0px');
  }
  photo.addEventListener('pointermove', event => {
    if (motion.matches || event.pointerType !== 'mouse') return;
    cancelAnimationFrame(pointerFrame);
    pointerFrame = requestAnimationFrame(() => {
      const bounds = photo.getBoundingClientRect();
      photo.style.setProperty('--dx', (4 * ((event.clientX-bounds.left)/bounds.width - .5)) + 'px');
      photo.style.setProperty('--dy', (4 * ((event.clientY-bounds.top)/bounds.height - .5)) + 'px');
    });
  });
  photo.addEventListener('pointerleave',resetDepth);
  const bike = document.querySelector('.bike-travel');
  const bikePicker = document.querySelector('#show-bike');
  mapPinLabels();
  function mapPinLabels() {
    for (const pin of stage.querySelectorAll('.pin')) pin.dataset.label = areas.find(a => a.key === pin.dataset.area).title;
  }
  link.addEventListener('click', () => {
    const model = motoMJ.exemplos[bikePicker.value];
    motoMJ.vehicle(model,model === motoMJ.model ? motoMJ.year : '');
  });
  const bikeProfiles = {
    cb1000: [[64,20],[51,60],[18,31],[21,76]],
    f800: [[64,20],[49,66],[16,28],[21,76]],
    s1000: [[65,28],[50,58],[16,24],[19,76]]
  };
  const map = stage.querySelector('.bike-map');
  const carriage = map.querySelector('.camera-carriage');
  const rear = map.querySelector('.rear-shot');
  const target = document.querySelector('#camera-target');
  const cameraBar = stage.querySelector('.camera-bar');
  const reset = document.querySelector('#camera-reset');
  const valve = document.querySelector('#valve-close');
  const axle = document.querySelector('#axle-close');
  const angleButton = document.querySelector('#bike-angle');
  let front=false;
  function sideView() {
    front=false;angleButton.textContent='Ver de frente ↗';angleButton.setAttribute('aria-pressed','false');
    const key=bike.dataset.current || 'cb1000';
    bike.querySelector('img').src='assets/garage/'+key+'.webp';
    bike.querySelector('img').alt='Vista lateral de referência · '+bikePicker.selectedOptions[0].text;
  }
  angleButton.onclick=()=>{
    paused=true;
    const wasFront=front;
    setCamera('');
    if(!wasFront){
      front=true;const key=bike.dataset.current || 'cb1000';
      bike.querySelector('img').src='assets/garage/'+key+'-front.webp';
      bike.querySelector('img').alt='Vista ilustrativa em três quartos dianteiro · '+bikePicker.selectedOptions[0].text;
      angleButton.textContent='Ver de lado ↙';angleButton.setAttribute('aria-pressed','true');
      for(const pin of map.querySelectorAll('.pin'))pin.hidden=true;
    }
    schedule();
  };
  const shots = {
    cb1000: {file:'f9096209f2e37885', caption:'Rabeta em ângulo · galeria CB 1000R / CBR 1000RR', detail:'38b55c11e04f60b4', title:'Eliminador de rabeta', alt:'Suporte de placa por baixo da rabeta'},
    s1000: {file:'b7698c8433d99920', caption:'Três quartos traseiro · galeria S1000 RR', detail:'5e820f28e3672a97', title:'Lanterna integrada', alt:'Lanterna da galeria S1000 RR vista de trás'}
  };
  let camera = '', cameraVersion = 0;
  function revealShot(file, label, framing, version) {
    const image = new Image();
    image.src = 'assets/catalogo/'+file+'.webp';
    image.decode().then(() => {
      if (version !== cameraVersion) return;
      image.alt = label;
      rear.replaceChildren(image);
      target.hidden=true;
      rear.hidden = false;
      rear.setAttribute('aria-hidden','false');
      rear.dataset.model = framing;
      void rear.offsetWidth;
      rear.classList.add('visible');
      document.querySelector('#camera-caption').textContent = label;
    }).catch(() => {
      if (version === cameraVersion && framing === 'valve') setCamera('roda');
    });
  }
  function setCamera(region) {
    camera = region;
    if(front) sideView();
    angleButton.hidden=Boolean(region);
    const version = ++cameraVersion;
    const model = bike.dataset.current || 'cb1000';
    const motorPhotos={cb1000:'2c052ff10a56ae08',f800:'6118fcb248ca411f',s1000:'8a797d9998c33d42'};
    for(const img of board.querySelectorAll('[data-frame=motor] img'))img.src='assets/catalogo/'+motorPhotos[model]+'.webp';
    board.querySelector('[data-frame=motor] img').alt='Slider montado na moto fotografada na galeria da ficha';
    const scale = ({guidao:1.55,motor:1.65,traseira:1.85,roda:2.3})[region] || 1;
    const i = areas.findIndex(area => area.key === region);
    const [x,y] = bikeProfiles[model][i] || [50,50];
    const offset = n => Math.min(0, Math.max(100*(1-scale),50-n*scale));
    carriage.style.transform = 'translate('+offset(x)+'%,'+offset(y)+'%) scale('+scale+')';
    target.hidden=!region || !paused;
    if(!target.hidden){
      target.style.left=(x*scale+offset(x))+'%';target.style.top=(y*scale+offset(y))+'%';
      target.textContent=({guidao:'Ponta do guidão',motor:'Região do slider',traseira:'Rabeta',roda:'Roda traseira'})[region];
    }
    for (const pin of map.querySelectorAll('.pin')) pin.hidden = Boolean(region);
    cameraBar.hidden = !region;
    valve.hidden = region !== 'roda';
    axle.hidden=region!=='roda' || model!=='s1000';
    axle.setAttribute('aria-pressed','false');axle.textContent='Ver o eixo';
    valve.setAttribute('aria-pressed','false');
    valve.textContent = 'Ver a tampinha';
    const caption = document.querySelector('#camera-caption');
    caption.textContent = ({guidao:'Comandos e ponta do guidão',motor:'Vista lateral do motor',traseira:'Rabeta · aproximação lateral',roda:'Roda traseira · região da válvula'})[region] || '';
    rear.classList.remove('visible');
    rear.setAttribute('aria-hidden','true');
    if (areas[index].key !== 'traseira') return;
    const shot = shots[model];
    const detail = shot || shots.s1000;
    const panel = board.querySelector('[data-frame=traseira]');
    for (const image of panel.querySelectorAll('img')) image.src = 'assets/catalogo/'+detail.detail+'.webp';
    panel.querySelector('img').alt = detail.alt;
    document.querySelector('#part-name').textContent = shot ? shot.title : 'Lanterna · exemplo na S1000 RR';
    if (!shot || region !== 'traseira') return;
    revealShot(shot.file, shot.caption, model, version);
  }
  valve.onclick = () => {
    paused = true;
    if (valve.getAttribute('aria-pressed') === 'true') setCamera('roda');
    else {
      axle.setAttribute('aria-pressed','false');axle.textContent='Ver o eixo';
      valve.setAttribute('aria-pressed','true');
      valve.textContent = 'Voltar à roda';
      revealShot('70bfb303c29c2c2d','Tampa da válvula · foto da ficha MJ','valve',++cameraVersion);
    }
    schedule();
  };
  axle.onclick=()=>{
    paused=true;
    if(axle.getAttribute('aria-pressed')==='true') setCamera('roda');
    else {
      valve.setAttribute('aria-pressed','false');valve.textContent='Ver a tampinha';
      axle.setAttribute('aria-pressed','true');axle.textContent='Voltar à roda';
      revealShot('89f7be724532a164','Slider no eixo traseiro · galeria S1000 RR','eixo',++cameraVersion);
    }
    schedule();
  };
  reset.onclick = () => {
    paused = true;
    setCamera('');
    magnify(false);
    map.querySelector('[data-area="'+areas[index].key+'"]').focus({preventScroll:true});
    schedule();
  };
  let bikeChange = 0, departure;
  function enterBike() {
    const ride = bike.getAnimations().find(animation => animation.animationName === 'ride-into-place');
    if (ride && !motion.matches) { ride.currentTime = 0; ride.play(); }
  }
  document.querySelector('#ride-again').onclick = () => { setCamera(''); enterBike(); };
  async function drawBike() {
    const change = ++bikeChange;
    const key = bikePicker.value;
    const source = 'assets/garage/' + key + '.webp';
    const image = new Image();
    image.src = source;
    if (departure) departure.cancel();
    try { await image.decode(); } catch {
      if (change === bikeChange) bikePicker.value = bike.dataset.current || 'cb1000';
      return;
    }
    if (change !== bikeChange) return;
    if (!motion.matches) {
      departure = bike.animate([{transform:'none',opacity:1},{transform:'translateX(17%)',opacity:0}],{duration:210,easing:'ease-in',fill:'forwards'});
      await departure.finished.catch(() => {});
    }
    if (change !== bikeChange) return;
    if (departure) { departure.cancel(); departure = undefined; }
    bike.dataset.current = key;
    const displayed = bike.querySelector('img');
    displayed.src = source;
    displayed.alt = 'Vista lateral de referência da ' + bikePicker.selectedOptions[0].text;
    stage.querySelectorAll('.pin').forEach((pin,i) => {
      const [x,y] = bikeProfiles[key][i];
      pin.style.setProperty('--x',x+'%');
      pin.style.setProperty('--y',y+'%');
    });
    setCamera(camera);
    enterBike();
  }
  bikePicker.onchange = () => {
    const model = motoMJ.exemplos[bikePicker.value];
    motoMJ.vehicle(model, model === motoMJ.model ? motoMJ.year : '');
    drawBike();
  };
  window.restoreShowBike = () => {
    const key = Object.keys(motoMJ.exemplos).find(k => motoMJ.exemplos[k] === motoMJ.model);
    if (key && bikePicker.value !== key) { bikePicker.value = key; drawBike(); }
  };
  window.restoreShowBike();
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  }, {threshold:.2}).observe(board);
  const observer = new MutationObserver(schedule);
  for (const dialog of document.querySelectorAll('dialog')) observer.observe(dialog, {attributes:true,attributeFilter:['open']});
  observer.observe(stage.closest('[data-view]'), {attributes:true,attributeFilter:['hidden']});
  observer.observe(document.querySelector('#search-form'), {attributes:true,attributeFilter:['hidden']});
  document.addEventListener('visibilitychange', schedule);
  motion.addEventListener('change', () => {
    if (motion.matches) { paused = true; resetDepth(); }
    schedule();
  });
  schedule();
})();
