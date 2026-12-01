/* ============================================================
   天機堂 · 천기당 v2.1 — 대문 오프닝 · 안내 음성 · 배경음악
   · 대문 클릭(사용자 제스처) 안에서 BGM + 환영 음성을 바로 시작
   · WebAudio 게인 그래프로 덕킹(음성 중 BGM 30%) — iOS 사파리 포함
   · 그래프를 못 만들면 HTMLMediaElement volume으로 폴백
   ============================================================ */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var LS_AUDIO = 'cg_audio';
  var BGM_LEVEL = 0.34;      // 평상시 배경음악
  var DUCK_LEVEL = 0.10;     // 안내 음성 중 (약 30%)

  var gate = $('#gate');
  var guide = $('#guide');
  var guideText = $('#guide-text');
  var guideMute = $('#guide-mute');
  var bgmBtn = $('#bgm-btn');
  var bgmState = $('#bgm-state');
  var muteLabel = guideMute ? guideMute.querySelector('span') : null;

  var gateOpened = false;
  var MOBILE = window.matchMedia ? window.matchMedia('(max-width:768px)') : null;
  var guideUserOpened = false;          // 모바일에서 사용자가 직접 연 적이 있는지
  var soundOn = localStorage.getItem(LS_AUDIO) !== 'off';
  var lastKey = 'welcome';
  var seen = {};
  var voiceBusy = false;

  var LINES = {
    welcome: { src: 'audio/voice_welcome.mp3', text: '천기당에 오신 것을 환영합니다. 생년월일시를 넣으시면, 당신의 명식을 열어 드립니다.' },
    saju:    { src: 'audio/voice_saju.mp3',    text: '명식이 열렸습니다. 겉으로 보이는 글자 너머, 타고난 기운의 흐름을 살펴보세요.' },
    tarot:   { src: 'audio/voice_tarot.mp3',   text: '마음을 가라앉히고, 지금 가장 끌리는 카드 세 장을 골라 보세요.' },
    daily:   { src: 'audio/voice_daily.mp3',   text: '오늘의 일진이 열렸습니다. 밀어붙일 때와 물러설 때를 함께 살펴보세요.' }
  };

  /* ---------- 오디오 요소 ---------- */
  var bgm = new Audio();
  bgm.src = 'audio/bgm.mp3';
  bgm.loop = true;
  bgm.preload = 'auto';

  var voice = new Audio();
  voice.preload = 'auto';

  /* ---------- WebAudio 게인 그래프 ---------- */
  var actx = null, bgmGain = null, voiceGain = null, graph = false;

  function initGraph() {
    if (graph) return true;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      actx = new AC();
      var s1 = actx.createMediaElementSource(bgm);
      bgmGain = actx.createGain(); bgmGain.gain.value = 0;
      s1.connect(bgmGain); bgmGain.connect(actx.destination);
      var s2 = actx.createMediaElementSource(voice);
      voiceGain = actx.createGain(); voiceGain.gain.value = 1;
      s2.connect(voiceGain); voiceGain.connect(actx.destination);
      graph = true;
      return true;
    } catch (e) {
      graph = false;
      return false;
    }
  }

  function resumeCtx() {
    if (graph && actx && actx.state === 'suspended') {
      var p = actx.resume();
      if (p && p.catch) p.catch(function () {});
    }
  }

  // 배경음악 레벨 (0~1)
  function bgmTo(v, ms) {
    if (graph) {
      var t = actx.currentTime, g = bgmGain.gain;
      g.cancelScheduledValues(t);
      g.setValueAtTime(g.value, t);
      g.linearRampToValueAtTime(v, t + ms / 1000);
    } else {
      rampEl(bgm, v, ms);
    }
  }

  function bgmLevel() {
    return graph ? bgmGain.gain.value : bgm.volume;
  }

  function rampEl(el, to, ms, done) {
    if (el._ramp) cancelAnimationFrame(el._ramp);
    var from = el.volume, t0 = performance.now();
    function step(t) {
      var k = Math.min(1, (t - t0) / ms);
      var e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      el.volume = Math.max(0, Math.min(1, from + (to - from) * e));
      if (k < 1) { el._ramp = requestAnimationFrame(step); }
      else { el._ramp = null; if (done) done(); }
    }
    el._ramp = requestAnimationFrame(step);
  }

  var voiceTimer = null;

  function safePlay(el) {
    var p = el.play();
    if (p && p.catch) {
      p.catch(function () {
        document.addEventListener('pointerdown', function retry() {
          if (soundOn && gateOpened && el === bgm) startBgm();
        }, { once: true });
      });
    }
  }

  function startBgm() {
    if (!soundOn || !gateOpened) return;
    resumeCtx();
    safePlay(bgm);
    bgmTo(voiceBusy ? DUCK_LEVEL : BGM_LEVEL, 1800);
  }

  function duck(on) {
    voiceBusy = !!on;
    if (!soundOn || !gateOpened) return;
    bgmTo(on ? DUCK_LEVEL : BGM_LEVEL, on ? 420 : 1000);
  }

  function setSound(on, persist) {
    soundOn = on;
    if (persist) localStorage.setItem(LS_AUDIO, on ? 'on' : 'off');
    if (guideMute) guideMute.setAttribute('aria-pressed', on ? 'true' : 'false');
    if (muteLabel) muteLabel.textContent = on ? '소리 켜짐' : '소리 꺼짐';
    if (bgmBtn) {
      bgmBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
      if (bgmState) bgmState.textContent = on ? 'ON' : 'OFF';
    }
    if (!on) {
      clearTimeout(voiceTimer); voiceTimer = null;
      voiceBusy = false;
      try { voice.pause(); } catch (e) {}
      speaking(false);
      bgmTo(0, 700);
      setTimeout(function () { if (!soundOn) { try { bgm.pause(); } catch (e) {} } }, 760);
    } else if (gateOpened) {
      startBgm();
    }
  }

  /* ---------- 안내 캐릭터 ---------- */
  function isMobile() { return !!(MOBILE && MOBILE.matches); }

  function setBubble(open) {
    if (!guide) return;
    guide.classList.toggle('collapsed', !open);
    var c = $('#guide-collapse');
    if (c) { c.setAttribute('aria-expanded', open ? 'true' : 'false'); c.textContent = open ? '−' : '+'; }
    var a = $('#guide-ava');
    if (a) a.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  function openBubble() {
    if (!guide) return;
    // 모바일: 히어로 문구·영상을 가리지 않도록 기본은 접힌 채로 두고,
    // 사용자가 아바타를 눌러 연 경우에만 펼친다.
    if (isMobile() && !guideUserOpened) { setBubble(false); return; }
    setBubble(true);
  }

  function setGuideText(t) {
    if (!guideText) return;
    if (guideText.textContent === t && guideText.style.opacity !== '0') return;
    guideText.style.opacity = '0';
    setTimeout(function () { guideText.textContent = t; guideText.style.opacity = '1'; }, 130);
  }
  if (guideText) guideText.style.transition = 'opacity .18s ease';

  function speaking(on) {
    if (guide) guide.classList.toggle('speaking', !!on);
  }

  function playVoice(key) {
    var line = LINES[key];
    if (!line) return;
    lastKey = key;
    openBubble();
    setGuideText(line.text);

    if (!soundOn) { speaking(false); return; }
    if (!gateOpened) return;

    clearTimeout(voiceTimer); voiceTimer = null;
    try { voice.pause(); } catch (e) {}
    if (voice.getAttribute('src') !== line.src) voice.src = line.src;
    try { voice.currentTime = 0; } catch (e) {}
    duck(true);
    speaking(true);
    var p = voice.play();
    if (p && p.catch) p.catch(function () { duck(false); speaking(false); });
  }

  if (voice) {
    voice.addEventListener('playing', function () {
      speaking(true);
      duck(true);
      clearTimeout(voiceTimer);
      var dur = (voice.duration && isFinite(voice.duration) ? voice.duration : 7) * 1000;
      voiceTimer = setTimeout(function () { duck(false); speaking(false); }, dur + 400);
    });
    voice.addEventListener('ended', function () {
      clearTimeout(voiceTimer); voiceTimer = null;
      speaking(false);
      duck(false);
    });
    voice.addEventListener('error', function () {
      clearTimeout(voiceTimer); voiceTimer = null;
      speaking(false);
      duck(false);
    });
  }

  /* ---------- 대문 ---------- */
  function dust() {
    var host = $('.gate-dust');
    if (!host) return;
    var html = '';
    for (var i = 0; i < 26; i++) {
      html += '<i style="left:' + (Math.random() * 100).toFixed(2) + '%;bottom:' + (Math.random() * 60).toFixed(2) +
        '%;animation-duration:' + (9 + Math.random() * 9).toFixed(2) + 's;animation-delay:-' +
        (Math.random() * 9).toFixed(2) + 's;transform:scale(' + (0.5 + Math.random() * 1.1).toFixed(2) + ')"></i>';
    }
    host.innerHTML = html;
  }

  function openGate(silent) {
    if (gateOpened) return;
    gateOpened = true;
    // 대문이 열리는 순간 인트로 영상을 처음부터 — 환영 음성과 같은 출발점
    if (window.CG_FILM && window.CG_FILM.startIntro) window.CG_FILM.startIntro();

    document.body.classList.remove('gate-locked');
    if (gate) gate.classList.add('open');
    var burst = $('#gate-burst');
    if (burst) setTimeout(function () { burst.classList.add('hide'); }, 1000);
    setTimeout(function () {
      if (!gate) return;
      gate.classList.add('gone');
      gate.setAttribute('aria-hidden', 'true');
    }, 2500);

    if (silent) {
      setSound(false, false);                 // 이번 방문만 조용히 (저장하지 않음)
      setTimeout(function () { setGuideText(LINES.welcome.text); openBubble(); }, 700);
      return;
    }

    // 사용자 제스처 안에서 오디오 그래프를 만들고 BGM·환영 음성을 바로 시작한다.
    initGraph();
    resumeCtx();
    if (soundOn) {
      safePlay(bgm);
      playVoice('welcome');
    } else {
      setGuideText(LINES.welcome.text);
    }
    setTimeout(openBubble, 600);
  }

  if (gate) {
    document.body.classList.add('gate-locked');
    dust();
    var openBtn = $('#gate-open');
    if (openBtn) {
      openBtn.addEventListener('click', function () { openGate(false); });
      setTimeout(function () { try { openBtn.focus({ preventScroll: true }); } catch (e) {} }, 260);
    }
    var silentBtn = $('#gate-silent');
    if (silentBtn) silentBtn.addEventListener('click', function () { openGate(true); });
  }

  /* ---------- 위젯 조작 ---------- */
  function toggleBubble() {
    if (!guide) return;
    var open = guide.classList.contains('collapsed');   // 접혀 있으면 이번엔 펼친다
    if (open) guideUserOpened = true;                   // 사용자가 직접 펼침
    setBubble(open);
    if (open) setGuideText(LINES[lastKey].text);
  }

  // 첫 진입: 모바일이면 작은 원형 아바타만 띄운다(히어로 문구·영상 가림 없음)
  if (guide) {
    setBubble(!isMobile());
    if (MOBILE) {
      var onBp = function () {
        if (isMobile() && !guideUserOpened) setBubble(false);
      };
      if (MOBILE.addEventListener) MOBILE.addEventListener('change', onBp);
      else if (MOBILE.addListener) MOBILE.addListener(onBp);
    }
  }

  var guideAva = $('#guide-ava');
  if (guideAva) guideAva.addEventListener('click', toggleBubble);

  var collapseBtn = $('#guide-collapse');
  if (collapseBtn) {
    collapseBtn.addEventListener('click', function (ev) {
      ev.stopPropagation();
      toggleBubble();
    });
  }

  var replayBtn = $('#guide-replay');
  if (replayBtn) {
    replayBtn.addEventListener('click', function () {
      if (!soundOn) setSound(true, true);
      playVoice(lastKey);
    });
  }

  if (guideMute) {
    guideMute.addEventListener('click', function () {
      setSound(!soundOn, true);
      if (soundOn) playVoice(lastKey);
    });
  }

  if (bgmBtn) {
    bgmBtn.addEventListener('click', function () {
      setSound(!soundOn, true);
    });
  }

  /* ---------- 탭·사주 결과에 맞춰 안내 ---------- */
  document.addEventListener('click', function (ev) {
    var t = ev.target;
    if (!t || !t.closest) return;
    var b = t.closest('[data-tab],[data-goto]');
    if (!b || !gateOpened) return;
    var name = b.getAttribute('data-tab') || b.getAttribute('data-goto');
    if (name === 'tarot' && !seen.tarot) {
      seen.tarot = true;
      setTimeout(function () { playVoice('tarot'); }, 520);
    } else if (name === 'today' && !seen.today) {
      seen.today = true;
      setTimeout(function () { playVoice('daily'); }, 620);
    }
  }, true);

  var sajuForm = document.getElementById('saju-form');
  if (sajuForm) {
    sajuForm.addEventListener('submit', function () {
      setTimeout(function () {
        var out = document.getElementById('saju-out');
        if (out && !out.classList.contains('hidden') && gateOpened) playVoice('saju');
      }, 560);
    });
  }

  /* ---------- 화면 전환 시 배경음악 잠시 멈춤 ---------- */
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      try { bgm.pause(); } catch (e) {}
    } else if (soundOn && gateOpened) {
      startBgm();
    }
  });

  /* ---------- 초기 상태 ---------- */
  setSound(soundOn, false);

  /* 검증·디버깅용 읽기 전용 핸들 */
  window.CG_AUDIO = {
    bgm: bgm,
    voice: voice,
    bgmLevel: bgmLevel,
    isSoundOn: function () { return soundOn; },
    isGateOpened: function () { return gateOpened; }
  };
})();
