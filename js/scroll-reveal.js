document.addEventListener('DOMContentLoaded', () => {
    const elementos = document.querySelectorAll('[data-reveal]');
    if (!elementos.length) return;

    // Respeta la preferencia del sistema si el usuario desactivó animaciones
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) {
        elementos.forEach((el) => el.classList.add('is-revealed'));
        return;
    }

    // Divide un texto en palabras y letras individuales para caer de izquierda a derecha
    const prepararTextoEnLetras = (el) => {
        const textoOriginal = el.textContent.trim().replace(/\s+/g, ' ');
        if (!textoOriginal) return;

        el.setAttribute('aria-label', textoOriginal);
        el.textContent = '';

        const palabras = textoOriginal.split(' ');
        const totalLetras = textoOriginal.replace(/\s/g, '').length;
        const delayBase = Number(el.dataset.revealDelay || 0);

        // Ajusta el ritmo automáticamente según el largo del texto (rápido en párrafos, firme en títulos)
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

            // Espacio real entre palabras para que los saltos de línea funcionen normal
            if (idxPalabra < palabras.length - 1) {
                el.appendChild(document.createTextNode(' '));
            }
        });
    };

    // Prepara cada elemento según su tipo de aparición
    elementos.forEach((el) => {
        const tipo = el.dataset.reveal;

        if (tipo === 'text-drop') {
            prepararTextoEnLetras(el);
        } else if (tipo === 'fade-drop' && el.dataset.revealDelay) {
            el.style.setProperty('--reveal-delay', `${el.dataset.revealDelay}ms`);
        }
    });

    // Observa cuándo entra cada bloque en la zona visible al bajar el scroll
    const observer = new IntersectionObserver(
        (entries) => {
            let indiceTarjeta = 0;

            entries.forEach((entry) => {
                if (!entry.isIntersecting) return;

                const el = entry.target;
                const tipo = el.dataset.reveal;

                if (tipo === 'card-snap') {
                    // Si entran varias tarjetas a la vez (escritorio), encajan en cascada de izquierda a derecha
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

                // Se ejecuta una sola vez por elemento
                observer.unobserve(el);
            });
        },
        {
            threshold: 0.15,
            rootMargin: '0px 0px -10% 0px'
        }
    );

    elementos.forEach((el) => observer.observe(el));
});
