// Textures PBR de Poly Haven (CC0, 1k) i cel HDR. Es carreguen abans de construir la ciutat.
import * as THREE from 'three';
import { HDRLoader } from '../../vendor/addons/loaders/HDRLoader.js';

const T = './assets/tex/';
const SETS = ['asphalt_02', 'hexagonal_concrete_paving', 'clay_roof_tiles', 'rubble', 'damaged_plaster', 'beige_wall_001', 'yellow_plaster', 'white_stucco'];
const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });

/** Precàrrega d'imatges (sense WebGL). Retorna {img:{set:{diff,nor,rough}}, hdr}. */
export async function preloadAssets(onProgress = () => {}) {
  const img = {}; let n = 0; const total = SETS.length * 3 + 1;
  await Promise.all(SETS.map(async s => {
    img[s] = {};
    await Promise.all(['diff', 'nor', 'rough'].map(async k => { try { img[s][k] = await loadImg(`${T}${s}_${k}.jpg`); } catch { img[s][k] = null; } onProgress(++n / total); }));
  }));
  let hdr = null;
  try { hdr = await new HDRLoader().loadAsync(`${T}sky_1k.hdr`); } catch { hdr = null; }
  onProgress(1);
  return { img, hdr };
}

/** Fàbrica de materials a partir de les imatges precarregades. */
export function makeMaterials(assets, renderer, quality = 'mid') {
  const pbr = quality !== 'low' && assets;
  const tex = (im, { srgb = false, rep = [1, 1] } = {}) => {
    if (!im) return null;
    const t = new THREE.Texture(im); t.needsUpdate = true; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep);
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  const set = (name, rep, extra = {}) => {
    const I = assets?.img?.[name] || {};
    if (!pbr) return new THREE.MeshLambertMaterial({ map: tex(I.diff, { srgb: true, rep }), ...extra });
    return new THREE.MeshStandardMaterial({ map: tex(I.diff, { srgb: true, rep }), normalMap: tex(I.nor, { rep }), roughnessMap: tex(I.rough, { rep }), roughness: 1, metalness: 0, ...extra });
  };
  // Entorn (il·luminació d'imatge) a partir del HDR.
  let env = null;
  if (pbr && assets.hdr) { const pm = new THREE.PMREMGenerator(renderer); assets.hdr.mapping = THREE.EquirectangularReflectionMapping; env = pm.fromEquirectangular(assets.hdr).texture; pm.dispose(); }
  return {
    env, pbr,
    asphalt: set('asphalt_02', [1, 1]),
    paving: set('hexagonal_concrete_paving', [1, 1]),
    roof: set('clay_roof_tiles', [1, 1]),
    rubble: set('rubble', [1, 1], { color: '#a3a19b' }),
    damaged: set('damaged_plaster', [1, 1]),
    plasterImg: ['beige_wall_001', 'yellow_plaster', 'white_stucco'].map(k => assets?.img?.[k]?.diff).filter(Boolean),
    plasterNor: ['beige_wall_001', 'yellow_plaster', 'white_stucco'].map(k => assets?.img?.[k]?.nor ? tex(assets.img[k].nor) : null)
  };
}
