document.addEventListener('DOMContentLoaded', () => {
    const header = document.getElementById('main-header');
    const heroBanner = document.getElementById('hero-banner');
    const heroSpacer = document.getElementById('hero-spacer');
    const floatingLogo = document.getElementById('floating-logo');
    const logoSlot = document.getElementById('header-logo-slot');
    const comicSvg = document.getElementById('comic-logo');
    const carouselTrack = document.getElementById('carousel-track');

    if (!header || !heroBanner || !heroSpacer || !floatingLogo || !logoSlot) return;

    const SVG_RATIO = 380 / 1100;
    const SMOOTH_SPEED = 9;

    const clamp = (val, min, max) => Math.min(Math.max(val, min), max);
    const lerp = (a, b, t) => a + (b - a) * t;
    const smoothstep = (t) => t * t * (3 - 2 * t);
    const easeOutQuad = (t) => 1 - (1 - t) * (1 - t);

    let metrics = {};
    let targetScrollY = 0;
    let smoothScrollY = 0;
    let rafId = null;
    let lastTime = 0;
    let isSlotOpen = false;
    let isBannerDocked = false;
    let isBannerHidden = false;
    let lastViewportWidth = window.innerWidth;

    const computeMetrics = () => {
        const vw = window.innerWidth;
        const isDesktop = vw >= 1024;
        const isTablet = vw >= 640 && vw < 1024;
        const isMobileHeader = vw < 768;

        const maxHeroH = isDesktop ? 580 : isTablet ? 520 : 460;
        const headerH = header.offsetHeight;

        // En móvil (< 768px) el carrusel se oculta por completo (0px); en tablet/escritorio conserva su franja
        const visibleStripH = isMobileHeader ? 0 : isDesktop ? 20 : 70;
        const minHeroH = headerH + visibleStripH;
        const maxCollapse = Math.max(0, maxHeroH - minHeroH);

        // Si en móvil no queda franja, deja que suba toda su altura para salir del todo de la vista
        const maxBannerShift = visibleStripH === 0 ? maxHeroH : maxCollapse;

        const baseW = Math.min(vw - 32, 820);
        const baseH = baseW * SVG_RATIO;

        const cardSafeBottom = isDesktop ? 108 : isTablet ? 96 : 84;
        const startX = vw / 2;
        const startY = headerH + (maxHeroH - headerH - cardSafeBottom) / 2;

        const visualTopOffset = baseH * 0.36;
        const touchScroll = Math.max(16, (startY - visualTopOffset) - (headerH + 6));

        const morphDistance = Math.max(240, maxCollapse - touchScroll);
        const morphEnd = touchScroll + morphDistance;

        const slotTargetW = vw >= 768 ? 250 : 108;
        const slotTargetGap = vw >= 768 ? 16 : 10;
        const slotRect = logoSlot.getBoundingClientRect();
        const endX = slotRect.left + slotTargetW / 2;
        const endY = slotRect.top + slotRect.height / 2 + 2;
        const endScale = slotTargetW / baseW;

        metrics = {
            maxHeroH,
            minHeroH,
            visibleStripH,
            maxCollapse,
            maxBannerShift,
            baseW,
            baseH,
            startX,
            startY,
            touchScroll,
            morphDistance,
            morphEnd,
            slotTargetW,
            slotTargetGap,
            endX,
            endY,
            endScale
        };

        heroBanner.style.height = `${maxHeroH}px`;
        heroSpacer.style.height = `${maxHeroH}px`;
        floatingLogo.style.width = `${baseW}px`;
        floatingLogo.style.height = `${baseH}px`;

        if (isSlotOpen) {
            logoSlot.style.width = `${slotTargetW}px`;
            logoSlot.style.marginRight = `${slotTargetGap}px`;
        }
    };

    const updateBannerPosition = () => {
        const shift = clamp(window.scrollY, 0, metrics.maxBannerShift);
        heroBanner.style.transform = `translate3d(0, -${shift.toFixed(1)}px, 0)`;

        // Cuando en móvil ya desapareció por completo arriba, se oculta y pausa para ahorrar GPU
        const isFullyHidden = metrics.visibleStripH === 0 && shift >= metrics.maxBannerShift - 1;
        if (isFullyHidden !== isBannerHidden) {
            isBannerHidden = isFullyHidden;
            heroBanner.style.visibility = isFullyHidden ? 'hidden' : 'visible';
            if (carouselTrack) {
                carouselTrack.style.animationPlayState = isFullyHidden ? 'paused' : 'running';
            }
        }

        // La sombra extra solo aplica cuando sí queda una franja visible (tablet/escritorio)
        const dockedNow = metrics.visibleStripH > 0 && shift >= metrics.maxCollapse - 1;
        if (dockedNow !== isBannerDocked) {
            isBannerDocked = dockedNow;
            heroBanner.classList.toggle('shadow-[0_10px_28px_rgba(0,0,0,0.32)]', dockedNow);
        }
    };

    const renderLogoFromScroll = (s) => {
        const t = clamp((s - metrics.touchScroll) / metrics.morphDistance, 0, 1);

        const easeXY = smoothstep(t);
        const easeY = easeOutQuad(t);

        const shouldOpenSlot = t > 0.12;
        if (shouldOpenSlot !== isSlotOpen) {
            isSlotOpen = shouldOpenSlot;
            logoSlot.style.width = shouldOpenSlot ? `${metrics.slotTargetW}px` : '0px';
            logoSlot.style.marginRight = shouldOpenSlot ? `${metrics.slotTargetGap}px` : '0px';
        }

        const freeY = metrics.startY - Math.min(s, metrics.touchScroll);
        const curX = lerp(metrics.startX, metrics.endX, easeXY);
        const curY = lerp(freeY, metrics.endY, easeY);
        const curScale = Math.pow(metrics.endScale, easeXY);

        const tx = curX - metrics.baseW / 2;
        const ty = curY - metrics.baseH / 2;

        floatingLogo.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${curScale.toFixed(4)})`;
        floatingLogo.classList.toggle('is-docked', t > 0.7);
    };

    const tick = (now) => {
        const dt = Math.min((now - lastTime) / 1000, 0.05);
        lastTime = now;

        const diff = targetScrollY - smoothScrollY;

        if (Math.abs(diff) > 0.12) {
            const alpha = 1 - Math.exp(-SMOOTH_SPEED * dt);
            smoothScrollY += diff * alpha;
            renderLogoFromScroll(smoothScrollY);
            rafId = requestAnimationFrame(tick);
        } else {
            smoothScrollY = targetScrollY;
            renderLogoFromScroll(smoothScrollY);
            rafId = null;
        }
    };

    const onScroll = () => {
        updateBannerPosition();
        targetScrollY = clamp(window.scrollY, 0, metrics.morphEnd);

        if (!rafId) {
            lastTime = performance.now();
            rafId = requestAnimationFrame(tick);
        }
    };

    if (comicSvg) {
        comicSvg.addEventListener('click', () => {
            const t = clamp((smoothScrollY - metrics.touchScroll) / metrics.morphDistance, 0, 1);
            if (t > 0.7) {
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }
        });
    }

    computeMetrics();
    targetScrollY = clamp(window.scrollY, 0, metrics.morphEnd);
    smoothScrollY = targetScrollY;
    updateBannerPosition();
    renderLogoFromScroll(smoothScrollY);
    floatingLogo.classList.remove('opacity-0');

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', () => {
        if (Math.abs(window.innerWidth - lastViewportWidth) <= 2) return;
        lastViewportWidth = window.innerWidth;

        computeMetrics();
        updateBannerPosition();
        targetScrollY = clamp(window.scrollY, 0, metrics.morphEnd);
        smoothScrollY = targetScrollY;
        renderLogoFromScroll(smoothScrollY);
    });
});
