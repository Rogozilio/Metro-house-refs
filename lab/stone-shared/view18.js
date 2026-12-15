import * as THREE from 'three';

const folder = new URL('./',import.meta.url);
async function readTexture(file,repeat=false) {
  const res = await fetch(new URL(file,folder));
  if (!res.ok) throw new Error(file+' '+res.status);
  const bytes=new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const size=repeat?1024:2048, height=repeat?1024:2944;
  const t=new THREE.DataTexture(bytes.subarray(0,size*height*2),size,height,THREE.RGFormat,THREE.UnsignedByteType);
  t.internalFormat='RG8';
  t.minFilter=THREE.LinearMipmapLinearFilter;
  t.magFilter=THREE.LinearFilter;
  t.mipmaps=[];
  let offset=0;
  for(let w=size,h=height;;w=Math.max(1,w>>1),h=Math.max(1,h>>1)){
    const end=offset+2*w*h;
    t.mipmaps.push({width:w,height:h,data:bytes.subarray(offset,end)});
    offset=end;
    if(w===1&&h===1) break;
  }
  if(offset!==bytes.length) throw new Error('Invalid RG8 texture');
  if (repeat) t.wrapS=t.wrapT=THREE.RepeatWrapping;
  t.needsUpdate=true;
  return t;
}

export async function makeStone(loader,model,root,config) {
  const [g,layers,atlas] = await Promise.all([
    loader.loadAsync(new URL(model+'.glb?v=park18a',folder).href),
    readTexture('RockLayers.rg8.bin?v=soft1',true),readTexture('RockPacked18.rg8.bin?v=tile18b')
  ]);
  const stone = g.scene;
  const mode = {value:0};
  const mat = new THREE.RawShaderMaterial({
    glslVersion:THREE.GLSL3,
    uniforms:{layers:{value:layers},atlas:{value:atlas},mode},
    vertexShader:`
      precision highp float;
      uniform mat4 modelViewMatrix,projectionMatrix;
      in vec3 position;
      in vec2 uv;
      out vec2 packedUV;
      void main(){
        packedUV = vec2(uv.x,1.0-uv.y);
        gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);
      }`,
    fragmentShader:`
      precision highp float;
      uniform highp sampler2D layers,atlas;
      uniform int mode;
      in vec2 packedUV;
      const float repeats[19]=float[19](4.62903646,7.48531457,7.93645436,5.38227092,5.03004468,5.02565666,4.70851107,4.92362007,6.09905018,5.04723091,4.05083544,4.11366870,3.59875561,2.15901347,6.03607725,3.00000000,13.98179664,5.54148636,4.71020106);
      const float contrast[19]=float[19](0.36,0.38,0.4,0.34,0.33,0.32,0.36,0.33,0.38,0.32,0.75,0.73,0.72,0.68,0.67,0.4,1.0,0.36,0.35);
      out vec4 result;
      void main(){
        vec2 cell = floor(packedUV*4.0);
        vec2 pad = vec2(4.0/2048.0);
        vec2 coord = clamp(packedUV,cell*.25+pad,(cell+1.0)*.25-pad);
        vec2 dx=dFdx(packedUV)*2048.0,dy=dFdy(packedUV)*2048.0;
        float mip=min(2.0,.5*log2(max(1.0,max(dot(dx,dx),dot(dy,dy)))));
        vec2 d=textureLod(atlas,coord*vec2(1.,2048./2944.),mip).rg;
        int idx=int(cell.x+4.0*cell.y);
        vec2 st = 4.0*packedUV-cell;
        vec2 localUV=st*(repeats[idx]*.5);
        vec2 l;
        vec2 du=dx*(repeats[idx]/1024.);
        vec2 dv=dy*(repeats[idx]/1024.);
        {
          // localUV is in metres. Compute gradients before wrapping into the atlas.
          float span2=max(dot(du,du),dot(dv,dv));
          vec2 density=vec2(495.,1024.);
          vec2 lod=clamp(.5*log2(max(vec2(1.),span2*density*density)),0.,4.);
          vec2 dim=vec2(480.,416.);
          vec2 start=vec2(1552.,2128.);
          vec2 px=vec2(1./2048.,1./2944.);
          vec2 turn=mat2(.8,.6,-.6,.8)*localUV;
          vec2 a=(start+fract(localUV*density.x/dim)*dim)*px;
          vec2 b=(start+fract(turn*density.y/dim)*dim)*px;
          float mineral=textureLod(atlas,a,lod.x).r-128./255.;
          float strength=contrast[idx];
          if (idx<=9 || idx==18 || idx==15) {
            l=textureGrad(layers,localUV,du,dv).rg;
            l.r*=1.+strength*mineral;
          } else {
            float fine=textureLod(atlas,b,lod.y).g-128./255.;
            l=vec2(.76*(1.+strength*(mineral+fine)),.76);
          }
        }
        if(idx==15) d=vec2(140.,64.)/255.;
        if((idx==1 || (idx>=6 && idx<15) || idx>=16) && mip < 1.0) {
          vec2 tc=st*64.;
          ivec2 entry=ivec2(floor(texelFetch(atlas,(idx<16?ivec2(1536)+ivec2(idx%4,idx/4)*64:ivec2(1536+(idx-16)*64,2048))+ivec2(tc),0).rg*255.+.5));
          if(entry.y>0) {
            vec2 page = vec2(entry.x % 64,entry.y - 1);
            vec2 pos = (page*32.+2.+fract(tc)*28.)/vec2(2048.,2944.);
            float footprint=max(dot(dx,dx),dot(dy,dy));
            float lod=clamp(.5*log2(max(1.,footprint*12.25)),0.,2.);
            vec2 fine=textureLod(atlas,pos,lod).rg;
            d.r+=((entry.x<64?fine.r:fine.g)-128./255.)*(1.-smoothstep(.85,1.9,sqrt(footprint)));
          }
        }
        vec3 cold=idx==14 ? vec3(.79,.977,1.) : vec3(.88,.94,1.);
        vec3 mid=idx==14 ? vec3(.962,1.,.945) : vec3(1.,.98,.97);
        vec3 warm=vec3(1.,.889,.752);
        vec3 moss=(idx==1 || (idx>=6 && idx<=8)) ? vec3(.941,1.,.072) : vec3(.992,.916,.173);
        if(idx==16){mid=vec3(1.,.957,.902);moss=vec3(.99,.951,.273);}
        if(idx==17){mid=vec3(1.,.958,.91);warm=vec3(1.,.843,.69);moss=vec3(.97,1.,.639);}
        float w=clamp(2.*d.g-1.,0.,1.);
        vec3 tint=mix(mix(mix(cold,mid,clamp(4.*d.g,0.,1.)),warm,clamp(4.*d.g-1.,0.,1.)),moss,w);
        vec3 rgb=tint*(d.r*mix(l.r,l.g,w)/.76);
        if(mode==1) rgb=vec3(d.r);
        if(mode==3) {
          float accent=clamp(4.*d.g-1.,0.,1.)-w;
          rgb=vec3(1.-w-accent,w,accent);
        }
        if(mode==4) {
          vec2 check=floor(localUV*32.);
          rgb=mix(vec3(.12,.23,.32),vec3(.85,.93,.95),mod(check.x+check.y,2.));
        }
        result=vec4(clamp(rgb,0.,1.),1.);
      }`
  });
  const nodes=[0,1,2].map(i=>stone.getObjectByName('LOD'+i));
  const parts=stone.getObjectByName('Fragments');
  if (!parts || parts.children.length!==config.pieces) throw new Error('Fragments');
  nodes.forEach((m,k)=>{
    if (!m || m.geometry.index.count!==config.lods[k]*3) throw new Error('LOD'+k);
  });
  stone.traverse(m=>{
    if (!m.isMesh) return;
    if (!m.geometry.attributes.uv || m.geometry.attributes.uv1) throw new Error('UV0');
    // The original fifteen previews already use coordinates relative to the four base rows.
    if(config.atlasRows) {
      const uv=m.geometry.attributes.uv;
      for(let k=0;k<uv.count;k++)uv.setY(k,1-(1-uv.getY(k))*2944/2048);
      uv.needsUpdate=true;
    }
    m.material=mat;
    m.userData.mats={game:mat};
    m.userData.geos={game:m.geometry};
  });
  const oldBox=new THREE.Box3().setFromObject(root.getObjectByName('LOD0'));
  const box=new THREE.Box3().setFromObject(nodes[0]);
  const center=b=>b.getCenter(new THREE.Vector3());
  const size=b=>b.getSize(new THREE.Vector3()).length();
  const scale=size(oldBox)/size(box);
  stone.scale.setScalar(scale);
  stone.position.copy(center(oldBox)).addScaledVector(center(box),-scale);
  stone.visible=false;
  root.parent.add(stone);
  return function show(active,lod,broken,light) {
    stone.visible=active;
    root.visible=!active;
    parts.visible=broken;
    nodes.forEach((m,k)=>m.visible=!broken && lod===k);
    mode.value=({game:0,baked:1,mask:3,checker:4})[light] || 0;
  };
}
