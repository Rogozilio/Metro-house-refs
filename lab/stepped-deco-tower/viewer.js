import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const base = 'lab/stepped-deco-tower/';
const image = file => base + 'img/' + file;
const get = id => document.getElementById(id);
const embedded = document.body.classList.contains('embed');
const variants = {
  unity: {
    title: 'Игровая модель · 12 рядов',
    status: 'В каталоге Downtown',
    lods: [8394,5476,2854],
    intro: 'На двухэтажном основании стоит корпус с шагом окон 3 м. Вертикальные рёбра поднимаются до карниза, три центральных выступа повторяют мотив над входом. Угловые окна огибают четыре грани скругления.',
    steps: [
      'По рисунку подготовили уточнённый референс для моделирования. На нём в основном корпусе 12 рядов окон. Ширину, глубину и высоту оценили по пропорциям здания.',
      'Собрали объём из горизонтальных сечений. Оконные проёмы утопили, для входа добавили двустворчатую дверь, ручки и ступенчатый наличник.',
      'Объединили детали в замкнутое тело. Внутри оставили полость с толщиной стен около 26 см и разделили оболочку на 475 фрагментов по ячейкам Вороного.',
      'Загрузили FBX через MeshHouseLoader. В тесте Unity физический движок Jolt создал 475 тел. У основания закреплены 35 фрагментов, изолированных фрагментов нет.'
    ],
    pros: ['Двенадцать рядов сохраняются на всех трёх LOD.', 'При повреждении видны толщина стены и внутренние грани разлома.'],
    cons: ['В исходной карточке на один ряд окон больше.', 'За фасадом нет перекрытий и комнат.'],
    improve: ['Сравнить толщину рам и оттенок стекла с рисунком при освещении городской сцены.', 'Проверить переходы LOD в гарнитуре.'],
    tools: 'Python, Manifold3D, Blender, SlopMachine, Unity 6 и Jolt',
    timing: '81 с на подготовку фрагментов, включая отсечение скрытых граней',
    files: ['Tools/HouseConstructor/art_deco_corner.py','Assets/Destruction/Resources/Houses/art_deco_corner.fbx','Assets/Destruction/Resources/Houses/art_deco_corner_BaseColor.png'],
    zones: [[61,87,98],[255,240,200],[255,160,107],[254,199,146],[245,181,91],[45,64,70],[109,105,113]]
  },
  ref: {
    title: 'По референсу · 13 рядов',
    status: 'Только для сравнения',
    lods: [8768,5644,2900],
    intro: 'Вариант повторяет все 13 рядов окон с исходной карточки. Чтобы сохранить высоту башни и положение карниза, шаг окон на участке высотой 36 м уменьшили с 3 до 2,77 м.',
    steps: [
      'Взяли контур, входную группу, выступы и завершение игровой модели.',
      'Разделили корпус на 13 равных ярусов. Окна и горизонтальные пояса стали ниже, вертикальные рёбра сохранили высоту.',
      'Заново построили три уровня детализации и запекли отдельные карты света и затенения. Для сравнения сохранили ракурс, направление солнца и материалы первой версии.'
    ],
    pros: ['Число окон по высоте соответствует рисунку.', 'На ближнем уровне добавилось 374 треугольника, размеры остались прежними.'],
    cons: ['Окна ниже, чем у игровой версии.', 'Для этого варианта нет разбиения на фрагменты и проверки в Unity.'],
    improve: ['Сравнить пропорции окон на уровне улицы.', 'Перед переносом в игру пересчитать фрагменты под новый шаг фасада.'],
    tools: 'Python, Manifold3D и Blender',
    timing: 'Отдельный замер сборки не проводился',
    files: ['lab/stepped-deco-tower/models/ref.glb','lab/stepped-deco-tower/img/ref_Light.webp','lab/stepped-deco-tower/img/ref_AO.webp'],
    zones: [[61,87,98],[255,240,200],[255,161,108],[254,199,145],[239,177,90],[46,66,73],[109,104,113]]
  }
};
const zoneNames = ['Стекло','Рёбра','Уступ','Стена','Шпиль','Дверь','Крыша'];
const sourceRGB = [[32,71,75],[255,220,168],[250,153,88],[250,209,159],[171,109,56],[52,85,83],[120,107,108]];
const fmt = n => n.toLocaleString('ru-RU');
const list = array => array.map(t=>`<li>${t}</li>`).join('');
const swatch = rgb => `<span class="sw" style="background:rgb(${rgb})"></span><span class="meta">${rgb.join(' ')}</span>`;
function palette(v) {
  const rows=v.zones.map((rgb,i)=>{
    const ref=sourceRGB[i];
    const delta=Math.round(Math.hypot(...rgb.map((x,j)=>x-ref[j])));
    return `<tr><td>${zoneNames[i]}</td><td>${swatch(rgb)}</td><td>${swatch(ref)}</td><td class="${delta>30?'far':''}">${delta}</td></tr>`;
  }).join('');
  return `<table class="zt"><thead><tr><th>Зона</th><th>Модель</th><th>Реф</th><th>Δ</th></tr></thead><tbody>${rows}</tbody></table>
  <p class="small">Медианы sRGB на выбранных участках рисунка и рендера Blender. Δ — расстояние между цветами в RGB. Значения выше 30 выделены. Наибольшее отличие у шпиля, который в рендере светлее.</p>`;
}
const figure = (src,label,cls='')=>`<figure class="${cls}"><img loading="lazy" src="${src}" alt="${label}" tabindex="0" role="button"><figcaption>${label}</figcaption></figure>`;
function maps(key) {
  const atlas=[['color.png','Цвет'],['normal.png','Нормали'],['rough.png','Шероховатость'],['metal.png','Металл']];
  return `<h4 class="sub">Карты PBR</h4>
    <p class="small">Текстура из Unity задаёт цвета. Для веб-просмотра по границам рам рассчитан рельеф, а по материалам — шероховатость и доля металла. Вторая UV-развёртка содержит отдельные участки для всех трёх LOD.</p>
    <div class="pbrgrid">${atlas.map(([file,title])=>figure(image(file),title)).join('')}
    ${figure(image(key+'_AO.webp'),'Затенение AO')}${figure(image(key+'_Light.webp'),'Свет')}</div>`;
}
function description(key,short) {
  const v=variants[key];
  return `<h3>${v.title}</h3>
    <div class="badges"><span class="badge ${key==='unity'?'free':'neutral'}">${v.status}</span><span class="badge neutral">Параметрическая модель</span></div>
    <p>${v.intro}</p>
    <h4 class="sub">Как сделано</h4><ol class="steps">${list(v.steps)}</ol>
    <dl class="facts">
      <dt>Габариты</dt><dd>16,6 × 12,4 м, высота 60 м</dd>
      <dt>Инструменты</dt><dd>${v.tools}</dd>
      <dt>Время</dt><dd>${v.timing}</dd>
      <dt>Текстура</dt><dd>Один атлас 2048 × 2048, повторяющиеся модули окон и дверей</dd>
      <dt>LOD0 / 1 / 2</dt><dd>${v.lods.map(fmt).join(' / ')} треуг.</dd>
    </dl>
    <p>На LOD0 видна глубина окон. На LOD1 плоская панель заменяет проём. На LOD2 рёбра фасада переходят в текстуру, а угол состоит из трёх граней.</p>
    <div class="${short?'':'pc'}"><div><h4 class="sub">Плюсы</h4><ul>${list(v.pros)}</ul></div><div><h4 class="sub">Минусы</h4><ul>${list(v.cons)}</ul></div></div>
    <h4 class="sub">Что можно улучшить</h4><ul class="plain">${list(v.improve)}</ul>
    ${short?maps(key):''}
    <h4 class="sub">Цвета по зонам</h4>${palette(v)}
    ${short?`<p><a href="stepped-deco-tower-3d.html?v=2#v-${key}" target="_blank" rel="noopener">Описание и все ракурсы ↗</a></p>`:
      `<h4 class="sub">Файлы ${key==='unity'?'проекта':'мудборда'}</h4>
      <ul class="plain meta">${list(v.files)}</ul><button class="show3d" data-show="${key}">Смотреть в 3D ↑</button>`}`;
}
const views=[['img/stepped_deco_tower.webp','Референс'],[image('unity.webp'),'Unity · 12 рядов'],[image('ref.webp'),'13 рядов']];
if(!embedded) {
  for(const key of Object.keys(variants)){
    const lods=[0,1,2].map(n=>figure(image(key+(n?'_lod'+n:'')+'.webp'),'LOD'+n+' · '+fmt(variants[key].lods[n]))).join('');
    const damage=key==='unity'?figure(image('breach.webp'),'Разлом после теста в Unity. Рендер Blender показывает стену без 18 отделившихся фрагментов.','wide'):'';
    get('cards').insertAdjacentHTML('beforeend',`<article class="card" id="v-${key}"><div>${description(key,false)}</div><div>
      <div class="shots">${lods}${damage}</div>${maps(key)}</div></article>`);
  }
  get('comparison').innerHTML=views.map(([src,cap])=>figure(src,cap)).join('');
  const crops=[['Завершение и шпиль',12.5,13],['Скруглённый угол и рёбра',48,48],['Вход и основание',87,87]];
  get('crops').innerHTML=crops.map(([name,y1,y2])=>`<h3>${name}</h3>`+views.map(([src,cap],i)=>
    `<figure><button class="crop" aria-label="Увеличить. ${name} · ${cap}"><img loading="lazy" style="top:50%;transform:translateY(-${i?y2:y1}%)" src="${src}" alt="${name} · ${cap}"></button><figcaption>${cap}</figcaption></figure>`).join('')).join('');
  const sides=['Главный фасад','Справа от входа','Правый фасад','Правый задний угол','Тыльная сторона','Левый задний угол','Левый фасад','Слева от входа'];
  get('gallery').innerHTML=sides.map((label,i)=>figure(image('side'+i*45+'.webp'),label)).join('')
    +figure(image('above.webp'),'Вид сверху')+figure(image('low.webp'),'Вид снизу')+figure(image('damage.webp'),'После повреждения')+figure(image('unity.webp'),'До повреждения');
  if(['#v-unity','#v-ref'].includes(location.hash))get(location.hash.slice(1)).scrollIntoView();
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

// The Unity FBX has a colour atlas. AO, light and surface maps are web previews.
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
const textures=new Map(), assets=new Map();
let environment;
const state={pick:'unity',lod:0,light:'game',pose:'whole',wire:false};
let revision=0, fitted='',current;
function texture(file,srgb=false,channel=0){
  if(!textures.has(file)) textures.set(file,textureLoader.loadAsync(image(file)).then(t=>{
    t.flipY=false;
    t.channel=channel;
    t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;
    t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    return t;
  }).catch(err=>{textures.delete(file);throw err;}));
  return textures.get(file);
}
async function loadAsset(id){
  const [gltf,color]=await Promise.all([loader.loadAsync(base+'models/'+id+'.glb'),texture('color.png',true)]);
  const root=gltf.scene;
  const levels=variants[id]?[0,1,2].map(n=>root.getObjectByName('LOD'+n)):[root];
  const meshes=[];
  root.traverse(o=>{if(o.isMesh)meshes.push(o);});
  for(const [index,mesh] of meshes.entries()){
    // The two primitives of the fracture are the textured exterior and cut faces.
    const cut=!variants[id] && index===1;
    const props=cut?{color:0xb0a597}:{map:color};
    // The inside of the damaged shell receives less sky light than loose pieces.
    const inside=cut && id==='damage';
    const mats={
      game:new THREE.MeshLambertMaterial(inside?{color:0x5c5350}:props),
      flat:new THREE.MeshBasicMaterial(props),
      normals:new THREE.MeshNormalMaterial(),
      pbr:new THREE.MeshStandardMaterial({...(inside?{color:0x776b62}:props),envMapIntensity:.22,roughness:1,metalness:cut?0:1})
    };
    mesh.userData={cut,mats,edges:new THREE.Mesh(mesh.geometry,wireMat)};
    mesh.add(mesh.userData.edges);
    mesh.castShadow=mesh.receiveShadow=true;
  }
  root.visible=false;
  scene.add(root);
  return {root,levels,meshes,id};
}
function asset(id){
  if(!assets.has(id)) assets.set(id,loadAsset(id).catch(e=>{assets.delete(id);throw e;}));
  return assets.get(id);
}
async function prepare(model,mode){
  if(mode==='baked' && !model.light){
    const map=await texture(model.id+'_Light.webp',true,1);
    for(const {userData:{mats}} of model.meshes){
      mats.baked=new THREE.MeshBasicMaterial({map:mats.flat.map,lightMap:map,lightMapIntensity:Math.PI});
    }
    model.light=true;
  }
  if(mode==='pbr'&&!model.pbr){
    const [normalMap,roughnessMap,metalnessMap,aoMap]=await Promise.all([
      texture('normal.png'),texture('rough.png'),texture('metal.png'),
      variants[model.id]?texture(model.id+'_AO.webp',false,1):null]);
    if(!environment){
      const pm=new THREE.PMREMGenerator(renderer);
      const room=new RoomEnvironment();
      environment=pm.fromScene(room,.04).texture;
      room.dispose(); pm.dispose();
    }
    for(const {userData:{cut,mats}} of model.meshes){
      if(!cut) Object.assign(mats.pbr,{normalMap,roughnessMap,metalnessMap,aoMap,aoMapIntensity:.7,needsUpdate:true});
    }
    model.pbr=true;
  }
}
function draw(){renderer.render(scene,camera);}
function resize(){
  const w=stage.clientWidth,h=stage.clientHeight;
  if(!w||!h)return;
  const aspect=w/h, half=fitted==='debris'?Math.max(67,78/aspect):Math.max(35,12.5/aspect);
  Object.assign(camera,{top:half,bottom:-half,left:-half*aspect,right:half*aspect});
  camera.updateProjectionMatrix();
  renderer.setSize(w,h,false);
  draw();
}
function home(){
  const pieces=fitted==='debris';
  orbit.target.set(0,pieces?1:29,0);
  camera.position.set(...(pieces?[0,192,109]:[42,59,96]));
  camera.zoom=1;
  orbit.update();
  resize();
}
function setLights(mode){
  const pbr=mode==='pbr', rubble=fitted==='debris';
  scene.environment=pbr?environment:null;
  sun.castShadow=ground.visible=pbr;
  sky.intensity=pbr?1.95:2.4;
  sun.intensity=pbr?2.45:2.1;
  const r=rubble?92:35;
  ground.scale.setScalar(rubble?100:60);
  sun.target.position.set(0,rubble?0:29,0);
  sun.position.copy(sun.target.position).add(new THREE.Vector3(-24,44,39).normalize().multiplyScalar(180));
  Object.assign(sun.shadow.camera,{left:-r,right:r,top:r,bottom:-r,near:180-r,far:180+r});
  sun.shadow.camera.updateProjectionMatrix();
}
const notes={
  game:'Цвет фасада освещают солнце и небо. Это приближение к свету игры в браузере.',
  pbr:'Солнце слева, тени и отражения. Карты задают рельеф, шероховатость и металлические участки.',
  baked:'Цвет умножается на запечённый свет Blender. Свет закреплён на поверхностях каждого LOD.',
  normals:'Геометрические нормали в координатах камеры. Карту рельефа можно открыть в описании.',
  flat:'Цвет из атласа без освещения и теней.'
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
  get('lodseg').querySelectorAll('button').forEach(b=>b.disabled=!intact);
  get('stateseg').querySelectorAll('button').forEach(b=>b.disabled=state.pick==='ref' && b.dataset.state!=='whole');
  get('lightseg').querySelector('[data-light="baked"]').disabled=!intact;
  get('lightnote').textContent=notes[state.light];
  get('statenote').textContent=state.pick==='ref'?'Вариант для сравнения. Фрагменты есть у версии Unity.':
    state.pose==='debris'?'Все 475 фрагментов разложены для осмотра. Порядок условный.':
    state.pose==='damage'?'В тесте Unity 14 фрагментов отделились по одному, ещё 4 — двумя группами. В башне осталось 457 фрагментов.':
    'Игровая модель до повреждения. Расстояния LOD приведены для сравнения с жилыми домами.';
  if(get('info').dataset.pick!==state.pick){
    get('info').innerHTML=description(state.pick,true);
    get('info').dataset.pick=state.pick;
    get('info').scrollTop=0;
  }
}
async function show(){
  const token=++revision;
  updateButtons();
  const id=state.pose==='whole'?state.pick:state.pose;
  const loading=get('loading');
  loading.textContent='Загрузка модели…';
  loading.hidden=false;
  try {
    const model=await asset(id);
    if(token!==revision)return;
    await prepare(model,state.light);
    if(token!==revision)return;
    if(current)current.root.visible=false;
    current=model;
    current.root.visible=true;
    const lod=variants[id]?state.lod:0;
    current.levels.forEach((m,i)=>m.visible=i===lod);
    for(const mesh of current.meshes){
      const {mats,edges}=mesh.userData;
      mesh.material=mats[state.light];
      Object.assign(mesh.material,{polygonOffset:state.wire,polygonOffsetFactor:1,polygonOffsetUnits:1});
      edges.visible=state.wire;
    }
    let tris=0;
    current.levels[lod].traverse(obj=>{if(obj.isMesh&&obj.material!==wireMat)tris+=obj.geometry.index.count/3;});
    get('tris').textContent='Треугольников — '+fmt(tris);
    const frame=id==='debris'?'debris':'tower';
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
  if(value!=='whole'&&state.light==='baked')state.light='game';
  show();
});
bind('lightseg','light',value=>{state.light=value;show();});
bind('spinseg','spin',v=>spin(v==='1'));
get('wirebtn').onclick=()=>{state.wire=!state.wire;show();};
get('reset').onclick=()=>{spin(false);home();};
document.querySelectorAll('[data-show]').forEach(btn=>btn.onclick=()=>{
  pick(btn.dataset.show);
  stage.scrollIntoView({behavior:'smooth',block:'center'});
});
orbit.addEventListener('change',draw);
new ResizeObserver(resize).observe(stage);
show();
