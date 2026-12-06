// Pixel centers of the named finishes on the original 520 × 500 MJ reference sheet.
const acabamentosMJ = (() => {
  const file='f80c922cdbe4065a';
  const colors=[
    ['Preto fosco',254,298], ['Preto brilhante',310,298], ['Azul claro',422,298], ['Azul escuro',370,298],
    ['Dourado claro',367,200], ['Dourado escuro',316,200], ['Verde claro',417,200], ['Verde escuro',468,200],
    ['Prata',145,298], ['Titânio',198,298], ['Branco fosco metalizado',90,298],
    ['Vermelho',209,200], ['Vinho',156,200], ['Roxo',105,200], ['Rosa',54,200], ['Laranja',263,200]
  ];
  const sliderFile='8bcf73f592128249';
  const sliderColors=[
    ['Preto fosco',361,408],['Preto brilho',284,408],['Titânio',208,408],['Prata',135,408],
    ['Branco fosco metalizado',57,408],['Vinho',439,408],['Azul escuro',134,278],['Azul claro',210,278],
    ['Verde escuro',283,278],['Verde claro',359,278],['Pink',58,149],['Vermelho fosco',134,149],
    ['Vermelho brilho',210,149],['Laranja',285,149],['Dourado escuro',362,149],['Dourado claro',439,149]
  ];
  function render(host,sheet=file) {
    const isSlider=sheet===sliderFile, palette=isSlider?sliderColors:colors;
    const panels=document.createElement('div');
    panels.className='sample-pair';
    for (const [side,label] of ['Primeiro acabamento','Segundo acabamento'].entries()) {
      const field=document.createElement('label');
      const select=document.createElement('select');
      for(const [name] of palette) select.add(new Option(name,name));
      select.selectedIndex=side;
      const sample=document.createElement('span');
      sample.className='sample-photo';sample.setAttribute('aria-hidden','true');
      function show(){
        const [,x,y]=palette[select.selectedIndex],scale=isSlider?1.5:2;
        sample.style.backgroundImage='url(assets/catalogo/'+sheet+'.webp)';
        sample.style.backgroundSize=isSlider?'720px 720px':'1040px 1000px';
        sample.style.backgroundPosition=(52-x*scale)+'px '+(62-y*scale)+'px';
      }
      select.onchange=show;show();
      const frame=document.createElement('span');
      frame.className='sample-frame';frame.append(sample);
      const caption=document.createElement('span');
      caption.className='sample-label';caption.textContent=label;
      field.append(frame,caption,select);panels.append(field);
    }
    const full=document.createElement('details'),title=document.createElement('summary'),img=new Image();
    title.textContent='Ver cartela original';img.src='assets/catalogo/'+sheet+'.webp';img.loading='lazy';img.alt='Cartela MJ com dezesseis acabamentos identificados por nome';
    full.append(title,img);host.replaceChildren(panels,full);host.classList.add('finish-samples');
  }
  return {sheets:[file,sliderFile],render};
})();
