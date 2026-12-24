import { useEffect, useRef, useState } from 'react';

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

let throwVariantCounter = 0;

function findNearestProductImage(sourceEl: HTMLElement): HTMLImageElement | null {
  let cursor: HTMLElement | null = sourceEl;
  for (let depth = 0; depth < 6 && cursor; depth++) {
    if (cursor.tagName === 'HEADER' || cursor.tagName === 'BODY') break;
    const imgs = cursor.querySelectorAll('img');
    for (const img of Array.from(imgs)) {
      if (img.closest('header')) continue;
      const rect = img.getBoundingClientRect();
      if (rect.width >= 32 && rect.height >= 32 && img.complete && img.naturalWidth > 0 && (img.currentSrc || img.src)) {
        return img;
      }
    }
    cursor = cursor.parentElement;
  }
  return null;
}

function spawnSparkBurst(x: number, y: number) {
  const colors = ['#D9F99D', '#7C3AED', '#FDE047', '#5B21B6', '#C084FC'];
  const count = 6;
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() * 0.45 - 0.22);
    const dist = 26 + Math.random() * 24;
    const size = 5 + Math.random() * 4;
    const dot = document.createElement('div');
    dot.style.position = 'fixed';
    dot.style.left = `${x - size / 2}px`;
    dot.style.top = `${y - size / 2}px`;
    dot.style.width = `${size}px`;
    dot.style.height = `${size}px`;
    dot.style.borderRadius = '9999px';
    dot.style.background = colors[i % colors.length];
    dot.style.pointerEvents = 'none';
    dot.style.zIndex = '9998';
    dot.style.boxShadow = `0 0 8px ${colors[i % colors.length]}`;
    document.body.appendChild(dot);

    const anim = dot.animate(
      [
        { transform: 'translate(0px, 0px) scale(1)', opacity: 1 },
        {
          transform: `translate(${Math.cos(angle) * dist}px, ${Math.sin(angle) * dist - 8}px) scale(0)`,
          opacity: 0,
        },
      ],
      {
        duration: 440 + Math.random() * 140,
        easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
        fill: 'forwards',
      },
    );
    anim.onfinish = () => dot.remove();
  }
}

function spawnPlusOneBadge(x: number, y: number) {
  const badge = document.createElement('div');
  badge.textContent = '+1';
  badge.style.position = 'fixed';
  badge.style.left = `${x - 16}px`;
  badge.style.top = `${y - 16}px`;
  badge.style.padding = '2px 8px';
  badge.style.borderRadius = '9999px';
  badge.style.background = '#5B21B6';
  badge.style.color = '#D9F99D';
  badge.style.fontFamily = 'ui-monospace, SFMono-Regular, monospace';
  badge.style.fontSize = '11px';
  badge.style.fontWeight = '900';
  badge.style.letterSpacing = '0.02em';
  badge.style.boxShadow = '0 6px 16px -4px rgba(91, 33, 182, 0.55)';
  badge.style.pointerEvents = 'none';
  badge.style.zIndex = '10000';
  document.body.appendChild(badge);

  const anim = badge.animate(
    [
      { transform: 'translate(0px, 0px) scale(0.6)', opacity: 0 },
      { transform: 'translate(0px, -18px) scale(1.15)', opacity: 1, offset: 0.28 },
      { transform: 'translate(0px, -44px) scale(0.9)', opacity: 0 },
    ],
    {
      duration: 620,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      fill: 'forwards',
    },
  );
  anim.onfinish = () => badge.remove();
}

function spawnBagCatchRipple(targetEl: HTMLElement) {
  const rect = targetEl.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const ring = document.createElement('div');
  ring.style.position = 'fixed';
  ring.style.left = `${cx - 22}px`;
  ring.style.top = `${cy - 22}px`;
  ring.style.width = '44px';
  ring.style.height = '44px';
  ring.style.borderRadius = '9999px';
  ring.style.border = '3px solid #D9F99D';
  ring.style.boxShadow = '0 0 18px rgba(124, 58, 237, 0.55), inset 0 0 10px rgba(217, 249, 157, 0.65)';
  ring.style.pointerEvents = 'none';
  ring.style.zIndex = '9997';
  document.body.appendChild(ring);

  const anim = ring.animate(
    [
      { transform: 'scale(0.65)', opacity: 0.95 },
      { transform: 'scale(2.15)', opacity: 0 },
    ],
    {
      duration: 480,
      easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
      fill: 'forwards',
    },
  );
  anim.onfinish = () => ring.remove();
}

function buildFlyingToken(imgEl: HTMLImageElement | null, size: number): HTMLDivElement {
  const wrap = document.createElement('div');
  wrap.style.position = 'fixed';
  wrap.style.width = `${size}px`;
  wrap.style.height = `${size}px`;
  wrap.style.borderRadius = '16px';
  wrap.style.overflow = 'hidden';
  wrap.style.pointerEvents = 'none';
  wrap.style.zIndex = '9999';
  wrap.style.border = '2.5px solid #D9F99D';
  wrap.style.background = 'linear-gradient(135deg, #5B21B6 0%, #7C3AED 65%, #D9F99D 100%)';
  wrap.style.boxShadow = '0 14px 30px -6px rgba(91, 33, 182, 0.6), 0 0 0 3px rgba(91, 33, 182, 0.16)';
  wrap.style.willChange = 'transform, opacity';

  if (imgEl && (imgEl.currentSrc || imgEl.src)) {
    const thumb = document.createElement('img');
    thumb.src = imgEl.currentSrc || imgEl.src;
    thumb.alt = '';
    thumb.style.width = '100%';
    thumb.style.height = '100%';
    thumb.style.objectFit = 'cover';
    thumb.style.display = 'block';
    wrap.appendChild(thumb);
  } else {
    wrap.style.display = 'flex';
    wrap.style.alignItems = 'center';
    wrap.style.justifyContent = 'center';
    wrap.style.color = '#D9F99D';
    wrap.style.fontFamily = 'ui-monospace, SFMono-Regular, monospace';
    wrap.style.fontWeight = '900';
    wrap.style.fontSize = '14px';
    wrap.textContent = '+1';
  }

  return wrap;
}

/**
 * Throws the actual product photo thumbnail along a varied, playful curved arc
 * into the sticky header Bag icon with sparkles, ghost trail, +1 float, and catch ripple.
 */
export function flyToBag(sourceEl: HTMLElement | null) {
  if (typeof document === 'undefined' || prefersReducedMotion() || !sourceEl) return;
  const targetEl = document.querySelector('[data-kiko-bag-target="true"]') as HTMLElement | null;
  if (!targetEl) return;

  const btnRect = sourceEl.getBoundingClientRect();
  const imgEl = findNearestProductImage(sourceEl);
  const startRect = imgEl ? imgEl.getBoundingClientRect() : btnRect;
  const endRect = targetEl.getBoundingClientRect();

  const btnX = btnRect.left + btnRect.width / 2;
  const btnY = btnRect.top + btnRect.height / 2;

  const startX = imgEl ? startRect.left + startRect.width / 2 : btnX;
  const startY = imgEl ? startRect.top + startRect.height / 2 : btnY;
  const endX = endRect.left + endRect.width / 2;
  const endY = endRect.top + endRect.height / 2;

  const dx = endX - startX;
  const dy = endY - startY;
  const spinDir = dx >= 0 ? 1 : -1;

  // Cycle across 3 distinct playful throw styles so every click feels lively
  const styleIndex = throwVariantCounter % 3;
  throwVariantCounter += 1;

  // Micro launch feedback right at the clicked button
  spawnSparkBurst(btnX, btnY);
  spawnPlusOneBadge(btnX, btnY);

  const tokenSize = 54;
  const baseLeft = startX - tokenSize / 2;
  const baseTop = startY - tokenSize / 2;

  const framesByStyle: Keyframe[][] = [
    // Style 0: High Spin Toss (classic overhead curved arc with a clean full spin)
    [
      { transform: 'translate(0px, 0px) scale(0.9) rotate(0deg)', opacity: 1 },
      { transform: `translate(${dx * 0.08}px, -24px) scale(1.18) rotate(${-14 * spinDir}deg)`, opacity: 1, offset: 0.14 },
      {
        transform: `translate(${dx * 0.52}px, ${Math.min(0, dy) - 155}px) scale(0.96) rotate(${180 * spinDir}deg)`,
        opacity: 0.98,
        offset: 0.52,
      },
      { transform: `translate(${dx}px, ${dy}px) scale(0.24) rotate(${360 * spinDir}deg)`, opacity: 0.55 },
    ],
    // Style 1: 3D Flip Swoop (cards flip sideways while swooping inward)
    [
      { transform: 'perspective(520px) translate(0px, 0px) scale(0.95) rotateY(0deg) rotateZ(0deg)', opacity: 1 },
      {
        transform: `perspective(520px) translate(${dx * 0.18}px, -46px) scale(1.2) rotateY(${95 * spinDir}deg) rotateZ(${-18 * spinDir}deg)`,
        opacity: 1,
        offset: 0.24,
      },
      {
        transform: `perspective(520px) translate(${dx * 0.68}px, ${dy * 0.42 - 115}px) scale(0.84) rotateY(${240 * spinDir}deg) rotateZ(${16 * spinDir}deg)`,
        opacity: 0.95,
        offset: 0.6,
      },
      {
        transform: `perspective(520px) translate(${dx}px, ${dy}px) scale(0.22) rotateY(${360 * spinDir}deg) rotateZ(0deg)`,
        opacity: 0.5,
      },
    ],
    // Style 2: Boomerang Hop (quick sideways kick out, high snap dive straight into bag)
    [
      { transform: 'translate(0px, 0px) scale(0.85) rotate(0deg)', opacity: 1 },
      {
        transform: `translate(${-34 * spinDir}px, -58px) scale(1.16) rotate(${-26 * spinDir}deg)`,
        opacity: 1,
        offset: 0.2,
      },
      {
        transform: `translate(${dx * 0.45}px, ${Math.min(0, dy) - 185}px) scale(0.92) rotate(${24 * spinDir}deg)`,
        opacity: 0.96,
        offset: 0.55,
      },
      {
        transform: `translate(${dx * 0.85}px, ${dy * 0.72 - 30}px) scale(0.55) rotate(${-12 * spinDir}deg)`,
        opacity: 0.85,
        offset: 0.82,
      },
      { transform: `translate(${dx}px, ${dy}px) scale(0.2) rotate(${18 * spinDir}deg)`, opacity: 0.45 },
    ],
  ];

  const duration = styleIndex === 2 ? 760 : 660;
  const keyframes = framesByStyle[styleIndex];

  // Trailing glowing motion dots following the exact same curve
  const trailColors = ['#D9F99D', '#7C3AED', '#FDE047'];
  trailColors.forEach((color, idx) => {
    const size = 14 - idx * 3;
    const dot = document.createElement('div');
    dot.style.position = 'fixed';
    dot.style.left = `${startX - size / 2}px`;
    dot.style.top = `${startY - size / 2}px`;
    dot.style.width = `${size}px`;
    dot.style.height = `${size}px`;
    dot.style.borderRadius = '9999px';
    dot.style.background = color;
    dot.style.boxShadow = `0 0 12px ${color}`;
    dot.style.pointerEvents = 'none';
    dot.style.zIndex = '9998';
    dot.style.opacity = '0';
    document.body.appendChild(dot);

    const trailFrames = keyframes.map((kf, kIdx) => ({
      ...kf,
      opacity: kIdx === keyframes.length - 1 ? 0 : 0.65 - idx * 0.16,
    }));

    const tAnim = dot.animate(trailFrames, {
      duration,
      delay: (idx + 1) * 48,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      fill: 'forwards',
    });
    tAnim.onfinish = () => dot.remove();
  });

  // Main flying product card
  const token = buildFlyingToken(imgEl, tokenSize);
  token.style.left = `${baseLeft}px`;
  token.style.top = `${baseTop}px`;
  document.body.appendChild(token);

  const anim = token.animate(keyframes, {
    duration,
    easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
    fill: 'forwards',
  });

  anim.onfinish = () => {
    token.remove();
    spawnBagCatchRipple(targetEl);
    targetEl.classList.remove('animate-kiko-bag-catch', 'animate-kiko-bounce');
    void targetEl.offsetWidth;
    targetEl.classList.add('animate-kiko-bag-catch');
  };
}

/**
 * Scroll-reveal hook that marks an element visible once it enters the viewport.
 */
export function useScrollReveal<T extends HTMLElement = HTMLDivElement>() {
  const ref = useRef<T | null>(null);
  const [visible, setVisible] = useState(() => prefersReducedMotion());

  useEffect(() => {
    if (visible) return;
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -40px 0px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [visible]);

  return { ref, visible };
}

/**
 * Fires a lightweight purple/lime/gold confetti burst for order confirmations
 * and free-delivery unlock milestones.
 */
export function launchConfettiBurst(originX?: number, originY?: number) {
  if (typeof document === 'undefined' || prefersReducedMotion()) return;
  const cx = originX ?? window.innerWidth / 2;
  const cy = originY ?? window.innerHeight * 0.28;
  const palette = ['#5B21B6', '#7C3AED', '#D9F99D', '#FDE047', '#16A34A', '#C084FC'];
  const pieces = 34;

  for (let i = 0; i < pieces; i++) {
    const el = document.createElement('div');
    const w = 6 + Math.random() * 6;
    const h = i % 3 === 0 ? w : w * 0.55;
    el.style.position = 'fixed';
    el.style.left = `${cx}px`;
    el.style.top = `${cy}px`;
    el.style.width = `${w}px`;
    el.style.height = `${h}px`;
    el.style.borderRadius = i % 4 === 0 ? '9999px' : '2px';
    el.style.background = palette[i % palette.length];
    el.style.pointerEvents = 'none';
    el.style.zIndex = '10000';
    document.body.appendChild(el);

    const spreadAngle = -Math.PI * 0.85 + Math.random() * Math.PI * 0.7;
    const velocity = 140 + Math.random() * 260;
    const driftX = Math.cos(spreadAngle) * velocity + (Math.random() - 0.5) * 90;
    const peakY = Math.sin(spreadAngle) * velocity - 40;
    const endY = peakY + 280 + Math.random() * 140;
    const spin = (Math.random() > 0.5 ? 1 : -1) * (360 + Math.random() * 540);

    const anim = el.animate(
      [
        { transform: 'translate(0px, 0px) rotate(0deg) scale(0.4)', opacity: 1 },
        { transform: `translate(${driftX * 0.65}px, ${peakY}px) rotate(${spin * 0.45}deg) scale(1)`, opacity: 1, offset: 0.36 },
        { transform: `translate(${driftX}px, ${endY}px) rotate(${spin}deg) scale(0.75)`, opacity: 0 },
      ],
      {
        duration: 950 + Math.random() * 520,
        delay: Math.random() * 120,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        fill: 'forwards',
      },
    );
    anim.onfinish = () => el.remove();
  }
}
