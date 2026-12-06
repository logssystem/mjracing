const $ = selector => document.querySelector(selector);
const products = catalogData.products;
const brands = catalogData.brands;
const byId = new Map(products.map(p => [p.id, p]));
const money = value => value == null ? 'Sob consulta' : value.toLocaleString('pt-BR', {style:'currency', currency:'BRL'});
const norm = value => String(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const compact = value => norm(value).replace(/[^a-z0-9]/g,'');
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const photoPath = id => 'assets/catalogo/' + catalogData.photos[id].file + '.webp';
const photoRef = id => catalogData.photos[id].ref;
const measuredTip={title:'Medidas da ponta',caption:'Na fotografia da MJ, o corpo dourado mede 3 cm e a extremidade preta mede 1 cm.'};
const includedMount={title:'Suporte incluso',caption:'A MJ identifica nesta foto o suporte de fixação que acompanha a peça.'};
const photoNotes={25352:measuredTip,23043:measuredTip,167040:includedMount,167044:includedMount};
function tailYearNote(p,year){
  return p.id==='9989' && +year>=2024?'Confirme com a MJ a aplicação em '+year+'. A descrição cita 2020 a 2023 e a tabela de variações também oferece anos posteriores.':'';
}
const sorted = (a,b) => a.localeCompare(b,'pt-BR',{numeric:true,sensitivity:'base'});
const modelLookup = new Map();
for (const [brandId,brand] of Object.entries(brands)) {
  for (const [id,name] of Object.entries(brand.models)) modelLookup.set(id,{name,brandId,full:brand.name+' '+name});
}
function fillSelect(select,entries,value) {
  select.replaceChildren(...entries.map(([id,label]) => new Option(label,id)));
  if (entries.some(([id]) => id===value)) select.value=value;
}
function brandOptions() {
  return Object.entries(brands).map(([id,b]) => [id,b.name]).sort((a,b)=>sorted(a[1],b[1]));
}
function modelOptions(brand) {
  return [...modelLookup].filter(([,m])=>!brand || m.brandId===brand)
    .map(([id,m])=>[id,brand?m.name:m.full]).sort((a,b)=>sorted(a[1],b[1]));
}
function application(p,model='') {
  if (p.models.includes(model)) return modelLookup.get(model).full;
  if (!p.models.length) return p.brands.map(id=>brands[id].name).join(' · ') || 'Linha MJ Racing';
  const first=modelLookup.get(p.models[0]).full;
  return p.models.length===1?first:first+' + '+(p.models.length-1);
}
function notice(text) {
  $('#toast').textContent=text;$('#toast').classList.add('visible');
  clearTimeout(notice.timer);notice.timer=setTimeout(()=>$('#toast').classList.remove('visible'),2400);
}

// Only offer combinations present in the WooCommerce variation table. Every selection
// retains its original option index and variation ID, including wildcard attributes.
function modelTerms(p,modelId) {
  const m=modelLookup.get(modelId), attr=p.attrs.find(a=>a.role==='model');
  if(!m || !attr) return [];
  return attr.values.flatMap((v,i)=>[compact(m.full),compact(m.name)].includes(compact(v))?[i]:[]);
}
function yearBounds(term) {
  const years=[...String(term).matchAll(/\b(?:19|20)\d{2}\b/g)].map(m=>Number(m[0]));
  if(years.length===2 && years[1]>=years[0] && years[1]-years[0]<55) return years;
  if(years.length===1) return [norm(term).includes('ate ')?0:years[0],years[0]];
  return null;
}
const fitCache=new Map();
function fitment(p,model) {
  const key=p.id+'|'+model;
  if(fitCache.has(key)) return fitCache.get(key);
  const mi=p.attrs.findIndex(a=>a.role==='model'),yi=p.attrs.findIndex(a=>a.role==='year');
  const terms=modelTerms(p,model);
  const rows=p.variants.filter(r=>!terms.length || r[mi+1]===-1 || terms.includes(r[mi+1]));
  const values=yi<0?[]:p.attrs[yi].values.filter((_,i)=>!p.variants.length || rows.some(r=>r[yi+1]===-1 || r[yi+1]===i));
  const bounds=values.map(yearBounds).filter(Boolean);
  const result={listed:!p.variants.length || rows.length>0,bounds,open:!bounds.length || values.some(v=>/^(todos|todas)$/i.test(v))};
  fitCache.set(key,result);return result;
}
function hasYear(fit,year) {return !year || fit.open || fit.bounds.some(([a,b])=>+year>=a && +year<=b);}
function variationForm(host,p,modelId,onChange=()=>{},preferred={}) {
  const order=p.attrs.map((a,index)=>index).sort((a,b)=>
    ['model','year','finish'].indexOf(p.attrs[a].role)-['model','year','finish'].indexOf(p.attrs[b].role));
  host.replaceChildren();
  const selects=new Map(), picks=p.attrs.map(()=>-1);
  let state;
  const model=modelLookup.get(modelId);
  for (const i of order) {
    const attr=p.attrs[i], label=document.createElement('label'),select=document.createElement('select');
    label.dataset.role=attr.role;
    label.textContent={model:'Aplicação na ficha',year:'Ano da moto',finish:attr.name.startsWith('Parafuso')?'Cor do parafuso':'Acabamento'}[attr.role];
    label.append(select);host.append(label);selects.set(i,select);
    select.addEventListener('change',()=>refresh(i));
  }
  function refresh(changed) {
    let possible=p.variants, year='';
    for (const i of order) {
      const attr=p.attrs[i],select=selects.get(i), prior=select.value;
      const choices=[];
      for(const [j,term] of attr.values.entries()) {
        if (p.variants.length && !possible.some(row=>row[i+1]===j || row[i+1]===-1)) continue;
        if (term==='None') continue;
        const dates=attr.role==='year' ? [...term.matchAll(/\b(?:19|20)\d{2}\b/g)].map(m=>Number(m[0])) : [];
        if(dates.length===2 && dates[1]>=dates[0] && dates[1]-dates[0]<55) {
          for(let y=dates[0];y<=dates[1];y++) choices.push([j+'|'+y,String(y)]);
        } else choices.push([String(j),term]);
      }
      let preferred=prior;
      if (model && attr.role==='model' && changed===undefined) {
        const match=choices.find(([v,t])=>[compact(model.full),compact(model.name)].includes(compact(t)));
        if (match) preferred=match[0];
      }
      if(changed===undefined && defaults[attr.role]) {
        const match=choices.find(([,t])=>norm(t)===norm(defaults[attr.role]));
        if(match) preferred=match[0];
      }
      if(model && attr.role==='model') {
        const terms=modelTerms(p,modelId);
        if(terms.length) choices.splice(0,choices.length,...choices.filter(([v])=>terms.includes(Number(v))));
      }
      if(changed===undefined && defaults.row && defaults.row[i+1]>=0){
        const specific=choices.filter(([v])=>Number(v.split('|')[0])===defaults.row[i+1]);
        if(specific.length && !specific.some(([v])=>v===preferred))preferred=specific[0][0];
      }
      fillSelect(select,choices,preferred);
      const [index,exactYear]=select.value.split('|');
      picks[i]=index===''?-1:Number(index);
      if(attr.role==='year') year=exactYear || (/^\d{4}$/.test(select.selectedOptions[0]?.text) ? select.selectedOptions[0].text : '');
      if(p.variants.length) possible=possible.filter(row=>row[i+1]===-1||row[i+1]===picks[i]);
    }
    const labels=order.map(i=>p.attrs[i].values[picks[i]]).filter(Boolean);
    const finishIndex=p.attrs.findIndex(a=>a.role==='finish');
    const modelAttr=p.attrs.findIndex(a=>a.role==='model');
    const chosenModel=modelAttr<0?'':compact(p.attrs[modelAttr].values[picks[modelAttr]] || '');
    const linkedModel=p.models.find(id=>[compact(modelLookup.get(id).name),compact(modelLookup.get(id).full)].includes(chosenModel));
    const variation=possible.includes(defaults.row)?defaults.row:possible[0];
    state={id:p.id,variation:variation?.[0] || 0,picks:[...picks],year,reportedYear:year || defaults.year || '',model:linkedModel || modelId || '',labels,
      finish:finishIndex<0?'':p.attrs[finishIndex].values[picks[finishIndex]],
      valid:p.available && picks.every(v=>v>=0) && (!p.variants.length || possible.length>0)};
    onChange(state,changed!==undefined,p.attrs[changed]?.role);
  }
  const defaults=preferred || {};
  refresh();
  return ()=>state;
}

const filters={brand:'',model:'',year:'',kind:'',query:'',area:''};
const regions = {
  guidao: {title:'Peças de guidão', accepts:p=>['Manetes','Manoplas','Pesos de guidão','Retrovisores'].includes(p.category)},
  motor: {title:'Peças de motor', accepts:p=>(p.category==='Sliders' && !/roda|traseir|dianteir/i.test(p.name)) || /tampa de [óo]leo/i.test(p.name)},
  traseira: {title:'Peças de traseira', accepts:p=>['Lanternas','Eliminadores de rabeta'].includes(p.category) || /traseir|placa/i.test(p.name)},
  roda: {title:'Peças de roda', accepts:p=>/bico|válvula|roda|eixo/i.test(p.name)}
};
let limit=20,found=[];
const compareKey='mj.compare.v1';
let compared=[];
try{
  const saved=JSON.parse(sessionStorage.getItem(compareKey));
  if(Array.isArray(saved))compared=[...new Set(saved.filter(id=>byId.has(id)))].slice(0,2);
}catch{}
fillSelect($('#bike-brand'),[['','Todas as marcas'],...brandOptions()]);
fillSelect($('#part-category'),[['','Todas as peças'],...[...new Set(products.map(p=>p.category))].sort(sorted).map(k=>[k,k])]);
  function needsModelCheck(p,model){
    const options=p.attrs.find(a=>a.role==='model')?.values;
    return Boolean(model && options?.length>1 && !modelTerms(p,model).length);
  }
function cardFit(p,model,year) {
  if(!model && p.models.length===1)model=p.models[0];
  if(!model)return p.models.length?'Selecione o modelo para conferir o ano':'Aplicação sob consulta';
  if(needsModelCheck(p,model))return 'Modelo e ano a confirmar com a MJ';
  const fit=fitment(p,model);
  if(tailYearNote(p,year))return year+' · confirmar com a MJ';
  if(year && fit.bounds.some(([start,end])=>+year>=start && +year<=end))return year+' listado na ficha';
  if(year)return year+' · ano a confirmar';
  if(p.id==='9989')return 'Conferir o ano na ficha';
  const ranges=[...new Set(fit.bounds.map(([a,b])=>a===b?String(a):!a?'até '+b:a+'–'+b))];
  if(!fit.open && ranges.length && ranges.length<=2)return ranges.join(' / ')+' na ficha';
  return ranges.length?'Consulte os anos da ficha':'Ano a confirmar';
}
function cardPhotos(p){
  const usable=p.images.filter(id=>photoRef(id)!==14111);
  const cover=usable.find(id=>!installationPoints[photoRef(id)]) || usable[0] || p.images[0];
  return {cover,installed:usable.find(id=>installationPoints[photoRef(id)] && photoPath(id)!==photoPath(cover))};
}
function consultationLink(p, model, year, finish) {
  const bike = [modelLookup.get(model)?.full, year].filter(Boolean).join(' ');
  const message = ['Olá! Quero confirmar a aplicação de '+p.name+' (ficha #'+p.id+').',
    bike && 'Minha moto é '+bike+'.', finish && 'Acabamento escolhido: '+finish+'.'];
  return 'https://wa.me/5519974053632?text='+encodeURIComponent(message.filter(Boolean).join(' '));
}
function productCard(p) {
  const {cover,installed:other}=cardPhotos(p);
  const name = esc(p.name);
  const toggle = other ? `<button type="button" class="install-toggle" data-cover="${cover}" data-installed="${other}" aria-pressed="false">Ver instalada</button>` : '';
  return `<article class="product-card">
    <div class="product-image"><button type="button" data-product="${p.id}" aria-label="Detalhes de ${name}"><img loading="lazy" width="400" height="400" src="${photoPath(cover)}" alt="${name}"></button>${toggle}</div>
    <h3>${name}</h3><p class="product-model">${esc(application(p,filters.model))}</p><p class="card-fit">${esc(cardFit(p,filters.model,filters.year))}</p>
    <div class="product-bottom"><div><span class="price">${money(p.price)}</span>${p.pix!=null?'<span class="pix">'+money(p.pix)+' no Pix</span>':''}</div><button class="details-button" data-product="${p.id}" aria-label="Ver peça: ${name}">Ver peça</button></div>
    <button type="button" class="compare-pick" data-compare="${p.id}" aria-pressed="${compared.includes(p.id)}" aria-label="Comparar ${name}">Comparar</button>
  </article>`;
}
function updateComparison(){
  try{sessionStorage.setItem(compareKey,JSON.stringify(compared));}catch{}
  $('#compare-tray').hidden=!compared.length;
  $('#compare-open').disabled=compared.length!==2;
  $('#compare-status').textContent=compared.length===1?'Escolha mais uma peça para comparar.':compared.length+' peças selecionadas';
  document.querySelectorAll('[data-compare]').forEach(b=>b.setAttribute('aria-pressed',String(compared.includes(b.dataset.compare))));
}
function toggleComparison(id){
  if(compared.includes(id))compared=compared.filter(item=>item!==id);
  else if(compared.length<2)compared.push(id);
  else {notice('Limpe a seleção ou desmarque uma peça para trocar.');return;}
  updateComparison();
}
$('#compare-clear').onclick=()=>{compared=[];updateComparison();$('#catalog-title').focus();};
$('#compare-open').onclick=()=>{
  if(compared.length!==2)return;
  const pair=compared.map(id=>byId.get(id));
  const imageCell=p=>{
    const {cover,installed}=cardPhotos(p);
    return '<img src="'+photoPath(cover)+'" alt="'+esc(p.name)+'">'+
      (installed?'<button type="button" data-angle="'+p.id+'" aria-pressed="false">Ver instalada</button>':'');
  };
  const row=(title,content)=>'<tr><th scope="row">'+title+'</th>'+pair.map(p=>'<td>'+content(p)+'</td>').join('')+'</tr>';
  const modelsCell=p=>{
    if(!p.models.length || p.models.includes(filters.model))return esc(application(p,filters.model));
    const names=p.models.map(id=>modelLookup.get(id).full);
    if(names.length<=2)return names.map(esc).join('<br>');
    return '<details><summary>'+names.length+' modelos listados</summary>'+names.map(esc).join('<br>')+'</details>';
  };
  const fit=p=>filters.model&&!p.models.includes(filters.model)?'Sem aplicação listada para '+modelLookup.get(filters.model).full:cardFit(p,filters.model,filters.year);
  $('#compare-body').innerHTML='<table><caption>Preços de referência do catálogo MJ Racing.</caption><thead><tr><td></td>'+pair.map(p=>'<th scope="col">'+esc(p.name)+'</th>').join('')+'</tr></thead><tbody>'+
    row('Foto',imageCell)+row('Preço',p=>esc(money(p.price)))+
    row('Moto',modelsCell)+row('Ano',p=>esc(fit(p)))+
    row('Detalhes da MJ',p=>p.specs.length?p.specs.map(esc).join('<br>'):'Consultar a ficha')+
    row('Ficha',p=>'<button type="button" data-read="'+p.id+'">Ver ficha #'+esc(p.id)+'</button>')+
    row('Seleção',p=>'<button type="button" data-swap="'+p.id+'" aria-label="Trocar '+esc(p.name)+'">Trocar peça</button>')+'</tbody></table>';
  $('#compare-dialog').showModal();
};
$('#compare-body').onclick=e=>{
  const b=e.target.closest('button');
  if(!b)return;
  if(b.dataset.swap){
    $('#compare-dialog').close();toggleComparison(b.dataset.swap);
    const next=$('#product-grid [data-compare][aria-pressed="false"]');
    (next || $('#catalog-title')).focus();
    return;
  }
  if(b.dataset.read){$('#compare-dialog').close();openProduct(b.dataset.read);return;}
  const p=byId.get(b.dataset.angle);
  if(!p)return;
  const mounted=b.getAttribute('aria-pressed')!=='true';
  const {cover,installed}=cardPhotos(p);
  const img=b.parentElement.querySelector('img');
  img.src=photoPath(mounted?installed:cover);
  img.alt=(mounted?'Instalação fotografada pela MJ · ':'')+p.name;
  b.setAttribute('aria-pressed',String(mounted));b.textContent=mounted?'Foto inicial':'Ver instalada';
};
function searchText(value){
  return compact(norm(value).replace(/\b(?:pesinhos?|pesos?)\s+(?:de\s+)?guidao\b/g,'peso guidao').replace(/\bpesinhos?\b/g,'peso'));
}
const searchIndex=new Map(products.map(p=>[p.id,searchText([p.name,p.sku,p.category,...p.models.map(id=>modelLookup.get(id).full)].join(' '))]));
function matchesQuery(p,query){
  if(!query || String(p.id)===query.replace(/^#/,'').trim())return true;
  const words=norm(query).split(/\s+/).filter(w=>w && !['de','da','do','para'].includes(w)).map(searchText).filter(Boolean);
  return words.length>0 && words.every(w=>searchIndex.get(p.id).includes(w));
}
function matchesFilters(p,f) {
  const region=regions[f.area];
  return (!region || region.accepts(p)) && (!f.brand || p.brands.includes(f.brand)) &&
    (!f.model || (p.models.includes(f.model) && fitment(p,f.model).listed)) && hasYear(fitment(p,f.model),f.year) && (!f.kind || p.category===f.kind) &&
    matchesQuery(p,f.query);
}
function withoutFilter(key) {
  const next={...filters,[key]:''};
  if(key==='model'||key==='brand')next.year='';
  return next;
}
function renderCatalog(reset=true) {
  if(reset) limit=20;
  const region = regions[filters.area];
  found=products.filter(p=>matchesFilters(p,filters));
  const order=$('#catalog-order').value;
  if(order==='nome')found.sort((a,b)=>sorted(a.name,b.name));
  if(order==='menor' || order==='maior'){
    found.sort((a,b)=>{
      if(a.price==null || b.price==null)return Number(a.price==null)-Number(b.price==null);
      return order==='menor'?a.price-b.price:b.price-a.price;
    });
  }
  const vehicle = modelLookup.get(filters.model)?.full || brands[filters.brand]?.name;
  const title = region?.title || (vehicle?'Peças':'Catálogo de acessórios');
  $('#catalog-title').textContent = title + (vehicle ? ' para '+vehicle : '') + (filters.year?' · '+filters.year:'');
  $('#result-summary').textContent=found.length+' '+(found.length===1?'produto':'produtos')+(filters.kind?' · '+filters.kind:'')+(filters.query?' para “'+filters.query+'”':'');
  $('#clear-filters').hidden=!Object.values(filters).some(Boolean);
  const chips=[['area',region?.title],['kind',filters.kind],['query',filters.query],['year',filters.year],['model',vehicle && filters.model && vehicle],['brand',!filters.model && brands[filters.brand]?.name]].filter(([,v])=>v);
  $('#active-filters').replaceChildren(...chips.map(([key,label])=>{
    const b=document.createElement('button');b.type='button';b.textContent=label+' ×';b.setAttribute('aria-label','Remover filtro '+label);
    b.onclick=()=>{Object.assign(filters,withoutFilter(key));
      if(key==='area')history.replaceState(null,'','#catalogo');
      if(['brand','model','year'].includes(key))motoMJ.vehicle(filters.model,filters.year);
      syncFilters();};return b;
  }));
  $('#product-grid').innerHTML=found.slice(0,limit).map(productCard).join('') || '<div class="empty-state"><h3>Nenhuma peça reúne esses filtros</h3><p>Remova um dos filtros acima para ampliar a seleção.</p><button class="button" id="reset-empty">Ver catálogo completo</button></div>';
  if(!found.length && chips.length){
    const allBikes={...filters,model:'',brand:'',year:''};
    const widerCount=filters.query && vehicle?products.filter(p=>matchesFilters(p,allBikes)).length:0;
    const paths=chips.map(([key,label],index)=>{
      const next=withoutFilter(key),count=products.filter(p=>matchesFilters(p,next)).length;
      return {label,count,index};
    }).filter(p=>p.count).sort((a,b)=>a.count-b.count);
    const tip=$('.empty-state p'), path=paths[0];
    if(widerCount){
      tip.textContent='Nenhum resultado em '+vehicle+'. ';
      const b=document.createElement('button');b.type='button';b.className='filter-recovery';
      b.textContent='Ver '+widerCount+(widerCount===1?' peça':' peças')+' em todas as motos';
      b.onclick=()=>{Object.assign(filters,allBikes);syncFilters();$('#catalog-title').focus();};
      tip.append(b);
    }else if(path){
      const b=document.createElement('button');b.type='button';b.className='filter-recovery';
      b.textContent='Remover “'+path.label+'” e ver '+path.count+(path.count===1?' peça':' peças');
      b.onclick=()=>$('#active-filters').children[path.index].click();
      tip.replaceChildren(b);
    }else tip.textContent='Retire mais de um filtro ou volte ao catálogo completo.';
  }
  $('#more-products').hidden=limit>=found.length;
}
function catalogYears(model,year) {
  const years=new Set(year?[year]:[]);
  if(model) for(const p of products.filter(p=>p.models.includes(model))) {
    for(const [start,end] of fitment(p,model).bounds) {
      if(start) for(let y=start;y<=end;y++) years.add(String(y));
      else years.add(String(end));
    }
  }
  return [...years].sort().reverse();
}
function syncFilters() {
  $('#bike-brand').value=filters.brand;
  fillSelect($('#bike-model'),[['','Todos os modelos'],...modelOptions(filters.brand)],filters.model);
  const years=catalogYears(filters.model,filters.year);
  fillSelect($('#bike-year'),[['','Todos os anos'],...years.map(y=>[y,y])],filters.year);
  $('#bike-year').disabled=!filters.model || !years.length;
  $('#part-category').value=filters.kind;$('#search').value=filters.query;renderCatalog();
}
function resetFilters(){
  if (filters.area && location.hash.startsWith('#catalogo/')) history.replaceState(null,'','#catalogo');
  Object.assign(filters,{brand:'',model:'',year:'',kind:'',query:'',area:''});
  motoMJ.vehicle('');
  syncFilters();
}
window.mjCatalogArea = key => {
  const area = Object.hasOwn(regions,key) ? key : '';
  if(area!==filters.area) Object.assign(filters,{area,kind:'',query:''});
  const vehicle=modelLookup.get(motoMJ.model);
  if(vehicle) Object.assign(filters,{model:motoMJ.model,brand:vehicle.brandId,year:motoMJ.year});
  else if(filters.model) Object.assign(filters,{model:'',brand:'',year:''});
  syncFilters();
};
$('#mobile-filters').onclick = event => {
  const button = event.currentTarget;
  const open = button.getAttribute('aria-expanded') !== 'true';
  button.setAttribute('aria-expanded',String(open));
  button.textContent = open ? 'Fechar filtros' : 'Filtrar peças';
};
$('#clear-filters').onclick=resetFilters;
$('#catalog-order').onchange=()=>renderCatalog();
$('#bike-brand').onchange=e=>{filters.brand=e.target.value;filters.model='';filters.year='';motoMJ.vehicle('');syncFilters();};
$('#bike-model').onchange=e=>{filters.model=e.target.value;filters.year='';if(filters.model)filters.brand=modelLookup.get(filters.model).brandId;motoMJ.vehicle(filters.model);syncFilters();};
$('#bike-year').onchange=e=>{filters.year=e.target.value;motoMJ.vehicle(filters.model,filters.year);renderCatalog();};
$('#part-category').onchange=e=>{filters.kind=e.target.value;renderCatalog();};
$('#more-products').onclick=()=>{limit+=20;renderCatalog(false);};
$('#product-grid').onclick=e=>{
  const b=e.target.closest('button');
  if(b?.dataset.compare){toggleComparison(b.dataset.compare);return;}
  if(b?.dataset.installed) {
    const installed = b.getAttribute('aria-pressed') !== 'true';
    const image = b.closest('.product-image').querySelector('img');
    image.src = photoPath(installed ? b.dataset.installed : b.dataset.cover);
    const name = b.closest('article').querySelector('h3').textContent;
    image.alt = installed ? 'Instalação na moto de referência da ficha. '+name : name;
    b.setAttribute('aria-pressed',String(installed));
    b.textContent = installed ? 'Foto inicial' : 'Ver instalada';
  } else if(b?.dataset.product) openProduct(b.dataset.product);
  else if(b?.id==='reset-empty') resetFilters();
};
window.mjSearch = query => {
  const code=query.trim().replace(/^#\s*/,'');
  if(/^\d+$/.test(code)){
    if(byId.has(code)){openProduct(code);return;}
    for(const product of products){
      const row=product.variants.find(v=>String(v[0])===code);
      if(row){openProduct(product.id,row);return;}
    }
  }
  Object.assign(filters,{area:'',kind:'',query});
  /* Moto salva sem a peça buscada: procura em todas as motos só nesta busca.
     A moto continua salva (motoMJ) e volta a filtrar na próxima visita ao catálogo. */
  const vehicle=modelLookup.get(filters.model)?.full || brands[filters.brand]?.name;
  if(query && vehicle && !products.some(p=>matchesFilters(p,filters))){
    const allBikes={...filters,model:'',brand:'',year:''};
    if(products.some(p=>matchesFilters(p,allBikes))){
      Object.assign(filters,allBikes);
      notice('Nenhuma peça para '+vehicle+'. Mostrando todas as motos.');
    }
  }
  syncFilters();
};

/* Peças da moto salva para o início (sua-moto.js), pela mesma regra do catálogo */
window.mjPartsFor=(model,year='')=>{
  const bike=modelLookup.get(model);
  if(!bike)return null;
  const f={brand:bike.brandId,model,year:/^\d{4}$/.test(year)?year:'',kind:'',query:'',area:''};
  return {bike:bike.full,year:f.year,items:products.filter(p=>matchesFilters(p,f)).map(p=>({
    id:p.id,name:p.name,category:p.category,available:p.available!==false,
    price:money(p.price),pix:p.pix!=null?money(p.pix):'',photo:photoPath(cardPhotos(p).cover),fit:cardFit(p,model,f.year)
  }))};
};
let returnToCatalog='#catalogo';
window.mjOpenSheet=code=>{
  if(!byId.has(code))return false;
  openProduct(code);return true;
};
$('#product-dialog').addEventListener('close',()=>{
  if(location.hash.startsWith('#catalogo/ficha/'))history.replaceState(history.state,'',returnToCatalog);
});
function openProduct(id,row,selectedModel='') {
  const p=byId.get(id);
  const mi=p.attrs.findIndex(a=>a.role==='model');
  const targetModel=p.models.includes(filters.model)?filters.model:'';
  const recordModel=row && mi>=0 && row[mi+1]>=0?p.models.find(model=>modelTerms(p,model).includes(row[mi+1])):'';
  const m=recordModel || selectedModel || targetModel || (p.models.length===1?p.models[0]:'');
  const chooseModel=!m && p.models.length>1;
  const uncertain=needsModelCheck(p,m) && !row;
  const wantedYear=m && m===filters.model?filters.year:'';
  const installed=p.images.filter(i=>installationPoints[photoRef(i)] && photoRef(i)!==14111);
  const unmarked=p.images.filter(i=>!installationPoints[photoRef(i)]);
  const views=[...new Set([p.images[0],installed[0],unmarked[0],...p.images].filter(i=>i && photoRef(i)!==14111))];
  $('#product-detail').innerHTML=`<div class="detail-layout"><div class="detail-media"><img id="detail-photo" alt=""><div class="detail-angles" aria-label="Fotos da ficha"></div><p id="detail-caption" class="fit-note"></p></div><div><p class="eyebrow">${esc(p.category)}</p><h2 id="detail-name">${esc(p.name)}</h2><span class="price">${money(p.price)}</span>${p.id==='9989'?'<a class="inline-link" id="detail-lamp-story" href="#lanterna-mj">Ver a lanterna instalada e assistir ao vídeo →</a>':''}<p class="technical-ref">Ficha #${esc(p.id)}${p.sku && p.sku!==p.name?' · '+esc(p.sku):''}</p><p>${p.models.map(id=>esc(modelLookup.get(id).full)).join(' · ') || 'Aplicação sob consulta'}</p><p>${p.specs.map(esc).join('<br>')}</p><div id="detail-options" class="variant-list"></div><p id="fit-note" class="fit-note"></p><button id="add-cart" class="button primary">Adicionar ao carrinho</button><button id="garage-link" class="button outline">Ver na garagem</button><a class="inline-link" target="_blank" rel="noopener" href="${esc(p.link)}">Ficha na MJ Racing ↗</a>${p.category==='Sliders'?'<p><a class="inline-link" id="warranty-story" href="#avaliacoes">Leia o relato do Gustavo sobre a reposição de um parafuso de slider</a></p>':''}</div></div>`;
  const gallery=$('.detail-angles');
  if(!targetModel && !recordModel && p.models.length>1){
    const label=document.createElement('label'),selector=document.createElement('select');
    label.className='detail-bike-picker';label.textContent='Para qual moto?';selector.id='detail-bike';
    fillSelect(selector,[['','Escolha sua moto'],...p.models.map(mid=>[mid,modelLookup.get(mid).full]).sort((a,b)=>sorted(a[1],b[1]))],m);
    selector.onchange=()=>{openProduct(id,row,selector.value);$('#detail-bike').focus();};
    label.append(selector);$('#detail-options').before(label);
  }
  const consult=document.createElement('a');
  consult.className='inline-link';consult.id='detail-consult';consult.target='_blank';consult.rel='noopener';
  consult.textContent='Confirmar aplicação com a MJ ↗';
  $('#fit-note').after(consult);
  $('#detail-options').hidden=uncertain || chooseModel;
  function selectPhoto(i) {
    const mounted=installed.includes(views[i]), note=photoNotes[photoRef(views[i])];
    const label=note?.caption || (mounted?'Instalação fotografada pela MJ. A galeria pode atender a mais de um modelo.':'Foto da galeria original desta peça.');
    $('#detail-photo').src=photoPath(views[i]);$('#detail-photo').alt=p.name+'. '+label;
    $('#detail-caption').textContent=label;
    [...gallery.children].forEach((b,n)=>b.setAttribute('aria-pressed',String(i===n)));
  }
  views.forEach((v,i)=>{
    const b=document.createElement('button');b.type='button';
    b.textContent=photoNotes[photoRef(v)]?.title || (installed.includes(v)?'Instalação':'Foto')+' '+(i+1);
    b.onclick=()=>selectPhoto(i);gallery.append(b);
  });
  selectPhoto(0);
  const sheet=p.images.map(i=>catalogData.photos[i].file).find(f=>acabamentosMJ.sheets.includes(f));
  if(sheet){
    const box=document.createElement('details'),title=document.createElement('summary'),host=document.createElement('div');
    box.className='ficha-cores';title.textContent='Comparar acabamentos fotografados';box.append(title,host);
    $('.detail-media').append(box);box.ontoggle=()=>{if(box.open && !host.childElementCount)acabamentosMJ.render(host,sheet);};
  }
  if($('#detail-lamp-story'))$('#detail-lamp-story').onclick=()=>$('#product-dialog').close();
  const memory=motoMJ.draft(m).choice;
  let preferredYear=wantedYear;
  const choice=variationForm($('#detail-options'),p,m,(s,changed,role)=>{
    if(changed && role==='year')preferredYear=s.year;
    const missing=Boolean(row && !changed && s.variation!==row[0]);
    const yearMismatch=Boolean(preferredYear && ((s.year && s.year!==preferredYear) || !hasYear(fitment(p,m),preferredYear)));
    if(missing || uncertain || yearMismatch || chooseModel)s.valid=false;
    if(uncertain){s.model=m;s.year=wantedYear;s.finish='';}
    const year=yearMismatch?preferredYear:s.year || preferredYear;
    consult.href=chooseModel?consultationLink(p):consultationLink(p,s.model,year,s.finish);
    $('#add-cart').disabled=!s.valid;
    $('#garage-link').disabled=missing || chooseModel;
    $('.technical-ref').textContent='Ficha #'+p.id+(p.sku && p.sku!==p.name?' · '+p.sku:'')+(missing?' · Código consultado #'+row[0]:!chooseModel && !uncertain && s.variation?' · Variação #'+s.variation:'');
    $('#fit-note').textContent=uncertain?'A identificação do modelo difere na tabela de variantes. Confirme a aplicação com a MJ.':yearMismatch?'O ano selecionado ('+wantedYear+') difere da variante exibida. Confira o ano com a MJ.':missing?'O código #'+row[0]+' consta no catálogo com opções incompletas. Escolha uma combinação ou consulte a MJ.':tailYearNote(p,s.year || wantedYear) || (!s.valid?'Combinação sob consulta na MJ.':s.year?'Ano listado na ficha · '+s.year:
      wantedYear?'Moto selecionada · '+wantedYear+'. Confirme o ano exato com a MJ.':'Confira a aplicação e o ano com a MJ.');
    if(chooseModel)$('#fit-note').textContent='Escolha a moto para ver os acabamentos e conferir a aplicação.';
  },{year:wantedYear,finish:memory?.id===id?memory.finish:'',row});
  const fixedModel=$('#detail-options [data-role="model"]');
  if($('#detail-bike') && m && fixedModel?.querySelector('select').options.length===1)fixedModel.hidden=true;
  if($('#warranty-story')) $('#warranty-story').onclick=()=>$('#product-dialog').close();
  $('#add-cart').onclick=()=>{addSelection(choice());$('#product-dialog').close();notice('Peça adicionada ao carrinho.');};
  $('#garage-link').onclick=()=>{$('#product-dialog').close();window.openGarageProduct(id,choice().model,{...choice(),year:preferredYear || choice().year});};
  if(!$('#product-dialog').open){
    returnToCatalog=location.hash.startsWith('#catalogo/') && !location.hash.startsWith('#catalogo/ficha/')?location.hash:'#catalogo';
    history.replaceState(history.state,'','#catalogo/ficha/'+p.id);
    $('#product-dialog').showModal();
  }
}
const cartStorage='mj-racing.cart.v1';
const legacyIds={slider:'18572','slider-cb':'165722',manetes:'18337',retrovisor:'18226',tampa:'14843'};
function readCart(){
  try {
    const rows=JSON.parse(localStorage.getItem(cartStorage)||'[]');
    if(!Array.isArray(rows)) return [];
    return rows.map(r=>{
      if (!r || !Number.isInteger(r.qty) || r.qty<1 || r.qty>99) return null;
      const id=legacyIds[r.id] || String(r.id),p=byId.get(id);
      if(!p) return null;
      if(legacyIds[r.id]) return {id,qty:r.qty,variation:0,picks:[],year:/^\d{4}$/.test(r.year)?String(r.year):'',model:p.models[0]||'',labels:[String(r.color||'')].filter(Boolean)};
      return {id,qty:r.qty,variation:Number(r.variation)||0,picks:Array.isArray(r.picks)?r.picks.filter(Number.isInteger):[],year:/^\d{4}$/.test(r.year)?String(r.year):'',reportedYear:/^\d{4}$/.test(r.reportedYear)?String(r.reportedYear):'',model:modelLookup.has(r.model)?r.model:'',labels:Array.isArray(r.labels)?r.labels.filter(l=>typeof l==='string'):[]};
    }).filter(Boolean);
  } catch {return [];}
}
let cart=readCart();
function addSelection(s) {
  if(!s?.valid) return;
  const {id,variation,picks,year,model,labels}=s;
  const reportedYear=s.reportedYear || year || '';
  const item=cart.find(r=>r.id===id && r.year===year && (r.reportedYear || r.year || '')===reportedYear && r.model===model && r.variation===variation && JSON.stringify(r.picks)===JSON.stringify(picks));
  if(item)item.qty=Math.min(99,item.qty+1);else cart.push({id,variation,picks,year,reportedYear,model,labels,qty:1});
  updateCart();
}
function updateCart(){
  let total=0,count=0;const lines=[];
  $('#cart-items').innerHTML=cart.map((r,i)=>{
    const p=byId.get(r.id);total+=(p.price||0)*r.qty;count+=r.qty;
    const yearNote=tailYearNote(p,r.year) || r.year || (r.reportedYear?r.reportedYear+' (ano informado, a confirmar)':'');
    const detail=[...new Set([modelLookup.get(r.model)?.full,...r.labels,yearNote,'Ficha #'+p.id].filter(Boolean))].join(' · ');
    lines.push(r.qty+' × '+p.name+' · '+detail+(r.variation?' · var. '+r.variation:''));
    return `<div class="cart-row"><div><strong>${esc(p.name)}</strong><small>${esc(detail)} · ${money(p.price)}</small></div><div class="qty-controls"><button data-at="${i}" data-delta="-1" aria-label="Diminuir" ${r.qty===1?'disabled':''}>−</button><span>${r.qty}</span><button data-at="${i}" data-delta="1" aria-label="Aumentar" ${r.qty===99?'disabled':''}>+</button><button data-at="${i}" data-delta="0">Remover</button></div><strong>${money((p.price||0)*r.qty)}</strong></div>`;
  }).join('') || '<p>Seu carrinho está vazio.</p>';
  $('#cart-count').textContent=count;$('#cart-total').textContent=money(total);
  $('#quote').hidden=$('#empty-cart').hidden=!cart.length;
  $('#quote').href='https://wa.me/5519974053632?text='+encodeURIComponent(['Olá! Gostaria de consultar estas peças:',...lines,'Subtotal de referência '+money(total)].join('\n'));
  try{localStorage.setItem(cartStorage,JSON.stringify(cart));}catch{}
}
$('#cart-items').onclick=e=>{const b=e.target.closest('[data-at]');if(!b)return;const i=Number(b.dataset.at),d=Number(b.dataset.delta);if(d)cart[i].qty=Math.min(99,Math.max(1,cart[i].qty+d));else cart.splice(i,1);updateCart();};

$('#empty-cart').onclick=()=>{cart=[];updateCart();};
document.querySelectorAll('.close-dialog').forEach(b=>b.onclick=()=>b.closest('dialog').close());
document.querySelectorAll('dialog:not(#brand-intro)').forEach(d=>d.addEventListener('click',e=>{if(e.target!==d)return;const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();}));
syncFilters();updateCart();updateComparison();
