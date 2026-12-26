(() => {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;

    // Volumen maestro discreto (0.0 = silencio, 1.0 = volumen original del archivo)
    const MASTER_VOLUME = 0.35;

    // Rutas de tus archivos reales (puedes usar .mp3 o .wav y repetir archivo si quieres)
    const SOUND_FILES = {
        pick: 'sounds/card-slide.mp3',
        fan: 'sounds/card-fan.mp3',
        flip: 'sounds/card-flip.mp3',
        land: 'sounds/card-land.mp3',
        shimmer: 'sounds/card-shimmer.mp3',
        close: 'sounds/card-close.mp3'
    };

    let ctx = null;
    let isMuted = false;

    // Caché para descargar y decodificar cada archivo una sola vez
    const rawCache = new Map();
    const decodedCache = new Map();

    // Precarga los archivos en memoria en cuanto abre la página (sin gastar audio todavía)
    const preloadRawFile = (url) => {
        if (!url) return Promise.resolve(null);
        if (rawCache.has(url)) return rawCache.get(url);

        const request = fetch(url)
            .then((res) => (res.ok ? res.arrayBuffer() : null))
            .catch(() => null); // Si falta el archivo o no está en servidor local, no lanza error

        rawCache.set(url, request);
        return request;
    };

    // Inicia precarga silenciosa de todos los sonidos únicos configurados
    const uniqueUrls = [...new Set(Object.values(SOUND_FILES))];
    uniqueUrls.forEach(preloadRawFile);

    const ensureContext = () => {
        if (isMuted || !AudioCtx) return null;

        try {
            if (!ctx) ctx = new AudioCtx();
            if (ctx.state === 'suspended') ctx.resume();
            return ctx;
        } catch {
            return null;
        }
    };

    // Decodifica el archivo descargado a un AudioBuffer reutilizable con latencia mínima
    const getDecodedBuffer = (url, audio) => {
        if (decodedCache.has(url)) return decodedCache.get(url);

        const promise = preloadRawFile(url)
            .then((arrayBuffer) => {
                if (!arrayBuffer) return null;
                return audio.decodeAudioData(arrayBuffer.slice(0));
            })
            .catch(() => null);

        decodedCache.set(url, promise);
        return promise;
    };

    // Respaldo simple con HTMLAudio por si algún día abres index.html sin Live Server (file://)
    const playFallbackHtmlAudio = (url, { volume = 1, rate = 1, delay = 0 }) => {
        const trigger = () => {
            try {
                const el = new Audio(url);
                el.volume = Math.min(1, Math.max(0, volume * MASTER_VOLUME));
                el.playbackRate = rate;
                el.play().catch(() => {});
            } catch {
                // Ignora en silencio si el archivo aún no existe
            }
        };

        if (delay > 0) {
            setTimeout(trigger, delay * 1000);
        } else {
            trigger();
        }
    };

    // Reproductor principal con control fino de volumen, tono/velocidad y retardo
    const playSound = (key, { volume = 1, rate = 1, delay = 0 } = {}) => {
        if (isMuted) return;

        const url = SOUND_FILES[key];
        if (!url) return;

        const audio = ensureContext();
        if (!audio) {
            playFallbackHtmlAudio(url, { volume, rate, delay });
            return;
        }

        const requestedAt = audio.currentTime + delay;

        getDecodedBuffer(url, audio).then((buffer) => {
            if (!buffer) {
                // Si fetch falló (ej. protocolo file://), intenta con Audio nativo
                if (window.location.protocol === 'file:') {
                    playFallbackHtmlAudio(url, { volume, rate, delay });
                }
                return;
            }

            const source = audio.createBufferSource();
            source.buffer = buffer;
            source.playbackRate.value = rate;

            const gain = audio.createGain();
            gain.gain.value = Math.min(1, Math.max(0, volume * MASTER_VOLUME));

            source.connect(gain);
            gain.connect(audio.destination);

            const startAt = Math.max(audio.currentTime, requestedAt);
            source.start(startAt);
        });
    };

    window.CardAudio = {
        // Fase A: Carta viajando al centro
        playPick() {
            playSound('pick', { volume: 0.9, rate: 1.0 });
        },

        // Fase B: Cartas apareciendo detrás en abanico
        playFan(extraCards = 2) {
            const count = Math.min(Math.max(extraCards, 1), 5);
            for (let i = 0; i < count; i++) {
                playSound('fan', {
                    volume: 0.75,
                    rate: 0.96 + i * 0.06,
                    delay: i * 0.055
                });
            }
        },

        // Fase C: Giro 3D de cada carta (ligera variación de velocidad para sonar orgánico)
        playFlip(cardIndex = 0, delaySec = 0) {
            const subtlePitch = 0.95 + (cardIndex % 4) * 0.045;
            playSound('flip', {
                volume: 0.95,
                rate: subtlePitch,
                delay: delaySec
            });
        },

                // Paso 2: Caída suave de las cartas en su posición
        playLand() {
            playSound('land', { volume: 0.75, rate: 1.0 });
        },

        // Paso 2: Destello horizontal ligero
        playShimmer() {
            playSound('shimmer', { volume: 0.55, rate: 1.0, delay: 0.04 });
        },


        // Cierre de la baraja
        playClose() {
            playSound('close', { volume: 0.7, rate: 0.92 });
        },

        setMuted(muted) {
            isMuted = Boolean(muted);
        }
    };
})();
