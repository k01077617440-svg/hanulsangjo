/* ==========================================================================
   한울 후불 상조 — 공식 홈페이지 스크립트
   1) 헤더 스크롤 그림자   2) 모바일 메뉴   3) FAQ 아코디언
   4) 쇼츠 재생 모달       5) 진행 사진 갤러리 (photos.json)
   ========================================================================== */
(function () {
  'use strict';

  /* ---------- 1. 헤더 스크롤 상태 ---------- */
  var header = document.querySelector('.site-header');
  function onScroll() {
    if (!header) return;
    header.classList.toggle('is-scrolled', window.scrollY > 8);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- 2. 모바일 메뉴 ---------- */
  var navToggle = document.getElementById('navToggle');
  var mainNav = document.getElementById('mainNav');
  if (navToggle && mainNav) {
    var setNav = function (open) {
      navToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      navToggle.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
      mainNav.classList.toggle('is-open', open);
    };
    navToggle.addEventListener('click', function () {
      setNav(navToggle.getAttribute('aria-expanded') !== 'true');
    });
    mainNav.addEventListener('click', function (e) {
      if (e.target.closest('a')) setNav(false);
    });
    document.addEventListener('click', function (e) {
      if (navToggle.getAttribute('aria-expanded') !== 'true') return;
      if (e.target.closest('#mainNav') || e.target.closest('#navToggle')) return;
      setNav(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && navToggle.getAttribute('aria-expanded') === 'true') {
        setNav(false);
        navToggle.focus();
      }
    });
  }

  /* ---------- 3. FAQ 아코디언 ---------- */
  var faqButtons = Array.prototype.slice.call(document.querySelectorAll('.faq-q'));
  faqButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var expanded = btn.getAttribute('aria-expanded') === 'true';
      var panel = document.getElementById(btn.getAttribute('aria-controls'));
      var item = btn.closest('.faq-item');
      // 다른 열린 항목은 닫기
      faqButtons.forEach(function (other) {
        if (other === btn) return;
        var otherPanel = document.getElementById(other.getAttribute('aria-controls'));
        other.setAttribute('aria-expanded', 'false');
        if (otherPanel) otherPanel.hidden = true;
        var otherItem = other.closest('.faq-item');
        if (otherItem) otherItem.classList.remove('is-open');
      });
      btn.setAttribute('aria-expanded', expanded ? 'false' : 'true');
      if (panel) panel.hidden = expanded;
      if (item) item.classList.toggle('is-open', !expanded);
    });
  });
  faqButtons.forEach(function (btn) {
    var item = btn.closest('.faq-item');
    if (item && btn.getAttribute('aria-expanded') === 'true') item.classList.add('is-open');
  });

  /* ---------- 4. 쇼츠 재생 모달 ---------- */
  var modal = document.getElementById('videoModal');
  var modalTitle = document.getElementById('videoModalTitle');
  var frame = document.getElementById('videoFrame');
  var modalLink = document.getElementById('videoModalLink');
  var lastTrigger = null;

  function openVideo(trigger) {
    if (!modal || !frame) return;
    var id = trigger.getAttribute('data-video-id');
    var title = trigger.getAttribute('data-video-title') || '한울 후불 상조 쇼츠';
    var href = trigger.getAttribute('href') || '';
    lastTrigger = trigger;
    if (modalTitle) modalTitle.textContent = title;
    frame.title = title + ' 유튜브 쇼츠 영상';
    frame.src = 'https://www.youtube.com/embed/' + encodeURIComponent(id) +
      '?autoplay=1&rel=0&playsinline=1&modestbranding=1';
    if (modalLink) modalLink.href = href;
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    if (typeof pauseBgmForVideo === 'function') pauseBgmForVideo();
    var closeBtn = modal.querySelector('.modal-close');
    if (closeBtn) closeBtn.focus();
  }

  function closeVideo() {
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    if (frame) frame.src = 'about:blank';
    document.body.style.overflow = '';
    if (typeof resumeBgmAfterVideo === 'function') resumeBgmAfterVideo();
    if (lastTrigger && typeof lastTrigger.focus === 'function') lastTrigger.focus();
    lastTrigger = null;
  }

  document.querySelectorAll('.video-card[data-video-id], .video-row[data-video-id]').forEach(function (card) {
    card.addEventListener('click', function (e) {
      // 새 창으로 열기(컨트롤/휠클릭)를 원하는 사용자는 그대로 링크 이동
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
      openVideo(card);
    });
  });

  if (modal) {
    modal.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]')) closeVideo();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !modal.hidden) closeVideo();
    });
  }

  /* ---------- 5. 진행 사진 갤러리 (photos.json) + 라이트박스 + 배경음악 ---------- */
  var galleryGrid = document.getElementById('galleryGrid');
  var galleryTabs = document.getElementById('galleryTabs');
  var galleryMore = document.getElementById('galleryMore');
  var galleryMoreCount = document.getElementById('galleryMoreCount');
  var galleryUpcoming = document.getElementById('galleryUpcoming');
  var lightbox = document.getElementById('lightbox');
  var lightboxImg = document.getElementById('lightboxImg');
  var lightboxCaption = document.getElementById('lightboxCaption');
  var lightboxCounter = document.getElementById('lightboxCounter');
  var bgmBtn = document.getElementById('bgmBtn');
  var bgmLabel = document.getElementById('bgmLabel');

  var FALLBACK_CATEGORIES = [
    { id: 'binso', label: '빈소 의전', caption: '빈소 제단과 조문 맞이', short: '빈소' },
    { id: 'ipgwan', label: '입관 의전', caption: '입관 예식과 생화 꽃관·수의', short: '입관' },
    { id: 'jangji', label: '장지 안치', caption: '봉안당·수목장·자연장 안치 의전', short: '장지' },
    { id: 'vehicle', label: '의전 차량', caption: '리무진·장의버스·운구 차량 운행', short: '차량' }
  ];
  var galleryState = { categories: [], photos: [], filter: 'all', shown: 8, pageSize: 8, visible: [] };
  var lastGalleryTrigger = null;
  var lbIndex = 0;

  function svgIcon(id) {
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'icon');
    svg.setAttribute('aria-hidden', 'true');
    var use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', '#' + id);
    svg.appendChild(use);
    return svg;
  }

  function categoryInfo(id) {
    for (var i = 0; i < galleryState.categories.length; i++) {
      if (galleryState.categories[i].id === id) return galleryState.categories[i];
    }
    return { id: id, label: '', caption: '' };
  }

  function filteredPhotos() {
    if (galleryState.filter === 'all') return galleryState.photos;
    return galleryState.photos.filter(function (p) { return p.category === galleryState.filter; });
  }

  function renderTabs() {
    if (!galleryTabs) return;
    galleryTabs.innerHTML = '';
    var tabs = [{ id: 'all', label: '전체', count: galleryState.photos.length }];
    galleryState.categories.forEach(function (c) {
      var n = galleryState.photos.filter(function (p) { return p.category === c.id; }).length;
      tabs.push({ id: c.id, label: c.label, count: n });
    });
    tabs.forEach(function (t) {
      if (!t.count) return;
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'gallery-tab' + (galleryState.filter === t.id ? ' is-active' : '');
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', galleryState.filter === t.id ? 'true' : 'false');
      b.setAttribute('data-filter', t.id);
      b.innerHTML = '';
      var lab = document.createElement('span');
      lab.textContent = t.label;
      var cnt = document.createElement('span');
      cnt.className = 'gallery-tab-count';
      cnt.textContent = t.count;
      b.appendChild(lab);
      b.appendChild(cnt);
      b.addEventListener('click', function () {
        galleryState.filter = t.id;
        galleryState.shown = galleryState.pageSize;
        renderTabs();
        renderGrid();
      });
      galleryTabs.appendChild(b);
    });
  }

  function renderGrid() {
    if (!galleryGrid) return;
    var list = filteredPhotos();
    galleryState.visible = list;
    var slice = list.slice(0, galleryState.shown);
    galleryGrid.innerHTML = '';
    var frag = document.createDocumentFragment();
    slice.forEach(function (photo, idx) {
      var info = categoryInfo(photo.category);
      var li = document.createElement('li');
      li.className = 'gallery-item gallery-item--photo';
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'gallery-thumb';
      btn.setAttribute('aria-label', (photo.alt || info.label) + ' 크게 보기');
      var img = document.createElement('img');
      img.src = photo.image;
      img.alt = photo.alt || ((info.label || '') + ' — ' + (info.caption || ''));
      img.loading = idx < 4 ? 'eager' : 'lazy';
      img.decoding = 'async';
      var cap = document.createElement('span');
      cap.className = 'gallery-thumb-cap';
      cap.textContent = info.label || '';
      btn.appendChild(img);
      btn.appendChild(cap);
      btn.addEventListener('click', function () {
        lastGalleryTrigger = btn;
        openLightbox(idx);
      });
      li.appendChild(btn);
      frag.appendChild(li);
    });
    galleryGrid.appendChild(frag);

    var remaining = list.length - slice.length;
    if (galleryMore) {
      if (remaining > 0) {
        galleryMore.hidden = false;
        galleryMoreCount.textContent = '(' + remaining + '장)';
      } else {
        galleryMore.hidden = true;
      }
    }
    renderUpcoming();
  }

  function renderUpcoming() {
    if (!galleryUpcoming) return;
    var up = galleryState.upcoming || [];
    if (!up.length) { galleryUpcoming.hidden = true; return; }
    galleryUpcoming.hidden = false;
    galleryUpcoming.textContent = '앞으로 ' + up.map(function (u) { return u.label || u; }).join(' · ') + ' 사진도 차례로 등록해 드립니다.';
  }

  function openLightbox(idx) {
    if (!lightbox || !galleryState.visible.length) return;
    lbIndex = Math.max(0, Math.min(galleryState.visible.length - 1, idx));
    updateLightbox();
    lightbox.hidden = false;
    document.body.style.overflow = 'hidden';
    var closeBtn = lightbox.querySelector('.lightbox-close');
    if (closeBtn) closeBtn.focus();
  }

  function updateLightbox() {
    var p = galleryState.visible[lbIndex];
    if (!p) return;
    var info = categoryInfo(p.category);
    lightboxImg.src = p.image;
    lightboxImg.alt = p.alt || ((info.label || '') + ' — ' + (info.caption || ''));
    lightboxCaption.textContent = (info.label || '') + (info.caption ? ' · ' + info.caption : '');
    lightboxCounter.textContent = (lbIndex + 1) + ' / ' + galleryState.visible.length;
  }

  function stepLightbox(delta) {
    var len = galleryState.visible.length;
    if (!len) return;
    lbIndex = (lbIndex + delta + len) % len;
    updateLightbox();
  }

  function closeLightbox() {
    if (!lightbox || lightbox.hidden) return;
    lightbox.hidden = true;
    document.body.style.overflow = '';
    if (lastGalleryTrigger && typeof lastGalleryTrigger.focus === 'function') lastGalleryTrigger.focus();
    lastGalleryTrigger = null;
  }

  if (galleryMore) {
    galleryMore.addEventListener('click', function () {
      galleryState.shown += galleryState.pageSize;
      renderGrid();
    });
  }

  if (lightbox) {
    lightbox.addEventListener('click', function (e) {
      if (e.target.closest('[data-lb-close]')) closeLightbox();
      else if (e.target.closest('[data-lb-prev]')) stepLightbox(-1);
      else if (e.target.closest('[data-lb-next]')) stepLightbox(1);
    });
    document.addEventListener('keydown', function (e) {
      if (lightbox.hidden) return;
      if (e.key === 'Escape') closeLightbox();
      else if (e.key === 'ArrowLeft') stepLightbox(-1);
      else if (e.key === 'ArrowRight') stepLightbox(1);
    });
    // 모바일 좌우 스와이프
    var touchX = null;
    lightbox.addEventListener('touchstart', function (e) {
      if (e.touches && e.touches.length === 1) touchX = e.touches[0].clientX;
    }, { passive: true });
    lightbox.addEventListener('touchend', function (e) {
      if (touchX === null || !e.changedTouches || !e.changedTouches.length) return;
      var dx = e.changedTouches[0].clientX - touchX;
      touchX = null;
      if (Math.abs(dx) > 45) stepLightbox(dx < 0 ? 1 : -1);
    }, { passive: true });
  }

  function initGallery(data) {
    var categories = (data && Array.isArray(data.categories) && data.categories.length) ? data.categories : FALLBACK_CATEGORIES;
    var photos = (data && Array.isArray(data.photos)) ? data.photos.filter(function (p) { return p && p.image; }) : [];
    galleryState.categories = categories;
    galleryState.upcoming = (data && Array.isArray(data.upcoming)) ? data.upcoming : [];
    galleryState.pageSize = (data && data.pageSize) ? Math.max(4, parseInt(data.pageSize, 10) || 8) : 8;
    galleryState.photos = photos;
    galleryState.shown = galleryState.pageSize;
    if (!photos.length) return;
    renderTabs();
    renderGrid();
  }

  if (galleryGrid) {
    fetch('photos.json', { cache: 'no-store' })
      .then(function (res) { if (!res.ok) throw new Error('HTTP ' + res.status); return res.json(); })
      .then(initGallery)
      .catch(function () { /* 실제 사진 목록을 못 불러오면 기본 안내 카드를 그대로 둡니다 */ });
  }

  /* ---------- 6. 갤러리 배경음악 (자동 재생 시도 + 첫 클릭 시 재생) ---------- */
  var bgm = null;
  var bgmWanted = true;      // 방문자가 끄기 전까지는 재생을 원함
  var bgmUserStopped = false;
  var bgmPausedByVideo = false;

  function setBgmUi(playing) {
    if (!bgmBtn) return;
    bgmBtn.classList.toggle('is-playing', !!playing);
    bgmBtn.setAttribute('aria-pressed', playing ? 'true' : 'false');
    if (bgmLabel) bgmLabel.textContent = playing ? '배경음악 재생 중 (끄기)' : '배경음악 켜기';
    var ico = bgmBtn.querySelector('.bgm-ico');
    if (ico) ico.textContent = playing ? '🔊' : '🎵';
  }

  function getBgm() {
    if (!bgm) {
      bgm = new Audio('assets/audio/gallery-bgm.mp3');
      bgm.loop = true;
      bgm.preload = 'auto';
      bgm.volume = 0.35;
      bgm.addEventListener('playing', function () { setBgmUi(true); });
      bgm.addEventListener('pause', function () { setBgmUi(false); });
    }
    return bgm;
  }

  function tryBgmPlay() {
    if (!bgmWanted || bgmUserStopped) return;
    var a = getBgm();
    if (videoModalOpenNow()) return;
    var p = a.play();
    if (p && typeof p.catch === 'function') {
      p.then(function () { detachBgmUnlock(); }).catch(function () { attachBgmUnlock(); });
    } else {
      detachBgmUnlock();
    }
  }

  function unmuteAfterGesture() {
    if (!bgmWanted || bgmUserStopped) return;
    tryBgmPlay();
  }
  function attachBgmUnlock() {
    document.addEventListener('pointerdown', unmuteAfterGesture, { once: true, capture: true, passive: true });
    document.addEventListener('touchstart', unmuteAfterGesture, { once: true, capture: true, passive: true });
    document.addEventListener('keydown', unmuteAfterGesture, { once: true, capture: true });
  }
  function detachBgmUnlock() {
    document.removeEventListener('pointerdown', unmuteAfterGesture, { capture: true });
    document.removeEventListener('touchstart', unmuteAfterGesture, { capture: true });
    document.removeEventListener('keydown', unmuteAfterGesture, { capture: true });
  }

  function bgmOn() {
    bgmUserStopped = false;
    bgmWanted = true;
    tryBgmPlay();
  }
  function bgmOff() {
    bgmUserStopped = true;
    bgmWanted = false;
    detachBgmUnlock();
    if (bgm) bgm.pause();
    setBgmUi(false);
  }

  if (bgmBtn) {
    bgmBtn.addEventListener('click', function () {
      if (bgmWanted && !bgmUserStopped && bgm && !bgm.paused) bgmOff();
      else bgmOn();
    });
    // 페이지 로드 직후 자동 재생 시도 → 차단되면 첫 클릭/터치/키 입력에서 재생
    tryBgmPlay();
    if (bgm && bgm.paused) attachBgmUnlock();
  }

  function videoModalOpenNow() {
    return !!(modal && !modal.hidden);
  }
  function pauseBgmForVideo() {
    if (bgm && !bgm.paused) { bgmPausedByVideo = true; bgm.pause(); }
    else { bgmPausedByVideo = false; }
  }
  function resumeBgmAfterVideo() {
    if (!bgmPausedByVideo) return;
    bgmPausedByVideo = false;
    if (bgm && bgmWanted && !bgmUserStopped) {
      var p2 = bgm.play();
      if (p2 && typeof p2.catch === 'function') p2.catch(function () {});
    }
  }
})();
