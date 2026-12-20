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
    var closeBtn = modal.querySelector('.modal-close');
    if (closeBtn) closeBtn.focus();
  }

  function closeVideo() {
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    if (frame) frame.src = 'about:blank';
    document.body.style.overflow = '';
    if (lastTrigger && typeof lastTrigger.focus === 'function') lastTrigger.focus();
    lastTrigger = null;
  }

  document.querySelectorAll('.video-card[data-video-id]').forEach(function (card) {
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

  /* ---------- 5. 진행 사진 갤러리 (photos.json) ---------- */
  var galleryGrid = document.getElementById('galleryGrid');
  var DEFAULT_GALLERY = {
    slots: [
      { label: '빈소 의전', caption: '빈소 제단과 조문 맞이', image: null },
      { label: '입관 및 꽃장식', caption: '입관 예식과 꽃장식', image: null },
      { label: '발인 의전', caption: '발인 행렬과 운구 의전', image: null },
      { label: '장지 동행', caption: '화장장·장지까지 끝까지 동행', image: null },
      { label: '의전 차량', caption: '리무진·의전 차량 운행', image: null },
      { label: '추모 공간', caption: '조문객을 맞이하는 차분한 공간', image: null }
    ]
  };

  function svgIcon(id) {
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'icon');
    svg.setAttribute('aria-hidden', 'true');
    var use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', '#' + id);
    svg.appendChild(use);
    return svg;
  }

  function renderGallery(data) {
    if (!galleryGrid) return;
    var slots = (data && Array.isArray(data.slots)) ? data.slots : [];
    if (!slots.length) return;
    var frag = document.createDocumentFragment();
    slots.forEach(function (slot) {
      var li = document.createElement('li');
      if (slot.image) {
        li.className = 'gallery-item gallery-item--photo';
        var fig = document.createElement('figure');
        var img = document.createElement('img');
        img.src = slot.image;
        img.alt = slot.alt || ((slot.label || '') + ' — ' + (slot.caption || ''));
        img.loading = 'lazy';
        img.width = 800;
        img.height = 600;
        var cap = document.createElement('figcaption');
        cap.textContent = (slot.label || '') + (slot.caption ? ' · ' + slot.caption : '');
        fig.appendChild(img);
        fig.appendChild(cap);
        li.appendChild(fig);
      } else {
        li.className = 'gallery-item gallery-item--empty';
        var box = document.createElement('div');
        box.className = 'gallery-slot';
        box.appendChild(svgIcon('i-camera'));
        var strong = document.createElement('strong');
        strong.textContent = slot.label || '';
        var span = document.createElement('span');
        span.textContent = slot.caption || '';
        var small = document.createElement('small');
        small.textContent = '사진 등록 예정';
        box.appendChild(strong);
        box.appendChild(span);
        box.appendChild(small);
        li.appendChild(box);
      }
      frag.appendChild(li);
    });
    galleryGrid.innerHTML = '';
    galleryGrid.appendChild(frag);
  }

  if (galleryGrid) {
    fetch('photos.json', { cache: 'no-store' })
      .then(function (res) { if (!res.ok) throw new Error('HTTP ' + res.status); return res.json(); })
      .then(renderGallery)
      .catch(function () { renderGallery(DEFAULT_GALLERY); });
  }
})();
