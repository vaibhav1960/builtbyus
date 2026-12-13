// Draggable Hero Stickers, Scroll Split Cards, 3D Word Swap & Page Entrance Animations

document.querySelectorAll('.draggable-sticker').forEach(sticker => {
  let isDragging = false;
  let startX, startY;
  let initialLeft, initialTop;

  sticker.addEventListener('pointerdown', (e) => {
    isDragging = true;
    sticker.setPointerCapture(e.pointerId);
    sticker.style.cursor = 'grabbing';
    sticker.style.zIndex = '40';

    startX = e.clientX;
    startY = e.clientY;
    initialLeft = sticker.offsetLeft;
    initialTop = sticker.offsetTop;
  });

  sticker.addEventListener('pointermove', (e) => {
    if (!isDragging) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    sticker.style.left = `${initialLeft + dx}px`;
    sticker.style.top = `${initialTop + dy}px`;
    sticker.style.right = 'auto';
    sticker.style.bottom = 'auto';
  });

  const stopDrag = (e) => {
    if (!isDragging) return;
    isDragging = false;
    sticker.style.cursor = 'grab';
    try {
      sticker.releasePointerCapture(e.pointerId);
    } catch (err) {}
  };

  sticker.addEventListener('pointerup', stopDrag);
  sticker.addEventListener('pointercancel', stopDrag);
});

// ScrollSplitCard using GSAP ScrollTrigger with pinning
function initScrollSplitCard() {
  if (typeof gsap === 'undefined' || typeof ScrollTrigger === 'undefined') return;
  gsap.registerPlugin(ScrollTrigger);

  const track = document.getElementById('splitCardTrack');
  const pinEl = document.getElementById('splitCardPin');
  const stage = document.getElementById('splitCardsStage');
  const card0 = document.getElementById('splitCard0');
  const card1 = document.getElementById('splitCard1');
  const card2 = document.getElementById('splitCard2');
  if (!track || !pinEl || !stage || !card0 || !card1 || !card2) return;

  if (ScrollTrigger.getById('splitCardTrigger')) {
    ScrollTrigger.getById('splitCardTrigger').kill();
  }

  const front0 = card0.querySelector('.split-card-front');
  const front1 = card1.querySelector('.split-card-front');
  const front2 = card2.querySelector('.split-card-front');
  const back0 = card0.querySelector('.split-card-back');
  const back1 = card1.querySelector('.split-card-back');
  const back2 = card2.querySelector('.split-card-back');

  const isMobile = window.innerWidth < 640;
  const isTablet = window.innerWidth < 1024;
  const spreadX = isMobile ? 8 : (isTablet ? 16 : 24);
  const overlapX = isMobile ? 4 : 8;

  gsap.set(card0, { x: 0, rotateY: 0, rotateZ: 0, transformOrigin: 'center center' });
  gsap.set(card1, { x: 0, rotateY: 0, rotateZ: 0, transformOrigin: 'center center' });
  gsap.set(card2, { x: 0, rotateY: 0, rotateZ: 0, transformOrigin: 'center center' });
  gsap.set(stage, { scale: 1, y: 0 });

  gsap.set(front0, { borderRadius: '20px 0px 0px 20px', boxShadow: 'none', opacity: 1, zIndex: 20 });
  gsap.set(front1, { borderRadius: '0px 0px 0px 0px', boxShadow: 'none', opacity: 1, zIndex: 20 });
  gsap.set(front2, { borderRadius: '0px 20px 20px 0px', boxShadow: 'none', opacity: 1, zIndex: 20 });

  gsap.set([back0, back1, back2], { opacity: 0, zIndex: 10 });

  const tl = gsap.timeline({
    scrollTrigger: {
      id: 'splitCardTrigger',
      trigger: track,
      pin: pinEl,
      pinSpacing: false,
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.4,
      invalidateOnRefresh: true,
    }
  });

  // Phase 1 (0.00 to 0.22): Clean Horizontal Separation
  tl.to(card0, { x: -spreadX, duration: 0.22, ease: 'power1.inOut' }, 0)
    .to(card2, { x: spreadX, duration: 0.22, ease: 'power1.inOut' }, 0)
    .to(stage, { scale: 0.98, duration: 0.22, ease: 'power1.inOut' }, 0)
    .to(front0, { borderRadius: '18px', boxShadow: '5px 5px 0px 0px #141414', duration: 0.18 }, 0)
    .to(front1, { borderRadius: '18px', boxShadow: '5px 5px 0px 0px #141414', duration: 0.18 }, 0)
    .to(front2, { borderRadius: '18px', boxShadow: '5px 5px 0px 0px #141414', duration: 0.18 }, 0);

  // Phase 2 (0.22 to 0.55): 180° 3D Flip
  tl.to([card0, card1, card2], {
    rotateY: 180,
    duration: 0.33,
    ease: 'power2.inOut',
  }, 0.22)
  .to(card0, {
    x: -overlapX,
    rotateZ: 1.5,
    duration: 0.33,
    ease: 'power2.inOut',
  }, 0.22)
  .to(card2, {
    x: overlapX,
    rotateZ: -1.5,
    duration: 0.33,
    ease: 'power2.inOut',
  }, 0.22);

  // Swap front/back visibility at 90° midpoint
  tl.set([front0, front1, front2], { opacity: 0, zIndex: 5 }, 0.385);
  tl.set([back0, back1, back2], { opacity: 1, zIndex: 30 }, 0.385);

  // Phase 3 (0.55 to 1.00): Hold & Read Window
  tl.to({}, { duration: 0.45 }, 0.55);
}

// GSAP 3D Flipping Word Swap Animation
function initFlippingWordSwap() {
  const container = document.getElementById('flipContainer');
  const layer0 = document.getElementById('flipLayer0');
  const layer1 = document.getElementById('flipLayer1');
  if (!container || !layer0 || !layer1 || typeof gsap === 'undefined') return;
  if (container.dataset.flipInitialized === 'true') return;
  container.dataset.flipInitialized = 'true';

  const graphemeSegmenter =
    typeof Intl.Segmenter === 'function'
      ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
      : null;

  function segmentCharacters(text) {
    if (!graphemeSegmenter) return Array.from(text);
    return Array.from(graphemeSegmenter.segment(text), ({ segment }) => segment);
  }

  function processLayerCharacters(targetEl, layerName) {
    function processNode(node) {
      if (node.nodeType === Node.TEXT_NODE) {
        const text = node.textContent;
        if (!text || text.trim() === '') return;

        const fragment = document.createDocumentFragment();
        const tokens = text.match(/\S+|\s+/g) || [];

        tokens.forEach(token => {
          if (/^\s+$/.test(token)) {
            const spaceSpan = document.createElement('span');
            spaceSpan.className = 'inline-block whitespace-pre leading-[0.92] align-top';
            spaceSpan.textContent = '\u00a0';
            fragment.appendChild(spaceSpan);
          } else {
            const wordWrapper = document.createElement('span');
            wordWrapper.className = 'inline-block whitespace-nowrap leading-[0.92] align-top';
            const chars = segmentCharacters(token);
            chars.forEach(ch => {
              const charSpan = document.createElement('span');
              charSpan.setAttribute('data-flip-word', layerName);
              charSpan.className = 'char-flip [backface-visibility:hidden] [will-change:transform,opacity]';
              charSpan.textContent = ch;
              wordWrapper.appendChild(charSpan);
            });
            fragment.appendChild(wordWrapper);
          }
        });

        node.parentNode.replaceChild(fragment, node);
      } else if (node.nodeType === Node.ELEMENT_NODE) {
        Array.from(node.childNodes).forEach(processNode);
      }
    }
    processNode(targetEl);
  }

  processLayerCharacters(layer0, 'first');
  processLayerCharacters(layer1, 'second');

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const duration = 400;
  const stagger = 36;
  const resolvedDuration = prefersReducedMotion ? 0 : Math.max(180, duration) / 1000;
  const resolvedStagger = prefersReducedMotion ? 0 : Math.max(0, stagger) / 1000;

  const firstChars = gsap.utils.toArray('[data-flip-word="first"]', container);
  const secondChars = gsap.utils.toArray('[data-flip-word="second"]', container);

  gsap.set(firstChars, {
    rotationX: 0,
    opacity: 1,
    transformOrigin: 'center top',
  });
  gsap.set(secondChars, {
    rotationX: -82,
    opacity: 0,
    transformOrigin: 'center bottom',
  });

  const timeline = gsap.timeline({ paused: true });
  timeline
    .to(firstChars, {
      rotationX: 82,
      opacity: 0,
      duration: resolvedDuration,
      stagger: resolvedStagger,
      ease: 'power2.in',
    })
    .to(
      secondChars,
      {
        rotationX: 0,
        opacity: 1,
        duration: resolvedDuration,
        stagger: resolvedStagger,
        ease: 'power2.out',
      },
      `<${resolvedDuration * 0.62}`,
    );

  let isSwapped = false;
  let isHovered = false;
  let autoTimer = null;
  const REST_INTERVAL = 2800;

  function scheduleNextFlip() {
    clearTimeout(autoTimer);
    if (isHovered) return;
    autoTimer = setTimeout(() => {
      updateSwap(!isSwapped);
    }, REST_INTERVAL);
  }

  function updateSwap(next) {
    if (next === isSwapped) return;
    isSwapped = next;

    if (next) {
      timeline.play();
      layer0.style.pointerEvents = 'none';
      layer1.style.pointerEvents = 'auto';
    } else {
      timeline.reverse();
      layer0.style.pointerEvents = 'auto';
      layer1.style.pointerEvents = 'none';
    }
  }

  timeline.eventCallback('onComplete', scheduleNextFlip);
  timeline.eventCallback('onReverseComplete', scheduleNextFlip);

  container.addEventListener('mouseenter', () => {
    isHovered = true;
    clearTimeout(autoTimer);
    updateSwap(true);
  });

  container.addEventListener('mouseleave', () => {
    isHovered = false;
    updateSwap(false);
  });

  container.addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'mouse') {
      clearTimeout(autoTimer);
      updateSwap(!isSwapped);
    }
  });

  container.addEventListener('click', () => {
    clearTimeout(autoTimer);
    updateSwap(!isSwapped);
  });

  container.addEventListener('focus', () => {
    isHovered = true;
    clearTimeout(autoTimer);
    updateSwap(true);
  });

  container.addEventListener('blur', () => {
    isHovered = false;
    updateSwap(false);
  });

  scheduleNextFlip();
}

// Page Entrance & Capsule Physics Drop Animation
function initPageEntranceAnimation() {
  if (window.__pageEntranceDone) return;
  window.__pageEntranceDone = true;

  const pageWrapper = document.getElementById('pageWrapper');
  const headerEl = document.getElementById('mainHeader');
  const stickerBots = document.getElementById('sticker-bots');
  const stickerLogos = document.getElementById('sticker-logos');
  const stickerWebsites = document.getElementById('sticker-websites');

  if (!pageWrapper || typeof gsap === 'undefined') return;

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    if (stickerBots) stickerBots.classList.remove('capsule-hidden-init');
    if (stickerLogos) stickerLogos.classList.remove('capsule-hidden-init');
    if (stickerWebsites) stickerWebsites.classList.remove('capsule-hidden-init');
    initScrollSplitCard();
    return;
  }

  gsap.set(pageWrapper, {
    x: '100vw',
    opacity: 1
  });
  if (headerEl) {
    gsap.set(headerEl, { x: '100vw' });
  }

  const dropDistance = -(window.innerHeight + 350);
  if (stickerBots) {
    stickerBots.classList.remove('capsule-hidden-init');
    gsap.set(stickerBots, { y: dropDistance, rotation: -36, opacity: 0 });
  }
  if (stickerLogos) {
    stickerLogos.classList.remove('capsule-hidden-init');
    gsap.set(stickerLogos, { y: dropDistance - 50, rotation: 38, opacity: 0 });
  }
  if (stickerWebsites) {
    stickerWebsites.classList.remove('capsule-hidden-init');
    gsap.set(stickerWebsites, { y: dropDistance - 100, rotation: -28, opacity: 0 });
  }

  const entranceTl = gsap.timeline();

  const slideTargets = headerEl ? [pageWrapper, headerEl] : pageWrapper;
  entranceTl.to(slideTargets, {
    x: 0,
    duration: 0.85,
    ease: 'power3.out',
    onComplete: () => {
      gsap.set(pageWrapper, { clearProps: 'transform' });
      if (headerEl) gsap.set(headerEl, { clearProps: 'transform' });
      if (typeof handleNavbarDetach === 'function') handleNavbarDetach();
      initScrollSplitCard();
      if (typeof ScrollTrigger !== 'undefined') ScrollTrigger.refresh();
    }
  });

  if (stickerBots) {
    entranceTl.to(stickerBots, {
      y: 0,
      rotation: -12,
      opacity: 1,
      duration: 0.85,
      ease: 'bounce.out',
      onComplete: () => {
        gsap.set(stickerBots, { clearProps: 'y,opacity' });
        stickerBots.style.transform = 'rotate(-12deg)';
      }
    }, '-=0.18');
  }

  if (stickerLogos) {
    entranceTl.to(stickerLogos, {
      y: 0,
      rotation: 14,
      opacity: 1,
      duration: 0.85,
      ease: 'bounce.out',
      onComplete: () => {
        gsap.set(stickerLogos, { clearProps: 'y,opacity' });
        stickerLogos.style.transform = 'rotate(14deg)';
      }
    }, '-=0.68');
  }

  if (stickerWebsites) {
    entranceTl.to(stickerWebsites, {
      y: 0,
      rotation: -8,
      opacity: 1,
      duration: 0.85,
      ease: 'bounce.out',
      onComplete: () => {
        gsap.set(stickerWebsites, { clearProps: 'y,opacity' });
        stickerWebsites.style.transform = 'rotate(-8deg)';
      }
    }, '-=0.68');
  }
}
