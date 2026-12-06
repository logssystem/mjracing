// The public reference is bundled. Local photo sessions live in this browser.
const mjEnsaios = (() => {
  const reference={
    id:'rabeta-mj',type:'galeria',model:'347',modelName:'BMW S1000 RR',sku:'9989',partName:'Lanterna integrada',
    title:'A traseira da S1000 RR',source:'Fotografias da ficha da MJ Racing',
    frames:[
      ['b7698c8433d99920','Três quartos','A posição do conjunto na traseira da moto.'],
      ['c64b3f9bc348f79c','Perfil','O perfil do suporte sob a rabeta.'],
      ['5e820f28e3672a97','Luz acesa','Faixa âmbar fotografada por trás.'],
      ['79e3e8d68d9d7c89','Bancada','Lanterna, chapa e pontos de fixação.']
    ].map(([f,label,caption])=>({url:'assets/catalogo/'+f+'.webp',label,caption}))
  };
  const types={
    comparacao:{name:'Antes e depois da instalação',slots:['Moto original','Peça instalada'],hint:'Use o mesmo lado, altura e distância nas duas fotos. Mantenha a moto e a câmera paradas.',matched:true},
    giro:{name:'Giro da moto equipada',slots:['Volta completa'],hint:'Escolha as fotos de uma volta completa em ordem. Numere os nomes na sequência de captura, por exemplo 01, 02 e 03. O visor usa os ângulos fotografados.',sequence:true,matched:true},
    modelo:{name:'Montagem em 3D',slots:['Moto e peças montadas em GLB'],hint:'Selecione um GLB 2.0 da moto já equipada, com texturas incorporadas. Se o arquivo incluir variantes de material, será possível alterná-las no visor.',model3d:true},
    luz:{name:'Estados da lanterna',slots:['Apagada','Posição','Freio'],hint:'Mantenha a exposição e o enquadramento fixos e identifique cada função ao fotografar.',matched:true},
    video:{name:'Manete em movimento',slots:['Vídeo do regulador'],hint:'Selecione um vídeo curto da manete instalada e do regulador em uso.',video:true},
    escala:{name:'Escala da peça',slots:['Instalada','Na mão'],hint:'Use a mesma referência e acabamento nas duas fotos.'},
    fabrica:{name:'Da bancada à peça pronta',slots:['Usinagem','Acabamento','Peça pronta'],hint:'Registre a mesma peça em três etapas reais da fábrica.',workshop:true},
    loja:{name:'Chegada à loja',slots:['Fachada','Entrada'],hint:'Mostre a loja a partir da rua e o acesso de quem chega a pé.',location:true}
  };
  let database;
  function db(){
    if(!database) database=new Promise((resolve,reject)=>{
      const req=indexedDB.open('mj.ensaios',1);
      req.onupgradeneeded=()=>{req.result.createObjectStore('fichas',{keyPath:'id'});req.result.createObjectStore('arquivos');};
      req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
    });
    return database;
  }
  async function read(store,id){
    const connection=await db();
    return new Promise((resolve,reject)=>{
      const s=connection.transaction(store).objectStore(store),r=id?s.get(id):s.getAll();
      r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
    });
  }
  async function save(info,frames){
    const connection=await db();
    await new Promise((resolve,reject)=>{
      const tx=connection.transaction(['fichas','arquivos'],'readwrite');
      tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);tx.onerror=()=>reject(tx.error);
      tx.objectStore('fichas').put(info);tx.objectStore('arquivos').put(frames,info.id);
    });
  }
  async function list(){
    let saved=[];try{saved=await read('fichas');}catch{}
    const published=globalThis.ensaiosPublicadosMJ || [];
    const ids=new Set(published.map(s=>s.id));
    return [reference,...published,...saved.filter(s=>!ids.has(s.id)).sort((a,b)=>b.created-a.created)];
  }
  async function links(host,filter){
    if(!host)return;
    const token=JSON.stringify(filter);host.dataset.filter=token;
    const records=await list();
    if(host.dataset.filter!==token)return;
    const matches=records.filter(s=>Object.entries(filter).every(([k,v])=>
      k==='sku'?(s.sku===v || s.extras?.some(p=>p.id===v)):(!v || s[k]===v || (k==='year' && s.id===reference.id))));
    host.replaceChildren(...matches.map(s=>{
      const a=document.createElement('a');a.href='ensaios.html?ver='+encodeURIComponent(s.id);
      a.textContent=s.title+(s.year?' · '+s.year:'');return a;
    }));
  }
  return {reference,types,list,links,save,frames:id=>read('arquivos',id)};
})();
