import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const info=JSON.parse(document.getElementById('house-data').textContent);
const base='lab/'+info.slug+'/';
const span=info.hi.map((v,i)=>v-info.lo[i]);
const mid=info.hi.map((v,i)=>(v+info.lo[i])/2);
const rad=THREE.MathUtils.degToRad;
const yaw=rad(info.yaw), pitch=rad(info.pitch);
const stride=span[0]+Math.abs(Math.tan(yaw))*span[2]+span[0]*.15;
const dims=span.map(v=>v.toFixed(2).replace('.',','));
const revisionQuery = new URL(import.meta.url).search;
const image = file => base + 'img/' + file + revisionQuery;
const get = id => document.getElementById(id);
const embedded = document.body.classList.contains('embed');
const modelPath=base+'models/tower';
const lodImage=i=>image('tower-lod'+i+'.png');
const zones=Object.values(info.rgb).map(row=>row[1]);
const zoneNames=info.zoneNames;
const sourceRGB=Object.values(info.rgb).map(row=>row[0]);
const fmt = n => n.toLocaleString('ru-RU');
const swatch = rgb => `<span class="sw" style="background:rgb(${rgb})"></span><span class="meta">${rgb.join(' ')}</span>`;
function palette() {
  const rows=zones.map((rgb,i)=>{
    const ref=sourceRGB[i];
    const delta=Math.round(Math.hypot(...rgb.map((x,j)=>x-ref[j])));
    return `<tr><td>${zoneNames[i]}</td><td>${swatch(rgb)}</td><td>${swatch(ref)}</td><td class="${delta>30?'far':''}">${delta}</td></tr>`;
  }).join('');
  return `<table class="zt"><thead><tr><th>Зона</th><th>Модель</th><th>Реф</th><th>Δ</th></tr></thead><tbody>${rows}</tbody></table>
  <p class="small">Медианы sRGB на выбранных участках рисунка и рендера Blender. Δ — расстояние между цветами в RGB. Чем меньше Δ, тем ближе цвет модели к рисунку.</p>`;
}
const figure = (src,label,cls='')=>`<figure class="${cls}"><img loading="lazy" src="${src}" alt="${label}" tabindex="0" role="button"><figcaption>${label}</figcaption></figure>`;
function maps(){
  const channels=[['','Цвет'],['_Normal','Нормали'],['_Roughness','Шероховатость'],['_Metallic','Металл']];
  return '<h4 class="sub">Карты PBR</h4><p>Три листа по 2048 × 2048 отвечают за фактуру, а цвет задают вершины. Нормали, шероховатость и металличность рассчитаны по нарисованным текстурам. Их можно рассмотреть по отдельности.</p>'+
    ['brick','field','trim'].map((sheet,i)=>'<b>'+['Повторяющийся рисунок','Плоскости','Профили'][i]+'</b><div class="pbrgrid">'+
      channels.map(([ext,label])=>figure(image('tower-'+sheet+ext+'.png'),label)).join('')+'</div>').join('')+
    '<div class="pbrgrid">'+figure(modelPath+'_AO.png'+revisionQuery,'Затенение AO')+figure(modelPath+'_Light.png'+revisionQuery,'Свет веб-версии')+figure(modelPath+'_Game.png'+revisionQuery,'Игровая карта света')+'</div>';
}
function description(){
  return `<h3>${info.title}</h3>
    <div class="badges"><span class="badge neutral">Houdini · 3 LOD</span><span class="badge neutral">48 осколков</span></div>
    <p>${info.lead}</p>
    <h4 class="sub">Как сделано</h4>
    <ol class="steps">
      <li>Камеру подобрали по контуру и опорным точкам рисунка. По видимым фасадам восстановили остальные стороны.</li>
      <li>${info.form}</li><li>${info.detail}</li>
      <li>Для целого здания собрали три уровня детализации. Для разрушения подготовили отдельную замкнутую оболочку. Освещение запекли в Blender.</li>
    </ol>
    <dl class="facts">
      <dt>Габариты</dt><dd>${dims[0]} × ${dims[2]} м · высота ${dims[1]} м</dd>
      <dt>Инструменты</dt><dd>Houdini, VEX, Blender, SlopMachine</dd>
      <dt>Текстуры</dt><dd>3 листа и карта света по 2048 × 2048</dd>
      <dt>LOD0 / 1 / 2</dt><dd>${info.lods.map(fmt).join(' / ')} треугольников</dd>
      <dt>Бюджет</dt><dd>32 000 для целого здания</dd>
      <dt>Фрагменты FBX</dt><dd>${fmt(info.fbxTris)} треугольников со срезами</dd>
    </dl>
    <h4 class="sub">Разрушение</h4>
    <p>Сравнили несколько вариантов разбиения. Минимальное число треугольников на внешней стороне осколка в выбранном варианте — ${fmt(info.seed)}. В режиме «Повреждение» сняты пять фрагментов фасада. В режиме «Обломки» можно рассмотреть срезы всех 48 частей.</p>
    <h4 class="sub">Сильные стороны</h4>
    <p>${info.focus} Среднее отклонение контура от рисунка в подобранном ракурсе — ${fmt(info.err)} пикселя.</p>
    <h4 class="sub">Ограничения</h4>
    <p>${info.limit} Стекло непрозрачное. Дальние версии используют карту света LOD0, поэтому от мелких деталей могут оставаться тени.</p>
    <h4 class="sub">Что можно улучшить</h4><p>${info.next}</p>
    <h4 class="sub">Цвета по зонам</h4>${palette()}
    <h4 class="sub">Файлы в проекте</h4>
    <ul class="filelist"><li>Tools/Houdini/${info.id}.hip</li><li>Tools/Houdini/${info.id}_src/house.json</li><li>Tools/HouseConstructor/out/${info.id}/export/${info.id}.fbx</li></ul>
    <p class="meta">В просмотрщике показаны статические состояния разрушения. Физику в Unity нужно проверять отдельно.</p>`;
}
const views=[['img/'+info.id+'.webp','Референс'],[lodImage(0),'LOD0 · вблизи'],[lodImage(2),'LOD2 · вдали']];
if(embedded){
  get('info').innerHTML=description()+maps()+'<p><a href="'+info.slug+'-3d.html'+revisionQuery+'#cards" target="_blank" rel="noopener">Описание и все ракурсы ↗</a></p>';
}else{
  const lods=info.lods.map((n,i)=>figure(lodImage(i),'LOD'+i+' · '+fmt(n))).join('');
  get('cards').innerHTML=`<article class="card" id="v-tower"><div>${description()}</div><div>
    <div class="shots">${lods}</div>${maps()}
    <h4 class="sub">Осмотреть в 3D</h4><div class="seg">
    <button data-show="compare">Три LOD рядом</button><button data-show="damage">Повреждение</button><button data-show="debris">Все 48 осколков</button></div>
    </div></article>`;
  get('comparison').innerHTML=views.map(([src,cap])=>figure(src,cap)).join('');
  const crops=info.crops.map(([label,y])=>[label,y,y]);
  get('crops').innerHTML=crops.map(([name,y1,y2])=>`<h3>${name}</h3>`+views.map(([src,cap],i)=>
    `<figure><button class="crop" aria-label="Увеличить. ${name} · ${cap}"><img loading="lazy" style="top:50%;transform:translateY(-${i?y2:y1}%)" src="${src}" alt="${name} · ${cap}"></button><figcaption>${cap}</figcaption></figure>`).join('')).join('');
  const sides=['Главный фасад','Справа от входа','Правый фасад','Правый задний угол','Тыльная сторона','Левый задний угол','Левый фасад','Слева от входа'];
  get('gallery').innerHTML=sides.map((label,i)=>figure(image('tower-side_y'+String(i*45).padStart(3,'0')+'.png'),label)).join('')
    +figure(image('tower-above.png'),'Вид сверху')+figure(image('tower-low.png'),'Вид снизу')
    +figure(image('tower-damage.png'),'Повреждение фасада')+figure(image('tower-debris.png'),'Все 48 осколков');
  if(['#v-unity','#v-ref','#v-tower','#cards'].includes(location.hash))get('cards').scrollIntoView();
}
const box=get('lightbox');
let returnTo;
function enlarge(img) {
  returnTo=document.activeElement;
  const full=box.querySelector('img');
  full.src=img.src;
  full.alt=img.alt;
  box.hidden=false;
  box.querySelector('button').focus({preventScroll:true});
}
function closeImage(){
  box.hidden=true;
  returnTo?.focus({preventScroll:true});
}
box.onclick=closeImage;
const zoomable='.refimg,.shots img,.pbrgrid img';
document.querySelector('.refimg').tabIndex=0;
document.addEventListener('click',e=>{
  const img=e.target.closest('.crop')?.querySelector('img')||e.target.closest(zoomable);
  if(img) enlarge(img);
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!box.hidden) closeImage();
  if((e.key==='Enter'||e.key===' ')&&e.target.matches(zoomable)){e.preventDefault();enlarge(e.target);}
  if(e.key==='Tab'&&!box.hidden)e.preventDefault();
});

const stage=get('stage');
const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
renderer.setPixelRatio(Math.min(2,window.devicePixelRatio));
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
stage.prepend(renderer.domElement);
const scene=new THREE.Scene();
const camera=new THREE.OrthographicCamera(-1,1,1,-1,.1,600);
const orbit=new OrbitControls(camera,renderer.domElement);
orbit.minZoom=.45;
orbit.maxZoom=35;
orbit.autoRotateSpeed=1.2;
const sun=new THREE.DirectionalLight(0xfff4e6,2.1);
const sky=new THREE.HemisphereLight(0xf4f8ff,0xffeee0,2.4);
scene.add(sun,sun.target,sky);
sun.shadow.mapSize.set(2048,2048);
sun.shadow.bias=-.00015;
sun.shadow.normalBias=.018;
const ground=new THREE.Mesh(new THREE.CircleGeometry(1,80),new THREE.ShadowMaterial({opacity:.2}));
ground.rotation.x=-Math.PI/2;
ground.position.y=-.02;
ground.receiveShadow=true;
scene.add(ground);
const wireMat=new THREE.MeshBasicMaterial({color:0x101827,wireframe:true,transparent:true,opacity:.6,depthWrite:false});
const loader=new GLTFLoader(), textureLoader=new THREE.TextureLoader();
const state={pick:'tower',lod:0,light:'game',pose:'whole',wire:false};
let revision=0,fitted='',standing,fracture,environment;
const slots=new Map(),assets=new Map();
const fmtCount=mesh=>mesh.geometry.index.count/3;
const coords=new THREE.Vector3();
function register(mesh,mats){
  const edges=new THREE.Mesh(mesh.geometry,wireMat);
  mesh.add(edges);
  mesh.userData={mats,edges};
  mesh.castShadow=mesh.receiveShadow=true;
}
function surfaces(src,cut=false){
  const props={map:src?.map||null,vertexColors:!cut,color:cut?0xad8a74:0xffffff,side:THREE.DoubleSide};
  const pbr=src?src.clone():new THREE.MeshStandardMaterial(props);
  pbr.side=THREE.DoubleSide;
  pbr.envMapIntensity=.3;
  const normals=new THREE.MeshBasicMaterial({map:src?.normalMap||null,side:THREE.DoubleSide,color:src?.normalMap?0xffffff:0x8080ff});
  return {flat:new THREE.MeshBasicMaterial(props),normals,geometry:new THREE.MeshNormalMaterial({side:THREE.DoubleSide}),pbr};
}
async function loadTower(){
  const [gltf,light]=await Promise.all([loader.loadAsync(modelPath+'.glb'+revisionQuery),textureLoader.loadAsync(modelPath+'_Game.png'+revisionQuery)]);
  light.flipY=false;
  light.channel=1;
  light.colorSpace=THREE.SRGBColorSpace;
  light.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  const root=gltf.scene;
  const levels=[0,1,2].map(n=>root.getObjectByName('LOD'+n));
  const meshes=[];
  root.traverse(o=>{if(o.isMesh)meshes.push(o);});
  for(const mesh of meshes){
    const src=mesh.material;
    slots.set(src.name,src);
    // This export keeps the exact vertex pigments in COLOR_0 and lighting in UV1.
    // Use the exact per-vertex colours on the three meshes.
    src.vertexColors=true;
    src.map.anisotropy=light.anisotropy;
    const mats=surfaces(src);
    mats.game=new THREE.MeshBasicMaterial({map:src.map,vertexColors:true,lightMap:light,lightMapIntensity:2*Math.PI});
    mats.lightOnly=new THREE.MeshBasicMaterial({map:light,color:new THREE.Color(2,2,2)});
    register(mesh,mats);
  }
  root.visible=false;
  scene.add(root);
  return {root,levels,meshes};
}
function loadOnce(key,load){
  if(!assets.has(key))assets.set(key,load().catch(err=>{assets.delete(key);throw err;}));
  return assets.get(key);
}
async function loadPieces(){
  const {scene:root}=await loader.loadAsync(modelPath+'-48.glb'+revisionQuery);
  const pieces=root.children.slice(),meshes=[];
  if(pieces.length!==48)throw Error('Ожидалось 48 осколков');
  root.traverse(o=>{if(o.isMesh)meshes.push(o);});
  for(const mesh of meshes){
    const slot=mesh.material.name,cut=slot==='cut',src=slots.get(slot);
    if(!cut&&slot!=='slot0'&&!src)throw Error('Материал '+slot);
    const mats=surfaces(src,cut);
    mats.game=new THREE.MeshLambertMaterial({map:src?.map||null,color:cut?0x77503f:0xffffff,vertexColors:!cut,side:THREE.DoubleSide});
    register(mesh,mats);
  }
  // Rank the original pivot points near the front corner. The cut surfaces move with the skin.
  const impact=new THREE.Vector3(mid[0]+span[0]*.25,mid[1]*.82,info.hi[2]);
  pieces.sort((a,b)=>a.position.distanceToSquared(impact)-b.position.distanceToSquared(impact));
  for(const piece of pieces)piece.userData.origin=piece.position.clone();
  root.visible=false;
  scene.add(root);
  return {root,pieces,meshes};
}
function arrange(model,debris){
  const box=new THREE.Box3();
  model.pieces.forEach((piece,i)=>{
    piece.visible=debris||i>=5;
    piece.position.copy(piece.userData.origin);
    piece.rotation.set(0,0,0);
    if(debris){
      // Face most wall panels toward the camera. Turn a few over to show the inner shell.
      const outward=piece.userData.origin.clone();
      outward.y=outward.y>span[1]*.8?span[1]*.1:0;
      const toward=new THREE.Vector3(.25*Math.sin(i),.84,.54+.2*Math.cos(i));
      if(i%6===2)toward.negate();
      piece.quaternion.setFromUnitVectors(outward.normalize(),toward.normalize());
      piece.rotateOnWorldAxis(toward, .35*Math.sin(2*i));
      box.setFromObject(piece,true);
      box.getCenter(coords);
      piece.position.add(new THREE.Vector3((i%8-3.5)*Math.max(...span)*.39-coords.x,-box.min.y,(Math.floor(i/8)-2.5)*Math.max(...span)*.39-coords.z));
    }
  });
}
async function prepareBaked(){
  const map=await textureLoader.loadAsync(modelPath+'_Light.png'+revisionQuery);
  map.flipY=false;
  map.channel=1;
  map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  for(const mesh of standing.meshes){
    const {mats}=mesh.userData;
    mats.baked=new THREE.MeshBasicMaterial({map:mats.flat.map,vertexColors:true,lightMap:map,lightMapIntensity:Math.PI});
  }
}
async function preparePBR(){
  if(!environment){
    const pm=new THREE.PMREMGenerator(renderer);
    const room=new RoomEnvironment();
    environment=pm.fromScene(room,.04).texture;
    room.dispose(); pm.dispose();
  }
  const aoMap=await loadOnce('ao',()=>textureLoader.loadAsync(modelPath+'_AO.png'+revisionQuery));
  aoMap.flipY=false;
  aoMap.channel=1;
  for(const mesh of standing.meshes)Object.assign(mesh.userData.mats.pbr,{aoMap,needsUpdate:true});
}
function draw(){renderer.render(scene,camera);}
function resize(){
  const w=stage.clientWidth,h=stage.clientHeight;
  if(!w||!h)return;
  const aspect=w/h, half=Math.max(frameHeight,frameWidth/aspect)*.58;
  Object.assign(camera,{top:half,bottom:-half,left:-half*aspect,right:half*aspect});
  camera.updateProjectionMatrix();
  renderer.setSize(w,h,false);
  draw();
}
let frameHeight=span[1],frameWidth=span[0];
function home(){
  const pieces=fitted==='debris';
  const dir=pieces?new THREE.Vector3(0,135,80).normalize():
    new THREE.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
  orbit.target.set(0,0,0);
  camera.position.copy(dir).multiplyScalar(180);
  camera.zoom=1;
  camera.lookAt(orbit.target);
  camera.updateMatrixWorld();
  // Fit the visible vertices, including the angled end of a wedge and the tip of a spire.
  const box=new THREE.Box3(), matrix=new THREE.Matrix4(), point=new THREE.Vector3();
  scene.updateMatrixWorld(true);
  for(const model of [standing,fracture]){
    if(!model?.root.visible)continue;
    model.root.traverseVisible(mesh=>{
      if(!mesh.isMesh||mesh.material===wireMat)return;
      matrix.multiplyMatrices(camera.matrixWorldInverse,mesh.matrixWorld);
      const positions=mesh.geometry.attributes.position;
      for(let i=0;i<positions.count;i++)box.expandByPoint(point.fromBufferAttribute(positions,i).applyMatrix4(matrix));
    });
  }
  if(!box.isEmpty()){
    const center=box.getCenter(point).applyMatrix4(camera.matrixWorld);
    orbit.target.copy(center);
    camera.position.copy(center).addScaledVector(dir,180);
    frameHeight=box.max.y-box.min.y;
    frameWidth=box.max.x-box.min.x;
  }
  orbit.update();
  resize();
}
function setLights(mode){
  const pbr=mode==='pbr', rubble=fitted==='debris';
  scene.environment=pbr?environment:null;
  sun.castShadow=ground.visible=pbr;
  sky.intensity=pbr?1.95:2.35;
  sun.intensity=pbr?2.45:2.1;
  const r=rubble?110:Math.max(35,stride*1.8,span[1]);
  ground.scale.setScalar(rubble?120:80);
  sun.target.position.set(0,rubble?0:mid[1],0);
  sun.position.copy(sun.target.position).add(new THREE.Vector3(-22.6,68.2,69.55).normalize().multiplyScalar(180));
  Object.assign(sun.shadow.camera,{left:-r,right:r,top:r,bottom:-r,near:180-r,far:180+r});
  sun.shadow.camera.updateProjectionMatrix();
}
const notes={
  game:'Запечённое освещение фасада из игровой карты света.',
  pbr:'Студийный свет под углом 43°. Включены тени, рельеф и шероховатость.',
  baked:'Цвет фасада с запечённым светом веб-версии. Яркость ограничена диапазоном карты.',
  lightOnly:'Запечённая освещённость без окраски и фактуры фасада.',
  normals:'Карта нормалей PBR на поверхности модели.',
  geometry:'Направление нормалей в координатах камеры.',
  flat:'Фактура и цвет вершин без света и теней.'
};
function pressed(group,key,value){
  get(group).querySelectorAll('[data-'+key+']').forEach(b=>b.setAttribute('aria-pressed',b.dataset[key]===String(value)));
}
function updateButtons(){
  const intact=state.pose==='whole';
  pressed('pick','pick',state.pick);
  pressed('lodseg','lod',state.lod);
  pressed('stateseg','state',state.pose);
  pressed('lightseg','light',state.light);
  get('wirebtn').setAttribute('aria-pressed',state.wire);
  const compare=state.pick==='compare';
  get('lodseg').querySelectorAll('button').forEach(b=>{
    b.disabled=!intact||compare;
    if(b.disabled)b.setAttribute('aria-pressed','false');
  });
  for(const key of ['baked','lightOnly'])get('lightseg').querySelector('[data-light="'+key+'"]').disabled=!intact;
  get('lightnote').textContent=!intact&&state.light==='game'?'На осколках освещение рассчитано в браузере.':notes[state.light];
  get('statenote').textContent=compare?'Слева направо — LOD0, LOD1, LOD2.':
    state.pose==='debris'?'Все 48 осколков разложены для осмотра.':
    state.pose==='damage'?'Снято 5 из 48 осколков. Видны срезы оставшихся 43.':
    'Целое здание. Для осмотра срезов выберите «Повреждение».';
}
async function show(){
  const token=++revision;
  updateButtons();
  const loading=get('loading');
  loading.textContent='Загрузка модели…';
  loading.hidden=false;
  try {
    standing=await loadOnce('tower',loadTower);
    if(token!==revision)return;
    const intact=state.pose==='whole',compare=state.pick==='compare';
    if(!intact)fracture=await loadOnce('pieces',loadPieces);
    if(state.light==='pbr')await preparePBR();
    if(state.light==='baked')await loadOnce('baked',prepareBaked);
    if(token!==revision)return;
    const model=intact?standing:fracture;
    standing.root.visible=intact;
    if(fracture)fracture.root.visible=!intact;
    if(intact){
      standing.levels.forEach((m,i)=>{
        m.visible=compare||i===state.lod;
        m.position.x=compare?(i-1)*stride:0;
      });
    }else arrange(model,state.pose==='debris');
    for(const mesh of model.meshes){
      const {mats,edges}=mesh.userData;
      mesh.material=mats[state.light];
      Object.assign(mesh.material,{polygonOffset:state.wire,polygonOffsetFactor:1,polygonOffsetUnits:1});
      edges.visible=state.wire;
    }
    let tris=0;
    model.root.traverseVisible(obj=>{if(obj.isMesh&&obj.material!==wireMat)tris+=fmtCount(obj);});
    get('tris').textContent='Треугольников — '+fmt(tris);
    const frame=state.pose==='debris'?'debris':state.pick;
    const changed=fitted!==frame;
    fitted=frame;
    setLights(state.light);
    if(changed)home();
    draw();
    loading.hidden=true;
  }catch(error){
    if(token!==revision)return;
    console.error(error);
    loading.textContent='Не удалось загрузить модель. Нажмите, чтобы повторить.';
    loading.onclick=show;
  }
}
function spin(on){
  orbit.autoRotate=on;
  pressed('spinseg','spin',on?1:0);
  renderer.setAnimationLoop(on?()=>orbit.update():null);
}
function pick(id){
  state.pick=id;
  state.pose='whole';
  show();
}
function bind(id,key,fn){
  get(id).querySelectorAll('[data-'+key+']').forEach(btn=>btn.onclick=()=>fn(btn.dataset[key]));
}
bind('pick','pick',pick);
bind('lodseg','lod',value=>{state.lod=Number(value);show();});
bind('stateseg','state',value=>{
  state.pose=value;
  if(value!=='whole')state.pick='tower';
  if(value!=='whole'&&['baked','lightOnly'].includes(state.light))state.light='game';
  show();
});
bind('lightseg','light',value=>{state.light=value;show();});
bind('spinseg','spin',v=>spin(v==='1'));
get('wirebtn').onclick=()=>{state.wire=!state.wire;show();};
get('reset').onclick=()=>{spin(false);home();};
document.querySelectorAll('[data-show]').forEach(btn=>btn.onclick=()=>{
  const key=btn.dataset.show;
  if(key==='compare')pick(key);
  else get('stateseg').querySelector('[data-state="'+key+'"]').click();
  stage.scrollIntoView({behavior:'smooth',block:'center'});
});
orbit.addEventListener('change',draw);
new ResizeObserver(resize).observe(stage);
show();
