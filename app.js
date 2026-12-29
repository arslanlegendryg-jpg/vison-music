/* Vison Music — Liquid Glass Music. Plays songs through the YouTube IFrame player. */
(function () {
  'use strict';

  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };

  var LIBRARY = [
    { id: 'kJQP7kiw5Fk', title: 'Despacito', artist: 'Luis Fonsi ft. Daddy Yankee' },
    { id: 'JGwWNGJdvx8', title: 'Shape of You', artist: 'Ed Sheeran' },
    { id: '4NRXx6U8ABQ', title: 'Blinding Lights', artist: 'The Weeknd' },
    { id: 'OPf0YbXqDm0', title: 'Uptown Funk', artist: 'Mark Ronson ft. Bruno Mars' },
    { id: 'RgKAFK5djSk', title: 'See You Again', artist: 'Wiz Khalifa ft. Charlie Puth' },
    { id: '60ItHLz5WEA', title: 'Faded', artist: 'Alan Walker' },
    { id: 'hT_nvWreIhg', title: 'Counting Stars', artist: 'OneRepublic' },
    { id: 'YQHsXMglC9A', title: 'Hello', artist: 'Adele' },
    { id: '9bZkp7q19f0', title: 'Gangnam Style', artist: 'PSY' },
    { id: 'CevxZvSJLk8', title: 'Roar', artist: 'Katy Perry' },
    { id: 'fRh_vgS2dFE', title: 'Sorry', artist: 'Justin Bieber' },
    { id: '09R8_2nJtjg', title: 'Sugar', artist: 'Maroon 5' }
  ];

  var ICON_PLAY = '<svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l11-6.5a1 1 0 0 0 0-1.72l-11-6.5A1 1 0 0 0 8 5.5Z"/></svg>';
  var ICON_PAUSE = '<svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor"><rect x="6" y="5" width="4.6" height="14" rx="1.6"/><rect x="13.4" y="5" width="4.6" height="14" rx="1.6"/></svg>';
  var ICON_PLAY_SM = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.87l11-6.5a1 1 0 0 0 0-1.74l-11-6.5A1 1 0 0 0 8 5.5Z"/></svg>';
  var ICON_VOL = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';
  var ICON_MUTE = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';

  var library = LIBRARY.map(function (t) { return { id: t.id, title: t.title, artist: t.artist }; });
  var current = 0;
  var isPlaying = false;
  var shuffleOn = false;
  var repeatOn = false;
  var muted = false;
  var view = 'home';
  var pendingPlayId = null;
  var player = null;
  var playerReady = false;
  var duration = 0;
  var isDragging = false;
  var errorStreak = 0;
  var ytFailed = false;

  var liked = new Set();
  try {
    var saved = JSON.parse(localStorage.getItem('vison-liked') || '[]');
    if (Array.isArray(saved)) liked = new Set(saved);
  } catch (e) { /* ignore bad storage */ }

  function esc(str) {
    return String(str).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function fmt(s) {
    s = Math.max(0, Math.floor(s || 0));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return m + ':' + (r < 10 ? '0' + r : r);
  }

  function applyCover(img, id) {
    var fallback = 'https://i.ytimg.com/vi/' + id + '/mqdefault.jpg';
    img.onerror = function () {
      this.onerror = null;
      this.src = fallback;
    };
    img.onload = function () {
      // YouTube returns a small grey placeholder when a big cover does not exist.
      if (this.naturalWidth <= 120) {
        this.onload = null;
        this.src = fallback;
      }
    };
    img.src = 'https://i.ytimg.com/vi/' + id + '/maxresdefault.jpg';
  }

  function saveLiked() {
    try { localStorage.setItem('vison-liked', JSON.stringify(Array.from(liked))); } catch (e) { /* ignore */ }
  }

  var toastTimer = null;
  function showToast(msg) {
    var el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2800);
  }

  /* ---------- Rendering ---------- */

  function renderHero() {
    var t = library[current];
    $('#title').textContent = t.title;
    $('#artist').textContent = t.artist;
    applyCover($('#cover'), t.id);
    var likeBtn = $('#btn-like');
    likeBtn.classList.toggle('liked', liked.has(t.id));
    likeBtn.setAttribute('aria-pressed', liked.has(t.id) ? 'true' : 'false');
    document.title = t.title + ' · Vison Music';
  }

  function visibleList() {
    var q = $('#search').value.trim().toLowerCase();
    var list = library.slice();
    if (view === 'liked') list = list.filter(function (t) { return liked.has(t.id); });
    if (q) {
      list = list.filter(function (t) {
        return (t.title + ' ' + t.artist).toLowerCase().indexOf(q) !== -1;
      });
    }
    return list;
  }

  function renderGrid() {
    var list = visibleList();
    var grid = $('#grid');
    grid.innerHTML = '';
    $('#empty').hidden = list.length > 0;
    $('#count').textContent = list.length + (list.length === 1 ? ' song' : ' songs');

    list.forEach(function (t) {
      var idx = library.indexOf(t);
      var card = document.createElement('button');
      card.type = 'button';
      card.className = 'card' + (idx === current ? ' active' : '');
      card.innerHTML =
        '<div class="card-cover"><img alt="" loading="lazy" /><span class="card-play">' + ICON_PLAY_SM + '</span></div>' +
        '<div class="card-meta"><div class="card-title">' + esc(t.title) + '</div>' +
        '<div class="card-artist">' + esc(t.artist) + '</div></div>';
      applyCover(card.querySelector('img'), t.id);
      card.addEventListener('click', function () { select(idx, true); });
      grid.appendChild(card);
    });
  }

  function renderQueue() {
    var list = library.slice(current + 1).concat(library.slice(0, current));
    $('#queue-count').textContent = list.length + (list.length === 1 ? ' song' : ' songs');
    var el = $('#queue');
    el.innerHTML = '';
    list.forEach(function (t) {
      var idx = library.indexOf(t);
      var row = document.createElement('button');
      row.type = 'button';
      row.className = 'q-row';
      row.innerHTML =
        '<img alt="" loading="lazy" />' +
        '<div class="q-meta"><div class="q-title">' + esc(t.title) + '</div>' +
        '<div class="q-artist">' + esc(t.artist) + '</div></div>';
      applyCover(row.querySelector('img'), t.id);
      row.addEventListener('click', function () { select(idx, true); });
      el.appendChild(row);
    });
  }

  function renderPlayState() {
    document.body.classList.toggle('playing', isPlaying);
    var btn = $('#btn-play');
    btn.innerHTML = isPlaying ? ICON_PAUSE : ICON_PLAY;
    btn.setAttribute('aria-label', isPlaying ? 'Pause' : 'Play');
    btn.title = isPlaying ? 'Pause' : 'Play';
  }

  function renderVolIcon() {
    var v = Number($('#volume').value);
    $('#vol-icon').outerHTML = (muted || v === 0 ? ICON_MUTE : ICON_VOL).replace('<svg ', '<svg id="vol-icon" ');
  }

  function setProgress(t, d) {
    var pct = d > 0 ? Math.min(1, t / d) : 0;
    var range = $('#progress');
    range.value = String(Math.round(pct * 1000));
    range.style.setProperty('--fill', (pct * 100) + '%');
    $('#t-cur').textContent = fmt(t);
    $('#t-dur').textContent = d > 0 ? fmt(d) : '0:00';
  }

  /* ---------- Playback ---------- */

  function select(index, autoplay) {
    current = index;
    var t = library[current];
    duration = 0;
    errorStreak = 0;
    setProgress(0, 0);
    renderHero();
    renderGrid();
    renderQueue();

    if (playerReady && player && typeof player.loadVideoById === 'function') {
      if (autoplay) player.loadVideoById(t.id);
      else player.cueVideoById(t.id);
    } else {
      pendingPlayId = autoplay ? t.id : null;
    }
  }

  function togglePlay() {
    if (!playerReady || !player) {
      showToast(ytFailed ? 'The YouTube player did not load. Check your connection.' : 'The player is still loading…');
      return;
    }
    var st = player.getPlayerState();
    if (st === 1) player.pauseVideo();
    else player.playVideo();
  }

  function nextTrack() {
    if (library.length < 2) return;
    var i;
    if (shuffleOn) {
      do { i = Math.floor(Math.random() * library.length); } while (i === current);
    } else {
      i = (current + 1) % library.length;
    }
    select(i, true);
  }

  function prevTrack() {
    if (playerReady && player && typeof player.getCurrentTime === 'function' && player.getCurrentTime() > 3) {
      player.seekTo(0, true);
      return;
    }
    if (library.length < 2) { if (playerReady && player) player.seekTo(0, true); return; }
    var i = (current - 1 + library.length) % library.length;
    select(i, true);
  }

  function onReady() {
    playerReady = true;
    ytFailed = false;
    try { player.setVolume(Number($('#volume').value)); } catch (e) { /* ignore */ }
    if (pendingPlayId) {
      var id = pendingPlayId;
      pendingPlayId = null;
      player.loadVideoById(id);
    } else {
      try { player.cueVideoById(library[current].id); } catch (e) { /* ignore */ }
    }
  }

  function onStateChange(e) {
    var s = e.data;
    if (s === 1) {
      isPlaying = true;
      errorStreak = 0;
      renderPlayState();
      try { duration = player.getDuration() || duration; } catch (err) { /* ignore */ }
    } else if (s === 2) {
      isPlaying = false;
      renderPlayState();
    } else if (s === 0) {
      if (repeatOn) {
        player.seekTo(0, true);
        player.playVideo();
      } else {
        nextTrack();
      }
    } else if (s === 5) {
      isPlaying = false;
      renderPlayState();
    }
  }

  function onError() {
    isPlaying = false;
    renderPlayState();
    errorStreak += 1;
    showToast('This video cannot play here. Try another song.');
    if (errorStreak <= 2 && library.length > 1) {
      setTimeout(nextTrack, 1500);
    }
  }

  window.onYouTubeIframeAPIReady = function () {
    player = new YT.Player('yt-player', {
      width: 1,
      height: 1,
      videoId: library[current].id,
      playerVars: { autoplay: 0, controls: 0, disablekb: 1, playsinline: 1, modestbranding: 1, rel: 0 },
      events: { onReady: onReady, onStateChange: onStateChange, onError: onError }
    });
  };

  function initYouTube() {
    var tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    tag.onerror = function () {
      ytFailed = true;
      showToast('The YouTube player did not load. Check your connection.');
    };
    document.head.appendChild(tag);
    setTimeout(function () {
      if (!playerReady) {
        ytFailed = true;
        showToast('The YouTube player is slow to load. Check your connection.');
      }
    }, 10000);
  }

  /* ---------- YouTube link ---------- */

  function extractId(raw) {
    if (/^[A-Za-z0-9_-]{11}$/.test(raw)) return raw;
    try {
      var u = new URL(raw);
      var v = u.searchParams.get('v');
      if (v && /^[A-Za-z0-9_-]{11}$/.test(v)) return v;
      var m = u.pathname.match(/\/(?:shorts|embed|live)\/([A-Za-z0-9_-]{11})/);
      if (m) return m[1];
      if (u.hostname.indexOf('youtu.be') !== -1) {
        var id = u.pathname.slice(1, 12);
        if (/^[A-Za-z0-9_-]{11}$/.test(id)) return id;
      }
    } catch (e) { /* not a URL */ }
    return null;
  }

  function addFromLink() {
    var input = $('#yt-link');
    var id = extractId(input.value.trim());
    if (!id) { showToast('Paste a full YouTube link.'); return; }
    input.value = '';
    var existing = -1;
    for (var i = 0; i < library.length; i++) {
      if (library[i].id === id) { existing = i; break; }
    }
    if (existing !== -1) { select(existing, true); return; }
    library.push({ id: id, title: 'YouTube track', artist: 'Added from link' });
    select(library.length - 1, true);
    showToast('Added to the queue.');
  }

  /* ---------- Events ---------- */

  function bindEvents() {
    $('#btn-play').addEventListener('click', togglePlay);
    $('#btn-next').addEventListener('click', nextTrack);
    $('#btn-prev').addEventListener('click', prevTrack);

    $('#btn-shuffle').addEventListener('click', function () {
      shuffleOn = !shuffleOn;
      this.classList.toggle('active', shuffleOn);
      this.setAttribute('aria-pressed', shuffleOn ? 'true' : 'false');
    });

    $('#btn-repeat').addEventListener('click', function () {
      repeatOn = !repeatOn;
      this.classList.toggle('active', repeatOn);
      this.setAttribute('aria-pressed', repeatOn ? 'true' : 'false');
    });

    $('#btn-like').addEventListener('click', function () {
      var t = library[current];
      if (liked.has(t.id)) liked['delete'](t.id);
      else liked.add(t.id);
      saveLiked();
      renderHero();
      renderGrid();
    });

    var progress = $('#progress');
    progress.addEventListener('pointerdown', function () { isDragging = true; });
    window.addEventListener('pointerup', function () { isDragging = false; });
    progress.addEventListener('input', function () {
      var pct = Number(progress.value) / 1000;
      progress.style.setProperty('--fill', (pct * 100) + '%');
      if (duration > 0) {
        $('#t-cur').textContent = fmt(pct * duration);
        if (playerReady && player && typeof player.seekTo === 'function') player.seekTo(pct * duration, true);
      }
    });

    var volume = $('#volume');
    volume.style.setProperty('--fill', volume.value + '%');
    volume.addEventListener('input', function () {
      var v = Number(volume.value);
      volume.style.setProperty('--fill', v + '%');
      $('#vol-num').textContent = String(v);
      if (playerReady && player && typeof player.setVolume === 'function') {
        player.setVolume(v);
        if (v > 0 && muted) {
          muted = false;
          player.unMute();
        }
      }
      if (v === 0) muted = true;
      renderVolIcon();
    });

    $('#btn-mute').addEventListener('click', function () {
      if (!playerReady || !player) return;
      muted = !muted;
      if (muted) player.mute(); else player.unMute();
      renderVolIcon();
    });

    $$('.nav-item').forEach(function (btn) {
      btn.addEventListener('click', function () {
        view = btn.dataset.view;
        $$('.nav-item').forEach(function (b) { b.classList.toggle('active', b === btn); });
        if (view === 'liked') {
          $('#section-title').textContent = 'Favorites';
          $('#search').value = '';
          renderGrid();
        } else if (view === 'search') {
          $('#section-title').textContent = 'Search';
          $('#search').focus();
          renderGrid();
        } else {
          $('#section-title').textContent = 'For You';
          renderGrid();
        }
      });
    });

    $('#search').addEventListener('input', renderGrid);

    $('#btn-add').addEventListener('click', addFromLink);
    $('#yt-link').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') addFromLink();
    });

    document.addEventListener('keydown', function (e) {
      var tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON') return;
      if (e.code === 'Space') { e.preventDefault(); togglePlay(); }
    });

    setInterval(function () {
      if (!playerReady || !player || typeof player.getCurrentTime !== 'function') return;
      if (isDragging) return;
      try {
        var t = player.getCurrentTime() || 0;
        var d = player.getDuration() || 0;
        if (d > 0) duration = d;
        setProgress(t, duration);
      } catch (e) { /* player not ready */ }
    }, 250);
  }

  /* ---------- Install + offline shell ---------- */
  var deferredPrompt = null;
  var installBtn = $('#btn-install');
  var isIos = /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  function isStandalone() {
    return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
      window.navigator.standalone === true;
  }

  function updateInstallButton() {
    installBtn.hidden = isStandalone() || (!deferredPrompt && !isIos);
  }

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredPrompt = e;
    updateInstallButton();
  });

  window.addEventListener('appinstalled', function () {
    deferredPrompt = null;
    updateInstallButton();
    showToast('Vison Music is installed. Open it from your app list or home screen.');
  });

  installBtn.addEventListener('click', function () {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      deferredPrompt.userChoice.then(function () {
        deferredPrompt = null;
        updateInstallButton();
      }, function () {
        deferredPrompt = null;
        updateInstallButton();
      });
    } else if (isIos) {
      showToast('On iPhone and iPad: tap Share, then "Add to Home Screen".');
    }
  });

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function () { /* offline shell is optional */ });
    });
  }

  /* ---------- Start ---------- */
  renderHero();
  renderGrid();
  renderQueue();
  renderPlayState();
  renderVolIcon();
  bindEvents();
  updateInstallButton();
  initYouTube();
})();
