// Korean, English, Japanese, Simplified Chinese and Traditional Chinese.
const messages = {
  title: ["鉄拳", "Iron Fist", "鉄拳", "铁拳", "鐵拳"],
  description: ["천 일의 연습을 일러 단(鍛), 만 일의 연습을 일러 련(錬)이라 한다.", "A thousand days of practice forge you. Ten thousand refine you.", "千日の稽古を鍛とし、万日の稽古を錬とす。", "千日之练谓之锻，万日之练谓之炼。", "千日之練謂之鍛，萬日之練謂之鍊。"],
  language: ["언어", "Language", "言語", "语言", "語言"],
  automatic: ["자동", "Automatic", "自動", "自动", "自動"],
  back: ["돌아가기", "Back to game", "ゲームに戻る", "返回游戏", "返回遊戲"],
  arcade: ["혐규오락실", "Hyeomgyu Arcade", "ヒョムギュのゲーセン", "Hyeomgyu 游戏厅", "Hyeomgyu 電玩遊樂場"],
  arcadeLink: ["혐규오락실 — 다른 게임 하러 가기", "Play other games at Hyeomgyu Arcade", "ヒョムギュのゲーセンで他のゲームを遊ぶ", "去 Hyeomgyu 游戏厅玩其他游戏", "到 Hyeomgyu 電玩遊樂場玩其他遊戲"],
  sound: ["소리 켜기/끄기", "Toggle sound", "サウンドの切り替え", "切换声音", "切換音效"],
  start: ["시작", "Start", "始める", "开始", "開始"],
  continue: ["계속", "Continue", "続きから", "继续", "繼續"],
  restart: ["처음부터", "Start over", "最初から", "重新开始", "重新開始"],
  confirmRestart: ["처음부터 다시?", "Start over from the beginning?", "最初からやり直しますか？", "要从头开始吗？", "要從頭開始嗎？"],
  touchControls: ["화면 왼쪽·오른쪽으로 양손을 친다.\n짧게 누르면 한 대. 길게 눌렀다 떼면 세게.", "Tap the left or right side to punch with that hand.\nTap for a quick hit. Hold and release for a heavier punch.", "画面の左右をタップすると、その側の手で打つ。\n短く押すと一発。長押しして離すと強打。", "点屏幕左侧或右侧，用对应的手出拳。\n轻点打一拳，长按后松开打出重拳。", "點螢幕左側或右側，用對應的手出拳。\n輕點打一拳，長按後放開打出重拳。"],
  keyControls: ["F · J / 마우스 왼쪽·오른쪽\n짧게 누르면 한 대. 길게 눌렀다 떼면 세게.", "F / J or left / right mouse button\nTap for a quick hit. Hold and release for a heavier punch.", "F・Jキー／マウスの左・右ボタン\n短く押すと一発。長押しして離すと強打。", "F / J 键或鼠标左 / 右键\n轻按打一拳，长按后松开打出重拳。", "F / J 鍵或滑鼠左 / 右鍵\n輕按打一拳，長按後放開打出重拳。"],
  changeWall: ["벽 변경", "Change wall", "壁を変える", "更换墙面", "更換牆面"],
  endurance: ["참을성", "Endurance", "忍耐力", "忍耐力", "忍耐力"],
  changeHands: ["손 바꾸기", "Change hands", "手を替える", "更换拳头", "更換拳頭"],
  left: ["왼팔", "Left arm", "左腕", "左臂", "左臂"],
  right: ["오른팔", "Right arm", "右腕", "右臂", "右臂"],
  both: ["양팔", "Both arms", "両腕", "双臂", "雙臂"],
  bare: ["맨손", "Bare hand", "素手", "赤手", "空手"],
  iron: ["철권", "Iron fist", "鉄拳", "铁拳", "鐵拳"],
  injured: ["다친 손", "Injured hand", "負傷した手", "受伤的手", "受傷的手"],
  missing: ["손 없음", "No hand", "手がない", "手已失去", "手已失去"],
  end: ["끝", "The End", "終", "完", "完"],
  freePlay: ["계속 치기", "Keep punching", "打ち続ける", "继续出拳", "繼續出拳"],
  earned: ["이번에 기른 참을성", "Endurance gained this round", "今回鍛えた忍耐力", "本轮练出的忍耐力", "本回合練出的忍耐力"],
  next: ["다음", "Next", "次", "下一面墙", "下一面牆"],
  fit: ["철권 장착", "Equip iron fist", "鉄拳を装着", "装上铁拳", "裝上鐵拳"],
  fitSide: ["{0} 철권 장착", "Equip iron fist · {0}", "{0}に鉄拳を装着", "给{0}装上铁拳", "在{0}裝上鐵拳"],
  fitted: ["{0} 철권 장착됨", "{0} · Iron fist equipped", "{0}に鉄拳を装着済み", "{0}已装上铁拳", "{0}已裝上鐵拳"],
  change: ["변경 ▾", "Change ▾", "変更 ▾", "更换 ▾", "更換 ▾"],
  collapse: ["접기 ▴", "Close ▴", "閉じる ▴", "收起 ▴", "收合 ▴"],
  pinned: ["같은 쪽을 한 번 터치", "Tap the same side once.", "同じ側をもう一度タップ。", "再点一下同一侧。", "再點一下同一側。"],
  free: ["벽 · 손은 위에서 마음대로 바꿀 수 있음", "Use the controls at the top to change walls or hands.", "上のメニューで壁や手を自由に替えられます。", "用上方菜单可自由更换墙面和拳头。", "用上方選單可自由更換牆面和拳頭。"],
  freeHands: ["새 손은 오른쪽 위 손 바꾸기에서", "For a fresh hand, choose Change hands at the top right.", "新しい手は右上の「手を替える」から。", "想换回完好的手，请点右上方的「更换拳头」。", "想換回完好的手，請點右上方的「更換拳頭」。"],
  last: ["마지막", "Final wall", "最後の壁", "最后一面墙", "最後一面牆"],
  unlocked: ["열림", "Unlocked", "解放", "已解锁", "已解鎖"],
  startBare: ["맨주먹으로 시작", "Start bare-handed", "素手で始める", "赤手开始", "空手開始"],
  freshHands: ["새 손", "Fresh hands", "新しい手", "新手掌", "新手掌"],
  untilHands: ["새 손까지", "Until fresh hands", "新しい手まで", "双手恢复", "雙手復原"],
  shortfall: ["참을성 {0} 모자람", "{0} more endurance needed", "忍耐力 あと{0}", "还需忍耐力 {0}", "還需忍耐力 {0}"],
  selected: ["선택됨", "Selected", "選択中", "已选中", "已選取"],
  select: ["선택", "Select", "選ぶ", "选择", "選取"],
  locked: ["잠김", "Locked", "未解放", "未解锁", "未解鎖"],
  cement: ["시멘트", "Cement", "セメント", "水泥", "水泥"],
  gravel: ["자갈", "Gravel", "砂利", "碎石", "碎石"],
  glass: ["소주병", "Soju bottles", "焼酎の瓶", "烧酒瓶", "燒酒瓶"],
  nails: ["못", "Nails", "釘", "铁钉", "鐵釘"],
  freezer: ["냉동창고", "Cold storage", "冷凍倉庫", "冷冻库", "冷凍庫"],
  hotplate: ["철판", "Hot steel plate", "焼けた鉄板", "灼热铁板", "灼熱鐵板"],
  electric: ["전기", "Electric fence", "電気柵", "电网", "電網"],
  spikes: ["쇠꼬챙이", "Iron spikes", "鉄の串", "铁刺", "鐵刺"],
  paper: ["A4 용지", "A4 paper", "A4用紙", "A4 纸", "A4 紙"],
  shock: ["충격파", "Shock wave", "衝撃波", "冲击波", "衝擊波"],
  sonic: ["음속 돌파", "Sonic boom", "音速突破", "突破音障", "突破音障"],
  barrage: ["잔상 연타", "Afterimage barrage", "残像連打", "残影连击", "殘影連擊"],
  twist: ["회오리", "Whirlwind", "つむじ風", "旋风", "旋風"],
  frost: ["냉기", "Frost", "冷気", "寒气", "寒氣"],
  fire: ["화염", "Flames", "火炎", "烈焰", "烈焰"],
  bolt: ["번개", "Lightning", "稲妻", "闪电", "閃電"],
  final: ["대폭발", "Massive blast", "大爆発", "大爆炸", "大爆炸"],
  preview: ["철권 시안 선택", "Choose an iron fist design", "鉄拳のデザインを選ぶ", "选择铁拳造型", "選擇鐵拳造型"],
  previous: ["이전 시안", "Previous design", "前のデザイン", "上一个造型", "上一個造型"],
  nextDesign: ["다음 시안", "Next design", "次のデザイン", "下一个造型", "下一個造型"],
  base: ["기본형 · 비교", "Standard · comparison", "基本型・比較用", "基础款 · 对照", "基本款 · 對照"],
  wire: ["철사 파마", "Wire perm", "針金パーマ", "铁丝烫发", "鐵絲燙髮"],
  hand: ["철근 가짜손", "Rebar hand", "鉄筋の義手", "钢筋假手", "鋼筋義手"],
  umbrella: ["우산 뼈다귀", "Umbrella ribs", "傘の骨", "伞骨", "傘骨"],
  canchain: ["깡통 팔", "Tin-can arm", "空き缶アーム", "罐头手臂", "罐頭手臂"],
  cutlery: ["급식 울버린", "Cafeteria Wolverine", "給食のウルヴァリン", "食堂金刚狼", "食堂金鋼狼"],
  // 그래픽이 꺼졌을 때
  stopped: ["화면이 멈췄습니다.\n새로고침하면 바로 이어집니다.\n그냥 두면 2분 안에 저절로 열립니다.", "The screen stopped.\nRefresh the page to pick up where you left off.\nIt will also reopen by itself within 2 minutes.", "画面が止まりました。\nページを再読み込みすると、すぐ続きから遊べます。\nそのまま待っても、2分以内に自動で開きます。", "画面停住了。\n刷新页面就能接着玩。\n等一会儿也行，2 分钟内会自动打开。", "畫面停住了。\n重新整理頁面就能接著玩。\n等一會兒也行，2 分鐘內會自動開啟。"],
  mustReload: ["화면을 다시 불러와야 합니다", "The screen needs to be reloaded.", "画面を再読み込みしてください。", "请重新加载画面。", "請重新載入畫面。"],
  reopen: ["다시 열기", "Reload", "再読み込み", "重新加载", "重新載入"],
  loadFailed: ["불러오기 실패: {0}", "Couldn’t load the game: {0}", "読み込みに失敗しました：{0}", "游戏加载失败：{0}", "遊戲載入失敗：{0}"],
};

const tags = ['ko', 'en', 'ja', 'zh-Hans', 'zh-Hant'];
const names = ['한국어', 'English', '日本語', '简体中文', '繁體中文'];
const storageKey = 'ironfist.language';
let choice = 'auto', column = 0, loadError = null;

export function languageTag() { return tags[column]; }
export function t(key, ...args) {
  const value = messages[key][column];
  return args.length ? value.replace(/\{(\d+)\}/g, (_, i) => args[i]) : value;
}
function browserLanguage() {
  for (const tag of [...(navigator.languages || []), navigator.language || '']) {
    const [base, ...parts] = tag.toLowerCase().split(/[-_]/);
    if (base === 'zh') return !parts.includes('hans') && parts.some(p => ['hant', 'tw', 'hk', 'mo'].includes(p)) ? 'zh-Hant' : 'zh-Hans';
    if (tags.includes(base)) return base;
  }
  return 'ko';
}
export function showLoadError(error) {
  console.error(error);
  loadError = error.message || String(error);
  const el = document.getElementById('err');
  el.textContent = t('loadFailed', loadError);
  el.style.display = 'block';
}
export function setupLanguage() {
  const button = document.getElementById('languageButton');
  const dialog = document.getElementById('languageDialog');
  const picker = document.getElementById('languagePicker');
  for (const [i, tag] of tags.entries()) {
    const option = new Option(names[i], tag);
    option.lang = tag;
    picker.add(option);
  }
  try { choice = localStorage.getItem(storageKey) || 'auto'; } catch {}
  function refresh() {
    if (!tags.includes(choice)) choice = 'auto';
    const detected = browserLanguage();
    column = tags.indexOf(choice === 'auto' ? detected : choice);
    document.documentElement.lang = languageTag();
    document.title = t('title');
    document.querySelector('[property="og:title"]').content = document.title;
    for (const el of document.querySelectorAll('[name="description"],[property="og:description"]')) el.content = t('description');
    for (const el of document.querySelectorAll('[data-msg]')) el.textContent = t(el.dataset.msg);
    for (const el of document.querySelectorAll('[data-label]')) el.setAttribute('aria-label', t(el.dataset.label));
    document.getElementById('arcadeFace').title = t('arcade');
    document.querySelector('.logo img').alt = document.title;
    document.getElementById('logoText').hidden = document.title === '鉄拳';
    button.textContent = names[column];
    button.setAttribute('aria-label', t('language') + ' · ' + names[column]);
    button.title = button.getAttribute('aria-label');
    picker.options[0].text = t('automatic') + ' · ' + names[tags.indexOf(detected)];
    picker.value = choice;
    if (loadError !== null) document.getElementById('err').textContent = t('loadFailed', loadError);
    window.dispatchEvent(new Event('ironfist-language'));
  }
  button.addEventListener('click', () => { dialog.showModal(); picker.focus(); });
  document.getElementById('languageReturn').addEventListener('click', () => dialog.close());
  picker.addEventListener('change', () => {
    choice = picker.value;
    try { localStorage.setItem(storageKey, choice); } catch {}
    refresh();
  });
  window.addEventListener('languagechange', refresh);
  window.addEventListener('storage', e => {
    if (e.key !== storageKey && e.key !== null) return;
    choice = e.newValue || 'auto';
    refresh();
  });
  refresh();
}
