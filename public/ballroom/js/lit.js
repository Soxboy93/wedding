// Extra light added to every material: a floor-plan map of all the small lights in the room (candles, LED edges,
// uplights, screens), and true mirror reflections on polished dance floors.
import * as THREE from 'three';

const black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); black.needsUpdate = true;
export const LIT = {
  uGlow: { value: black }, uGlowBox: { value: new THREE.Vector4(0, 0, 1, 1) }, uGlowK: { value: 1 },
  uRefl: { value: black }, uReflM: { value: new THREE.Matrix4() }, uReflY: { value: -99 }, uSeed: { value: 0 }, uShine: { value: 1 },
};
function patch(shader) {
  Object.assign(shader.uniforms, LIT);
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vLitPos;')
    .replace('#include <project_vertex>', `#include <project_vertex>
{ vec4 lp = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
  lp = instanceMatrix * lp;
#endif
  vLitPos = ( modelMatrix * lp ).xyz; }`);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>
varying vec3 vLitPos;
uniform sampler2D uGlow, uRefl; uniform vec4 uGlowBox; uniform float uGlowK, uReflY, uSeed, uShine; uniform mat4 uReflM;
float litHash( vec2 p ) { return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) ); }`)
    .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
#if defined( RE_IndirectDiffuse )
if ( uGlowK > 0.0 ) {
  vec2 guv = ( vLitPos.xz - uGlowBox.xy ) * uGlowBox.zw, ge = 0.3 * uGlowBox.zw;
  vec3 g = texture2D( uGlow, guv ).rgb;
  float gx = dot( texture2D( uGlow, guv + vec2( ge.x, 0.0 ) ).rgb - texture2D( uGlow, guv - vec2( ge.x, 0.0 ) ).rgb, vec3( 0.333 ) );
  float gz = dot( texture2D( uGlow, guv + vec2( 0.0, ge.y ) ).rgb - texture2D( uGlow, guv - vec2( 0.0, ge.y ) ).rgb, vec3( 0.333 ) );
  float gl = dot( g, vec3( 0.333 ) ) + 1e-4;
  vec3 wn = inverseTransformDirection( normal, viewMatrix );
  float up = 1.0 - smoothstep( 0.6, 1.5, vLitPos.y ) * 1.4;
  vec3 ld = normalize( vec3( gx, gl * up, gz ) );
  float fall = exp( - max( 0.0, vLitPos.y - 1.0 ) * 0.9 ) * mix( 0.5, 1.0, smoothstep( 0.3, 0.75, vLitPos.y ) );
  irradiance += g * ( uGlowK * fall * ( 0.3 + 0.9 * max( 0.0, dot( wn, ld ) ) ) );
}
#endif
#if defined( RE_IndirectSpecular )
  #ifdef LIT_GLASS
    radiance *= uShine;
  #else
    radiance *= mix( 1.0, uShine, metalnessFactor );
  #endif
#endif
#ifdef LIT_REFL
if ( abs( vLitPos.y - uReflY ) < 0.03 ) {
  vec4 q = uReflM * vec4( vLitPos, 1.0 );
  float a = litHash( gl_FragCoord.xy + uSeed * 5.588 ) * 6.2831853, b = sqrt( litHash( gl_FragCoord.yx + 31.7 + uSeed * 3.117 ) );
  vec2 ruv = q.xy / q.w + vec2( cos( a ), sin( a ) * 2.2 ) * b * ( 0.0025 + 0.05 * material.roughness );
  vec3 rc = min( textureLod( uRefl, clamp( ruv, 0.001, 0.999 ), 1.0 ).rgb, vec3( 6.0 ) );
  radiance = rc;
  #ifdef USE_CLEARCOAT
    clearcoatRadiance = rc;
  #endif
}
#endif`)
    .replace('#include <opaque_fragment>', `#ifdef LIT_GLASS
{ float fr = pow( 1.0 - abs( dot( normalize( vNormal ), geometryViewDir ) ), 2.2 ); diffuseColor.a = clamp( mix( diffuseColor.a * 0.45, min( 1.0, diffuseColor.a + 0.55 ), fr ) + dot( totalSpecular, vec3( 0.2 ) ), 0.0, 1.0 ); }
#endif
#include <opaque_fragment>`);
}
export function lit(m, refl = false) {
  if (!m || m.userData.lit || !m.isMeshStandardMaterial) return m;
  m.userData.lit = true;
  if (refl) m.defines = { ...m.defines, LIT_REFL: '' };
  if (/^(glass|tintglass|acrylic|murano|crystal)$/.test(m.name)) m.defines = { ...m.defines, LIT_GLASS: '' };
  m.onBeforeCompile = patch;
  m.needsUpdate = true;
  return m;
}

// Splat the sources ({x, z, c: [r,g,b], k, s}) into the plan map. k: strength at the source, s: softness in metres.
const N = 256, M = 144;
let tex = null, data = null;
export function glowMap(sources, x0, z0, w, d) {
  if (!tex) { data = new Float32Array(N * M * 4); }
  data.fill(0);
  const px = w / N, pz = d / M;
  for (const q of sources) {
    const R = Math.min(5, q.s * 5 + 0.6), i0 = Math.max(0, Math.floor((q.x - R - x0) / px)), i1 = Math.min(N - 1, Math.ceil((q.x + R - x0) / px)), j0 = Math.max(0, Math.floor((q.z - R - z0) / pz)), j1 = Math.min(M - 1, Math.ceil((q.z + R - z0) / pz)), s2 = q.s * q.s;
    for (let j = j0; j <= j1; j++) {
      const dz = z0 + (j + 0.5) * pz - q.z;
      for (let i = i0; i <= i1; i++) {
        const dx = x0 + (i + 0.5) * px - q.x, r2 = dx * dx + dz * dz; if (r2 > R * R) continue;
        const e = 1 - r2 / (R * R), t = s2 / (r2 + s2), v = q.k * t * Math.sqrt(t) * e * e, o = (j * N + i) * 4;
        data[o] += q.c[0] * v; data[o + 1] += q.c[1] * v; data[o + 2] += q.c[2] * v;
      }
    }
  }
  const half = tex ? tex.image.data : new Uint16Array(N * M * 4), H = THREE.DataUtils.toHalfFloat;
  for (let i = 0; i < data.length; i++) { const v = data[i]; half[i] = (i & 3) === 3 ? 15360 : v < 1e-4 ? 0 : H(Math.min(60, v)); }
  if (!tex) { tex = new THREE.DataTexture(half, N, M, THREE.RGBAFormat, THREE.HalfFloatType); tex.minFilter = tex.magFilter = THREE.LinearFilter; }
  tex.needsUpdate = true;
  LIT.uGlow.value = tex; LIT.uGlowBox.value.set(x0, z0, 1 / w, 1 / d);
}
