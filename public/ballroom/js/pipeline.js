// How a frame becomes a picture: one drawing of the room, contact shading worked out from its depth, bloom,
// film-like tones, and, when the view is still, many slightly shifted frames averaged into a clean photograph.
import * as THREE from 'three';
import { LIT } from './lit.js';

const VS = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }';
const mk = (fragmentShader, uniforms, extra = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra });
const U = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { value: v }]));

const SQ = 'vec3 sq( vec3 c ) { return c / ( 1.0 + max( c.r, max( c.g, c.b ) ) ); } vec3 un( vec3 c ) { return c / max( 1.0 - max( c.r, max( c.g, c.b ) ), 0.02 ); }'; // bright edges are averaged in this squeezed form, so they blend smoothly instead of in steps
const AO = `
varying vec2 vUv; uniform sampler2D tDepth; uniform mat4 P, IP; uniform vec2 res; uniform float R, seed;
vec3 at( vec2 uv ) { vec4 c = IP * vec4( vec3( uv, texture2D( tDepth, uv ).r ) * 2.0 - 1.0, 1.0 ); return c.xyz / c.w; }
float ign( vec2 p ) { return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) ); }
void main() {
  float d = texture2D( tDepth, vUv ).r; if ( d >= 0.99999 ) { gl_FragColor = vec4( 1.0 ); return; }
  vec3 p = at( vUv ); vec2 e = 1.0 / res;
  vec3 l = p - at( vUv - vec2( e.x, 0.0 ) ), r = at( vUv + vec2( e.x, 0.0 ) ) - p, b = p - at( vUv - vec2( 0.0, e.y ) ), t = at( vUv + vec2( 0.0, e.y ) ) - p;
  vec3 n = normalize( cross( abs( l.z ) < abs( r.z ) ? l : r, abs( b.z ) < abs( t.z ) ? b : t ) );
  float rp = min( R * P[1][1] * 0.5 / - p.z, 0.22 ), a = ign( gl_FragCoord.xy + seed * 5.588238 ) * 6.2831853, j = ign( gl_FragCoord.yx * 1.37 + 11.0 + seed * 3.7 ), o = 0.0;
  vec2 asp = vec2( res.y / res.x, 1.0 );
  for ( int i = 0; i < SAMPLES; i ++ ) {
    float k = ( float( i ) + j ) / float( SAMPLES ), q = a + float( i ) * 2.3999632;
    vec3 v = at( vUv + vec2( cos( q ), sin( q ) ) * asp * rp * ( 0.06 + 0.94 * k ) ) - p;
    float vv = dot( v, v ), f = max( 0.0, 1.0 - vv / ( R * R ) );
    o += max( 0.0, dot( v, n ) - 0.012 - 0.0014 * - p.z ) / ( vv + 0.004 ) * f * k * sqrt( vv + 0.004 );
  }
  gl_FragColor = vec4( vec3( clamp( 1.0 - 5.2 * o / float( SAMPLES ), 0.0, 1.0 ) ), 1.0 );
}`;
const BLUR = `
varying vec2 vUv; uniform sampler2D tAo, tDepth; uniform vec2 res; uniform float near, far;
float lin( float d ) { return near * far / ( far - d * ( far - near ) ); }
void main() { float z = lin( texture2D( tDepth, vUv ).r ), s = 0.0, w = 0.0;
  for ( int y = -2; y < 2; y ++ ) for ( int x = -2; x < 2; x ++ ) { vec2 u = vUv + ( vec2( float( x ), float( y ) ) + 0.5 ) / res; float k = exp( - abs( lin( texture2D( tDepth, u ).r ) - z ) * 14.0 / ( 0.4 + z * 0.12 ) ) + 1e-4; s += texture2D( tAo, u ).r * k; w += k; }
  gl_FragColor = vec4( vec3( s / w ), 1.0 ); }`;
const MIX = `
varying vec2 vUv; uniform sampler2D tNew, tAo, tOld; uniform float ao, k;
${SQ}
void main() { vec3 c = min( texture2D( tNew, vUv ).rgb, vec3( 12.0 ) ); float l = dot( c, vec3( 0.3, 0.59, 0.11 ) );
  float a = mix( 1.0, texture2D( tAo, vUv ).r, ao * ( 1.0 - smoothstep( 0.9, 2.5, l ) ) ); c *= mix( vec3( a ), vec3( 1.0 ), ( 1.0 - a ) * 0.35 * clamp( c / ( l + 0.02 ), 0.0, 1.0 ) );
  c = sq( c ); gl_FragColor = vec4( k >= 1.0 ? c : mix( texture2D( tOld, vUv ).rgb, c, k ), 1.0 ); }`;
const DOWN = `
varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float cut;
${SQ}
vec3 s( vec2 o ) { vec3 c = texture2D( t, vUv + o * px ).rgb; return cut > 0.0 ? un( c ) : c; }
void main() { vec3 c = s( vec2( 0.0 ) ) * 0.25 + ( s( vec2( -1.0 ) ) + s( vec2( 1.0 ) ) + s( vec2( 1.0, -1.0 ) ) + s( vec2( -1.0, 1.0 ) ) ) * 0.125 + ( s( vec2( 2.0, 0.0 ) ) + s( vec2( -2.0, 0.0 ) ) + s( vec2( 0.0, 2.0 ) ) + s( vec2( 0.0, -2.0 ) ) ) * 0.0625;
  if ( cut > 0.0 ) { float l = max( c.r, max( c.g, c.b ) ); c *= smoothstep( cut, cut * 2.2, l ); c = min( c, vec3( 8.0 ) ); }
  gl_FragColor = vec4( c, 1.0 ); }`;
const UP = `
varying vec2 vUv; uniform sampler2D t; uniform vec2 px;
vec3 s( float x, float y ) { return texture2D( t, vUv + vec2( x, y ) * px ).rgb; }
void main() { gl_FragColor = vec4( ( s( 0., 0. ) * 4.0 + ( s( 1., 0. ) + s( -1., 0. ) + s( 0., 1. ) + s( 0., -1. ) ) * 2.0 + s( 1., 1. ) + s( -1., 1. ) + s( 1., -1. ) + s( -1., -1. ) ) / 16.0, 1.0 ); }`;
const FINAL = `
varying vec2 vUv; uniform sampler2D t, tBloom; uniform float bloom, seed, vig, sharp; uniform vec2 px;
${SQ}
#include <common>
#include <tonemapping_pars_fragment>
vec4 srgb( vec4 v ) { return vec4( mix( pow( v.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), v.rgb * 12.92, vec3( lessThanEqual( v.rgb, vec3( 0.0031308 ) ) ) ), v.a ); }
void main() { vec3 c = texture2D( t, vUv ).rgb;
  if ( sharp > 0.0 ) { vec3 a = texture2D( t, vUv + vec2( px.x, 0.0 ) ).rgb, b = texture2D( t, vUv - vec2( px.x, 0.0 ) ).rgb, d = texture2D( t, vUv + vec2( 0.0, px.y ) ).rgb, e = texture2D( t, vUv - vec2( 0.0, px.y ) ).rgb;
    c = clamp( c + ( c - ( a + b + d + e ) * 0.25 ) * sharp, min( c, min( min( a, b ), min( d, e ) ) ), max( c, max( max( a, b ), max( d, e ) ) ) ); }
  c = un( c ) + texture2D( tBloom, vUv ).rgb * bloom;
  vec2 q = vUv - 0.5; c *= 1.0 - vig * smoothstep( 0.25, 0.85, dot( q, q ) * 1.9 );
  c = TONE( c ); float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ); c = clamp( mix( vec3( l ), c, SAT ), 0.0, 1.0 ); c = mix( c, c * c * ( 3.0 - 2.0 * c ), CON );
  gl_FragColor = srgb( vec4( c, 1.0 ) ); gl_FragColor.rgb += ( rand( vUv + seed ) - 0.5 ) / 255.0; }`;

export class Pipeline {
  constructor(renderer) {
    this.r = renderer; renderer.toneMapping = THREE.NoToneMapping;
    this.floatAcc = !!renderer.getContext().getExtension('EXT_color_buffer_float') && !!renderer.getContext().getExtension('OES_texture_float_linear');
    this.scene = new THREE.Scene(); this.cam = new THREE.Camera(); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene.add(this.quad);
    const I = () => new THREE.Matrix4(), V = () => new THREE.Vector2();
    this.ao = {}; for (const n of [8, 14]) this.ao[n] = mk(AO, U({ tDepth: null, P: I(), IP: I(), res: V(), R: 0.5, seed: 0 }), { defines: { SAMPLES: n } });
    this.blur = mk(BLUR, U({ tAo: null, tDepth: null, res: V(), near: 0.05, far: 200 }));
    this.mix = mk(MIX, U({ tNew: null, tAo: null, tOld: null, ao: 1, k: 1 }));
    this.down = mk(DOWN, U({ t: null, px: V(), cut: 0 }));
    this.up = mk(UP, U({ t: null, px: V() }), { blending: THREE.AdditiveBlending, transparent: true });
    this.final = mk(FINAL, U({ t: null, tBloom: null, bloom: 0.1, seed: 0, vig: 0.22, sharp: 0, px: V(), toneMappingExposure: 1 }), { defines: { TONE: 'AgXToneMapping', SAT: '1.22', CON: '0.55' } });
    this.sets = new Map(); this.n = 0;
  }
  set tone([fn, sat, con]) { this.final.defines = { TONE: fn, SAT: sat.toFixed(3), CON: con.toFixed(3) }; this.final.needsUpdate = true; }
  dispose() { for (const s of this.sets.values()) for (const t of s.all) t.dispose(); this.sets.clear(); this.last = null; }
  targets(w, h, samples) {
    const key = `${w}x${h}x${samples}`; let s = this.sets.get(key); if (s) return s;
    if (this.sets.size > 1) this.dispose();
    const T = (W, H, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, W | 0), Math.max(1, H | 0), { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
    const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2), u8 = { type: THREE.UnsignedByteType }, acc = { type: this.floatAcc && !this.small ? THREE.FloatType : THREE.HalfFloatType };
    s = { w, h, main: T(w, h, { samples, depthBuffer: true, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) }), ao: T(hw, hh, u8), ao2: T(hw, hh, u8), acc: [T(w, h, acc), T(w, h, acc)], mips: [] };
    for (let i = 0, a = hw, b = hh; i < 6 && Math.min(a, b) > 6; i++, a = Math.ceil(a / 2), b = Math.ceil(b / 2)) s.mips.push(T(a, b));
    s.all = [s.main, s.ao, s.ao2, ...s.acc, ...s.mips]; this.sets.set(key, s); return s;
  }
  pass(m, target) { this.quad.material = m; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }
  // Draw one frame of the scene. n = how many frames are averaged so far (1 = a fresh picture).
  frame(scene, camera, { w, h, samples = 4, ao = true, n = 1, seed = 0, bloom = true, show = true }) {
    const r = this.r, s = this.targets(w, h, samples), auto = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
    r.setRenderTarget(s.main); r.clear(); r.render(scene, camera); r.shadowMap.autoUpdate = auto;
    if (ao) {
      const A = this.ao[n > 1 || !show ? 8 : 14], a = A.uniforms; a.tDepth.value = s.main.depthTexture; a.P.value.copy(camera.projectionMatrix); a.IP.value.copy(camera.projectionMatrixInverse); a.res.value.set(s.ao.width, s.ao.height); a.seed.value = seed % 64; a.R.value = seed ? [0.45, 0.2, 0.95][seed % 3] : 0.5;
      this.pass(A, s.ao);
      const b = this.blur.uniforms; b.tAo.value = s.ao.texture; b.tDepth.value = s.main.depthTexture; b.res.value.copy(a.res.value); b.near.value = camera.near; b.far.value = camera.far;
      this.pass(this.blur, s.ao2);
    }
    const [to, from] = s.acc, m = this.mix.uniforms; m.tNew.value = s.main.texture; m.tAo.value = s.ao2.texture; m.tOld.value = from.texture; m.ao.value = ao ? 0.95 : 0; m.k.value = 1 / n;
    this.pass(this.mix, to); s.acc.reverse(); this.last = s; // acc[1] now holds the newest average
    if (show) this.present(bloom);
  }
  present(bloom = true) {
    const s = this.last; if (!s) return; const src = s.acc[1].texture, M = s.mips, d = this.down.uniforms, u = this.up.uniforms;
    if (bloom) {
      M.forEach((t, i) => { d.t.value = i ? M[i - 1].texture : src; d.px.value.set(1 / (i ? M[i - 1].width : s.w), 1 / (i ? M[i - 1].height : s.h)); d.cut.value = i ? 0 : this.cut || 1.1; this.pass(this.down, t); });
      const ac = this.r.autoClear; this.r.autoClear = false;
      for (let i = M.length - 1; i > 0; i--) { u.t.value = M[i].texture; u.px.value.set(1 / M[i].width, 1 / M[i].height); this.pass(this.up, M[i - 1]); }
      this.r.autoClear = ac;
    }
    const f = this.final.uniforms; f.t.value = src; f.tBloom.value = M[0].texture; f.bloom.value = bloom ? 0.05 : 0; f.vig.value = bloom ? 0.22 : 0; f.toneMappingExposure.value = this.exposure; { const full = this.r.getDrawingBufferSize(this._sz ||= new THREE.Vector2()).x; f.sharp.value = s.w < full * 0.98 ? 0.7 : 0; f.px.value.set(1 / s.w, 1 / s.h); } f.seed.value = Math.random();
    this.pass(this.final, null);
  }
}

// Mirror picture of the room as seen in a polished floor at height y.
export class FloorMirror {
  constructor() { this.cam = new THREE.PerspectiveCamera(); this.rt = null; this.scale = 0.5; }
  prepare(camera, y) {
    const c = this.cam; camera.updateMatrixWorld();
    const e = camera.matrixWorld.elements, p = new THREE.Vector3(e[12], 2 * y - e[13], e[14]), f = new THREE.Vector3(-e[8], e[9], -e[10]), up = new THREE.Vector3(e[4], -e[5], e[6]);
    c.position.copy(p); c.up.copy(up); c.lookAt(p.clone().add(f)); c.updateMatrixWorld(); c.matrixWorldInverse.copy(c.matrixWorld).invert();
    c.near = camera.near; c.far = camera.far; c.projectionMatrix.copy(camera.projectionMatrix); c.projectionMatrix.elements[8] *= -1;
    LIT.uReflM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    this.wide = c.projectionMatrix.clone().multiply(c.matrixWorldInverse);
    // slide the near plane onto the floor, so nothing below it shows in the reflection
    const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), -y - 0.004).applyMatrix4(c.matrixWorldInverse), k = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), M = c.projectionMatrix, m = M.elements;
    const q = new THREE.Vector4((Math.sign(k.x) + m[8]) / m[0], (Math.sign(k.y) + m[9]) / m[5], -1, (1 + m[10]) / m[14]);
    k.multiplyScalar(2 / k.dot(q)); m[2] = k.x; m[6] = k.y; m[10] = k.z + 1; m[14] = k.w;
    c.projectionMatrixInverse.copy(M).invert();
    return c;
  }
  render(r, scene, w, h, y) {
    w = Math.max(2, Math.round(w * this.scale)); h = Math.max(2, Math.round(h * this.scale));
    if (!this.rt || this.rt.width !== w || this.rt.height !== h) { this.rt?.dispose(); this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); }
    LIT.uReflY.value = -99; LIT.uRefl.value = LIT.uGlow.value; // never read the picture being drawn
    const auto = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.setRenderTarget(this.rt); r.clear(); r.render(scene, this.cam); r.shadowMap.autoUpdate = auto;
    LIT.uRefl.value = this.rt.texture; LIT.uReflY.value = y;
  }
  off() { LIT.uReflY.value = -99; }
}
