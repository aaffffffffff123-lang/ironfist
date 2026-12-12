// 철권 — 화면(제목·HUD·결과·다음 판 준비)
import { fistDent } from './fist-dent.js?v=2';
import { t, languageTag } from './locale.js';
const $ = (s, r = document) => r.querySelector(s);
const fmt = (n) => Math.round(n).toLocaleString(languageTag());
const touch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
// 막대 길이. jump면 움직이는 모습 없이 바로
function setBar(el, k, jump) {
  if (jump) { el.style.transition = 'none'; el.style.width = (k * 100).toFixed(2) + '%'; void el.offsetWidth; el.style.transition = ''; }
  else el.style.width = (k * 100).toFixed(2) + '%';
}

const SWATCH = {
  cement: 'linear-gradient(180deg,#efe7d2 0 58%,#2c5a43 58% 64%,#4a8a68 64%)',
  gravel: 'radial-gradient(circle at 30% 30%,#d6d0c4 0 18%,transparent 19%),radial-gradient(circle at 70% 60%,#7d776f 0 16%,transparent 17%),radial-gradient(circle at 40% 80%,#a8a093 0 14%,transparent 15%),#8f8a82',
  glass: 'linear-gradient(135deg,#2f9c55 0 30%,#9a9890 30% 45%,#7b3f12 45% 60%,#9a9890 60%)',
  nails: 'repeating-linear-gradient(90deg,#a98a66 0 6px,#8b6c4b 6px 7px),#a98a66',
  freezer: 'linear-gradient(90deg,#eef3f7 0 45%,#dfe7ee 45% 50%,#eef3f7 50%)',
  hotplate: 'radial-gradient(circle,#ffb347 0 15%,#ff5a1f 35%,#5a5a5c 70%)',
  electric: 'repeating-linear-gradient(45deg,#9aa3ab 0 2px,transparent 2px 9px),repeating-linear-gradient(-45deg,#9aa3ab 0 2px,#d7dade 2px 9px)',
  spikes: 'radial-gradient(circle at 50% 50%,#5b4636 0 22%,transparent 23%),#9c948a',
  paper: 'linear-gradient(180deg,#7d848b 0 8%,#fbfbf8 8% 92%,#7d848b 92%)',
};

export class UI {
  constructor({ G, WALLS, hadSave, actions }) {
    this.G = G; this.WALLS = WALLS; this.A = actions; this.hadSave = hadSave;
    this.el = {
      title: $('#title'), hud: $('#hud'), endure: $('#endureBox'), fill: $('#endureFill'), wallName: $('#wallName'),
      wallMenu: $('#playWallMenu'), playWalls: $('#playWalls'),
      handBtn: $('#handBtn'), handMenu: $('#handMenu'), ending: $('#ending'),
      hint: $('#hint'), shop: $('#shop'), sound: $('#sound'),
    };
    this._fillK = -1;
    this.bind();
  }
  bind() {
    $('#btnStart').addEventListener('click', () => {
      if (this._titleStarting) return;
      this._titleStarting = true;
      const btn = $('#btnStart');
      btn.disabled = true;
      this.el.title.classList.add('breach');
      this.A.titleImpact();
      // 브라우저가 소리를 허용한 첫 입력에서 로고를 한 번 찍어 누른 뒤 들어간다.
      this._titleTimer = setTimeout(() => this.A.start(), 330);
    });
    $('#btnNew').addEventListener('click', () => { if (confirm(t('confirmRestart'))) this.A.newGame(); });
    this.el.sound.addEventListener('click', (e) => { e.stopPropagation(); const on = this.A.isMuted(); this.A.toggleSound(on); this.syncSound(); });
    $('#btnNext').addEventListener('click', () => {
      if (this.A.canStart()) this.A.start();
      else { this.deny(); this.renderShop(); }
    });
    this.el.wallName.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.el.wallName.addEventListener('click', (e) => {
      e.stopPropagation();
      if (this.el.wallMenu.classList.contains('show')) this.closePlayWalls();
      else this.openPlayWalls();
    });
    this.el.wallMenu.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.el.wallMenu.addEventListener('click', (e) => {
      e.stopPropagation();
      if (e.target === this.el.wallMenu) this.closePlayWalls();
    });
    // 다 끝난 뒤: 손 바꾸기
    this.el.handBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.el.handBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (this.el.handMenu.classList.contains('show')) this.closeHands();
      else this.openHands();
    });
    this.el.handMenu.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.el.handMenu.addEventListener('click', (e) => {
      e.stopPropagation();
      const b = e.target.closest('button[data-kind]');
      if (b) {
        if (this.A.equip(b.closest('[data-side]').dataset.side, b.dataset.kind)) this.closeHands();
        return;
      }
      if (e.target === this.el.handMenu) this.closeHands();
    });
    // 끝 화면
    $('#btnFree').addEventListener('click', () => this.A.free());
    $('#btnRestart').addEventListener('click', () => { if (confirm(t('confirmRestart'))) this.A.newGame(); });
    this.syncSound();
    window.addEventListener('ironfist-language', () => this.refreshLanguage());
    this.refreshLanguage();
  }
  refreshLanguage() {
    $('#ctrlHint').textContent = t(touch ? 'touchControls' : 'keyControls');
    $('#btnStart').textContent = t(this.isFresh() ? 'start' : 'continue');
    const summary = $('#wallPicker summary');
    summary.dataset.change = t('change');
    summary.dataset.collapse = t('collapse');
    const wall = this.WALLS.find(w => w.id === this.G.wall);
    this.el.wallName.textContent = wall?.name || '';
    if (this.el.wallMenu.classList.contains('show')) this.renderPlayWalls();
    if (this.el.handMenu.classList.contains('show')) this.renderHandStates();
    if (this.el.shop.classList.contains('show') && this.lastRound) {
      this.renderRound(this.lastRound);
      this.renderShop();
    }
    if (this.hintKey && this.el.hint.classList.contains('show')) this.el.hint.textContent = t(this.hintKey);
  }
  isFresh() {
    return !this.hadSave || (this.G.stats.rounds === 0 && !(this.G.endure > 0));
  }
  syncSound() { this.el.sound.classList.toggle('off', this.A.isMuted()); }
  ready() {
    const fresh = this.isFresh();
    $('#btnStart').textContent = fresh ? t('start') : t('continue');
    $('#btnNew').style.display = fresh ? 'none' : '';
    this.el.title.inert = false;
    this.el.title.setAttribute('aria-hidden', 'false');
    this.el.title.classList.add('show');
    requestAnimationFrame(() => this.el.title.classList.add('intro'));
    this.hud(false);
    this.endure(this.A.goal());
  }
  hidePanels() {
    clearTimeout(this._titleTimer);
    this.el.title.classList.remove('show');
    this.el.title.inert = true;
    this.el.title.setAttribute('aria-hidden', 'true');
    this.el.shop.classList.remove('show');
    this.el.shop.inert = true;
    this.el.shop.setAttribute('aria-hidden', 'true');
    clearTimeout(this._ht);
    this.el.hint.classList.remove('show', 'top');
  }
  hud(on) {
    this.el.hud.classList.toggle('show', on);
    this.el.hud.setAttribute('aria-hidden', on ? 'false' : 'true');
    this.el.wallName.disabled = !on;
    const w = this.WALLS.find((x) => x.id === this.G.wall);
    this.el.wallName.textContent = w ? w.name : '';
    // 다 끝난 뒤엔 참을성 막대 대신 손 바꾸기. A4 앞에서는 채울 막대가 없어 숨김
    const free = this.A.isFree();
    this.el.endure.hidden = free || this.G.wall === 'paper';
    const canChangeHands = free && on && this.G.wall !== 'paper';
    this.el.handBtn.hidden = !canChangeHands;
    this.el.handBtn.disabled = !canChangeHands;
    if (!canChangeHands) this.closeHands();
    if (!on) { this.closePlayWalls(); this.closeHands(); }
  }
  openHands() {
    if (this.G.wall === 'paper') return;
    this.closePlayWalls();
    this.renderHandStates();
    this.el.handMenu.classList.add('show');
    this.el.handMenu.setAttribute('aria-hidden', 'false');
    this.el.handBtn.setAttribute('aria-expanded', 'true');
  }
  renderHandStates() {
    for (const row of this.el.handMenu.querySelectorAll('[data-side]')) {
      const s = row.dataset.side;
      const st = row.querySelector('small');
      if (st && s !== 'both') st.textContent = this.A.handState(s);
    }
  }
  closeHands() {
    this.el.handMenu.classList.remove('show');
    this.el.handMenu.setAttribute('aria-hidden', 'true');
    this.el.handBtn.setAttribute('aria-expanded', 'false');
  }
  // 끝 화면
  showEnding() {
    clearTimeout(this._ht);
    this.el.hint.classList.remove('show', 'top');
    const e = this.el.ending;
    e.inert = false;
    e.setAttribute('aria-hidden', 'false');
    e.classList.add('show');
  }
  hideEnding() {
    const e = this.el.ending;
    e.classList.remove('show');
    e.inert = true;
    e.setAttribute('aria-hidden', 'true');
  }
  openPlayWalls() {
    this.closeHands();
    this.renderPlayWalls();
    this.el.wallMenu.classList.add('show');
    this.el.wallMenu.setAttribute('aria-hidden', 'false');
    this.el.wallName.setAttribute('aria-expanded', 'true');
  }
  closePlayWalls() {
    this.el.wallMenu.classList.remove('show');
    this.el.wallMenu.setAttribute('aria-hidden', 'true');
    this.el.wallName.setAttribute('aria-expanded', 'false');
  }
  renderPlayWalls() {
    const list = this.el.playWalls;
    list.innerHTML = '';
    for (const w of this.WALLS) {
      if (!this.G.owned.includes(w.id)) continue;
      const cur = this.G.wall === w.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'playWall' + (cur ? ' cur' : '');
      btn.disabled = cur;
      btn.innerHTML = `<span class="sw" style="background:${SWATCH[w.id]}"></span><span>${w.name}</span>`;
      btn.addEventListener('click', () => {
        if (cur) return;
        if (this.A.selectWall(w.id)) this.closePlayWalls();
      });
      list.appendChild(btn);
    }
  }
  // 참을성 막대(판 중 오른쪽 위). 피가 새는 동안처럼 자주 불려도 화면은 한 프레임에 한 번만 고침
  endure(g, bonus) {
    if (!g) return;
    const k = Math.max(0, Math.min(1, (g.endure - g.from) / Math.max(1, g.to - g.from)));
    this._g = g;
    if (bonus) { const b = this.el.endure; b.classList.remove('flash'); void b.offsetWidth; b.classList.add('flash'); }
    if (this._raf) return;
    this._raf = requestAnimationFrame(() => {
      this._raf = 0;
      const gg = this._g, kk = Math.max(0, Math.min(1, (gg.endure - gg.from) / Math.max(1, gg.to - gg.from)));
      // 목표가 바뀌면(새 벽·새 손) 막대가 거꾸로 줄어드는 게 보이지 않게 바로 그 자리에서 시작
      const key = gg.kind + ':' + gg.from;
      if (key !== this._hudKey) { this._hudKey = key; setBar(this.el.fill, kk, true); this._fillK = kk; }
      else if (Math.abs(kk - this._fillK) > 0.0015) { setBar(this.el.fill, kk, false); this._fillK = kk; }
      this.el.endure.classList.toggle('full', kk >= 1);
      this.el.endure.setAttribute('aria-valuenow', String(Math.round(kk * 100)));
    });
    return k;
  }
  hint(id) {
    if (!['pinned', 'free', 'freeHands'].includes(id)) return;
    this.hintKey = id;
    this.say(t(id));
  }
  say(txt, ms = 3800) {
    const h = this.el.hint;
    h.classList.remove('top');
    h.textContent = txt; h.classList.add('show');
    clearTimeout(this._ht); this._ht = setTimeout(() => h.classList.remove('show'), ms);
  }
  // ------------------------------------------------ 결과 + 다음 판 준비
  showShop(round) {
    this.hud(false);
    const s = this.el.shop;
    this.lastRound = round;
    this.renderRound(round);
    clearTimeout(this._ht);
    this.el.hint.classList.remove('show', 'top');
    $('#wallPicker').open = false;
    this.renderShop();
    s.inert = false;
    s.setAttribute('aria-hidden', 'false');
    s.classList.add('show');
    $('.shopBody').scrollTop = 0;
  }
  renderRound(round) {
    $('#rEarned').textContent = '+' + fmt(round.endured || 0);
    // 이어하기로 바로 준비 화면에 왔으면(친 판이 없으면) 이번 판 줄은 숨김
    $('.res').hidden = !(round.endured > 0 || round.punches > 0);
    // 이번 판으로 벽이 열렸거나 새 손이 생겼으면 맨 위에 알림
    const op = $('#opened');
    const w = round.opened ? this.WALLS.find((x) => x.id === round.opened) : null;
    if (w) {
      $('#openedSw').style.background = SWATCH[w.id];
      $('#openedSw').style.display = '';
      $('#openedTitle').textContent = w.paper ? t('last') : t('unlocked');
      $('#openedName').textContent = w.name;
      $('#openedNote').textContent = w.paper ? t('startBare') : '';
      op.hidden = false;
    } else if (round.fresh) {
      $('#openedSw').style.display = 'none';
      $('#openedTitle').textContent = t('freshHands');
      $('#openedName').textContent = '';
      $('#openedNote').textContent = '';
      op.hidden = false;
    } else op.hidden = true;
  }
  renderShop() {
    const G = this.G, A = this.A;
    // 다음 목표까지 막대
    const g = A.goal();
    const k = Math.max(0, Math.min(1, (g.endure - g.from) / Math.max(1, g.to - g.from)));
    $('#goalLabel').textContent = g.kind === 'wall' ? (g.wall.paper ? '' : t('next')) : t('untilHands');
    $('#goalName').textContent = g.kind === 'wall' && !g.wall.paper ? g.wall.name : '';
    $('#goalLeft').textContent = k >= 1 ? '' : t('shortfall', fmt(g.to - g.endure));
    const key = g.kind + ':' + g.from;
    setBar($('#goalFill'), k, key !== this._shopKey);
    this._shopKey = key;
    $('#goal').classList.toggle('full', k >= 1);
    // A4가 열린 뒤로는 채울 막대가 없음
    $('#goal').hidden = g.kind === 'hands' && G.owned.includes('paper');
    // 팔마다 직접 철권을 장착한다(공짜)
    const arms = $('#sArms');
    for (const side of ['L', 'R']) {
      const info = A.armInfo(side), label = side === 'L' ? t('left') : t('right');
      const state = info.scrap ? 'scrap' : info.fist ? 'flesh' : 'empty';
      const previous = arms.querySelector(`[data-side="${side}"]`);
      if (previous?.dataset.state === state && previous.dataset.lang === languageTag()) continue;
      const card = document.createElement('div');
      card.dataset.state = state;
      card.dataset.lang = languageTag();
      card.className = 'arm' + (info.fist ? ' ready' : '');
      card.dataset.side = side;
      const primary = info.scrap ? fistDent(side) : info.fist ? `<span class="fleshReady">${t('bare')}</span>` :
        `<button class="btn sub" data-act="scrap" aria-label="${t('fitSide', label)}"><span>${t('fit')}</span></button>`;
      card.innerHTML = `<div class="armHead"><b>${label}</b></div><div class="armBtns">${primary}</div>`;
      card.querySelector('[data-act=scrap]')?.addEventListener('click', () => {
        const kind = A.scrap(side);
        if (!kind) this.deny();
        this.renderShop();
        if (kind) this.mountImpact(side);
      });
      if (previous) previous.replaceWith(card);
      else arms.appendChild(card);
    }
    // 벽은 지금 고른 것만 먼저 보여 주고, 목록은 필요할 때 펼친다.
    const selected = this.WALLS.find((w) => w.id === G.wall);
    $('#wallPicker').hidden = false;
    $('#sWallName').textContent = selected ? selected.name : '';
    $('#sWallMult').textContent = selected?.paper ? t('startBare') : '';
    const next = A.nextWall ? A.nextWall() : null;
    const list = $('#sWalls'); list.innerHTML = '';
    for (const w of this.WALLS) {
      if (w.paper && !G.owned.includes(w.id)) continue;
      const owned = G.owned.includes(w.id), cur = G.wall === w.id;
      const isNext = !owned && next && next.id === w.id;
      const row = document.createElement('button');
      row.className = 'wall' + (cur ? ' cur' : '') + (owned ? ' owned' : ' locked');
      row.disabled = cur || !owned;
      const right = cur ? `<i>${t('selected')}</i>` : owned ? `<i class="o">${t('select')}</i>` : `<em>${t('locked')}</em>`;
      const note = isNext ? t('shortfall', fmt(Math.max(0, g.to - g.endure))) : '';
      row.innerHTML = `<span class="sw" style="background:${SWATCH[w.id]}"></span>
        <span class="wt"><b>${w.name}</b></span>
        <span class="wp">${right}${note ? '<small>' + note + '</small>' : ''}</span>`;
      row.addEventListener('click', () => {
        if (cur || !owned) return;
        A.selectWall(w.id);
        this.renderShop();
      });
      list.appendChild(row);
    }
    const btn = $('#btnNext');
    btn.disabled = !A.canStart();
    btn.textContent = t('start');
  }
  mountImpact(side) {
    const card = $(`.arm[data-side="${side}"]`), sheet = $('.sheet');
    if (!card || !sheet) return;
    card.classList.remove('mounting'); sheet.classList.remove('mounting');
    void card.offsetWidth;
    card.classList.add('mounting'); sheet.classList.add('mounting');
    this._mountTimers ||= {};
    clearTimeout(this._mountTimers[side]);
    clearTimeout(this._sheetMountTimer);
    this._mountTimers[side] = setTimeout(() => card.classList.remove('mounting'), 760);
    this._sheetMountTimer = setTimeout(() => sheet.classList.remove('mounting'), 760);
  }
  deny() { const c = $('#sArms'); c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake'); }
  toast(t) { this.hintKey = null; const h = this.el.hint; h.textContent = t; h.classList.add('show', 'top'); clearTimeout(this._ht); this._ht = setTimeout(() => h.classList.remove('show', 'top'), 2400); }
}
