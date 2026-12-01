/* ============================================================
   天機堂 v3.0 — 히어로 카드 영상(입모양 립싱크) 제어
   · 영상 파일 자체에 환영 음성(AAC)이 들어 있다 → 영상과 음성 0ms 동기
   · 대문 버튼 클릭(사용자 제스처) 안에서 muted=false, currentTime=0, play()
   · 자막은 heroVideo.currentTime 기준 timeupdate 로 전환
   · 우측 상단 3막대 인디케이터 = 자막 장면 진행도
   ============================================================ */
(function () {
  'use strict';

  var REDUCE = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  var video = document.getElementById('heroVideo');
  var caps = Array.prototype.slice.call(document.querySelectorAll('.hcap'));
  var bars = Array.prototype.slice.call(document.querySelectorAll('#hero-bars button'));
  var replay = document.getElementById('hero-replay');
  var started = false;
  var mutedEntry = false;

  function play(el) {
    if (!el) return;
    var p = el.play();
    if (p && p.catch) p.catch(function () {});
  }

  function capIndexAt(t) {
    var idx = -1;
    for (var i = 0; i < caps.length; i++) {
      var a = parseFloat(caps[i].getAttribute('data-from')) || 0;
      var b = parseFloat(caps[i].getAttribute('data-to')) || 999;
      if (t >= a && t < b) idx = i;
    }
    return idx;
  }

  function sync() {
    if (!video) return;
    var t = video.currentTime || 0;
    var idx = capIndexAt(t);
    caps.forEach(function (c, i) { c.classList.toggle('on', i === idx); });
    bars.forEach(function (b, i) {
      b.classList.toggle('on', idx >= 0 ? i <= idx : false);
    });
  }

  function resetCaps() {
    caps.forEach(function (c, i) { c.classList.toggle('on', i === 0); });
    bars.forEach(function (b, i) { b.classList.toggle('on', i === 0); });
  }

  function finish() {
    if (replay) replay.hidden = false;
    bars.forEach(function (b) { b.classList.add('on'); });
    // 영상이 끝나도 마지막 대사를 남겨 둔다
    caps.forEach(function (c, i) { c.classList.toggle('on', i === caps.length - 1); });
  }

  function start(withSound) {
    if (!video) return;
    mutedEntry = !withSound;
    video.muted = !withSound;
    try { video.currentTime = 0; } catch (e) {}
    if (replay) replay.hidden = true;
    resetCaps();
    play(video);
    started = true;
  }

  if (video) {
    video.addEventListener('timeupdate', sync);
    video.addEventListener('seeked', sync);
    video.addEventListener('loadedmetadata', function () { if (!started) resetCaps(); });
    video.addEventListener('ended', finish);
    video.addEventListener('error', function () { resetCaps(); });
    video.addEventListener('play', function () { if (replay) replay.hidden = true; });

    if (REDUCE) {
      video.removeAttribute('autoplay');
      resetCaps();
    }

    if (replay) replay.addEventListener('click', function () {
      start(!mutedEntry);
    });

    document.addEventListener('visibilitychange', function () {
      if (document.hidden && video && !video.paused) video.pause();
    });
  }

  window.CG_FILM = {
    startIntro: function (withSound) { start(withSound !== false); },
    isStarted: function () { return started; },
    isReduced: function () { return REDUCE; },
    video: video
  };
})();
