import { t, showLoadError } from './locale.js';
// 철권 — 메인
import * as THREE from 'three';
import { RoomEnvironment } from './room-env.js';
import { loadArmAssets, initAnatomy, Arm, W as WT, SEG, ANAT, SCRAP_STUMP_I } from './arm.js';
import { WALLS, createWall, hitter, PAIN_TOP } from './walls.js';
import { FX, PUFF_SCALE } from './fx.js';
import { SFX } from './sfx.js';
import { Scrap, SCRAP_KINDS, pickScrapKind } from './scrap.js';
import { UI } from './ui.js';
import { SkillFX, SKILL_OF, SKILLS, skillKind } from './skills.js';
import { screenLost, screenReturning, screenBack, opened } from './revive.js';

const WALL_D = 0.62;                 // 카메라 → 벽 거리
const DAMAGE_PACE = 1.95;            // 일반타 소모 속도 3배: 상처 단계는 유지하고 반복 타격 구간을 줄임
// 참을성: 맞아서 아픈 걸 견딘 만큼 쌓임(벽 배율을 곱함). 다친 양이 아니라 견딘 대수가 기준이라
// 모아치기로 손을 한 번에 날리면 견딘 대수가 줄어 덜 쌓인다.
const E_PUNCH = 3;                   // 맨손 한 대
const E_SCRAP = 1;                   // 고철 한 대(쇠는 안 아프고 철사 박힌 이음새만 울림)
const E_AUTO = 0.6;                  // 감전·잔상으로 저절로 나간 한 대
// 모아치기: 한 방에 보통 주먹 수십 대만큼 손이 망가짐 — 그 대수의 65%만 견딘 것으로 침.
// 맨손에서는 모은 대수의 일부만 셈. 철권 한 판으로 남은 목표를 채워 재장착 반복을 막는다.
const CHARGE_KEEP = 0.65;
const E_TUG = 1.5, E_RIP = 3;        // 박힌 손 버둥 한 번 / 뜯어냄(고철이면 1/3)
const E_BLEED = 1.2;                 // 유리가 박혀 피가 새는 동안 초당
const TKD_GAP = 0.33, TKD_BONUS = 0.06;   // 세 대를 이 간격(실제 초) 안에 번갈아 치면 그 세 대의 6% 더
// 빠른 일반타 기준 맨손 한 판 뒤 철권 한 판으로 다음 벽까지.
// 골절·출혈·감전의 편차로 모자라는 몫은 철권이 닳는 동안 함께 채운다. 넘친 건 다음 벽으로 안 넘어감.
const OPEN_SPAN = [1080, 1740, 3900, 5500, 6900, 9500, 25000, 21500];
const HANDS_SPAN = 21500;
// 타격감
const STRIKE_T = 0.092;              // 가드에서 벽까지 내지르는 시간(초)
const PULL_T = 0.120;                // 일반타 준비: 당기는 자세가 읽힌 뒤 빠르게 내지름
const PULL_DEPTH = 0.075;            // 가드의 팔 방향 그대로 몸 쪽으로 당기는 거리
const TAP_STRIKE_T = 0.072;          // 당김을 끝낸 뒤에는 짧고 빠르게 내지름
const BACK_T = 0.2;                  // 벽에서 튕겨 가드로 돌아오는 시간
const HOLD_T = 0.012;                // 멈춤이 풀린 뒤 벽에 붙어 있는 시간
const HS_SLOW = 0.03;                // 멈춤(히트스톱) 동안 시간 흐름 배율
const CHARGE_START = 0.22;            // 이보다 짧게 누르면 기존 일반타
const CHARGE_FULL = 0.68;             // 완충까지 걸리는 실제 시간(초)
const CHARGE_FLESH = 0.162;           // 최소 피해로도 완충 3회면 멀쩡한 주먹이 사라지는 고정 자해량
const CHARGE_SCRAP = 48;              // 고철 덩어리(HP 140)가 완충 약 3회에 파괴
const CHARGE_JOINT = 0.035;           // 철권 연결부 살에 되돌아오는 완충 충격
const D2R = Math.PI / 180;
const $ = (s) => document.querySelector(s);
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const smooth = (u) => u * u * (3 - 2 * u);
const realSeconds = () => performance.now() * 0.001;

// ------------------------------------------------------------------ 렌더러
const QS = new URLSearchParams(location.search);
const TOUCH = matchMedia('(pointer:coarse)').matches;   // 폰·태블릿
const canvas = $('#c');
// 화면 한 칸에 그리는 점 수. 지난번에 버거워하던 기기면 그때 버틴 만큼에서 조금만 올려 시작한다
const SCREEN_KEY = 'cheolgwon.screen';
const PR_MAX = Math.min(window.devicePixelRatio || 1, 2), PR_MIN = Math.min(PR_MAX, 0.75);
let pr = PR_MAX;
try { const q = +localStorage.getItem(SCREEN_KEY); if (q > 0 && q < 1) pr = clamp(PR_MAX * q * 1.15, PR_MIN, PR_MAX); } catch (e) {}
canvas.width = Math.max(1, Math.floor(innerWidth * pr)); canvas.height = Math.max(1, Math.floor(innerHeight * pr));   // 처음부터 맞는 크기로 잡음
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); fitNearPlane(renderer);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = { agx: THREE.AgXToneMapping, aces: THREE.ACESFilmicToneMapping, neutral: THREE.NeutralToneMapping }[QS.get('tm') || 'aces'];
renderer.toneMappingExposure = +(QS.get('exp') || 0.95);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.autoClear = false;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xbfb8ad);
// 반사용 환경은 GPU에만 있는 그림이다. 폰이 GPU를 다시 켜면 사라져서 벽과 손이 어두워지므로 다시 굽는다.
function bakeEnv() {
  const g = new THREE.PMREMGenerator(renderer);
  scene.environment = g.fromScene(new RoomEnvironment(), 0.04).texture;
  g.dispose();   // 굽는 데 쓴 임시 그림은 바로 놓음
}
bakeEnv();
scene.environmentIntensity = +(QS.get('env') || 0.3);

const camera = new THREE.PerspectiveCamera(60, 1, 0.01, 20);
camera.layers.enable(0);

const hemi = new THREE.HemisphereLight(0xfff5ea, 0x7a6c60, +(QS.get('hemi') || 0.45));
scene.add(hemi);
const key = new THREE.DirectionalLight(0xfff0dc, +(QS.get('key') || 3.6));
key.position.set(-0.55, 0.95, 0.35);
key.target.position.set(0.05, -0.12, -0.55);
key.castShadow = true;
{ const c = key.shadow.camera; c.left = -0.55; c.right = 0.55; c.top = 0.55; c.bottom = -0.55; c.near = 0.2; c.far = 3; c.updateProjectionMatrix(); }
key.shadow.bias = -0.0003; key.shadow.normalBias = 0.0015;
// 그림자 지도에는 깊이만 쓰인다. three에 맡기면 안 쓰는 색 칸까지 같은 크기로 잡아서(2048이면 16MB) 색은 가장 작은 것으로 직접 잡는다
{
  const n = +(QS.get('sm') || (TOUCH ? 1024 : 2048)), s = key.shadow, rt = s.map = new THREE.WebGLRenderTarget(n, n, { format: THREE.RedFormat });
  s.mapSize.set(n, n); s.radius = n / 2048;   // 작게 잡아도 번지는 폭은 같게
  const d = rt.depthTexture = new THREE.DepthTexture(n, n, THREE.UnsignedIntType);
  d.format = THREE.DepthFormat; d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter;
}
scene.add(key, key.target);
const fill = new THREE.DirectionalLight(0xdfe6ff, +(QS.get('fill') || 0.3));
fill.position.set(0.8, 0.2, 0.3);
scene.add(fill);
const rim = new THREE.DirectionalLight(0xffffff, 0.9);
rim.position.set(0.2, 0.6, -1.2);
scene.add(rim);
// 벽이 빌려 쓰는 점광원(늘 2개 — 벽을 바꿔도 재질을 다시 컴파일하지 않게)
const lightPool = [0, 1].map(() => { const l = new THREE.PointLight(0xffffff, 0, 1, 2); l.position.set(0, -0.1, -0.5); scene.add(l); return l; });

// ------------------------------------------------------------------ 상태
const SAVE_KEY = 'cheolgwon.v1';
const G = {
  v: 2, endure: 0, openedAt: 0, stageSpanScale: 1, owned: ['cement'], wall: 'cement',
  stats: { rounds: 0, total: 0 },
  arms: { L: { kind: 'flesh' }, R: { kind: 'flesh' } },
  scrapEquips: 0,
  scrapEquipsBySide: { L: 0, R: 0 },
  cleared: false,          // A4를 찢어 끝을 봤음 — 그 뒤로는 벽·손을 마음대로
  decals: {}, stuck: {}, old: {},
  seenHints: {}, seenSkill: {},
};
// ?test=1 : 저장을 건드리지 않고 마지막(A4, 맨주먹)부터 시험
const TEST = QS.get('test');
let noSave = false;
let assets, arms = {}, wall = null, fx, sfx, ui, skillFx = null;
let mode = 'title';      // title | play | over | shop
let round = null;
let time = 0, rtime = 0, hitstop = 0;
let rush = 0;            // 최근 연타 정도 — 연타할수록 멈춤·흔들림을 줄여 답답하지 않게
let layout = { portrait: false, k: 1 };
let baseFov = 58;

function save() {
  if (noSave) return;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(G)); } catch (e) {}
}
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (!s || !s.owned) return false;
    Object.assign(G, s);
    // 삭제된 벽을 샀거나 선택한 예전 저장도 안전하게 이어서 시작한다.
    const oldOwned = Array.isArray(G.owned) ? G.owned : [];
    if (G.wall === 'slime') G.wall = oldOwned.includes('electric') ? 'electric' : 'hotplate';
    const valid = new Set(WALLS.map((w) => w.id));
    G.owned = [...new Set(oldOwned.filter((id) => valid.has(id)))];
    if (!G.owned.includes('cement')) G.owned.unshift('cement');
    if (!valid.has(G.wall) || !G.owned.includes(G.wall)) G.wall = 'cement';
    if (!G.seenSkill || typeof G.seenSkill !== 'object') G.seenSkill = {};
    if (!G.old || typeof G.old !== 'object') G.old = {};
    // 구형 저장에는 장착 횟수가 없다. 지금 철권이 남아 있으면 이미 첫 장착을 한 것으로 본다.
    const savedScrap = !!(s.arms && (s.arms.L?.scrap || s.arms.R?.scrap));
    G.scrapEquips = Number.isFinite(s.scrapEquips) ? Math.max(0, Math.floor(s.scrapEquips)) : (savedScrap ? 1 : 0);
    // 첫 양손 모두 기본형. 한쪽만 끼운 뒤 이어하기도 반대쪽의 첫 장착을 보존한다.
    G.scrapEquipsBySide = Object.fromEntries(['L', 'R'].map((side) => {
      const count = s.scrapEquipsBySide?.[side];
      return [side, Number.isFinite(count) ? Math.max(0, Math.floor(count)) :
        (s.arms?.[side]?.scrap || G.scrapEquips >= 2 ? 1 : 0)];
    }));
    for (const bag of [G.decals, G.stuck, G.old]) if (bag && typeof bag === 'object') { delete bag.traps; delete bag.slime; }
    // 예전 버전의 벽 타격 흔적 저장값도 함께 폐기한다.
    delete G.wallDamage;
    // 벽은 순서대로만 열림: 연 벽 중 가장 높은 벽까지가 열린 것
    const top = Math.max(0, ...G.owned.map((id) => WALLS.findIndex((w) => w.id === id)));
    G.owned = WALLS.slice(0, top + 1).map((w) => w.id);
    // 크레딧 시절 저장: 연 벽은 그대로, 참을성은 지금 벽에서부터 쌓기 시작(손 상태·핏자국은 그대로)
    if (s.v !== 2 || !(G.endure >= 0)) {
      G.endure = 0; G.openedAt = 0;
      delete G.credits;
      G.v = 2;
    }
    if (!(G.openedAt >= 0) || G.openedAt > G.endure) G.openedAt = G.endure;
    // 기존 참을성·손 상태는 그대로 두고, 이어하기에도 짧아진 목표를 즉시 적용한다.
    G.stageSpanScale = 1;
    G.cleared = !!s.cleared && G.owned.includes('paper');
    return true;
  } catch (e) { return false; }
}

// ------------------------------------------------------------------ 자세
const tmpM = new THREE.Matrix4(), tmpV = new THREE.Vector3(), tmpQ = new THREE.Quaternion();
const AX_X = new THREE.Vector3(1, 0, 0);
const AX_Z = new THREE.Vector3(0, 0, 1);
const TAU = Math.PI * 2;
function basisQuat(D, U) {
  const z = D.clone().normalize();
  const y = U.clone().addScaledVector(z, -U.dot(z)).normalize();
  const x = new THREE.Vector3().crossVectors(y, z).normalize();
  tmpM.makeBasis(x, y, z);
  return new THREE.Quaternion().setFromRotationMatrix(tmpM);
}
function mirrorQ(q) { return new THREE.Quaternion(q.x, -q.y, -q.z, q.w); }

// 왼팔 기준 자세 (오른팔은 좌우 대칭)
// 휴식: 가드 자세(주먹이 위로 살짝 들림). 타격: 어깨에서 표적까지 뻗은 방향
function poses(side, armObj) {
  const s = side === 'L' ? 1 : -1;
  const p = layout.portrait;
  const restPos = new THREE.Vector3(p ? -0.080 : -0.125, p ? -0.142 : -0.150, p ? -0.300 : -0.290);
  const restD = new THREE.Vector3(p ? 0.10 : 0.16, 0.30, -1);
  const restU = new THREE.Vector3(-0.30, 1, 0.05);
  const shoulder = new THREE.Vector3(p ? -0.165 : -0.19, -0.25, -0.03);
  // 잔상 연타는 한 대마다 조금씩 다른 자리를 침
  const aim = fists[side] ? fists[side].aimOff : null;
  const hitTarget = new THREE.Vector3(-(p ? 0.044 : 0.058) + (aim ? aim.x : 0), (p ? -0.045 : -0.05) + (aim ? aim.y : 0), -WALL_D);
  const hitU = new THREE.Vector3(-0.10, 1, 0);
  // 타격면까지 거리·가드에서 내미는 거리는 팔마다 부드럽게 따라가는 값(철권이 부서지거나 그루터기로 따라 들어갈 때 팔이 튀지 않게)
  const f = fists[side];
  const reach = f && f.reachS !== null ? f.reachS : armObj ? armObj.reach() : 0.097;
  const shiftR = f && f.shiftS !== null ? f.shiftS : armObj ? armObj.restShift() : 0;
  const stop = wall ? wall.stopDepth : 0;
  const contact = hitTarget.clone(); contact.z += stop;
  const D1 = contact.clone().sub(shoulder).normalize();
  const p1 = contact.clone().addScaledVector(D1, -reach);
  const p0 = restPos.clone();
  let q0 = basisQuat(restD, restU), q1 = basisQuat(D1, hitU);
  if (s < 0) {
    p0.x = -p0.x; p1.x = -p1.x; contact.x = -contact.x;
    q0 = mirrorQ(q0); q1 = mirrorQ(q1);
  }
  const D0 = AX_Z.clone().applyQuaternion(q0); // 가드의 손목→주먹 방향
  // 남은 팔 길이는 고철 축으로 복원한다. 가드 자세의 원점은 양팔 동일하다.
  if (shiftR > 1e-5) p0.addScaledVector(D0, shiftR);
  return { p0, q0, p1, q1, D0, D1: s < 0 ? new THREE.Vector3(-D1.x, D1.y, D1.z) : D1, contact };
}

// ------------------------------------------------------------------ 동작 곡선
// 당김은 별도 준비 단계에서 끝낸다. 전진 중에는 다시 물러나지 않고 가속한다.
function strikeCurve(u) { return Math.pow(u, 2.1); }
// 튕겨 나오기: 처음이 가장 빠르고, 가드 자리를 살짝 지나쳤다 돌아옴
function reboundCurve(u) { const c1 = 1.15, c3 = c1 + 1, v = u - 1; return 1 + c3 * v * v * v + c1 * v * v; }

// ------------------------------------------------------------------ 화면 반동
// 실제 시간으로 흐름 → 히트스톱으로 세상이 멈춰도 화면은 충격으로 출렁임
class Spring {
  constructor(hz, zeta) { this.w = Math.PI * 2 * hz; this.k = this.w * this.w; this.c = 2 * zeta * this.w; this.x = 0; this.v = 0; }
  kick(peak) { this.v += peak * this.w / 0.6; }   // 대략 peak 만큼 튀었다 돌아옴
  step(dt) { const n = Math.max(1, Math.ceil(dt / 0.004)), h = dt / n; for (let i = 0; i < n; i++) { this.v += (-this.k * this.x - this.c * this.v) * h; this.x += this.v * h; } }
  reset() { this.x = 0; this.v = 0; }
}
const cam = {
  trauma: 0,                                         // 흔들림(0~1, 실제 시간으로 잦아듦)
  charge: 0, chargeSide: 0,                         // 충전 중 내 몸 떨림(카메라만, 장면·벽은 안 움직임)
  afterK: 0, afterT: 9, afterSide: 0,               // 모아치기 접촉 뒤 온몸이 튕기며 남는 여진
  pitch: new Spring(8, 0.42), yaw: new Spring(7, 0.45), roll: new Spring(7.5, 0.42),
  push: new Spring(9, 0.5), fov: new Spring(8, 0.5),
  ph: Array.from({ length: 6 }, () => Math.random() * 100),
};
const CAM_SPRINGS = [cam.pitch, cam.yaw, cam.roll, cam.push, cam.fov];
// 주먹이 벽에 꽂힌 순간: 고개가 앞으로 꾸벅, 친 쪽으로 몸이 돌고 기울며, 화면이 확 당겨짐
function camKick(side, feel, evW) {
  const sg = side === 'L' ? 1 : -1;
  // 빠르게 연타해도 각 접촉의 질량이 사라지지 않게 최소 반동을 남긴다.
  const k = Math.min(1.6, feel), r = Math.max(0.62, 1 / (1 + 0.28 * rush));
  cam.trauma = Math.min(1, cam.trauma + (0.38 + 0.22 * (k - 0.8)) * r + evW * 0.4);
  cam.pitch.kick(-(0.72 + 0.38 * (k - 0.8) + evW * 0.5) * r * D2R);
  cam.yaw.kick(sg * (0.40 + 0.17 * (k - 0.8)) * r * D2R);
  cam.roll.kick(-sg * (0.90 + 0.40 * (k - 0.8) + evW * 0.5) * r * D2R);
  cam.push.kick(-(0.0065 + 0.0025 * (k - 0.8)) * r);
  cam.fov.kick(-(2.35 + 0.9 * (k - 0.8)) * r - evW * 1.5);
}
// 모아치기 반동은 연타 보정으로 줄이지 않는다. 벽은 그대로고 몸과 카메라만 밀려난다.
function camPowerKick(side, amount) {
  const k = smooth(clamp(amount, 0, 1));
  if (k <= 0) return;
  const sg = side === 'L' ? 1 : -1;
  cam.trauma = Math.min(1, cam.trauma + 0.92 * k);
  cam.pitch.kick(-(2.05 * k) * D2R);
  cam.yaw.kick(sg * (0.90 * k) * D2R);
  cam.roll.kick(-sg * (1.75 * k) * D2R);
  cam.push.kick(-(0.016 * k));
  cam.fov.kick(-(5.0 * k));
  // 순간 반동이 끝난 뒤에도 몸 전체가 충격을 못 이기고 몇 번 후들거린다.
  // 연속 타격은 세기를 더하되, 반대손이 거의 동시에 닿으면 좌우 쏠림은 서로 상쇄한다.
  const old = cam.afterK, total = old + k;
  cam.afterSide = total > 0 ? clamp((cam.afterSide * old + sg * k) / total, -1, 1) : sg;
  cam.afterK = Math.min(1.25, total);
  cam.afterT = 0;
}
// 박힌 손을 뜯어낼 때 몸이 뒤로 젖혀짐
function camPull(side) {
  const sg = side === 'L' ? 1 : -1;
  cam.trauma = Math.min(1, cam.trauma + 0.32);
  cam.pitch.kick(0.55 * D2R); cam.roll.kick(sg * 0.5 * D2R); cam.push.kick(0.006); cam.fov.kick(1.2);
}
// 박힌 채로 버둥
function camTug(side) {
  cam.trauma = Math.min(1, cam.trauma + 0.1);
  cam.roll.kick((side === 'L' ? 1 : -1) * 0.2 * D2R); cam.push.kick(0.0015);
}
function camUpdate(rdt) {
  cam.trauma = Math.max(0, cam.trauma - rdt * 2.4);
  cam.afterT += rdt;
  cam.afterK *= Math.exp(-rdt / 0.14);
  if (cam.afterK < 0.002) { cam.afterK = 0; cam.afterT = 9; cam.afterSide = 0; }
  for (const s of CAM_SPRINGS) s.step(rdt);
}

// ------------------------------------------------------------------ 팔 컨트롤러
class Fist {
  constructor(arm) {
    this.arm = arm;
    this.resetMotion();
  }
  resetMotion() {
    this.state = 'idle';
    this.s = 0;              // 뻗은 정도: 0 가드 ~ 1 벽에 닿음
    this.u = 0; this.s0 = 0; this.dur = STRIKE_T; this.slow = false;
    this.prep = 0; this.prep0 = 0;
    this.queue = 0; this.autoPunch = false; this.pendingChain = null; this.hold = 0;
    this.stuckT = 0; this.stuckFor = 0; this.pinT = 0; this.spasm = 0; this.spasmT = 0; this.spasmT0 = 0.06;
    this.flinchUntil = 0;
    this.tug = 0; this.tremble = 0;
    this.lastPress = -9;
    // 누르고 있는 동안은 발사하지 않는다. 가드로 완전히 돌아온 뒤부터 실제 충전 시간을 센다.
    this.inputHeld = false; this.chargeStart = -1; this.punchCharge = 0;
    // 잔상 연타: 남은 대수, 다음 대까지 시간, 이번 대가 노리는 자리
    this.barrage = 0; this.rushing = false; this.rushT = 0; this.rushT0 = 0.026;
    this.aimOff = this.aimOff ? this.aimOff.set(0, 0, 0) : new THREE.Vector3();
    this.skillLaunch = null;
    // 맞은 순간의 느낌 — 실제 시간으로 흐름(히트스톱 동안에도 떨림·눌림이 보이게)
    this.impT = 9; this.impA = 0; this.impDir = new THREE.Vector3(1, 0, 0); this.jit = new THREE.Vector3(); this._jf = false;
    this.comp = 0; this.compT = 0; this.push = 0.009; this.squashK = 1;
    this.ripA = 0; this.ripZ = 0.016;
    this.flick = 0; this.flickV = 0;     // 손목 튕김 스프링(라디안)
    this.reachS = null; this.shiftS = null;   // 다음 프레임에 지금 값으로 바로 맞춤
  }
  // 타격면 거리·가드에서 내미는 거리를 실제 시간으로 부드럽게 따라감
  follow(rdt) {
    const r = this.arm.reach(), sh = this.arm.restShift();
    if (this.reachS === null) { this.reachS = r; this.shiftS = sh; return; }
    const k = 1 - Math.exp(-Math.max(0, rdt) / 0.06);
    this.reachS += (r - this.reachS) * k;
    this.shiftS += (sh - this.shiftS) * k;
  }
  press(now) {
    const st = this.state;
    if (mode !== 'play' || !round || round.ended) return;
    if (!this.arm.canPunch()) { this.flickV += 1.6; sfx.play('stumpTwitch', 0.2); return; }
    if (st === 'stuck') { this.queue = 1; return; }
    if (st === 'pinned') { onTug(this, now); return; }
    // 연타 입력은 한 번 예약하되, 주먹이 가드까지 완전히 돌아온 뒤에만 다시 내지른다.
    if (st === 'idle') {
      if (now < this.flinchUntil) { this.queue = 1; return; }
      this.queue = 0;
      this.autoPunch = false;
      this.startPunch(now);
    } else this.queue = Math.min(1, this.queue + 1);
  }
  beginHold(now, realNow) {
    const st = this.state;
    if (mode !== 'play' || !round || round.ended || this.inputHeld) return false;
    if (!this.arm.canPunch()) { this.flickV += 1.6; sfx.play('stumpTwitch', 0.2); return false; }
    // 마지막 가시벽만 눌러 뜯어낸다. 못·냉동 벽은 자동 회수 뒤 다음 입력을 이어받는다.
    if (st === 'pinned') { onTug(this, now); return false; }
    this.inputHeld = true;
    this.chargeStart = -1;
    this.queue = 0;
    if (st === 'idle' && now >= this.flinchUntil) this.chargeStart = realNow;
    return true;
  }
  endHold(now, realNow, cancel = false) {
    if (!this.inputHeld) return;
    const started = this.chargeStart;
    this.inputHeld = false;
    this.chargeStart = -1;
    if (cancel || mode !== 'play' || !round || round.ended) { skillFx?.chargeCancel(this.arm.side); return; }
    if (!this.arm.canPunch()) { skillFx?.chargeCancel(this.arm.side); this.flickV += 1.6; sfx.play('stumpTwitch', 0.2); return; }
    // 가드에서 충전 중이었다면 손을 뗀 순간 발사. 짧은 터치는 기존 일반타와 같다.
    if (started >= 0 && this.state === 'idle' && now >= this.flinchUntil) {
      const held = Math.max(0, realNow - started);
      const charge = held <= CHARGE_START ? 0 : clamp((held - CHARGE_START) / (CHARGE_FULL - CHARGE_START), 0, 1);
      this.startPunch(now, smooth(charge), held);
      return;
    }
    // 회수 중에 눌렀다가 가드로 돌아오기 전에 뗐으면 기존처럼 일반타 한 번만 예약한다.
    this.press(now);
  }
  cancelHold() {
    this.inputHeld = false;
    this.chargeStart = -1;
    skillFx?.chargeCancel(this.arm.side);
  }
  startPunch(now, charge = 0, held = 0) {
    // 누르는 동안 이미 당긴 만큼 이어받는다. 짧은 탭도 준비 자세를 건너뛰지 않는다.
    const ordinary = !this.autoPunch && charge <= 0 && this.s < 0.15;
    if (ordinary && held < PULL_T) {
      this.state = 'windup'; this.s0 = this.s; this.u = 0;
      this.dur = PULL_T - Math.max(0, held);
      this.prep0 = this.prep = smooth(clamp(held / PULL_T, 0, 1));
      this.punchCharge = 0; this.skillLaunch = null;
      return;
    }
    this.launchPunch(now, charge, this.autoPunch ? 0 : 1);
  }
  launchPunch(now, charge = 0, prep = 0) {
    this.state = 'out';
    this.s0 = this.s; this.u = 0;
    this.punchCharge = this.autoPunch ? 0 : clamp(charge, 0, 1);
    this.prep = prep;
    // 덜 돌아온 데서 다시 치면 거리가 짧은 만큼 빨리 닿음
    this.dur = (this.autoPunch ? 0.07 : this.punchCharge > 0 ? STRIKE_T : TAP_STRIKE_T) * (0.45 + 0.55 * clamp(1 - this.s0, 0, 1.1)) / this.speed();
    if (this.rushing) this.dur = 0.036;
    this.skillLaunch = null;
    if (this.punchCharge > 0 && skillFx) {
      const sk = skillFx.skill;
      this.skillLaunch = sk.id;
      // 회오리는 팔이 한 바퀴 비틀리며 나가는 게 보이도록 조금 늦게 닿음
      if (sk.id === 'twist') this.dur *= 1.7;
      skillFx.launch(this.arm.side, this.punchCharge, this);
    }
    this.lastPress = now;
    registerPunch(this, now);
    sfx.whoosh(this.arm.side, this.dur, this.autoPunch ? (this.rushing ? 0.12 : 0.18) : 0.3 + this.punchCharge * 0.28);
  }
  goBack(dur, slow = false) { this.state = 'back'; this.s0 = this.s; this.u = 0; this.dur = dur; this.slow = slow; }
  get t() { return clamp(this.s, 0, 1); }
  speed() {
    let s = 1;
    const a = this.arm;
    if (a.traps.length) s *= 1 / (1 + a.traps.length * 0.16);
    if (a.scrap && a.scrap.lumpHP > 0) s *= 0.78;
    return s;
  }
  advanceOut(dt, now) {
    this.u = Math.min(1, this.u + dt / this.dur);
    this.s = this.s0 + (1 - this.s0) * strikeCurve(this.u);
    if (this.u >= 1) { this.s = 1; this.state = 'hit'; this.hold = HOLD_T; onImpact(this, now); }
  }
  update(dt, now, rdt = dt) {
    switch (this.state) {
      case 'windup': {
        // 당김은 실제 시간으로 흘러, 반대손의 히트스톱 중에도 누른 손이 즉시 반응한다.
        const left = (1 - this.u) * this.dur;
        this.u = Math.min(1, this.u + rdt / this.dur);
        const k = smooth(this.u);
        this.prep = this.prep0 + (1 - this.prep0) * k;
        this.s = this.s0 * (1 - k);
        if (rdt >= left) {
          this.s = 0;
          this.launchPunch(now, 0, 1);
          // 낮은 프레임에서도 당김 끝에 빈 프레임을 끼우지 않는다.
          this.advanceOut(Math.max(0, rdt - left) * (rdt > 0 ? dt / rdt : 0), now);
        }
        break;
      }
      case 'out': {
        this.advanceOut(dt, now);
        break;
      }
      case 'hit': {
        this.hold -= dt;
        if (this.hold <= 0 && this.state === 'hit') {
          // 남은 시간만큼 바로 튕겨 나감(벽에 한 프레임 더 붙어 있지 않게)
          const over = -this.hold;
          this.goBack(BACK_T);
          this.u = Math.min(1, over / this.dur); this.s = this.s0 * (1 - reboundCurve(this.u));
        }
        break;
      }
      case 'stuck': {
        // 접촉감은 잠깐 남기고 자동으로 뜯겨 나온다. 히트스톱·슬로모션이 대기를 늘리지 않는다.
        this.stuckT += rdt;
        if (this.stuckT >= this.stuckFor) release(this, now, true);
        break;
      }
      case 'pinned': break; // 마지막 가시벽: 같은 쪽을 눌러야 빠진다.
      case 'spasm': {
        // 감전: 살짝 튕겨 나왔다가 혼자 다시 꽂힘
        this.spasmT -= dt;
        const k = clamp(1 - Math.max(0, this.spasmT) / this.spasmT0, 0, 1);
        this.s = 1 - (this.spasm > 0 ? 0.45 : 0.2) * smooth(k);
        if (this.spasmT <= 0) {
          if (this.spasm > 0) { this.spasm--; this.autoPunch = true; this.startPunch(now); }
          else this.goBack(BACK_T);
        }
        break;
      }
      case 'rush': {
        // 잔상 연타: 반쯤만 빠졌다가 다른 자리로 다시 꽂힘
        this.rushT -= dt;
        const k = clamp(1 - Math.max(0, this.rushT) / this.rushT0, 0, 1);
        this.s = 1 - 0.5 * smooth(k);
        if (this.rushT <= 0) {
          if (this.barrage > 0 && this.arm.canPunch() && round && !round.ended) {
            this.barrage--;
            { const ang = Math.random() * TAU, r = rnd(0.03, 0.07); this.aimOff.set(Math.cos(ang) * r, Math.sin(ang) * r * 0.8 + 0.008, 0); }
            this.autoPunch = true;
            this.startPunch(now);
          } else { this.rushing = false; this.barrage = 0; this.aimOff.set(0, 0, 0); this.goBack(BACK_T); }
        }
        break;
      }
      case 'back': {
        this.u = Math.min(1, this.u + dt / this.dur);
        this.s = this.s0 * (1 - (this.slow ? smooth(this.u) : reboundCurve(this.u)));
        if (this.u >= 1) {
          this.s = 0; this.state = 'idle'; this.slow = false; this.autoPunch = false;
          if (this.inputHeld && now >= this.flinchUntil) this.chargeStart = realSeconds();
          else if (this.queue > 0 && now >= this.flinchUntil) { this.queue--; this.startPunch(now); }
        }
        break;
      }
      case 'idle': {
        if (this.inputHeld && this.chargeStart < 0 && now >= this.flinchUntil) this.chargeStart = realSeconds();
        else if (!this.inputHeld && this.queue > 0 && now >= this.flinchUntil) { this.queue--; this.autoPunch = false; this.startPunch(now); }
        break;
      }
    }
    // 손목 튕김 스프링(시뮬레이션 시간: 멈춤 동안 그대로 있다가 풀리며 튐)
    const k = 560, c = 2 * 0.48 * Math.sqrt(k);
    this.flickV += (-k * this.flick - c * this.flickV) * dt; this.flick += this.flickV * dt;
    this.tug = Math.max(0, this.tug - dt * 6);
  }
  // 벽에 꽂힌 순간의 느낌 설정 (hs: 이번 멈춤 길이)
  hitFeel(feel, react, a, hs) {
    const who = hitter(a);
    const P = poses(a.side, a);
    this.impT = 0;
    tmpV.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5);
    tmpV.addScaledVector(P.D1, -tmpV.dot(P.D1));
    if (tmpV.lengthSq() < 1e-8) tmpV.set(1, 0, 0);
    this.impDir.copy(tmpV.normalize());
    this.impA = 0.0065 * feel * (who === 'scrap' ? 1.3 : 1);
    // 살 주먹은 손이 납작해지는 만큼 팔이 더 들어감(앞면은 벽에 붙은 채). 손등뼈가 부러질수록 더 깊이 우그러짐
    this.push = who === 'hand' ? Math.max(0, a.reach()) * a.squashZ() + 0.0008 : who === 'scrap' ? 0.0025 : 0.004;
    this.squashK = who === 'hand' ? 1 : 0;
    this.compT = hs + 0.03;
    this.ripA = (who === 'hand' ? 1 : 0.75) * Math.min(1.5, feel);
    this.ripZ = Math.min(a.crushZ, 0.016) - (who === 'hand' && a.crushZ > 0.02 ? 0 : 0.004);
    if (!react.stick) this.flickV -= 1.5 + 0.9 * feel;
  }
  // 실제 시간으로 흐르는 부분: 눌림, 떨림
  feel(rdt) {
    this.impT += rdt;
    const want = (this.state === 'hit' || (this.impT < this.compT && this.state !== 'back' && this.state !== 'out')) ? 1 : 0;
    this.comp += (want - this.comp) * Math.min(1, rdt / (want ? 0.01 : 0.03));
    // 떨림: 프레임마다 방향을 뒤집으며 부르르, 금방 잦아듦
    const e = this.impT < 0.3 ? Math.exp(-this.impT / 0.06) : 0;
    if (e > 0.002) { this._jf = !this._jf; this.jit.copy(this.impDir).multiplyScalar((this._jf ? 1 : -1) * this.impA * e * (0.7 + 0.3 * Math.random())); }
    else this.jit.set(0, 0, 0);
  }
  pose(out) {
    const P = poses(this.arm.side, this.arm);
    const s = this.s, sc = clamp(s, 0, 1);
    out.position.lerpVectors(P.p0, P.p1, s);
    // 휘두르는 호
    out.position.y += Math.sin(sc * Math.PI) * 0.018;
    out.quaternion.slerpQuaternions(P.q0, P.q1, sc);
    // 누르는 순간의 당김·짧은 탭 준비·모아치기 발사에 같은 자세를 써서 손을 뗄 때 튀지 않게 한다.
    const holding = this.inputHeld && this.chargeStart >= 0 && this.state === 'idle';
    const winding = this.state === 'windup';
    if (holding || winding || (this.state === 'out' && this.prep > 0)) {
      const launching = this.state === 'out';
      const held = holding ? Math.max(0, realSeconds() - this.chargeStart) : 0;
      const prep = holding ? smooth(clamp(held / PULL_T, 0, 1)) : this.prep;
      const charge = launching ? this.punchCharge : holding ? smooth(clamp((held - CHARGE_START) / (CHARGE_FULL - CHARGE_START), 0, 1)) : 0;
      // 실제 전진 거리와 함께 당김을 풀어, 당긴 자리에서 벽까지 한 번에 곧게 뻗는다.
      const launchFade = launching ? 1 - sc : 1;
      const pull = (prep * PULL_DEPTH + charge * 0.020) * launchFade;
      const sg = this.arm.side === 'L' ? -1 : 1;
      // 팔의 중립 방향을 거꾸로 따라 당긴다. 안쪽으로 옮기거나 손목을 축으로 팔 전체를 꺾지 않는다.
      out.position.addScaledVector(P.D0, -pull);
      const sk = skillFx ? skillFx.skill.id : 'shock';
      // 힘을 억지로 붙들고 있는 느낌: 완충에 가까울수록 팔 전체와 손목이 함께 떨린다.
      // 발사 중에는 곧게 뻗는 선이 흐려지지 않게 즉시 끈다.
      const tremK = sk === 'barrage' ? 2.7 : sk === 'final' ? 2.4 : sk === 'sonic' ? 1.8 : 1.4;
      const trem = !holding ? 0 : prep * 0.0004 + charge * charge * 0.0021 * tremK;
      out.position.x += Math.sin(rtime * (sk === 'barrage' ? 97 : 53) + (sg < 0 ? 0 : 2.1)) * trem;
      out.position.y += Math.sin(rtime * (sk === 'barrage' ? 89 : 47) + 0.8) * trem * 0.7;
      out.position.z += Math.sin(rtime * 71 + (sg < 0 ? 1.4 : 3.5)) * trem * 0.55;
      if (!launching && charge > 0.02) {
        const wrist = charge * charge * 0.009 * tremK;
        tmpQ.setFromAxisAngle(AX_X, Math.sin(rtime * 61 + 0.5) * wrist); out.quaternion.multiply(tmpQ);
        tmpQ.setFromAxisAngle(AX_Z, Math.sin(rtime * 73 + (sg < 0 ? 0 : 1.7)) * wrist * 0.65); out.quaternion.multiply(tmpQ);
      }
      // 회오리: 모으는 동안 팔을 반대로 감았다가, 내지를 때 한 바퀴 비틀며 나감
      if (sk === 'twist' && charge > 0) {
        const W = 1.15;
        const ang = launching ? -W * this.punchCharge + (TAU + W * this.punchCharge) * smooth(this.u) : -W * charge;
        tmpQ.setFromAxisAngle(AX_Z, ang * (sg < 0 ? 1 : -1)); out.quaternion.multiply(tmpQ);
      }
    }
    // 손목 튕김: 맞고 나서 주먹이 들리며 팔이 휨
    if (this.flick) { tmpQ.setFromAxisAngle(AX_X, this.flick); out.quaternion.multiply(tmpQ); }
    // 눌림 + 충격 떨림
    out.position.addScaledVector(P.D1, this.comp * this.push);
    out.position.add(this.jit);
    // 당기기·버둥
    out.position.addScaledVector(P.D1, -this.tug * 0.02);
    if (this.state === 'pinned') out.position.addScaledVector(P.D1, -0.004 * Math.sin(time * 60) * this.tug);
    // 겁나서 떨림
    const tr = this.tremble * (0.0012 + this.arm.I * 0.002);
    out.position.x += Math.sin(time * 37 + (this.arm.side === 'L' ? 0 : 2)) * tr;
    out.position.y += Math.sin(time * 41.3 + 1) * tr;
    // 숨 쉬는 듯한 미세한 움직임
    out.position.y += Math.sin(time * 1.7 + (this.arm.side === 'L' ? 0 : 1.3)) * 0.0025 * (1 - sc);
  }
}

// ------------------------------------------------------------------ 세 대 연타 판정
// 실제 시간으로 잼(멈춤·슬로모션에 휘둘리지 않게)
let chain = [];
function registerPunch(fist, now) {
  if (fist.autoPunch) return;
  chain.push({ side: fist.arm.side, t: rtime, units: 0, fist });
  if (chain.length > 3) chain.shift();
  fist.pendingChain = chain[chain.length - 1];
  if (chain.length === 3) {
    const [a, b, c] = chain;
    const alt = a.side !== b.side && b.side !== c.side;
    const fast = (b.t - a.t) < TKD_GAP && (c.t - b.t) < TKD_GAP;
    if (alt && fast) {
      round.tkd++;
      const group = { links: chain.slice(), paid: false };
      for (const l of group.links) l.group = group;
      payTkd(group);
      chain = [];
    }
  }
}

// 세 대가 다 맞고 나면 그 세 대 참을성의 6%를 더
function payTkd(group) {
  if (group.paid || !group.links.every((l) => l.done)) return;
  group.paid = true;
  let sum = 0; for (const l of group.links) sum += l.units;
  addEndure(sum * TKD_BONUS, true);
}

// ------------------------------------------------------------------ 타격
function onImpact(fist, now) {
  if (mode !== 'play' || !round || round.ended) { fist.punchCharge = 0; fist.goBack(BACK_T); return; }
  const a = fist.arm;
  if (wall.def.paper) { paperImpact(fist, a); return; }
  const chargeK = fist.autoPunch ? 0 : clamp(fist.punchCharge || 0, 0, 1);
  const chargeHit = smooth(chargeK);
  // 아주 짧은 실수 홀드는 일반타처럼 보이고 들린다. 의미 있게 모은 구간부터 전용 연출을 서서히 연다.
  const powerFxK = smooth(clamp((chargeK - 0.10) / 0.90, 0, 1));
  const res = { flesh: 0, scrap: 0, ev: [], point: null, finger: -1 };
  const W = wall.def;
  const skill = skillFx ? skillFx.skill : SKILLS[0];
  const full = chargeK >= 0.98;
  const P = poses(a.side, a);
  // 벽 고유 반응 먼저 (걸림·경련 등)
  fx.lastContact = P.contact.clone();
  const react = wall.impact(fist, a, P.contact) || {};
  // 피해량(벽마다 pace로 판 길이를 맞춤)
  const striker = hitter(a);
  // 부서지는 바로 그 타격도 접촉 당시 재질로 울린다. 남은 팔뚝도 원래 장착물 재질을 따른다.
  const scrapKind = a.scrapObj?.kind || 'base';
  const base = W.dmg * DAMAGE_PACE * W.pace * rnd(0.8, 1.2) * (react.dmgMul || 1);
  let left = base;
  if (a.scrap && (a.scrap.lumpHP > 0 || a.scrap.pipeHP > 0)) {
    // 모아치기는 벽의 종류와 무관하게 충격이 손으로 되돌아온다. 고철은 완충 약 세 번에 붕괴한다.
    const sd = W.scrapDmg * DAMAGE_PACE * W.space * rnd(0.8, 1.25) * (react.dmgMul || 1) + CHARGE_SCRAP * chargeHit;
    a.damageScrap(sd, res);
    scrapBreakFx(a, res, P.contact);
    // 연결부 살도 다침(철사가 파고듦)
    a.damageFlesh(base * 0.12 + CHARGE_JOINT * chargeHit, W.kind, res);
    a.addWound(new THREE.Vector3(rnd(-0.01, 0.01), rnd(-0.004, 0.012), Math.min(a.cutZ, 0.006) - 0.036), 0.03, WT.WIRE, Math.min(1, 0.4 + (140 - a.scrap.lumpHP) / 170));
    a._apply();
    left = 0;
  } else {
    // 회오리: 비틀린 손목이 일찍 꺾여 처짐
    if (skill.id === 'twist' && chargeHit > 0.3 && a.I < 0.5 && !a.wristBroken) a.tWrist = Math.max(a.I + 0.012, a.tWrist - 0.08 * chargeHit);
    // 완충 세 번이면 건강한 주먹이 사라질 만큼 고정 자해량을 더한다. 벽에는 피해를 저장하지 않는다.
    // 모은 기술의 성격(화상·동상·감전…)이 내 손에 그대로 남는다.
    const kindNow = Object.assign(chargeHit > 0.02 ? skillKind(W.kind, skill, chargeHit) : Object.assign({}, W.kind), { pace: W.pace });
    a.damageFlesh(left + CHARGE_FLESH * chargeHit, kindNow, res);
  }
  // 참을성: 견딘 한 대(맨손·그루터기는 아프고, 고철은 덜 아픔) + 뼈가 부러지는 등 큰 고통
  const scrapHit = striker === 'scrap' || striker === 'pipe';
  // 모아친 한 대는 보통 주먹 몇 대 몫만큼 망가뜨렸는지로 셈(그 몫의 CHARGE_KEEP만)
  const equiv = chargeHit > 0 ? chargeHit * (scrapHit ? CHARGE_SCRAP / (W.scrapDmg * DAMAGE_PACE * W.space * 1.025) : CHARGE_FLESH / (W.dmg * DAMAGE_PACE * W.pace)) : 0;
  const units = W.mult * ((scrapHit ? E_SCRAP : E_PUNCH) * (fist.autoPunch ? E_AUTO : 1) * (1 + CHARGE_KEEP * equiv) + eventEndure(res.ev));
  if (fist.pendingChain) { const l = fist.pendingChain; l.units = units; l.done = true; fist.pendingChain = null; if (l.group) payTkd(l.group); }
  addEndure(units);
  // 연출 — power: 피·살점 양, feel: 손맛(멈춤·화면 반동·떨림)
  const power = clamp(0.4 + res.flesh * 40 + res.ev.length * 0.3, 0.3, 1.6);
  const evW = eventWeight(res.ev);
  const tier = Math.min(1, WALLS.indexOf(W) / PAIN_TOP);
  const feel = clamp(0.8 + tier * 0.25 + evW, 0.6, 1.9);
  fx.impact(a, P.contact, power, res, W, react);
  fx.impactDust(P.contact, W.id, feel, striker);
  sfx.impact(W.id, res, power, a, a.side, feel, scrapKind);
  if (powerFxK >= 0.04) {
    const scrap = striker === 'scrap' || striker === 'pipe';
    // 기본 기술(충격파)은 원래 연출, 나머지는 벽마다의 기술 연출
    if (!skillFx || skill.id === 'shock') fx.powerImpact?.(P.contact, { strength: powerFxK, scrap, side: a.side, full });
    else skillFx.impact(a.side, P.contact, powerFxK, { scrap, full, arm: a, fist });
    sfx.powerImpact?.(a.side, scrap, powerFxK, scrapKind);
  }
  // 잔상 연타: 모은 첫 대가 꽂히면 여러 대가 이어서 들어감
  if (skill.id === 'barrage' && !fist.autoPunch && chargeK >= 0.35 && !react.stick && a.canPunch()) { fist.rushing = true; fist.barrage = 4 + Math.round(5 * chargeK); }
  else if (fist.rushing && fist.autoPunch && skillFx) skillFx.barrageHit(a.side, P.contact, fist.barrage === 0);
  for (const e of res.ev) handleEvent(a, e, P.contact);
  dropCrushed(a);
  a.kick(power);
  // 멈춤: 연타 중엔 짧게, 뼈가 부러지거나 떨어져 나가면 길게
  const pacedHs = (react.stick ? 0.045 : 0.052 + tier * 0.014) / (1 + 0.35 * rush) + Math.min(0.09, evW * 0.12);
  // 난타 중에도 벽에 닿은 프레임은 읽히게 하되, 입력 리듬을 막을 만큼 길게 멈추지는 않는다.
  const normalHs = Math.max(0.034, pacedHs);
  let hs = Math.max(normalHs, 0.034 + powerFxK * 0.056);
  if (fist.rushing && fist.autoPunch) hs = 0.022;
  if (skill.id === 'final' && full) hs = Math.max(hs, 0.13);
  hitstop = Math.max(hitstop, hs);
  fist.hitFeel(feel + chargeHit * 0.55, react, a, hs);
  camKick(a.side, feel, evW);
  if (powerFxK >= 0.04) camPowerKick(a.side, powerFxK);
  rush = Math.min(6, rush + 1);
  vibrate(chargeK > 0.85 ? [45, 35, 70] : res.ev.length ? [30, 25, 30] : Math.round(16 + feel * 10));
  round.punches++;
  // 걸림 상태
  if (fist.rushing && !react.stick) {
    if (fist.barrage > 0) { fist.state = 'rush'; fist.rushT = fist.rushT0 = 0.026; }
    else { fist.rushing = false; fist.aimOff.set(0, 0, 0); fist.state = 'spasm'; fist.spasm = 0; fist.spasmT = fist.spasmT0 = 0.05; }
  }
  else if (react.stick === 'stuck') { fist.state = 'stuck'; fist.stuckT = 0; fist.stuckFor = react.releaseAfter || 0.28; }
  else if (react.stick === 'pinned') { fist.state = 'pinned'; fist.pinT = react.pin || 2; showHint('pinned'); }
  else if (react.spasm && !fist.autoPunch) { fist.state = 'spasm'; fist.spasm = react.spasm; fist.spasmT = fist.spasmT0 = 0.06; }
  else if (fist.autoPunch && fist.spasm > 0) { fist.state = 'spasm'; fist.spasmT = fist.spasmT0 = 0.07; }
  else if (fist.autoPunch) { fist.state = 'spasm'; fist.spasmT = fist.spasmT0 = 0.05; }
  if (react.flinch) fist.flinchUntil = now + react.flinch;
  fist.punchCharge = 0;
  checkRoundEnd();
}

// A4 용지: 아무 저항 없이 뚫고 지나감 — 손은 안 다치고, 참을성도 쌓이지 않고, 몸만 살짝 앞으로 쏠림
function paperImpact(fist, a) {
  const P = poses(a.side, a);
  fx.lastContact = P.contact.clone();
  // 종이 면을 지나는 순간을 놓쳤으면(아주 느린 기기) 여기서 찢음
  if (wall.state === 'intact') wall.tear(P.contact.x, P.contact.y, a.side, !!(a.scrap && a.scrap.lumpHP > 0));
  skillFx?.impact(a.side, P.contact, 0, {});   // 모으던 상태만 정리
  if (fist.pendingChain) { const l = fist.pendingChain; l.units = 0; l.done = true; fist.pendingChain = null; if (l.group) payTkd(l.group); }
  fist.rushing = false; fist.barrage = 0; fist.aimOff.set(0, 0, 0);
  fist.punchCharge = 0;
  fist.hold = 0.03;
  fist.flickV -= 0.5;
  cam.push.kick(-0.0032); cam.pitch.kick(-0.22 * D2R);
  round.punches++;
  vibrate(8);
}

// A4를 처음 찢음 = 끝. 찢긴 종이가 흔들리는 걸 잠깐 보여 준 뒤 끝 화면
let endingTimer = 0;
function onPaperTorn() {
  if (G.cleared || mode !== 'play' || !round || round.ended) return;
  G.cleared = true;
  round.ended = true; round.endT = time;
  G.stats.rounds++;
  cancelAllInputs();
  for (const f of Object.values(fists)) { f.queue = 0; f.autoPunch = false; f.pendingChain = null; f.spasm = 0; f.barrage = 0; f.rushing = false; f.aimOff.set(0, 0, 0); }
  chain = [];
  for (const s of ['L', 'R']) G.arms[s] = armSnapshot(arms[s]);
  fx.persist();
  save();
  clearTimeout(endingTimer);
  endingTimer = setTimeout(showEnding, 2700);
}
function showEnding() {
  if (mode !== 'play' || !round || !round.ended) return;
  mode = 'ending';
  document.body.classList.remove('playing');
  cancelAllInputs();
  skillFx?.clear();
  ui.hud(false);
  ui.showEnding();
}
// 다 끝난 뒤에는 판이 끝나지 않아 팔 상태를 수시로 저장
function saveFree() {
  if (!G.cleared) return;
  for (const s of ['L', 'R']) G.arms[s] = armSnapshot(arms[s]);
  fx.persist();
  save();
}

// mfract: 손등뼈 골절(너클이 꺼짐), fract: 손가락뼈 골절, open: 뼈가 살을 뚫고 나옴, nail: 손톱이 깨짐
// crush: 앞면이 더 짓이겨짐, finger: 손가락이 짓이겨져 뭉개짐, hand: 손목 위가 다 없어짐, stump: 팔뚝 끝이 짓이겨짐
const EV_ENDURE = { mfract: 9, fract: 7, open: 12, nail: 6, finger: 12, wrist: 18, hand: 30, crush: 0, stump: 1.5, lumpGone: 45, pipeGone: 10 };
const EV_WEIGHT = { mfract: 0.42, fract: 0.3, open: 0.35, nail: 0.1, finger: 0.38, wrist: 0.45, hand: 0.7, crush: 0.05, stump: 0.08, lumpGone: 0.3, pipeGone: 0.2 };
function eventEndure(evs) {
  let c = 0;
  for (const e of evs) c += EV_ENDURE[e.t] || 0;
  return c;
}
// 사건이 클수록 손맛을 키움
function eventWeight(evs) {
  let w = 0;
  for (const e of evs) w += EV_WEIGHT[e.t] || 0;
  return Math.min(1, w);
}

function handleEvent(a, e, contact) {
  const c = contact || fx.lastContact;
  switch (e.t) {
    case 'mfract': sfx.play('crack', 1.0, { rate: 0.8 }); sfx.play('knuckle', 0.55, { rate: 0.62 }); hitstop = Math.max(hitstop, 0.1); round.fract++; break;
    case 'fract': sfx.play('crack', 0.85); hitstop = Math.max(hitstop, 0.08); round.fract++; break;
    case 'open': {
      // 손등뼈가 살을 뚫고 튀어나옴: 우득 + 피가 위로 찍
      sfx.play('bonePop', 1.0); sfx.play('crack', 0.6, { rate: 0.9, delay: 0.01 });
      hitstop = Math.max(hitstop, 0.085);
      const sh = a.shards[a.shards.length - 1];
      if (sh) fx.spurt(sh.getWorldPosition(new THREE.Vector3()), 26);
      break;
    }
    case 'nail': sfx.play('nailRip', 0.6); round.nail++; break;
    case 'wrist': sfx.play('crack', 1.0, { rate: 0.72 }); hitstop = Math.max(hitstop, 0.1); break;
    case 'crush': if (c) fx.mash(c, 0.6); break;
    case 'finger': sfx.play('mash', 0.85); if (c) fx.mash(c, 1.1); round.finger++; break;
    case 'hand': sfx.play('mash', 1.0, { rate: 0.85 }); if (c) fx.mash(c, 2.0); round.hand++; hitstop = Math.max(hitstop, 0.12); break;
    case 'lumpGone': case 'pipeGone': round.scrapGone++; break;
  }
}
// 짓이겨진 자리에 붙어 있던 유리·쥐덫은 떨어져 나감
function dropCrushed(a) {
  for (const o of a.takeDropped()) fx.dropObject(o, a);
}

function scrapBreakFx(a, res, contact) {
  if (!a.scrap) return;
  const n = a.scrapObj ? a.scrapObj.onDamage(res.scrapHit, fx, wall, contact) : 0;
  round.scrapParts += n;
}

// 마지막 가시벽에 꿰인 팔을 한 번 눌러 뜯어내기
function onTug(fist, now) {
  const a = fist.arm;
  fist.tug = 1;
  const res = { flesh: 0, scrap: 0, ev: [], point: null };
  const W = wall.def;
  const scrapNow = !!(a.scrap && a.scrap.lumpHP > 0);
  if (scrapNow) { a.damageScrap(W.scrapDmg * 0.3 * DAMAGE_PACE * W.space, res); scrapBreakFx(a, res, fx.lastContact || poses(a.side, a).contact); } else a.damageFlesh(W.dmg * 0.35 * DAMAGE_PACE * W.pace, W.kind, res);
  addEndure(W.mult * (E_TUG * (scrapNow ? 1 / 3 : 1) + eventEndure(res.ev)));
  wall.tug(fist, a);
  sfx.play('tear', 0.55 + Math.random() * 0.2);
  for (const e of res.ev) handleEvent(a, e, null);
  dropCrushed(a);
  camTug(a.side);
  vibrate(14);
  if (fist.state === 'pinned') {
    fist.pinT = 0;
    release(fist, now, false);
  }
  checkRoundEnd();
}

function release(fist, now, auto) {
  const a = fist.arm;
  const res = { flesh: 0, scrap: 0, ev: [], point: null };
  const W = wall.def;
  const scrapNow = !!(a.scrap && a.scrap.lumpHP > 0);
  if (scrapNow) { a.damageScrap(W.scrapDmg * 0.5 * DAMAGE_PACE * W.space, res); scrapBreakFx(a, res, poses(a.side, a).contact); } else a.damageFlesh(W.dmg * 0.6 * DAMAGE_PACE * W.pace, W.kind, res);
  addEndure(W.mult * (E_RIP * (scrapNow ? 1 / 3 : 1) + eventEndure(res.ev)));
  wall.release(fist, a, poses(a.side, a).contact);
  sfx.play('rip', 0.9);
  for (const e of res.ev) handleEvent(a, e, null);
  dropCrushed(a);
  // 확 뜯겨 나옴
  fist.goBack(0.24);
  fist.flickV += 2.4;
  hitstop = Math.max(hitstop, 0.05);
  camPull(a.side);
  vibrate(30);
  checkRoundEnd();
}

// ------------------------------------------------------------------ 참을성
function addEndure(n, bonus) {
  if (!(n > 0) || !round) return;
  // 철권이 모두 닳으면 남은 목표도 끝난다. 마지막에 보너스로 뛰지 않고 소모에 맞춰 막대가 찬다.
  if (round.scrapStart && !G.cleared) {
    let total = 0, spent = 0;
    for (const side of ['L', 'R']) {
      const start = round.scrapStart[side];
      total += start;
      spent += Math.max(0, start - (arms[side].scrap?.lumpHP || 0));
    }
    if (total > 0) {
      const k = clamp(spent / total, 0, 1);
      const target = round.endureStart + Math.max(0, goal().to - round.endureStart) * k;
      n = Math.max(n, target - G.endure);
    }
  }
  G.endure += n; round.endured += n; G.stats.total += n;
  const g = goal();
  ui.endure(g, bonus);
  if (!round.full && G.endure >= g.to) round.full = true;
}
function nextWall() { return WALLS.find((w) => !G.owned.includes(w.id)) || null; }
// 지금 채우는 막대: 가장 높은 벽을 연 뒤로 다음 벽까지, 벽이 다 열린 뒤로는 새 손까지
function goal() {
  const nw = nextWall();
  const span = (nw ? OPEN_SPAN[WALLS.indexOf(nw) - 1] : HANDS_SPAN) * G.stageSpanScale;
  return { kind: nw ? 'wall' : 'hands', wall: nw, from: G.openedAt, to: G.openedAt + span, endure: G.endure };
}
// 벽에 익숙해진 정도(0 갓 연 벽 ~ 1 넘어선 벽) — 칠수록 벽 앞에서 주먹이 덜 떨림. 새 손이 생기면 다시 떨림
function familiarity(id) {
  const i = WALLS.findIndex((w) => w.id === id);
  const nw = nextWall();
  const top = nw ? WALLS.indexOf(nw) - 1 : WALLS.length - 1;
  if (i < top) return 1;
  const g = goal();
  return clamp((G.endure - g.from) / (g.to - g.from), 0, 1);
}
// 양손이 새로 생김(새 벽이 열릴 때·벽이 다 열린 뒤 참을성이 찰 때)
function freshHands() {
  for (const s of ['L', 'R']) {
    const a = arms[s];
    a.reset();
    if (a.scrapObj) a.scrapObj.dispose();
    a.scrapObj = null;
    resetArmMotion(s);
    G.arms[s] = { I: 0 };
  }
}

// 해금 후 재방문·이어하기에도 종이에는 항상 온전한 맨주먹만 사용한다.
function ensurePaperHands() {
  if (G.wall !== 'paper') return false;
  if (!['L', 'R'].some((s) => arms[s].I > 0 || arms[s].scrapObj || arms[s].scrap)) return false;
  freshHands();
  return true;
}

// ------------------------------------------------------------------ 판
function resetArmMotion(side) {
  const f = fists[side], a = arms[side];
  f.resetMotion();
  f.pose(_pos);
  a.root.position.copy(_pos.position); a.root.quaternion.copy(_pos.quaternion);
  a.squash = 0; a.U.uImp.value.set(9, 0, 0.016);
  a._pp = null; a._vp = null; a._acc.set(0, 0, 0);
  a.update(0, time);
}

function blankRound() {
  return { punches: 0, endured: 0, fract: 0, nail: 0, finger: 0, hand: 0, scrapGone: 0, scrapParts: 0, tkd: 0, ended: false, endT: 0, full: false, opened: null, fresh: false };
}
function newRound() {
  cancelAllInputs();
  round = blankRound();
  round.endureStart = G.endure;
  round.scrapStart = Object.fromEntries(['L', 'R'].map((s) => [s, Math.max(0, arms[s].scrap?.lumpHP || 0)]));
  chain = [];
  for (const s of ['L', 'R']) resetArmMotion(s);
  hitstop = 0; rush = 0;
  cam.trauma = 0; cam.charge = 0; cam.chargeSide = 0;
  cam.afterK = 0; cam.afterT = 9; cam.afterSide = 0;
  for (const s of CAM_SPRINGS) s.reset();
  skillFx?.clear();
}

function checkRoundEnd() {
  if (!round || round.ended) return;
  const L = arms.L, R = arms.R;
  // 다 끝난 뒤엔 판이 끝나지 않음 — 손은 위 '손 바꾸기'에서 마음대로
  if (G.cleared) { if (!L.hasFist() && !R.hasFist()) showHint('freeHands'); return; }
  if (L.needsScrap() && R.needsScrap()) {
    round.ended = true; round.endT = time;
    cancelAllInputs();
    // 판이 끝나면 남은 입력·감전 연타를 멈추고 팔만 가드로 돌아옴.
    for (const f of Object.values(fists)) {
      f.queue = 0; f.autoPunch = false; f.pendingChain = null; f.spasm = 0;
      f.barrage = 0; f.rushing = false; f.aimOff.set(0, 0, 0);
      if (f.state !== 'idle' && f.state !== 'back') f.goBack(BACK_T);
    }
    chain = [];
    setTimeout(() => endRound(), 1500);
  }
}

function endRound() {
  if (mode !== 'play') return;
  cancelAllInputs();
  mode = 'shop';
  document.body.classList.remove('playing');
  skillFx?.clear();
  fx.persist();
  sfx.play('end', 0.5);
  G.stats.rounds++;
  // 팔 상태 저장
  for (const s of ['L', 'R']) G.arms[s] = armSnapshot(arms[s]);
  // 참을성이 찼으면 다음 벽이 열리고 양손이 새로 생김. 벽이 다 열린 뒤로는 새 손만
  const g = goal();
  if (G.endure >= g.to) {
    if (g.kind === 'wall') {
      G.owned.push(g.wall.id);
      setWall(g.wall.id);
      round.opened = g.wall.id;
    }
    // A4도 다른 벽처럼 새 맨손으로 마주함(철권 장착 없음)
    freshHands();
    round.fresh = true;
    setTimeout(() => sfx.play('restore', 0.8), 380);
    G.stageSpanScale = 1;
    G.openedAt = G.endure;   // 새 벽(새 손)부터 막대를 다시 채움
  }
  save();
  ui.showShop(round);
}

function armSnapshot(a) {
  const s = { I: +a.I.toFixed(4) };
  if (a.scrap && (a.scrap.lumpHP > 0 || a.scrap.pipeHP > 0)) s.scrap = {
    lump: a.scrap.lumpHP, pipe: a.scrap.pipeHP, seed: a.scrapSeed || 1, kind: a.scrapObj?.kind || 'base',
  };
  return s;
}

// ------------------------------------------------------------------ 벽
function setWall(id) {
  const def = WALLS.find((w) => w.id === id) || WALLS[0];
  id = def.id;
  skillFx?.clear();
  if (wall) { fx.clearPowerImpact?.(); fx.persist(); wall.dispose(); }
  wall = createWall(id, { scene, renderer, fx, sfx, G, WALL_D, anat: ANAT, fists, lightPool, view: bakeView, contactOf: (s) => poses(s, arms[s]).contact });
  G.wall = id;
  if (id === 'paper' && arms.L && arms.R) ensurePaperHands();
  if (wall.def.paper) { wall.onTear = onPaperTorn; wall.autoRenew = !!G.cleared; }
  fx.bindWall(wall);
  // 모아치기 기술은 지금 벽을 따라감
  skillFx?.setSkill(SKILL_OF[id]);
  // 새 벽 재질은 미리(가능하면 백그라운드로) 컴파일
  try { if (renderer.compileAsync) renderer.compileAsync(wall.group, camera, scene).catch(() => {}); } catch (e) {}
  sfx.ambience(id);
  if (ui) ui.hud(mode === 'play');
}
// 벽 무늬를 구울 때 맞출 화면
function bakeView() { return { fov: baseFov, aspect: camera.aspect, h: canvas.height, touch: TOUCH }; }

// ------------------------------------------------------------------ 입력
const fists = {};
const KEY_SIDE = new Map([
  ['KeyF', 'L'], ['KeyA', 'L'], ['ArrowLeft', 'L'], ['KeyD', 'L'], ['KeyS', 'L'],
  ['KeyJ', 'R'], ['KeyL', 'R'], ['ArrowRight', 'R'], ['KeyK', 'R'], ['Semicolon', 'R'],
]);
const inputOwner = { L: null, R: null };
const pointerInputs = new Map();
const mouseInputs = new Map();
const keyInputs = new Map();

function beginSideHold(side, token) {
  sfx.unlock();
  if (mode !== 'play' || !fists[side] || inputOwner[side] !== null) return false;
  if (!fists[side].beginHold(time, realSeconds())) return false;
  inputOwner[side] = token;
  return true;
}
function finishSideHold(side, token, cancel = false) {
  if (!side || inputOwner[side] !== token || !fists[side]) return;
  inputOwner[side] = null;
  fists[side].endHold(time, realSeconds(), cancel);
}
function cancelAllInputs() {
  for (const side of ['L', 'R']) {
    if (fists[side]) fists[side].cancelHold();
    inputOwner[side] = null;
  }
  pointerInputs.clear();
  mouseInputs.clear();
  keyInputs.clear();
}

// 디버그 자동 테스트는 기존 즉시 타격을 그대로 쓴다.
function pressSide(side) {
  sfx.unlock();
  if (mode === 'play') fists[side].press(time);
}
const languageDialog = document.getElementById('languageDialog');
document.getElementById('languageButton').addEventListener('click', cancelAllInputs);
window.addEventListener('keydown', (e) => {
  if (languageDialog.open || e.target?.matches?.('select')) return;
  const side = KEY_SIDE.get(e.code);
  if (!side) return;
  e.preventDefault();
  if (e.repeat || keyInputs.has(e.code)) return;
  const token = 'key:' + e.code;
  if (beginSideHold(side, token)) keyInputs.set(e.code, side);
});
window.addEventListener('keyup', (e) => {
  const side = keyInputs.get(e.code);
  if (!side) return;
  e.preventDefault();
  keyInputs.delete(e.code);
  finishSideHold(side, 'key:' + e.code, false);
});

// 터치·펜은 누른 화면의 좌우를 각각 독립적으로 잡는다.
canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse') return;
  const side = e.clientX < innerWidth / 2 ? 'L' : 'R';
  e.preventDefault();
  const token = `pointer:${e.pointerId}`;
  if (!beginSideHold(side, token)) return;
  pointerInputs.set(token, side);
  try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
}, { passive: false });
function finishPointer(e, cancel) {
  const token = `pointer:${e.pointerId}`;
  const side = pointerInputs.get(token);
  if (!side) return;
  pointerInputs.delete(token);
  finishSideHold(side, token, cancel);
}
canvas.addEventListener('pointerup', (e) => { e.preventDefault(); finishPointer(e, false); }, { passive: false });
canvas.addEventListener('pointercancel', (e) => finishPointer(e, true));
canvas.addEventListener('lostpointercapture', (e) => finishPointer(e, true));

// Pointer Events는 마우스의 첫 버튼 down/마지막 버튼 up만 보장한다.
// 양 버튼을 겹쳐 눌러 양손을 동시에 모을 수 있도록 마우스는 버튼별 이벤트로 따로 관리한다.
canvas.addEventListener('mousedown', (e) => {
  const side = e.button === 0 ? 'L' : e.button === 2 ? 'R' : null;
  if (!side) return;
  e.preventDefault();
  const token = `mouse:${e.button}`;
  if (mouseInputs.has(e.button) || !beginSideHold(side, token)) return;
  mouseInputs.set(e.button, side);
});
window.addEventListener('mouseup', (e) => {
  const side = mouseInputs.get(e.button);
  if (!side) return;
  mouseInputs.delete(e.button);
  finishSideHold(side, `mouse:${e.button}`, false);
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
// 다른 앱·탭으로 가거나 화면이 꺼지면 소리를 통째로 멈추고, 돌아오면 다시 켬
function goBackground() { cancelAllInputs(); sfx?.suspend(); if (G.cleared && mode === 'play' && fx) saveFree(); }
function comeBack() { if (!document.hidden && document.hasFocus()) sfx?.resume(); }
window.addEventListener('blur', goBackground);
window.addEventListener('focus', comeBack);
window.addEventListener('pagehide', goBackground);
window.addEventListener('pageshow', comeBack);
document.addEventListener('visibilitychange', () => { if (document.hidden) goBackground(); else comeBack(); });
document.addEventListener('freeze', goBackground);

function vibrate(p) { try { if (navigator.vibrate && G.vibrate !== false) navigator.vibrate(p); } catch (e) {} }

// ------------------------------------------------------------------ 힌트
function showHint(id) {
  if (G.seenHints[id]) return;
  G.seenHints[id] = true;
  ui.hint(id);
}

// ------------------------------------------------------------------ 크기
// 캔버스 크기를 바꾸면 브라우저가 화면 버퍼를 통째로 버리고 새로 만든다. 약한 폰은 치는 도중에 그러면 그래픽이 꺼진다.
// 그래서 한 번 잡은 캔버스는 그대로 두고, 줄여야 할 때는 왼쪽 아래 한쪽에만 그려서 화면에 꽉 차게 늘려 보여 준다.
let sub = 1;                         // 캔버스 가운데 실제로 그리는 비율
const view = { w: 1, h: 1 };         // 그 크기(점)
function applyView() {
  const W = canvas.width, H = canvas.height, asp = innerWidth / Math.max(1, innerHeight);
  // 지금 창 비율로 캔버스에 들어가는 가장 큰 칸
  let w = W, h = W / asp;
  if (Math.abs(h - H) < 2) h = H; else if (h > H) { h = H; w = H * asp; }
  view.w = w = Math.max(16, Math.min(W, Math.round(w * sub))); view.h = h = Math.max(16, Math.min(H, Math.round(h * sub)));
  const full = w === W && h === H;
  renderer.setViewport(0, 0, w, h); renderer.setScissor(0, 0, w, h); renderer.setScissorTest(!full);
  // 맨 끝 한 줄은 안 그린 자리와 섞여 보일 수 있어 화면 밖으로 뺀다
  canvas.style.transform = full ? '' : `scale(${w === W ? 1 : W / (w - 1)},${h === H ? 1 : H / (h - 1)})`;
}
function resize() {
  const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight), W = Math.floor(w * pr), H = Math.floor(h * pr);
  // 폰에서 주소창이 들락거려 세로만 조금 달라진 것이면 캔버스는 그대로 쓴다
  const same = canvas.width === W && (canvas.height === H || (TOUCH && H < canvas.height * 1.15 && H > canvas.height * 0.7));
  if (!same) renderer.setSize(W, H, false);
  applyView();
  camera.aspect = w / h;
  layout.portrait = w / h < 0.9;
  baseFov = layout.portrait ? 74 : 58;
  camera.fov = baseFov + cam.fov.x;
  camera.updateProjectionMatrix();
  camera.position.set(0, 0, 0);
  camera.lookAt(0, -0.075, -1);
  if (!lost) wall?.rebake();
}
window.addEventListener('resize', resize);

// 느린 기기면 그리는 칸을 줄인다(장과 장 사이가 가운데값으로 26ms를 넘으면)
const SLOW = 0.026, AIM = 0.019;
let gaps = [], gapSum = 0, longs = 0, tried = null, settled = false, smooths = 0;
function adapt(raw) {
  if (settled || mode !== 'play') return;
  // 어쩌다 한 번 걸린 긴 장은 빼고, 잇달아 길면 정말 느린 것이다
  if (raw > 0.12) { if (++longs < 4) return; raw = Math.min(raw, 0.4); } else longs = 0;
  gaps.push(raw); gapSum += raw;
  if (gapSum < 1.2 || gaps.length < 8) return;
  const med = gaps.sort((a, b) => a - b)[gaps.length >> 1], min = PR_MIN / pr;
  gaps = []; gapSum = 0;
  // 한동안 잘 돌면 지금 크기를 적어 둔다. 다음에는 여기서 조금 더 크게 시작한다
  if (med <= SLOW) { tried = null; if (++smooths === 8 && pr < PR_MAX) keepScreen(); return; }
  smooths = 0;
  if (tried && sub <= Math.max(min, tried.sub * 0.6) && med > tried.med * 0.9) {
    // 많이 줄였는데도 그대로면 그리는 양 탓이 아니다(절전으로 1초에 30장만 내보내는 폰 등). 되돌리고 그만둔다
    sub = tried.sub; settled = true;
  } else if (sub > min) {
    tried ||= { sub, med };
    sub = Math.max(min, Math.min(sub - 0.08, sub * Math.sqrt(AIM / med)));
  } else return;
  applyView(); keepScreen();
}
function keepScreen() { try { localStorage.setItem(SCREEN_KEY, (pr * sub / PR_MAX).toFixed(3)); } catch (e) {} }

// ------------------------------------------------------------------ 그래픽이 꺼졌다 켜질 때
let lost = false, readyAt = Infinity, seenAt = -1e9;   // readyAt: 다 불러온 때, seenAt: 다른 앱에 갔다가 돌아온 때
document.addEventListener('visibilitychange', () => { if (!document.hidden) seenAt = performance.now(); });
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();                // 이래야 브라우저가 되살려 준다
  if (!lost) {
    lost = true;
    cancelAllInputs(); sfx?.suspend();
    // 보고 있던 중에 꺼졌으면 이 기기에 버거웠던 것이다. 꺼져 있는 동안 캔버스를 줄여 두고 더 가볍게 돌아온다
    if (!document.hidden && performance.now() - seenAt > 3000 && (mode !== 'title' || readyAt === Infinity)) { pr = Math.max(PR_MIN, pr * sub * 0.75); sub = 1; keepScreen(); resize(); }
  }
  screenLost(keepRound);
});
canvas.addEventListener('webglcontextrestored', async () => {
  screenReturning();
  // GPU에만 있던 그림을 다시 만든다
  bakeEnv(); applyView(); wall?.rebake(true);
  // 재질을 다 준비한 뒤에 이어 간다
  try { await Promise.race([renderer.compileAsync(scene, camera), new Promise((ok) => setTimeout(ok, 8000))]); } catch (e) {}
  if (renderer.getContext().isContextLost()) return;   // 그사이 또 꺼졌으면 다음에 돌아올 때 마저 한다
  lost = false; last = performance.now();
  gaps = []; gapSum = 0; longs = 0; tried = null; settled = false;
  if (readyAt < Infinity) { render(); screenBack(); }
  comeBack();
});
// 지금 판을 저장하고, 페이지를 다시 열었을 때 이어 할 자리를 돌려준다
function keepRound() {
  if (mode === 'play' && round && !round.ended) {
    for (const s of ['L', 'R']) G.arms[s] = armSnapshot(arms[s]);
    fx.persist(); save();
  }
  return mode === 'play' || mode === 'shop' ? mode : null;
}

// ------------------------------------------------------------------ 루프
let last = performance.now();
const _pos = new THREE.Object3D();
let manual = false;
function frame(nowMs) {
  requestAnimationFrame(frame);
  // 제목 화면은 3D를 다 가리므로 덮인 뒤에는 그리지 않는다(시작을 누르면 actions.start가 먼저 한 장 그린다)
  if (manual || lost || languageDialog.open || (mode === 'title' && nowMs - readyAt > 1000)) { last = nowMs; return; }
  const raw = Math.max(0, (nowMs - last) / 1000);
  adapt(raw);
  last = nowMs;
  advance(Math.min(0.05, raw));
  render();
}
// 한 걸음: 멈춤(히트스톱) 동안은 세상 시간만 거의 멈추고, 화면 반동·주먹 떨림은 실제 시간으로 흐름
function advance(rdt) {
  // 대폭발 슬로모션: 세상 시간만 느려짐(화면 반동·덮개는 실제 시간)
  const ts = skillFx ? skillFx.timeScale : 1;
  let dt = rdt * ts;
  if (hitstop > 0) { const h = Math.min(hitstop, rdt); hitstop -= rdt; dt = (rdt - h + h * HS_SLOW) * ts; }
  time += dt; rtime += rdt;
  rush = Math.max(0, rush - rdt * 2.5);
  step(dt, rdt);
}

function step(dt, rdt = dt) {
  // 벽 앞에서 겁나 떨리는 정도: 처음 연 벽에선 크게, 참을성이 쌓일수록 무뎌짐
  const fear = wall ? wall.def.fear * (1 - 0.7 * familiarity(wall.def.id)) : 0;
  for (const s of ['L', 'R']) {
    const f = fists[s], A = arms[s];
    f.tremble = fear;
    if (mode === 'play') f.update(dt, time, rdt);
    f.feel(rdt);
    f.follow(rdt);
    f.pose(_pos);
    A.root.position.copy(_pos.position);
    A.root.quaternion.copy(_pos.quaternion);
    A.squash = f.comp * f.squashK;
    A.U.uImp.value.set(f.impT, f.ripA, f.ripZ);
    A.update(dt, time);
    if (A.scrapObj) A.scrapObj.update(dt, time);
  }
  // 유리: 출혈로 팔이 닳음
  if (mode === 'play' && round && !round.ended) {
    for (const s of ['L', 'R']) {
      const a = arms[s];
      if (a.bleed > 0 && a.I < 0.5) {
        const res = { flesh: 0, scrap: 0, ev: [], point: null };
        a.damageFlesh(a.bleed * dt * DAMAGE_PACE * wall.def.pace, wall.def.kind, res);
        addEndure(wall.def.mult * (E_BLEED * dt + eventEndure(res.ev)));
        for (const e of res.ev) handleEvent(a, e, null);
        dropCrushed(a);
        if (res.ev.length) checkRoundEnd();
      }
    }
  }
  if (wall) wall.update(dt, time, arms, fists);
  fx.update(dt, time, rdt);
  if (skillFx) {
    let chargeCam = 0, chargeSide = 0;
    for (const s of ['L', 'R']) {
      const f = fists[s];
      let k = 0;
      const holding = mode === 'play' && f.inputHeld && f.chargeStart >= 0 && f.state === 'idle' && now() >= f.flinchUntil;
      if (holding) k = smooth(clamp((realSeconds() - f.chargeStart - CHARGE_START) / (CHARGE_FULL - CHARGE_START), 0, 1));
      skillFx.setCharge(s, k, holding);
      chargeCam = Math.max(chargeCam, k);
      chargeSide += (s === 'L' ? -1 : 1) * k;
    }
    // 양손을 동시에 모아도 진폭은 합산하지 않는다. 방향만 서로 상쇄되어 멀미를 막는다.
    const chargeFollow = chargeCam > cam.charge ? 8 : 15;
    cam.charge += (chargeCam - cam.charge) * Math.min(1, rdt * chargeFollow);
    cam.chargeSide += (clamp(chargeSide, -1, 1) - cam.chargeSide) * Math.min(1, rdt * 12);
    skillFx.update(dt, rdt, time);
    // 중력이 터지거나 대폭발이 날 때 화면이 크게 밀림
    if (skillFx.camPunch) { const n = skillFx.camPunch; skillFx.camPunch = 0; cam.trauma = Math.min(1, cam.trauma + 0.5 * n); cam.push.kick(-0.012 * n); cam.fov.kick(-4 * n); cam.pitch.kick(-1.2 * n * D2R); }
  }
  camUpdate(rdt);
}
function now() { return time; }

let freeCam = null;   // 디버그: {p, t}
function render() {
  camera.position.set(0, 0, 0);
  camera.lookAt(0, -0.075, -1);
  // 반동(스프링) + 흔들림(trauma) — 카메라 자기 축 기준
  const a = Math.pow(cam.trauma, 1.5), t = rtime, P = cam.ph;
  const nz = (i, f1, f2) => Math.sin(t * f1 + P[i]) * 0.62 + Math.sin(t * f2 + P[i + 3]) * 0.38;
  // 충전 떨림은 장면을 흔들지 않고 카메라 자기 축만 움직인다. 그래서 벽의 지진이 아니라
  // 힘을 붙들고 있는 내 머리·몸이 떠는 시점으로 읽힌다. 후반에 급격히 강해진다.
  const ck = Math.pow(smooth(cam.charge), 1.55), cs = cam.chargeSide;
  // 접촉 여진도 카메라 로컬축에만 적용한다. 첫 충격으로 앞으로 쏠린 뒤 뒤·옆으로 튕기며 잦아든다.
  const ak = cam.afterK, at = cam.afterT, as = cam.afterSide;
  const afterX = ak * (as * 0.0014 * Math.sin(at * 44 + 0.2) + 0.00045 * Math.sin(at * 81 + 0.7));
  const afterY = ak * 0.0012 * Math.sin(at * 52 + 0.6);
  const afterZ = ak * 0.0035 * Math.sin(at * 33 + 0.15);
  const afterPitch = ak * (0.85 * Math.sin(at * 39 + 0.15) + 0.28 * Math.sin(at * 79)) * D2R;
  const afterYaw = ak * as * 0.7 * Math.sin(at * 43 + 0.1) * D2R;
  const afterRoll = ak * (as * 1.25 * Math.sin(at * 47 + 0.3) + 0.28 * Math.sin(at * 71)) * D2R;
  camera.translateX(ck * (0.00065 * nz(1, 59, 83) + cs * 0.00018 * nz(2, 43, 71)) + afterX);
  camera.translateY(ck * 0.00072 * nz(0, 53, 79) + afterY);
  camera.translateZ(cam.push.x + ck * 0.00082 * nz(2, 47, 73) + afterZ);
  camera.rotateX(cam.pitch.x + a * 1.0 * D2R * nz(0, 107, 163) + ck * 0.48 * D2R * nz(0, 47, 79) + afterPitch);
  camera.rotateY(cam.yaw.x + a * 0.75 * D2R * nz(1, 97, 151) + ck * (0.36 * nz(1, 53, 83) + cs * 0.08) * D2R + afterYaw);
  camera.rotateZ(cam.roll.x + a * 1.4 * D2R * nz(2, 113, 173) + ck * (0.72 * nz(2, 61, 89) + cs * 0.12) * D2R + afterRoll);
  const fov = baseFov + cam.fov.x - (skillFx ? skillFx.zoom * 7 : 0);
  if (Math.abs(fov - camera.fov) > 1e-4) { camera.fov = fov; camera.updateProjectionMatrix(); }
  // 입자 크기: 화면 높이(픽셀)와 시야각에 맞춤 — 세로 폰 화면(배율 2)에서 예전과 같은 크기
  PUFF_SCALE.value = view.h / (2 * Math.tan(camera.fov * D2R / 2)) / 1120;
  if (freeCam) { camera.position.copy(freeCam.p); camera.lookAt(freeCam.t); }
  renderer.clear();
  renderer.render(scene, camera);
  // 잔상 연타: 지나간 자리마다 반투명한 팔을 덧그림
  if (skillFx) skillFx.renderGhosts();
}

// ------------------------------------------------------------------ 시작
async function boot() {
  resize();
  let hadSave = load();
  if (TEST) {
    // 시험용: 저장은 그대로 두고, 벽을 다 연 채 A4 앞에서 양손 맨주먹으로 시작
    noSave = true; hadSave = true;
    G.owned = WALLS.map((w) => w.id); G.wall = 'paper'; G.cleared = false; G.openedAt = G.endure;
    G.arms = { L: { I: 0 }, R: { I: 0 } };
    G.seenHints = Object.assign({}, G.seenHints, { controls: true });
  }
  assets = await loadArmAssets(QS.has('arm') ? QS.get('arm') === 'lite' : TOUCH);
  initAnatomy(assets.header);
  fx = new FX(scene, renderer, G, lightPool);
  fx.anat = ANAT;
  sfx = new SFX();
  fx.sfx = sfx;
  // 소리를 꺼 두고 나갔으면 다시 들어와도 꺼진 채로
  sfx.setMuted(!!G.muted);
  await sfx.prepare();
  arms.L = new Arm(assets, 'L'); arms.R = new Arm(assets, 'R');
  scene.add(arms.L.root, arms.R.root);
  fists.L = new Fist(arms.L); fists.R = new Fist(arms.R);
  skillFx = new SkillFX({ scene, camera, renderer, fx, sfx, arms, fists, lightPool, lights: [hemi, key, fill, rim, ...lightPool], getWall: () => wall });
  setWall(G.owned.includes(G.wall) ? G.wall : 'cement');
  // 저장된 팔 상태 복원
  for (const s of ['L', 'R']) restoreArm(arms[s], G.arms[s]);
  // 예전 저장의 철권·다친 손도 엔딩 여부와 무관하게 복구한다.
  ensurePaperHands();
  warmup();
  ui = new UI({ G, WALLS, hadSave, actions });
  round = blankRound();
  requestAnimationFrame(frame);
  ui.ready();
  // 숨은 실제 게임 그래픽 시안: 기본 주소와 저장 데이터에는 영향을 주지 않는다.
  const previewOptions = ['base', 'wire', 'hand', 'umbrella', 'canchain', 'cutlery'];
  const scrapPreview = QS.get('scrapPreview');
  let previewIndex = previewOptions.indexOf(scrapPreview);
  if (previewIndex >= 0) {
    const mountPreview = (index) => {
      previewIndex = (index + previewOptions.length) % previewOptions.length;
      const kind = previewOptions[previewIndex];
      const q = new URLSearchParams(location.search); q.set('scrapPreview', kind);
      history.replaceState(null, '', `${location.pathname}?${q}`);
      const a = arms.L;
      if (a.scrapObj) a.scrapObj.dispose();
      a.scrapObj = null; a.reset(); a.setStump(1); a.scrapSeed = 4101;
      a.scrapObj = new Scrap(a, a.scrapSeed); a.scrap = a.scrapObj.state;
      arms.L.root.visible = true; arms.R.root.visible = false;
      resetArmMotion('L');
    };
    mountPreview(previewIndex);
    actions.start();
    manual = true;
    const posePreview = () => {
      fists.L.state = 'idle'; fists.L.s = 0.22;
      tick(0, 1, true);
    };
    posePreview();

    const nav = document.createElement('div');
    nav.dataset.label = 'preview';
    nav.setAttribute('aria-label', t('preview'));
    Object.assign(nav.style, {
      position: 'fixed', left: '50%', bottom: 'max(14px, env(safe-area-inset-bottom))',
      transform: 'translateX(-50%)', zIndex: '55', display: 'flex', alignItems: 'center',
      gap: '8px', width: 'min(92vw, 430px)', padding: '8px', border: '1px solid #8d6a45',
      borderRadius: '12px', background: 'rgba(24,19,16,.92)', boxShadow: '0 8px 30px rgba(0,0,0,.42)',
    });
    const prev = document.createElement('button'), next = document.createElement('button'), select = document.createElement('select');
    prev.type = next.type = 'button'; prev.textContent = '‹'; next.textContent = '›';
    for (const [el, key] of [[prev, 'previous'], [next, 'nextDesign'], [select, 'preview']]) { el.dataset.label = key; el.setAttribute('aria-label', t(key)); }
    for (const id of previewOptions) {
      const op = document.createElement('option'); op.value = id; op.dataset.msg = id; op.textContent = t(id); select.appendChild(op);
    }
    select.value = previewOptions[previewIndex];
    for (const b of [prev, next]) Object.assign(b.style, {
      flex: '0 0 48px', height: '46px', border: '1px solid #9f7650', borderRadius: '8px',
      color: '#f1d0a4', background: '#33251d', fontSize: '30px', lineHeight: '1', fontWeight: '800',
    });
    Object.assign(select.style, {
      minWidth: '0', flex: '1 1 auto', height: '46px', border: '1px solid #9f7650', borderRadius: '8px',
      color: '#f6e5cf', background: '#211915', padding: '0 12px', fontSize: '15px', fontWeight: '800',
    });
    const choose = (index) => { mountPreview(index); select.value = previewOptions[previewIndex]; posePreview(); };
    prev.addEventListener('click', () => choose(previewIndex - 1));
    next.addEventListener('click', () => choose(previewIndex + 1));
    select.addEventListener('change', () => choose(previewOptions.indexOf(select.value)));
    nav.addEventListener('pointerdown', (e) => e.stopPropagation());
    nav.addEventListener('pointerup', (e) => e.stopPropagation());
    nav.append(prev, select, next); document.body.appendChild(nav);
  }
  // 그래픽이 꺼져서 다시 열렸으면 제목을 건너뛰고 하던 자리로
  const spot = opened();
  if (spot === 'play') actions.start();
  else if (spot === 'shop') { mode = 'shop'; ui.hidePanels(); ui.showShop(round); }
  readyAt = performance.now();
  if (!lost) screenBack();
}

// 처음 나올 때 멈칫하지 않게 재질을 미리 컴파일
function warmup() {
  const tmp = [];
  const add = (m) => { m.position.set(0, -0.2, -0.5); scene.add(m); tmp.push(m); };
  for (const mat of [fx.meatMat, fx.fatMat, fx.boneMat, fx.skinBitMat, fx.nailMat, fx.dropMat, fx.driedMat, fx.charMat, arms.L.shardMat, arms.R.shardMat, arms.L.boneTipMat, arms.R.boneTipMat, arms.L.pulpMat, arms.R.pulpMat, arms.L.flapMat, arms.R.flapMat, ...fx.warmMats()]) add(new THREE.Mesh(fx.meatGeos[0], mat));
  // 속살·뼈는 살이 터지기 전엔 숨어 있음 → 처음 터질 때 멈칫하지 않게 미리 컴파일
  const hidden = [];
  for (const s of ['L', 'R']) for (const m of [arms[s].meat, arms[s].bone]) if (!m.visible) { m.visible = true; hidden.push(m); }
  try { renderer.compile(scene, camera); } catch (e) { console.warn(e); }
  for (const m of hidden) m.visible = false;
  for (const m of tmp) scene.remove(m);
  skillFx.warm();
}

function restoreArm(a, snap) {
  a.reset();
  if (!snap || !(snap.I > 0)) return;
  a.setStump(snap.I);
  // 덩어리가 남으면 현재 살 길이에 맞춰 고철 팔뚝까지 다시 잇는다.
  if (snap.scrap && snap.scrap.lump > 0) {
    if (a.I < SCRAP_STUMP_I) a.setStump(SCRAP_STUMP_I);
    a.scrapSeed = snap.scrap.seed;
    const kind = SCRAP_KINDS.includes(snap.scrap.kind) ? snap.scrap.kind : 'base';
    a.scrapObj = new Scrap(a, snap.scrap.seed, kind);
    a.scrap = a.scrapObj.state;
    a.scrap.lumpHP = Math.min(a.scrapObj.totalLump, snap.scrap.lump);
    a.scrap.pipeHP = 0;
    // 부서졌던 만큼 앞쪽 부품이 떨어져 나간 모양으로
    if (a.scrap.lumpHP < a.scrapObj.totalLump) a.scrapObj.onDamage('lump', { flyScrapPart: (p) => p.parent && p.parent.remove(p) }, null, null);
  }
}

// 양팔의 첫 장착은 각각 기본형. 이후 교체부터 기존 랜덤 종류를 사용한다.
function nextScrapKind(side) {
  const count = G.scrapEquipsBySide[side] || 0;
  const kind = count === 0 ? 'base' : pickScrapKind(G.scrapEquips);
  G.scrapEquipsBySide[side] = count + 1;
  G.scrapEquips++;
  return kind;
}

// UI에서 부르는 동작들
const actions = {
  titleImpact() {
    sfx.unlock();
    sfx.titleImpact();
  },
  start() {
    sfx.unlock();
    if (ensurePaperHands()) save();
    // 다 끝난 뒤엔 장착 화면 없이 바로(손은 위에서 바꿈)
    if (!G.cleared && !actions.canStart()) {
      mode = 'shop';
      document.body.classList.remove('playing');
      ui.hidePanels(); ui.showShop(round || blankRound());
      return false;
    }
    clearTimeout(endingTimer);
    mode = 'play';
    document.body.classList.add('playing');
    newRound();
    if (wall && wall.def.paper) { wall.autoRenew = !!G.cleared; if (wall.state !== 'intact') wall.renew(); }
    ui.endure(goal());
    render();
    ui.hidePanels(); ui.hud(true);
    if (G.cleared && G.wall !== 'paper') showHint('free');
    return true;
  },
  // 끝 화면 → 계속 치기
  free() {
    if (!G.cleared) return;
    if (ensurePaperHands()) save();
    clearTimeout(endingTimer);
    ui.hideEnding();
    mode = 'play';
    document.body.classList.add('playing');
    newRound();
    if (wall && wall.def.paper) { wall.autoRenew = true; wall.renew(); }
    ui.endure(goal());
    ui.hidePanels(); ui.hud(true);
    if (G.wall !== 'paper') showHint('free');
    render();
  },
  isFree() { return !!G.cleared; },
  newGame() {
    if (noSave) { location.reload(); return; }
    try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
    location.reload();
  },
  selectWall(id) {
    if (!G.owned.includes(id) || G.wall === id) return false;
    // 판 중 교체는 손상·참을성·판 기록은 보존하고, 진행 중인 팔 동작만 가드로 회수한다.
    // 박힌 팔 상태에서 벽 오브젝트만 바뀌면 다음 입력이 예전 벽의 상태를 물고 갈 수 있다.
    if (mode === 'play') {
      if (!round || round.ended) return false;
      cancelAllInputs();
      chain = [];
      hitstop = 0; rush = 0;
      cam.charge = 0; cam.chargeSide = 0;
      skillFx?.clear();
      for (const side of ['L', 'R']) resetArmMotion(side);
    }
    setWall(id);
    if (G.cleared) saveFree(); else save();
    sfx.play('click', 0.5);
    return true;
  },
  // 다 끝난 뒤: 손을 마음대로 — 'flesh' 새 맨손 / 'scrap' 철권(손이 멀쩡해도 떼고 닮, 철권이 있으면 갈아 끼움)
  equip(side, kind) {
    if (!G.cleared || mode !== 'play') return false;
    if (G.wall === 'paper' && kind === 'scrap') return false;
    const sides = side === 'both' ? ['L', 'R'] : [side];
    sides.forEach((s, n) => {
      const a = arms[s], prevI = a.I;
      if (fists[s].inputHeld) fists[s].cancelHold();
      inputOwner[s] = null;
      if (a.scrapObj) a.scrapObj.dispose();
      a.scrapObj = null;
      a.reset();
      if (kind === 'scrap') {
        // 앞팔 절반 이상이 없는 자리부터 원래 주먹까지 고철로 잇는다.
        a.setStump(Math.max(SCRAP_STUMP_I, prevI));
        a.scrapSeed = Math.floor(Math.random() * 1e6) + 1;
        a.scrapObj = new Scrap(a, a.scrapSeed, nextScrapKind(s));
        a.scrap = a.scrapObj.state;
      }
      resetArmMotion(s);
      G.arms[s] = armSnapshot(a);
      // 철권은 장착 화면과 같은 모루 소리, 맨손은 새 손 소리. 양손이면 살짝 엇갈리게
      const play = () => { if (kind === 'scrap') sfx.equip(a.scrapObj ? a.scrapObj.kind : 'base', s); else sfx.play('restore', 0.75, { pan: s === 'L' ? -0.3 : 0.3 }); };
      if (n) setTimeout(play, 140); else play();
      if (kind === 'scrap' && a.scrapObj) { a.root.updateMatrixWorld(true); fx.sparks(a.scrapObj.lump.getWorldPosition(new THREE.Vector3()), 16, 0xffd28a); }
    });
    cam.trauma = Math.min(1, cam.trauma + (kind === 'scrap' ? 0.34 : 0.16));
    cam.pitch.kick((kind === 'scrap' ? -0.7 : 0.3) * D2R);
    chain = [];
    saveFree();
    return true;
  },
  // 팔 상태 한 단어(손 바꾸기 창)
  handState(s) { const a = arms[s]; if (a.scrap && a.scrap.lumpHP > 0) return t('iron'); if (a.I < 0.5) return a.I < 0.004 ? t('bare') : t('injured'); return t('missing'); },
  // 철권은 공짜 — 박살나면 또 장착함
  scrap(side) {
    if (G.wall === 'paper') return false;
    const a = arms[side];
    if (a.hasFist()) return false;
    if (a.I < SCRAP_STUMP_I) a.setStump(SCRAP_STUMP_I);
    if (a.scrapObj) a.scrapObj.dispose();
    a.scrapSeed = Math.floor(Math.random() * 1e6) + 1;
    const kind = nextScrapKind(side);
    a.scrapObj = new Scrap(a, a.scrapSeed, kind);
    a.scrap = a.scrapObj.state;
    resetArmMotion(side);
    G.arms[side] = armSnapshot(a);
    save(); sfx.equip(kind, side); return kind;
  },
  // A4 앞에서는 양손 맨주먹으로 시작(start 에서 새 맨손으로 맞춰 줌)
  canStart() {
    if (G.wall === 'paper') return ['L', 'R'].every((s) => arms[s].I < 0.5 && !arms[s].scrapObj && !arms[s].scrap);
    return !arms.L.needsScrap() || !arms.R.needsScrap();
  },
  goal: () => goal(),
  nextWall: () => nextWall(),
  armInfo(s) { const a = arms[s]; return { flesh: a.I < 0.5, I: a.I, scrap: !!(a.scrap && a.scrap.lumpHP > 0), fist: a.hasFist(), crushed: a.crushZ < 0.095, broken: a.brokenK() > 0 }; },
  toggleSound(on) { sfx.setMuted(!on); G.muted = !on; save(); },
  isMuted() { return !!G.muted; },
};

// 디버그(자동 테스트용)
function tick(dt, n = 1, draw = true) {
  for (let i = 0; i < n; i++) advance(dt);
  if (draw) render();
}
window.__cg = { tick, setManual(v) { manual = v; }, G, arms, fists, get wall() { return wall; }, actions, setWall, press: pressSide, get mode() { return mode; }, set mode(v) { mode = v; }, step, newRound, get round() { return round; }, addEndure, goal, familiarity, freshHands, OPEN_SPAN, HANDS_SPAN, poses, camera, scene, renderer, set freeCam(v) { freeCam = v ? { p: new THREE.Vector3(...v.p), t: new THREE.Vector3(...v.t) } : null; }, THREE, SEG, get ANAT() { return ANAT; }, get fx() { return fx; }, get sfx() { return sfx; }, cam, get hitstop() { return hitstop; }, view, get sub() { return sub; }, set sub(v) { sub = v; applyView(); }, get lost() { return lost; }, get skillFx() { return skillFx; }, get time() { return time; } };

boot().catch(showLoadError);


