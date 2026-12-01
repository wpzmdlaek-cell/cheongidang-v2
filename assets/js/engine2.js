/* ============================================================
   천기당 v2 — 확장 엔진
   대운 · 신살 · 세운/월운 · 궁합 · 택일 · 작명 · 오늘의 일진
   ============================================================ */

var HOURS = [
  {k:'자', h:'子', label:'자시', range:'23:00–01:00', rep:23},
  {k:'축', h:'丑', label:'축시', range:'01:00–03:00', rep:2},
  {k:'인', h:'寅', label:'인시', range:'03:00–05:00', rep:4},
  {k:'묘', h:'卯', label:'묘시', range:'05:00–07:00', rep:6},
  {k:'진', h:'辰', label:'진시', range:'07:00–09:00', rep:8},
  {k:'사', h:'巳', label:'사시', range:'09:00–11:00', rep:10},
  {k:'오', h:'午', label:'오시', range:'11:00–13:00', rep:12},
  {k:'미', h:'未', label:'미시', range:'13:00–15:00', rep:14},
  {k:'신', h:'申', label:'신시', range:'15:00–17:00', rep:16},
  {k:'유', h:'酉', label:'유시', range:'17:00–19:00', rep:18},
  {k:'술', h:'戌', label:'술시', range:'19:00–21:00', rep:20},
  {k:'해', h:'亥', label:'해시', range:'21:00–23:00', rep:22}
];

var ELEM_KO = ['목','화','토','금','수'];
var ELEM_HAN = ['木','火','土','金','水'];
var ELEM_COLOR = ['#6fae86','#cf7054','#c9a86a','#c9c7bd','#6d8cc0'];

/* ---------- 음양력 변환 ---------- */
function solarFromLunar(y, m, d, leap){
  try{
    if (typeof KoreanLunarCalendar === 'undefined') return null;
    var c = new KoreanLunarCalendar();
    if (!c.setLunarDate(y, m, d, !!leap)) return null;
    var s = c.getSolarCalendar();
    return { year: s.year, month: s.month, day: s.day };
  }catch(e){ return null; }
}
function lunarFromSolar(y, m, d){
  try{
    var c = new KoreanLunarCalendar();
    if (!c.setSolarDate(y, m, d)) return null;
    var l = c.getLunarCalendar();
    return { year: l.year, month: l.month, day: l.day, leap: !!l.intercalation };
  }catch(e){ return null; }
}

/* ---------- 입력 → 명식 ---------- */
function buildSaju(o){
  var y = o.year, m = o.month, d = o.day;
  var lunarNote = '';
  if (o.cal === 'lunar'){
    var sol = solarFromLunar(y, m, d, o.leap);
    if (!sol) return { error: '음력 ' + y + '년 ' + m + '월 ' + d + '일' + (o.leap ? '(윤달)' : '') + '은 달력에 없는 날입니다. 날짜를 다시 확인해 주세요.' };
    lunarNote = '음력 ' + y + '.' + m + '.' + d + (o.leap ? ' (윤달)' : '') + ' → 양력 ' + sol.year + '.' + sol.month + '.' + sol.day;
    y = sol.year; m = sol.month; d = sol.day;
  }
  var unknown = (o.hourIdx === null || o.hourIdx === undefined || o.hourIdx < 0);
  var hour = unknown ? 12 : HOURS[o.hourIdx].rep;
  var s = getSaju({ year: y, month: m, day: d, hour: hour, minute: 0, unknown: unknown, name: o.name || '', gender: o.gender || 'm' });
  if (!s) return { error: '이 생년월일시는 계산 범위(1936~2059년)를 벗어났습니다.' };
  s.cal = o.cal || 'solar';
  s.lunarNote = lunarNote;
  s.lunar = lunarFromSolar(y, m, d);
  s.solar = { year: y, month: m, day: d };
  s.concern = o.concern || '';
  s.hourIdx = unknown ? -1 : o.hourIdx;
  s.hourRange = unknown ? '모름' : HOURS[o.hourIdx].label + ' (' + HOURS[o.hourIdx].range + ')';
  s.a = analyzeSAJU(s);
  s.dw = daewoonOf(s);
  s.sal = salsinOf(s);
  return s;
}

/* ---------- 대운 ---------- */
function daysBetween(a, b){
  var t1 = Date.UTC(a.year, a.month - 1, a.day, a.hour || 0, a.minute || 0);
  var t2 = Date.UTC(b.year, b.month - 1, b.day, b.hour || 0, b.minute || 0);
  return (t2 - t1) / 86400000;
}
function daewoonOf(s){
  var by = s.input.year;
  var list = [];
  for (var yy = by - 1; yy <= by + 1; yy++) list = list.concat(termsOfYear(yy));
  if (!list.length) return { list: [], start: 0 };
  var birth = { year: s.input.year, month: s.input.month, day: s.input.day,
                hour: s.input.hour, minute: s.input.minute };
  var prev = null, next = null;
  for (var i = 0; i < list.length; i++){
    var t = { year: list[i].y, month: list[i].mo, day: list[i].d, hour: list[i].h, minute: list[i].mi };
    var diff = daysBetween(birth, t);
    if (diff >= 0 && (next === null || diff < next.diff)) next = { t: t, diff: diff };
    if (diff < 0 && (prev === null || diff > prev.diff)) prev = { t: t, diff: diff };
  }
  var yangYear = (s.yGan % 2) === 0;
  var forward = (yangYear && s.gender === 'm') || (!yangYear && s.gender === 'f');
  var anchor = forward ? next : prev;
  var startAge = 1;
  if (anchor) startAge = Math.max(1, Math.round(Math.abs(anchor.diff) / 3));
  var a = s.a;
  var out = [];
  for (var k = 0; k < 10; k++){
    var step = k + 1;
    var gan = (s.mGan + (forward ? step : -step) + 1000) % 10;
    var zhi = (s.mZhi + (forward ? step : -step) + 1200) % 12;
    var e = GAN_E[gan], ze = ZHI_E[zhi], sc = 0;
    if (e === a.yong) sc += 2; else if (e === a.hee) sc += 1; else if (e === (a.me + 3) % 5) sc -= 1;
    if (ze === a.yong) sc += 1; else if (ze === (a.me + 2) % 5) sc -= 1;
    if (ze === a.me) sc += 1;
    var grade = sc >= 2 ? 'good' : (sc <= -1 ? 'care' : 'mid');
    var tag = grade === 'good' ? '기운이 트임' : (grade === 'care' ? '숨 고르기' : '평온한 흐름');
    out.push({ age: startAge + k * 10, gan: gan, zhi: zhi, grade: grade, tag: tag, sipsin: sipsinOf(s.dGan, gan) });
  }
  return { list: out, start: startAge, forward: forward };
}

/* ---------- 신살 ---------- */
var SAMHAP = { 8: 2, 0: 2, 4: 2, 2: 8, 6: 8, 10: 8, 5: 11, 9: 5, 1: 5, 11: 5, 3: 5, 7: 5 };
function samhapGroup(z){
  if ([8,0,4].indexOf(z) >= 0) return 0;   // 인오술
  if ([2,6,10].indexOf(z) >= 0) return 1;  // 신자진
  if ([5,9,1].indexOf(z) >= 0) return 2;   // 사유축
  return 3;                                // 해묘미
}
var SALINFO = {
  dohwa: { h:'桃花', k:'도화', desc:'사람의 마음을 끄는 힘. 이성·고객·무대에서 눈에 띄고, 말과 표정이 곧 재물이 되는 자리입니다.' },
  yeokma: { h:'驛馬', k:'역마', desc:'크게 움직이는 힘. 이사·출장·이동이 많고, 한자리에 머무는 일보다 나가서 만나는 일에서 기회가 섭니다.' },
  hwagae: { h:'華蓋', k:'화개', desc:'혼자 깊이 파고드는 힘. 예술·종교·연구처럼 고요한 몰입에서 결과가 나오고, 사람보다 사물과 오래 갑니다.' },
  cheoneul: { h:'天乙貴人', k:'천을귀인', desc:'막힐 때 돕는 사람이 나타나는 자리. 윗사람·관공서·의뢰인 인연이 실제 매출로 이어집니다.' },
  munchang: { h:'文昌貴人', k:'문창귀인', desc:'글과 말이 재주가 되는 자리. 문서·계약·콘텐츠·교육에서 이름이 값이 됩니다.' },
  baekho: { h:'白虎', k:'백호', desc:'강하게 부딪히는 기세. 현장·전투적인 일에서 힘이 나고, 대신 말과 행동의 날을 관리해야 합니다.' }
};
function salsinOf(s){
  var zs = [s.yZhi, s.mZhi, s.dZhi];
  if (s.hZhi !== null) zs.push(s.hZhi);
  var base = samhapGroup(s.dZhi);
  var map = [
    { dohwa: 3, yeokma: 8, hwagae: 11 },   // 인오술
    { dohwa: 9, yeokma: 2, hwagae: 4 },    // 신자진
    { dohwa: 6, yeokma: 11, hwagae: 1 },   // 사유축
    { dohwa: 0, yeokma: 5, hwagae: 7 }     // 해묘미
  ][base];
  var out = [];
  function has(z){ return zs.indexOf(z) >= 0; }
  if (has(map.dohwa)) out.push({ key:'dohwa', zhi: map.dohwa, where:'일지 기준' });
  if (has(map.yeokma)) out.push({ key:'yeokma', zhi: map.yeokma, where:'일지 기준' });
  if (has(map.hwagae)) out.push({ key:'hwagae', zhi: map.hwagae, where:'일지 기준' });

  var chen = [[1,7],[0,8],[11,9],[11,9],[1,7],[0,8],[1,7],[2,6],[5,3],[5,3]][s.dGan];
  for (var i = 0; i < chen.length; i++) if (has(chen[i])) { out.push({ key:'cheoneul', zhi: chen[i], where:'일간 기준' }); break; }
  var mch = [5,6,8,9,8,9,11,0,2,3][s.dGan];
  if (has(mch)) out.push({ key:'munchang', zhi: mch, where:'일간 기준' });

  var baek = [[4,2],[5,7],[8,10],[3,1],[4,2],[5,7],[8,10],[3,1],[4,2],[5,7]][s.yGan];
  if (zs[0] === baek[0] || zs[0] === baek[1] || zs[2] === baek[0] || zs[2] === baek[1])
    out.push({ key:'baekho', zhi: null, where:'년·일주' });

  return out;
}
function gwiinOf(s){
  // 없는 귀인을 채워 넣지 않는다. 있는 것만 돌려준다.
  return s.sal.filter(function(x){ return x.key === 'cheoneul' || x.key === 'munchang'; });
}

/* ---------- 세운 / 월운 ---------- */
function seunGanZhi(year){ return { gan: ((year - 4) % 10 + 10) % 10, zhi: ((year - 4) % 12 + 12) % 12 }; }
function seunOf(s, year){
  var gz = seunGanZhi(year);
  var ss = sipsinOf(s.dGan, gz.gan);
  return {
    year: year, gan: gz.gan, zhi: gz.zhi, sipsin: ss,
    text: YEAR_BY_SIPSIN[ss] || '',
    grade: (function(){
      var e = GAN_E[gz.gan], a = s.a, sc = 0;
      if (e === a.yong) sc += 2; else if (e === a.hee) sc += 1;
      if (ZHI_E[gz.zhi] === a.yong) sc += 1;
      if (e === (a.me + 2) % 5) sc += 1;
      return sc >= 2 ? 'good' : (sc <= 0 ? 'mid' : 'good');
    })()
  };
}
var MONTH_TIP = {
  good: ['밀어붙이면 열리는 달', '계약·영업에 힘이 붙는 달', '사람을 만나면 돈이 되는 달', '새로 시작해도 좋은 달'],
  mid: ['평온하니 정비하는 달', '큰 변화 없이 흐르는 달', '루틴을 지키면 이기는 달', '작게 시험하는 달'],
  care: ['지출을 줄이는 달', '확장 대신 정리의 달', '말을 아끼는 달', '몸을 먼저 챙기는 달']
};
function monthFortuneOf(s, year){
  var a = s.a, mp = monthPillarsOf(year), out = [];
  for (var i = 0; i < 12; i++){
    var m = mp[i];
    var grade = rateMonth(a, m);
    var e = GAN_E[m.gan];
    var note = '';
    if (e === a.yong) note = '용신이 드는 달 — 결정을 미루지 마세요.';
    else if (e === a.hee) note = '보조 기운이 붙는 달 — 사람과 돈이 함께 움직입니다.';
    else if (e === (a.me + 2) % 5) note = '재물 기운이 실리는 달 — 정산과 수금에 좋습니다.';
    else if (e === (a.me + 3) % 5) note = '압박이 오는 달 — 무리한 확장은 금물입니다.';
    else note = '흐름이 무난한 달 — 하던 일을 이어가세요.';
    out.push({
      idx: i, label: (i + 1) + '월', gan: m.gan, zhi: m.zhi,
      gz: GAN_H[m.gan] + ZHI_H[m.zhi] + '월',
      grade: grade, note: note,
      tip: MONTH_TIP[grade][i % 4]
    });
  }
  return out;
}

/* ---------- 오늘 ---------- */
function dayGanZhiOf(date){
  var idx = ((jdn(date.getFullYear(), date.getMonth() + 1, date.getDate()) + 49) % 60 + 60) % 60;
  return { gan: idx % 10, zhi: idx % 12, idx: idx };
}
function todayFortune(s, date){
  var d = dayGanZhiOf(date);
  var l = lunarFromSolar(date.getFullYear(), date.getMonth() + 1, date.getDate());
  var base = 50, lines = [];
  var grade, gradeText;

  if (s){
    var a = s.a;
    var e = GAN_E[d.gan], ze = ZHI_E[d.zhi];
    if (e === a.yong) base += 18;
    if (e === a.hee) base += 10;
    if (e === a.me) base += 6;
    if (e === (a.me + 2) % 5) base += 9;         // 재성
    if (e === (a.me + 3) % 5) base -= 6;         // 관성 압박
    if (ze === a.me) base += 5;
    if (ze === (a.me + 2) % 5) base += 7;
    if (ze === (a.me + 1) % 5) base += 4;
    if (ze === (a.me + 3) % 5) base -= 5;
    if (d.gan === s.dGan) base += 4;
    var clash = ((d.zhi - s.dZhi) + 12) % 12 === 6;
    if (clash) base -= 14;
    var ss = sipsinOf(s.dGan, d.gan);
    lines.push({ t:'오늘의 십성', v:ss + ' — ' + (SIPSIN_TODAY[ss] || '') });
    if (clash) lines.push({ t:'주의', v:'일지와 정면으로 부딪히는 날(충)입니다. 중요한 약속은 한 번 더 확인하세요.' });
  } else {
    base += (d.idx % 7) * 3 - 8;
    lines.push({ t:'기준', v:'생년월일시를 넣으면 오늘의 점수가 내 사주에 맞춰 다시 계산됩니다.' });
  }
  base = Math.max(28, Math.min(96, base));
  grade = base >= 75 ? 'strong' : (base >= 58 ? 'normal' : 'care');
  gradeText = { strong:'밀어붙일 날', normal:'흐름을 타는 날', care:'쉬어갈 날' }[grade];

  // 행운
  var el = (function(){
    if (!s) return d.gan % 5;
    var need = s.a.yong;
    return need;
  })();
  var luck = LUCK[el];
  var goodHours = [], careHours = [];
  for (var h = 0; h < 12; h++){
    var hz = (h + 0) % 12;
    var sc = 0;
    var hE = ZHI_E[hz];
    if (s){
      if (hE === s.a.yong) sc += 2;
      if (hE === s.a.hee) sc += 1;
      if (hE === (s.a.me + 2) % 5) sc += 1;
      if (hE === (s.a.me + 3) % 5) sc -= 1;
      if (((hz - s.dZhi) + 12) % 12 === 6) sc -= 2;
    } else sc = (hz % 3 === 0 ? 1 : 0);
    var item = { idx: h, label: HOURS[h].label, range: HOURS[h].range, sc: sc };
    if (sc >= 2) goodHours.push(item); else if (sc <= -1) careHours.push(item);
  }
  return {
    date: date, gz: GAN_H[d.gan] + ZHI_H[d.zhi], gan: d.gan, zhi: d.zhi,
    lunar: l, score: base, grade: grade, gradeText: gradeText,
    lines: lines, luck: luck, luckElem: el, goodHours: goodHours, careHours: careHours,
    sipsin: s ? sipsinOf(s.dGan, d.gan) : null
  };
}
var SIPSIN_TODAY = {
  '비견':'내 힘이 앞서는 날. 혼자 결정하고 혼자 끝내는 일이 잘 풀립니다.',
  '겁재':'돈이 오가는 폭이 커지는 날. 지출과 보증은 한 번 더 보세요.',
  '식신':'입과 손이 잘 풀리는 날. 먹고 만들고 말하는 일이 다 이득입니다.',
  '상관':'말이 힘을 갖는 날. 홍보엔 좋고, 다툼엔 불리합니다.',
  '편재':'크게 벌리는 날. 새 거래처·현장에 손을 대기 좋습니다.',
  '정재':'착실히 쌓이는 날. 정산·수금·반복 업무에 최적입니다.',
  '편관':'압박이 들어오는 날. 큰 결정보다 마무리에 집중하세요.',
  '정관':'직함과 신용이 빛나는 날. 공적인 자리·계약에 유리합니다.',
  '편인':'정보가 들어오는 날. 공부·자격·자료 조사가 재물이 됩니다.',
  '정인':'도움과 후원이 오는 날. 문서와 증빙을 챙기면 이깁니다.'
};

/* ---------- 궁합 ---------- */
var GAN_PAIR = {
  // [점수, 한줄]
};
function elemRelation(a, b){
  if (a === b) return 'same';
  if ((a + 1) % 5 === b) return 'saeng';      // a가 b를 낳음
  if ((b + 1) % 5 === a) return 'saeng-rev';
  if ((a + 2) % 5 === b) return 'geuk';
  if ((b + 2) % 5 === a) return 'geuk-rev';
  return 'same';
}
function branchPair(z1, z2){
  var t = [z1, z2].sort(function(a,b){return a-b;});
  var yukhap = [[0,1],[2,11],[3,10],[4,9],[5,8],[6,7]];
  for (var i = 0; i < yukhap.length; i++){
    if (t[0] === yukhap[i][0] && t[1] === yukhap[i][1]) return { type:'육합', score:12, text:'지지가 서로를 붙잡아 주는 육합입니다. 함께 있을 때 안정이 생깁니다.' };
  }
  var chung = [[0,6],[1,7],[2,8],[3,9],[4,10],[5,11]];
  for (var j = 0; j < chung.length; j++){
    if (t[0] === chung[j][0] && t[1] === chung[j][1]) return { type:'충', score:-12, text:'지지가 정면으로 부딪히는 충입니다. 애정보다 생활 리듬의 충돌이 잦습니다.' };
  }
  var samhap = [[2,6,10],[8,0,4],[5,9,1],[11,3,7]];
  for (var k = 0; k < 4; k++){
    var g = samhap[k];
    if (g.indexOf(z1) >= 0 && g.indexOf(z2) >= 0) return { type:'삼합', score:8, text:'같은 삼합에 들어 방향이 같습니다. 목표를 공유할 때 강합니다.' };
  }
  if (samhapGroup(z1) === samhapGroup(z2)) return { type:'같은 국', score:4, text:'같은 기운의 국이라 편하지만, 서로 비슷한 약점이 함께 드러납니다.' };
  return { type:'무난', score:0, text:'특별히 부딪히지도, 강하게 끌리지도 않는 무난한 조합입니다.' };
}
function matchOf(s1, s2){
  var score = 55, notes = [], sec = [];
  var rel = elemRelation(GAN_E[s1.dGan], GAN_E[s2.dGan]);
  var relMap = {
    same: { s: 6, t:'일간이 같은 오행', d:'두 사람이 같은 결을 가졌습니다. 말하지 않아도 아는 부분이 크지만, 같은 약점도 함께 커집니다.' },
    saeng: { s: 12, t:'일간이 상생', d:'한쪽의 기운이 다른 쪽을 살려 줍니다. 함께 있을 때 서로의 부족한 자리가 채워집니다.' },
    'saeng-rev': { s: 12, t:'일간이 상생(역방향)', d:'받는 쪽과 주는 쪽이 바뀐 상생입니다. 한 사람이 기울지 않게 균형만 잡으면 오래갑니다.' },
    geuk: { s: -8, t:'일간이 상극', d:'한쪽의 기운이 다른 쪽을 누릅니다. 애정과 별개로 생활 방식에서 압박이 생깁니다.' },
    'geuk-rev': { s: -8, t:'일간이 상극(역방향)', d:'누르는 방향이 반대인 상극입니다. 서로의 속도를 존중하면 충돌이 줄어듭니다.' }
  }[rel];
  score += relMap.s;
  sec.push({ h:'일간의 관계', b:relMap.t, p:relMap.d });

  var bp = branchPair(s1.dZhi, s2.dZhi);
  score += bp.score;
  sec.push({ h:'일지의 관계', b:bp.type, p:bp.text });

  // 오행 보완
  var fill1 = 0, fill2 = 0;
  if (s1.a.zeros.indexOf(s2.a.top) >= 0) fill1 = 1;
  if (s2.a.zeros.indexOf(s1.a.top) >= 0) fill2 = 1;
  if (fill1 && fill2){ score += 6; }
  else if (fill1 || fill2){ score += 3; }
  sec.push({
    h:'오행 보완',
    b: (fill1 && fill2) ? '서로의 빈 자리를 채움' : (fill1 || fill2 ? '한쪽이 다른 쪽을 채움' : '비슷한 기운끼리 모임'),
    p: (fill1 && fill2)
      ? '두 사람이 서로에게 부족한 오행을 정확히 채워 줍니다. 같이 있으면 각자 혼자일 때보다 일이 잘 풀립니다.'
      : (fill1 || fill2
        ? '한쪽이 다른 쪽의 부족한 기운을 채워 줍니다. 채워 주는 쪽이 지치지 않게 배려가 필요합니다.'
        : '두 사람의 강한 기운이 비슷합니다. 좋을 때는 강하지만, 힘을 합칠 대상이 없으면 서로 부딪힙니다.')
  });

  // 재물/생활
  var jae1 = s1.a.counts[s1.a.jae], jae2 = s2.a.counts[s2.a.jae];
  sec.push({
    h:'재물의 결',
    b: jae1 >= 2 && jae2 >= 2 ? '둘 다 재물을 다루는 힘' : '한쪽이 살림을 챙기는 구조',
    p: (jae1 >= 2 && jae2 >= 2)
      ? '두 사람 모두 돈을 만드는 힘이 있습니다. 다만 쓰는 기준이 다르면 각자의 통장을 나눠 두는 편이 오래갑니다.'
      : '돈을 버는 쪽과 지키는 쪽이 자연스럽게 나뉩니다. 역할을 말로 정해 두면 다툼이 크게 줄어듭니다.'
  });

  score = Math.max(35, Math.min(97, Math.round(score)));
  var grade = score >= 85 ? '천생연분' : score >= 72 ? '좋은 인연' : score >= 60 ? '무난한 인연' : score >= 48 ? '노력이 필요한 인연' : '상극을 다스려야 하는 인연';
  var advice = score >= 72
    ? '지금의 결을 유지하는 것이 최선입니다. 함께 결정을 미루지 말고, 한 사람이 정한 날에 한 번씩 맞춰 주세요.'
    : '서로의 속도를 맞추는 것이 먼저입니다. 돈과 시간을 각자 정하고, 중요한 결정은 문서로 남기세요.';

  return { score: score, grade: grade, sections: sec, advice: advice, s1: s1, s2: s2 };
}

/* ---------- 택일 ---------- */
var EVENT_META = {
  move:     { k:'이사', h:'移居', good:[0,1,4], bad:[3], tip:'집들이·이사' },
  open:     { k:'개업', h:'開業', good:[1,2], bad:[4], tip:'가게·사업' },
  contract: { k:'계약', h:'契約', good:[3,4], bad:[1], tip:'계약·서류' },
  wedding:  { k:'혼례', h:'婚禮', good:[1,2,4], bad:[3,0], tip:'혼례·상견례' }
};
function dateScan(s, event, year, month){
  var meta = EVENT_META[event] || EVENT_META.move;
  var days = new Date(year, month, 0).getDate();
  var out = [];
  for (var d = 1; d <= days; d++){
    var dt = new Date(year, month - 1, d);
    var gz = dayGanZhiOf(dt);
    var e = GAN_E[gz.gan], ze = ZHI_E[gz.zhi];
    var sc = 0, reasons = [];
    if (s){
      var a = s.a;
      if (e === a.yong){ sc += 3; reasons.push('용신 기운이 드는 날'); }
      else if (e === a.hee){ sc += 2; reasons.push('보조 기운이 붙는 날'); }
      if (ze === a.yong) sc += 2;
      if (((gz.zhi - s.dZhi) + 12) % 12 === 6){ sc -= 4; reasons.push('내 일지와 충 — 큰 결정은 미루세요'); }
      if (((gz.zhi - s.yZhi) + 12) % 12 === 6) sc -= 2;
      if (e === (a.me + 3) % 5) sc -= 1;
    } else {
      sc += (gz.idx % 5 === 0) ? 2 : 0;
    }
    if (meta.good.indexOf(gz.zhi) >= 0){ sc += 2; reasons.push(meta.k + '에 기운이 실리는 일진(' + ZHI_H[gz.zhi] + ')'); }
    if (meta.bad.indexOf(gz.zhi) >= 0){ sc -= 2; reasons.push(ZHI_H[gz.zhi] + '일진은 이 일에 무거운 날'); }
    var l = lunarFromSolar(year, month, d);
    if (l && (l.day % 10 === 9 || l.day % 10 === 0) && event === 'move'){
      sc += 2; reasons.push('손없는 날(음력 ' + l.day + '일)');
    }
    var wd = dt.getDay();
    if (wd === 0) sc -= 1;
    out.push({ d: d, date: dt, gz: GAN_H[gz.gan] + ZHI_H[gz.zhi], score: sc, reasons: reasons, wd: wd, lunar: l });
  }
  var sorted = out.slice().sort(function(a,b){ return b.score - a.score || a.d - b.d; });
  var good = sorted.filter(function(x){ return x.score >= 3; }).slice(0, 5);
  if (good.length < 3) good = sorted.slice(0, 5);
  var bad = sorted.slice(-3).reverse();
  return { good: good, bad: bad, event: event, year: year, month: month, hasSaju: !!s };
}

/* ---------- 작명 ---------- */
var SURNAMES = [
  { k:'김', h:'金', s:8, cho:'ㄱ' }, { k:'이', h:'李', s:7, cho:'ㅇ' }, { k:'박', h:'朴', s:6, cho:'ㅂ' },
  { k:'최', h:'崔', s:11, cho:'ㅊ' }, { k:'정', h:'鄭', s:19, cho:'ㅈ' }, { k:'강', h:'姜', s:9, cho:'ㄱ' },
  { k:'조', h:'趙', s:14, cho:'ㅈ' }, { k:'윤', h:'尹', s:4, cho:'ㅇ' }, { k:'장', h:'張', s:11, cho:'ㅈ' },
  { k:'임', h:'林', s:8, cho:'ㅇ' }, { k:'한', h:'韓', s:17, cho:'ㅎ' }, { k:'오', h:'吳', s:7, cho:'ㅇ' },
  { k:'서', h:'徐', s:10, cho:'ㅅ' }, { k:'신', h:'申', s:5, cho:'ㅅ' }, { k:'권', h:'權', s:22, cho:'ㄱ' },
  { k:'황', h:'黃', s:12, cho:'ㅎ' }, { k:'안', h:'安', s:6, cho:'ㅇ' }, { k:'송', h:'宋', s:7, cho:'ㅅ' },
  { k:'류', h:'柳', s:9, cho:'ㄹ' }, { k:'전', h:'全', s:6, cho:'ㅈ' }, { k:'홍', h:'洪', s:10, cho:'ㅎ' },
  { k:'고', h:'高', s:10, cho:'ㄱ' }, { k:'문', h:'文', s:4, cho:'ㅁ' }, { k:'손', h:'孫', s:10, cho:'ㅅ' },
  { k:'배', h:'裵', s:14, cho:'ㅂ' }, { k:'백', h:'白', s:5, cho:'ㅂ' }, { k:'허', h:'許', s:11, cho:'ㅎ' },
  { k:'남', h:'南', s:9, cho:'ㄴ' }, { k:'심', h:'沈', s:8, cho:'ㅅ' }, { k:'노', h:'盧', s:16, cho:'ㄴ' },
  { k:'하', h:'河', s:8, cho:'ㅎ' }, { k:'곽', h:'郭', s:15, cho:'ㄱ' }, { k:'성', h:'成', s:7, cho:'ㅅ' },
  { k:'차', h:'車', s:7, cho:'ㅊ' }, { k:'주', h:'朱', s:6, cho:'ㅈ' }, { k:'우', h:'禹', s:9, cho:'ㅇ' },
  { k:'구', h:'具', s:8, cho:'ㄱ' }, { k:'민', h:'閔', s:12, cho:'ㅁ' }, { k:'진', h:'陳', s:16, cho:'ㅈ' },
  { k:'나', h:'羅', s:20, cho:'ㄴ' }, { k:'지', h:'池', s:7, cho:'ㅈ' }, { k:'엄', h:'嚴', s:20, cho:'ㅇ' },
  { k:'채', h:'蔡', s:17, cho:'ㅊ' }, { k:'원', h:'元', s:4, cho:'ㅇ' }, { k:'천', h:'千', s:3, cho:'ㅊ' },
  { k:'방', h:'方', s:4, cho:'ㅂ' }, { k:'공', h:'孔', s:4, cho:'ㄱ' }, { k:'현', h:'玄', s:5, cho:'ㅎ' },
  { k:'함', h:'咸', s:9, cho:'ㅎ' }, { k:'변', h:'卞', s:4, cho:'ㅂ' }, { k:'염', h:'廉', s:13, cho:'ㅇ' },
  { k:'여', h:'呂', s:7, cho:'ㅇ' }, { k:'추', h:'秋', s:9, cho:'ㅊ' }, { k:'도', h:'都', s:16, cho:'ㄷ' },
  { k:'소', h:'蘇', s:22, cho:'ㅅ' }, { k:'석', h:'石', s:5, cho:'ㅅ' }, { k:'선', h:'宣', s:9, cho:'ㅅ' },
  { k:'설', h:'薛', s:19, cho:'ㅅ' }, { k:'마', h:'馬', s:10, cho:'ㅁ' }, { k:'길', h:'吉', s:6, cho:'ㄱ' },
  { k:'연', h:'延', s:7, cho:'ㅇ' }, { k:'위', h:'魏', s:18, cho:'ㅇ' }, { k:'표', h:'表', s:8, cho:'ㅍ' },
  { k:'명', h:'明', s:8, cho:'ㅁ' }, { k:'기', h:'奇', s:8, cho:'ㄱ' }, { k:'반', h:'潘', s:16, cho:'ㅂ' },
  { k:'왕', h:'王', s:4, cho:'ㅇ' }, { k:'금', h:'琴', s:12, cho:'ㄱ' }, { k:'옥', h:'玉', s:5, cho:'ㅇ' },
  { k:'육', h:'陸', s:16, cho:'ㅇ' }, { k:'인', h:'印', s:6, cho:'ㅇ' }, { k:'맹', h:'孟', s:8, cho:'ㅁ' },
  { k:'제', h:'諸', s:16, cho:'ㅈ' }, { k:'탁', h:'卓', s:8, cho:'ㅌ' }, { k:'국', h:'國', s:11, cho:'ㄱ' },
  { k:'어', h:'魚', s:11, cho:'ㅇ' }, { k:'은', h:'殷', s:10, cho:'ㅇ' }
];
var CHO_ELEM = { 'ㄱ':0,'ㅋ':0,'ㄴ':1,'ㄷ':1,'ㄹ':1,'ㅌ':1,'ㅁ':2,'ㅂ':2,'ㅍ':2,'ㅅ':3,'ㅈ':3,'ㅊ':3,'ㅆ':3,'ㅇ':4,'ㅎ':4 };
var HAN_POOL = [
  // 목
  { h:'東', k:'동', s:8, e:0, m:'동녘 동 — 새벽이 열리는 기운' },
  { h:'林', k:'림', s:8, e:0, m:'수풀 림 — 사람이 모이는 기운' },
  { h:'秀', k:'수', s:7, e:0, m:'빼어날 수 — 재능이 드러나는 기운' },
  { h:'榮', k:'영', s:14, e:0, m:'영화 영 — 이름이 빛나는 기운' },
  { h:'根', k:'근', s:10, e:0, m:'뿌리 근 — 흔들리지 않는 기운' },
  { h:'相', k:'상', s:9, e:0, m:'서로 상 — 사람을 돕는 기운' },
  { h:'松', k:'송', s:8, e:0, m:'소나무 송 — 한겨울에도 푸른 기운' },
  { h:'喆', k:'철', s:12, e:0, m:'밝을 철 — 지혜가 사방으로 트이는 기운' },
  // 화
  { h:'昊', k:'호', s:8, e:1, m:'하늘 호 — 크게 트인 기운' },
  { h:'光', k:'광', s:6, e:1, m:'빛 광 — 드러나 빛나는 기운' },
  { h:'熙', k:'희', s:13, e:1, m:'빛날 희 — 따뜻함이 오래가는 기운' },
  { h:'明', k:'명', s:8, e:1, m:'밝을 명 — 사리가 환한 기운' },
  { h:'昱', k:'욱', s:9, e:1, m:'햇살 욱 — 아침 햇살의 기운' },
  { h:'炫', k:'현', s:9, e:1, m:'빛날 현 — 재능이 드러나는 기운' },
  { h:'晶', k:'정', s:12, e:1, m:'맑을 정 — 흔들림 없는 맑음' },
  { h:'炅', k:'경', s:8, e:1, m:'빛날 경 — 사람을 밝히는 기운' },
  // 토
  { h:'圭', k:'규', s:6, e:2, m:'홀 규 — 기준이 반듯한 기운' },
  { h:'均', k:'균', s:7, e:2, m:'고를 균 — 균형을 잡는 기운' },
  { h:'基', k:'기', s:11, e:2, m:'터 기 — 오래 서는 기운' },
  { h:'城', k:'성', s:9, e:2, m:'성 성 — 지키는 힘의 기운' },
  { h:'垠', k:'은', s:9, e:2, m:'지경 은 — 넓게 품는 기운' },
  { h:'培', k:'배', s:11, e:2, m:'북돋울 배 — 키워 내는 기운' },
  { h:'奎', k:'규', s:9, e:2, m:'별 규 — 문장의 별' },
  { h:'容', k:'용', s:10, e:2, m:'얼굴 용 — 사람을 담는 기운' },
  // 금
  { h:'瑞', k:'서', s:13, e:3, m:'상서 서 — 복이 머무는 기운' },
  { h:'錫', k:'석', s:16, e:3, m:'줄 석 — 베푸는 기운' },
  { h:'鐘', k:'종', s:17, e:3, m:'종 종 — 소리가 널리 퍼지는 기운' },
  { h:'鎬', k:'호', s:18, e:3, m:'호경 호 — 큰 물길을 여는 기운' },
  { h:'鉉', k:'현', s:13, e:3, m:'솥귀 현 — 중심을 잡는 기운' },
  { h:'銀', k:'은', s:14, e:3, m:'은 은 — 값이 매겨지는 기운' },
  { h:'銓', k:'전', s:14, e:3, m:'저울 전 — 공정한 기운' },
  { h:'鏞', k:'용', s:19, e:3, m:'종 용 — 소리가 크게 울리는 기운' },
  // 수
  { h:'洙', k:'수', s:9, e:4, m:'물가 수 — 흐름을 타는 기운' },
  { h:'浩', k:'호', s:10, e:4, m:'넓을 호 — 크게 흐르는 기운' },
  { h:'潤', k:'윤', s:15, e:4, m:'윤택할 윤 — 적시는 기운' },
  { h:'淑', k:'숙', s:11, e:4, m:'맑을 숙 — 맑고 고요한 기운' },
  { h:'漢', k:'한', s:14, e:4, m:'한수 한 — 큰 물의 기운' },
  { h:'河', k:'하', s:8, e:4, m:'물 하 — 끊이지 않는 기운' },
  { h:'源', k:'원', s:13, e:4, m:'근원 원 — 시작이 분명한 기운' },
  { h:'汶', k:'문', s:7, e:4, m:'물이름 문 — 조용히 스며드는 기운' }
];
var SU_81 = [
  ['길','태초'],['흉','분리'],['길','명예'],['흉','부정'],['길','성공'],['길','계승'],['길','독립'],['길','개물'],['흉','궁박'],['흉','공허'],
  ['길','흥가'],['흉','박약'],['길','지모'],['흉','이산'],['길','통솔'],['길','덕망'],['길','건창'],['길','발전'],['흉','고난'],['흉','허망'],
  ['길','두령'],['흉','중절'],['길','융창'],['길','입신'],['길','안강'],['반길','영웅'],['반길','대인'],['흉','파란'],['길','성공'],['반길','부몽'],
  ['길','융창'],['길','요행'],['길','승천'],['흉','파멸'],['길','평범'],['반길','의협'],['길','인덕'],['반길','복덕'],['길','안락'],['흉','무상'],
  ['길','대공'],['반길','고행'],['반길','산재'],['흉','마마'],['길','대지'],['흉','비애'],['길','출세'],['길','유덕'],['반길','변화'],['흉','불행'],
  ['반길','길흉'],['길','시승'],['흉','내허'],['흉','무공'],['반길','미달'],['흉','한탄'],['길','노력'],['길','후영'],['흉','재화'],['흉','동요'],
  ['길','영화'],['흉','고독'],['길','순성'],['흉','침체'],['길','휘양'],['흉','우매'],['길','통달'],['길','명지'],['흉','정지'],['흉','침몰'],
  ['반길','만달'],['흉','상반'],['길','평길'],['흉','우매'],['반길','정도'],['흉','이산'],['반길','전후'],['반길','선곤'],['흉','종극'],['흉','은둔'],['길','환원']
];
function suGrade(n){
  var v = n % 81; if (v === 0) v = 81;
  var e = SU_81[v - 1];
  return { n: v, grade: e[0], name: e[1] };
}
function nameEval(surname, g1, g2){
  // 발음오행: 성 → 이름1 → 이름2
  var ce = [CHO_ELEM[surname.cho] !== undefined ? CHO_ELEM[surname.cho] : 4];
  if (g1) ce.push(g1.e); if (g2) ce.push(g2.e);
  var pairs = [], sc = 0;
  for (var i = 0; i < ce.length - 1; i++){
    var r = elemRelation(ce[i], ce[i + 1]);
    if (r === 'saeng') { sc += 2; pairs.push('상생'); }
    else if (r === 'saeng-rev') { sc += 2; pairs.push('상생'); }
    else if (r === 'same') { sc += 0; pairs.push('같은 기운'); }
    else { sc -= 1; pairs.push('상극'); }
  }
  var total = surname.s + (g1 ? g1.s : 0) + (g2 ? g2.s : 0);
  var won = (g1 ? g1.s : 0) + (g2 ? g2.s : 0);
  return {
    elemScore: sc, pairs: pairs,
    jeong: suGrade(total), won: won ? suGrade(won) : null,
    total: total
  };
}
function nameCandidates(surname, needElem, altElem, gender, birthSaju){
  var pool = HAN_POOL.filter(function(c){ return c.e === needElem; });
  var pool2 = HAN_POOL.filter(function(c){ return c.e === altElem; });
  var out = [], seen = {};
  for (var i = 0; i < pool.length; i++){
    for (var j = 0; j < pool2.length; j++){
      if (pool[i].k === pool2[j].k) continue;
      var g1 = pool[i], g2 = pool2[j];
      var ev = nameEval(surname, g1, g2);
      if (ev.jeong.grade === '흉') continue;
      var name = g1.k + g2.k;
      if (seen[name]) continue;
      seen[name] = 1;
      var score = 55 + ev.elemScore * 6 + (ev.jeong.grade === '길' ? 12 : 6) + (ev.won && ev.won.grade === '길' ? 5 : 0) + (ev.total % 4);
      out.push({
        name: name, han: surname.h + g1.h + g2.h,
        reading: surname.k + name, chars: [g1, g2],
        elem: [needElem, altElem], ev: ev, score: Math.min(98, score),
        meaning: g1.m + ' · ' + g2.m
      });
    }
  }
  out.sort(function(a,b){ return b.score - a.score; });
  // 중복 이름 제거
  var final = [], used = {}, usedFirst = {};
  for (var k = 0; k < out.length && final.length < 5; k++){
    if (used[out[k].name]) continue;
    if (usedFirst[out[k].chars[0].k]) continue;
    used[out[k].name] = 1; usedFirst[out[k].chars[0].k] = 1; final.push(out[k]);
  }
  // 첫 글자 종류가 모자라면 남은 후보로 채운다
  for (var m = 0; m < out.length && final.length < 5; m++){
    if (used[out[m].name]) continue;
    used[out[m].name] = 1; final.push(out[m]);
  }
  return final;
}
function diagnoseName(s, surname, given, gender){
  var g = (given || '').replace(/\s/g, '');
  var chars = g.split('').map(function(ch){
    var cho = (function(c){
      var code = c.charCodeAt(0) - 44032;
      if (code < 0) return null;
      var idx = Math.floor(code / 588);
      return 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'[idx];
    })(ch);
    var base = cho ? (cho === 'ㄲ' ? 'ㄱ' : cho === 'ㄸ' ? 'ㄷ' : cho === 'ㅃ' ? 'ㅂ' : cho === 'ㅆ' ? 'ㅅ' : cho === 'ㅉ' ? 'ㅈ' : cho) : null;
    return { k: ch, cho: base, e: base && CHO_ELEM[base] !== undefined ? CHO_ELEM[base] : null };
  }).filter(function(x){ return x.e !== null; });
  var need, alt;
  var a = s ? s.a : null;
  if (a){ need = a.yong; alt = a.hee; }
  else { need = 0; alt = 4; }
  var cands = nameCandidates(surname, need, alt, gender, s);

  var current = null;
  if (chars.length){
    var ce = [CHO_ELEM[surname.cho] !== undefined ? CHO_ELEM[surname.cho] : 4].concat(chars.map(function(c){ return c.e; }));
    var pairs = [], sc = 0;
    for (var i = 0; i < ce.length - 1; i++){
      var r = elemRelation(ce[i], ce[i + 1]);
      if (r === 'saeng' || r === 'saeng-rev'){ sc += 2; pairs.push({ r:'상생', t: ELEM_KO[ce[i]] + ' → ' + ELEM_KO[ce[i+1]] + ' 상생' }); }
      else if (r === 'same'){ pairs.push({ r:'같음', t: ELEM_KO[ce[i]] + ' · ' + ELEM_KO[ce[i+1]] + ' 같은 기운' }); }
      else { sc -= 1; pairs.push({ r:'상극', t: ELEM_KO[ce[i]] + ' → ' + ELEM_KO[ce[i+1]] + ' 상극' }); }
    }
    current = { pairs: pairs, score: sc, chars: chars, need: need };
  }
  return { need: need, alt: alt, candidates: cands, current: current, surname: surname, given: g };
}
