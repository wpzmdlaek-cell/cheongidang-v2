/* 대문 방문자 수 — 실제 누적 카운터(abacus.jasoncameron.dev) + localStorage 폴백 */
(function () {
  'use strict';

  var el = document.getElementById('gate-visitors');
  var num = document.getElementById('gate-visitors-num');
  if (!el || !num) return;

  var API = 'https://abacus.jasoncameron.dev';
  var NS = 'cheongidang-v2';
  var KEY = 'visits';
  var SEEN = 'cg_visit_counted';     /* 이 브라우저 세션에서 이미 셌는지 */
  var LOCAL = 'cg_visits_local';     /* API가 막혔을 때만 쓰는 로컬 카운터 */
  var TIMEOUT = 6000;
  var done = false;

  function fmt(n) {
    try { return Number(n).toLocaleString('ko-KR'); } catch (e) { return String(n); }
  }

  function show(n) {
    if (done) return;
    done = true;
    num.textContent = fmt(n);
    el.classList.add('on');
  }

  /* 오프라인·API 차단 시: localStorage 카운터를 1부터 올린다 */
  function localShow() {
    var n = 0;
    try {
      n = parseInt(localStorage.getItem(LOCAL), 10) || 0;
      n += 1;
      localStorage.setItem(LOCAL, String(n));
    } catch (e) { n = n || 1; }
    show(n);
  }

  function get(path) {
    var ctrl = ('AbortController' in window) ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, TIMEOUT) : null;
    var opt = { cache: 'no-store', mode: 'cors', credentials: 'omit' };
    if (ctrl) opt.signal = ctrl.signal;
    return fetch(API + path, opt).then(function (r) {
      if (timer) clearTimeout(timer);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (j) {
      var v = j && (typeof j.value === 'number' ? j.value : j.count);
      if (typeof v !== 'number' || !isFinite(v) || v < 1) throw new Error('bad payload');
      return v;
    }).catch(function (e) {
      if (timer) clearTimeout(timer);
      throw e;
    });
  }

  var counted = false;
  try { counted = sessionStorage.getItem(SEEN) === '1'; } catch (e) {}

  /* 세션 첫 방문: hit(누적), 같은 세션의 새로고침·재방문: get(조회만) */
  get('/' + (counted ? 'get' : 'hit') + '/' + NS + '/' + KEY)
    .then(function (v) {
      try { sessionStorage.setItem(SEEN, '1'); } catch (e) {}
      show(v);
    })
    .catch(function () {
      /* 조회가 실패하면 이번 방문은 아직 안 세어진 것이므로 한 번 더 시도 */
      if (counted) {
        return get('/hit/' + NS + '/' + KEY).then(function (v) {
          show(v);
        });
      }
      throw new Error('counter unavailable');
    })
    .catch(function () { localShow(); });
})();
