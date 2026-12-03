/* ============================================================
   천기당 v2 — UI
   ============================================================ */
(function(){
'use strict';

/* ---------- utils ---------- */
function el(id){ return document.getElementById(id); }
function qs(s, r){ return (r || document).querySelector(s); }
function qsa(s, r){ return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
function esc(t){
  return String(t == null ? '' : t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
function fmt(n){ return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
function pad2(n){ return (n < 10 ? '0' : '') + n; }
var toastTimer = null;
function toast(msg){
  var t = el('toast'); if (!t) return;
  t.textContent = msg; t.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(function(){ t.classList.remove('on'); }, 3000);
}
function hideToast(){
  var t = el('toast'); if (!t) return;
  clearTimeout(toastTimer); t.classList.remove('on');
}
function copyText(v){
  try{
    if (navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(v).then(function(){ toast('번호를 복사했습니다.'); }, function(){ fallbackCopy(v); });
    } else fallbackCopy(v);
  }catch(e){ fallbackCopy(v); }
}
function fallbackCopy(v){
  var ta = document.createElement('textarea'); ta.value = v; ta.style.position = 'fixed'; ta.style.opacity = '0';
  document.body.appendChild(ta); ta.select();
  try{ document.execCommand('copy'); toast('번호를 복사했습니다.'); }catch(e){ toast('복사가 막혀 있어요.'); }
  ta.remove();
}

/* ---------- state ---------- */
var KAKAO_PAY_URL = 'https://qr.kakaopay.com/Fdgg58qaN';
var PLAN = {
  full: { name:'천기당 전체 풀이', price:9900,
    desc:'사주 15쪽 정밀 풀이 · 10년 대운 · 12개월 운세 · 재물운 · 신살 · PDF · 궁합·택일·작명·아이사주·타로',
    grants:['saju','two','vip'] }
};
var state = {
  tab: 'saju',
  cal: 'solar', leap: false, gender: 'm', hourIdx: 12,
  babyCal: 'solar', babyGender: 'm', babyHour: 12,
  m1gender: 'm', m2gender: 'f', ngender: 'm', event: 'move',
  saju: null, baby: null, match: null,
  ents: { saju: false, two: false, vip: false },
  theme: 'money', picked: [], tarotDone: false,
  payPlan: 'full', payTab: 'pay', payConsent: false, depositor: '',
  yearTab: 2026
};
var CODES = {
  'CHEONGI-SAJU-2026': 'full',
  'CHEONGI-TWO-2026': 'full',
  'CHEONGI-VIP-2026': 'full',
  'CHEONGIDANG': 'full'
};

function save(){
  try{
    // 생년월일은 저장하지 않습니다(브라우저 안에서만 계산). 잠금 해제 상태만 남깁니다.
    localStorage.setItem('cg_v2', JSON.stringify({ ents: state.ents }));
  }catch(e){}
}
function load(){
  try{
    var raw = localStorage.getItem('cg_v2');
    if (!raw) return;
    var o = JSON.parse(raw);
    // 생년월일은 폼에 되살리지 않습니다(개인정보 기본값 방지). 결제로 연 잠금 상태만 복원.
    if (o.ents) state.ents = Object.assign({ saju:false, two:false, vip:false }, o.ents);
    if (o.birth){ try{ localStorage.setItem('cg_v2', JSON.stringify({ ents: state.ents })); }catch(e){} }
  }catch(e){}
}
function currentBirth(){
  return {
    cal: state.cal,
    year: +(el('s-year').value || 0),
    month: +(el('s-month').value || 0),
    day: +(el('s-day').value || 0),
    hourIdx: state.hourIdx,
    leap: state.leap,
    gender: state.gender,
    name: el('s-name').value.trim(),
    concern: el('s-concern').value.trim()
  };
}
function has(level){
  if (level === 'saju') return state.ents.saju || state.ents.two || state.ents.vip;
  if (level === 'two') return state.ents.two || state.ents.vip;
  return state.ents.vip;
}

/* ---------- selects ---------- */
function fillYears(selId, from, to){
  var s = el(selId); s.innerHTML = '';
  var o0 = document.createElement('option'); o0.value = ''; o0.textContent = '년'; s.appendChild(o0);
  for (var y = to; y >= from; y--){
    var o = document.createElement('option'); o.value = y; o.textContent = y + '년';
    s.appendChild(o);
  }
}
function fillMonths(selId){
  var s = el(selId); s.innerHTML = '';
  var o0 = document.createElement('option'); o0.value = ''; o0.textContent = '월'; s.appendChild(o0);
  for (var m = 1; m <= 12; m++){
    var o = document.createElement('option'); o.value = m; o.textContent = m + '월';
    s.appendChild(o);
  }
}
function fillDays(selId, n){
  var s = el(selId), cur = +(s.value || 0);
  s.innerHTML = '';
  var o0 = document.createElement('option'); o0.value = ''; o0.textContent = '일'; s.appendChild(o0);
  for (var d = 1; d <= n; d++){
    var o = document.createElement('option'); o.value = d; o.textContent = d + '일';
    s.appendChild(o);
  }
  s.value = (cur && cur <= n) ? String(cur) : '';
}
function fillHours(selId){
  var s = el(selId); s.innerHTML = '';
  var o0 = document.createElement('option'); o0.value = '-1'; o0.textContent = '모름 (시간 없이)';
  s.appendChild(o0);
  HOURS.forEach(function(h, i){
    var o = document.createElement('option');
    o.value = i; o.textContent = h.h + ' ' + h.label + ' · ' + h.range;
    s.appendChild(o);
  });
}
function lunarDaysOf(y, m, leap){
  try{
    var c = new KoreanLunarCalendar();
    var leapMonth = c.getLunarIntercalationMonth(c.getLunarData(y));
    if (leap && leapMonth !== m) return 0;
    return c.getLunarMonthDays(y, m, !!leap);
  }catch(e){ return 30; }
}
function paintCalSeg(){
  qsa('[data-seg="cal"] button').forEach(function(b){
    var v = b.getAttribute('data-val');
    var on = (v === 'leap') ? (state.cal === 'lunar' && state.leap)
           : (v === 'lunar') ? (state.cal === 'lunar' && !state.leap)
           : (state.cal === 'solar');
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
}
function syncDays(prefix){
  var y = +el(prefix + '-year').value, m = +el(prefix + '-month').value;
  if (!y || !m){ fillDays(prefix + '-day', 31); return; }
  var isLunar = (prefix === 's') ? state.cal === 'lunar' : state.babyCal === 'lunar';
  var leap = (prefix === 's') ? state.leap : false;
  var n;
  if (isLunar){
    n = lunarDaysOf(y, m, leap);
    if (!n){ n = 30; }
  } else {
    n = new Date(y, m, 0).getDate();
  }
  fillDays(prefix + '-day', n);
  if (prefix === 's'){
    var lw = el('leap-wrap');
    if (isLunar){
      lw.classList.remove('hidden');
      var c = new KoreanLunarCalendar();
      var lm = c.getLunarIntercalationMonth(c.getLunarData(y));
      if (lm !== m && state.leap){
        state.leap = false; el('s-leap').checked = false;
        syncDays('s');
      }
      el('s-leap').parentElement.style.opacity = (lm === m) ? '1' : '.4';
      el('s-leap').disabled = (lm !== m);
    } else {
      lw.classList.add('hidden');
      state.leap = false; el('s-leap').checked = false;
    }
    paintCalSeg();
  }
}

/* ---------- segments ---------- */
function initSegs(){
  qsa('.seg').forEach(function(seg){
    var key = seg.getAttribute('data-seg');
    seg.addEventListener('click', function(ev){
      var b = ev.target.closest('button'); if (!b) return;
      qsa('button', seg).forEach(function(x){ x.setAttribute('aria-pressed', 'false'); });
      b.setAttribute('aria-pressed', 'true');
      var v = b.getAttribute('data-val');
      if (key === 'cal'){
        if (v === 'leap'){ state.cal = 'lunar'; state.leap = true; el('s-leap').checked = true; }
        else { state.cal = v; state.leap = false; el('s-leap').checked = false; }
        syncDays('s'); save();
      }
      if (key === 'gender') state.gender = v;
      if (key === 'bcal'){ state.babyCal = v; syncDays('b'); }
      if (key === 'bgender') state.babyGender = v;
      if (key === 'm1gender') state.m1gender = v;
      if (key === 'm2gender') state.m2gender = v;
      if (key === 'ngender') state.ngender = v;
      if (key === 'event'){ state.event = v; }
    });
  });
}

/* ---------- tabs ---------- */
function setTab(name, scroll){
  state.tab = name;
  qsa('[data-tab]').forEach(function(b){
    b.setAttribute('aria-selected', b.getAttribute('data-tab') === name ? 'true' : 'false');
  });
  qsa('.pane').forEach(function(p){
    p.classList.toggle('active', p.id === 'pane-' + name);
  });
  if (scroll){
    var y = el('workspace').getBoundingClientRect().top + window.pageYOffset - (window.innerWidth <= 760 ? 64 : 62);
    window.scrollTo({ top: y, behavior: 'smooth' });
  }
  if (name === 'today' && !qs('#today-out .card')) renderToday();
}
function initTabs(){
  qsa('[data-tab]').forEach(function(b){
    b.addEventListener('click', function(){ setTab(b.getAttribute('data-tab'), true); });
  });
  qsa('[data-goto]').forEach(function(b){
    b.addEventListener('click', function(){ setTab(b.getAttribute('data-goto'), true); });
  });
}

/* ---------- font size ---------- */
function initFontSize(){
  qsa('.fs-ctrl button').forEach(function(b){
    b.addEventListener('click', function(){
      qsa('.fs-ctrl button').forEach(function(x){ x.setAttribute('aria-pressed', 'false'); });
      b.setAttribute('aria-pressed', 'true');
      document.documentElement.style.setProperty('--fs-scale', b.getAttribute('data-fs'));
      try{ localStorage.setItem('cg_fs', b.getAttribute('data-fs')); }catch(e){}
    });
  });
  try{
    var v = localStorage.getItem('cg_fs');
    if (v){
      var b = qs('.fs-ctrl button[data-fs="' + v + '"]');
      if (b) b.click();
    }
  }catch(e){}
}

/* ---------- reaction (소름 돋아요) ---------- */
function initReaction(){
  var btn = el('react-btn'), txt = el('react-txt'), note = el('react-note'), cnt = el('react-count');
  if (!btn) return;
  var LS = 'cg_react', DONE = 'cg_react_done';
  var on = false, total = null, hitOnce = false;
  try { on = localStorage.getItem(LS) === '1'; hitOnce = localStorage.getItem(DONE) === '1'; } catch(e){}

  function paint(){
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    txt.textContent = on ? '소름 돋았어요' : '이 명식에 소름 돋았어요';
    note.textContent = on
      ? '공감을 남겼습니다 — 다음에 열어도 이 명식을 기억해 둘게요'
      : '아직 공감을 남기지 않으셨어요 — 첫 번째로 눌러 주세요';
    if (cnt) cnt.textContent = (typeof total === 'number' && total > 0) ? fmt(total) + '명이 공감했어요' : '';
  }
  function abacus(path){
    var API = 'https://abacus.jasoncameron.dev';
    return fetch(API + path, { cache: 'no-store', mode: 'cors', credentials: 'omit' })
      .then(function(r){ if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function(j){
        var v = j && (typeof j.value === 'number' ? j.value : j.count);
        if (typeof v !== 'number' || !isFinite(v)) throw new Error('bad');
        total = v; paint();
      })
      .catch(function(){});
  }
  abacus('/get/cheongidang-v2/hearts');
  btn.addEventListener('click', function(){
    on = !on;
    try { localStorage.setItem(LS, on ? '1' : '0'); } catch(e){}
    paint();
    if (on && !hitOnce){
      hitOnce = true;
      try { localStorage.setItem(DONE, '1'); } catch(e){}
      abacus('/hit/cheongidang-v2/hearts');
    }
  });
  paint();
}

/* ============================================================
   SAJU
   ============================================================ */
function sipsinLabel(s, gan, isDay){
  if (gan === null || gan === undefined) return '';
  if (isDay) return '일간 · 我';
  return sipsinOf(s.dGan, gan);
}
function pillarHTML(label, han, ko, sub, isDay, unknown){
  return '<div class="pillar' + (isDay ? ' day' : '') + '">' +
    '<div class="p-lab">' + label + (isDay ? ' <b>我</b>' : '') + '</div>' +
    (unknown
      ? '<div class="p-han" style="opacity:.35">—</div><div class="p-ko">모름</div><div class="p-ss dim">시간 없이</div>'
      : '<div class="p-han">' + han + '</div><div class="p-ko">' + ko + '</div><div class="p-ss' + (isDay ? '' : '') + '">' + sub + '</div>') +
    '</div>';
}
function renderSaju(s){
  var a = s.a;
  var p = s.a;
  var html = '';

  html += '<div class="card">';
  html += '<div class="card-head"><h3>' + (s.name ? esc(s.name) + ' 님의 명식' : '내 명식') + '</h3><span class="card-num">命式 · FREE</span></div>';
  html += '<div class="pillars">';
  html += pillarHTML('년주 年柱', GAN_H[s.yGan] + ZHI_H[s.yZhi], GAN_K[s.yGan] + ZHI_K[s.yZhi], sipsinLabel(s, s.yGan));
  html += pillarHTML('월주 月柱', GAN_H[s.mGan] + ZHI_H[s.mZhi], GAN_K[s.mGan] + ZHI_K[s.mZhi], sipsinLabel(s, s.mGan));
  html += pillarHTML('일주 日柱', GAN_H[s.dGan] + ZHI_H[s.dZhi], GAN_K[s.dGan] + ZHI_K[s.dZhi], '일간 · 我', true);
  html += pillarHTML('시주 時柱', s.hGan === null ? '' : GAN_H[s.hGan] + ZHI_H[s.hZhi], s.hGan === null ? '' : GAN_K[s.hGan] + ZHI_K[s.hZhi], sipsinLabel(s, s.hGan), false, s.hGan === null);
  html += '</div>';

  html += '<div class="meta-chips">';
  html += '<span class="chip"><b>' + (s.gender === 'm' ? '남' : '여') + '</b> · ' + (s.cal === 'lunar' ? '음력 입력' : '양력') + '</span>';
  html += '<span class="chip">' + s.solar.year + '.' + pad2(s.solar.month) + '.' + pad2(s.solar.day) + ' ' + s.hourRange + '</span>';
  if (s.lunar) html += '<span class="chip">음력 ' + s.lunar.year + '.' + s.lunar.month + '.' + s.lunar.day + (s.lunar.leap ? '(윤)' : '') + '</span>';
  html += '<span class="chip solid">' + s.termName + ' ' + s.termHan + ' 절입 기준</span>';
  html += '<span class="chip">일주 <b>' + GAN_H[s.dGan] + ZHI_H[s.dZhi] + '</b> · ' + GAN_K[s.dGan] + ZHI_K[s.dZhi] + '일</span>';
  html += '</div>';

  html += '<div class="essay">';
  html += '<h4>일간(日干) — ' + ELEM_KO[a.me] + ' · ' + GAN_H[s.dGan] + GAN_K[s.dGan] + '</h4>';
  html += '<p><b style="color:var(--gold-lt)">' + DAY_GAN_PROFILE[s.dGan].t + '</b> — ' + DAY_GAN_PROFILE[s.dGan].b + '</p>';
  html += '<h4>주의할 결</h4><p>' + DAY_GAN_PROFILE[s.dGan].s + '</p>';
  html += '<h4>빛나는 분야</h4><p>' + DAY_GAN_PROFILE[s.dGan].f + '</p>';
  html += '</div>';
  html += '</div>';

  // 오행
  html += '<div class="card">';
  html += '<div class="card-head"><h3>오행의 균형과 내 힘의 크기</h3><span class="card-num">FIVE ELEMENTS</span></div>';
  html += '<div class="bars">';
  for (var i = 0; i < 5; i++){
    var w = a.pct[i];
    html += '<div class="bar-row' + (a.counts[i] === a.counts[a.top] ? ' top' : '') + '">' +
      '<span class="bl"><span class="h" style="color:' + ELEM_COLOR[i] + '">' + ELEM_H[i] + '</span><span class="k">' + ELEM_KO[i] + '</span></span>' +
      '<span class="bar-track"><span class="bar-fill" data-w="' + w + '" style="background:linear-gradient(90deg,' + ELEM_COLOR[i] + '55,' + ELEM_COLOR[i] + ')"></span></span>' +
      '<span class="bv">' + w + '%</span></div>';
  }
  html += '</div>';
  html += '<div class="judge">';
  html += '<div class="judge-row"><b>' + a.kind + '</b> — 세운과 계절을 함께 따진 체력의 크기</div>';
  html += '<div class="judge-row">용신 <b>' + ELEM_KO[a.yong] + ' ' + ELEM_H[a.yong] + '</b> · 희신 <b>' + ELEM_KO[a.hee] + ' ' + ELEM_H[a.hee] + '</b></div>';
  html += '<div class="judge-row">가장 강한 기운 <b>' + ELEM_KO[a.top] + '</b> · 결핍 <b>' + (a.zeros.length ? a.zeros.map(function(z){ return ELEM_KO[z]; }).join(' · ') : '없음(고른 편)') + '</b></div>';
  if (a.johu !== null) html += '<div class="judge-row">조후 <b>' + ELEM_KO[a.johu] + '</b> — 계절의 온도를 맞추는 기운</div>';
  html += '</div>';
  html += '</div>';

  // 무료 다음 단계 안내
  html += '<div class="card no-print" style="border-color:rgba(216,178,94,.3)">' +
    '<div class="card-head"><h3>여기까지는 무료입니다</h3><span class="card-num">NEXT</span></div>' +
    '<p class="sec-sub" style="font-size:13px">이 명식의 <b style="color:var(--gold-lt)">10년 대운 · 2026~2027 12개월 운세 · 재물운 · 신살 · PDF 리포트</b>가 아래에 이어집니다. 정밀 사주 하나로 전부 열립니다.</p>' +
    '<div class="form-actions" style="margin-top:16px">' +
      '<button class="btn btn-gold" data-plan="full">전체 풀이 열기 · 9,900원</button>' +
      '<button class="btn btn-ghost" data-code-open>이용권 코드</button>' +
    '</div></div>';

  var ps = el('print-sub');
  if (ps) ps.textContent = (s.name ? s.name + ' 님 · ' : '') + s.solar.year + '.' + pad2(s.solar.month) + '.' + pad2(s.solar.day) + ' ' + s.hourRange +
    ' · ' + (s.gender === 'm' ? '남' : '여') + ' · ' + s.termName + ' 절입 기준 · ' + new Date().getFullYear() + '년 ' + (new Date().getMonth() + 1) + '월 인쇄';

  el('saju-out').innerHTML = html;
  el('saju-out').classList.remove('hidden');
  el('saju-empty').classList.add('hidden');

  setTimeout(function(){
    qsa('.bar-fill', el('saju-out')).forEach(function(b){ b.style.width = b.getAttribute('data-w') + '%'; });
  }, 60);

  renderSajuDeep(s);
  bindPlanButtons();
}

function moneyEssay(s){
  var a = s.a, jae = a.counts[a.jae], bi = a.counts[a.me], sik = a.counts[a.sik], gwan = a.counts[a.gwan];
  var t = [];
  if (jae >= 3) t.push('재성(財星)이 세게 앉은 명식입니다. 돈이 나를 찾아오는 구조라, 기회가 생기면 머뭇거리지 않고 받는 것이 이득입니다. 다만 돈이 들어오는 만큼 나가는 구멍도 함께 커지니, 통장을 하나는 절대 손대지 않는 자금으로 분리해 두세요.');
  else if (jae >= 1) t.push('재성이 무난하게 자리한 명식입니다. 한 방보다 반복되는 매출이 쌓이는 구조라, 단가보다 회전을 보는 편이 맞습니다. 미수금과 고정비를 정리하는 사람이 결국 이깁니다.');
  else t.push('재성이 겉으로 드러나지 않은 명식입니다. 돈은 실력과 사람을 통해 들어오는 구조라, 값을 먼저 올리기보다 신뢰를 쌓는 쪽이 오래갑니다. 대신 문서와 계약서를 반드시 남기세요 — 말로 한 약속은 이 명식에 남지 않습니다.');

  if (sik >= 2) t.push('식상(食傷)이 강해 내 손으로 만든 결과물이 곧 돈이 됩니다. 후기·현장 사진·설명처럼 내가 드러내는 모든 것이 매출로 이어지니, 홍보를 아끼지 마세요.');
  if (bi >= 3) t.push('비겁(比劫)이 강해 함께 벌면 커지지만, 동업·보증·지인 거래에서는 반드시 지분과 정산 규칙을 먼저 정해야 합니다.');
  if (gwan >= 3) t.push('관성(官星)이 강해 직함과 신용이 곧 자산입니다. 공적인 자리, 자격·인증, 관공서 인연에서 큰돈이 붙습니다.');

  var yong = a.yong;
  t.push('이 명식의 재물은 ' + ELEM_KO[yong] + '(' + ELEM_H[yong] + ') 기운을 채울 때 열립니다. ' + ELEM_LACK[yong] + '을 생활에 두면 돈이 새는 구멍이 좁아집니다.');
  var jaeElem = (a.me + 2) % 5;
  var luckyDae = (s.dw && s.dw.list ? s.dw.list.filter(function(d){
    return GAN_E[d.gan] === jaeElem || ZHI_E[d.zhi] === jaeElem || d.sipsin === '정재' || d.sipsin === '편재';
  }) : []);
  if (luckyDae.length){
    t.push('재물 대운은 ' + luckyDae.slice(0, 2).map(function(d){ return d.age + '–' + (d.age + 9) + '세(' + GAN_H[d.gan] + ZHI_H[d.zhi] + ')'; }).join(', ') + ' 구간입니다. 이때 벌어 둔 돈을 다음 구간의 씨앗으로 남기면 그릇이 커집니다.');
  }
  return t;
}
function loveEssay(s){
  var a = s.a, gwan = a.counts[a.gwan], jae = a.counts[a.jae];
  var t = [];
  if (s.gender === 'f'){
    if (gwan >= 2) t.push('관성(官星)이 자리해 인연이 일정한 틀 안에서 들어오는 명식입니다. 소개·직장·공적인 자리에서 만난 사람이 오래갑니다. 즉흥적인 만남보다 검증된 연결이 맞습니다.');
    else t.push('관성이 옅어 인연이 스스로 찾아오기보다 내가 움직여야 열리는 명식입니다. 조건을 넓게 두고 먼저 말을 거는 쪽이 유리합니다.');
  } else {
    if (jae >= 2) t.push('재성이 자리해 인연이 자연스럽게 따라오는 명식입니다. 다만 일이 바쁠수록 관계가 뒤로 밀리니, 만남의 날을 정해 두는 것이 답입니다.');
    else t.push('재성이 옅어 관계보다 일이 앞서는 명식입니다. 마음이 있어도 표현하지 않으면 상대는 모릅니다. 한 번 더 말해 주세요.');
  }
  t.push('일지 ' + ZHI_H[s.dZhi] + '의 사람은 ' + (['','','차분하고 속이 깊은','부드럽고 섬세한','표현이 분명한','현실감각이 밝은','정이 많고 따뜻한','중심이 반듯한','결단이 빠른','섬세하고 예민한','의리가 있는','책임감이 강한','생각이 깊은'][s.dZhi]) + ' 결을 가집니다. 이 결을 건드리지 않는 사람이 오래갑니다.');
  return t;
}
function workEssay(s){
  var a = s.a;
  var t = [];
  t.push('일간 ' + GAN_H[s.dGan] + '(' + ELEM_KO[a.me] + ')의 힘이 ' + a.kind + '한 명식이라, ' + (a.kind === '신강' ? '혼자 판을 끌고 갈 때 성과가 크고 조직 안에서는 답답함을 느낍니다. 내 이름을 걸 수 있는 일이 맞습니다.' : (a.kind === '신약' ? '혼자 밀기보다 좋은 동료·후원 속에서 힘이 나는 구조입니다. 판을 키우는 사람보다 옆에서 정확히 받쳐 주는 사람이 될 때 값이 오릅니다.' : '혼자와 함께의 균형이 맞는 구조입니다. 규모를 키울 때는 반드시 사람을 하나 더 두세요.')));
  t.push('용신 ' + ELEM_KO[a.yong] + ' 기운이 드는 달·해에 결정하면 일이 두 배로 풀립니다. ' + DAY_GAN_PROFILE[s.dGan].f + ' 쪽이 타고난 자리입니다.');
  t.push('올해는 ' + seunOf(s, 2026).sipsin + '의 해 — ' + (YEAR_BY_SIPSIN[seunOf(s, 2026).sipsin] || '').split('.')[0] + '.');
  return t;
}

function renderSajuDeep(s){
  var a = s.a, dw = s.dw, html = '';
  var gate = 'saju';
  var CTA = '<button class="btn btn-gold btn-sm" data-plan="full">전체 풀이 열기 · 9,900원</button>';
  html += concernNote(s);

  // ---------- A. 대운 + 12개월 ----------
  html += '<div class="locked card" data-gate="' + gate + '" style="margin-bottom:18px">';
  html += '<div class="lock-body">';
  html += '<div class="card-head"><h3>대운의 흐름 — 10년마다 바뀌는 판</h3><span class="card-num">10 YEARS</span></div>';
  html += '<p class="form-note" style="margin-bottom:14px">' + (dw.forward ? '순행' : '역행') + ' · 대운수 ' + dw.start + '세부터 10년 단위로 기운이 바뀝니다. 지금 나이의 대운을 기준으로 보세요.</p>';
  html += '<div class="dw-track">';
  var nowAge = new Date().getFullYear() - s.solar.year;
  dw.list.forEach(function(d){
    var isNow = nowAge >= d.age && nowAge < d.age + 10;
    html += '<div class="dw ' + d.grade + (isNow ? ' now' : '') + '">' +
      '<div class="age">' + d.age + '–' + (d.age + 9) + '세' + (isNow ? ' · 지금' : '') + '</div>' +
      '<div class="pz">' + GAN_H[d.gan] + ZHI_H[d.zhi] + '</div>' +
      '<div class="pk">' + GAN_K[d.gan] + ZHI_K[d.zhi] + ' · ' + d.sipsin + '</div>' +
      '<span class="tag">' + d.tag + '</span></div>';
  });
  html += '</div>';
  html += '<div class="card-head" style="margin:28px 0 4px"><h3>신년운세 — 12개월</h3><span class="card-num">YEARLY</span></div>';
  html += '<div id="months-host"></div>';
  html += '</div>';
  html += '<div class="lock-veil"><span class="lk"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 10.5V7.6a4.5 4.5 0 019 0v2.9"/><rect x="4.6" y="10.5" width="14.8" height="10.2" rx="2.6"/><circle cx="12" cy="15.6" r="1.15" fill="currentColor" stroke="none"/></svg></span><h4>10년 대운과 2026~2027 12개월 운세</h4><p>열 개의 대운과 스물네 달을 내 사주와 대조해, 잡을 달·피할 달과 그 달에 챙길 것을 한 줄씩 적어 드립니다.</p>' + CTA + '</div>';
  html += '</div>';

  // ---------- B. 재물 · 인연 · 직장 ----------
  var blocks = [
    { t:'정밀 재물운 — 돈의 그릇과 새는 구멍', en:'MONEY', ps: moneyEssay(s) },
    { t:'인연의 결 — 누구와 오래 가는가', en:'LOVE', ps: loveEssay(s) },
    { t:'직장·사업의 결 — 어디서 힘이 나는가', en:'WORK', ps: workEssay(s) }
  ];
  html += '<div class="locked card" data-gate="' + gate + '" style="margin-bottom:18px">';
  html += '<div class="lock-body">';
  blocks.forEach(function(b, i){
    html += '<div class="essay-block">';
    html += '<div class="card-head" style="margin:0 0 10px"><h3>' + b.t + '</h3><span class="card-num">' + b.en + '</span></div>';
    html += '<div class="essay" style="margin-top:0">';
    b.ps.forEach(function(x){ html += '<p>' + x + '</p>'; });
    html += '</div></div>';
  });
  html += '</div>';
  html += '<div class="lock-veil"><span class="lk"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 10.5V7.6a4.5 4.5 0 019 0v2.9"/><rect x="4.6" y="10.5" width="14.8" height="10.2" rx="2.6"/><circle cx="12" cy="15.6" r="1.15" fill="currentColor" stroke="none"/></svg></span><h4>재물운 · 인연 · 직장 풀이</h4><p>돈의 그릇과 새는 구멍, 인연의 결, 힘이 나는 일의 자리까지 15쪽 분량으로 풀어 드립니다.</p>' + CTA + '</div>';
  html += '</div>';

  // ---------- C. 신살 + PDF ----------
  html += '<div class="locked card" data-gate="' + gate + '" style="margin-bottom:18px">';
  html += '<div class="lock-body">';
  html += '<div class="card-head"><h3>타고난 살(煞)과 나를 돕는 귀인(貴人)</h3><span class="card-num">SPIRIT</span></div>';
  if (s.sal.length){
    html += '<div class="two-col">';
    s.sal.forEach(function(x){
      var info = SALINFO[x.key];
      html += '<div class="mini"><span class="mk">' + info.h + '</span><div class="mt"><b>' + info.k + '</b> ' +
        '<span style="font-size:10.5px;color:var(--muted-2)">' + (x.zhi !== null ? ZHI_H[x.zhi] + ' · ' : '') + x.where + '</span>' +
        '<p>' + info.desc + '</p></div></div>';
    });
    html += '</div>';
  } else {
    html += '<p class="form-note">두드러진 살은 없습니다. 대신 귀인이 조용히 붙는 명식이라, 막힐 때 도와주는 사람이 나타나는 쪽입니다.</p>';
  }
  html += '<div class="pdf-teaser">';
  html += '<div class="card-head" style="margin:28px 0 10px"><h3>정밀 리포트 (PDF)</h3><span class="card-num">PDF</span></div>';
  html += '<p class="sec-sub" style="font-size:13px">이 명식만을 위해 계산한 재물·인연·12개월 길흉·대운·신살 처방을 한 권으로 묶었습니다. 버튼을 누르면 브라우저의 PDF 저장·인쇄 창이 열립니다.</p>';
  html += '<div class="form-actions" style="margin-top:14px"><button class="btn btn-gold" id="pdf-btn">PDF로 저장 / 인쇄</button></div>';
  html += '</div>';
  html += '</div>';
  html += '<div class="lock-veil"><span class="lk"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 10.5V7.6a4.5 4.5 0 019 0v2.9"/><rect x="4.6" y="10.5" width="14.8" height="10.2" rx="2.6"/><circle cx="12" cy="15.6" r="1.15" fill="currentColor" stroke="none"/></svg></span><h4>신살·귀인과 PDF 리포트</h4><p>도화·역마·화개·백호 같은 살과 천을·문창 귀인이 내 기둥 어디에 앉았는지, 그리고 한 권의 PDF까지.</p>' + CTA + '</div>';
  html += '</div>';

  // ---------- E. 외모·점 + 개운 배경화면 ----------
  html += '<div class="locked card" data-gate="' + gate + '" style="margin-bottom:18px">';
  html += '<div class="lock-body">';
  html += lookBlock(s);
  html += wallBlock(s);
  html += '</div>';
  html += '<div class="lock-veil"><span class="lk"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 10.5V7.6a4.5 4.5 0 019 0v2.9"/><rect x="4.6" y="10.5" width="14.8" height="10.2" rx="2.6"/><circle cx="12" cy="15.6" r="1.15" fill="currentColor" stroke="none"/></svg></span><h4>외모·점과 개운 배경화면</h4><p>적정 몸무게·살릴 점·말버릇과 용신 기운을 담은 배경화면 5종까지 한 번에 열립니다.</p>' + CTA + '</div>';
  html += '</div>';

  var host = el('saju-deep');
  host.innerHTML = html;
  host.classList.remove('hidden');

  renderMonths(s);
  applyLocks();
  bindPlanButtons();
  var pb = el('pdf-btn');
  if (pb) pb.addEventListener('click', function(){ window.print(); });
}

function renderMonths(s){
  var host = el('months-host');
  if (!host) return;
  var y = state.yearTab;
  var list = monthFortuneOf(s, y);
  var seun = seunOf(s, y);
  var h = '<div class="year-switch" role="group" aria-label="연도 선택">' +
    '<button data-year="2026" aria-pressed="' + (y === 2026) + '">2026 병오년</button>' +
    '<button data-year="2027" aria-pressed="' + (y === 2027) + '">2027 정미년</button></div>';
  h += '<div class="essay" style="margin:16px 0 18px"><h4>세운 — ' + y + '년 ' + GAN_H[seun.gan] + ZHI_H[seun.zhi] + '년 · ' + seun.sipsin + '</h4><p>' + (seun.text || '') + '</p></div>';
  h += '<div class="months">';
  list.forEach(function(m){
    h += '<div class="mo-card ' + m.grade + '">' +
      '<div class="mh"><span class="mm">' + m.label + '</span><span class="mp">' + m.gz + '</span></div>' +
      '<span class="mbadge"><i class="cdot"></i>' + (m.grade === 'good' ? '잡을 달' : (m.grade === 'care' ? '피할 달' : '평온한 달')) + '</span>' +
      '<div class="mtip">' + m.tip + '</div></div>';
  });
  h += '</div>';
  host.innerHTML = h;
  qsa('[data-year]', host).forEach(function(b){
    b.addEventListener('click', function(){
      state.yearTab = +b.getAttribute('data-year');
      renderMonths(s);
    });
  });
}

function birthMissing(b){
  return !(b.year >= 1900 && b.month >= 1 && b.day >= 1);
}
function onSubmitSaju(ev){
  ev.preventDefault();
  var birth = currentBirth();
  if (birthMissing(birth)){
    toast('생년월일을 먼저 골라 주세요.');
    if (!el('s-year').value) el('s-year').focus(); else if (!el('s-month').value) el('s-month').focus(); else el('s-day').focus();
    return;
  }
  var s = buildSaju(birth);
  if (s.error){ toast(s.error); return; }
  state.saju = s;
  save();
  // 날짜 확인 토스트
  var msg = s.lunarNote ? '음력을 양력으로 바꿔 계산했습니다.' : '명식을 열었습니다.';
  renderSaju(s);
  toast(msg);
  setTab('saju', false);
  setTimeout(function(){
    var y = el('workspace').getBoundingClientRect().top + window.pageYOffset - (window.innerWidth <= 760 ? 64 : 62);
    window.scrollTo({ top: y, behavior: 'smooth' });
  }, 40);
  syncOtherPanels(s);
  renderToday();
}

/* ---------- 다른 탭에 내 명식 이어주기 ---------- */
function syncOtherPanels(s){
  if (!s) return;
  // 궁합 1번
  el('m1-name').value = s.name || '본인';
  el('m1-year').value = s.solar.year; el('m1-month').value = s.solar.month; el('m1-day').value = s.solar.day;
  el('m1-hour').value = s.hourIdx;
  qsa('[data-seg="m1gender"] button').forEach(function(b){ b.setAttribute('aria-pressed', b.getAttribute('data-val') === s.gender ? 'true' : 'false'); });
  state.m1gender = s.gender;
  // 이름 탭 안내
  var note = el('date-who');
  if (note) note.innerHTML = '내 명식 <b style="color:var(--gold-lt)">' + s.solar.year + '.' + pad2(s.solar.month) + '.' + pad2(s.solar.day) + ' ' + s.hourRange + '</b> 으로 계산합니다.';
}

/* ============================================================
   BABY
   ============================================================ */
function renderBaby(s){
  var a = s.a;
  var gen = DAY_GAN_PROFILE[s.dGan];
  var html = '';
  html += '<div class="card">';
  html += '<div class="card-head"><h3>' + (s.name ? esc(s.name) : '아이') + '의 명식</h3><span class="card-num">兒命 · FREE</span></div>';
  html += '<div class="pillars">';
  html += pillarHTML('년주 年柱', GAN_H[s.yGan] + ZHI_H[s.yZhi], GAN_K[s.yGan] + ZHI_K[s.yZhi], sipsinLabel(s, s.yGan));
  html += pillarHTML('월주 月柱', GAN_H[s.mGan] + ZHI_H[s.mZhi], GAN_K[s.mGan] + ZHI_K[s.mZhi], sipsinLabel(s, s.mGan));
  html += pillarHTML('일주 日柱', GAN_H[s.dGan] + ZHI_H[s.dZhi], GAN_K[s.dGan] + ZHI_K[s.dZhi], '일간 · 我', true);
  html += pillarHTML('시주 時柱', s.hGan === null ? '' : GAN_H[s.hGan] + ZHI_H[s.hZhi], s.hGan === null ? '' : GAN_K[s.hGan] + ZHI_K[s.hZhi], sipsinLabel(s, s.hGan), false, s.hGan === null);
  html += '</div>';
  html += '<div class="essay"><h4>타고난 기질</h4><p><b style="color:var(--gold-lt)">' + gen.t + '</b> — ' + gen.b + '</p>';
  html += '<p style="margin-top:8px">' + ELEM_TRAIT[a.me] + '이 아이의 중심입니다. ' + (a.kind === '신강' ? '기운이 센 편이라 자기 주장이 또렷하고, 혼자 해내는 일에서 특히 자신감이 붙습니다.' : a.kind === '신약' ? '기운이 섬세한 편이라 주변의 온도에 민감합니다. 칭찬 한 마디가 오래 남는 아이입니다.' : '기운이 고른 편이라 상황에 따라 유연하게 적응합니다.') + '</p></div>';
  html += '</div>';

  html += '<div class="locked card" data-gate="vip">';
  html += '<div class="lock-body">';
  html += '<div class="card-head"><h3>적성과 재능 — 커서 빛날 자리</h3><span class="card-num">APTITUDE</span></div>';
  html += '<div class="essay">';
  html += '<p>' + gen.f + ' 쪽에서 힘이 납니다. ' + (a.counts[a.sik] >= 2 ? '식상이 강해 만들고 표현하는 일에서 재능이 먼저 드러납니다. 그림·글·음악·요리처럼 손으로 결과를 남기는 활동을 일찍 접하게 해 주세요.' : '관성이 자리해 규칙과 역할을 이해하는 힘이 좋습니다. 정해진 규칙 안에서 인정받는 경험이 자신감의 바탕이 됩니다.') + '</p>';
  html += '<p>오행에서 ' + ELEM_KO[a.top] + ' 기운이 가장 강해, ' + ELEM_TRAIT[a.top] + '이 아이의 무기입니다. 반대로 ' + (a.zeros.length ? ELEM_KO[a.zeros[0]] + ' 기운이 비어 있어 ' + ELEM_LACK[a.zeros[0]] + '을 생활에 두면 마음이 편안해집니다.' : '오행이 고르게 채워져 있어 한쪽으로 치우치지 않습니다.') + '</p>';
  html += '<h4>학업의 결</h4>';
  html += '<p>' + (a.counts[a.in_] >= 2 ? '인성(印星)이 강해 배운 것을 오래 붙들고 있습니다. 스스로 정리하는 습관을 들이면 성적이 안정됩니다.' : a.counts[a.sik] >= 2 ? '식상이 강해 이해는 빠르지만 반복을 싫어합니다. 짧게 여러 번 나눠 공부하는 방식이 맞습니다.' : '기복 없이 꾸준한 편입니다. 대신 목표를 스스로 세우게 해 주세요 — 남이 정한 목표에는 힘이 붙지 않습니다.') + '</p>';
  html += '<h4>부모가 그날 쓸 수 있는 말</h4>';
  html += '<p>“네가 고른 거니까, 끝까지 해 보자.” — 이 아이는 스스로 고른 일에 책임을 지는 말에 가장 크게 반응합니다.</p>';
  html += '</div></div>';
  html += '<div class="lock-veil"><span class="lk"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 10.5V7.6a4.5 4.5 0 019 0v2.9"/><rect x="4.6" y="10.5" width="14.8" height="10.2" rx="2.6"/><circle cx="12" cy="15.6" r="1.15" fill="currentColor" stroke="none"/></svg></span><h4>아이사주 전체 풀이</h4><p>적성·재능·학업운과 부모가 쓸 말까지. 복채 9,900원 한 번이면 모든 메뉴가 열립니다.</p><button class="btn btn-gold btn-sm" data-plan="full">전체 풀이 열기 · 9,900원</button></div>';
  html += '</div>';

  el('baby-out').innerHTML = html;
  el('baby-out').classList.remove('hidden');
  el('baby-empty').classList.add('hidden');
  applyLocks();
  bindPlanButtons();
}
function onSubmitBaby(ev){
  ev.preventDefault();
  if (!el('b-year').value || !el('b-month').value || !el('b-day').value){ toast('아이의 생년월일을 골라 주세요.'); return; }
  var o = {
    cal: state.babyCal, year: +el('b-year').value, month: +el('b-month').value, day: +el('b-day').value,
    hourIdx: +el('b-hour').value, gender: state.babyGender, name: el('b-name').value.trim()
  };
  var s = buildSaju(o);
  if (s.error){ toast(s.error); return; }
  state.baby = s;
  renderBaby(s);
  toast('아이의 명식을 세웠습니다.');
}

/* ============================================================
   MATCH
   ============================================================ */
function onSubmitMatch(ev){
  ev.preventDefault();
  if (!el('m1-year').value || !el('m1-month').value || !el('m1-day').value){ toast('내 생년월일을 골라 주세요.'); return; }
  if (!el('m2-year').value || !el('m2-month').value || !el('m2-day').value){ toast('상대의 생년월일을 골라 주세요.'); return; }
  var a1 = buildSaju({
    cal: 'solar', year: +el('m1-year').value, month: +el('m1-month').value, day: +el('m1-day').value,
    hourIdx: +el('m1-hour').value, gender: state.m1gender, name: el('m1-name').value.trim() || '본인'
  });
  var a2 = buildSaju({
    cal: 'solar', year: +el('m2-year').value, month: +el('m2-month').value, day: +el('m2-day').value,
    hourIdx: +el('m2-hour').value, gender: state.m2gender, name: el('m2-name').value.trim() || '상대'
  });
  if (a1.error){ toast('본인 명식: ' + a1.error); return; }
  if (a2.error){ toast('상대 명식: ' + a2.error); return; }
  var m = matchOf(a1, a2);
  state.match = m;
  renderMatch(m);
}
function renderMatch(m){
  var h = '<div class="split rev">';
  h += '<div class="card">';
  h += '<div class="card-head"><h3>' + esc(m.s1.name) + ' · ' + esc(m.s2.name) + '</h3><span class="card-num">合 · MATCH</span></div>';
  h += '<div class="score-line">';
  h += '<div class="score-ring" style="--v:' + m.score + '"><div class="sv"><b>' + m.score + '</b><small>궁합 점수</small></div></div>';
  h += '<div style="min-width:180px;flex:1">';
  h += '<div class="chip solid" style="font-size:12.5px">' + m.grade + '</div>';
  h += '<p style="font-size:13px;color:var(--muted);margin-top:12px;line-height:1.8">' + m.advice + '</p>';
  h += '</div></div>';
  h += '<div class="meta-chips">';
  h += '<span class="chip">' + esc(m.s1.name) + ' ' + GAN_H[m.s1.dGan] + ZHI_H[m.s1.dZhi] + '일</span>';
  h += '<span class="chip">' + esc(m.s2.name) + ' ' + GAN_H[m.s2.dGan] + ZHI_H[m.s2.dZhi] + '일</span>';
  h += '<span class="chip">' + ELEM_KO[m.s1.a.me] + ' · ' + ELEM_KO[m.s2.a.me] + '</span>';
  h += '</div></div>';

  h += '<div class="card locked" data-gate="vip">';
  h += '<div class="lock-body">';
  m.sections.forEach(function(x){
    h += '<div class="essay" style="margin-top:16px"><h4>' + x.h + ' — ' + x.b + '</h4><p>' + x.p + '</p></div>';
  });
  h += '</div>';
  h += '<div class="lock-veil"><span class="lk"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 10.5V7.6a4.5 4.5 0 019 0v2.9"/><rect x="4.6" y="10.5" width="14.8" height="10.2" rx="2.6"/><circle cx="12" cy="15.6" r="1.15" fill="currentColor" stroke="none"/></svg></span><h4>궁합 상세 풀이</h4><p>오행 상생·상극, 일지의 합과 충, 재물의 결까지 두 사람 몫으로 풀어 드립니다.</p><button class="btn btn-gold btn-sm" data-plan="full">전체 풀이 열기 · 9,900원</button></div>';
  h += '</div></div>';

  el('match-out').innerHTML = h;
  applyLocks(); bindPlanButtons();
  setTimeout(function(){
    var r = qs('#match-out .score-ring');
    if (r) r.style.background = 'conic-gradient(var(--gold) ' + m.score + '%, rgba(246,241,230,.08) 0)';
  }, 50);
  toast('궁합을 계산했습니다.');
}

/* ============================================================
   TODAY
   ============================================================ */
function renderToday(){
  var s = state.saju;
  var now = new Date();
  var f = todayFortune(s, now);
  var wd = ['일','월','화','수','목','금','토'][now.getDay()];
  var h = '<div class="today-grid"><div class="card">';
  h += '<div class="card-head"><h3>' + now.getFullYear() + '.' + pad2(now.getMonth() + 1) + '.' + pad2(now.getDate()) + ' (' + wd + ')</h3><span class="card-num">今日 · FREE</span></div>';
  h += '<div class="score-line">';
  h += '<div class="score-ring" style="--v:' + f.score + '"><div class="sv"><b>' + f.score + '</b><small>오늘의 점수</small></div></div>';
  h += '<div style="flex:1;min-width:160px">';
  h += '<div class="chip solid" style="font-size:12.5px">' + f.gradeText + '</div>';
  h += '<div class="meta-chips" style="margin-top:10px">';
  h += '<span class="chip">일진 <b>' + f.gz + '일</b></span>';
  if (f.lunar) h += '<span class="chip">음력 ' + f.lunar.month + '.' + f.lunar.day + '</span>';
  if (f.sipsin) h += '<span class="chip">' + f.sipsin + '</span>';
  h += '</div></div></div>';

  h += '<div class="essay" style="margin-top:18px">';
  f.lines.forEach(function(l){ h += '<h4>' + l.t + '</h4><p>' + l.v + '</p>'; });
  h += '</div>';

  h += '<div class="luck-grid">';
  h += '<div class="luck-cell"><div class="ll">행운의 색</div><div class="lv"><span class="swatch" style="background:' + f.luck.hex + '"></span>' + f.luck.name + '</div></div>';
  h += '<div class="luck-cell"><div class="ll">행운의 숫자</div><div class="lv">' + f.luck.num + '</div></div>';
  h += '<div class="luck-cell"><div class="ll">행운의 방위</div><div class="lv">' + f.luck.dir + '</div></div>';
  h += '</div>';

  h += '<div class="essay" style="margin-top:16px"><h4>오늘 챙길 것</h4><p>' + f.luck.item + '. ' + (f.grade === 'strong' ? '오늘은 미루지 말고 밀어붙이세요 — 미뤄 둔 연락과 결정을 처리하기 좋은 날입니다.' : f.grade === 'care' ? '오늘은 세게 밀지 마세요. 큰 결정은 하루 미루고, 몸을 먼저 챙기는 쪽이 이깁니다.' : '오늘은 흐름을 타면 됩니다. 하던 일을 이어가고 새 일은 내일로 넘기세요.') + '</p></div>';

  h += '<div class="hours-line">';
  if (f.goodHours.length){
    f.goodHours.slice(0, 3).forEach(function(x){ h += '<span class="hour-pill good">잡을 시간 · ' + x.label + ' ' + x.range + '</span>'; });
  }
  if (f.careHours.length){
    f.careHours.slice(0, 3).forEach(function(x){ h += '<span class="hour-pill">피할 시간 · ' + x.label + ' ' + x.range + '</span>'; });
  }
  h += '</div>';
  h += '</div>';

  h += '<div class="card">';
  h += '<div class="card-head"><h3>오늘의 일진 읽기</h3><span class="card-num">每日</span></div>';
  h += '<div class="essay">';
  h += '<p>오늘은 ' + GAN_H[f.gan] + ZHI_H[f.zhi] + '일입니다. ' + GAN_H[f.gan] + '은 ' + ELEM_KO[GAN_E[f.gan]] + '(' + ELEM_H[GAN_E[f.gan]] + ') 기운, ' + ZHI_H[f.zhi] + '은 ' + ELEM_KO[ZHI_E[f.zhi]] + '(' + ELEM_H[ZHI_E[f.zhi]] + ') 기운을 띱니다.</p>';
  var dayMood = f.grade === 'strong'
    ? '오늘은 내 기운이 앞서는 날입니다. 미뤄 둔 결정을 오늘 처리하면 결과가 남습니다.'
    : f.grade === 'care'
      ? '오늘은 기운이 눌리는 날입니다. 큰 계약이나 큰 지출은 하루 미루는 편이 안전합니다.'
      : '오늘은 특별히 튀지도 눌리지도 않는 날입니다. 하던 일의 속도를 그대로 유지하세요.';
  h += '<p>' + dayMood + '</p>';
  h += '</div></div>';

  h += '<div class="card">';
  h += '<div class="card-head"><h3>하루 세 번, 기운 맞추기</h3><span class="card-num">TIP</span></div>';
  h += '<div class="mini-list">';
  h += '<div class="mini"><span class="mk">早</span><div class="mt"><b>아침 — 방향 잡기</b><p>' + f.luck.dir + ' 방향으로 창을 열거나 잠깐 서 보세요. 오늘의 결정은 오전에 하는 편이 낫습니다.</p></div></div>';
  h += '<div class="mini"><span class="mk">晝</span><div class="mt"><b>낮 — 사람 만나기</b><p>' + (f.grade === 'strong' ? '오늘은 사람을 만나면 이득입니다. 미뤄 둔 연락을 지금 하세요.' : '오늘은 사람을 줄이고 하던 일을 마무리하는 쪽이 낫습니다.') + '</p></div></div>';
  h += '<div class="mini"><span class="mk">夜</span><div class="mt"><b>밤 — 정리</b><p>' + f.luck.item + '. 잠들기 전 오늘 쓴 돈과 내일 할 일 하나만 적어 두세요.</p></div></div>';
  h += '</div></div></div>';

  el('today-out').innerHTML = h;
}

/* ============================================================
   DATE
   ============================================================ */
function onSubmitDate(ev){
  ev.preventDefault();
  var parts = el('d-month').value.split('-');
  var y = +parts[0], m = +parts[1];
  var s = state.saju;
  var res = dateScan(s, state.event, y, m);
  renderDate(res);
}
function dateLabel(d, wd){
  return d + '일 · ' + ['일','월','화','수','목','금','토'][wd];
}
function renderDate(res){
  var meta = EVENT_META[res.event];
  var head = '<div class="card">';
  head += '<div class="card-head"><h3>' + res.year + '년 ' + res.month + '월 · ' + meta.k + ' 길일</h3><span class="card-num">' + meta.h + '</span></div>';
  head += '<p class="form-note" style="margin-bottom:16px">' + (res.hasSaju ? '내 명식의 용신과 일지 충을 함께 따졌습니다.' : '명식 없이 일반 길일 기준으로 골랐습니다. 사주 탭에서 생년월일시를 넣으면 내 사주에 맞춰 다시 계산됩니다.') + '</p>';
  head += '<div class="date-list">';
  res.good.forEach(function(x, i){
    head += '<div class="date-item' + (i === 0 ? ' best' : '') + '">' +
      '<div class="dd">' + dateLabel(x.d, x.wd) + '<small>' + x.gz + '일' + (x.lunar ? ' · 음력 ' + x.lunar.month + '.' + x.lunar.day : '') + '</small></div>' +
      '<div class="dr">' + (x.reasons.length ? x.reasons.slice(0, 2).join(' · ') : meta.tip + '에 무난한 날') + '</div>' +
      '<span class="ds">' + (i === 0 ? '가장 좋은 날' : '길일') + '</span></div>';
  });
  head += '</div>';
  head += '<div class="card-head" style="margin:26px 0 12px"><h3 style="font-size:14px">피할 날</h3><span class="card-num" style="color:#c08484">AVOID</span></div>';
  head += '<div class="date-list">';
  res.bad.forEach(function(x){
    head += '<div class="date-item"><div class="dd">' + dateLabel(x.d, x.wd) + '<small>' + x.gz + '일</small></div>' +
      '<div class="dr">' + (x.reasons.length ? x.reasons.slice(0, 2).join(' · ') : '기운이 무거운 날') + '</div>' +
      '<span class="ds" style="background:rgba(160,96,96,.18);color:#e3b7b7">피함</span></div>';
  });
  head += '</div>';
  head += '<p class="form-note" style="margin-top:16px">※ 택일은 전통 명리의 참고 기준입니다. 계약·이사 일정은 상대방과 현실 조건을 함께 보고 정하세요.</p>';
  head += '</div>';

  if (has('vip')){
    el('date-out').innerHTML = head;
  } else {
    var preview = '<div class="card" style="margin-bottom:16px">' +
      '<div class="card-head"><h3>가장 좋은 날 한 곳</h3><span class="card-num">PREVIEW</span></div>' +
      '<div class="date-item best"><div class="dd">' + (res.good[0] ? dateLabel(res.good[0].d, res.good[0].wd) : '-') + '<small>' + (res.good[0] ? res.good[0].gz + '일' : '') + '</small></div>' +
      '<div class="dr">' + (res.good[0] && res.good[0].reasons.length ? res.good[0].reasons.slice(0, 2).join(' · ') : meta.tip + '에 무난한 날') + '</div>' +
      '<span class="ds">1위</span></div></div>';
    var locked = '<div class="locked card" data-gate="vip"><div class="lock-body">' + head + '</div>' +
      '<div class="lock-veil"><span class="lk"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 10.5V7.6a4.5 4.5 0 019 0v2.9"/><rect x="4.6" y="10.5" width="14.8" height="10.2" rx="2.6"/><circle cx="12" cy="15.6" r="1.15" fill="currentColor" stroke="none"/></svg></span><h4>길일 다섯 곳과 피할 날</h4><p>이유까지 붙여 다섯 곳을 골라 드리고, 피해야 할 날도 함께 짚어 드립니다. 복채 9,900원으로 열립니다.</p><button class="btn btn-gold btn-sm" data-plan="full">전체 풀이 열기 · 9,900원</button></div></div>';
    el('date-out').innerHTML = preview + locked;
  }
  applyLocks();
  bindPlanButtons();
}

/* ============================================================
   NAME
   ============================================================ */
function onSubmitName(ev){
  ev.preventDefault();
  if (!el('n-surname').value){ toast('성씨를 골라 주세요.'); return; }
  if (!el('n-given').value.trim()){ toast('이름을 넣어 주세요.'); return; }
  var surname = SURNAMES.find(function(x){ return x.k === el('n-surname').value; }) || SURNAMES[0];
  var d = diagnoseName(state.saju, surname, el('n-given').value.trim(), state.ngender);
  renderName(d);
}
function renderName(d){
  var h = '<div class="card">';
  h += '<div class="card-head"><h3>' + d.surname.k + '씨 이름 진단</h3><span class="card-num">名 · DIAGNOSIS</span></div>';
  h += '<div class="essay" style="margin-top:0">';
  h += '<h4>사주가 필요로 하는 기운</h4>';
  h += '<p>' + (state.saju ? '이 명식은 <b style="color:var(--gold-lt)">' + ELEM_KO[d.need] + '(' + ELEM_H[d.need] + ')</b> 기운이 약입니다. 이름에 이 기운을 세우면 사주의 빈 자리가 채워집니다. 이어서 <b style="color:var(--gold-lt)">' + ELEM_KO[d.alt] + '</b> 기운을 붙이면 균형이 잡힙니다.' : '사주를 먼저 넣으면 부족한 오행에 맞춰 이름을 고를 수 있습니다. 지금은 목(木)·수(水) 기본값으로 보여 드립니다.') + '</p>';
  if (d.current){
    h += '<h4>지금 이름의 발음오행</h4>';
    h += '<p>' + d.current.pairs.map(function(p){ return p.t; }).join(' · ') + '</p>';
    h += '<p>' + (d.current.score > 0 ? '성씨에서 이름으로 기운이 이어지는 배열입니다. 발음오행은 나쁘지 않습니다.' : d.current.score === 0 ? '무난한 배열입니다. 나쁘지 않지만 사주를 채우는 힘은 약합니다.' : '발음오행에서 상극이 보입니다. 한 글자만 바꿔도 흐름이 달라집니다.') + '</p>';
  }
  h += '</div></div>';

  h += '<div class="locked card" data-gate="vip" style="margin-top:16px">';
  h += '<div class="lock-body">';
  h += '<div class="card-head"><h3>사주를 채우는 이름 다섯</h3><span class="card-num">5 NAMES</span></div>';
  h += '<div class="name-grid">';
  d.candidates.forEach(function(c, i){
    h += '<div class="name-card">';
    h += '<div class="nc-rank">' + (i + 1) + '</div>';
    h += '<div><div class="nc-name">' + c.reading + '</div><div class="nc-han">' + c.han + '</div>' +
      '<div class="nc-meta"><span>' + ELEM_KO[c.chars[0].e] + ' · ' + ELEM_KO[c.chars[1].e] + '</span><span>' + c.ev.jeong.n + '수 ' + c.ev.jeong.name + '(' + c.ev.jeong.grade + ')</span><span>' + c.chars[0].s + '+' + c.chars[1].s + '획</span></div>' +
      '<div class="nc-meta" style="margin-top:6px"><span style="background:none;padding:0;color:var(--muted-2);font-size:11px">' + c.meaning + '</span></div></div>';
    h += '<div class="nc-score"><b>' + c.score + '</b><small>종합</small></div>';
    h += '</div>';
  });
  h += '</div>';
  h += '<p class="form-note" style="margin-top:14px">※ 수리는 한자 획수 기준(원격·정격)입니다. 실제 작명은 가족이 부르는 소리와 한자 의미를 함께 봐야 하니, 후보 중 하나를 골라 상담으로 다듬으세요.</p>';
  h += '</div>';
  h += '<div class="lock-veil"><span class="lk"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 10.5V7.6a4.5 4.5 0 019 0v2.9"/><rect x="4.6" y="10.5" width="14.8" height="10.2" rx="2.6"/><circle cx="12" cy="15.6" r="1.15" fill="currentColor" stroke="none"/></svg></span><h4>개명·작명 5선</h4><p>부족한 오행을 채우는 한자와 발음오행, 81수리까지 함께 골라 드립니다.</p><button class="btn btn-gold btn-sm" data-plan="full">전체 풀이 열기 · 9,900원</button></div></div>';

  el('name-out').innerHTML = h;
  applyLocks(); bindPlanButtons();
}

/* ============================================================
   TAROT
   ============================================================ */
function buildFan(){
  var fan = el('fan');
  fan.innerHTML = '';
  state.picked = [];
  state.tarotDone = false;
  el('tarot-read').classList.add('hidden');
  el('tarot-empty').classList.remove('hidden');
  var N = TAROT.length;
  TAROT.forEach(function(c, i){
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'tcard';
    var rots = [-1.6, 1.1, -0.6, 1.8, -1.2, 0.7, -1.9, 1.4];
    b.style.setProperty('--rot', rots[i % rots.length] + 'deg');
    b.innerHTML = '<span class="face"><span class="star"></span><span class="glyph">' + c.g + '</span></span>';
    b.setAttribute('aria-label', '카드 ' + (i + 1));
    b.addEventListener('click', function(){ pickCard(i, b); });
    fan.appendChild(b);
  });
  updateSlots();
}
function updateSlots(){
  var host = el('slots');
  var labels = [['PAST','과거'],['PRESENT','현재'],['ADVICE','조언']];
  var h = '';
  labels.forEach(function(l, i){
    var p = state.picked[i];
    if (p){
      h += '<div class="slot filled"><span class="sl-lab">' + l[0] + ' · ' + l[1] + '</span>' +
        '<span class="c-glyph">' + p.card.g + '</span>' +
        '<span class="c-name">' + p.card.n + ' · ' + p.card.name + '</span>' +
        '<span class="c-en">' + p.card.en + '</span>' +
        '<span class="c-kw">' + p.card.k.join(' · ') + '</span></div>';
    } else {
      h += '<div class="slot"><span class="sl-lab">' + l[0] + '</span><span class="sl-hint">' + l[1] + '</span></div>';
    }
  });
  host.innerHTML = h;
  el('fan').classList.toggle('deck-done', state.picked.length >= 3);
  el('deck-hint').textContent = state.picked.length < 3
    ? '카드를 세 장 골라 주세요 (' + state.picked.length + ' / 3)'
    : '세 장이 모두 놓였습니다 — 해석을 확인하세요';
}
function pickCard(i, node){
  if (state.picked.length >= 3) return;
  if (state.picked.some(function(p){ return p.idx === i; })) return;
  state.picked.push({ idx: i, card: TAROT[i] });
  node.classList.add('picked');
  updateSlots();
  if (state.picked.length === 3) setTimeout(renderTarotReading, 520);
}
function themeText(c, theme){
  if (theme === 'love') return c.love;
  if (theme === 'today') return c.day;
  return c.money;
}
function renderTarotReading(){
  var t = state.theme;
  var tName = { love:'연애 · 인연', money:'재물 · 사업', work:'직장 · 진로', today:'오늘 하루' }[t];
  var pos = [
    { h:'과거 — 지금의 뿌리', en:'PAST' },
    { h:'현재 — 지금의 자리', en:'PRESENT' },
    { h:'조언 — 다음 한 수', en:'ADVICE' }
  ];
  var h = '<div class="eyebrow" style="font-size:10px;margin-bottom:6px">' + tName + ' · 3 CARD SPREAD</div>';
  state.picked.forEach(function(p, i){
    var c = p.card;
    var body = i === 2
      ? c.fix + ' ' + (c.p > 0 ? '카드가 정방향으로 놓였으니 이 조언을 그대로 밀어도 됩니다.' : '카드가 무거운 자리에 놓였습니다. 같은 조언이라도 서두르지 말고 한 번 쉬어 가며 하세요.')
      : themeText(c, t);
    h += '<div class="tr-block"><div class="tr-h"><b>' + pos[i].h + '</b><span>' + pos[i].en + ' · ' + c.en + '</span></div>' +
      '<div style="font-family:var(--serif);font-size:15px;color:var(--cream);margin-top:2px">' + c.n + ' (' + c.g + ') — ' + c.k.join(' · ') + '</div>' +
      '<p>' + body + '</p></div>';
  });
  var summary;
  var posCount = state.picked.filter(function(p){ return p.card.p > 0; }).length;
  var negCount = state.picked.filter(function(p){ return p.card.p < 0; }).length;
  if (posCount === 3) summary = '세 장이 모두 정방향입니다. 지금은 밀어붙이는 쪽이 맞습니다 — 다만 마지막 조언 카드의 문장을 그대로 실행하세요.';
  else if (negCount >= 2) summary = '무거운 카드가 두 장 이상 나왔습니다. 섣부른 결정은 피하고, 조언 카드가 말하는 정리 한 가지를 먼저 하세요.';
  else summary = '흐름이 반반입니다. 현재 카드가 말하는 자리를 붙잡고, 조언 카드의 한 문장만 실행하면 충분합니다.';
  h += '<div class="judge" style="margin-top:8px"><div class="judge-row"><b>종합</b></div><div class="judge-row" style="line-height:1.75">' + summary + '</div></div>';
  h += '<p class="form-note" style="margin-top:12px">※ 타로는 정답이 아니라 지금의 마음을 비추는 거울입니다. 결정의 마지막 기준은 언제나 당신의 현실입니다.</p>';
  el('tarot-read').innerHTML = h;
  el('tarot-read').classList.remove('hidden');
  el('tarot-empty').classList.add('hidden');
  state.tarotDone = true;
}

/* ============================================================
   PLAN / PAYMENT
   ============================================================ */
function bindPlanButtons(){
  // 위임으로 처리 (init에서 1회 등록)
}
/* PC용 QR 접이식 패널 */
function toggleQr(btn){
  var box = el('pay-qr');
  if (!box) return;
  var willOpen = box.hasAttribute('hidden');
  if (willOpen){ box.removeAttribute('hidden'); box.classList.add('in'); }
  else { box.setAttribute('hidden', ''); box.classList.remove('in'); }
  btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
  btn.classList.toggle('open', willOpen);
}
function openPay(planId, tab){
  hideToast();
  state.payPlan = planId;
  state.payTab = tab || 'pay';
  state.payConsent = false;
  renderPay();
  var root = el('modal-pay');
  root.classList.add('on');
  raiseModal(root);
  document.body.style.overflow = 'hidden';
  var m = qs('#modal-pay .modal');
  if (m) m.scrollTop = 0;
}

/* 마지막에 연 창이 가장 위에 오도록 */
var modalZ = 100;
function raiseModal(node){
  if (!node) return;
  modalZ += 2;
  node.style.zIndex = modalZ;
}

/* 모달 하나만 닫는다 — 결제 창 위에 약관 창이 겹쳐 열렸을 때 결제 창을 유지 */
function closeModals(only){
  if (only && only.closest) only = only.closest('.modal-root');
  if (only){ only.classList.remove('on'); }
  else { qsa('.modal-root').forEach(function(m){ m.classList.remove('on'); }); }
  if (!qs('.modal-root.on')) document.body.style.overflow = '';
}

/* 결제 창 공통 머리말 — 복채를 올려 주세요 / 리포트 이름 / 9,900원 */
function payHead(){
  return '<div class="pay-grip" aria-hidden="true"><i></i></div>' +
    '<p class="pay-eyebrow">복채를 올려 주세요</p>' +
    '<div class="pay-titlebar">' +
      '<h3 class="pay-title">천기당 정밀 사주 리포트</h3>' +
      '<span class="pay-amount"><b>9,900</b><i>원</i></span>' +
    '</div>' +
    '<p class="pay-meta">사주 15쪽 · 10년 대운 · 12개월 운세 · 재물운 · 신살 · 외모 · PDF</p>' +
    '<p class="pay-sub">결제하면 이 화면에서 바로 열립니다 · 이 기기에서 다시 보기 · 정기결제 없음</p>';
}

function payTrust(){
  return '<div class="pay-trust">' +
    '<p class="pt-line"><b>천기당</b> · 고객센터 <a href="sms:01064919566" class="pt-nowrap">010-6491-9566</a></p>' +
    '<p class="pt-links">' +
      '<button type="button" data-doc="refund">환불 안내</button>' +
      '<span aria-hidden="true">·</span>' +
      '<button type="button" data-doc="privacy">개인정보처리방침</button>' +
      '<span aria-hidden="true">·</span>' +
      '<button type="button" data-doc="terms">이용약관</button>' +
    '</p>' +
  '</div>';
}

/* 청약철회 동의 — 체크해야 결제·열기 버튼이 열린다 */
function payConsentBox(){
  return '<label class="pay-consent" id="pay-consent-row" for="pay-consent">' +
    '<input type="checkbox" id="pay-consent"' + (state.payConsent ? ' checked' : '') + '>' +
    '<span class="pc-txt">' +
      '<b>디지털 콘텐츠 — 열람·다운로드 후 청약철회(환불) 제한에 동의합니다</b>' +
      '<small>전자상거래법 제17조 제2항 제5호 · 열람 전 7일 이내에는 전액 환불</small>' +
    '</span>' +
  '</label>';
}

function renderPay(){
  var h = payHead();
  h += '<div class="pay-tabs" role="tablist" aria-label="결제 수단">' +
    '<button type="button" role="tab" data-paytab="pay" aria-selected="' + (state.payTab === 'pay') + '">카카오페이 송금</button>' +
    '<button type="button" role="tab" data-paytab="code" aria-selected="' + (state.payTab === 'code') + '">이용권 코드</button></div>';

  h += '<div class="modal-body pay-body">';
  if (state.payTab === 'pay'){
    h += '<div class="kpay">' +
      '<div class="kpay-head">' +
        '<span class="kpay-mark" aria-hidden="true">K</span>' +
        '<span class="kpay-name">카카오페이 송금</span>' +
        '<span class="kpay-price"><b>9,900</b>원</span>' +
      '</div>' +
      '<p class="kpay-desc">버튼을 누르면 카카오페이 송금 화면이 열립니다. 금액이 <b>9,900원</b>인지 확인한 뒤 보내 주세요.</p>' +
      '<a class="btn btn-kakao btn-block" data-kakao-link href="' + KAKAO_PAY_URL + '" target="_blank" rel="noopener noreferrer">💛 카카오페이로 9,900원 복채 보내기</a>' +
      '<button type="button" class="pay-qr-toggle" data-qr-toggle aria-expanded="false">' +
        '<span>PC에서 보신다면 — QR로 스캔</span><i aria-hidden="true">▾</i></button>' +
      '<div class="kpay-qr" id="pay-qr" hidden>' +
        '<span class="kqr-tile"><img src="assets/kakaopay_qr.png" alt="카카오페이 9,900원 복채 송금 QR코드" width="116" height="116"></span>' +
        '<div class="kpay-qr-txt"><b>휴대폰 카메라 · 카카오톡으로 스캔</b><span>9,900원 송금 화면이 바로 열립니다.</span></div>' +
      '</div>' +
      '<label class="pay-field" for="pay-depositor">' +
        '<span>입금자명 <i>선택 · 보내는 사람 이름</i></span>' +
        '<input class="ctrl" id="pay-depositor" type="text" maxlength="20" autocomplete="off" placeholder="예: 홍길동">' +
      '</label>' +
      '<p class="pay-dep-note" id="pay-dep-note" hidden></p>' +
      payConsentBox() +
      '<button type="button" class="btn btn-gold btn-block pay-cta' + (state.payConsent ? '' : ' is-wait') + '" data-paid aria-disabled="' + (state.payConsent ? 'false' : 'true') + '">송금 완료 · 전체 풀이 열기</button>' +
      '<p class="pay-hint" id="pay-hint">' + (state.payConsent ? '송금을 마치신 뒤 위 버튼을 누르면 잠금이 바로 풀립니다.' : '위 안내에 동의하시면 결제 버튼이 열립니다.') + '</p>' +
      '</div>';
  } else {
    h += '<div class="kpay kpay-code">' +
      '<div class="kpay-head">' +
        '<span class="kpay-mark code-mark" aria-hidden="true">票</span>' +
        '<span class="kpay-name">이용권 코드 등록</span>' +
        '<span class="kpay-price"><b>한 번</b></span>' +
      '</div>' +
      '<p class="kpay-desc">발급받으신 <b>이용권 코드</b>를 넣어 주세요. 코드 하나로 전체 풀이가 바로 열립니다.</p>' +
      '<div class="code-row"><input class="ctrl" id="code-input" placeholder="CHEONGI-XXXX-2026" autocomplete="off"><button class="btn btn-gold btn-sm" type="button" data-code-submit>등록</button></div>' +
      '<p class="code-hint">코드는 복채를 보내신 분께 따로 발급됩니다. 결제 상태를 지우려면 브라우저 저장 데이터를 삭제하시면 됩니다.</p>' +
      '</div>';
  }
  h += '</div>';
  h += payTrust();
  el('pay-body').innerHTML = h;

  var inp = el('code-input');
  if (inp) inp.addEventListener('keydown', function(e){ if (e.key === 'Enter') submitCode(); });

  var dep = el('pay-depositor');
  if (dep){
    dep.value = state.depositor || '';
    paintDepositor();
    dep.addEventListener('input', function(){
      state.depositor = dep.value.trim();
      paintDepositor();
    });
  }
}

/* 입금자명을 적으면 안내 문구에 그대로 반영한다 (서버 전송·저장 없음) */
function paintDepositor(){
  var note = el('pay-dep-note');
  if (!note) return;
  var v = (state.depositor || '').trim();
  if (!v){ note.hidden = true; note.innerHTML = ''; return; }
  note.hidden = false;
  note.innerHTML = '입금자명 <b>' + esc(v) + '</b> 님으로 보내 주시면 송금 확인이 빠릅니다. <span>이름은 이 화면에서만 쓰이고 저장·전송되지 않습니다.</span>';
}

/* 동의 체크 → 결제 버튼 활성화 */
function paintConsent(){
  var on = !!state.payConsent;
  var cta = qs('[data-paid]');
  var kak = qs('[data-kakao-link]');
  var hint = el('pay-hint');
  if (cta){ cta.classList.toggle('is-wait', !on); cta.setAttribute('aria-disabled', on ? 'false' : 'true'); }
  if (hint) hint.textContent = on
    ? '송금을 마치신 뒤 위 버튼을 누르면 잠금이 바로 풀립니다.'
    : '위 안내에 동의하시면 결제 버튼이 열립니다.';
  var row = el('pay-consent-row');
  if (row && on) row.classList.remove('flash');
}
function needConsent(){
  var row = el('pay-consent-row');
  if (row){
    row.classList.remove('flash');
    void row.offsetWidth;
    row.classList.add('flash');
    try { row.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {}
  }
  toast('청약철회 제한 안내에 먼저 동의해 주세요.');
}

function paySuccessPanel(p){
  var dep = (state.depositor || '').trim();
  var h = '<div class="pay-done"><div class="tick">✓</div><h4>전체 풀이가 열렸습니다</h4>' +
    '<p class="pd-rows"><span>10년 대운 · 2026~2027 12개월 운세</span><span>재물운 · 신살 · 정밀 리포트(PDF)</span><span>궁합 · 택일 · 작명 · 아이사주 · 타로</span></p>' +
    '<p class="pd-receipt">복채 9,900원 · 카카오페이 송금' + (dep ? ' · 입금자명 ' + esc(dep) : '') + '</p>' +
    '<button class="btn btn-gold btn-block" data-pay-done style="margin-top:16px">' + (state.saju ? '내 리포트 보기' : '무료 미리보기로 가기') + '</button>' +
    '<p class="pd-note">이 기기에서는 다시 열어도 잠금이 유지됩니다.</p></div>';
  el('pay-body').innerHTML = h;
}
function processingThenSuccess(p){
  el('pay-body').innerHTML = '<div class="pay-done"><div class="tick spin">✦</div><h4>복채를 확인하고 있어요</h4><p>잠금을 풀고 있습니다. 잠시만 기다려 주세요.</p></div>';
  setTimeout(function(){
    p.grants.forEach(function(g){ state.ents[g] = true; });
    save();
    applyLocks();
    if (state.match) renderMatch(state.match);
    // 잠금이 풀린 순간, 금빛 봉인이 열리는 환영 영상을 먼저 보여 준다.
    if (window.CG_FILM && window.CG_FILM.playUnlock) window.CG_FILM.playUnlock(function(){ paySuccessPanel(p); });
    else paySuccessPanel(p);
  }, 1000);
}

/* 잠금 해제 후 결과로 이동 */
function revealReport(){
  closeModals();
  setTab('saju', true);
  setTimeout(function(){
    var out = el('saju-out');
    var anchor = (out && !out.classList.contains('hidden')) ? out : el('saju-form');
    if (!anchor) return;
    var y = anchor.getBoundingClientRect().top + window.pageYOffset - (window.innerWidth <= 760 ? 124 : 100);
    window.scrollTo({ top: y, behavior: 'smooth' });
  }, 220);
}
function submitCode(){
  var v = (el('code-input').value || '').trim().toUpperCase();
  if (!v){ toast('코드를 입력해 주세요.'); return; }
  var g = CODES[v];
  if (!g){ toast('사용할 수 없는 코드입니다.'); return; }
  var p = PLAN[g];
  p.grants.forEach(function(x){ state.ents[x] = true; });
  save(); applyLocks();
  toast('이용권 코드가 확인되었습니다 — 전체 풀이 열림');
  if (window.CG_FILM && window.CG_FILM.playUnlock) window.CG_FILM.playUnlock(function(){ paySuccessPanel(p); });
  else paySuccessPanel(p);
}


/* ============================================================
   v3.1 — 2027 정미년 행운 카드 · 고민 코멘트 · 외모·점 · 개운 배경
   ============================================================ */
var ELEM_META = [
  { k:'목', h:'木', color:'#7fbf95', dir:'동쪽', item:'초록빛·화분·나무', word:'뻗어 나가는' },
  { k:'화', h:'火', color:'#e0785c', dir:'남쪽', item:'붉은 빛·촛불', word:'밝게 타오르는' },
  { k:'토', h:'土', color:'#d3b273', dir:'중앙', item:'황토빛·도자기', word:'단단히 쌓이는' },
  { k:'금', h:'金', color:'#dcdad0', dir:'서쪽', item:'흰빛·금속', word:'깨끗이 정리되는' },
  { k:'수', h:'水', color:'#7c9ad0', dir:'북쪽', item:'검푸른 빛·물', word:'깊게 흐르는' }
];

/* ---------- 2027 정미년 행운 두 가지 ---------- */
function luckyOf(s){
  var a = s.a;
  var list = monthFortuneOf(s, 2027);
  var best = null;
  list.forEach(function(m){
    if (m.grade === 'good' && (!best || m.note.indexOf('용신') >= 0)) best = m;
  });
  if (!best) best = list.filter(function(m){ return m.grade !== 'care'; })[0] || list[0];
  var yong = ELEM_META[a.yong];
  var seun = seunOf(s, 2027);
  return {
    month: best,
    yong: yong,
    seun: seun,
    line: GAN_H[s.dGan] + ZHI_H[s.dZhi] + '일 · 2027 ' + GAN_H[seun.gan] + ZHI_H[seun.zhi] + '년 ' + seun.sipsin
  };
}

function roundRect(ctx, x, y, w, h, r){
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawLuckyCard(s){
  var L = luckyOf(s);
  var W = 900, H = 1280;
  var c = document.createElement('canvas');
  c.width = W; c.height = H;
  var x = c.getContext('2d');

  var bg = x.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0b0812'); bg.addColorStop(0.55, '#1a1024'); bg.addColorStop(1, '#0a0710');
  x.fillStyle = bg; x.fillRect(0, 0, W, H);

  var glow = x.createRadialGradient(450, 300, 30, 450, 300, 620);
  glow.addColorStop(0, 'rgba(216,178,94,.26)');
  glow.addColorStop(0.55, 'rgba(216,178,94,.06)');
  glow.addColorStop(1, 'rgba(216,178,94,0)');
  x.fillStyle = glow; x.fillRect(0, 0, W, H);

  // 금테 두 겹
  x.strokeStyle = 'rgba(216,178,94,.75)'; x.lineWidth = 3;
  roundRect(x, 34, 34, W - 68, H - 68, 22); x.stroke();
  x.strokeStyle = 'rgba(216,178,94,.28)'; x.lineWidth = 1.4;
  roundRect(x, 50, 50, W - 100, H - 100, 16); x.stroke();

  x.textAlign = 'center';
  x.fillStyle = 'rgba(241,221,166,.92)';
  x.font = '500 30px "Noto Serif KR", serif';
  x.fillText('天 機 堂', 450, 124);
  x.fillStyle = 'rgba(246,241,230,.55)';
  x.font = '400 19px "Noto Sans KR", sans-serif';
  x.fillText('2027 丁未年 · 幸 運 符', 450, 160);

  // 일주 원형 인장
  x.beginPath(); x.arc(450, 402, 148, 0, Math.PI * 2);
  x.fillStyle = 'rgba(10,8,16,.72)'; x.fill();
  x.strokeStyle = 'rgba(216,178,94,.6)'; x.lineWidth = 2; x.stroke();
  x.beginPath(); x.arc(450, 402, 136, 0, Math.PI * 2);
  x.strokeStyle = 'rgba(216,178,94,.24)'; x.lineWidth = 1; x.stroke();
  x.fillStyle = '#f1dda6';
  x.font = '500 104px "Noto Serif KR", serif';
  x.fillText(GAN_H[s.dGan] + ZHI_H[s.dZhi], 450, 420);
  x.fillStyle = 'rgba(246,241,230,.5)';
  x.font = '400 18px "Noto Sans KR", sans-serif';
  x.fillText('日 柱', 450, 468);
  x.fillStyle = 'rgba(246,241,230,.34)';
  x.font = '400 17px "Noto Sans KR", sans-serif';
  x.fillText(s.solar.year + '.' + pad2(s.solar.month) + '.' + pad2(s.solar.day) + ' · ' + (s.gender === 'm' ? '남' : '여'), 450, 500);

  // 이름
  x.fillStyle = '#fbf6ea';
  x.font = '500 38px "Noto Serif KR", serif';
  x.fillText((s.name ? s.name + ' 님의 ' : '나의 ') + '정미년', 450, 606);
  x.fillStyle = 'rgba(246,241,230,.5)';
  x.font = '400 18px "Noto Sans KR", sans-serif';
  x.fillText(L.line, 450, 638);

  // 행운 두 가지
  function row(y, no, label, value, sub){
    x.strokeStyle = 'rgba(216,178,94,.3)'; x.lineWidth = 1;
    roundRect(x, 96, y, W - 192, 130, 14); x.stroke();
    x.textAlign = 'left';
    x.fillStyle = 'rgba(216,178,94,.75)';
    x.font = '500 18px "Noto Sans KR", sans-serif';
    x.fillText(no + '  ' + label, 128, y + 38);
    x.fillStyle = '#f1dda6';
    x.font = '500 38px "Noto Serif KR", serif';
    x.fillText(value, 128, y + 84);
    x.fillStyle = 'rgba(246,241,230,.62)';
    x.font = '400 17px "Noto Sans KR", sans-serif';
    x.fillText(sub, 128, y + 116);
    x.textAlign = 'center';
  }
  row(676, '①', '행운의 달', '2027년 ' + L.month.label + ' · ' + L.month.gz, L.month.note);
  row(818, '②', '나를 채우는 기운', L.yong.k + '(' + L.yong.h + ') · ' + L.yong.dir, L.yong.item + '을 곁에 두세요');

  // 꼬리말
  x.fillStyle = 'rgba(246,241,230,.4)';
  x.font = '400 17px "Noto Sans KR", sans-serif';
  x.fillText('복채 없이 나눠 드리는 무료 카드입니다 · 0원 · 가입 없이', 450, 1052);
  x.fillStyle = 'rgba(216,178,94,.55)';
  x.font = '400 16px "Noto Sans KR", sans-serif';
  x.fillText('입춘 기준 연주 · 24절기 월주 · JDN 일주 · 오호둔·오서둔 시간', 450, 1080);

  x.textAlign = 'center';
  x.fillStyle = 'rgba(216,178,94,.62)';
  x.font = '500 15px "Noto Sans KR", sans-serif';
  x.fillText('天機堂 · 천기당', 450, 1170);

  return c;
}

function renderLuckyCard(){
  var birth = currentBirth();
  if (birthMissing(birth)){ toast('행운 카드를 뽑으려면 생년월일을 먼저 골라 주세요.'); return; }
  var s = buildSaju(birth);
  if (s.error){ toast(s.error); return; }
  var canvas = drawLuckyCard(s);
  var url = canvas.toDataURL('image/png');
  var img = el('lucky-img'), empty = el('lucky-empty'), saveL = el('lucky-save');
  img.src = url;
  img.classList.remove('hidden');
  if (empty) empty.classList.add('hidden');
  saveL.href = url;
  saveL.setAttribute('download', '천기당_2027_정미년_행운카드' + (s.name ? '_' + s.name : '') + '.png');
  saveL.classList.remove('hidden');
  var note = el('lucky-note');
  if (note) note.textContent = (s.name ? s.name + ' 님' : '내') + ' 일주 ' + GAN_H[s.dGan] + ZHI_H[s.dZhi] + ' · 2027 정미년 행운 두 가지를 카드에 담았습니다. 이미지로 저장해 두세요.';
}

function initLucky(){
  var btn = el('lucky-make');
  if (!btn) return;
  btn.addEventListener('click', renderLuckyCard);
}

/* ---------- 고민 한 줄 맞춤 코멘트 ---------- */
function concernNote(s){
  var c = (s.concern || '').trim();
  if (!c) return '';
  var t = c;
  var a = s.a, yong = ELEM_META[a.yong];
  var advice;
  if (/돈|재물|수입|매출|월급|투자|빚|대출/.test(t))
    advice = '돈 문제는 ' + yong.k + ' 기운이 드는 달에 움직이면 회수율이 높습니다. 먼저 새는 구멍(고정비·미수금)을 막고, ' + yong.item + '을 곁에 두세요.';
  else if (/사업|장사|창업|가게|영업|일감|계약/.test(t))
    advice = '판을 넓히는 결정은 대운이 트이는 구간에, 사람을 들이는 결정은 ' + yong.k + ' 기운이 강한 달에 하세요. 말로 한 약속은 문서로 남기는 것이 이 명식에 특히 중요합니다.';
  else if (/이직|직장|회사|진로|취업|사직|퇴사/.test(t))
    advice = '지금 자리를 옮길지는 이직의 이익보다 몸이 버티는지를 먼저 보세요. ' + yong.k + ' 기운의 달에 면접·협상이 붙고, 서두른 이동은 되돌아오는 힘이 큽니다.';
  else if (/연애|결혼|이별|인연|배우자|남자친구|여자친구/.test(t))
    advice = '인연은 조건보다 결이 맞는지로 보세요. ' + yong.dir + ' 방향의 만남(모임·소개·출장)이 길하고, 감정이 앞설 때는 하루를 두고 답하는 편이 오래갑니다.';
  else if (/건강|몸|병|수술|다이어트|체중/.test(t))
    advice = '몸의 신호는 이 명식에서 ' + yong.k + ' 기운이 모자랄 때 먼저 흔들립니다. 잠과 물, ' + yong.item + '을 챙기고 무리한 단식·과로는 피하세요. (의학적 진단을 대체하지 않습니다.)';
  else if (/시험|공부|자격|합격|유학/.test(t))
    advice = '벼락치기보다 반복이 붙는 명식입니다. ' + yong.k + ' 기운의 달에 집중 구간을 몰아 두면 결과가 남습니다.';
  else if (/이사|집|부동산|전세|매수/.test(t))
    advice = '집은 값보다 방향과 채광을 보세요. ' + yong.dir + ' 쪽 창과 ' + yong.k + ' 기운의 마감이 이 명식에 맞습니다. 계약은 길일을 골라 서두르지 마세요.';
  else if (/자녀|아이|아들|딸|육아|학원/.test(t))
    advice = '아이 문제는 부모의 기대보다 아이의 결을 먼저 보세요. 이 명식은 밀어붙이는 방식보다 같이 해 보여 주는 쪽이 통합니다.';
  else
    advice = '그 고민은 ' + yong.k + ' 기운을 채우는 쪽에서 실마리가 풀립니다. 결정을 ' + yong.dir + ' 자리에서, 하루 두고 다시 보면 흔들림이 줄어듭니다.';
  return '<div class="card" style="border-color:rgba(216,178,94,.3);margin-bottom:18px">' +
    '<div class="card-head"><h3>물으신 고민에 대하여</h3><span class="card-num">Q</span></div>' +
    '<div class="essay" style="margin-top:0"><p><b style="color:var(--gold-lt)">“' + esc(t) + '”</b></p><p>' + advice + '</p></div></div>';
}

/* ---------- 외모·점 ---------- */
var LOOK_GAN = {
  '甲': { s:'곧은 큰 키', t:'키가 크고 곧은 골격' },
  '乙': { s:'가느다란 선', t:'가늘고 부드러운 선' },
  '丙': { s:'환한 이목구비', t:'이목구비가 또렷하고 환한 인상' },
  '丁': { s:'깊은 눈매', t:'눈매가 깊고 분위기가 부드러움' },
  '戊': { s:'듬직한 골격', t:'넓고 듬직한 골격' },
  '己': { s:'고른 살결', t:'살결이 고르고 단정한 인상' },
  '庚': { s:'각이 선 턱', t:'각이 선 얼굴과 단단한 턱' },
  '辛': { s:'고운 백색 피부', t:'결이 고운 백색 피부와 갸름한 선' },
  '壬': { s:'큰 눈과 넓은 흐름', t:'눈이 크고 흐름이 넓은 인상' },
  '癸': { s:'물기 어린 눈빛', t:'차분하고 물기 어린 눈빛' }
};
var LOOK_TALK = [
  '결론부터 말하는 습관 — 상대가 따라올 여지를 남겨 두면 신뢰가 커집니다.',
  '말끝을 흐리는 습관 — 한 번 더 분명히 맺어 주면 오해가 줄어듭니다.',
  '상대 말을 끊는 습관 — 한 박자 쉬어 듣는 것만으로 인연이 달라집니다.',
  '혼잣말로 정리하는 습관 — 그대로 꺼내 놓으면 사람이 모입니다.',
  '과하게 겸손해하는 습관 — 받은 칭찬은 그대로 받아 두세요.',
  '약속 시간을 앞당겨 잡는 습관 — 그 여유가 신용이 됩니다.',
  '농담으로 감정을 덮는 습관 — 한 번은 진심으로 말해 보세요.',
  '확인 질문을 반복하는 습관 — 한 번에 정리해 말하면 더 믿음이 갑니다.',
  '큰 소리로 웃는 습관 — 이 명식의 가장 큰 무기입니다. 아끼지 마세요.',
  '끝까지 듣고 답하는 습관 — 느려 보여도 가장 오래 신뢰를 쌓습니다.'
];
function lookBlock(s){
  var a = s.a;
  var baseH = s.gender === 'm' ? 172 : 160;
  var lo = Math.round(21 * baseH * baseH / 10000), hi = Math.round(23 * baseH * baseH / 10000);
  var dGanH = GAN_H[s.dGan];
  var idx = (s.dGan * 3 + s.dZhi) % LOOK_TALK.length;
  var face = LOOK_GAN[dGanH] || { s:'단정한 인상', t:'단정하고 결이 고른 인상' };
  var h = '<div class="card-head" style="margin:0 0 12px"><h3>외모·점 — 적정 몸무게와 살릴 점</h3><span class="card-num">LOOK</span></div>';
  h += '<div class="look-grid">' +
    '<div class="look"><span>적정 몸무게</span><b>' + lo + '~' + hi + 'kg</b><p>' + baseH + 'cm 기준(BMI 21~23). 이 명식은 급한 감량보다 ' + ELEM_META[a.yong].k + ' 기운을 채우는 식사·수면이 먼저입니다.</p></div>' +
    '<div class="look"><span>얼굴·인상</span><b>' + face.s + '</b><p>' + face.t + '. ' + ELEM_META[a.yong].item + ' 계열의 소품이 얼굴빛을 살립니다.</p></div>' +
    '<div class="look"><span>살릴 점</span><b>말버릇</b><p>' + LOOK_TALK[idx] + '</p></div>' +
    '</div>';
  return h;
}

/* ---------- 개운 배경화면 5종 ---------- */
var WALLS = [
  { name:'금빛 밤', han:'財', top:'#1a1409', mid:'#2b2010', bot:'#0a0805', tone:'rgba(241,221,166,.9)', line:'돈의 그릇을 넓히는 밤' },
  { name:'먹빛 물결', han:'運', top:'#080d16', mid:'#0f1a2b', bot:'#05070c', tone:'rgba(190,214,246,.9)', line:'깊은 물이 크게 흐른다' },
  { name:'붉은 노을', han:'緣', top:'#1c0d0c', mid:'#33150f', bot:'#0b0605', tone:'rgba(255,206,178,.9)', line:'붉은 인연이 오래 간다' },
  { name:'청록 새벽', han:'靜', top:'#08140f', mid:'#0d2419', bot:'#040a07', tone:'rgba(190,235,203,.9)', line:'고요할 때 길이 열린다' },
  { name:'백자 달', han:'成', top:'#121214', mid:'#20202a', bot:'#08080b', tone:'rgba(240,240,246,.92)', line:'맑게 비우면 이루어진다' }
];
function drawWall(kind){
  var w = WALLS[kind];
  var W = 1080, H = 1920;
  var c = document.createElement('canvas'); c.width = W; c.height = H;
  var x = c.getContext('2d');
  var g = x.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, w.top); g.addColorStop(0.52, w.mid); g.addColorStop(1, w.bot);
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  var rg = x.createRadialGradient(W / 2, H * 0.36, 40, W / 2, H * 0.36, H * 0.55);
  rg.addColorStop(0, w.tone.replace(/[\d.]+\)$/, '.16)'));
  rg.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = rg; x.fillRect(0, 0, W, H);
  x.textAlign = 'center';
  x.fillStyle = w.tone;
  x.globalAlpha = 0.9;
  x.font = '500 300px "Noto Serif KR", serif';
  x.fillText(w.han, W / 2, H * 0.42);
  x.globalAlpha = 1;
  x.fillStyle = 'rgba(255,255,255,.72)';
  x.font = '400 34px "Noto Serif KR", serif';
  x.fillText(w.line, W / 2, H * 0.72);
  x.fillStyle = 'rgba(255,255,255,.34)';
  x.font = '400 24px "Noto Sans KR", sans-serif';
  x.fillText('天機堂 · 천기당', W / 2, H * 0.78);
  return c;
}
function saveWall(kind){
  var c = drawWall(kind);
  c.toBlob(function(b){
    var a = document.createElement('a');
    a.href = URL.createObjectURL(b);
    a.download = '천기당_개운배경_' + (kind + 1) + '_' + WALLS[kind].name + '.png';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function(){ URL.revokeObjectURL(a.href); }, 4000);
    toast('개운 배경화면 ' + (kind + 1) + '번을 저장했습니다.');
  }, 'image/png');
}
function wallBlock(s){
  var a = s.a;
  var h = '<div class="card-head" style="margin:26px 0 8px"><h3>개운 배경화면 5종</h3><span class="card-num">WALLPAPER</span></div>';
  h += '<p class="form-note" style="margin-bottom:10px">이 명식의 용신 ' + ELEM_META[a.yong].k + '(' + ELEM_META[a.yong].h + ') 기운을 색과 글자로 담았습니다. 받아서 휴대폰 배경으로 두면 됩니다.</p>';
  h += '<div class="wall-grid">';
  WALLS.forEach(function(w, i){
    h += '<div class="wall"><span class="wa" aria-hidden="true"><i style="background:linear-gradient(180deg,' + w.top + ',' + w.mid + ' 52%,' + w.bot + ')"></i>' +
      '<b style="color:' + w.tone + '">' + w.han + '</b><em>' + w.name + '</em></span>' +
      '<button class="wb" type="button" data-wall="' + i + '">저장</button></div>';
  });
  h += '</div>';
  return h;
}

/* ============================================================
   DOCS
   ============================================================ */
var DOCS = {
  terms: {
    title:'이용약관', sub:'천기당 서비스의 이용 조건과 책임 범위를 정합니다.',
    body:'<h4>제1조 (목적)</h4><p>본 약관은 천기당(이하 “회사”)이 제공하는 사주·타로 등 디지털 콘텐츠 서비스의 이용 조건과 절차를 정합니다.</p>' +
      '<h4>제2조 (서비스의 내용)</h4><p>회사는 생년월일시를 기반으로 한 명리 풀이, 타로 해석, PDF 리포트 등을 제공합니다. 모든 풀이는 전통 명리학에 기반한 참고 정보이며, 의학적 진단·법률 자문·투자 판단을 대체하지 않습니다.</p>' +
      '<h4>제3조 (이용자의 의무)</h4><p>이용자는 타인의 생년월일시를 입력할 경우 해당 정보를 제공할 권한이 있어야 합니다. 서비스로 얻은 풀이를 상업적으로 무단 복제·배포할 수 없습니다.</p>' +
      '<h4>제4조 (서비스의 변경·중단)</h4><p>회사는 서비스 개선을 위해 내용을 변경할 수 있으며, 변경 시 사전에 공지합니다.</p>' +
      '<h4>제5조 (책임의 한계)</h4><p>풀이 결과에 따른 이용자의 결정과 그 결과에 대한 책임은 이용자에게 있습니다.</p>'
  },
  privacy: {
    title:'개인정보처리방침', sub:'어떤 정보를 어떤 목적으로 쓰는지 정리했습니다.',
    body:'<h4>1. 수집하는 정보</h4><p>이름(선택), 생년월일시, 성별, 고민 내용(선택). 복채는 카카오페이 송금으로 받으며, 회사는 카드번호·계좌번호를 수집하거나 저장하지 않습니다.</p>' +
      '<h4>2. 이용 목적</h4><p>사주·궁합·택일·작명 등 풀이 결과의 생성과 열람 권한 관리에만 사용합니다.</p>' +
      '<h4>3. 보관과 파기</h4><p>입력값은 서버로 보내지 않습니다. 브라우저 저장소(localStorage)에만 남으며, 브라우저 데이터를 지우면 즉시 사라집니다.</p>' +
      '<h4>4. 제3자 제공</h4><p>법령에 따른 경우를 제외하고 이용자의 정보를 제3자에게 제공하지 않습니다.</p>' +
      '<h4>5. 이용자의 권리</h4><p>언제든지 열람·정정·삭제를 요청할 수 있습니다.</p>'
  },
  refund: {
    title:'환불안내', sub:'디지털 콘텐츠의 특성을 반영한 기준입니다.',
    body:'<h4>청약철회</h4><p>결제 후 <b>결과를 열람하기 전</b>에는 7일 이내 전액 환불됩니다. 결과 열람(잠금 해제) 이후에는 디지털 콘텐츠의 특성상 청약철회가 제한됩니다.</p>' +
      '<h4>환불이 되는 경우</h4><ul><li>결제 후 결과가 열리지 않거나 오류가 지속되는 경우</li><li>같은 결제가 중복으로 이루어진 경우</li><li>서비스가 제공되지 못한 경우</li></ul>' +
      '<h4>환불 절차</h4><p>문의 이메일로 복채를 보낸 날짜·금액과 오류 화면을 보내 주시면 확인 후 3영업일 이내 처리합니다. 카카오페이 송금은 보낸 계좌로 다시 돌려드립니다.</p>' +
      '<h4>복채 금액</h4><p>천기당의 복채는 9,900원 한 번입니다. 결과가 열리지 않았는데 금액이 나간 경우에는 전액 돌려드립니다.</p>'
  },
  disclaimer: {
    title:'풀이 유의사항', sub:'',
    body:'<p>본 서비스의 모든 풀이는 전통 명리학·타로 상징 체계에 기반한 <b>참고 정보</b>입니다.</p><ul><li>의학적 진단·치료를 대체하지 않습니다. 건강 이상 시 전문 의료기관과 상담하세요.</li><li>투자·법률·계약 판단의 근거로 사용할 수 없습니다.</li><li>미래를 확정적으로 예측하지 않으며, 결과에 따른 결정과 책임은 이용자에게 있습니다.</li><li>음력·시간 변환과 절입 시각 계산은 공개된 만세력 기준을 따르며, 유파에 따라 하루 정도 달라질 수 있습니다.</li></ul>'
  },
  contact: {
    title:'문의하기', sub:'',
    body:'<p>복채·열람 오류, 이용권 코드 문의는 아래로 보내 주세요. 확인 후 순차 답변드립니다.</p><p style="font-size:14px;color:var(--gold-lt)">문의 이메일 · <span style="border-bottom:1px dashed rgba(216,178,94,.4)">[문의 이메일]</span></p><p style="font-size:12px;color:var(--muted-2)">※ 사업자 정보와 함께 안내드립니다.</p>'
  },
  pricing: {
    title:'복채 안내', sub:'복채는 9,900원 한 번만 보내시면 됩니다. 보내신 그 화면에서 전체 풀이가 열립니다.',
    body:'<h4>천기당 전체 풀이 · 9,900원</h4><p>사주 15쪽 정밀 풀이 · 10년 대운 · 2026·2027 12개월 신년운세 · 재물운 · 신살·귀인 · PDF 저장에 궁합·택일·작명·아이사주·타로까지 전 메뉴가 한 번에 열립니다.</p>' +
      '<h4>보내는 방법</h4><ul><li>휴대폰 · 아래 <b>카카오페이로 9,900원 복채 보내기</b> 버튼</li><li>PC · 결제 창의 QR코드를 휴대폰 카메라로 스캔</li><li>보내신 뒤 <b>송금 완료 · 전체 풀이 열기</b>를 누르면 잠금이 풀립니다.</li></ul>' +
      '<p style="font-size:11.5px;color:var(--muted-2)">오늘의 운세와 사주 미리보기는 누구나 무료입니다.</p>' +
      '<div class="form-actions" style="margin-top:10px"><button class="btn btn-gold btn-sm" data-plan="full">전체 풀이 열기 · 9,900원</button><button class="btn btn-ghost btn-sm" data-doc="code">이용권 코드</button></div>'
  },
  code: {
    title:'이용권 코드 등록', sub:'발급받은 코드로 잠금을 해제합니다.',
    body:'<div class="code-row"><input class="ctrl" id="doc-code-input" placeholder="CHEONGI-XXXX-2026" autocomplete="off"><button class="btn btn-gold btn-sm" data-doc-code>등록</button></div>' +
      '<p class="code-hint">복채를 보내신 분께 발급되는 코드입니다. 코드 하나로 전체 풀이가 열립니다.</p>'
  }
};
function openDoc(key){
  var d = DOCS[key];
  if (!d) return;
  var h = '<h3>' + d.title + '</h3>';
  if (d.sub) h += '<p class="m-sub">' + d.sub + '</p>';
  h += '<div class="modal-body">' + d.body + '</div>';
  h += '<button type="button" class="btn btn-quiet btn-block doc-close" data-close>닫기</button>';
  el('doc-body').innerHTML = h;
  hideToast();
  var droot = el('modal-doc');
  droot.classList.add('on');
  raiseModal(droot);
  document.body.style.overflow = 'hidden';
  var b = qs('[data-doc-code]');
  if (b) b.addEventListener('click', function(){
    var v = (el('doc-code-input').value || '').trim().toUpperCase();
    var g = CODES[v];
    if (!g){ toast('사용할 수 없는 코드입니다.'); return; }
    PLAN[g].grants.forEach(function(x){ state.ents[x] = true; });
    save(); applyLocks(); closeModals(); toast(PLAN[g].name + ' 잠금 해제');
  });
}

/* ============================================================
   LOCKS
   ============================================================ */
function applyLocks(){
  qsa('.locked[data-gate]').forEach(function(l){
    l.classList.toggle('open', has(l.getAttribute('data-gate')));
  });
}

/* ============================================================
   INIT
   ============================================================ */
function initFaq(){
  qsa('.faq-item').forEach(function(item){
    var q = qs('.faq-q', item), a = qs('.faq-a', item);
    q.addEventListener('click', function(){
      var open = item.classList.toggle('open');
      a.style.maxHeight = open ? (a.scrollHeight + 20) + 'px' : '0px';
    });
  });
}
function initGlobalClicks(){
  document.addEventListener('click', function(ev){
    var t = ev.target;
    var planBtn = t.closest('[data-plan]');
    if (planBtn){ openPay(planBtn.getAttribute('data-plan')); return; }
    var codeOpen = t.closest('[data-code-open]');
    if (codeOpen){ openPay('full', 'code'); return; }
    if (t.closest('[data-close]')){ closeModals(t.closest('.modal-root')); return; }
    var docBtn = t.closest('[data-doc]');
    if (docBtn){ openDoc(docBtn.getAttribute('data-doc')); return; }
    var payTab = t.closest('[data-paytab]');
    if (payTab){ state.payTab = payTab.getAttribute('data-paytab'); renderPay(); return; }
    var method = t.closest('[data-method]');
    if (method){ state.payMethod = method.getAttribute('data-method'); renderPay(); return; }
    var qrT = t.closest('[data-qr-toggle]');
    if (qrT){ toggleQr(qrT); return; }
    /* 동의 전에는 카카오페이 송금 링크도 열지 않는다 */
    if (t.closest('[data-kakao-link]') && !state.payConsent){ ev.preventDefault(); needConsent(); return; }
    if (t.closest('[data-paid]')){
      if (!state.payConsent){ needConsent(); return; }
      processingThenSuccess(PLAN.full); return;
    }
    if (t.closest('[data-code-submit]')){ submitCode(); return; }
    if (t.closest('[data-pay-done]')){ revealReport(); return; }
    var wall = t.closest('[data-wall]');
    if (wall){ saveWall(+wall.getAttribute('data-wall')); return; }
    var cp = t.closest('[data-copy]');
    if (cp){ copyText(cp.getAttribute('data-copy')); return; }
    var theme = t.closest('[data-theme]');
    if (theme){
      state.theme = theme.getAttribute('data-theme');
      qsa('[data-theme]').forEach(function(x){ x.setAttribute('aria-pressed', x === theme ? 'true' : 'false'); });
      if (state.tarotDone) renderTarotReading();
      return;
    }
  });
  document.addEventListener('change', function(ev){
    if (ev.target && ev.target.id === 'pay-consent'){
      state.payConsent = !!ev.target.checked;
      paintConsent();
    }
  });
  document.addEventListener('keydown', function(e){ if (e.key === 'Escape') closeModals(); });
}
/* 빈 셀렉트는 안내 문구처럼 보이게 (값을 고르면 진해진다) */
function syncSelectFill(sel){
  if (!sel || sel.tagName !== 'SELECT') return;
  sel.classList.toggle('is-empty', !sel.value);
}
function initSelectFill(){
  var list = qsa('select.ctrl');
  list.forEach(function(sel){
    syncSelectFill(sel);
    sel.addEventListener('change', function(){ syncSelectFill(sel); });
  });
}
function initSelects(){
  fillYears('s-year', 1940, 2026);
  fillMonths('s-month'); fillDays('s-day', 31); fillHours('s-hour');
  fillYears('b-year', 2000, 2026);
  fillMonths('b-month'); fillDays('b-day', 31); fillHours('b-hour');
  ['m1', 'm2'].forEach(function(p){
    fillYears(p + '-year', 1940, 2026); fillMonths(p + '-month'); fillDays(p + '-day', 31); fillHours(p + '-hour');
  });
  var ns = el('n-surname');
  SURNAMES.forEach(function(x){ var o = document.createElement('option'); o.value = x.k; o.textContent = x.k + ' (' + x.h + ')'; ns.appendChild(o); });

  // 생년월일은 비워 둡니다 — 방문자가 직접 고릅니다(개인정보 기본값 없음). 시간만 '모름'을 기본 선택.
  ['s-hour', 'b-hour', 'm1-hour', 'm2-hour'].forEach(function(id){ el(id).value = '-1'; });
  state.hourIdx = -1;
  syncDays('s'); syncDays('b');
  var ns = el('n-surname');
  ns.insertAdjacentHTML('afterbegin', '<option value="">성씨</option>');
  ns.value = '';

  // 살펴볼 달
  var now = new Date();
  var dm = el('d-month');
  for (var i = 0; i < 7; i++){
    var d = new Date(now.getFullYear(), now.getMonth() + i, 1);
    var o = document.createElement('option');
    o.value = d.getFullYear() + '-' + (d.getMonth() + 1);
    o.textContent = d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월';
    dm.appendChild(o);
  }
  dm.value = (function(){ var d = new Date(now.getFullYear(), now.getMonth() + 1, 1); return d.getFullYear() + '-' + (d.getMonth() + 1); })();

  el('s-leap').addEventListener('change', function(){ state.leap = el('s-leap').checked; syncDays('s'); save(); });
  ['s-year', 's-month'].forEach(function(id){ el(id).addEventListener('change', function(){ syncDays('s'); save(); }); });
  ['b-year', 'b-month'].forEach(function(id){ el(id).addEventListener('change', function(){ syncDays('b'); }); });
  el('s-hour').addEventListener('change', function(){ state.hourIdx = +el('s-hour').value; save(); });
}
function init(){
  load();
  initSelects();
  initSelectFill();
  initSegs();
  initTabs();
  initFontSize();
  initReaction();
  initFaq();
  initGlobalClicks();
  initLucky();
  buildFan();
  renderToday();

  el('saju-form').addEventListener('submit', onSubmitSaju);
  el('baby-form').addEventListener('submit', onSubmitBaby);
  el('match-form').addEventListener('submit', onSubmitMatch);
  el('date-form').addEventListener('submit', onSubmitDate);
  el('name-form').addEventListener('submit', onSubmitName);
  el('tarot-reset').addEventListener('click', buildFan);

  // 저장된 결제 상태 반영
  applyLocks();

  // 입력 폼은 매번 비어 있는 상태로 시작합니다.
}

document.addEventListener('DOMContentLoaded', init);
})();
