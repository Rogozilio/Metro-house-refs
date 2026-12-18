import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const viewer = document.querySelector('.viewer');
const stage = viewer.querySelector('.stage');
const loading = stage.querySelector('.loading');
const [yaw, pitch, distance] = viewer.dataset.camera.split(',').map(Number);

async function start() {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
  renderer.domElement.setAttribute('aria-label', document.querySelector('h1').textContent);
  stage.prepend(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.01, 500);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.autoRotateSpeed = 1.5;
  controls.minDistance = distance / 8;
  controls.maxDistance = 3 * distance;

  const gltf = await new GLTFLoader().loadAsync((viewer.dataset.dir || 'lab/vehicles/') + viewer.dataset.model + '.glb');
  const models = [0, 2].map(level => gltf.scene.getObjectByName('LOD' + level));
  const bounds = new THREE.Box3().setFromObject(models[0]);
  const centre = bounds.getCenter(new THREE.Vector3());
  const normals = new THREE.MeshNormalMaterial({ flatShading: true });
  const wire = new THREE.MeshBasicMaterial({
    wireframe: true, color: 0x0b1720, transparent: true, opacity: 0.48,
    depthWrite: false, depthFunc: THREE.LessEqualDepth
  });
  const skins = models.map(obj => {
    const mat = obj.material;
    mat.map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    mat.polygonOffset = true;
    mat.polygonOffsetFactor = 1;
    mat.polygonOffsetUnits = 1;
    const overlay = new THREE.Mesh(obj.geometry, wire);
    overlay.visible = false;
    overlay.name = 'wire';
    obj.add(overlay);
    scene.add(obj);
    return mat;
  });

  const panel = viewer.querySelector('.ctl');
  panel.innerHTML = `
    <div><h3>Детализация</h3><div class="seg">
      <button data-lod="0" aria-pressed="true">LOD0 · вблизи</button>
      <button data-lod="2" aria-pressed="false">LOD2 · вдали</button>
    </div></div>
    <p id="count" class="small" aria-live="polite"></p>
    <div><h3>Отображение</h3><div class="seg">
      <button data-mode="game" aria-pressed="true">Как в игре</button>
      <button data-mode="normal" aria-pressed="false">Нормали</button>
      <button id="wire" aria-pressed="false">Сетка</button>
    </div></div>
    <div><h3>Ракурс</h3><div class="seg">
      <button id="reset">По референсу</button>
      <button data-angle="0,0">Спереди</button>
      <button data-angle="90,0">Сбоку</button>
      <button data-angle="180,0">Сзади</button>
      <button data-angle="90,89.99">Сверху</button>
      <button id="spin" aria-pressed="false">Авто</button>
    </div></div>`;

  function select(index) {
    models.forEach((obj, j) => { obj.visible = index === j; });
    const triangles = models[index].geometry.index.count / 3;
    panel.querySelector('#count').textContent = 'Треугольников · ' + triangles.toLocaleString('ru-RU');
  }
  function radio(attr, callback) {
    const buttons = panel.querySelectorAll('[data-' + attr + ']');
    for (const btn of buttons) btn.onclick = () => {
      for (const b of buttons) b.setAttribute('aria-pressed', String(b === btn));
      callback(btn.dataset[attr]);
    };
  }
  radio('lod', v => select(v === '0' ? 0 : 1));
  radio('mode', v => models.forEach((obj, j) => { obj.material = v === 'game' ? skins[j] : normals; }));
  const toggle = el => {
    const on = el.getAttribute('aria-pressed') !== 'true';
    el.setAttribute('aria-pressed', String(on));
    return on;
  };
  panel.querySelector('#wire').onclick = e => {
    const on = toggle(e.currentTarget);
    models.forEach(obj => { obj.getObjectByName('wire').visible = on; });
  };
  const spin = panel.querySelector('#spin');
  spin.onclick = () => { controls.autoRotate = toggle(spin); };

  // Fit the projected mesh, including mirrors and forks, to the actual iframe.
  function fit() {
    camera.updateMatrixWorld();
    const points = models[0].geometry.attributes.position;
    const p = new THREE.Vector3();
    let slope = 0;
    for (let i = 0; i < points.count; i++) {
      p.fromBufferAttribute(points, i).applyMatrix4(camera.matrixWorldInverse);
      slope = Math.max(slope, Math.abs(p.x / p.z) / camera.aspect, Math.abs(p.y / p.z));
    }
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(slope * 1.19));
    camera.updateProjectionMatrix();
  }
  function pose(a, b) {
    controls.autoRotate = false;
    spin.setAttribute('aria-pressed', 'false');
    controls.enableDamping = false;
    controls.update();
    controls.target.copy(centre);
    camera.position.setFromSphericalCoords(distance, THREE.MathUtils.degToRad(90 - b),
      THREE.MathUtils.degToRad(a)).add(centre);
    controls.update();
    controls.enableDamping = true;
    fit();
  }
  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    fit();
  }
  for (const btn of panel.querySelectorAll('[data-angle]')) {
    btn.onclick = () => pose(...btn.dataset.angle.split(',').map(Number));
  }
  panel.querySelector('#reset').onclick = () => pose(yaw, pitch);
  select(0);
  pose(yaw, pitch);
  resize();
  new ResizeObserver(resize).observe(stage);
  loading.hidden = true;
  renderer.setAnimationLoop(() => {
    controls.update();
    renderer.render(scene, camera);
  });
}
start().catch(err => {
  loading.textContent = 'Не удалось открыть 3D-модель. ' + err.message;
});
