// Vista prèvia 3D d'un personatge (selecció de TES): model GLB amb l'animació «idle» i un balanceig suau.
// Allibera el context WebGL en sortir de la pantalla (n'hi ha un màxim per pàgina).
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/addons/loaders/GLTFLoader.js';
import { reducedMotion } from './intro.js';
import { fixMaterials } from './world/models.js';

export function modelPreview(canvas, name, { active = () => true } = {}) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch { return { stop() {} }; }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5)); renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, .1, 50);
  scene.add(new THREE.HemisphereLight('#fff6e0', '#1a2233', 1.6));
  const key = new THREE.DirectionalLight('#ffffff', 2.4); key.position.set(2, 3, 3); scene.add(key);
  const rim = new THREE.DirectionalLight('#2f7bff', 2.2); rim.position.set(-3, 2, -2); scene.add(rim);
  const warm = new THREE.DirectionalLight('#ff6a13', 1.1); warm.position.set(3, .5, -2); scene.add(warm);
  let obj = null, mixer = null, raf = 0, last = performance.now(), t = 0, stopped = false;
  let dirty = true;
  const size = () => { dirty = true; const w = canvas.clientWidth || 200, h = canvas.clientHeight || 300; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  const ro = new ResizeObserver(size); ro.observe(canvas); size();
  const frame = () => {
    if (stopped) return;
    raf = requestAnimationFrame(frame);
    const now = performance.now(), dt = Math.min(.1, (now - last) / 1000); last = now;
    // Només es mou si no s'ha demanat reduir el moviment i la targeta està seleccionada, enfocada o amb el ratolí a sobre.
    const moving = !reducedMotion() && active();
    if (!moving && !dirty) return;
    if (mixer && moving) mixer.update(dt);
    if (obj && moving) { t += dt; obj.rotation.y = -.25 + Math.sin(t * .6) * .45; }
    renderer.render(scene, cam); dirty = false;
  };
  new GLTFLoader().load(`./assets/models/${name}.glb`, g => {
    if (stopped) { g.scene.traverse(o => o.geometry?.dispose()); return; }
    obj = g.scene; fixMaterials(obj);
    obj.traverse(o => { if (o.isSkinnedMesh) o.frustumCulled = false; });
    scene.add(obj);
    const box = new THREE.Box3().setFromObject(obj), c = box.getCenter(new THREE.Vector3()), h = box.getSize(new THREE.Vector3()).y;
    cam.position.set(0, c.y + h * .05, h * 2.15); cam.lookAt(0, c.y, 0); obj.rotation.y = -.25;
    if (g.animations.length) { mixer = new THREE.AnimationMixer(obj); const a = g.animations.find(x => x.name === 'idle') || g.animations[0]; mixer.clipAction(a).play(); mixer.update(.5); }
    canvas.classList.add('ready');
    frame(); // es comença a dibuixar quan el model és a punt
  }, undefined, () => canvas.classList.add('failed'));
  return {
    stop() {
      stopped = true; cancelAnimationFrame(raf); ro.disconnect();
      scene.traverse(o => { o.geometry?.dispose(); [].concat(o.material || []).forEach(m => { Object.values(m).forEach(v => v?.isTexture && v.dispose()); m.dispose(); }); });
      renderer.dispose(); renderer.forceContextLoss();
    }
  };
}
