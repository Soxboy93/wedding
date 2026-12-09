// Shared physically based materials. Parts that come in many colours (velvet, cloth, lacquer, glass tints)
// use one material and take their colour per instance, so a hall of 1,000 chairs stays fast.
import * as THREE from 'three';
import { COLORS } from './catalog.js';
import { woodTexture, marbleTexture, velvetNormal, weaveNormal, stripeTexture, floorTiles, flowerWallTexture } from './textures.js';

const M = new Map();
const std = (o) => new THREE.MeshStandardMaterial(o);
const phys = (o) => new THREE.MeshPhysicalMaterial(o);

function make(key) {
  if (key.startsWith('tiles:')) {
    const st = key.slice(6), t = floorTiles(st).clone(); t.repeat.set(2, 2); t.needsUpdate = true;
    return phys({ color: '#fff', map: t, roughness: st === 'wood' ? 0.4 : st === 'led' ? 0.3 : 0.08, clearcoat: st === 'wood' ? 0.3 : 1, emissive: st === 'led' ? '#fff' : '#000', emissiveMap: st === 'led' ? t : null, emissiveIntensity: st === 'led' ? 1.2 : 0 });
  }
  if (key.startsWith('cdrape:')) { // ceiling fabric in one colour, slightly self-lit so its underside still reads as that colour
    const [, kind, hex] = key.split(':'), c = new THREE.Color(hex), sheer = kind === 'chiffon';
    return phys({ color: c, roughness: sheer ? 0.55 : 0.34, sheen: 0.3, sheenRoughness: 0.5, sheenColor: c.clone().lerp(new THREE.Color('#fff'), 0.4), emissive: c, emissiveIntensity: 0.35, transparent: sheer, opacity: sheer ? 0.86 : 1, depthWrite: !sheer, side: THREE.DoubleSide });
  }
  if (key.startsWith('fwall:')) { const f = flowerWallTexture(key.slice(6)); const m = f.map.clone(), n = f.normalMap.clone(); m.repeat.set(2, 1.5); n.repeat.set(2, 1.5); m.needsUpdate = n.needsUpdate = true; return phys({ color: '#fff', map: m, normalMap: n, roughness: 0.7, sheen: 0.5 }); }
  switch (key) {
    case 'gold': return phys({ color: '#d6b26e', metalness: 1, roughness: 0.26, envMapIntensity: 1.2 });
    case 'champagne': return phys({ color: '#e2cfa8', metalness: 1, roughness: 0.3 });
    case 'silver': return phys({ color: '#dfe2e5', metalness: 1, roughness: 0.16 });
    case 'pewter': return phys({ color: '#9a9a98', metalness: 1, roughness: 0.38 });
    case 'copper': return phys({ color: '#d3916a', metalness: 1, roughness: 0.27 });
    case 'chrome': return phys({ color: '#f2f4f6', metalness: 1, roughness: 0.05 });
    case 'mirror': return phys({ color: '#eef3f5', metalness: 1, roughness: 0.02, envMapIntensity: 1.4 });
    case 'iron': return std({ color: '#1e1e1e', metalness: 0.6, roughness: 0.55 });
    case 'lacquer': return phys({ color: '#fff', roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.2 });
    case 'matte': return std({ color: '#fff', roughness: 0.75 });
    case 'velvet': return phys({ color: '#fff', roughness: 0.82, sheen: 1, sheenRoughness: 0.45, sheenColor: '#ffffff', normalMap: velvetNormal(), normalScale: new THREE.Vector2(0.25, 0.25) });
    case 'linen': {
      const n = weaveNormal().clone(); n.repeat.set(60, 60); n.needsUpdate = true;
      return phys({ color: '#fff', roughness: 0.92, sheen: 0.4, sheenRoughness: 0.8, sheenColor: '#ffffff', normalMap: n, normalScale: new THREE.Vector2(0.35, 0.35), side: THREE.DoubleSide });
    }
    case 'satin': return phys({ color: '#fff', roughness: 0.38, sheen: 0.8, sheenRoughness: 0.3, sheenColor: '#ffffff', side: THREE.DoubleSide });
    // draping: c* are the ceiling versions, hidden when the camera looks down through the ceiling
    case 'dsatin': case 'csatin': return phys({ color: '#fff', roughness: 0.34, sheen: 0.9, sheenRoughness: 0.28, sheenColor: '#ffffff', side: THREE.DoubleSide });
    case 'dvelvet': return phys({ color: '#fff', roughness: 0.85, sheen: 1, sheenRoughness: 0.4, sheenColor: '#ffffff', side: THREE.DoubleSide });
    case 'dchiffon': return phys({ color: '#fff', roughness: 0.6, sheen: 0.7, sheenRoughness: 0.5, sheenColor: '#ffffff', transparent: true, opacity: 0.62, depthWrite: false, side: THREE.DoubleSide });
    case 'cchiffon': return phys({ color: '#fff', roughness: 0.55, sheen: 0.8, sheenRoughness: 0.45, sheenColor: '#ffffff', transparent: true, opacity: 0.86, depthWrite: false, side: THREE.DoubleSide });
    case 'cled': return std({ color: '#000', emissive: '#ffe2b0', emissiveIntensity: 3 });
    case 'planfill': return new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide });
    case 'planmark': return new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide });
    case 'stripe': return phys({ color: '#fff', map: stripeTexture(), roughness: 0.8, sheen: 0.6 });
    case 'glass': return phys({ color: '#f4fbff', metalness: 0, roughness: 0.04, transparent: true, opacity: 0.22, envMapIntensity: 1.6, depthWrite: false, specularIntensity: 1, clearcoat: 1 });
    case 'tintglass': return phys({ color: '#fff', metalness: 0, roughness: 0.06, transparent: true, opacity: 0.62, envMapIntensity: 1.5, clearcoat: 1 });
    case 'acrylic': return phys({ color: '#fff', metalness: 0, roughness: 0.05, transparent: true, opacity: 0.32, envMapIntensity: 1.5, depthWrite: false, clearcoat: 1 });
    case 'crystal': return phys({ color: '#ffffff', metalness: 0.1, roughness: 0.02, transparent: true, opacity: 0.55, emissive: '#fff4dd', emissiveIntensity: 0.35, envMapIntensity: 2.5 });
    case 'walnut': return std({ color: '#fff', map: woodTexture('#5b3b25', 2), roughness: 0.55 });
    case 'oak': return std({ color: '#fff', map: woodTexture('#a77c52', 3), roughness: 0.6 });
    case 'rattan': {
      const n = weaveNormal().clone(); n.repeat.set(14, 14); n.needsUpdate = true;
      return std({ color: '#c59a63', roughness: 0.8, normalMap: n, normalScale: new THREE.Vector2(1.2, 1.2) });
    }
    case 'marble': return phys({ color: '#fff', map: marbleTexture(), roughness: 0.12, clearcoat: 0.5 });
    case 'stone': return std({ color: '#fff', map: marbleTexture('#d8ccb6', '#b5a588'), roughness: 0.7 });
    case 'greystone': return std({ color: '#fff', map: marbleTexture('#a7a6a2', '#7c7b78'), roughness: 0.6 });
    case 'ceramic': return phys({ color: '#fff', roughness: 0.18, clearcoat: 0.8 });
    case 'pearl': return phys({ color: '#f6f0e6', roughness: 0.2, metalness: 0.2, iridescence: 1, iridescenceIOR: 1.6, clearcoat: 1 });
    case 'flower': return phys({ color: '#fff', vertexColors: true, roughness: 0.6, sheen: 0.6, sheenRoughness: 0.6, sheenColor: '#ffffff' });
    case 'leaf': return std({ color: '#55693f', roughness: 0.55, side: THREE.DoubleSide });
    case 'wax': return phys({ color: '#f7f1e3', roughness: 0.55, transmission: 0, sheen: 0.3, emissive: '#ffcf8a', emissiveIntensity: 0.05 });
    case 'flame': return std({ color: '#000', emissive: '#ffb347', emissiveIntensity: 6 });
    case 'led': return std({ color: '#000', emissive: '#fff', emissiveIntensity: 2.5, toneMapped: true });
    case 'screen': return std({ color: '#050507', roughness: 0.2, emissive: '#fff', emissiveIntensity: 0.9 });
    case 'fondant': return phys({ color: '#fbf8f1', roughness: 0.55, sheen: 0.4 });
    case 'terracotta': return std({ color: '#b46a45', roughness: 0.85 });
    case 'foliage': return std({ color: '#6c7a4c', roughness: 0.75, flatShading: true });
    case 'bark': return std({ color: '#6a5a48', roughness: 0.95 });
    case 'rubber': return std({ color: '#111', roughness: 0.9 });
    case 'plastic': return std({ color: '#fff', roughness: 0.45 });
    case 'sadu': return std({ color: '#fff', roughness: 0.85, map: saduTexture() });
  }
  return std({ color: '#ff00ff' });
}
export function mat(key) {
  if (!M.has(key)) { const m = make(key); m.name = key; M.set(key, m); }
  return M.get(key);
}
export function allMaterials() { return [...M.values()]; }

function saduTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  const bands = ['#8e1b1b', '#1a1a1a', '#d9c39a', '#8e1b1b', '#3a5a3a', '#8e1b1b', '#e8dcc0', '#1a1a1a'];
  bands.forEach((b, i) => { x.fillStyle = b; x.fillRect(0, i * 32, 256, 32); });
  x.fillStyle = '#e8dcc0';
  for (let i = 0; i < 16; i++) { x.beginPath(); x.moveTo(i * 16, 96); x.lineTo(i * 16 + 8, 80); x.lineTo(i * 16 + 16, 96); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

// A named finish ("gold", "white", "walnut", …) -> [material key, instance colour or null].
export function finish(name) {
  switch (name) {
    case 'gold': case 'brass': return ['gold', null];
    case 'champagne': return ['champagne', null];
    case 'silver': return ['silver', null];
    case 'pewter': return ['pewter', null];
    case 'copper': return ['copper', null];
    case 'mirror': return ['mirror', null];
    case 'chrome': return ['chrome', null];
    case 'iron': return ['iron', null];
    case 'wood': case 'walnut': return ['walnut', null];
    case 'oak': case 'natural-wood': return ['oak', null];
    case 'rattan': case 'natural': return ['rattan', null];
    case 'stone': return ['stone', null];
    case 'grey': return ['greystone', null];
    case 'marble': return ['marble', null];
    case 'glass': return ['glass', null];
    case 'blue': return ['tintglass', '#7fa6c9'];
    case 'clear': return ['acrylic', null];
    case 'goldclear': return ['tintglass', '#d9b56a'];
    case 'smoke': return ['tintglass', '#3a3a3a'];
    case 'stripe': return ['stripe', null];
    case 'pearl': return ['pearl', null];
    case 'black': return ['lacquer', '#141414'];
    case 'white': return ['lacquer', COLORS.white];
    default: return ['lacquer', COLORS[name] || name];
  }
}
// Fabric for seats and sofas.
export function fabric(name) {
  if (['clear', 'goldclear', 'smoke', 'stripe', 'natural', 'rattan'].includes(name)) return finish(name);
  return ['velvet', COLORS[name] || name];
}
