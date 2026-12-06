(() => {
  const get=id=>document.getElementById(id);
  const screen=get('screen'), controls=get('shoot-controls'), views=get('frame-list'), types=mjEnsaios.types;
  let records=[],urls=[],version=0,modelIndex=new Map(),catalogReady,catalogLoaded=false;
  function button(label,action){
    const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=action;return b;
  }
  function dispose(){
    screen.onpointerdown=screen.onpointermove=screen.onpointerup=screen.onpointercancel=null;
    screen.querySelector('video')?.pause();
    screen.replaceChildren();controls.replaceChildren();views.replaceChildren();screen.className='shoot-screen';
    urls.forEach(u=>URL.revokeObjectURL(u));urls=[];
  }
  function src(frame){
    if(frame.url)return frame.url;
    const url=URL.createObjectURL(frame.file);urls.push(url);return url;
  }
  function photo(url,alt){
    const img=new Image();img.src=url;img.alt=alt;img.draggable=false;return img;
  }
  function range(min,max,value,name,onInput){
    const r=document.createElement('input');r.type='range';r.min=min;r.max=max;r.value=value;
    r.setAttribute('aria-label',name);r.oninput=()=>onInput(+r.value);return r;
  }
  function drag(onStart,onMove){
    let pointer=null;
    screen.classList.add('drag');
    screen.onpointerdown=e=>{if(!e.isPrimary || e.button!==0)return;pointer=e.pointerId;screen.setPointerCapture(pointer);onStart(e.clientX);};
    screen.onpointermove=e=>{if(e.pointerId===pointer)onMove(e.clientX);};
    screen.onpointerup=screen.onpointercancel=()=>{pointer=null;};
  }
  function compare(frames,paths){
    screen.classList.add('compare');
    const overlay=photo(paths[1],frames[1].label);overlay.className='slide-top';
    screen.append(photo(paths[0],frames[0].label),overlay);
    const slider=range(0,100,50,'Divisão entre moto original e equipada',set);
    function set(value){
      const v=Math.max(0,Math.min(100,Math.round(value)));
      slider.value=v;slider.setAttribute('aria-valuetext',v+'% da imagem original');
      screen.style.setProperty('--split',v+'%');
    }
    function move(x){const box=screen.getBoundingClientRect();set(100*(x-box.left)/box.width);}
    controls.append(button('Original',()=>set(100)),slider,button('Equipada',()=>set(0)));
    get('frame-note').textContent='Original à esquerda · equipada à direita. Arraste a divisão para comparar.';
    drag(move,move);set(50);
  }
  function sequence(frames,paths,spin){
    let index=0,slider;const img=photo(paths[0],frames[0].label);screen.append(img);
    function choose(n){
      index=(n%frames.length+frames.length)%frames.length;
      const f=frames[index];img.src=paths[index];img.alt=f.caption || f.label;
      if(slider){slider.value=index;slider.setAttribute('aria-valuetext','Vista '+(index+1)+' de '+frames.length);}
      [...views.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
      get('frame-note').textContent=spin?'Vista '+(index+1)+' de '+frames.length+' · '+f.name:(f.caption || f.label);
    }
    if(spin){
      slider=range(0,frames.length-1,0,'Ângulo fotografado',choose);
      controls.append(button('← Voltar',()=>choose(index-1)),slider,button('Avançar →',()=>choose(index+1)));
      let start,indexAtStart;
      drag(x=>{start=x;indexAtStart=index;},x=>choose(indexAtStart+Math.round((x-start)*frames.length/screen.clientWidth)));
    }else frames.forEach((f,i)=>views.append(button(f.label,()=>choose(i))));
    choose(0);
  }
  async function viewModel(path,name,request){
    get('frame-note').textContent='Abrindo o modelo 3D…';
    await import('./assets/model-viewer/model-viewer.min.js');
    if(request!==version)return;
    const viewer=document.createElement('model-viewer');
    viewer.setAttribute('camera-controls','');viewer.setAttribute('interaction-prompt','none');
    viewer.setAttribute('alt','Montagem em 3D · '+name);
    viewer.addEventListener('load',()=>{
      if(request!==version)return;
      const home=viewer.getCameraOrbit();
      function turn(step){const o=viewer.getCameraOrbit();viewer.cameraOrbit=(o.theta+step)+'rad '+o.phi+'rad '+o.radius+'m';}
      controls.append(button('Girar à esquerda',()=>turn(-Math.PI/8)),button('Girar à direita',()=>turn(Math.PI/8)),button('Vista inicial',()=>{viewer.cameraOrbit=home.theta+'rad '+home.phi+'rad '+home.radius+'m';viewer.cameraTarget='auto auto auto';}));
      if(viewer.availableVariants.length){
        const l=document.createElement('label'),s=document.createElement('select');l.textContent='Material do modelo';
        s.add(new Option('Original',''));for(const v of viewer.availableVariants)s.add(new Option(v,v));
        s.onchange=()=>{viewer.variantName=s.value || null;};l.append(s);controls.append(l);
      }
      get('frame-note').textContent='Arraste para girar. Use a roda do mouse ou dois dedos para ampliar a montagem.';
    },{once:true});
    viewer.addEventListener('error',()=>{if(request===version)get('frame-note').textContent='O navegador não conseguiu exibir o modelo. Confira o GLB e o suporte a WebGL.';});
    screen.append(viewer);viewer.src=path;
  }
  async function show(id,remember=true){
    const selected=records.find(s=>s.id===id)||mjEnsaios.reference;
    const request=++version;dispose();
    get('export-note').textContent='';const exporter=get('export-shoot');
    exporter.hidden=Boolean(selected.frames);exporter.disabled=false;
    exporter.onclick=async()=>{
      exporter.disabled=true;
      try{
        const local=await mjEnsaios.frames(selected.id),files=[];
        for(const f of local){
          const data=await new Promise((resolve,reject)=>{
            const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=()=>reject(reader.error);reader.readAsDataURL(f.file);
          });
          files.push({label:f.label,name:f.name,data});
        }
        const blob=new Blob([JSON.stringify({format:'MJ1',info:selected,files})],{type:'application/json'});
        const u=URL.createObjectURL(blob),a=document.createElement('a');a.download='MJ-'+selected.id+'.mjensaio';a.href=u;a.click();setTimeout(()=>URL.revokeObjectURL(u),10000);
        if(request===version)get('export-note').textContent='Para incluir na cópia do site, abra INCORPORAR-ENSAIO.cmd e escolha o arquivo exportado.';
      }catch{if(request===version)get('export-note').textContent='A exportação falhou. Tente novamente com espaço suficiente para o arquivo.';}
      finally{if(request===version)exporter.disabled=false;}
    };
    get('shoot-title').textContent=selected.title;
    get('shoot-meta').textContent=[selected.modelName,selected.year,selected.sku && 'Ficha #'+selected.sku,selected.partName,...(selected.extras||[]).map(p=>p.name)].filter(Boolean).join(' · ');
    get('shoot-source').textContent=selected.source || 'Ensaio guardado neste navegador.';
    get('shoot-home').href=selected.type==='loja'?'./#contato':selected.type==='fabrica'?'./#marca':selected.model && selected.model!=='347'?'./#garagem':'./#caderno';
    get('shoot-home').textContent=selected.type==='loja'?'Ver endereço e rotas':selected.type==='fabrica'?'Conhecer a MJ':selected.model!=='347'?'Ir à garagem':'Voltar ao caderno';
    get('shoot-home').hidden=get('shoot-home').getAttribute('href')==='./#caderno';
    for(const b of get('shoot-list').children)b.setAttribute('aria-pressed',String(b.dataset.id===selected.id));
    if(remember){const u=new URL(location.href);u.searchParams.set('ver',selected.id);history.replaceState(null,'',u);}
    try{
      const frames=selected.frames || await mjEnsaios.frames(selected.id);
      if(request!==version)return;
      const paths=frames.map(src);
      if(selected.type==='comparacao')compare(frames,paths);
      else if(selected.type==='modelo')await viewModel(paths[0],selected.modelName,request);
      else if(selected.type==='video'){
        const video=document.createElement('video');video.src=paths[0];video.controls=true;video.playsInline=true;video.preload='metadata';
        screen.append(video);get('frame-note').textContent='Regulador em uso · vídeo do ensaio.';
      }else sequence(frames,paths,selected.type==='giro');
    }catch{if(request===version)get('frame-note').textContent='Não foi possível abrir os arquivos deste ensaio.';}
  }
  async function refresh(id,remember){
    records=await mjEnsaios.list();
    get('shoot-list').hidden=records.length<2;
    get('shoot-list').replaceChildren(...records.map(s=>{
      const b=button([s.title,s.year && s.modelName,s.year,s.created && s.sku && '#'+s.sku].filter(Boolean).join(' · '),()=>show(s.id));b.dataset.id=s.id;return b;
    }));
    return show(id,remember);
  }
  for(const [key,type] of Object.entries(types))get('shoot-type').add(new Option(type.name,key));
  function catalog(){
    if(!catalogReady)catalogReady=new Promise((resolve,reject)=>{
      const script=document.createElement('script');script.src='catalogo.js';
      script.onload=()=>{
        for(const brand of Object.values(catalogData.brands)){
          for(const [id,name] of Object.entries(brand.models))modelIndex.set(id,brand.name+' '+name);
        }
        const models=[...modelIndex].sort((a,b)=>a[1].localeCompare(b[1],'pt-BR',{numeric:true}));
        get('shoot-model').replaceChildren(...models.map(([id,n])=>new Option(n,id)));
        get('shoot-model').value='347';catalogLoaded=true;resolve();
      };
      script.onerror=()=>{script.remove();catalogReady=undefined;reject(new Error('Não foi possível abrir a lista de peças.'));};
      document.head.append(script);
    });
    return catalogReady;
  }
  function parts(){
    if(!catalogLoaded)return;
    const def=types[get('shoot-type').value];
    const category={luz:'Lanternas',video:'Manetes'}[get('shoot-type').value];
    const items=catalogData.products.filter(p=>(def.workshop || p.models.includes(get('shoot-model').value)) && (!category || p.category===category)).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
    const prior=get('shoot-part').value;
    get('shoot-part').replaceChildren(...items.map(p=>new Option(p.name+' · #'+p.id,p.id)));
    const preferred={comparacao:'26809',luz:'9989',video:'18337'}[get('shoot-type').value];
    if(items.some(p=>p.id===preferred))get('shoot-part').value=preferred;
    else if(items.some(p=>p.id===prior))get('shoot-part').value=prior;
    if(!items.length && !def.location)get('form-note').textContent='Esta moto não tem uma ficha para este tipo de ensaio. Escolha outro modelo.';
    else get('form-note').textContent='';
    extras();
  }
  function extras(){
    const panel=get('extra-field');
    panel.hidden=!['giro','modelo'].includes(get('shoot-type').value);
    get('extra-parts').replaceChildren();
    if(panel.hidden)return;
    for(const o of get('shoot-part').options){
      if(o.value===get('shoot-part').value)continue;
      const label=document.createElement('label'),check=document.createElement('input');
      check.type='checkbox';check.value=o.value;label.append(check,document.createTextNode(o.text));get('extra-parts').append(label);
    }
  }
  function setup(){
    const type=types[get('shoot-type').value];
    for(const [field,input,hide] of [['model-field','shoot-model',type.workshop||type.location],['year-field','shoot-year',type.workshop||type.location],['part-field','shoot-part',type.location]]){
      get(field).hidden=Boolean(hide);get(input).disabled=Boolean(hide);
    }
    get('capture-hint').textContent=type.hint;get('form-note').textContent='';
    get('shoot-files').replaceChildren(...type.slots.map(name=>{
      const label=document.createElement('label'),input=document.createElement('input');
      input.type='file';input.required=true;input.multiple=Boolean(type.sequence);input.accept=type.model3d?'.glb':type.video?'video/*':'image/*';
      label.append(document.createTextNode(name),input);return label;
    }));parts();
  }
  get('shoot-editor').ontoggle=async()=>{
    if(!get('shoot-editor').open || catalogLoaded)return;
    try{await catalog();setup();}catch(e){get('form-note').textContent=e.message;}
  };
  get('shoot-model').onchange=parts;get('shoot-type').onchange=setup;get('shoot-part').onchange=extras;
  async function aspect(file,video){
    const u=URL.createObjectURL(file);
    try{
      if(!video){const i=photo(u,'');await i.decode();return i.naturalWidth/i.naturalHeight;}
      const v=document.createElement('video');v.preload='metadata';
      await new Promise((resolve,reject)=>{
        const timer=setTimeout(reject,20000);
        v.onloadedmetadata=()=>{clearTimeout(timer);resolve();};
        v.onerror=()=>{clearTimeout(timer);reject();};
        v.src=u;v.load();
      });
      return v.videoWidth/v.videoHeight;
    }catch{throw new Error('O navegador não conseguiu abrir '+file.name+'. Escolha um arquivo de mídia compatível.');}
    finally{URL.revokeObjectURL(u);}
  }
  async function checkGlb(file){
    if(file.size<20)throw new Error('Arquivo GLB incompleto.');
    const h=new DataView(await file.slice(0,20).arrayBuffer());
    const length=h.getUint32(12,true);
    if(h.getUint32(0,true)!==0x46546c67 || h.getUint32(4,true)!==2 || h.getUint32(8,true)!==file.size || h.getUint32(16,true)!==0x4e4f534a || length>file.size-20)throw new Error('Selecione um arquivo GLB 2.0 válido.');
    const data=JSON.parse(await file.slice(20,20+length).text());
    if(!data.meshes?.length)throw new Error('O GLB precisa conter a geometria da montagem.');
    if([...(data.buffers||[]),...(data.images||[])].some(x=>x.uri && !x.uri.startsWith('data:')))throw new Error('Exporte o GLB com texturas e buffers incorporados para abrir localmente.');
    if(data.extensionsUsed?.some(e=>['KHR_draco_mesh_compression','EXT_meshopt_compression','KHR_texture_basisu'].includes(e)))throw new Error('Para este visor offline, exporte o GLB sem compactação Draco, Meshopt ou KTX2.');
  }
  get('shoot-form').onsubmit=async e=>{
    e.preventDefault();
    const form=e.currentTarget,submit=form.querySelector('[type=submit]');if(submit.disabled)return;
    const type=get('shoot-type').value,def=types[type],model=get('shoot-model').disabled?'':get('shoot-model').value;
    const sku=get('shoot-part').disabled?'':get('shoot-part').value;
    const extras=[...get('extra-parts').querySelectorAll(':checked')].map(c=>({id:c.value,name:catalogData.products.find(p=>p.id===c.value).name}));
    const info={id:crypto.randomUUID(),created:Date.now(),type,title:def.name,year:model?get('shoot-year').value:'',model,modelName:modelIndex.get(model)||'',sku,partName:catalogData.products.find(p=>p.id===sku)?.name || '',extras};
    const frames=[...get('shoot-files').querySelectorAll('input')].flatMap((input,i)=>Array.from(input.files).map(file=>({file,name:file.name,label:def.slots[i]})));
    if(def.sequence)frames.sort((a,b)=>a.name.localeCompare(b.name,'pt-BR',{numeric:true}));
    submit.disabled=true;get('form-note').textContent='Conferindo os arquivos…';
    try{
      if(def.sequence && frames.length<2)throw new Error('Escolha a sequência de fotos da volta completa.');
      let ratio;
      for(const f of frames){
        if(def.model3d){await checkGlb(f.file);continue;}
        const next=await aspect(f.file,def.video);
        if(def.matched && ratio && Math.abs(next/ratio-1)>.015)throw new Error('As fotos têm proporções diferentes. Use o mesmo enquadramento em toda a sequência.');
        ratio=next;
      }
      await mjEnsaios.save(info,frames);await refresh(info.id,true);
      get('form-note').textContent='Ensaio guardado.';get('shoot-editor').open=false;
      get('shoot-title').tabIndex=-1;get('shoot-title').focus({preventScroll:true});screen.scrollIntoView({block:'center'});
      for(const input of get('shoot-files').querySelectorAll('input'))input.value='';
    }catch(err){get('form-note').textContent=err.name==='QuotaExceededError'?'O navegador está sem espaço. Use arquivos menores.':err.message || 'Não foi possível guardar este ensaio.';}
    finally{submit.disabled=false;}
  };
  refresh(new URLSearchParams(location.search).get('ver'),false);
})();
