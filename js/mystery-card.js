document.addEventListener('DOMContentLoaded', () => {
    const cardBtn = document.getElementById('mystery-card');
    const cardStage = document.getElementById('mystery-card-stage');
    const cardImg = document.getElementById('mystery-card-img');

    const overlay = document.getElementById('card-deck-overlay');
    const deckStage = document.getElementById('card-deck-stage');
    const closeBtn = document.getElementById('card-deck-close');
    const carouselTrack = document.getElementById('carousel-track');

    if (!cardBtn || !cardStage || !cardImg) return;

    // 1. Dorsos locales disponibles (para la carta inicial y las que aparecen detrás)
    const CARD_BACKS = [
        { src: 'img/cartas/pokemoncard.png', alt: 'Carta coleccionable estilo Pokémon' },
        { src: 'img/cartas/dbcard.jpg', alt: 'Carta coleccionable estilo Dragon Ball' },
        { src: 'img/cartas/yugiohcard.jpg', alt: 'Carta coleccionable estilo Yu-Gi-Oh' },
        { src: 'img/cartas/lolcard.png', alt: 'Carta coleccionable estilo LoL' }
    ];

    // 2. Categorías (agrega más objetos aquí en el futuro y la baraja se reacomoda sola)
    const CATEGORIES = [
        { id: 'funkos', label: 'Funkos', href: '#catalogo-funkos' },
        { id: 'comics', label: 'Comics', href: '#catalogo-comics' },
        { id: 'juegos', label: 'Juegos', href: '#catalogo-juegos' }
    ];

    // Respaldo SVG por si falta alguna imagen local
    const FALLBACK_BACK_SVG =
        'data:image/svg+xml;utf8,' +
        encodeURIComponent(`
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 250 350">
                <defs>
                    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stop-color="#1e293b"/>
                        <stop offset="100%" stop-color="#0f172a"/>
                    </linearGradient>
                </defs>
                <rect width="250" height="350" rx="16" fill="url(#bg)"/>
                <rect x="14" y="14" width="222" height="322" rx="10" fill="none" stroke="#94a3b8" stroke-width="2" stroke-dasharray="6 4"/>
                <text x="125" y="190" text-anchor="middle" fill="#cbd5e1" font-family="sans-serif" font-size="64" font-weight="bold">?</text>
            </svg>
        `);

    // Selecciona una carta aleatoria evitando repetir la misma al recargar
    const elegirCartaAleatoria = (lista) => {
        if (lista.length === 1) return lista[0];

        const ultimoIndice = Number(sessionStorage.getItem('ag_last_card_index'));
        let nuevoIndice;

        do {
            nuevoIndice = Math.floor(Math.random() * lista.length);
        } while (nuevoIndice === ultimoIndice);

        sessionStorage.setItem('ag_last_card_index', String(nuevoIndice));
        return lista[nuevoIndice];
    };

    const cartaElegida = elegirCartaAleatoria(CARD_BACKS);
    cardImg.src = cartaElegida.src;
    cardImg.alt = cartaElegida.alt;
    cardImg.addEventListener('error', () => {
        cardImg.src = FALLBACK_BACK_SVG;
    });

    // === EFECTO DE INSPECCIÓN 3D EN REPOSO ===
    const MAX_TILT_DEG = 18;

    const actualizarInclinacion = (event) => {
        if (cardBtn.dataset.state !== 'idle') return;

        const rect = cardBtn.getBoundingClientRect();
        const relX = (event.clientX - rect.left) / rect.width;
        const relY = (event.clientY - rect.top) / rect.height;
        const normX = (relX - 0.5) * 2;
        const normY = (relY - 0.5) * 2;

        const rotateY = normX * MAX_TILT_DEG;
        const rotateX = -normY * MAX_TILT_DEG;

        cardStage.style.transform = `translateY(-8px) scale(1.04) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg)`;
        cardBtn.style.setProperty('--glare-x', `${(relX * 100).toFixed(1)}%`);
        cardBtn.style.setProperty('--glare-y', `${(relY * 100).toFixed(1)}%`);
    };

    cardBtn.addEventListener('mouseenter', (event) => {
        if (cardBtn.dataset.state !== 'idle') return;
        cardBtn.classList.add('is-tilting');
        actualizarInclinacion(event);
    });

    cardBtn.addEventListener('mousemove', actualizarInclinacion);

    cardBtn.addEventListener('mouseleave', () => {
        cardBtn.classList.remove('is-tilting');
        cardStage.style.transform = 'translateY(0px) scale(1) rotateX(0deg) rotateY(0deg)';
    });

    // === SECUENCIA COMPLETA DE BARAJA, DESPLIEGUE, GIRO, REBOTE Y DESTELLO ===
    if (!overlay || !deckStage) return;

    let isOpen = false;
    let timers = [];
    let activeCards = [];

    const clearTimers = () => {
        timers.forEach((id) => clearTimeout(id));
        timers = [];
    };

    const schedule = (fn, delay) => {
        const id = setTimeout(fn, delay);
        timers.push(id);
    };

    // Mezcla un arreglo sin alterar el original (Fisher-Yates)
    const shuffle = (arr) => {
        const copy = [...arr];
        for (let i = copy.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [copy[i], copy[j]] = [copy[j], copy[i]];
        }
        return copy;
    };

    // Asigna el dorso clickeado a la carta principal y dorsos aleatorios al resto
    const assignRandomBacks = (total, centerIndex) => {
        const othersPool = shuffle(CARD_BACKS.filter((b) => b.src !== cartaElegida.src));
        let poolIdx = 0;

        return Array.from({ length: total }, (_, idx) => {
            if (idx === centerIndex) return cartaElegida;
            if (othersPool.length === 0) return cartaElegida;

            const chosen = othersPool[poolIdx % othersPool.length];
            poolIdx++;
            return chosen;
        });
    };

    // Calcula tamaños, ángulos de baraja curva y posiciones finales para cualquier cantidad N de categorías
    const computeDeckLayout = (total) => {
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const isMobile = vw < 640;

        const maxCols = isMobile ? Math.min(total, 3) : Math.min(total, 5);
        const rows = Math.ceil(total / maxCols);
        const gapX = isMobile ? 12 : 28;
        const gapY = isMobile ? 16 : 24;
        const paddingX = isMobile ? 28 : 80;

        const maxWByViewport = (vw - paddingX - gapX * (maxCols - 1)) / maxCols;
        const maxWByHeight = ((vh - 160 - gapY * (rows - 1)) / rows) * (5 / 7);
        const cardW = Math.max(94, Math.min(220, maxWByViewport, maxWByHeight));
        const cardH = cardW * (7 / 5);

        const mid = (total - 1) / 2;
        const maxOffset = Math.max(mid, 1);

        // Para 3 cartas da exactamente ±15°; con más categorías se comprime suavemente hasta ±32°
        const angleStep = Math.min(15, 32 / maxOffset);
        const fanShiftX = Math.min(cardW * 0.22, 46 / maxOffset);
        const fanDropY = Math.min(12, 24 / (maxOffset * maxOffset));

        const slots = Array.from({ length: total }, (_, idx) => {
            const offset = idx - mid;

            // Posición en abanico curvo (baraja)
            const fanX = offset * fanShiftX;
            const fanY = offset * offset * fanDropY;
            const fanRot = offset * angleStep;

            // Posición final distribuida (izquierda, centro, derecha... o multi-fila)
            const row = Math.floor(idx / maxCols);
            const itemsInRow = row === rows - 1 ? total - row * maxCols : maxCols;
            const colInRow = idx - row * maxCols;
            const colOffset = colInRow - (itemsInRow - 1) / 2;
            const rowOffset = row - (rows - 1) / 2;

            const finalX = colOffset * (cardW + gapX);
            const finalY = rowOffset * (cardH + gapY);

            return { fanX, fanY, fanRot, finalX, finalY, offset, colInRow, row };
        });

        return { cardW, cardH, slots };
    };

    const setCardTransform = (el, { x = 0, y = 0, rot = 0, scale = 1 }) => {
        el.style.transform = `translate3d(calc(-50% + ${x.toFixed(1)}px), calc(-50% + ${y.toFixed(1)}px), 0) rotate(${rot.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
    };

    // Crea el nodo DOM de cada carta (dorso aleatorio + frente con categoría + capa de destello)
    const createDeckCard = (category, backData, size, zIndex) => {
        const slot = document.createElement('div');
        slot.className = 'deck-card-slot pointer-events-auto';
        slot.style.width = `${size.cardW}px`;
        slot.style.height = `${size.cardH}px`;
        slot.style.zIndex = String(zIndex);

        slot.innerHTML = `
            <div class="deck-card-bounce">
                <div class="deck-card-flipper">
                    <!-- Dorso aleatorio -->
                    <div class="deck-card-face is-back p-[3px] bg-gradient-to-br from-slate-300 via-slate-200 to-slate-400 shadow-[0_22px_40px_rgba(0,0,0,0.55)]">
                        <div class="w-full h-full rounded-[17px] overflow-hidden bg-[#151213]">
                            <img
                                src="${backData.src}"
                                alt="${backData.alt}"
                                class="w-full h-full object-cover select-none"
                                draggable="false"
                            />
                        </div>
                    </div>

                    <!-- Frente temporal con la categoría -->
                    <a
                        href="${category.href}"
                        class="deck-card-face is-front group p-[3px] bg-gradient-to-br from-[#FFE45E] via-[#FF9B15] to-[#B51621] shadow-[0_22px_45px_rgba(0,0,0,0.6)] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#FFE45E]"
                    >
                        <div class="relative w-full h-full rounded-[17px] bg-gradient-to-b from-[#1E191B] to-[#120F10] flex flex-col items-center justify-center p-4 text-center overflow-hidden">
                            <span class="text-[10px] sm:text-xs font-extrabold uppercase tracking-[0.22em] text-[#FF9B15] mb-2">
                                Categoría
                            </span>
                            <span class="text-lg sm:text-2xl font-extrabold text-white tracking-tight group-hover:text-[#FFE45E] transition-colors">
                                ${category.label}
                            </span>
                            <span class="mt-4 w-8 h-[2px] rounded-full bg-[#B51621] group-hover:w-14 group-hover:bg-[#FFE45E] transition-all duration-300"></span>
                        </div>
                        <span class="deck-card-shimmer" aria-hidden="true"></span>
                    </a>
                </div>
            </div>
        `;

        const imgEl = slot.querySelector('img');
        if (imgEl) {
            imgEl.addEventListener('error', () => {
                imgEl.src = FALLBACK_BACK_SVG;
            });
        }

        return slot;
    };

    const openDeck = () => {
        if (isOpen) return;
        isOpen = true;
        clearTimers();

        // Guarda las coordenadas exactas donde estaba tu carta antes de abrir
        const startRect = cardBtn.getBoundingClientRect();
        const startCenterX = startRect.left + startRect.width / 2;
        const startCenterY = startRect.top + startRect.height / 2;
        const startDx = startCenterX - window.innerWidth / 2;
        const startDy = startCenterY - window.innerHeight / 2;

        // Apaga el brillo idle y oculta la carta fija de la portada
        cardBtn.dataset.state = 'open';
        cardBtn.classList.remove('is-tilting');
        cardStage.style.transform = 'translateY(0px) scale(1) rotateX(0deg) rotateY(0deg)';
        cardBtn.style.opacity = '0';
        cardBtn.style.pointerEvents = 'none';

        const total = CATEGORIES.length;
        const centerIndex = Math.floor(total / 2);
        const layout = computeDeckLayout(total);
        const backs = assignRandomBacks(total, centerIndex);
        const startScale = startRect.width / layout.cardW;

        deckStage.innerHTML = '';
        activeCards = [];

        CATEGORIES.forEach((category, idx) => {
            const isMain = idx === centerIndex;
            const zIndex = isMain ? 30 : 20 - Math.abs(idx - centerIndex);
            const el = createDeckCard(category, backs[idx], layout, zIndex);

            if (isMain) {
                setCardTransform(el, { x: startDx, y: startDy, rot: 0, scale: startScale });
                el.style.opacity = '1';
            } else {
                setCardTransform(el, { x: 0, y: 0, rot: 0, scale: 0.92 });
                el.style.opacity = '0';
            }

            deckStage.appendChild(el);
            activeCards.push({ el, idx, isMain });
        });

        document.body.classList.add('overflow-hidden');
        carouselTrack?.classList.add('is-paused');
        overlay.classList.add('is-open');
        overlay.setAttribute('aria-hidden', 'false');

        // Doble rAF: garantiza que el navegador móvil pinte el estado inicial antes de animar
        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                if (!isOpen) return;

                // FASE A (0ms): La carta clickeada viaja al centro
                const mainCard = activeCards[centerIndex].el;
                mainCard.classList.add('phase-gather');
                setCardTransform(mainCard, { x: 0, y: 0, rot: 0, scale: 1 });
                window.CardAudio?.playPick();

                // FASE B (250ms): Aparecen las demás cartas detrás en abanico curvo (±15°)
                schedule(() => {
                    window.CardAudio?.playFan(total - 1);
                    activeCards.forEach(({ el, idx }) => {
                        const slot = layout.slots[idx];
                        el.classList.add('phase-gather');
                        el.style.opacity = '1';
                        setCardTransform(el, { x: slot.fanX, y: slot.fanY, rot: slot.fanRot, scale: 1 });
                    });
                }, 250);

                // FASE C (600ms): Se abren hacia los lados, suben (.is-lifted) y se giran
                schedule(() => {
                    activeCards.forEach(({ el, idx }) => {
                        const slot = layout.slots[idx];
                        el.classList.remove('phase-gather');
                        el.classList.add('phase-spread', 'is-lifted');

                        setCardTransform(el, { x: slot.finalX, y: slot.finalY, rot: 0, scale: 1 });

                        const flipDelay = idx === centerIndex ? 35 : 55;
                        schedule(() => {
                            el.classList.add('is-flipped');
                            window.CardAudio?.playFlip(idx, idx * 0.025);
                        }, flipDelay);
                    });
                }, 600);

                // FASE D (1100ms): Caen directo con rebote y destello rápido después
                schedule(() => {
                    activeCards.forEach(({ el }) => {
                        el.classList.remove('is-lifted');
                        el.classList.add('is-settling');
                    });

                    schedule(() => {
                        window.CardAudio?.playLand();
                    }, 190);

                    schedule(() => {
                        window.CardAudio?.playShimmer();

                        activeCards.forEach(({ el, idx }) => {
                            const slot = layout.slots[idx];
                            const shimmerDelay = slot.colInRow * 75 + slot.row * 90;
                            el.style.setProperty('--shimmer-delay', `${shimmerDelay}ms`);
                            el.classList.add('is-shimmering');
                        });
                    }, 360);

                    schedule(() => {
                        activeCards.forEach(({ el }) => {
                            el.classList.remove('is-settling');
                            el.classList.add('is-ready');
                        });
                    }, 480);
                }, 1100);
            });
        });
    };

    const closeDeck = () => {
        if (!isOpen) return;
        isOpen = false;
        clearTimers();
        window.CardAudio?.playClose();

        overlay.classList.remove('is-open');
        overlay.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('overflow-hidden');
        carouselTrack?.classList.remove('is-paused');


        cardBtn.style.opacity = '1';
        cardBtn.style.pointerEvents = '';
        cardBtn.dataset.state = 'idle';

        schedule(() => {
            if (!isOpen) {
                deckStage.innerHTML = '';
                activeCards = [];
            }
        }, 360);
    };

    cardBtn.addEventListener('click', openDeck);

    if (closeBtn) {
        closeBtn.addEventListener('click', closeDeck);
    }

    overlay.addEventListener('click', (event) => {
        if (event.target === overlay || event.target === deckStage) {
            closeDeck();
        }
    });

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && isOpen) {
            closeDeck();
        }
    });

    window.addEventListener('resize', () => {
        if (!isOpen || !activeCards.length) return;
        const layout = computeDeckLayout(CATEGORIES.length);
        activeCards.forEach(({ el, idx }) => {
            const slot = layout.slots[idx];
            el.style.width = `${layout.cardW}px`;
            el.style.height = `${layout.cardH}px`;
            setCardTransform(el, { x: slot.finalX, y: slot.finalY, rot: 0, scale: 1 });
        });
    });
});
