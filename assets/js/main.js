/* ==========================================================================
   한울 후불 상조 — 공식 홈페이지 스크립트
   1) 헤더 스크롤 그림자   2) 모바일 메뉴   3) 모달 히스토리(뒤로 가기)
   4) 쇼츠 재생 모달   5) 진행 사진 갤러리 (photos.json)   6) 배경음악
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

  /* ---------- 3. 모달 히스토리 (뒤로 가기 시 모달만 닫고 메인 복귀) ---------- */
  var MODAL_HISTORY_KEY = 'hanulModal';
  var modalHistoryCleaning = false;
  var cleanupHistoryType = null;
  var cleanupHistoryTries = 0;
  var cleanupHistoryTimer = null;

  // 모달을 열 때 히스토리 엔트리를 하나 쌓아 두어, 뒤로 가기가 페이지를 벗어나지 않게 한다
  function pushModalHistory(type) {
    if (history.state && history.state[MODAL_HISTORY_KEY] === type) return; // 이미 같은 모달 상태면 중복 push 방지
    var st = Object.assign({}, history.state || {});
    st[MODAL_HISTORY_KEY] = type;
    try {
      history.pushState(st, '', location.href);
    } catch (err) { /* pushState를 못 쓰는 환경에서도 모달은 그대로 동작 */ }
  }

  // X·배경 클릭·Esc로 직접 닫았을 때 push해 둔 엔트리를 제거한다
  function releaseModalHistory(type) {
    if (!history.state || history.state[MODAL_HISTORY_KEY] !== type) return;
    modalHistoryCleaning = true;
    cleanupHistoryType = type;
    cleanupHistoryTries = 0;
    stepBackForHistoryCleanup();
  }

  function stepBackForHistoryCleanup() {
    if (cleanupHistoryTimer) clearTimeout(cleanupHistoryTimer);
    history.back();
    cleanupHistoryTimer = setTimeout(checkHistoryCleanup, 150);
  }

  function checkHistoryCleanup() {
    cleanupHistoryTimer = null;
    if (!modalHistoryCleaning) return;
    // 유튜브 iframe 등이 끼워 넣은 히스토리 엔트리에 걸려 아직 모달 상태가 남아 있으면 한 칸 더 물러난다
    if (cleanupHistoryType && cleanupHistoryTries < 8 &&
        history.state && history.state[MODAL_HISTORY_KEY] === cleanupHistoryType) {
      cleanupHistoryTries++;
      stepBackForHistoryCleanup();
      return;
    }
    cancelHistoryCleanup();
  }

  function cancelHistoryCleanup() {
    modalHistoryCleaning = false;
    cleanupHistoryType = null;
    cleanupHistoryTries = 0;
    if (cleanupHistoryTimer) { clearTimeout(cleanupHistoryTimer); cleanupHistoryTimer = null; }
  }

  var popBackTries = 0;

  window.addEventListener('popstate', function () {
    // 방금 직접 닫으며 정리하는 history.back()이면 무시(아직 모달 상태면 한 칸 더 물러남)
    if (modalHistoryCleaning) {
      checkHistoryCleanup();
      return;
    }
    var state = history.state && history.state[MODAL_HISTORY_KEY];
    var changed = false;
    if (modal && !modal.hidden && state !== 'video') { closeVideo({ fromPopstate: true }); changed = true; }
    if (lightbox && !lightbox.hidden && state !== 'gallery') { closeLightbox({ fromPopstate: true }); changed = true; }
    if (videoListModal && !videoListModal.hidden && state !== 'videoList') { closeVideoList({ fromPopstate: true }); changed = true; }
    // 유튜브 iframe 등이 끼워 넣은 같은 상태의 히스토리 엔트리에 걸려 화면 변화가 없으면,
    // 뒤로 가기를 누른 사람의 의도대로 상태가 바뀌는 엔트리까지 한 칸 더 물러난다.
    var anyOpen = (modal && !modal.hidden) || (lightbox && !lightbox.hidden) || (videoListModal && !videoListModal.hidden);
    if (!changed && anyOpen && state && popBackTries < 8) {
      popBackTries++;
      history.back();
    } else {
      popBackTries = 0;
    }
  });

  /* ---------- 4-0. 모달 본문 스크롤 잠금 (여러 모달이 겹쳐 열릴 때 한쪽만 닫혀도 유지) ---------- */
  function syncBodyScrollLock() {
    var anyOpen = (modal && !modal.hidden) || (lightbox && !lightbox.hidden) || (videoListModal && !videoListModal.hidden);
    document.body.style.overflow = anyOpen ? 'hidden' : '';
  }

  /* ---------- 4-1. 쇼츠 목록 모달 (대표 박스 클릭 시 열림) ---------- */
  var videoListModal = document.getElementById('videoListModal');
  var videoFeatureBtn = document.getElementById('videoFeatureBtn');
  var lastListTrigger = null;

  function openVideoList(trigger) {
    if (!videoListModal) return;
    lastListTrigger = trigger || videoFeatureBtn;
    videoListModal.hidden = false;
    syncBodyScrollLock();
    pushModalHistory('videoList');
    var closeBtn = videoListModal.querySelector('.modal-close');
    if (closeBtn) closeBtn.focus();
  }

  function closeVideoList(opts) {
    if (!videoListModal || videoListModal.hidden) return;
    var fromPopstate = !!(opts && opts.fromPopstate);
    videoListModal.hidden = true;
    syncBodyScrollLock();
    if (lastListTrigger && typeof lastListTrigger.focus === 'function') lastListTrigger.focus();
    lastListTrigger = null;
    if (!fromPopstate) releaseModalHistory('videoList');
  }

  if (videoFeatureBtn) {
    videoFeatureBtn.addEventListener('click', function () {
      openVideoList(videoFeatureBtn);
    });
  }

  if (videoListModal) {
    videoListModal.addEventListener('click', function (e) {
      if (e.target.closest('[data-vl-close]')) requestCloseVideoList();
    });
  }

  // 닫기(X·배경·Esc)는 히스토리 상태가 있으면 뒤로 가기(popstate)와 같은 경로로 닫는다
  function requestCloseVideoList() {
    if (!videoListModal || videoListModal.hidden) return;
    if (history.state && history.state[MODAL_HISTORY_KEY] === 'videoList') history.back();
    else closeVideoList();
  }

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
    syncBodyScrollLock();
    pushModalHistory('video');
    if (typeof pauseBgmForVideo === 'function') pauseBgmForVideo();
    var closeBtn = modal.querySelector('.modal-close');
    if (closeBtn) closeBtn.focus();
  }

  // iframe을 빈 주소로 네비게이트하면 히스토리 엔트리가 하나 더 생기므로,
  // 같은 모양의 새 iframe으로 교체해 재생만 깔끔히 끊는다(히스토리 추가 없음)
  function resetVideoFrame() {
    if (!frame || !frame.parentNode) return;
    var fresh = frame.cloneNode(false);
    fresh.src = 'about:blank';
    frame.parentNode.replaceChild(fresh, frame);
    frame = fresh;
  }

  function closeVideo(opts) {
    if (!modal || modal.hidden) return;
    var fromPopstate = !!(opts && opts.fromPopstate);
    modal.hidden = true;
    resetVideoFrame();
    syncBodyScrollLock();
    if (typeof resumeBgmAfterVideo === 'function') resumeBgmAfterVideo();
    if (lastTrigger && typeof lastTrigger.focus === 'function') lastTrigger.focus();
    lastTrigger = null;
    if (!fromPopstate) releaseModalHistory('video');
  }

  function requestCloseVideo() {
    if (!modal || modal.hidden) return;
    if (history.state && history.state[MODAL_HISTORY_KEY] === 'video') history.back();
    else closeVideo();
  }

  document.querySelectorAll('.video-row[data-video-id]').forEach(function (card) {
    card.addEventListener('click', function (e) {
      // 새 창으로 열기(컨트롤/휠클릭)를 원하는 사용자는 그대로 링크 이동
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
      openVideo(card);
    });
  });

  if (modal) {
    modal.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]')) requestCloseVideo();
    });
  }
  // Esc: 가장 위에 열려 있는 모달 하나만 닫는다 (영상 → 목록 순)
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (modal && !modal.hidden) requestCloseVideo();
    else if (videoListModal && !videoListModal.hidden) requestCloseVideoList();
  });

  /* ---------- 5. 진행 사진 갤러리 (대표 앨범 카드 4개 + 앨범 뷰어) ---------- */
  var albumGrid = document.getElementById('albumGrid');
  var lightbox = document.getElementById('lightbox');
  var lightboxImg = document.getElementById('lightboxImg');
  var lightboxCaption = document.getElementById('lightboxCaption');
  var lightboxCounter = document.getElementById('lightboxCounter');
  var lightboxAlbumTitle = document.getElementById('lightboxAlbumTitle');
  var lightboxStrip = document.getElementById('lightboxStrip');
  var bgmBtn = document.getElementById('bgmBtn');
  var bgmLabel = document.getElementById('bgmLabel');

  var FALLBACK_CATEGORIES = [
    { id: 'binso', label: '빈소 사진', caption: '빈소 제단과 조문 맞이', short: '빈소', cover: 'assets/img/gallery/binso-05.jpg' },
    { id: 'ipgwan', label: '입관 사진', caption: '입관 예식과 생화 꽃관·수의', short: '입관', cover: 'assets/img/gallery/ipgwan-15.jpg' },
    { id: 'jangji', label: '장지 사진', caption: '봉안당·수목장·자연장 안치 의전', short: '장지', cover: 'assets/img/gallery/jangji-15.jpg' },
    { id: 'vehicle', label: '발인·의전 차량', caption: '리무진·장의버스·운구 차량 운행', short: '차량', cover: 'assets/img/gallery/vehicle-01.jpg' }
  ];
  var galleryState = { categories: [], photos: [], albumId: null, albumPhotos: [] };
  var lastAlbumTrigger = null;
  var lbIndex = 0;
  var lbThumbs = [];

  function categoryInfo(id) {
    for (var i = 0; i < galleryState.categories.length; i++) {
      if (galleryState.categories[i].id === id) return galleryState.categories[i];
    }
    return { id: id, label: '', caption: '' };
  }

  function photosOf(id) {
    return galleryState.photos.filter(function (p) { return p.category === id; });
  }

  /* 대표 앨범 카드 4개 렌더링 */
  function renderAlbums() {
    if (!albumGrid) return;
    albumGrid.innerHTML = '';
    var frag = document.createDocumentFragment();
    galleryState.categories.forEach(function (c) {
      var list = photosOf(c.id);
      if (!list.length) return;
      var cover = c.cover || list[0].image;

      var li = document.createElement('li');
      li.className = 'album-item';

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'album-card';
      btn.setAttribute('data-album', c.id);
      btn.setAttribute('aria-label', c.label + ' ' + list.length + '장 보기');

      var ph = document.createElement('span');
      ph.className = 'album-photo';
      var img = document.createElement('img');
      img.src = cover;
      img.alt = '';
      img.loading = 'lazy';
      img.decoding = 'async';
      ph.appendChild(img);

      var body = document.createElement('span');
      body.className = 'album-body';
      var title = document.createElement('strong');
      title.className = 'album-title';
      title.textContent = c.label;
      var meta = document.createElement('span');
      meta.className = 'album-meta';
      var count = document.createElement('span');
      count.className = 'album-count';
      count.textContent = list.length + '장';
      var more = document.createElement('span');
      more.className = 'album-more';
      more.textContent = '사진 보기 ›';
      meta.appendChild(count);
      meta.appendChild(more);
      body.appendChild(title);
      body.appendChild(meta);

      btn.appendChild(ph);
      btn.appendChild(body);
      btn.addEventListener('click', function () {
        lastAlbumTrigger = btn;
        openAlbum(c.id);
      });
      li.appendChild(btn);
      frag.appendChild(li);
    });
    albumGrid.appendChild(frag);
  }

  /* 앨범 뷰어: 해당 카테고리 사진만 열기 */
  function openAlbum(id) {
    if (!lightbox) return;
    var list = photosOf(id);
    if (!list.length) return;
    galleryState.albumId = id;
    galleryState.albumPhotos = list;
    lbIndex = 0;
    renderStrip();
    updateLightbox();
    lightbox.hidden = false;
    syncBodyScrollLock();
    pushModalHistory('gallery');
    var closeBtn = lightbox.querySelector('.lightbox-close');
    if (closeBtn) closeBtn.focus();
    if (typeof tryBgmPlay === 'function') tryBgmPlay();
  }

  function renderStrip() {
    if (!lightboxStrip) return;
    lightboxStrip.innerHTML = '';
    lbThumbs = [];
    galleryState.albumPhotos.forEach(function (photo, idx) {
      var info = categoryInfo(photo.category);
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'album-strip-thumb';
      b.setAttribute('aria-label', (info.short || info.label || '사진') + ' ' + (idx + 1) + '번째 사진 보기');
      var timg = document.createElement('img');
      timg.src = photo.image;
      timg.alt = '';
      timg.loading = 'lazy';
      timg.decoding = 'async';
      b.appendChild(timg);
      b.addEventListener('click', function () { setLightboxIndex(idx); });
      lbThumbs.push(b);
      lightboxStrip.appendChild(b);
    });
  }

  function updateLightbox() {
    var p = galleryState.albumPhotos[lbIndex];
    if (!p) return;
    var info = categoryInfo(p.category);
    if (lightboxImg) {
      lightboxImg.src = p.image;
      lightboxImg.alt = p.alt || ((info.label || '') + ' — ' + (info.caption || ''));
    }
    if (lightboxAlbumTitle) lightboxAlbumTitle.textContent = info.label || '의전 사진';
    if (lightboxCaption) lightboxCaption.textContent = info.caption || '';
    if (lightboxCounter) lightboxCounter.textContent = (lbIndex + 1) + ' / ' + galleryState.albumPhotos.length;
    lbThumbs.forEach(function (t, i) {
      var active = i === lbIndex;
      t.classList.toggle('is-active', active);
      if (active) t.setAttribute('aria-current', 'true');
      else t.removeAttribute('aria-current');
    });
    var activeThumb = lbThumbs[lbIndex];
    if (activeThumb && lightboxStrip && lightboxStrip.scrollTo) {
      var target = activeThumb.offsetLeft - (lightboxStrip.clientWidth - activeThumb.offsetWidth) / 2;
      lightboxStrip.scrollTo({ left: Math.max(0, target), behavior: 'smooth' });
    }
  }

  function setLightboxIndex(i) {
    var len = galleryState.albumPhotos.length;
    if (!len) return;
    lbIndex = (i + len) % len;
    updateLightbox();
  }

  function stepLightbox(delta) {
    setLightboxIndex(lbIndex + delta);
  }

  function closeLightbox(opts) {
    if (!lightbox || lightbox.hidden) return;
    var fromPopstate = !!(opts && opts.fromPopstate);
    lightbox.hidden = true;
    syncBodyScrollLock();
    if (lastAlbumTrigger && typeof lastAlbumTrigger.focus === 'function') lastAlbumTrigger.focus();
    lastAlbumTrigger = null;
    if (!fromPopstate) releaseModalHistory('gallery');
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
    // 모바일 좌우 스와이프 (썸네일 스트립의 가로 스크롤은 제외)
    var touchX = null;
    var touchY = null;
    lightbox.addEventListener('touchstart', function (e) {
      if (!e.touches || e.touches.length !== 1) return;
      if (e.target.closest && e.target.closest('.album-strip')) { touchX = null; return; }
      touchX = e.touches[0].clientX;
      touchY = e.touches[0].clientY;
    }, { passive: true });
    lightbox.addEventListener('touchend', function (e) {
      if (touchX === null || !e.changedTouches || !e.changedTouches.length) return;
      var dx = e.changedTouches[0].clientX - touchX;
      var dy = e.changedTouches[0].clientY - (touchY || 0);
      touchX = null;
      touchY = null;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) stepLightbox(dx < 0 ? 1 : -1);
    }, { passive: true });
  }

  function initGallery(data) {
    var categories = (data && Array.isArray(data.categories) && data.categories.length) ? data.categories : FALLBACK_CATEGORIES;
    var photos = (data && Array.isArray(data.photos)) ? data.photos.filter(function (p) { return p && p.image; }) : [];
    galleryState.categories = categories;
    galleryState.photos = photos;
    if (!photos.length) return;
    renderAlbums();
  }

  if (albumGrid) {
    fetch('photos.json', { cache: 'no-store' })
      .then(function (res) { if (!res.ok) throw new Error('HTTP ' + res.status); return res.json(); })
      .then(initGallery)
      .catch(function () { /* 실제 사진 목록을 못 불러오면 기본 앨범 카드를 그대로 둡니다 */ });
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
      bgm = new Audio('assets/audio/gallery-bgm.mp3?v=20261221j');
      bgm.loop = true;
      bgm.preload = 'auto';
      bgm.volume = 0.2;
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

  function unmuteAfterGesture(e) {
    if (!bgmWanted || bgmUserStopped) return;
    // 배경음악 버튼을 누른 터치라면 켜고 끄기는 버튼 click 핸들러가 판단하게 맡긴다
    // (여기서 먼저 재생해 버리면 같은 탭의 click 이 곧바로 '끄기'로 뒤집는 문제가 생김)
    if (e && e.target && e.target.closest && e.target.closest('#bgmBtn')) return;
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

  /* 페이지를 벗어날 때(다른 앱·탭 전환, 창 닫기, 화면 끄기, 뒤로 가기 등) 배경음악 즉시 정지.
     방문자가 끈 것은 아니므로 bgmWanted/bgmUserStopped 는 건드리지 않고,
     버튼 UI만 꺼짐 상태로 맞춘다. 다시 돌아오면 터치(또는 버튼 클릭)로 자연스럽게 재생된다. */
  function pauseBgm() {
    if (bgm && !bgm.paused) bgm.pause();
    setBgmUi(false);
  }

  function resumeBgmAfterReturn() {
    if (document.hidden) return;
    if (!bgmWanted || bgmUserStopped) return;
    if (videoModalOpenNow()) return;
    if (bgm && !bgm.paused) return;
    tryBgmPlay();
    if (bgm && bgm.paused) attachBgmUnlock();
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) pauseBgm();
    else resumeBgmAfterReturn();
  });
  window.addEventListener('pagehide', function () { pauseBgm(); });
  window.addEventListener('blur', function () { pauseBgm(); });
  window.addEventListener('focus', function () { resumeBgmAfterReturn(); });
  window.addEventListener('pageshow', function (e) { if (e.persisted) resumeBgmAfterReturn(); });

  /* ---------- 7. 방문자 수 집계(비가시) + 대표님 전용 방문자 배지 ----------
     - 모든 방문자는 접속 시 뒤에서 조용히 +1 (같은 세션·같은 날에는 한 번만).
     - 배지는 ?owner=hanul7440 로 한 번 들어온 브라우저(경일님 기기)에만 DOM을 만들고,
       일반 방문자에게는 DOM 자체가 생기지 않아 화면·소스 어디에도 표시되지 않는다. */
  (function initVisitorCounter() {
    var OWNER_KEY = 'hanul_owner';
    var OWNER_PARAM = 'owner';
    var OWNER_CODE = 'hanul7440';
    var VISIT_KEY = 'hanul_visit_counted';
    var API = 'https://abacus.jasoncameron.dev';
    var NS = 'hanulsangjo-kr';

    function readStore(kind, key) {
      try { return window[kind].getItem(key); } catch (e) { return null; }
    }
    function writeStore(kind, key, val) {
      try { window[kind].setItem(key, val); } catch (e) { /* 저장이 막힌 환경은 무시 */ }
    }

    // 1) 대표님 전용 활성화 링크(?owner=hanul7440) → 한 번 열면 이 브라우저에 계속 기억
    var owner = false;
    if (location.search) {
      try {
        var params = new URLSearchParams(location.search);
        if (params.get(OWNER_PARAM) === OWNER_CODE) {
          writeStore('localStorage', OWNER_KEY, '1');
          owner = true;
          // 주소창에 전용 코드가 남지 않도록 제거 (히스토리 엔트리는 추가하지 않음)
          params.delete(OWNER_PARAM);
          var qs = params.toString();
          history.replaceState(history.state, '', location.pathname + (qs ? '?' + qs : '') + location.hash);
        }
      } catch (e) { /* URLSearchParams·replaceState 불가 환경 무시 */ }
    }
    if (!owner) owner = readStore('localStorage', OWNER_KEY) === '1';

    // 2) 한국시간(KST, UTC+9) 기준 오늘 날짜 키 — 기기 시간대와 상관없이 항상 같은 날짜
    var today = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10); // YYYY-MM-DD

    var counted = readStore('sessionStorage', VISIT_KEY) === today;
    var inc = !counted;

    function api(path) {
      return fetch(API + path, { cache: 'no-store' })
        .then(function (res) { if (!res.ok) throw new Error('HTTP ' + res.status); return res.json(); })
        .then(function (data) { return data && typeof data.value === 'number' ? data.value : null; });
    }

    // 3) 일반 방문자: 뒤에서 조용히 +1만 하고 화면에는 아무것도 만들지 않는다
    if (!owner) {
      if (!inc) return; // 같은 세션·같은 날에는 이미 셌으므로 아무 요청도 보내지 않는다
      Promise.all([
        api('/hit/' + NS + '/total'),
        api('/hit/' + NS + '/daily-' + today)
      ]).then(function (vals) {
        if (vals[0] !== null) writeStore('sessionStorage', VISIT_KEY, today);
      }).catch(function () { /* 집계 서버 오류는 방문자 화면에 영향 없음 */ });
      return;
    }

    var totalReq = api((inc ? '/hit/' : '/get/') + NS + '/total');
    var dailyReq = api((inc ? '/hit/' : '/get/') + NS + '/daily-' + today);

    // 4) 대표님에게만 보이는 화면 최상단 관리자 바
    var bar = document.createElement('div');
    bar.id = 'ownerVisitBar';
    bar.className = 'owner-visit-bar';
    bar.setAttribute('role', 'status');
    bar.setAttribute('aria-live', 'polite');
    bar.title = '대표님 기기 전용 방문자 통계 (일반 방문자에게는 보이지 않습니다)';
    bar.innerHTML =
      '<span class="ovb-ico" aria-hidden="true">📊</span>' +
      '<span>오늘 방문 <b class="ovb-num" id="ownerTodayCount">–</b>명</span>' +
      '<span class="ovb-sep" aria-hidden="true">·</span>' +
      '<span>누적 <b class="ovb-num" id="ownerTotalCount">–</b>명</span>';
    if (document.body) document.body.insertBefore(bar, document.body.firstChild);

    var todayEl = bar.querySelector('#ownerTodayCount');
    var totalEl = bar.querySelector('#ownerTotalCount');
    function fmt(n) { return n === null ? '–' : Number(n).toLocaleString('ko-KR'); }

    Promise.all([totalReq, dailyReq]).then(function (vals) {
      totalEl.textContent = fmt(vals[0]);
      todayEl.textContent = fmt(vals[1]);
      if (inc && vals[0] !== null) writeStore('sessionStorage', VISIT_KEY, today);
    }).catch(function () {
      bar.classList.add('is-error');
      bar.title = '방문자 통계를 불러오지 못했습니다';
    });
  })();
})();
