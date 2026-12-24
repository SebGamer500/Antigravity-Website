document.addEventListener('DOMContentLoaded', () => {
    const cardBtn = document.getElementById('mystery-card');
    const cardStage = document.getElementById('mystery-card-stage');
    const cardImg = document.getElementById('mystery-card-img');
    if (!cardBtn || !cardStage || !cardImg) return;

    // Tus 4 dorsos locales disponibles
    const CARD_BACKS = [
        { src: 'img/cartas/pokemoncard.png', alt: 'Carta coleccionable estilo Pokémon' },
        { src: 'img/cartas/dbcard.jpg', alt: 'Carta coleccionable estilo Dragon Ball' },
        { src: 'img/cartas/yugiohcard.jpg', alt: 'Carta coleccionable estilo Yu-Gi-Oh' },
        { src: 'img/cartas/lolcard.png', alt: 'Carta coleccionable estilo LoL' }
    ];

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

    // Respaldo visual por si falta alguna imagen
    cardImg.addEventListener('error', () => {
        console.warn(`No se encontró la imagen: ${cartaElegida.src}. Verifica el nombre en js/mystery-card.js`);
        cardImg.src =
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
    });

    // === EFECTO DE INSPECCIÓN 3D SEGÚN POSICIÓN DEL MOUSE ===
    const MAX_TILT_DEG = 18; // Grados máximos de inclinación (ajusta entre 12 y 24 a tu gusto)

    const actualizarInclinacion = (event) => {
        const rect = cardBtn.getBoundingClientRect();

        // Posición normalizada del cursor respecto al centro de la carta (-1 a 1)
        const relX = (event.clientX - rect.left) / rect.width;
        const relY = (event.clientY - rect.top) / rect.height;
        const normX = (relX - 0.5) * 2;
        const normY = (relY - 0.5) * 2;

        // Inclina la carta hacia donde apunta el cursor
        const rotateY = normX * MAX_TILT_DEG;
        const rotateX = -normY * MAX_TILT_DEG;

        cardStage.style.transform = `translateY(-8px) scale(1.04) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg)`;

        // Actualiza la posición del reflejo especular
        cardBtn.style.setProperty('--glare-x', `${(relX * 100).toFixed(1)}%`);
        cardBtn.style.setProperty('--glare-y', `${(relY * 100).toFixed(1)}%`);
    };

    cardBtn.addEventListener('mouseenter', (event) => {
        cardBtn.classList.add('is-tilting');
        actualizarInclinacion(event);
    });

    cardBtn.addEventListener('mousemove', actualizarInclinacion);

    cardBtn.addEventListener('mouseleave', () => {
        cardBtn.classList.remove('is-tilting');
        cardStage.style.transform = 'translateY(0px) scale(1) rotateX(0deg) rotateY(0deg)';
    });

    // Preparado para la acción al dar clic (siguiente paso)
    cardBtn.addEventListener('click', () => {
        console.log('Carta accionada:', cartaElegida.src);
    });
});
