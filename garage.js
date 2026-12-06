(() => {
  const stage=$('#bike-stage'), plane=$('#photo-plane'), photo=$('#bike-photo'), surface=$('#surface-view');
  const maker=$('#maker'),machine=$('#machine'),part=$('#fit-part');
  const preferred={'165722':164070,'18572':18578,'9989':18537,'14843':15082};
  const finishPhotos={
    '18337':{'Preto Brilho':18339,'Vermelho Brilho':18341},
    '18813':{'Preto Brilho':18993,'Vermelho Brilho':18992},
    '18572':{'Vermelho Brilho':18574,'Azul Escuro':18573,'Titânium':18577},
    '165722':{'Vermelho Brilho':164070,'Azul Escuro':158922,'Titânio':158926}
  };
  let product=null,photoId='',choice,kit=[],zoom=false,orbit=false,renderer,drag=null,requestedFile='';
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const finishLayer=$('#finish-layer');
  let hasFinish=false,compare=false;
  const split=$('#finish-compare'), divider=$('#finish-divider');
  function drawComparison(){
    split.hidden=!hasFinish || !compare || orbit;
    finishLayer.style.clipPath=split.hidden?'none':'inset(0 0 0 '+divider.value+'%)';
    divider.setAttribute('aria-valuetext',divider.value+'% de foto original');
  }
  divider.oninput=drawComparison;
  function updateFinish(){
    const mask=photoId && sleeveMasks[photoRef(photoId)];
    hasFinish=Boolean(photo.complete && photo.naturalWidth && choice && mask &&
      recolorSleeve(photo,finishLayer,mask,finishKey(choice.finish)));
    compare=false;finishLayer.hidden=!hasFinish;
    $('#original-finish').hidden=!hasFinish;$('#original-finish').setAttribute('aria-pressed','false');
    drawComparison();cameraText();
  }
  $('#original-finish').onclick=()=>{
    stopOrbit();compare=!compare;$('#original-finish').setAttribute('aria-pressed',String(compare));drawComparison();cameraText();
  };
  function stopOrbit(){
    orbit=false;surface.hidden=true;$('#orbit-tools').hidden=true;$('#orbit').setAttribute('aria-pressed','false');
    stage.classList.remove('orbiting');
  }
  function frame(){
    if(!photoId || !photo.naturalWidth || !stage.clientWidth) return;
    const w=stage.clientWidth,h=stage.clientHeight,iw=photo.naturalWidth,ih=photo.naturalHeight;
    const mark=installationPoints[photoRef(photoId)];
    const factor=zoom ? (mark ? 2.12 : 1.65) : 1;
    const scale=Math.min(w/iw,h/ih)*factor,sw=iw*scale,sh=ih*scale;
    const [x,y]=zoom && mark?mark:[50,50];
    function offset(length,image,center){
      if(image<=length)return (length-image)/2;
      return Math.max(length-image,Math.min(0,length/2-image*center/100));
    }
    plane.style.width=sw+'px';plane.style.height=sh+'px';
    plane.style.transform='translate('+offset(w,sw,x)+'px,'+offset(h,sh,y)+'px)';
  }
  function cameraText(){
    const ref=photoId && photoRef(photoId),mark=installationPoints[ref];
    $('#photo-kind').textContent=photoId?(photoNotes[ref]?.title || (mark?'Peça instalada':'Foto do catálogo')):'';
    $('#magnify').textContent=zoom?'Ver foto inteira':(mark?'Ampliar instalação':'Ampliar peça');
    $('#magnify').setAttribute('aria-pressed',String(zoom));
    $('#orbit').hidden=!surfaceProfiles[ref];$('#magnify').hidden=!photoId;
    $('#inspect-3d').hidden=!product || !sliderScans[product.id];
    $('#viewer-note').textContent=orbit?'Arraste para explorar o relevo da foto. Use as setas para ajustar a vista.':
      hasFinish?(compare?'Mova a divisão. A foto original fica à esquerda e o acabamento '+choice.finish+' simulado à direita.':'Simulação do acabamento '+choice.finish+' sobre a peça fotografada.'):
      mark?'Instalação fotografada pela MJ Racing. A moto e a cor da foto podem variar entre as aplicações da ficha.':
      photoId?(photoNotes[ref]?.caption || 'Fotografia da galeria da MJ Racing.'):'';
  }
  function choosePhoto(id){
    if(!id) return;
    stopOrbit();photoId=id;
    const ref=photoRef(id),mark=installationPoints[ref];zoom=false;
    hasFinish=false;compare=false;finishLayer.hidden=true;$('#original-finish').hidden=true;drawComparison();
    requestedFile=photoPath(id);photo.alt=(mark?'Aplicação fotografada de ':'Foto de ')+product.name;
    photo.src=requestedFile;
    if(photo.complete){frame();updateFinish();}
    cameraText();
    for(const b of $('#gallery').children)b.setAttribute('aria-pressed',String(b.dataset.photo===id));
  }
  photo.addEventListener('load',()=>{if(photo.getAttribute('src')===requestedFile){frame();updateFinish();}});
  new ResizeObserver(frame).observe(stage);
  function displayGallery(p) {
    const list=p.images.filter(i=>photoRef(i)!==14111).sort((a,b)=>Number(Boolean(installationPoints[photoRef(b)]))-Number(Boolean(installationPoints[photoRef(a)])));
    $('#gallery').replaceChildren(...list.map((id,i)=>{
      const button=document.createElement('button');button.type='button';button.dataset.photo=id;
      const mark=installationPoints[photoRef(id)];
      button.setAttribute('aria-label',photoNotes[photoRef(id)]?.title || (mark?'Montagem':'Produto')+', foto '+(i+1));button.title=button.getAttribute('aria-label');
      const thumb=new Image();thumb.src=photoPath(id);thumb.alt='';thumb.loading='lazy';button.append(thumb);
      const label=document.createElement('span');
      label.textContent=photoNotes[photoRef(id)]?.title || (mark?'Instalação':'Galeria')+' '+(i+1);
      button.append(label);
      button.onclick=()=>choosePhoto(id);return button;
    }));
    choosePhoto(list.find(id=>photoRef(id)===preferred[p.id]) || list[0]);
  }
  function same(a,b){return a.id===b.id && a.variation===b.variation && a.year===b.year && a.model===b.model && String(a.picks)===String(b.picks);}
  function selection(){
    const entries=[...kit];
    if(choice?.valid && !entries.some(s=>same(s,choice)))entries.push(choice);
    return entries;
  }
  function summary(){
    const entries=selection();
    $('#build-price').textContent=money(entries.reduce((sum,s)=>sum+(byId.get(s.id).price||0),0));
    $('.build-order').disabled=!entries.length;
    $('#combine').hidden=!choice?.valid;
    $('#combine').disabled=!choice || kit.some(s=>same(s,choice));
    $('#kit-list').replaceChildren(...kit.map((s,i)=>{
      const row=document.createElement('div'),title=document.createElement('span'),button=document.createElement('button');
      const p=byId.get(s.id);
      const region=Object.values(regions).find(r=>r.accepts(p));
      title.textContent=(region?region.title+' · ':'')+p.name+(s.finish?' · '+s.finish:'');
      const inspect=document.createElement('button');inspect.type='button';inspect.className='inspect-kit';inspect.textContent='Ver peça';inspect.onclick=()=>{part.value=s.id;changePart(s);};
      button.type='button';button.textContent='Remover';button.onclick=()=>{kit.splice(i,1);if(choice && same(s,choice)) {part.value='';changePart();}else summary();};
      row.append(title,inspect,button);return row;
    }));
    motoMJ.store(machine.value,choice,kit);
  }
  function resolveSelection(p,model,prefs) {
    if(!p || !p.models.includes(model) && (p.models.length || model))return null;
    if(needsModelCheck(p,model))return null;
    const fit=fitment(p,model);
    if(!fit.listed || !hasYear(fit,prefs.year))return null;
    const result=variationForm(document.createElement('div'),p,model,undefined,prefs)();
    return result.valid && (!prefs.finish || result.finish===prefs.finish) &&
      (!prefs.year || !result.year || result.year===prefs.year)?result:null;
  }
  function changePart(prefs={}) {
    product=byId.get(part.value);choice=null;stopOrbit();
    for(const card of $('#garage-cards').children)card.setAttribute('aria-pressed',String(card.value===part.value));
    $('#confirm-fit').hidden=!product;
    $('#share-piece').hidden=!product || !machine.value;
    const unit=product?.specs.find(s=>/^(valor referente|conteúdo|quantidade):/i.test(s));
    $('#garage-spec').hidden=!unit;
    $('#garage-spec').textContent=unit || '';
    $('#garage-review').hidden=product?.category!=='Sliders';
    $('#garage-lamp-story').hidden=product?.id!=='9989';
    $('.workbench').hidden=!product && !kit.length;
    $('#studio-empty').hidden=!!product;plane.hidden=!product;$('#original-link').hidden=!product;
    if(!product){
      $('#garage-shoots').dataset.filter='';$('#garage-shoots').replaceChildren();
      photoId='';hasFinish=false;compare=false;drawComparison();finishLayer.hidden=true;$('#original-finish').hidden=true;$('#gallery').replaceChildren();$('#build-options').replaceChildren();$('#garage-fit').textContent='';cameraText();summary();return;
    }
    $('#bike-name').textContent=product.name;
    $('#original-link').href=product.link;
    displayGallery(product);
    let priorFinish='';
    const uncertain=needsModelCheck(product,machine.value);
    $('#build-options').hidden=uncertain;
    variationForm($('#build-options'),product,machine.value,(state,userChange,role)=>{
      if(userChange && role==='year' && state.year && state.year!==motoMJ.year){
        changeModel(product.id,{year:state.year,finish:state.finish});return;
      }
      const yearMismatch=Boolean(motoMJ.year && (state.year && state.year!==motoMJ.year || !hasYear(fitment(product,machine.value),motoMJ.year)));
      choice=uncertain?{...state,valid:false,finish:'',model:machine.value}:yearMismatch?{...state,valid:false}:state;
      choice.reportedYear=motoMJ.year || choice.year;
      $('#confirm-fit').href=consultationLink(product,machine.value,motoMJ.year || choice.year,choice.finish);
      mjEnsaios.links($('#garage-shoots'),{model:machine.value,sku:product.id,year:state.year || motoMJ.year});
      $('#garage-fit').textContent=uncertain?'A MJ lista esta peça para a moto, mas a tabela de variantes usa outros nomes. Confirme a aplicação na ficha antes de montar o conjunto.':yearMismatch?'Sua moto está em '+motoMJ.year+'. ':
        tailYearNote(product,state.year || motoMJ.year) || (state.year?'Aplicação da ficha · '+state.year:('Ano a confirmar com a MJ'+(motoMJ.year?' · sua moto '+motoMJ.year:'')+'.'));
      if(yearMismatch && state.year) {
        const useYear=document.createElement('button');useYear.type='button';useYear.className='text-button';
        useYear.textContent='Usar '+state.year+' nesta montagem';
        useYear.onclick=()=>changeModel(product.id,{year:state.year,finish:state.finish});
        $('#garage-fit').append(useYear);
      } else if(yearMismatch) $('#garage-fit').append('Confira os anos indicados na ficha desta peça.');
      if(!uncertain && priorFinish!==state.finish){
        stopOrbit();
        const ref=finishPhotos[product.id]?.[state.finish];
        const id=ref && product.images.find(i=>photoRef(i)===ref);
        if(id && !sleeveMasks[photoRef(photoId)])choosePhoto(id);
      }
      priorFinish=state.finish;updateFinish();summary();
    },{year:prefs.year || motoMJ.year,finish:prefs.finish || (product.id==='165722'?'Vermelho Brilho':product.id==='18572'?'Preto Brilho':'')});
  }
  function showExamples(brand) {
    const box=$('#garage-examples');
    const examples=['27492','9989','165722',...products.map(p=>p.id)];
    const cards=[];
    const seen=new Set();
    for(const id of examples){
      const p=byId.get(id);
      if(!p || seen.has(id) || !p.images.length)continue;
      const model=p.models.find(m=>(!brand || modelLookup.get(m)?.brandId===brand) && fitment(p,m).listed);
      if(!model)continue;
      seen.add(id);
      const card=document.createElement('button'),img=new Image(),name=document.createElement('strong'),bike=document.createElement('span');
      card.type='button';img.src=photoPath(p.images[0]);img.alt='';
      name.textContent=p.name;bike.textContent=modelLookup.get(model).full+' →';
      card.append(img,name,bike);card.onclick=()=>window.showInGarage(id,model);
      cards.push(card);
      if(cards.length===3)break;
    }
    box.querySelector('div').replaceChildren(...cards);
    box.hidden=!cards.length;
  }
  function changeModel(wanted,prefs={}) {
    const current=machine.value, saved=motoMJ.draft(current), memory=saved.choice;
    const year=prefs.year ?? (current===motoMJ.model?motoMJ.year:'');
    motoMJ.vehicle(current,year);
    kit=(Array.isArray(saved.kit)?saved.kit:[]).filter(s=>s && typeof s.id==='string')
      .map(s=>resolveSelection(byId.get(s.id),current,{...s,year:year || s.year})).filter(Boolean);
    const general=maker.value==='geral';
    const forModel=products.filter(p=>current ? p.models.includes(current) && fitment(p,current).listed : general && !p.models.length);
    const years=catalogYears(current,year);
    fillSelect($('#garage-year'),[['','Todos os anos'],...years.map(y=>[y,y])],year);
    $('#garage-year').disabled=!current || !years.length;
    const list=forModel.filter(p=>hasYear(fitment(p,current),year)).sort((a,b)=>sorted(a.name,b.name));
    fillSelect(part,[['','Escolha uma peça']]);
    for(const category of [...new Set(list.map(p=>p.category))].sort(sorted)){
      const group=document.createElement('optgroup');group.label=category;
      list.filter(p=>p.category===category).forEach(p=>group.append(new Option(p.name,p.id)));
      part.append(group);
    }
    const requested=wanted || memory?.id;
    part.value=(list.find(p=>p.id===requested) || list[0])?.id || '';
    part.disabled=!list.length;
    const cards=$('#garage-cards');
    cards.replaceChildren(...list.map(p=>{
      const button=document.createElement('button'),image=new Image(),name=document.createElement('span');
      button.type='button';button.value=p.id;image.loading='lazy';image.alt='';
      image.src=photoPath(p.images[0]);name.textContent=p.name;
      const fitLabel=document.createElement('small');
      fitLabel.textContent=(modelLookup.get(current)?.full || 'Linha MJ Racing')+' · '+cardFit(p,current,year);
      button.append(image,name,fitLabel);
      button.onclick=()=>{part.value=p.id;changePart();};
      return button;
    }));
    cards.hidden=!list.length;
    $('#garage-coverage').textContent=current || general
      ? (modelLookup.get(current)?.full || 'Acessórios sem modelo específico')+(year?' · '+year:'')+' — '+(list.length?list.length+(list.length===1?' peça listada.':' peças listadas.'):'Nenhuma peça vinculada no catálogo para esta seleção.')
      : 'Escolha seu modelo entre os '+modelOptions(maker.value).length+' disponíveis ou selecione Acessórios gerais em Marca.';
    if(!current && !general){kit=[];choice=null;product=null;$('.workbench').hidden=true;showExamples(maker.value);return;}
    $('#garage-examples').hidden=true;
    changePart({...((memory?.id===part.value)?memory:{}),year,...prefs});
  }
  function changeBrand(model,wanted,prefs,keepSearch=false) {
    if(!keepSearch)$('#model-search').value='';
    renderModelMatches();
    const id=maker.value;
    fillSelect(machine,id==='geral'?[['','Acessórios gerais']]:[['','Escolha o modelo'],...modelOptions(id)],model);
    changeModel(wanted,prefs);
  }
  function renderModelMatches(){
    const input=$('#model-search');
    const words=norm(input.value.trim()).split(/\s+/).map(compact).filter(Boolean);
    const host=$('#model-matches'),status=$('#model-match-count');
    host.replaceChildren();status.textContent='';
    if(!words.length)return;
    const matches=modelOptions('').filter(([,name])=>words.every(w=>compact(name).includes(w)));
    for(const [id,name] of matches.slice(0,8)){
      const button=document.createElement('button');button.type='button';button.textContent=name;
      button.onclick=()=>{
        maker.value=modelLookup.get(id).brandId;changeBrand(id);
        ($('#fit-part').disabled?machine:$('#fit-part')).focus();
      };
      host.append(button);
    }
    status.textContent=matches.length>8?'Exibindo 8 de '+matches.length+' modelos. Continue digitando.':
      matches.length?matches.length+(matches.length===1?' modelo encontrado.':' modelos encontrados.'):'Nenhum modelo encontrado. Confira as opções por marca abaixo.';
  }
  $('#model-search').addEventListener('input',renderModelMatches);
  $('#model-search').addEventListener('keydown',event=>{
    if(event.key==='Escape'){$('#model-search').value='';renderModelMatches();}
    if(event.key==='Enter' && $('#model-matches').childElementCount===1)$('#model-matches button').click();
    if(event.key==='ArrowDown' && $('#model-matches button')){event.preventDefault();$('#model-matches button').focus();}
  });
  window.garageListsProduct=(id,model)=>byId.get(id)?.models.includes(model) && fitment(byId.get(id),model).listed;
  window.openSharedPiece=(id,model,params)=>{
    const p=byId.get(id);
    const year=params.get('ano') || '';
    const finish=params.get('cor') || '';
    const prefs={
      year:/^\d{4}$/.test(year) && hasYear(fitment(p,model),year)?year:'',
      finish:p.attrs.some(a=>a.role==='finish' && a.values.includes(finish))?finish:''
    };
    window.showInGarage(id,model,prefs);
    const image=params.get('foto');
    if(image && p.images.includes(image) && photoRef(image)!==14111)choosePhoto(image);
  };
  $('#share-piece').onclick=async()=>{
    const link=new URL(location.href);
    const options=new URLSearchParams();
    const year=motoMJ.year || choice?.year;
    if(year)options.set('ano',year);
    if(choice?.finish)options.set('cor',choice.finish);
    if(photoId)options.set('foto',photoId);
    link.hash='garagem/'+machine.value+'/'+product.id+(options.size?'?'+options:'');
    try{await navigator.clipboard.writeText(link.href);notice('Link da peça copiado.');}
    catch{window.prompt('Copie o link da peça',link.href);}
  };
  window.showInGarage=(id,model,prefs={},companion)=>{
    const p=byId.get(id);if(!p) return;
    const target=p.models.includes(model)?model:p.models.find(id=>fitment(p,id).listed);
    maker.value=target?modelLookup.get(target).brandId:'geral';
    changeBrand(target,id,prefs);
    if(companion){
      const other=resolveSelection(byId.get(companion),target,prefs);
      if(other && choice?.valid && choice.year===prefs.year && choice.finish===prefs.finish) {
        const additions=[choice,other];
        kit=kit.filter(s=>!additions.some(a=>a.id===s.id)).concat(additions);
        summary();
      }else notice('Confira as opções disponíveis para este ano.');
    }
  };
  window.resumeGarage=()=>{
    const model=modelLookup.has(motoMJ.model)?motoMJ.model:'';
    if(machine.options.length && machine.value===model && $('#garage-year').options.length && $('#garage-year').value===motoMJ.year &&
       (product ? part.value===product.id && !$('.workbench').hidden : !part.value))return;
    maker.value=model?modelLookup.get(model).brandId:(motoMJ.draft('').choice?'geral':'');changeBrand(model,undefined,undefined,true);
  };
  $('#garage-year').onchange=()=>changeModel(part.value,{year:$('#garage-year').value});
  maker.onchange=()=>changeBrand();machine.onchange=()=>changeModel();part.onchange=()=>changePart();
  $('#magnify').onclick=()=>{stopOrbit();zoom=!zoom;frame();cameraText();};
  $('#orbit').onclick=()=>{
    if(orbit){stopOrbit();cameraText();return;}
    try {renderer??=createPhotoPerspective(surface);}catch {renderer=null;}
    if(!renderer || !renderer.load(photo,surfaceProfiles[photoRef(photoId)],finishLayer.hidden?photo:finishLayer)){
      $('#viewer-note').textContent='A perspectiva usa WebGL. A fotografia e o zoom estão disponíveis neste navegador.';return;
    }
    frame();orbit=true;surface.hidden=false;$('#orbit-tools').hidden=false;$('#orbit').setAttribute('aria-pressed','true');
    compare=false;drawComparison();$('#original-finish').setAttribute('aria-pressed','false');
    stage.classList.add('orbiting');cameraText();if(!reduced.matches)renderer.turn(.07,-.025);
  };
  surface.addEventListener('webglcontextlost',e=>{e.preventDefault();stopOrbit();renderer=null;cameraText();});
  stage.addEventListener('pointerdown',e=>{if(!orbit)return;drag=[e.clientX,e.clientY];stage.setPointerCapture(e.pointerId);});
  stage.addEventListener('pointermove',e=>{if(!drag || !orbit)return;renderer.turn((e.clientX-drag[0])*.003,(e.clientY-drag[1])*.002);drag=[e.clientX,e.clientY];});
  stage.addEventListener('pointerup',()=>drag=null);stage.addEventListener('pointercancel',()=>drag=null);
  $('#turn-left').onclick=()=>renderer?.turn(-.07);$('#turn-right').onclick=()=>renderer?.turn(.07);
  const modelCanvas=$('#part-view'),modelDialog=$('#model-dialog');
  let inspector=null,modelDrag=null,loadIndex=0;
  $('#inspect-3d').onclick=async()=>{
    const scan=sliderScans[product.id],request=++loadIndex;
    if(!scan)return;
    const reference=product.images.find(id=>photoRef(id)===scan.image);
    const img=new Image();img.src=photoPath(reference);
    const fallback=$('#part-fallback');fallback.src=img.src;fallback.hidden=true;modelCanvas.hidden=false;
    modelDialog.showModal();
    let loaded=false;
    try{
      await img.decode();
      if(!modelDialog.open || loadIndex!==request)return;
      inspector??=createSliderInspector(modelCanvas);
      loaded=inspector?.load(img,scan,finishKey(choice?.finish));
    }catch{}
    modelCanvas.hidden=!loaded;fallback.hidden=Boolean(loaded);
    $('#model-dialog p').textContent=loaded
      ? 'Reconstrução visual do perfil e da textura da peça fotografada pela MJ Racing. '+(finishKey(choice?.finish) && finishKey(choice.finish)!=='red'?'Cor simulada: '+choice.finish+'.':'Referência fotografada em vermelho.')
      : 'Foto original do slider vermelho no catálogo da MJ Racing.';
    $('#model-hint').textContent=loaded?'Arraste para girar a peça':'Foto de referência da peça';
    $('#model-left').hidden=$('#model-right').hidden=!loaded;
  };
  modelCanvas.onpointerdown=e=>{modelDrag=[e.clientX,e.clientY];modelCanvas.setPointerCapture(e.pointerId);};
  modelCanvas.onpointermove=e=>{if(modelDrag){inspector?.move((e.clientX-modelDrag[0])*.011,(e.clientY-modelDrag[1])*.009);modelDrag=[e.clientX,e.clientY];}};
  modelCanvas.onpointerup=modelCanvas.onpointercancel=()=>modelDrag=null;
  $('#model-left').onclick=()=>inspector?.move(-.35,0);$('#model-right').onclick=()=>inspector?.move(.35,0);
  $('#combine').onclick=()=>{
    if(choice?.valid && !kit.some(s=>same(s,choice))){kit.push(choice);if(choice.year)motoMJ.vehicle(machine.value,choice.year);}
    summary();part.focus();
  };
  $('#build-form').onsubmit=e=>{e.preventDefault();const entries=selection();if(!entries.length)return;entries.forEach(addSelection);kit=[];summary();$('#cart-dialog').showModal();};
  fillSelect(maker,[['','Todas as marcas'],...brandOptions(),['geral','Acessórios gerais']]);
})();
