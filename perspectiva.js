// A photograph is projected onto its visible surface. The mounting bolt and the
// end of the slider have different depths. Limit the orbit to photographed detail.
function createPhotoPerspective(canvas) {
  const gl=canvas.getContext('webgl',{alpha:false,antialias:true,preserveDrawingBuffer:false});
  if(!gl) return null;
  function shader(type,source) {
    const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    return s;
  }
  const program=gl.createProgram();
  gl.attachShader(program,shader(gl.VERTEX_SHADER,`
    attribute vec2 uv; varying vec2 photoUV;
    uniform vec2 base,tip,camera; uniform float radius,aspect;
    void main(){
      photoUV=uv;
      vec2 units=vec2(aspect,1.0), axis=(tip-base)*units, pos=(uv-base)*units;
      float t=clamp(dot(pos,axis)/max(dot(axis,axis),0.00001),0.0,1.0);
      float across=length(pos-t*axis)/radius;
      float silhouette=1.0-smoothstep(0.68,1.30,across);
      float depth=silhouette*(0.013+t*length(axis)*0.83+radius*sqrt(max(0.0,1.0-across*across)));
      vec2 pivot=(base+tip)*0.5;
      vec3 v=vec3((uv-pivot)*units,depth);
      float sy=sin(camera.x),cy=cos(camera.x),sp=sin(camera.y),cp=cos(camera.y);
      vec3 turn=vec3(cy*v.x+sy*v.z,v.y,-sy*v.x+cy*v.z);
      vec3 orbit=vec3(turn.x,cp*turn.y-sp*turn.z,sp*turn.y+cp*turn.z);
      vec2 screen=pivot+orbit.xy/units*(2.8/(2.8-orbit.z+depth));
      gl_Position=vec4(screen.x*2.0-1.0,1.0-screen.y*2.0,-orbit.z,1.0);
    }`));
  gl.attachShader(program,shader(gl.FRAGMENT_SHADER,`precision mediump float;varying vec2 photoUV;uniform sampler2D photo;void main(){gl_FragColor=texture2D(photo,photoUV);}`));
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  const n=144,uv=[],indices=[];
  for(let y=0;y<=n;y++) for(let x=0;x<=n;x++) uv.push(x/n,y/n);
  for(let y=0;y<n;y++) for(let x=0;x<n;x++){
    const a=y*(n+1)+x,b=a+n+1;indices.push(a,b,a+1,a+1,b,b+1);
  }
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(uv),gl.STATIC_DRAW);
  const loc=gl.getAttribLocation(program,'uv');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
  const uniforms={};for(const name of ['base','tip','camera','radius','aspect'])uniforms[name]=gl.getUniformLocation(program,name);
  const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.enable(gl.DEPTH_TEST);
  let yaw=0,pitch=0;
  function turn(dx=0,dy=0){
    yaw=Math.min(.21,Math.max(-.21,yaw+dx));pitch=Math.min(.12,Math.max(-.12,pitch+dy));
    gl.uniform2f(uniforms.camera,yaw,pitch);gl.clearColor(.92,.92,.91,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
  }
  return {turn,load(img,[x,y,tx,ty,r],textureImage=img){
    if(!img.complete || !img.naturalWidth || gl.isContextLost())return false;
    canvas.width=Math.min(1600,img.naturalWidth*2);canvas.height=Math.round(canvas.width*img.naturalHeight/img.naturalWidth);
    gl.viewport(0,0,canvas.width,canvas.height);
    try{gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,textureImage);}catch{return false;}
    gl.uniform2f(uniforms.base,x,y);gl.uniform2f(uniforms.tip,tx,ty);gl.uniform1f(uniforms.radius,r);
    gl.uniform1f(uniforms.aspect,img.naturalWidth/img.naturalHeight);yaw=0;pitch=0;turn();return true;
  }};
}
