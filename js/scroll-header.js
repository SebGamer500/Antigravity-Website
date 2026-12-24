document.addEventListener('DOMContentLoaded', () => {
    const header = document.getElementById('main-header');
    const heroBanner = document.getElementById('hero-banner');
    const heroSpacer = document.getElementById('hero-spacer');
    const floatingLogo = document.getElementById('floating-logo');
    const logoSlot = document.getElementById('header-logo-slot');
    const comicSvg = document.getElementById('comic-logo');

    if (!header || !heroBanner || !heroSpacer || !floatingLogo || !logoSlot) return;

    const SVG_RATIO = 380 / 1100; // Proporción exacta del viewBox de #comic-logo

    // Suavizado independiente de los Hz del monitor (7 = muy sedoso, 10 = equilibrado, 14 = más pegado)
    const SMOOTH_SPEED = 8;

    const clamp = (val, min, max) => Math.min(Math.max(val, min), max);
    const lerp = (a, b, t) => a + (b - a) * t;
    const smoothstep = (t) => t * t * (3 - 2 * t);
    const easeOutQuad = (t) => 1 - (1 - t) * (1 - t);

    let metrics = {};
    let targetScrollY = 0;
    let smoothScrollY = 0;
    let rafId = null;
    let lastTime = 0;

    const computeMetrics = () => {
        const vw = window.innerWidth;
        const isDesktop = vw >= 1024;
        const isTablet = vw >= 640 && vw < 1024;

        // Altura inicial del carrusel (coincide con las clases h-[...] del HTML)
        const maxHeroH = isDesktop ? 580 : isTablet ? 520 : 460;
        const headerH = header.offsetHeight;

        // Franja visible del carrusel que permanece fija debajo de la banda roja
        const visibleStripH = isDesktop ? 20 : isTablet ? 70 : 54;
        const minHeroH = headerH + visibleStripH;
        const maxCollapse = Math.max(0, maxHeroH - minHeroH);

        // Tamaño del logo grande en el centro del carrusel
        const baseW = Math.min(vw - 32, 820);
        const baseH = baseW * SVG_RATIO;

        // Posición inicial centrada en el carrusel (dejando aire sobre la carta inferior)
        const cardSafeBottom = isDesktop ? 108 : isTablet ? 96 : 84;
        const startX = vw / 2;
        const startY = headerH + (maxHeroH - headerH - cardSafeBottom) / 2;

        // Momento exacto en el que el borde superior de las letras toca la banda roja
        const visualTopOffset = baseH * 0.36;
        const touchScroll = Math.max(16, (startY - visualTopOffset) - (headerH + 6));

        // El recorrido del logo abarca todo el colapso restante del carrusel (sin apurarse)
        const morphDistance = Math.max(240, maxCollapse - touchScroll);
        const morphEnd = touchScroll + morphDistance;

        // Tamaño y posición final dentro de la esquina superior izquierda de la banda roja
        const slotTargetW = vw >= 768 ? 250 : 108;
        const slotTargetGap = vw >= 768 ? 16 : 10;
        const slotRect = logoSlot.getBoundingClientRect();
        const endX = slotRect.left + slotTargetW / 2;
        const endY = slotRect.top + slotRect.height / 2 + 2;
        const endScale = slotTargetW / baseW;

        metrics = {
            maxHeroH,
            minHeroH,
            maxCollapse,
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

        heroSpacer.style.height = `${maxHeroH}px`;
        floatingLogo.style.width = `${baseW}px`;
        floatingLogo.style.height = `${baseH}px`;
    };

    const updateBannerHeight = () => {
        const collapse = clamp(window.scrollY, 0, metrics.maxCollapse);
        const currentH = metrics.maxHeroH - collapse;

        heroBanner.style.height = `${currentH}px`;

        if (collapse >= metrics.maxCollapse - 1) {
            heroBanner.classList.add('shadow-[0_10px_28px_rgba(0,0,0,0.32)]');
        } else {
            heroBanner.classList.remove('shadow-[0_10px_28px_rgba(0,0,0,0.32)]');
        }
    };

    const renderLogoFromScroll = (s) => {
        // Progreso continuo de 0 a 1 a partir del contacto con la banda roja
        const t = clamp((s - metrics.touchScroll) / metrics.morphDistance, 0, 1);

        // Curvas separadas para evitar quiebres bruscos:
        // - Y usa easeOutQuad para continuar la velocidad vertical del scroll sin frenar en seco
        // - X y escala usan smoothstep + potencia exponencial para un encogimiento visual constante
        const easeXY = smoothstep(t);
        const easeY = easeOutQuad(t);

        // El espacio del header se abre al mismo ritmo que llega el logo
        logoSlot.style.width = `${(metrics.slotTargetW * easeXY).toFixed(2)}px`;
        logoSlot.style.marginRight = `${(metrics.slotTargetGap * easeXY).toFixed(2)}px`;

        // Fase 1 (antes de tocar la banda roja): sube suavemente siguiendo el scroll
        // Fase 2 (desde touchScroll hasta morphEnd): se desliza y encoge frame a frame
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

        if (Math.abs(diff) > 0.08) {
            // Amortiguación exponencial independiente de los FPS del monitor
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
        updateBannerHeight();

        // Limitamos el objetivo a morphEnd para que al volver a subir reaccione al instante
        targetScrollY = clamp(window.scrollY, 0, metrics.morphEnd);

        if (!rafId) {
            lastTime = performance.now();
            rafId = requestAnimationFrame(tick);
        }
    };

    // Si el logo está acoplado arriba a la izquierda, un clic regresa suavemente al inicio
    if (comicSvg) {
        comicSvg.addEventListener('click', () => {
            const t = clamp((smoothScrollY - metrics.touchScroll) / metrics.morphDistance, 0, 1);
            if (t > 0.7) {
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }
        });
    }

    // Inicialización limpia sin parpadeo
    computeMetrics();
    targetScrollY = clamp(window.scrollY, 0, metrics.morphEnd);
    smoothScrollY = targetScrollY;
    updateBannerHeight();
    renderLogoFromScroll(smoothScrollY);
    floatingLogo.classList.remove('opacity-0');

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', () => {
        computeMetrics();
        updateBannerHeight();
        targetScrollY = clamp(window.scrollY, 0, metrics.morphEnd);
        smoothScrollY = targetScrollY;
        renderLogoFromScroll(smoothScrollY);
    });
});
