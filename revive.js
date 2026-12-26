// 그래픽이 꺼졌을 때 돌아오는 길
// 폰은 힘이나 메모리가 달리면 그래픽을 통째로 껐다 켠다. 한 번이면 1초쯤 뒤에 돌아와서 치던 자리에서 그대로 잇는다.
// 2분 안에 두 번 꺼지면 브라우저가 이 페이지의 3D를 2분 동안 막는다. 사람이 브라우저의 새로고침을 누르면 바로 풀리지만,
// 페이지가 스스로 다시 열면 하얀 화면뿐이다. 그래서 그렇게 알려 주고, 그냥 두면 풀리는 대로 다시 열어 하던 판으로 들어간다.
import { t, showLoadError } from './locale.js';

const KEY = 'ironfist.revive', DREW = 'ironfist.drew';
const LOOK = 3000, BLOCKED = 150000, TRIES = 3;   // 살펴보는 간격, 막혀 있는 가장 긴 시간(여유 30초), 알아서 다시 여는 횟수
const el = (id) => document.getElementById(id);
let timer = 0, since = 0, spot = null, failed = null, kept = false;

function read() { try { return JSON.parse(sessionStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
function write(v) { try { sessionStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} }

// 지금 3D를 켤 수 있나: 작은 것을 하나 만들어 보고 바로 놓는다
function canDraw() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl || gl.isContextLost()) return false;
    const x = gl.getExtension('WEBGL_lose_context');
    if (x) x.loseContext();
    return true;
  } catch (e) { return false; }
}

// 막대 밑의 글과 단추
function say(key, button) {
  const p = el('reviveText'), b = el('reviveBtn');
  p.hidden = !key; b.hidden = !button;
  if (key) { p.dataset.msg = key; p.textContent = t(key); }
}

// 다시 열었을 때 이어 할 자리를 적어 둔다
function keep(add) {
  const r = read(), n = Date.now() - r.at < 600000 ? r.n || 0 : 0;
  write({ n: n + add, at: Date.now(), spot: (spot && spot()) || r.spot || null });
  return n;
}
function reopen(byHand) {
  // 다시 열어도 자꾸 꺼지면 혼자 되풀이하지 않고 누르기를 기다린다
  if (keep(1) >= TRIES && !byHand) { clearTimeout(timer); say('mustReload', true); return; }
  location.reload();
}

function look() {
  timer = setTimeout(look, LOOK);
  if (document.hidden) return;
  if (!kept) { kept = true; keep(0); }
  const ms = performance.now() - since;
  if (canDraw()) { if (failed || ms > 5000) reopen(); return; }   // 켤 수 있는데 이 화면만 안 돌아오면 다시 연다
  if (ms < BLOCKED) say('stopped'); else { say('mustReload', true); if (failed) showLoadError(failed); }
}

// 화면이 꺼졌다. where: 다시 열었을 때 이어 할 자리를 알려 주는 함수
export function screenLost(where) {
  spot = where; since = performance.now(); kept = false;
  document.body.classList.add('reviving'); document.body.classList.remove('loaded');
  clearTimeout(timer); timer = setTimeout(look, LOOK);
}
// 그래픽이 돌아왔다. 그림을 다시 올리는 동안은 막대만 둔다
export function screenReturning() { clearTimeout(timer); say(null); }
export function screenBack() {
  screenReturning();
  const r = read(); if (r.spot) write({ n: r.n, at: r.at });
  document.body.classList.remove('reviving'); document.body.classList.add('loaded');
}
// 3D가 막힌 채로 열렸다. 이 기기에서 3D가 나온 적이 있으면 막힌 것이니 풀리기를 기다린다
export function openedBlocked(error) {
  let drew = false; try { drew = !!localStorage.getItem(DREW); } catch (e) {}
  if (!drew || canDraw()) return false;
  console.warn(error);
  failed = error;
  screenLost(null); clearTimeout(timer); look();
  return true;
}
// 첫 화면이 나왔다. 하던 판이 있으면 그 자리를 돌려준다
export function opened() {
  try { localStorage.setItem(DREW, '1'); } catch (e) {}
  const r = read(); if (!r.spot) return null;
  write({ n: r.n, at: r.at });
  return Date.now() - r.at < 300000 ? r.spot : null;
}
el('reviveBtn').addEventListener('click', () => reopen(true));
