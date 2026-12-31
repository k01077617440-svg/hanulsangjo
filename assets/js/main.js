/* ==========================================================================
   한울 후불 상조 — 공식 홈페이지 스크립트
   1) 헤더 스크롤 그림자   2) 모바일 메뉴   3) 모달 히스토리(뒤로 가기)
   4) 쇼츠 재생 모달   5) 진행 사진 갤러리 (photos.json · gallery-videos.json)   6) 방문자 수 집계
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
      if (e.target.closest('a, [data-nav-review-view], [data-nav-review-open]')) setNav(false);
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
    if (galleryVideoModal && !galleryVideoModal.hidden && state !== 'galleryVideo') { closeGalleryVideo({ fromPopstate: true }); changed = true; }
    // 유튜브 iframe 등이 끼워 넣은 같은 상태의 히스토리 엔트리에 걸려 화면 변화가 없으면,
    // 뒤로 가기를 누른 사람의 의도대로 상태가 바뀌는 엔트리까지 한 칸 더 물러난다.
    var anyOpen = (modal && !modal.hidden) || (lightbox && !lightbox.hidden) || (videoListModal && !videoListModal.hidden) || (galleryVideoModal && !galleryVideoModal.hidden) || (reviewModal && !reviewModal.hidden) || (reviewViewModal && !reviewViewModal.hidden);
    if (!changed && anyOpen && state && popBackTries < 8) {
      popBackTries++;
      history.back();
    } else {
      popBackTries = 0;
    }
  });

  /* ---------- 4-0. 모달 본문 스크롤 잠금 (여러 모달이 겹쳐 열릴 때 한쪽만 닫혀도 유지) ---------- */
  function syncBodyScrollLock() {
    var anyOpen = (modal && !modal.hidden) || (lightbox && !lightbox.hidden) || (videoListModal && !videoListModal.hidden) || (galleryVideoModal && !galleryVideoModal.hidden) || (reviewModal && !reviewModal.hidden) || (reviewViewModal && !reviewViewModal.hidden);
    document.body.style.overflow = anyOpen ? 'hidden' : '';
  }

  /* ---------- 정렬 원칙: 올리는 것은 항상 최신이 맨 앞(내림차순) ----------
     사진(binso-12.jpg)·영상(memorial-03)·쇼츠(17편)처럼 끝에 번호가 붙은 항목은
     번호가 큰 것(=나중에 올린 것)이 먼저 보이도록 자동 정렬한다.
     번호가 없는 항목이 섞여 있으면 데이터(JSON)에 적힌 순서를 그대로 쓴다(맨 앞이 최신). */
  function trailingNumber(text) {
    var m = /(?:^|[^0-9])(\d+)(?:\.[a-z0-9]+)?$/i.exec(String(text || ''));
    return m ? parseInt(m[1], 10) : null;
  }
  // keyOf(item) 끝의 번호로 내림차순 정렬. 번호가 하나라도 없으면 원래 순서 유지(안전).
  function newestFirst(list, keyOf) {
    var arr = Array.isArray(list) ? list : [];
    var keys = arr.map(function (item) { return trailingNumber(keyOf(item)); });
    if (keys.some(function (k) { return k === null; })) return arr.slice();
    return arr.map(function (item, i) { return { item: item, n: keys[i], i: i }; })
      .sort(function (a, b) { return (b.n - a.n) || (a.i - b.i); })
      .map(function (x) { return x.item; });
  }

  /* ---------- 4-1. 쇼츠 목록 모달 (대표 박스 클릭 시 열림) ---------- */
  var videoListModal = document.getElementById('videoListModal');
  var reviewModal = document.getElementById('reviewModal');
  var reviewViewModal = document.getElementById('reviewViewModal');
  var videoFeatureBtn = document.getElementById('videoFeatureBtn');
  var lastListTrigger = null;

  /* 쇼츠 목록은 최신 편(큰 편수)이 맨 앞에 오도록 정렬한다 (예: 8편 → 1편) */
  (function sortShortsNewestFirst() {
    var listEl = document.getElementById('videoList');
    if (!listEl) return;
    var rows = Array.prototype.slice.call(listEl.querySelectorAll('.video-row[data-video-id]'));
    var eps = rows.map(function (r) {
      var m = /(\d+)\s*편/.exec(r.getAttribute('data-video-title') || (r.textContent || ''));
      return m ? parseInt(m[1], 10) : null;
    });
    if (rows.length < 2 || eps.some(function (n) { return n === null; })) return;
    rows.map(function (r, i) { return { li: r.closest('li') || r, n: eps[i], i: i }; })
      .sort(function (a, b) { return (b.n - a.n) || (a.i - b.i); })
      .forEach(function (x) { listEl.appendChild(x.li); });
  })();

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

  /* ---------- 5. 진행 사진 갤러리 (대표 앨범 카드 4개 + 추모·의전 영상 카드 + 앨범 뷰어) ---------- */
  var albumGrid = document.getElementById('albumGrid');
  var lightbox = document.getElementById('lightbox');
  var lightboxImg = document.getElementById('lightboxImg');
  var lightboxCaption = document.getElementById('lightboxCaption');
  var lightboxCounter = document.getElementById('lightboxCounter');
  var lightboxAlbumTitle = document.getElementById('lightboxAlbumTitle');
  var lightboxStrip = document.getElementById('lightboxStrip');

  var FALLBACK_CATEGORIES = [
    { id: 'binso', label: '빈소 사진', caption: '빈소 제단과 조문 맞이', short: '빈소', cover: 'assets/img/gallery/binso-17.jpg?v=20261229a' },
    { id: 'ipgwan', label: '입관 사진', caption: '입관 예식과 생화 꽃관·수의', short: '입관', cover: 'assets/img/gallery/ipgwan-37.jpg?v=20261229a' },
    { id: 'jangji', label: '장지 사진', caption: '봉안당·수목장·자연장 안치 의전', short: '장지', cover: 'assets/img/gallery/jangji-36.jpg?v=20261230a' },
    { id: 'vehicle', label: '발인·의전 차량', caption: '리무진·장의버스·운구 차량 운행', short: '차량', cover: 'assets/img/gallery/vehicle-24.jpg?v=20261230a' }
  ];
  var FALLBACK_VIDEOS = [
    {
      id: 'memorial-03',
      title: '아버님을 떠나보내며 · 실제 의전 추모 기록',
      src: 'assets/video/memorial-03.mp4',
      poster: 'assets/video/memorial-03-poster.jpg',
      duration: '3분 31초'
    }
  ];
  var galleryState = {
    categories: [], photos: [], albumId: null, albumPhotos: [],
    videos: FALLBACK_VIDEOS.slice(), videoLabel: '추모·의전 영상', videoSub: '실제 의전 진행 기록'
  };
  var lastAlbumTrigger = null;
  var lbIndex = 0;
  var lbThumbs = [];

  function categoryInfo(id) {
    for (var i = 0; i < galleryState.categories.length; i++) {
      if (galleryState.categories[i].id === id) return galleryState.categories[i];
    }
    return { id: id, label: '', caption: '' };
  }

  // 앨범 안 사진은 최신 번호(binso-12 → binso-01)가 맨 앞에 온다 (JSON 순서와 무관하게 자동 정렬)
  function photosOf(id) {
    return newestFirst(
      galleryState.photos.filter(function (p) { return p.category === id; }),
      function (p) { return p.image; }
    );
  }

  /* 대표 앨범 렌더링: 맨 위(1번째) 추모·의전 영상 카드 + 사진 앨범 카드 4개 */
  function renderAlbums() {
    if (!albumGrid) return;
    albumGrid.innerHTML = '';
    var frag = document.createDocumentFragment();

    /* 1번째 카드: 추모·의전 영상 (gallery-videos.json 의 영상 모음) */
    var videos = galleryState.videos || [];
    if (videos.length) {
      var firstVideo = videos[0];
      var vli = document.createElement('li');
      vli.className = 'album-item album-item--video';

      var vbtn = document.createElement('button');
      vbtn.type = 'button';
      vbtn.className = 'album-card album-card--video';
      vbtn.setAttribute('data-video-gallery', '0');
      vbtn.setAttribute('aria-label', galleryState.videoLabel + ' ' + videos.length + '편 보기');

      var vph = document.createElement('span');
      vph.className = 'album-photo';
      var vimg = document.createElement('img');
      vimg.src = firstVideo.poster || 'assets/video/memorial-01-poster.jpg';
      vimg.alt = '';
      vimg.loading = 'lazy';
      vimg.decoding = 'async';
      vph.appendChild(vimg);
      var vbadge = document.createElement('span');
      vbadge.className = 'album-play-badge';
      vbadge.setAttribute('aria-hidden', 'true');
      vbadge.innerHTML = '<svg class="icon"><use href="#i-play"/></svg>';
      vph.appendChild(vbadge);
      if (firstVideo.duration) {
        var vdur = document.createElement('span');
        vdur.className = 'album-duration';
        vdur.textContent = firstVideo.duration;
        vph.appendChild(vdur);
      }

      var vbody = document.createElement('span');
      vbody.className = 'album-body';
      var vtitle = document.createElement('strong');
      vtitle.className = 'album-title';
      vtitle.textContent = galleryState.videoLabel;
      var vsub = document.createElement('span');
      vsub.className = 'album-sub';
      vsub.textContent = galleryState.videoSub;
      var vmeta = document.createElement('span');
      vmeta.className = 'album-meta';
      var vcount = document.createElement('span');
      vcount.className = 'album-count';
      vcount.textContent = videos.length + '편';
      var vmore = document.createElement('span');
      vmore.className = 'album-more';
      vmore.textContent = '영상 보기 ›';
      vmeta.appendChild(vcount);
      vmeta.appendChild(vmore);
      vbody.appendChild(vtitle);
      vbody.appendChild(vsub);
      vbody.appendChild(vmeta);

      vbtn.appendChild(vph);
      vbtn.appendChild(vbody);
      vli.appendChild(vbtn);
      frag.appendChild(vli);
    }

    /* 그 아래: 대표 사진 앨범 카드 4개 (빈소·입관·장지·발인·의전 차량) */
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

  function applyGalleryVideos(videoData) {
    if (!videoData || typeof videoData !== 'object') return;
    if (typeof videoData.label === 'string' && videoData.label) galleryState.videoLabel = videoData.label;
    if (typeof videoData.sub === 'string' && videoData.sub) galleryState.videoSub = videoData.sub;
    if (Array.isArray(videoData.videos)) {
      var list = videoData.videos.filter(function (v) { return v && v.src && v.title; });
      // 최신 영상(memorial-03 → memorial-01)이 맨 앞 = 대표 카드(memorial-01 이전 표기 포함)에 최신 포스터가 보인다
      if (list.length) galleryState.videos = newestFirst(list, function (v) { return v.id || v.src; });
    }
  }

  function initGallery(data, videoData) {
    applyGalleryVideos(videoData);
    var categories = (data && Array.isArray(data.categories) && data.categories.length) ? data.categories : FALLBACK_CATEGORIES;
    var photos = (data && Array.isArray(data.photos)) ? data.photos.filter(function (p) { return p && p.image; }) : [];
    galleryState.categories = categories;
    galleryState.photos = photos;
    if (!photos.length) return;
    renderAlbums();
  }

  /* ---------- 5-B. 추모·의전 영상 모달 (사용자가 재생 버튼을 눌러야 재생 · 닫으면 즉시 정지) ---------- */
  var galleryVideoModal = document.getElementById('galleryVideoModal');
  var galleryVideoPlayer = document.getElementById('galleryVideoPlayer');
  var galleryVideoCaption = document.getElementById('galleryVideoCaption');
  var galleryVideoCounter = document.getElementById('galleryVideoCounter');
  var galleryVideoStrip = document.getElementById('galleryVideoStrip');
  var galleryVideoTitleEl = document.getElementById('galleryVideoModalTitle');
  var galleryVideoViewer = galleryVideoModal ? galleryVideoModal.querySelector('.gallery-video-viewer') : null;
  var lastVideoTrigger = null;
  var gvIndex = 0;
  var gvThumbs = [];

  function galleryVideos() {
    return (galleryState.videos && galleryState.videos.length) ? galleryState.videos : FALLBACK_VIDEOS;
  }

  function renderGalleryVideo() {
    var videos = galleryVideos();
    var v = videos[gvIndex];
    if (!v) return;

    if (galleryVideoPlayer) {
      try { galleryVideoPlayer.pause(); } catch (e) { /* 재생 중이 아니면 무시 */ }
      galleryVideoPlayer.poster = v.poster || '';
      if (v.width && v.height) galleryVideoPlayer.style.aspectRatio = v.width + ' / ' + v.height;
      else galleryVideoPlayer.style.removeProperty('aspect-ratio');
      galleryVideoPlayer.src = v.src;
      galleryVideoPlayer.setAttribute('aria-label', v.title + ' 의전 영상');
      galleryVideoPlayer.load();
    }
    if (galleryVideoTitleEl) galleryVideoTitleEl.textContent = galleryState.videoLabel || '추모·의전 영상';
    if (galleryVideoCaption) galleryVideoCaption.textContent = v.title + (v.duration ? ' · ' + v.duration : '');
    if (galleryVideoCounter) {
      galleryVideoCounter.textContent = videos.length > 1 ? ((gvIndex + 1) + ' / ' + videos.length) : (videos.length + '편');
    }
    if (galleryVideoViewer) galleryVideoViewer.classList.toggle('is-single', videos.length <= 1);

    var multi = videos.length > 1;
    if (galleryVideoStrip) {
      galleryVideoStrip.hidden = !multi;
      galleryVideoStrip.innerHTML = '';
      gvThumbs = [];
      if (multi) {
        videos.forEach(function (item, idx) {
          var b = document.createElement('button');
          b.type = 'button';
          b.className = 'album-strip-thumb';
          b.setAttribute('aria-label', item.title + ' 보기');
          var timg = document.createElement('img');
          timg.src = item.poster || '';
          timg.alt = '';
          timg.loading = 'lazy';
          timg.decoding = 'async';
          b.appendChild(timg);
          b.addEventListener('click', function () { setGalleryVideoIndex(idx); });
          gvThumbs.push(b);
          galleryVideoStrip.appendChild(b);
        });
      }
    }
    if (galleryVideoModal) {
      var prevBtn = galleryVideoModal.querySelector('[data-gv-prev]');
      var nextBtn = galleryVideoModal.querySelector('[data-gv-next]');
      if (prevBtn) prevBtn.hidden = !multi;
      if (nextBtn) nextBtn.hidden = !multi;
    }
    gvThumbs.forEach(function (t, i) {
      var active = i === gvIndex;
      t.classList.toggle('is-active', active);
      if (active) t.setAttribute('aria-current', 'true');
      else t.removeAttribute('aria-current');
    });
  }

  function setGalleryVideoIndex(i) {
    var videos = galleryVideos();
    if (!videos.length) return;
    gvIndex = (i + videos.length) % videos.length;
    renderGalleryVideo();
  }

  function stepGalleryVideo(delta) {
    setGalleryVideoIndex(gvIndex + delta);
  }

  function openGalleryVideo(index, trigger) {
    if (!galleryVideoModal) return;
    var videos = galleryVideos();
    if (!videos.length) return;
    lastVideoTrigger = trigger || document.activeElement;
    gvIndex = (index >= 0 && index < videos.length) ? index : 0;
    renderGalleryVideo();
    galleryVideoModal.hidden = false;
    syncBodyScrollLock();
    pushModalHistory('galleryVideo');
    var closeBtn = galleryVideoModal.querySelector('.modal-close');
    if (closeBtn) closeBtn.focus();
  }

  function pauseGalleryVideo() {
    if (galleryVideoPlayer) {
      try { galleryVideoPlayer.pause(); } catch (e) { /* 이미 멈춘 경우 무시 */ }
    }
  }

  function closeGalleryVideo(opts) {
    if (!galleryVideoModal || galleryVideoModal.hidden) return;
    var fromPopstate = !!(opts && opts.fromPopstate);
    pauseGalleryVideo();
    galleryVideoModal.hidden = true;
    syncBodyScrollLock();
    if (lastVideoTrigger && typeof lastVideoTrigger.focus === 'function') lastVideoTrigger.focus();
    lastVideoTrigger = null;
    if (!fromPopstate) releaseModalHistory('galleryVideo');
  }

  // X·바깥 클릭·Esc: 재생을 즉시 멈추고, 히스토리 상태가 있으면 뒤로 가기와 같은 경로로 닫는다
  function requestCloseGalleryVideo() {
    if (!galleryVideoModal || galleryVideoModal.hidden) return;
    pauseGalleryVideo();
    if (history.state && history.state[MODAL_HISTORY_KEY] === 'galleryVideo') history.back();
    else closeGalleryVideo();
  }

  if (galleryVideoModal) {
    galleryVideoModal.addEventListener('click', function (e) {
      if (e.target.closest('[data-gv-close]')) requestCloseGalleryVideo();
      else if (e.target.closest('[data-gv-prev]')) stepGalleryVideo(-1);
      else if (e.target.closest('[data-gv-next]')) stepGalleryVideo(1);
    });
  }
  document.addEventListener('keydown', function (e) {
    if (!galleryVideoModal || galleryVideoModal.hidden) return;
    if (e.key === 'Escape') { e.preventDefault(); requestCloseGalleryVideo(); return; }
    if (e.target === galleryVideoPlayer) return; // 영상 플레이어를 조작하는 중에는 화살표 키를 가로채지 않는다
    if (e.key === 'ArrowLeft') stepGalleryVideo(-1);
    else if (e.key === 'ArrowRight') stepGalleryVideo(1);
  });

  if (albumGrid) {
    var photosReq = fetch('photos.json', { cache: 'no-store' })
      .then(function (res) { if (!res.ok) throw new Error('HTTP ' + res.status); return res.json(); })
      .catch(function () { return null; });
    var videosReq = fetch('gallery-videos.json?v=20261223a', { cache: 'no-store' })
      .then(function (res) { if (!res.ok) throw new Error('HTTP ' + res.status); return res.json(); })
      .catch(function () { return null; });
    Promise.all([photosReq, videosReq]).then(function (res) { initGallery(res[0], res[1]); });

    // 추모·의전 영상 카드 클릭 (동적 렌더 카드·기본 마크업 모두 대응)
    albumGrid.addEventListener('click', function (e) {
      var vbtn = e.target.closest ? e.target.closest('[data-video-gallery]') : null;
      if (!vbtn) return;
      var idx = parseInt(vbtn.getAttribute('data-video-gallery'), 10) || 0;
      openGalleryVideo(idx, vbtn);
    });
  }

  /* ---------- 6-0. 공용 Abacus 카운터 도우미 (6. 방문자 집계 · 7. 후기별 조회수 공유) ----------
     - API·네임스페이스·대표 기기(?owner=hanul7440)·?nocount=1·?stats=1·봇 판별을 한 곳에서 계산해
       6번 방문자 집계와 7번 후기별 열람 수 카운터가 같은 기준을 쓰도록 한다. */
  var HanulCounter = (function () {
    var API = 'https://abacus.jasoncameron.dev';
    // 2026-12-22: 오늘·누적 카운터를 0부터 새로 시작하도록 새 네임스페이스로 전환
    var NS = 'hanulsangjo-kr-v2';
    var OWNER_KEY = 'hanul_owner';
    var OWNER_PARAM = 'owner';
    var OWNER_CODE = 'hanul7440';
    var VISIT_KEY_DAILY = 'hanul_visit_daily';
    var VISIT_KEY_TOTAL = 'hanul_visit_total';
    // 2026-12-23: 유입 채널 카운터 1회 영구 기록 키(브라우저당 채널별 딱 1회)
    // 2026-12-28: 명함QR(?src=card) · 카톡(?src=kakao) 채널 추가 (기존 4개는 그대로)
    var SRC_KEY = { daangn: 'hanul_src_daangn', video: 'hanul_src_video', youtube: 'hanul_src_youtube', tiktok: 'hanul_src_tiktok', card: 'hanul_src_card', kakao: 'hanul_src_kakao' };
    var SRC_COUNTER = { daangn: 'src-daangn', video: 'src-video', youtube: 'src-youtube', tiktok: 'src-tiktok', card: 'src-card', kakao: 'src-kakao' };
    // 2026-12-22: 봇·자동화(Playwright 등)·카이 점검 브라우저는 방문자 수·후기 조회수 어디에도 포함하지 않는다
    var isBot = !!navigator.webdriver || /HeadlessChrome|Playwright|Puppeteer|Googlebot|Bingbot|NaverBot|Yeti/i.test(navigator.userAgent || '');

    function readStore(kind, key) {
      try { return window[kind].getItem(key); } catch (e) { return null; }
    }
    function writeStore(kind, key, val) {
      try { window[kind].setItem(key, val); } catch (e) { /* 저장이 막힌 환경은 무시 */ }
    }
    function removeStore(kind, key) {
      try { window[kind].removeItem(key); } catch (e) { /* 무시 */ }
    }

    // 1) 대표님 전용 활성화 링크(?owner=hanul7440) → 한 번 열면 이 브라우저에 계속 기억
    //    ?nocount=1(점검·테스트용) · ?stats=1(대표님 전용 통계 화면)은 방문자 수·후기 조회수에 세지 않는다.
    var owner = false;
    var stats = false;
    var noCount = false;
    var srcParam = '';
    var utmParam = '';
    if (location.search) {
      try {
        var params = new URLSearchParams(location.search);
        if (params.get('nocount') === '1') noCount = true;
        if (params.get('stats') === '1') stats = true;
        srcParam = (params.get('src') || '').trim().toLowerCase();
        utmParam = (params.get('utm_source') || '').trim().toLowerCase();
        if (params.get(OWNER_PARAM) === OWNER_CODE) {
          writeStore('localStorage', OWNER_KEY, '1');
          owner = true;
          // 주소창에 전용 코드가 남지 않도록 제거 (히스토리 엔트리는 추가하지 않음)
          params.delete(OWNER_PARAM);
          var qs = params.toString();
          history.replaceState(history.state, '', location.pathname + (qs ? '?' + qs : '') + location.hash);
        }
      } catch (e) { /* URLSearchParams·replaceState 불가 환경 무시 */
        if (!noCount && /(?:^|[?&])nocount=1(?:&|$)/.test(location.search)) noCount = true;
        if (!stats && /(?:^|[?&])stats=1(?:&|$)/.test(location.search)) stats = true;
      }
    }
    if (!owner) owner = readStore('localStorage', OWNER_KEY) === '1';

    // 통계 화면(?stats=1) 또는 대표님 기기 → 방문자 집계는 읽기 전용(/get/만, /hit/ 절대 없음)
    var viewStats = owner || stats;

    function api(path, missingAsZero) {
      return fetch(API + path, { cache: 'no-store' })
        .then(function (res) {
          // 키가 아직 없으면 Abacus는 404를 돌려준다 → 조회(/get/)는 0으로 본다
          if (res.status === 404 && missingAsZero) return { value: 0 };
          if (!res.ok) throw new Error('HTTP ' + res.status);
          return res.json();
        })
        .then(function (data) { return data && typeof data.value === 'number' ? data.value : (missingAsZero ? 0 : null); });
    }

    return {
      API: API, NS: NS,
      OWNER_KEY: OWNER_KEY, OWNER_PARAM: OWNER_PARAM, OWNER_CODE: OWNER_CODE,
      VISIT_KEY_DAILY: VISIT_KEY_DAILY, VISIT_KEY_TOTAL: VISIT_KEY_TOTAL,
      SRC_KEY: SRC_KEY, SRC_COUNTER: SRC_COUNTER,
      isBot: isBot, owner: owner, stats: stats, noCount: noCount, viewStats: viewStats,
      srcParam: srcParam, utmParam: utmParam,
      readStore: readStore, writeStore: writeStore, removeStore: removeStore, api: api
    };
  })();

  /* ---------- 6. 방문자 수 집계(비가시) + 대표님 전용 방문자 배지 ----------
     - 일반 방문자: 누적 방문은 이 브라우저에서 영구히 딱 1번(hanul_visit_total),
       오늘 방문은 KST 날짜별로 하루 딱 1번(hanul_visit_daily)만 +1 (창을 닫았다 다시 열어도 중복 없음).
     - 유입 채널(2026-12-23 추가 · 2026-12-28 명함QR·카톡 추가): URL의 ?src= / utm_source= 또는 document.referrer로 채널을 판별해
       src-daangn(당근) · src-video(유튜브·틱톡 합산) · src-youtube · src-tiktok · src-card(명함QR) · src-kakao(카톡)를
       채널마다 이 브라우저에서 영구히 딱 1번만 +1 한다
       (hanul_src_daangn / hanul_src_video / hanul_src_youtube / hanul_src_tiktok / hanul_src_card / hanul_src_kakao = '1').
       같은 채널로 새로고침·재방문하거나 다른 날 다시 와도 중복 /hit/ 없음.
     - 대표님 기기(?owner=hanul7440) · ?stats=1 통계 화면 · ?nocount=1 · 봇은 +1에 절대 포함되지 않고
       /get/으로 조회만 한다.
     - 배지는 ?owner=hanul7440 로 한 번 들어온 브라우저(경일님 기기) 또는 ?stats=1 로 연 화면에만 DOM을 만들고,
       일반 방문자에게는 DOM 자체가 생기지 않아 화면·소스 어디에도 표시되지 않는다. */
  (function initVisitorCounter() {
    // 6-0 공용 도우미(HanulCounter)에서 계산한 설정·저장소·API를 그대로 쓴다 (7. 후기별 조회수와 공유)
    var VISIT_KEY_DAILY = HanulCounter.VISIT_KEY_DAILY;
    var VISIT_KEY_TOTAL = HanulCounter.VISIT_KEY_TOTAL;
    var NS = HanulCounter.NS;
    var SRC_KEY = HanulCounter.SRC_KEY;
    var SRC_COUNTER = HanulCounter.SRC_COUNTER;
    var isBot = HanulCounter.isBot;
    var readStore = HanulCounter.readStore;
    var writeStore = HanulCounter.writeStore;
    var removeStore = HanulCounter.removeStore;
    var noCount = HanulCounter.noCount;
    var srcParam = HanulCounter.srcParam;
    var utmParam = HanulCounter.utmParam;
    var viewStats = HanulCounter.viewStats;

    // 2) 봇·자동화·카이 접속(isBot) 또는 ?nocount=1 → 통계 화면이 아니면 /hit/·/get/ 어떤 요청도 없이 즉시 종료
    if (viewStats === false && (isBot || noCount)) return;

    // 3) 한국시간(KST, UTC+9) 기준 오늘 날짜 키 — 기기 시간대와 상관없이 항상 같은 날짜
    var today = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10); // YYYY-MM-DD

    // localStorage에 영구 저장 → 창을 닫았다 다시 들어와도 중복으로 세지 않는다
    var countedToday = false;
    var countedEver = false;
    try {
      countedToday = readStore('localStorage', VISIT_KEY_DAILY) === today;
      countedEver = readStore('localStorage', VISIT_KEY_TOTAL) === '1';
    } catch (e) { /* 저장소 접근 불가 환경은 미집계로 간주 */ }

    var api = HanulCounter.api;

    // 4) 일반 방문자: 뒤에서 조용히 +1만 하고 화면에는 아무것도 만들지 않는다
    if (!viewStats) {
      var needTotal = !countedEver;
      var needDaily = !countedToday;

      // 유입 채널 판별: URL 파라미터(?src= · utm_source=) 우선, 없으면 document.referrer
      //   당근(daangn) / 명함QR(card) / 카톡(kakao) / 유튜브·틱톡(video 합산, 참고용 youtube·tiktok도 함께)
      var ref = '';
      try { ref = (document.referrer || '').toLowerCase(); } catch (e) { /* 무시 */ }
      var byDaangn = srcParam === 'daangn' || srcParam === 'karrot' || utmParam === 'daangn' || utmParam === 'karrot';
      var byCard = srcParam === 'card' || utmParam === 'card';
      var byKakao = srcParam === 'kakao' || utmParam === 'kakao';
      var byYt = srcParam === 'youtube' || utmParam === 'youtube';
      var byTt = srcParam === 'tiktok' || utmParam === 'tiktok';
      var byVideo = srcParam === 'video' || utmParam === 'video';
      if (!(byDaangn || byCard || byKakao || byYt || byTt || byVideo)) {
        // URL 파라미터가 없을 때만 referrer로 판별 (카카오톡 인앱 브라우저는 pf.kakao.com 등에서 넘어온다)
        if (/daangn|karrot/.test(ref)) byDaangn = true;
        else if (/kakao/.test(ref)) byKakao = true;
        else if (/youtube\.com|youtu\.be/.test(ref)) byYt = true;
        else if (/tiktok\.com/.test(ref)) byTt = true;
      }
      var isDaangn = byDaangn;
      var isVideo = byYt || byTt || byVideo;

      // 채널 잠금: 요청 전에 먼저 localStorage에 '1'을 적어 두고(동시 탭·연속 새로고침 중복 방지),
      // 실패했을 때만 지워서 다음 방문에 다시 시도한다.
      var srcPending = [];
      function claimSrc(id) {
        var k = SRC_KEY[id];
        if (!k) return;
        if (readStore('localStorage', k) === '1') return; // 이 브라우저는 이미 이 채널을 1회 셈 → 영구히 다시 안 보냄
        writeStore('localStorage', k, '1');
        srcPending.push(id);
      }
      if (isDaangn) claimSrc('daangn');
      if (byCard) claimSrc('card');
      if (byKakao) claimSrc('kakao');
      if (isVideo) claimSrc('video');
      if (isVideo && byYt && !byTt) claimSrc('youtube');
      if (isVideo && byTt && !byYt) claimSrc('tiktok');
      if (isVideo && byYt && byTt) { claimSrc('youtube'); claimSrc('tiktok'); }

      if (!needTotal && !needDaily && srcPending.length === 0) return; // 이미 다 셌으므로 아무 요청도 보내지 않는다

      var jobs = [];
      if (needTotal) jobs.push(api('/hit/' + NS + '/total').then(function (v) {
        if (v !== null) writeStore('localStorage', VISIT_KEY_TOTAL, '1');
      }));
      if (needDaily) jobs.push(api('/hit/' + NS + '/daily-' + today).then(function (v) {
        if (v !== null) writeStore('localStorage', VISIT_KEY_DAILY, today);
      }));
      srcPending.forEach(function (id) {
        jobs.push(api('/hit/' + NS + '/' + SRC_COUNTER[id]).then(function (v) {
          if (v === null) removeStore('localStorage', SRC_KEY[id]); // 비정상 응답 → 잠금 해제
        }).catch(function () {
          removeStore('localStorage', SRC_KEY[id]); // 네트워크·서버 오류 → 잠금 해제
        }));
      });
      Promise.all(jobs).then(function () { /* 성공 */ }, function () { /* 집계 서버 오류는 방문자 화면에 영향 없음 */ });
      return;
    }

    // 5) 대표님 기기·통계 화면: +1에 포함되지 않도록 항상 조회(/get/)만 한다 (키가 없으면 0명)
    var totalReq = api('/get/' + NS + '/total', true);
    var dailyReq = api('/get/' + NS + '/daily-' + today, true);
    var srcDaangnReq = api('/get/' + NS + '/src-daangn', true);
    var srcVideoReq = api('/get/' + NS + '/src-video', true);
    var srcCardReq = api('/get/' + NS + '/src-card', true);
    var srcKakaoReq = api('/get/' + NS + '/src-kakao', true);

    // 6) 대표님·통계 화면에만 보이는 화면 최상단 관리자 바 (오늘·누적 + 유입 4개: 당근 / 유튜브·틱톡 / 명함QR / 카톡)
    var bar = document.createElement('div');
    bar.id = 'ownerVisitBar';
    bar.className = 'owner-visit-bar';
    bar.setAttribute('role', 'status');
    bar.setAttribute('aria-live', 'polite');
    bar.title = '대표님 기기 전용 방문자 통계 (일반 방문자에게는 보이지 않습니다)';
    bar.innerHTML =
      '<div class="ovb-line ovb-main">' +
        '<span class="ovb-ico" aria-hidden="true">📊</span>' +
        '<span>오늘 방문 <b class="ovb-num" id="ownerTodayCount">–</b>명</span>' +
        '<span class="ovb-sep" aria-hidden="true">·</span>' +
        '<span>누적 <b class="ovb-num" id="ownerTotalCount">–</b>명</span>' +
      '</div>' +
      '<div class="ovb-line ovb-src-line">' +
        '<span class="ovb-src-ico" aria-hidden="true">↳</span>' +
        '<span class="ovb-src-item">당근 <b class="ovb-num" id="ownerSrcDaangnCount">–</b>명</span>' +
        '<span class="ovb-sep" aria-hidden="true">·</span>' +
        '<span class="ovb-src-item">유튜브·틱톡 <b class="ovb-num" id="ownerSrcVideoCount">–</b>명</span>' +
        '<span class="ovb-sep" aria-hidden="true">·</span>' +
        '<span class="ovb-src-item">명함QR <b class="ovb-num" id="ownerSrcCardCount">–</b>명</span>' +
        '<span class="ovb-sep" aria-hidden="true">·</span>' +
        '<span class="ovb-src-item">카톡 <b class="ovb-num" id="ownerSrcKakaoCount">–</b>명</span>' +
      '</div>';
    if (document.body) document.body.insertBefore(bar, document.body.firstChild);

    var todayEl = bar.querySelector('#ownerTodayCount');
    var totalEl = bar.querySelector('#ownerTotalCount');
    var srcDaangnEl = bar.querySelector('#ownerSrcDaangnCount');
    var srcVideoEl = bar.querySelector('#ownerSrcVideoCount');
    var srcCardEl = bar.querySelector('#ownerSrcCardCount');
    var srcKakaoEl = bar.querySelector('#ownerSrcKakaoCount');
    function fmt(n) { return n === null ? '–' : Number(n).toLocaleString('ko-KR'); }

    Promise.all([totalReq, dailyReq, srcDaangnReq, srcVideoReq, srcCardReq, srcKakaoReq]).then(function (vals) {
      totalEl.textContent = fmt(vals[0]);
      todayEl.textContent = fmt(vals[1]);
      srcDaangnEl.textContent = fmt(vals[2]);
      srcVideoEl.textContent = fmt(vals[3]);
      srcCardEl.textContent = fmt(vals[4]);
      srcKakaoEl.textContent = fmt(vals[5]);
    }).catch(function () {
      bar.classList.add('is-error');
      bar.title = '방문자 통계를 불러오지 못했습니다';
    });
  })();

  /* ---------- 7. 이용 후기 (아담한 한 섹터 + 작성 모달 · Firebase Firestore REST 즉시 등록) ----------
     - 2026-12-28: 메일(Formsubmit) 경유를 없애고 Firestore REST(runQuery · documents:commit)로 0초 즉시 등록한다.
     - 홈 화면에는 Firestore 최신 후기(최신순) → reviews.json 기본 후기를 rvId 해시 기준으로 합쳐 보여 준다.
       Firestore가 잠시 실패해도 reviews.json의 기본 후기 2건은 항상 표시된다.
     - 작성자 · 이용 상품 · 후기 내용 · 공개 동의만 전송하며(저장 필드는 정확히 5개: name·product·content·approved·createdAt),
       작성자 이름은 가운데 마스킹, 본문의 전화번호·이메일·주민번호는 저장 전에 자동으로 가린다. */
  (function initReview() {
    var strip = document.getElementById('reviewStrip');
    var reviewCountEl = document.getElementById('reviewCount');
    var reviewAllBtn = document.getElementById('reviewAllBtn');
    var reviewAllTextEl = document.getElementById('reviewAllText');
    var MAX_HOME_REVIEWS = 3;
    var reviewItems = [];

    /* ---------- 후기별 열람 인원 수 (중복 방지 · Abacus 재사용) ----------
       - reviews.json 맨 앞에 새 후기가 추가돼도 기존 후기의 키가 바뀌지 않도록
         이름·상품·내용으로 결정적 고정 해시 키(rv-…)를 만든다 (인덱스 사용 금지).
       - 이 브라우저에서 한 번 연 후기는 localStorage hanul_rv_seen_<rvId>='1' 로 영구히 다시 세지 않는다.
       - 봇·?nocount=1·대표 기기(?owner=hanul7440)·?stats=1 은 /hit/ 없이 /get/ 조회만 한다. */
    var RV_SEEN_PREFIX = 'hanul_rv_seen_';
    var RV_HIT_ENABLED = !HanulCounter.isBot && !HanulCounter.noCount && !HanulCounter.viewStats;
    var rvCounts = {};        // rvId -> number (아직 모르면 없음 → '조회 –명')
    var rvCountRequests = {}; // rvId -> 진행 중인 /get/ Promise (중복 /get/ 방지)
    var rvCountSeq = {};      // rvId -> 최신 값 버전 (뒤늦게 도착한 /get/가 /hit/ 값을 덮어쓰지 않도록)

    /* 32bit FNV-1a 해시 (8자리 hex). 한국어 문자열도 코드포인트 그대로 결정적으로 계산한다. */
    function reviewHashHex(str, seed) {
      var h = (seed >>> 0);
      for (var i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 16777619) >>> 0;
      }
      return ('00000000' + h.toString(16)).slice(-8);
    }
    function makeReviewId(item) {
      var key = String(item.name || '') + '|' + String(item.product || '') + '|' + String(item.content || '');
      var h1 = reviewHashHex(key, 0x811c9dc5);
      var h2 = reviewHashHex(key, 0x9e3779b9);
      return 'rv-' + h1 + h2 + '-' + key.length;
    }
    function rvCountLabel(n) {
      return (typeof n === 'number') ? ('조회 ' + Number(n).toLocaleString('ko-KR') + '명') : '조회 –명';
    }
    function updateReviewCountUI(id, n) {
      if (!id) return;
      var nodes = document.querySelectorAll('[data-rv-views="' + id + '"]');
      for (var i = 0; i < nodes.length; i++) nodes[i].textContent = rvCountLabel(n);
    }
    function setReviewCount(id, n) {
      rvCountSeq[id] = (rvCountSeq[id] || 0) + 1;
      rvCounts[id] = n;
      updateReviewCountUI(id, n);
    }
    function loadReviewCount(id) {
      if (!id) return Promise.resolve(null);
      if (typeof rvCounts[id] === 'number') { updateReviewCountUI(id, rvCounts[id]); return Promise.resolve(rvCounts[id]); }
      if (rvCountRequests[id]) return rvCountRequests[id];
      var seq = rvCountSeq[id] || 0;
      var p = HanulCounter.api('/get/' + HanulCounter.NS + '/' + id, true)
        .then(function (v) {
          if (rvCountRequests[id] === p) delete rvCountRequests[id];
          var val = (typeof v === 'number') ? v : null;
          if (val !== null && (rvCountSeq[id] || 0) === seq) setReviewCount(id, val);
          return val;
        })
        .catch(function () {
          if (rvCountRequests[id] === p) delete rvCountRequests[id];
          return null; /* 네트워크 오류 → '–' 유지 (레이아웃 유지) */
        });
      rvCountRequests[id] = p;
      return p;
    }
    /* 후기 1건을 열었을 때: 이 브라우저에서 아직 안 셌으면 /hit/ 를 딱 1회 보낸다.
       요청 전에 먼저 localStorage에 '1'을 적어 연속 클릭·동시 탭 중복을 막고,
       실패했을 때만 지워서 다음 열람 때 다시 시도한다 (기존 claimSrc 패턴과 동일). */
    function hitReviewCount(item) {
      var id = item && item.rvId;
      if (!id || !RV_HIT_ENABLED) return Promise.resolve(null);
      var seenKey = RV_SEEN_PREFIX + id;
      if (HanulCounter.readStore('localStorage', seenKey) === '1') return Promise.resolve(null);
      HanulCounter.writeStore('localStorage', seenKey, '1');
      return HanulCounter.api('/hit/' + HanulCounter.NS + '/' + id, false)
        .then(function (v) {
          if (typeof v !== 'number') {
            HanulCounter.removeStore('localStorage', seenKey);
            return null;
          }
          setReviewCount(id, v);
          return v;
        })
        .catch(function () {
          HanulCounter.removeStore('localStorage', seenKey);
          return null;
        });
    }
    /* 조회 수 표시(눈 아이콘 + '조회 N명') DOM 만들기 — 홈 카드·모달 공용 */
    function buildReviewViews(item, className) {
      var wrap = document.createElement('span');
      wrap.className = className;
      var ico = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      ico.setAttribute('class', 'icon');
      ico.setAttribute('aria-hidden', 'true');
      ico.setAttribute('focusable', 'false');
      var use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
      use.setAttribute('href', '#i-eye');
      ico.appendChild(use);
      wrap.appendChild(ico);
      var txt = document.createElement('span');
      txt.className = 'review-views-text';
      txt.setAttribute('data-rv-views', item.rvId || '');
      txt.textContent = rvCountLabel(rvCounts[item.rvId]);
      wrap.appendChild(txt);
      return wrap;
    }

    /* 작성자 이름 가운데 마스킹: 김경일 → 김○일, 김수 → 김○, 남궁민수 → 남○○수
       - 끝에 붙은 '님'은 떼어 두었다가 그대로 다시 붙인다 (김경일님 → 김○일님)
       - 이미 ○·X 등으로 가려 둔 자리는 그대로 둔다 (김OO, 김○일)
       - 1글자는 그대로 표시한다 */
    var MASK_SYMBOLS = '○〇◯●◎◉*＊';
    function maskReviewerName(raw) {
      var text = String(raw == null ? '' : raw).replace(/\s+/g, ' ').trim();
      if (!text) return '';
      var suffix = '';
      if (/님$/.test(text)) {
        suffix = '님';
        text = text.slice(0, -1).trim();
      }
      var chars = text.replace(/\s+/g, '').split('');
      if (!chars.length) return suffix;
      if (chars.length === 1) return chars.join('') + suffix;
      var isLatinOnly = /^[A-Za-z]+$/.test(chars.join(''));
      function isMaskChar(ch) {
        if (MASK_SYMBOLS.indexOf(ch) !== -1) return true;
        if (ch === 'O' || ch === 'X') return true;
        if (!isLatinOnly && (ch === 'o' || ch === 'x')) return true;
        return false;
      }
      var out = chars.slice();
      var from = 1;
      var to = chars.length === 2 ? 2 : chars.length - 1;
      for (var i = from; i < to; i++) {
        if (!isMaskChar(out[i])) out[i] = '○';
      }
      return out.join('') + suffix;
    }

    /* 승인된 후기 목록 (reviews.json: [{ "name": "김OO님", "product": "일반장 3일장", "content": "..." }]) */
    function emptyMessage() {
      var p = document.createElement('p');
      p.className = 'review-empty';
      p.textContent = '유가족분들의 소중한 후기를 기다리고 있습니다.';
      return p;
    }
    /* ---------- 7-0. Firebase Firestore REST (0초 즉시 후기 등록 · 메일 경유 없음) ----------
       - 프로젝트 hanulsangjo-reviews(서울 asia-northeast3 · Spark 무료) · 컬렉션 reviews
       - SDK CDN 없이 fetch만으로 읽기(runQuery: approved == true · createdAt DESC · 최대 50건)와
         쓰기(documents:commit)를 한다. apiKey는 공개 클라이언트 식별자이고 실제 보호는 보안 규칙이 한다. */
    var FS_PROJECT = 'hanulsangjo-reviews';
    var FS_API_KEY = 'AIzaSyByKUxRE05DUU9j3GCMdmDsExv0h_WfzCY';
    var FS_DOCS = 'https://firestore.googleapis.com/v1/projects/' + FS_PROJECT + '/databases/(default)/documents';
    var FS_QUERY_URL = FS_DOCS + ':runQuery?key=' + encodeURIComponent(FS_API_KEY);
    var FS_COMMIT_URL = FS_DOCS + ':commit?key=' + encodeURIComponent(FS_API_KEY);

    function parseFirestoreDoc(doc) {
      var f = (doc && doc.fields) || {};
      function sv(k) { return (f[k] && typeof f[k].stringValue === 'string') ? f[k].stringValue : ''; }
      return {
        name: sv('name'),
        product: sv('product'),
        content: sv('content'),
        createdAt: (f.createdAt && f.createdAt.timestampValue) || (doc && doc.createTime) || ''
      };
    }
    function fetchFirestoreReviews() {
      if (typeof fetch !== 'function') return Promise.resolve([]);
      var query = {
        structuredQuery: {
          from: [{ collectionId: 'reviews' }],
          where: { fieldFilter: { field: { fieldPath: 'approved' }, op: 'EQUAL', value: { booleanValue: true } } },
          orderBy: [{ field: { fieldPath: 'createdAt' }, direction: 'DESCENDING' }],
          limit: 50
        }
      };
      return fetch(FS_QUERY_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(query),
        cache: 'no-store'
      }).then(function (res) {
        if (!res.ok) throw new Error('firestore_query_' + res.status);
        return res.json();
      }).then(function (rows) {
        var items = [];
        if (Array.isArray(rows)) {
          rows.forEach(function (row) { if (row && row.document) items.push(parseFirestoreDoc(row.document)); });
        }
        /* 서버 정렬이 보장되지 않아도 최신순 유지 */
        items.sort(function (a, b) { return a.createdAt < b.createdAt ? 1 : (a.createdAt > b.createdAt ? -1 : 0); });
        return items;
      });
    }

    /* 개인정보 자동 보호(저장 전 본문 마스킹)
       - 주민등록번호 → [개인정보 보호], 휴대폰 → 010-****-****, 일반 전화 → [연락처 보호], 이메일 → [이메일 보호] */
    function maskReviewContent(raw) {
      var text = String(raw == null ? '' : raw);
      text = text.replace(/\d{6}[-\s]?\d{7}/g, '[개인정보 보호]');
      text = text.replace(/01[016789][-\s.]?\d{3,4}[-\s.]?\d{4}/g, '010-****-****');
      text = text.replace(/0\d{1,2}[-\s.]?\d{3,4}[-\s.]?\d{4}/g, '[연락처 보호]');
      text = text.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[이메일 보호]');
      return text;
    }

    /* 스팸·광고 링크·심한 욕설 기본 차단 (저장 전 클라이언트 검증) */
    var SPAM_LINK_RE = /(?:https?:\/\/|www\.)\S*|\b(?:[a-z0-9-]+\.)+(?:com|net|org|kr|co|io|me|ly|link|shop|store|site|xyz|top|info|app|tv|cc|to|gl|be|do|biz|pro|club|online|live|vip|win|bet|page|click)\b/i;
    var SPAM_WORDS = ['카지노', '도박', '바카라', '토토', '슬롯', '대출', '유흥', '성인', '텔레그램', '마사지', '조건만남', '먹튀', '성매매', '리딩방', '비아그라', '선물거래'];
    var PROFANITY_WORDS = ['씨발', '시발', 'ㅆㅂ', 'ㅅㅂ', '병신', '개새끼', '개년', '좆', '엿먹', '미친놈', '미친년', '닥쳐', '꺼져라', '애미', '애비'];
    function findBlockedReason(text) {
      var t = String(text || '');
      if (SPAM_LINK_RE.test(t)) return 'link';
      for (var i = 0; i < SPAM_WORDS.length; i++) if (t.indexOf(SPAM_WORDS[i]) !== -1) return 'spam';
      for (var j = 0; j < PROFANITY_WORDS.length; j++) if (t.indexOf(PROFANITY_WORDS[j]) !== -1) return 'profanity';
      return '';
    }

    function renderReviews(list) {
      if (!strip) return;
      strip.textContent = '';
      strip.classList.remove('has-items');
      var normalized = [];
      var seenIds = {};
      if (Array.isArray(list)) {
        list.forEach(function (item) {
          if (!item || typeof item !== 'object') return;
          var content = String(item.content || '').trim();
          if (!content) return;
          var name = maskReviewerName(item.name);
          var prod = String(item.product || '').trim();
          var norm = { name: name, product: prod, content: content };
          norm.rvId = makeReviewId(norm);
          if (seenIds[norm.rvId]) return; /* rvId 해시 기준 중복 제거 (Firestore · reviews.json) */
          seenIds[norm.rvId] = true;
          normalized.push(norm);
        });
      }
      /* 홈 카드에는 최신 최대 3건만 세로로 노출하고, 전체는 #reviewViewModal 에서 보여 준다 */
      normalized.slice(0, MAX_HOME_REVIEWS).forEach(function (item, idx) {
        var name = item.name;
        var prod = item.product;
        var card = document.createElement('article');
        card.className = 'review-item';
        card.setAttribute('role', 'button');
        card.setAttribute('tabindex', '0');
        card.setAttribute('aria-haspopup', 'dialog');
        card.setAttribute('aria-controls', 'reviewViewModal');
        card.setAttribute('aria-label', (name ? name + ' 님의 ' : '고객 ') + '후기 전문 보기');
        card.setAttribute('data-review-index', String(idx));
        var head = document.createElement('div');
        head.className = 'review-item-head';
        if (name) {
          var nameEl2 = document.createElement('strong');
          nameEl2.className = 'review-item-name';
          nameEl2.textContent = name;
          head.appendChild(nameEl2);
        }
        if (prod) {
          var prodEl = document.createElement('span');
          prodEl.className = 'review-item-prod';
          prodEl.textContent = prod;
          head.appendChild(prodEl);
        }
        if (head.childNodes.length) card.appendChild(head);
        var text = document.createElement('p');
        text.className = 'review-item-text';
        text.textContent = item.content;
        card.appendChild(text);
        /* 하단: 왼쪽 '조회 N명'(눈 아이콘) · 오른쪽 '전체 보기 ›' */
        var foot = document.createElement('div');
        foot.className = 'review-item-foot';
        foot.appendChild(buildReviewViews(item, 'review-views'));
        var more = document.createElement('span');
        more.className = 'review-item-more';
        more.setAttribute('aria-hidden', 'true');
        more.textContent = '전체 보기 ›';
        foot.appendChild(more);
        card.appendChild(foot);
        card.addEventListener('click', function () { openReviewView(card, idx); });
        card.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
            e.preventDefault();
            openReviewView(card, idx);
          }
        });
        strip.appendChild(card);
        loadReviewCount(item.rvId);
      });
      reviewItems = normalized;
      var total = normalized.length;
      /* 건수 배지: 0건이면 숨김 */
      if (reviewCountEl) {
        reviewCountEl.textContent = total + '건';
        reviewCountEl.hidden = total === 0;
      }
      /* 4건 이상이면 홈 카드 아래에 '후기 전체 보기 (N건) ›' 버튼 자동 표시 */
      if (reviewAllBtn) {
        if (total > MAX_HOME_REVIEWS) {
          if (reviewAllTextEl) reviewAllTextEl.textContent = '후기 전체 보기 (' + total + '건)';
          reviewAllBtn.hidden = false;
        } else {
          reviewAllBtn.hidden = true;
        }
      }
      if (!strip.querySelector('.review-item')) strip.appendChild(emptyMessage());
      else strip.classList.add('has-items');
    }
    /* 병합 순서: 방금 이 화면에서 등록한 후기(맨 앞) → Firestore 최신 후기(최신순) → reviews.json 기본 후기 */
    var fsReviews = [];
    var jsonReviews = [];
    var postedReviews = [];
    function rebuildReviews() {
      renderReviews(postedReviews.concat(fsReviews, jsonReviews));
    }
    if (strip) {
      var jsonReq = fetch('reviews.json', { cache: 'no-store' })
        .then(function (res) { return res.ok ? res.json() : []; })
        .catch(function () { return []; });
      var fsReq = fetchFirestoreReviews().catch(function () {
        /* Firestore가 잠시 실패·오프라인이어도 reviews.json 기본 후기는 반드시 정상 표시 */
        return [];
      });
      Promise.all([fsReq, jsonReq]).then(function (results) {
        fsReviews = Array.isArray(results[0]) ? results[0] : [];
        jsonReviews = Array.isArray(results[1]) ? results[1] : [];
        rebuildReviews();
      });
    }

    /* ---------- 7-1. 이용 후기 전체 보기 모달 (후기 카드 · 후기 보기 버튼 → #reviewViewModal) ----------
       - 읽기 전용: 상단에 마스킹된 이름 + 이용 상품 칩, 본문에는 후기 전문(줄바꿈 유지).
       - 별점·날짜·이메일·실명은 표시하지 않는다 (reviews.json에는 이름·상품·내용만 있음).
       - 닫기: 우상단 × · ESC · 배경 클릭 · 하단 닫기 버튼. */
    var viewModal = document.getElementById('reviewViewModal');
    var viewList = document.getElementById('reviewViewList');
    var viewDialog = viewModal ? viewModal.querySelector('.review-modal-dialog') : null;
    var lastViewTrigger = null;

    function buildReviewViewItem(item, idx, highlight) {
      var article = document.createElement('article');
      article.className = 'review-view-item' + (highlight ? ' is-focus' : '');
      article.setAttribute('data-review-index', String(idx));
      var head = document.createElement('div');
      head.className = 'review-view-head';
      if (item.name) {
        var nameEl = document.createElement('strong');
        nameEl.className = 'review-view-name';
        nameEl.textContent = item.name; /* maskReviewerName을 거친 이름만 넣는다 */
        head.appendChild(nameEl);
      }
      if (item.product) {
        var prodEl = document.createElement('span');
        prodEl.className = 'review-view-prod';
        prodEl.textContent = item.product;
        head.appendChild(prodEl);
      }
      if (item.rvId) {
        head.appendChild(buildReviewViews(item, 'review-view-views'));
        loadReviewCount(item.rvId);
      }
      if (head.childNodes.length) article.appendChild(head);
      var text = document.createElement('p');
      text.className = 'review-view-text';
      text.textContent = item.content;
      article.appendChild(text);
      return article;
    }

    function renderReviewView(focusIndex) {
      if (!viewList) return;
      viewList.textContent = '';
      if (!reviewItems.length) {
        var empty = document.createElement('p');
        empty.className = 'review-view-empty';
        empty.textContent = '아직 등록된 후기가 없습니다.';
        viewList.appendChild(empty);
        return;
      }
      var highlightIdx = reviewItems.length > 1 ? focusIndex : -1;
      reviewItems.forEach(function (item, i) {
        viewList.appendChild(buildReviewViewItem(item, i, i === highlightIdx));
      });
    }

    function openReviewView(trigger, focusIndex) {
      if (!viewModal || !viewList) return;
      lastViewTrigger = trigger || null;
      var idx = (typeof focusIndex === 'number') ? focusIndex : -1;
      renderReviewView(idx);
      /* 열람 수 +1 (이 브라우저에서 아직 안 셴 후기만 1회):
         - 카드 클릭(idx >= 0): 그 후기 1건만
         - '후기 보기'·'후기 전체 보기' 버튼(idx === -1): 모달에 보이는 전체 후기를 각자 미기록 시 1회 */
      if (idx >= 0) {
        if (reviewItems[idx]) hitReviewCount(reviewItems[idx]);
      } else {
        reviewItems.forEach(function (item) { hitReviewCount(item); });
      }
      viewModal.hidden = false;
      syncBodyScrollLock();
      pushModalHistory('reviewView');
      if (viewDialog) viewDialog.scrollTop = 0;
      viewList.scrollTop = 0;
      if (reviewItems.length > 1 && idx >= 0) {
        var target = viewList.querySelector('[data-review-index="' + idx + '"]');
        if (target) {
          var top = target.offsetTop - viewList.offsetTop - 10;
          viewList.scrollTop = top > 0 ? top : 0;
        }
      }
      var closeBtn = viewModal.querySelector('.modal-close');
      if (closeBtn) closeBtn.focus();
    }
    function closeReviewView(opts) {
      if (!viewModal || viewModal.hidden) return;
      var fromPopstate = !!(opts && opts.fromPopstate);
      viewModal.hidden = true;
      syncBodyScrollLock();
      var trigger = lastViewTrigger;
      lastViewTrigger = null;
      if (trigger && typeof trigger.focus === 'function') {
        /* popstate 처리 중 동기 focus()는 브라우저가 곧바로 body로 되돌리므로 한 틱 뒤에 복원한다 */
        if (fromPopstate) setTimeout(function () { if (trigger.isConnected) trigger.focus(); }, 0);
        else trigger.focus();
      }
      if (!fromPopstate) releaseModalHistory('reviewView');
    }
    function requestCloseReviewView() {
      if (!viewModal || viewModal.hidden) return;
      if (history.state && history.state[MODAL_HISTORY_KEY] === 'reviewView') history.back();
      else closeReviewView();
    }
    if (viewModal) {
      viewModal.addEventListener('click', function (e) {
        if (e.target.closest('[data-rvv-close]')) requestCloseReviewView();
      });
      document.addEventListener('keydown', function (e) {
        if (e.key !== 'Escape' || viewModal.hidden) return;
        e.preventDefault();
        requestCloseReviewView();
      });
      window.addEventListener('popstate', function () {
        if (viewModal.hidden) return;
        var state = history.state && history.state[MODAL_HISTORY_KEY];
        if (state !== 'reviewView') closeReviewView({ fromPopstate: true });
      });
    }
    document.querySelectorAll('[data-review-view-open]').forEach(function (btn) {
      btn.addEventListener('click', function () { openReviewView(btn, -1); });
    });
    /* 햄버거 메뉴의 '이용 후기 보기': 드로어가 닫히므로 포커스 복귀는 ☰ 버튼으로 */
    document.querySelectorAll('[data-nav-review-view]').forEach(function (btn) {
      btn.addEventListener('click', function () { openReviewView(navToggle || btn, -1); });
    });

    var modalEl = reviewModal;
    var form = document.getElementById('reviewForm');
    if (!modalEl || !form) return;
    var nameEl = document.getElementById('rvName');
    var contentEl = document.getElementById('rvContent');
    var consentEl = document.getElementById('rvConsent');
    var honeyEl = document.getElementById('rvHoney');
    var submitBtn = document.getElementById('rvSubmit');
    var errorEl = document.getElementById('rvError');
    var doneEl = document.getElementById('reviewDone');
    var dialogEl = modalEl.querySelector('.review-modal-dialog');
    var DEFAULT_LABEL = '후기 남기기';
    var previewEl = document.getElementById('rvNamePreview');
    var PREVIEW_DEFAULT = '성함 중간 글자는 자동으로 ○ 처리되어 표시됩니다.';
    var sending = false;
    var slowTimer = null;
    var abortTimer = null;
    var lastTrigger = null;
    var COOLDOWN_MS = 30000;
    var LAST_SUBMIT_KEY = 'hanul_rv_last_submit';

    function clearTimers() {
      if (slowTimer) { clearTimeout(slowTimer); slowTimer = null; }
      if (abortTimer) { clearTimeout(abortTimer); abortTimer = null; }
    }
    function showError(msg, isWait) {
      if (!errorEl) return;
      errorEl.textContent = msg;
      errorEl.classList.toggle('is-wait', !!isWait);
      errorEl.hidden = false;
    }
    function clearError() {
      if (!errorEl) return;
      errorEl.textContent = '';
      errorEl.classList.remove('is-wait');
      errorEl.hidden = true;
    }
    function setSubmitBusy(busy) {
      if (!submitBtn) return;
      submitBtn.disabled = !!busy;
      if (busy) submitBtn.setAttribute('aria-busy', 'true');
      else submitBtn.removeAttribute('aria-busy');
      var labelEl = submitBtn.querySelector('span');
      if (labelEl) labelEl.textContent = busy ? '접수 중입니다...' : DEFAULT_LABEL;
    }
    function updateNamePreview() {
      if (!previewEl) return;
      var masked = maskReviewerName(nameEl ? nameEl.value : '');
      if (!masked) {
        previewEl.textContent = PREVIEW_DEFAULT;
        previewEl.classList.remove('is-live');
        return;
      }
      previewEl.textContent = '';
      previewEl.appendChild(document.createTextNode('공개 표시: '));
      var strong = document.createElement('strong');
      strong.className = 'rv-name-masked';
      strong.textContent = masked;
      previewEl.appendChild(strong);
      previewEl.classList.add('is-live');
    }
    function resetState() {
      clearTimers();
      sending = false;
      form.reset();
      form.hidden = false;
      if (doneEl) doneEl.hidden = true;
      setSubmitBusy(false);
      clearError();
      updateNamePreview();
    }

    function openModal(trigger) {
      resetState();
      lastTrigger = trigger || null;
      modalEl.hidden = false;
      syncBodyScrollLock();
      pushModalHistory('review');
      if (dialogEl) dialogEl.scrollTop = 0;
      if (nameEl) nameEl.focus();
    }
    function closeModal(opts) {
      if (modalEl.hidden) return;
      var fromPopstate = !!(opts && opts.fromPopstate);
      modalEl.hidden = true;
      syncBodyScrollLock();
      if (lastTrigger && typeof lastTrigger.focus === 'function') lastTrigger.focus();
      lastTrigger = null;
      if (!fromPopstate) releaseModalHistory('review');
    }
    function requestClose() {
      if (modalEl.hidden) return;
      if (history.state && history.state[MODAL_HISTORY_KEY] === 'review') history.back();
      else closeModal();
    }

    document.querySelectorAll('[data-review-open]').forEach(function (btn) {
      btn.addEventListener('click', function () { openModal(btn); });
    });
    /* 햄버거 메뉴의 '이용 후기 작성하기': 드로어가 닫히므로 포커스 복귀는 ☰ 버튼으로 */
    document.querySelectorAll('[data-nav-review-open]').forEach(function (btn) {
      btn.addEventListener('click', function () { openModal(navToggle || btn); });
    });
    modalEl.addEventListener('click', function (e) {
      if (e.target.closest('[data-rv-close]')) requestClose();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' || modalEl.hidden) return;
      e.preventDefault();
      requestClose();
    });
    window.addEventListener('popstate', function () {
      if (modalEl.hidden) return;
      var state = history.state && history.state[MODAL_HISTORY_KEY];
      if (state !== 'review') closeModal({ fromPopstate: true });
    });

    // 입력을 고치면 이전 오류 안내를 지운다
    form.addEventListener('input', clearError);
    form.addEventListener('change', clearError);
    if (nameEl) nameEl.addEventListener('input', updateNamePreview);
    updateNamePreview();

    function showDone() {
      clearTimers();
      sending = false;
      clearError();
      form.hidden = true;
      if (!doneEl) return;
      doneEl.hidden = false;
      if (dialogEl) dialogEl.scrollTop = 0;
      try { doneEl.focus({ preventScroll: true }); } catch (e) { try { doneEl.focus(); } catch (e2) { /* 무시 */ } }
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (sending) return;
      clearError();

      // 1) 허니팟(숨김 스팸 방지 필드)에 값이 있으면 저장하지 않고 조용히 성공한 것처럼만 보여 준다
      if (honeyEl && honeyEl.value) { showDone(); return; }

      var rawName = ((nameEl && nameEl.value) || '').replace(/\s+/g, ' ').trim();
      var name = maskReviewerName(rawName);
      var rawContent = ((contentEl && contentEl.value) || '').trim();
      var content = maskReviewContent(rawContent);

      // 2) 길이·동의 검증 (Firestore 보안 규칙과 동일: name 1~20 · product 1~30 · content 5~2000)
      if (!rawName || !name) { showError('작성자 성함 또는 별칭을 입력해 주세요.'); if (nameEl) nameEl.focus(); return; }
      if (name.length > 20) { showError('작성자 성함 또는 별칭은 20자 이내로 입력해 주세요.'); if (nameEl) nameEl.focus(); return; }
      if (!rawContent) { showError('후기 내용을 입력해 주세요.'); if (contentEl) contentEl.focus(); return; }
      if (content.length < 5) { showError('후기 내용은 5자 이상 입력해 주세요.'); if (contentEl) contentEl.focus(); return; }
      if (content.length > 2000) { showError('후기 내용은 2000자 이내로 입력해 주세요.'); if (contentEl) contentEl.focus(); return; }
      if (!consentEl || !consentEl.checked) { showError('후기 공개 동의에 체크해 주세요.'); if (consentEl) consentEl.focus(); return; }

      var checkedProduct = form.querySelector('input[name="이용 상품"]:checked');
      var product = (checkedProduct && checkedProduct.value) ? String(checkedProduct.value).trim() : '잘 모르겠음';
      if (!product || product.length > 30) { showError('이용 상품을 다시 선택해 주세요.'); return; }

      // 3) 스팸·광고 링크·심한 욕설 차단
      var blocked = findBlockedReason(content);
      if (blocked) {
        showError(blocked === 'link'
          ? '광고·홍보 링크가 포함된 후기는 등록할 수 없습니다. 링크를 빼고 다시 작성해 주세요.'
          : '광고·스팸성 단어나 부적절한 표현이 포함된 후기는 등록할 수 없습니다. 내용을 다시 확인해 주세요.');
        if (contentEl) contentEl.focus();
        return;
      }

      // 4) 30초 쿨다운: 연속 제출 차단
      var now = Date.now();
      var last = parseInt(HanulCounter.readStore('localStorage', LAST_SUBMIT_KEY) || '0', 10);
      if (last && now >= last && (now - last) < COOLDOWN_MS) {
        var waitSec = Math.ceil((COOLDOWN_MS - (now - last)) / 1000);
        showError('짧은 시간에 여러 번 제출하셨습니다. ' + waitSec + '초 후에 다시 시도해 주세요.', true);
        return;
      }

      // Firestore documents:commit — 보안 규칙(keys().hasOnly)을 통과하는 정확히 5개 필드만 전송
      var docId = 'rv' + now.toString(36) + Math.random().toString(36).slice(2, 10);
      var commit = {
        writes: [{
          update: {
            name: 'projects/' + FS_PROJECT + '/databases/(default)/documents/reviews/' + docId,
            fields: {
              name: { stringValue: name },
              product: { stringValue: product },
              content: { stringValue: content },
              approved: { booleanValue: true }
            }
          },
          updateTransforms: [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }],
          currentDocument: { exists: false }
        }]
      };

      sending = true;
      setSubmitBusy(true);

      var req = {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(commit)
      };
      var controller = null;
      if (typeof AbortController !== 'undefined') {
        controller = new AbortController();
        req.signal = controller.signal;
        abortTimer = setTimeout(function () { try { controller.abort(); } catch (e2) { /* 무시 */ } }, 30000);
      }
      // 응답이 조금 늦어질 때는 기다리라는 안내를 먼저 보여 준다 (등록은 계속 진행 중)
      slowTimer = setTimeout(function () {
        if (!sending) return;
        showError('등록에 잠시 시간이 걸리고 있습니다. 창을 닫지 마시고 조금만 기다려 주세요.', true);
      }, 8000);

      fetch(FS_COMMIT_URL, req)
        .then(function (res) {
          return res.json().catch(function () { return null; }).then(function (data) {
            return { ok: res.ok, status: res.status, data: data };
          });
        })
        .then(function (r) {
          if (!r.ok) throw new Error('commit_failed_' + r.status);
          clearTimers();
          sending = false;
          setSubmitBusy(false);
          // 성공(HTTP 200): 30초 쿨다운 기록 → 메모리 목록 맨 앞에 추가해 홈 카드·건수 배지·전체 보기·조회 0명을 즉시 갱신
          HanulCounter.writeStore('localStorage', LAST_SUBMIT_KEY, String(Date.now()));
          var newItem = { name: name, product: product, content: content };
          newItem.rvId = makeReviewId(newItem);
          setReviewCount(newItem.rvId, 0);
          postedReviews.unshift(newItem);
          rebuildReviews();
          form.reset();
          updateNamePreview();
          showDone();
        })
        .catch(function () {
          clearTimers();
          sending = false;
          setSubmitBusy(false);
          showError('지금은 후기 등록이 원활하지 않습니다. 잠시 후 다시 시도해 주시거나 전화 010-8282-3094로 편하게 연락 주세요.');
        });
    });
  })();

})();
