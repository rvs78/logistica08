// Models 3D (GLB) fets amb Blender + MPFB (recursos CC0 de MakeHuman): TES, víctimes, bomber i ambulància.
// Si un model no es pot carregar, el joc fa servir les figures procedurals de l'F1.
import * as THREE from 'three';
import { GLTFLoader } from '../../vendor/addons/loaders/GLTFLoader.js';
import { clone } from '../../vendor/addons/utils/SkeletonUtils.js';

const NAMES = ['tes_f', 'tes_m', 'v_f', 'v_f_old', 'v_f_young', 'v_m', 'v_m_old', 'v_m_young', 'bomber', 'guardia', 'ambulance'];

const HAIR = /brow|lash|hair|ponytail|bob0|short0|long0|braid|afro/i;
// Cabells i celles amb retall d'alfa (sense ordenació de transparències); ulls opacs.
export function fixMaterials(root) {
  root.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = false;
    [].concat(o.material).forEach(m => {
      m.depthWrite = true; // GLTFLoader la desactiva als materials BLEND: sense ella, el pell no tapa el que hi ha darrere
      if (/eye/i.test(m.name) && !/brow|lash/i.test(m.name)) { m.transparent = false; m.alphaTest = 0; }
      else if (HAIR.test(m.name)) { m.transparent = false; m.alphaTest = .45; m.depthWrite = true; }
      else if (m.transparent) { m.transparent = false; m.alphaTest = 0; m.depthWrite = true; }
      if (/shoes/i.test(m.name) && m.color) m.color.multiplyScalar(.4); // calçat i mitjons foscos
    });
  });
}
export async function loadModels() {
  const L = new GLTFLoader(), out = {};
  await Promise.all(NAMES.map(async n => { try { const g = await L.loadAsync(`./assets/models/${n}.glb`); fixMaterials(g.scene); out[n] = g; } catch { /* sense model */ } }));
  return out;
}
/** Còpia independent d'un model amb el seu mesclador d'animacions. */
export function instance(models, name) {
  const g = models?.[name]; if (!g) return null;
  const obj = clone(g.scene);
  obj.traverse(o => { if (o.isSkinnedMesh) o.frustumCulled = false; });
  const mixer = g.animations.length ? new THREE.AnimationMixer(obj) : null;
  const actions = {}; g.animations.forEach(c => { actions[c.name] = mixer.clipAction(c); });
  return { obj, mixer, actions, play(n, fade = .25) { const a = actions[n]; if (!a || this.cur === n) return; a.reset().fadeIn(fade).play(); if (this.cur && actions[this.cur]) actions[this.cur].fadeOut(fade); this.cur = n; } };
}
/** Model de víctima segons sexe i edat. */
export function victimModel(v) {
  const age = Array.isArray(v.age) ? (v.age[0] + v.age[1]) / 2 : v.age;
  const s = v.sex === 'f' ? 'v_f' : 'v_m';
  return age < 20 ? `${s}_young` : age >= 60 ? `${s}_old` : s;
}
