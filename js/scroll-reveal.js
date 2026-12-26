document.addEventListener('DOMContentLoaded', () => {
    const elementos = document.querySelectorAll('[data-reveal]');
    if (!elementos.length) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) {
        elementos.forEach((el) => el.classList.add('is-revealed'));
        return;
    }

    const isMobile = window.innerWidth < 768;

    const prepararTextoAnimado = (el) => {
        const textoOriginal = el.textContent.trim().replace(/\s+/g, ' ');
        if (!textoOriginal) return;

        el.setAttribute('aria-label', textoOriginal);
        el.textContent = '';

        const palabras = textoOriginal.split(' ');
        const delayBase = Number(el.dataset.revealDelay || 0);

        // En celular anima palabra por palabra (80% menos nodos DOM, misma caída fluida)
        if (isMobile) {
            const pasoPalabraMs = Math.min(55, Math.max(26, Math.round(420 / Math.max(palabras.length, 1))));

            palabras.forEach((palabra, idxPalabra) => {
                const spanPalabra = document.createElement('span');
                spanPalabra.className = 'reveal-char';
                spanPalabra.setAttribute('aria-hidden', 'true');
                spanPalabra.textContent = palabra;
                spanPalabra.style.setProperty('--char-delay', `${delayBase + idxPalabra * pasoPalabraMs}ms`);
                el.appendChild(spanPalabra);

                if (idxPalabra < palabras.length - 1) {
                    el.appendChild(document.createTextNode(' '));
                }
            });
            return;
        }

        // En escritorio mantiene tu caída letra por letra
        const totalLetras = textoOriginal.replace(/\s/g, '').length;
        const pasoMs = Math.min(26, Math.max(10, Math.round(760 / Math.max(totalLetras, 1))));
        let indiceLetra = 0;

        palabras.forEach((palabra, idxPalabra) => {
            const spanPalabra = document.createElement('span');
            spanPalabra.className = 'reveal-word';
            spanPalabra.setAttribute('aria-hidden', 'true');

            [...palabra].forEach((caracter) => {
                const spanLetra = document.createElement('span');
                spanLetra.className = 'reveal-char';
                spanLetra.textContent = caracter;
                spanLetra.style.setProperty('--char-delay', `${delayBase + indiceLetra * pasoMs}ms`);
                spanPalabra.appendChild(spanLetra);
                indiceLetra++;
            });

            el.appendChild(spanPalabra);

            if (idxPalabra < palabras.length - 1) {
                el.appendChild(document.createTextNode(' '));
            }
        });
    };

    elementos.forEach((el) => {
        const tipo = el.dataset.reveal;

        if (tipo === 'text-drop') {
            prepararTextoAnimado(el);
        } else if (tipo === 'fade-drop' && el.dataset.revealDelay) {
            el.style.setProperty('--reveal-delay', `${el.dataset.revealDelay}ms`);
        }
    });

    const observer = new IntersectionObserver(
        (entries) => {
            let indiceTarjeta = 0;

            entries.forEach((entry) => {
                if (!entry.isIntersecting) return;

                const el = entry.target;
                const tipo = el.dataset.reveal;

                if (tipo === 'card-snap') {
                    const delay = indiceTarjeta * 140;
                    indiceTarjeta++;

                    el.style.setProperty('--reveal-delay', `${delay}ms`);
                    el.classList.add('is-revealing');

                    el.addEventListener(
                        'animationend',
                        (event) => {
                            if (event.animationName !== 'card-snap-in') return;
                            el.classList.remove('is-revealing');
                            el.classList.add('is-revealed');
                        },
                        { once: true }
                    );
                } else {
                    el.classList.add('is-revealed');
                }

                observer.unobserve(el);
            });
        },
        {
            threshold: 0.12,
            rootMargin: '0px 0px -8% 0px'
        }
    );

    elementos.forEach((el) => observer.observe(el));
});
