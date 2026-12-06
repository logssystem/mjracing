(() => {
  const get = id => document.getElementById(id);
  const path = file => 'assets/catalogo/' + file + '.webp';
  const chapters = [
    {label:'Rabeta', name:'Lanterna integrada', id:'9989',
      text:'Veja onde o suporte termina de perfil e como a faixa de luz aparece de trás.',
      views:[
        ['Três quartos','b7698c8433d99920','Vista em três quartos da moto da ficha da lanterna.'],
        ['Perfil','c64b3f9bc348f79c','O suporte de placa acompanha a parte inferior da rabeta.'],
        ['Luz acesa','5e820f28e3672a97','A faixa âmbar acesa, vista por trás da moto.'],
        ['Na bancada','79e3e8d68d9d7c89','Lanterna, suporte e componentes fotografados para a ficha.']]},
    {label:'Eixo traseiro', name:'Slider de roda', id:'25563',
      text:'Siga o eixo de uma ponta à outra. A vista de trás mostra quanto as pontas aparecem de cada lado da roda.',
      views:[
        ['Na balança','89f7be724532a164','Ponta do slider junto ao eixo da roda traseira.'],
        ['Visto de trás','b3f0ef28970ba600','As duas pontas vistas por trás do pneu.'],
        ['Conjunto','36c983a0ec70d52b','Haste do eixo e pontas vermelhas na bancada.'],
        ['Medidas da ponta','6fd158965cbea3fa','Na foto cotada da MJ, o corpo dourado mede 3 cm e a extremidade preta mede 1 cm.']]},
    {label:'Balança', name:'Slider traseiro de balança', id:'20929',
      text:'Compare a posição junto à balança com a haste que atravessa a roda no capítulo Eixo traseiro.',
      views:[
        ['Na moto','44dd856efcec3e36','Sliders vermelhos instalados na balança da moto da ficha.'],
        ['Em detalhe','5df8f7a0a5dbaf7e','Detalhe do slider azul junto à balança.'],
        ['Par na bancada','36e6985e34bcc508','Os dois sliders azuis com suas pontas de nylon e parafusos.']]},
    {label:'Válvula', name:'Tampa do bico do pneu', id:'27886',
      text:'Na foto de instalação, o aro dá escala à tampinha. Na bancada, a vista de frente revela a gravação.',
      views:[
        ['No aro','70bfb303c29c2c2d','Tampa azul instalada em roda azul, foto de referência da linha.'],
        ['Gravação','1e0403318c1a8143','Gravação na extremidade das tampas, em diferentes acabamentos.'],
        ['Cores','c5e18d523c01055e','Sequência de acabamentos fotografada pela MJ.']]},
    {label:'Manetes', name:'Manetes esportivas', id:'18337',
      text:'A ficha da MJ descreve seis regulagens. Na foto da bancada, toque no regulador para identificar o comando. A vista no guidão mostra sua posição ao lado da manopla.',
      views:[
        ['No guidão','b588984702356df3','Manete vermelha montada junto à manopla.'],
        ['Par em vermelho','888abaee872f7a89','Manetes com acabamento vermelho sobre a bancada.'],
        ['Reguladores','6cd73580a4fd8ce8','Vistas das manetes douradas com os reguladores pretos.']]},
    {label:'Motor', name:'Slider com ponta de nylon', id:'18813',
      text:'Compare o volume da ponta junto à carenagem com o corpo usinado da peça solta.',
      views:[
        ['Na carenagem','8a797d9998c33d42','Slider instalado na moto vermelha da galeria S1000 RR.'],
        ['Outra montagem','cf8be8526e5b2a4f','Segunda montagem registrada na mesma ficha da MJ.'],
        ['Ponta e corpo','b63ee564514db812','Par de sliders vermelhos com ponta preta de nylon.']]}
  ];
  const list = get('chapter-list'), angles = get('chapter-angles'), photo = get('chapter-photo');
  const points = get('chapter-points');
  // Coordinates on the uncropped gallery photograph, in percent.
  const landmarks={
    '79e3e8d68d9d7c89':[[68,32,'Faixa da lanterna','A faixa âmbar acompanha a borda do conjunto.'],[52,64,'Suporte','A chapa perfurada fica abaixo da lanterna.']],
    '36c983a0ec70d52b':[[49,52,'Haste do eixo','A haste une as duas extremidades do conjunto.'],[90,52,'Ponta','A ponta vermelha ocupa a extremidade da haste.']],
    '36e6985e34bcc508':[[26,35,'Parafuso','A rosca aparece atrás do corpo azul.'],[52,57,'Ponta de nylon','A ponta preta aparece no primeiro plano.']],
    'b63ee564514db812':[[50,74,'Ponta de nylon','Na extremidade, o nylon preto contorna o parafuso central.'],[67,56,'Corpo anodizado','O corpo vermelho em alumínio fica logo atrás da ponta.']],
    '6cd73580a4fd8ce8':[[59,18,'Regulador','A alavanca preta do regulador aparece junto à articulação.'],[35,24,'Manete','O braço dourado se estende até a extremidade arredondada.']]
  };
  function sizePoints() {
    if(points.hidden || !photo.naturalWidth)return;
    const box=photo.parentElement,scale=Math.min(box.clientWidth/photo.naturalWidth,box.clientHeight/photo.naturalHeight);
    points.style.width=photo.naturalWidth*scale+'px';points.style.height=photo.naturalHeight*scale+'px';
  }
  photo.addEventListener('load',sizePoints);
  new ResizeObserver(sizePoints).observe(photo.parentElement);
  function markPhoto(file,caption){
    const marks=landmarks[file] || [];
    points.hidden=!marks.length;
    points.replaceChildren(...marks.map(([x,y,name,note])=>{
      const b=button('',()=>{
        for(const pin of points.children)pin.setAttribute('aria-pressed',String(pin===b));
        get('chapter-caption').textContent=name+' · '+note;
      });
      b.className='inspect-dot';b.style.left=x+'%';b.style.top=y+'%';
      b.setAttribute('aria-label',name);b.setAttribute('aria-pressed','false');b.title=name;
      return b;
    }));
    get('chapter-caption').textContent=caption+(marks.length?' Toque em + para identificar os componentes.':'');
    sizePoints();
  }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let chapter = chapters[0], look = 'preto', photoVersion = 0;
  function button(label, action) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = label; b.onclick = action;
    return b;
  }
  let viewIndex = 0;
  const photoStage = photo.parentElement;
  let swipeStart;
  photoStage.addEventListener('touchstart', event => {
    swipeStart = event.touches.length === 1 && !event.target.closest('button') ? event.touches[0] : null;
  }, {passive:true});
  photoStage.addEventListener('touchend', event => {
    if (!swipeStart) return;
    const end = event.changedTouches[0];
    const dx = end.clientX - swipeStart.clientX;
    if (Math.abs(dx) > 50 && Math.abs(dx) > 1.5 * Math.abs(end.clientY - swipeStart.clientY)) {
      pickView((viewIndex + (dx < 0 ? 1 : -1) + chapter.views.length) % chapter.views.length);
    }
    swipeStart = null;
  }, {passive:true});
  photoStage.addEventListener('touchcancel', () => { swipeStart = null; });
  function pickView(index) {
    viewIndex = index;
    const version = ++photoVersion;
    const [,file,caption] = chapter.views[index];
    [...angles.children].forEach((item,i) => item.setAttribute('aria-pressed', String(i === index)));
    photo.src = path(file); photo.alt = caption;
    markPhoto(file,caption);
    if (!reduced.matches && photo.animate) photo.decode().then(() => {
      if (version === photoVersion) photo.animate([{opacity:.55,transform:'scale(1.025)'},{opacity:1,transform:'none'}],{duration:360,easing:'ease-out'});
    }).catch(() => {});
  }
  function pickChapter(index) {
    chapter = chapters[index];
    [...list.children].forEach((item,i) => item.setAttribute('aria-pressed', String(i === index)));
    get('chapter-name').textContent = chapter.name;
    get('chapter-text').textContent = chapter.text;
    angles.replaceChildren(...chapter.views.map(([label],i) => button(label, () => pickView(i))));
    pickView(0);
    mjEnsaios.links(get('chapter-shoots'),{model:'347',sku:chapter.id});
  }
  chapters.forEach((item,i) => list.append(button(item.label, () => pickChapter(i))));
  pickChapter(0);
  function refreshShoots(){
    mjEnsaios.links(get('chapter-shoots'),{model:'347',sku:chapter.id});
    mjEnsaios.links(get('lamp-comparisons'),{type:'comparacao',model:'347',sku:'9989'});
    mjEnsaios.links(get('factory-shoots'),{type:'fabrica'});
    mjEnsaios.links(get('store-shoots'),{type:'loja'});
  }
  refreshShoots();window.addEventListener('pageshow',e=>{if(e.persisted)refreshShoots();});
  const lampModes=[
    ['Apagada','','Todos os grupos desligados.'],
    ['Posição','position','O grupo central indica a presença da moto.'],
    ['Freio','brake','O mesmo grupo central indica a frenagem. O brilho exibido é ilustrativo.'],
    ['Seta esquerda','left','Sete LEDs formam o grupo da seta esquerda.'],
    ['Seta direita','right','Sete LEDs formam o grupo da seta direita.']
  ];
  for(const [group,count] of [['left',7],['center',11],['right',7]]){
    const segment=document.createElement('div');segment.className='lamp-segment '+group;
    for(let i=0;i<count;i++)segment.append(document.createElement('i'));
    get('lamp-strip').append(segment);
  }
  for(const [label,mode,caption] of lampModes){
    const change=button(label,()=>{
      get('lamp-strip').dataset.mode=mode;
      for(const item of get('lamp-modes').children)item.setAttribute('aria-pressed',String(item===change));
      get('lamp-status').textContent=caption;
    });
    get('lamp-modes').append(change);
  }
  get('lamp-modes').children[1].click();
  acabamentosMJ.render(get('desk-colors'));
  get('chapter-open').onclick = () => window.openGarageProduct(chapter.id,'347');
  const styles = {
    preto:['Preto Brilho','f1698a6c6770884b','ba6c36220da9bdac'],
    vermelho:['Vermelho Brilho','888abaee872f7a89','b63ee564514db812']
  };
  for (const item of document.querySelectorAll('[data-style]')) item.onclick = () => {
    look = item.dataset.style;
    const [finish,lever,weight] = styles[look];
    for (const b of item.parentElement.children) b.setAttribute('aria-pressed',String(b === item));
    get('duo-lever').src = path(lever); get('duo-lever').alt = 'Manetes · '+finish;
    get('duo-slider').src = path(weight); get('duo-slider').alt = 'Sliders com ponta de nylon · '+finish;
  };
  get('duo-open').onclick = () => {
    const focusYear = motoMJ.model === '347' ? motoMJ.year : '';
    window.openGarageProduct('18337','347',{finish:styles[look][0],year:focusYear || '2020'},'18813');
  };
  const bench={
    frente:['860e09a42ae2f6c5','De frente, a gravação da MJ contorna o parafuso.'],
    uso:['dac37a25789251b3','O peso visto de cima, na extremidade da manopla vermelha.'],
    par:['441bc57613700256','Os dois pesos prontos, com os anéis vermelhos e as pontas de nylon.']
  };
  for(const b of document.querySelectorAll('[data-bench]')) b.onclick=()=>{
    const [file,caption]=bench[b.dataset.bench];get('bench-photo').src=path(file);get('bench-photo').alt=caption;get('bench-caption').textContent=caption;
    for(const item of b.parentElement.children)item.setAttribute('aria-pressed',String(item===b));
  };
})();
