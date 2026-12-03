/* ============================================================
   天機堂 v3.0 — 대문(커튼) 오프닝 · 몽환 사운드(BGM) · 덕킹
   · 대문 버튼 클릭(사용자 제스처) 안에서 BGM 페이드인 + 히어로 영상 음성 시작
   · 히어로 영상이 말하는 동안 BGM 을 30%로 덕킹 (WebAudio)
   ============================================================ */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var LS_AUDIO = 'cg_audio';
  var BGM_LEVEL = 0.34;
  var DUCK_LEVEL = 0.10;

  var gate = $('#gate');
  var sndBtns = [].slice.call(document.querySelectorAll('[data-sound-toggle]'));
  var bgmState = $('#bgm-state');
  var bgmStateInline = $('#bgm-inline-state');
  var heroVideo = $('#heroVideo');

  var gateOpened = false;
  var soundOn = localStorage.getItem(LS_AUDIO) !== 'off';

  /* ---------- BGM ---------- */
  var bgm = new Audio();
  bgm.src = 'audio/bgm.mp3';
  bgm.loop = true;
  bgm.preload = 'auto';

  var actx = null, gain = null, graph = false;

  function initGraph() {
    if (graph) return true;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      actx = new AC();
      var src = actx.createMediaElementSource(bgm);
      gain = actx.createGain();
      gain.gain.value = 0;
      src.connect(gain);
      gain.connect(actx.destination);
      graph = true;
      return true;
    } catch (e) {
      graph = false;
      return false;
    }
  }

  function resume() {
    if (graph && actx && actx.state === 'suspended') {
      var p = actx.resume();
      if (p && p.catch) p.catch(function () {});
    }
  }

  function to(v, ms) {
    if (graph) {
      var t = actx.currentTime, g = gain.gain;
      g.cancelScheduledValues(t);
      g.setValueAtTime(g.value, t);
      g.linearRampToValueAtTime(v, t + ms / 1000);
    } else {
      try { bgm.volume = v; } catch (e) {}
    }
  }

  var voiceBusy = false;

  function startBgm() {
    if (!soundOn || !gateOpened) return;
    resume();
    var p = bgm.play();
    if (p && p.catch) p.catch(function () {});
    to(voiceBusy ? DUCK_LEVEL : BGM_LEVEL, 1800);
  }

  function duck(on) {
    voiceBusy = !!on;
    if (!soundOn || !gateOpened) return;
    to(on ? DUCK_LEVEL : BGM_LEVEL, on ? 420 : 1100);
  }

  function setSound(on, persist) {
    soundOn = on;
    if (persist) localStorage.setItem(LS_AUDIO, on ? 'on' : 'off');
    sndBtns.forEach(function(b){ b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    if (bgmState) bgmState.textContent = on ? 'ON' : 'OFF';
    if (bgmStateInline) bgmStateInline.textContent = on ? 'ON' : 'OFF';
    if (heroVideo) heroVideo.muted = !on;
    if (!on) {
      to(0, 600);
      setTimeout(function () { if (!soundOn) { try { bgm.pause(); } catch (e) {} } }, 680);
    } else if (gateOpened) {
      startBgm();
    }
  }

  /* ---------- 대문 ---------- */
  function dust() {
    var host = $('.gate-dust');
    if (!host) return;
    var html = '';
    for (var i = 0; i < 26; i++) {
      html += '<i style="left:' + (Math.random() * 100).toFixed(2) + '%;bottom:' + (Math.random() * 50).toFixed(2) +
        '%;animation-duration:' + (10 + Math.random() * 9).toFixed(2) + 's;animation-delay:-' +
        (Math.random() * 10).toFixed(2) + 's"></i>';
    }
    host.innerHTML = html;
  }

  function todayLine() {
    var el = $('#gate-count');
    if (!el) return;
    var now = new Date();
    var wd = ['일', '월', '화', '수', '목', '금', '토'][now.getDay()];
    el.innerHTML = '오늘 <b>' + now.getFullYear() + '년 ' + (now.getMonth() + 1) + '월 ' + now.getDate() + '일 ' + wd + '요일</b> · 절입 시각 기준으로 세웁니다';
  }

  function openGate(withSound) {
    if (gateOpened) return;
    gateOpened = true;
    document.body.classList.remove('gate-locked');
    if (gate) gate.classList.add('open');
    setTimeout(function () {
      if (gate) { gate.classList.add('gone'); gate.setAttribute('aria-hidden', 'true'); }
    }, 2400);

    // 오디오 그래프는 반드시 사용자 제스처 안에서 만든다.
    if (withSound) {
      initGraph();
      resume();
      startBgm();
    }
    if (window.CG_FILM) window.CG_FILM.startIntro(!!withSound && soundOn);
    else if (heroVideo) {
      heroVideo.muted = !(withSound && soundOn);
      try { heroVideo.currentTime = 0; } catch (e) {}
      var p = heroVideo.play();
      if (p && p.catch) p.catch(function () {});
    }
  }

  if (gate) {
    document.body.classList.add('gate-locked');
    dust();
    todayLine();
    var openBtn = $('#gate-open');
    if (openBtn) {
      openBtn.addEventListener('click', function () { openGate(true); });
    }
  }

  /* ---------- 몽환 사운드 버튼 (플로팅 · 메뉴 바 인라인) ---------- */
  sndBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      setSound(!soundOn, true);
      if (soundOn && gateOpened) startBgm();
    });
  });
  /* 대문이 닫힌 뒤 인라인 사운드 칩을 노출 (모바일에서만 보인다) */
  if (gate) {
    var openWatcher = setInterval(function () {
      if (!gate.classList.contains('gone')) return;
      document.body.classList.add('gate-opened');
      clearInterval(openWatcher);
    }, 120);
  }

  /* ---------- 영상 음성 동안 BGM 덕킹 ---------- */
  if (heroVideo) {
    heroVideo.addEventListener('playing', function () {
      if (!heroVideo.muted) duck(true);
    });
    heroVideo.addEventListener('pause', function () { duck(false); });
    heroVideo.addEventListener('ended', function () { duck(false); });
    heroVideo.addEventListener('volumechange', function () {
      if (heroVideo.muted) duck(false);
    });
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      try { bgm.pause(); } catch (e) {}
    } else if (soundOn && gateOpened) {
      startBgm();
    }
  });

  /* ---------- 초기 상태 ---------- */
  setSound(soundOn, false);

  window.CG_AUDIO = {
    bgm: bgm,
    level: function () { return graph ? gain.gain.value : bgm.volume; },
    isSoundOn: function () { return soundOn; },
    isGateOpened: function () { return gateOpened; }
  };
})();
