/* ============================================================
   天機堂 · 천기당 v2.2 — 시네마틱 영상 제어
   · 히어로 배경 루프(#hero-ambient)  : 대문 뒤에서도 계속 재생
   · 대문 인트로(#heroVideo)          : 대문이 열리는 순간부터 환영 음성과 동시 시작
   · 안내자 아바타(#guideVideo)        : 숨 쉬는 루프, 말할 때 금빛으로 밝아짐
   · 잠금 해제 환영(#unlockVideo)      : 결제·코드 완료 시 4.8초 재생 후 리포트로
   오디오는 사이트의 BGM·안내 음성이 맡으므로 모든 영상은 무음(muted)이다.
   ============================================================ */
(function () {
  'use strict';

  var REDUCE = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function play(el) {
    if (!el) return;
    var p = el.play();
    if (p && p.catch) p.catch(function () {});
  }
  function pause(el) {
    try { el.pause(); } catch (e) {}
  }
  function markWhenReady(video, fn) {
    if (!video) return;
    if (video.readyState >= 2) { fn(); return; }
    ['loadeddata', 'canplay', 'playing'].forEach(function (ev) {
      video.addEventListener(ev, fn, { once: true });
    });
  }

  /* ---------- 1. 히어로 배경 루프 ---------- */
  var hero = document.getElementById('top');
  var heroVideo = document.getElementById('hero-ambient');
  if (heroVideo) {
    if (REDUCE) {
      pause(heroVideo);
    } else {
      markWhenReady(heroVideo, function () {
        if (hero) hero.classList.add('has-video');
      });
      play(heroVideo);
      document.addEventListener('visibilitychange', function () {
        if (document.hidden) pause(heroVideo);
        else if (!REDUCE) play(heroVideo);
      });
    }
  }

  /* ---------- 2. 대문 인트로 카드 ---------- */
  var film = document.getElementById('hero-film');
  var intro = document.getElementById('heroVideo');
  var caps = [];
  var capEl = null;
  var toggleBtn = document.getElementById('hf-toggle');
  var replayBtn = document.getElementById('hf-replay');
  var bigPlay = document.getElementById('hf-bigplay');
  var bar = document.getElementById('hf-progress');
  var timeEl = document.getElementById('hf-time');
  var started = false;
  var startIntro = function () {};

  function fmt(s) {
    s = Math.max(0, Math.floor(s || 0));
    return s < 60 ? '0:' + String(s).padStart(2, '0') : Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }

  if (film && intro) {
    caps = Array.prototype.slice.call(film.querySelectorAll('.hf-cap'));
    capEl = document.getElementById('hf-caps');

    function showCap(t) {
      var active = null;
      caps.forEach(function (c) {
        var a = parseFloat(c.getAttribute('data-from')) || 0;
        var b = parseFloat(c.getAttribute('data-to')) || 999;
        var on = t >= a && t < b;
        if (on !== c.classList.contains('on')) c.classList.toggle('on', on);
        if (on) active = c;
      });
      return active;
    }

    function sync() {
      var d = intro.duration && isFinite(intro.duration) ? intro.duration : 9.6;
      var t = intro.currentTime || 0;
      if (bar) bar.style.width = Math.min(100, (t / d) * 100).toFixed(2) + '%';
      if (timeEl) timeEl.textContent = fmt(t) + ' / ' + fmt(d);
      showCap(t);
    }

    function setToggle(playing) {
      if (toggleBtn) {
        toggleBtn.setAttribute('aria-pressed', playing ? 'true' : 'false');
        toggleBtn.setAttribute('aria-label', playing ? '인트로 영상 일시정지' : '인트로 영상 재생');
      }
      if (film) film.classList.toggle('paused', !playing);
    }

    startIntro = function () {
      if (REDUCE) { setToggle(false); return; }
      try { intro.currentTime = 0; } catch (e) {}
      play(intro);
      started = true;
      setToggle(true);
    };

    if (REDUCE) {
      intro.removeAttribute('autoplay');
      pause(intro);
      setToggle(false);
    }
    markWhenReady(intro, function () {
      film.classList.add('has-video');
      sync();
    });
    intro.addEventListener('timeupdate', sync);
    intro.addEventListener('play', function () { setToggle(true); });
    intro.addEventListener('pause', function () { if (!intro.ended) setToggle(false); });
    intro.addEventListener('ended', function () { setToggle(false); showCap(999); });
    intro.addEventListener('error', function () { film.classList.add('no-video'); });
    intro.addEventListener('loadedmetadata', sync);

    if (toggleBtn) toggleBtn.addEventListener('click', function () {
      if (intro.paused || intro.ended) {
        if (intro.ended) { try { intro.currentTime = 0; } catch (e) {} }
        play(intro);
      } else {
        pause(intro);
      }
    });
    if (bigPlay) bigPlay.addEventListener('click', function () {
      if (intro.ended) { try { intro.currentTime = 0; } catch (e) {} }
      play(intro);
    });
    if (replayBtn) replayBtn.addEventListener('click', function () {
      try { intro.currentTime = 0; } catch (e) {}
      play(intro);
    });

    // 페이지가 처음부터 영상 위에 떠 있으므로, 자동재생이 막혔을 때만 멈춤 상태로 둔다.
    if (intro.paused) setToggle(false);
    else setToggle(true);
  }

  /* ---------- 3. 안내자 아바타 모션 ---------- */
  var guide = document.getElementById('guide');
  var guideVideo = document.getElementById('guideVideo');
  if (guideVideo) {
    if (REDUCE) {
      pause(guideVideo);
    } else {
      markWhenReady(guideVideo, function () { if (guide) guide.classList.add('has-video'); });
      guideVideo.addEventListener('error', function () {
        if (guide) guide.classList.remove('has-video');
      });
      play(guideVideo);
    }
  }

  /* ---------- 4. 잠금 해제 환영 영상 ---------- */
  var unlockRoot = document.getElementById('modal-unlock');
  var unlockVideo = document.getElementById('unlockVideo');
  var unlockCap = document.getElementById('unlock-cap');
  var unlockSkip = document.getElementById('unlock-skip');
  var UNLOCK_CAPS = [
    [0.0, '금빛 봉인이 풀립니다'],
    [1.45, '봉인이 열리고'],
    [2.55, '당신의 명식이 깨어납니다']
  ];
  var unlockDone = null;
  var unlockTimer = null;

  function unlockCaption(t) {
    if (!unlockCap) return;
    var text = UNLOCK_CAPS[0][1];
    for (var i = 0; i < UNLOCK_CAPS.length; i++) {
      if (t >= UNLOCK_CAPS[i][0]) text = UNLOCK_CAPS[i][1];
    }
    if (unlockCap.textContent !== text) unlockCap.textContent = text;
  }

  function finishUnlock() {
    if (unlockTimer) { clearTimeout(unlockTimer); unlockTimer = null; }
    if (unlockRoot) unlockRoot.classList.remove('on');
    // 결제 모달이 아직 떠 있으면 본문 스크롤은 계속 잠근다
    document.body.style.overflow = document.querySelector('.modal-root.on') ? 'hidden' : '';
    var cb = unlockDone;
    unlockDone = null;
    if (cb) cb();
  }

  function playUnlock(done) {
    unlockDone = done || null;
    if (!unlockRoot || !unlockVideo || REDUCE) { finishUnlock(); return; }

    unlockRoot.classList.add('on');
    document.body.style.overflow = 'hidden';
    unlockCaption(0);
    try { unlockVideo.currentTime = 0; } catch (e) {}
    unlockVideo.onended = finishUnlock;
    unlockVideo.onerror = finishUnlock;
    var p = unlockVideo.play();
    if (p && p.catch) p.catch(function () { setTimeout(finishUnlock, 260); });
    // 안전장치: 어떤 이유로든 ended 가 오지 않으면 영상 길이 + 2초 뒤 진행
    var dur = (unlockVideo.duration && isFinite(unlockVideo.duration) ? unlockVideo.duration : 4.8) * 1000;
    if (unlockTimer) clearTimeout(unlockTimer);
    unlockTimer = setTimeout(finishUnlock, dur + 2000);
  }

  if (unlockVideo) {
    unlockVideo.addEventListener('timeupdate', function () {
      unlockCaption(unlockVideo.currentTime || 0);
    });
  }
  if (unlockSkip) unlockSkip.addEventListener('click', finishUnlock);

  window.CG_FILM = {
    startIntro: function () { startIntro(); },
    playUnlock: playUnlock,
    isReduced: function () { return REDUCE; }
  };
})();
