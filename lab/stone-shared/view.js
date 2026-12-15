import * as THREE from 'three';

const folder = new URL('./',import.meta.url);
async function readTexture(file,repeat=false) {
  const res = await fetch(new URL(file,folder));
  if (!res.ok) throw new Error(file+' '+res.status);
  const image = await createImageBitmap(await res.blob(), {
    imageOrientation:'flipY',premultiplyAlpha:'none',colorSpaceConversion:'none'
  });
  const t = new THREE.Texture(image);
  t.flipY = false;
  if (repeat) t.wrapS=t.wrapT=THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}

export async function makeStone(loader,model,root,config) {
  const [g,layers,atlas] = await Promise.all([
    loader.loadAsync(new URL(model+'.glb',folder).href),
    readTexture('RockLayers.png',true),readTexture('RockPacked.png')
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
      in vec2 uv,uv1;
      out vec2 localUV,packedUV;
      void main(){
        localUV = 2.0*vec2(uv.x,1.0-uv.y);
        packedUV = vec2(uv1.x,1.0-uv1.y);
        gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);
      }`,
    fragmentShader:`
      precision highp float;
      uniform sampler2D layers,atlas;
      uniform int mode;
      in vec2 localUV,packedUV;
      out vec4 result;
      void main(){
        vec2 cell = floor(packedUV*4.0);
        vec2 pad = vec2(4.0/2048.0);
        vec2 coord = clamp(packedUV,cell*.25+pad,(cell+1.0)*.25-pad);
        vec2 dx=dFdx(packedUV)*2048.0,dy=dFdy(packedUV)*2048.0;
        float mip=min(2.0,.5*log2(max(1.0,max(dot(dx,dx),dot(dy,dy)))));
        vec4 d=textureLod(atlas,coord,mip),l=texture(layers,localUV);
        int idx=int(cell.x+4.0*cell.y);
        vec3 cold=idx==14 ? vec3(.79,.977,1.) : vec3(.88,.94,1.);
        vec3 mid=idx==14 ? vec3(.962,1.,.945) : vec3(1.,.98,.97);
        vec3 warm=vec3(1.,.889,.752);
        vec3 moss=(idx==1 || (idx>=6 && idx<=8)) ? vec3(.941,1.,.072) : vec3(.992,.916,.173);
        float w=clamp(2.*d.a-1.,0.,1.);
        vec3 tint=mix(mix(mix(cold,mid,clamp(4.*d.a,0.,1.)),warm,clamp(4.*d.a-1.,0.,1.)),moss,w);
        vec3 rgb=tint*(d.b*mix(l.r,l.g,w)/.76);
        if(mode==1) rgb=vec3(d.b);
        if(mode==2) {
          vec2 xy=d.rg*2.-1.;
          rgb=vec3(xy,sqrt(max(0.,1.-dot(xy,xy))))*.5+.5;
        }
        if(mode==3) {
          float accent=clamp(4.*d.a-1.,0.,1.)-w;
          rgb=vec3(1.-w-accent,w,accent);
        }
        if(mode==4) rgb=vec3(mix(l.b,l.a,w));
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
    if (!m.geometry.attributes.uv1) throw new Error('UV1');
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
    mode.value=({game:0,baked:1,normals:2,mask:3,rough:4})[light] || 0;
  };
}
