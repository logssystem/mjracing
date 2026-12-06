/* Revolved profile of the photographed nylon-tip slider. Coordinates are relative
   to its catalog photograph; they are not manufacturing or installation dimensions. */
const sliderScans={
  '165722':{image:158921,origin:[244,385],scale:1},
  '18572':{image:18574,origin:[252,345],scale:1.022}
};
function createSliderInspector(canvas) {
  const gl=canvas.getContext('webgl',{antialias:true,alpha:true});
  if(!gl)return null;
  function compile(type,src){
    const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));return sh;
  }
  const program=gl.createProgram();
  gl.attachShader(program,compile(gl.VERTEX_SHADER,`
    attribute vec3 vertex;attribute vec2 uv;varying vec2 texUV;varying float station;
    uniform float yaw,pitch,aspect,zoom;
    void main(){
      texUV=uv;station=vertex.x*118.0+143.0;
      vec3 p=vec3(cos(yaw)*vertex.x+sin(yaw)*vertex.z,vertex.y,-sin(yaw)*vertex.x+cos(yaw)*vertex.z);
      vec3 q=vec3(p.x,cos(pitch)*p.y-sin(pitch)*p.z,sin(pitch)*p.y+cos(pitch)*p.z);
      float w=3.7-q.z;
      gl_Position=vec4(q.x*zoom/aspect,q.y*zoom,-q.z,w);
    }`));
  gl.attachShader(program,compile(gl.FRAGMENT_SHADER,`
    precision mediump float; varying vec2 texUV; varying float station;
    uniform sampler2D surface; uniform vec3 tint; uniform float recolor;
    void main(){
      vec3 c=texture2D(surface,texUV).rgb;
      float red=max(0.0,c.r-max(c.g,c.b));
      float mask=smoothstep(39.0,43.0,station)*(1.0-smoothstep(151.0,157.0,station));
      vec3 finish=vec3(min(c.r,min(c.g,c.b)))+red*tint;
      gl_FragColor=vec4(mix(c,finish,mask*recolor*smoothstep(0.025,0.12,red)),1.0);
    }`));
  gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))return null;gl.useProgram(program);
  const buffer=gl.createBuffer(),indexBuffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  for(const [name,size,offset] of [['vertex',3,0],['uv',2,12]]){
    const loc=gl.getAttribLocation(program,name);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,20,offset);
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indexBuffer);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);
  const U={};for(const n of ['yaw','pitch','aspect','zoom','tint','recolor'])U[n]=gl.getUniformLocation(program,n);
  let count=0,yaw=-.48,pitch=-.23;
  function draw(){
    const w=Math.max(1,Math.round(canvas.clientWidth*Math.min(devicePixelRatio,2)));
    const h=Math.max(1,Math.round(canvas.clientHeight*Math.min(devicePixelRatio,2)));
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    gl.viewport(0,0,w,h);gl.clearColor(.92,.925,.925,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform1f(U.yaw,yaw);gl.uniform1f(U.pitch,pitch);gl.uniform1f(U.aspect,w/h);gl.uniform1f(U.zoom,Math.min(4.2,2.65*w/h));
    gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,0);
  }
  // Axial station and radius read from the reference photo. The front recess,
  // nylon tip, anodized grooves, spacers and mounting stud share a continuous mesh.
  const profile=[[18,0],[18,14],[17,17],[21,20],[19,24],[6,31],[0,39],[0,48],[1,55],[4,59],[10,61],[36,66],[41,67],[43,69],[46,69],[47,65],[52,65],[54,69],[59,69],[61,64],[68,64],[71,68],[75,68],[78,62],[86,62],[88,67],[93,67],[97,64],[146,58],[151,56],[154,54],[154,44],[181,42],[186,39],[187,29],[233,27],[239,23],[241,12],[287,10],[298,9],[302,6],[303,0]];
  return {draw,move(dx,dy){yaw+=dx;pitch=Math.max(-1.4,Math.min(1.4,pitch+dy));draw();},
    load(img,scan,finish){
      const verts=[],ids=[],sides=112;
      // Split long axial spans so the projected photographic highlights interpolate smoothly.
      const rings=[profile[0]];
      for(let i=1;i<profile.length;i++){
        const [a,b]=profile[i-1],[z,r]=profile[i],steps=Math.max(1,Math.ceil(Math.abs(z-a)/8));
        for(let j=1;j<=steps;j++)rings.push([a+(z-a)*j/steps,b+(r-b)*j/steps]);
      }
      rings.forEach(([z,r],i)=>{
        for(let j=0;j<=sides;j++){
          const angle=j/sides*2*Math.PI,cs=Math.cos(angle),sn=Math.sin(angle);
          const radial=r*.96;
          const frontFace=i<=9;
          const axial=(z+.49*radial*(frontFace?cs:Math.abs(cs)))*scan.scale;
          const width=(-4+.017*z+radial*sn)*scan.scale;
          const u=(scan.origin[0]+.705*axial+.709*width)/img.naturalWidth;
          const v=(scan.origin[1]-.709*axial+.705*width)/img.naturalHeight;
          verts.push((z-143)/118,-r*sn/139,r*cs/139,u,v);
          if(i && j){const k=i*(sides+1)+j;ids.push(k-sides-2,k-1,k,k-sides-2,k,k-sides-1);}
        }
      });
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.STATIC_DRAW);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(ids),gl.STATIC_DRAW);
      try{gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);}catch{return false;}
      const color={blue:[.13,.25,1],black:[.40,.40,.41],titanium:[.71,.70,.71]}[finish];
      gl.uniform3fv(U.tint,color || [1,.11,.085]);gl.uniform1f(U.recolor,color?1:0);
      count=ids.length;yaw=.56;pitch=-.24;draw();return true;
    }};
}
