// 철권 — 노이즈 표
// 살갗·쇠·벽 무늬는 전부 노이즈로 그린다. 예전에는 노이즈 하나에 해시를 여덟 번씩 계산해서 살갗 한 픽셀에 마흔 번 넘게 돌았고,
// 중급 폰은 한 장 그리는 데 0.1초가 걸리다가 그래픽이 통째로 꺼졌다. 무작위 값 64×64×64칸을 표로 올려 두고 한 번 읽으면 끝난다.
// 칸 사이를 잇는 방식은 예전과 같아서 무늬의 굵기와 결은 그대로다.
import * as THREE from 'three';

const N = 64;
function table() {
  const d = new Uint8Array(N * N * N);
  let s = 0x2f6e2b1;
  for (let i = 0; i < d.length; i++) {   // mulberry32
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    d[i] = (t ^ (t >>> 14)) >>> 24;
  }
  const x = new THREE.Data3DTexture(d, N, N, N);
  x.format = THREE.RedFormat; x.type = THREE.UnsignedByteType;
  x.minFilter = x.magFilter = THREE.LinearFilter;
  x.wrapS = x.wrapT = x.wrapR = THREE.RepeatWrapping;
  x.unpackAlignment = 1; x.generateMipmaps = false; x.needsUpdate = true;
  return x;
}
// 재질의 uniforms 에 uNz 로 넣는다
export const NOISE = { value: table() };
// 3차원 값 노이즈 함수 하나를 만들어 준다(0~1)
export const noiseGLSL = (name) => /* glsl */`
uniform highp sampler3D uNz;
float ${name}(vec3 x){ vec3 i = floor(x), f = x - i; f = f * f * (3.0 - 2.0 * f); return textureLod(uNz, (i + f + 0.5) * ${(1 / N).toFixed(6)}, 0.0).r; }
`;
