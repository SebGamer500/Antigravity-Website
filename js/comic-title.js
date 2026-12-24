document.addEventListener('DOMContentLoaded', () => {
    const svg = document.getElementById('comic-logo');
    const layer = document.getElementById('comic-logo-layer');
    if (!svg || !layer) return;

    const SVG_NS = 'http://www.w3.org/2000/svg';

    const createSvgEl = (tag, attrs = {}) => {
        const el = document.createElementNS(SVG_NS, tag);
        for (const [key, value] of Object.entries(attrs)) {
            el.setAttribute(key, value);
        }
        return el;
    };

    // Calcula puntos y ángulo de inclinación a lo largo de una curva cuadrática
    const sampleBezier = (p0, p1, p2, steps = 300) => {
        const points = [];
        let dist = 0;

        for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const mt = 1 - t;

            const x = mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x;
            const y = mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y;

            const dx = 2 * mt * (p1.x - p0.x) + 2 * t * (p2.x - p1.x);
            const dy = 2 * mt * (p1.y - p0.y) + 2 * t * (p2.y - p1.y);
            const angle = Math.atan2(dy, dx) * (180 / Math.PI);

            if (i > 0) {
                const prev = points[i - 1];
                dist += Math.hypot(x - prev.x, y - prev.y);
            }

            points.push({ x, y, angle, dist });
        }

        return points;
    };

    const pointAtDistance = (samples, targetDist) => {
        for (let i = 0; i < samples.length; i++) {
            if (samples[i].dist >= targetDist) return samples[i];
        }
        return samples[samples.length - 1];
    };

    // Construye una palabra letra por letra siguiendo su curva y estilo
    const renderArcWord = (config) => {
        const { text, sizes, fontFamily, fontWeight, letterGap, curve, style } = config;
        const chars = [...text];
        const samples = sampleBezier(curve.p0, curve.p1, curve.p2);
        const totalCurveLength = samples[samples.length - 1].dist;

        // Medimos el ancho real de cada letra con la fuente ya cargada
        const ruler = createSvgEl('text', {
            'font-family': fontFamily,
            'font-weight': fontWeight,
            visibility: 'hidden'
        });
        svg.appendChild(ruler);

        const widths = chars.map((ch, idx) => {
            const size = Array.isArray(sizes) ? sizes[idx] : sizes;
            ruler.setAttribute('font-size', size);
            ruler.textContent = ch;
            return ruler.getComputedTextLength();
        });
        ruler.remove();

        let gap = letterGap;
        const sumWidths = widths.reduce((acc, w) => acc + w, 0);
        let totalTextWidth = sumWidths + gap * (chars.length - 1);

        // Ajuste de seguridad para que nunca se salga de la curva
        if (totalTextWidth > totalCurveLength - 40) {
            gap = Math.max(2, (totalCurveLength - 40 - sumWidths) / (chars.length - 1));
            totalTextWidth = sumWidths + gap * (chars.length - 1);
        }

        let cursor = (totalCurveLength - totalTextWidth) / 2;

        chars.forEach((ch, idx) => {
            const size = Array.isArray(sizes) ? sizes[idx] : sizes;
            const width = widths[idx];
            const pt = pointAtDistance(samples, cursor + width / 2);

            // Grupo externo fijo: mantiene la posición exacta en el arco
            const outerGroup = createSvgEl('g', {
                class: 'comic-letter',
                transform: `translate(${pt.x.toFixed(1)}, ${pt.y.toFixed(1)}) rotate(${pt.angle.toFixed(2)})`
            });

            // Zona invisible fija que evita parpadeos al levantarse la letra
            outerGroup.appendChild(createSvgEl('rect', {
                x: (-width / 2 - 4).toFixed(1),
                y: (-size * 0.95).toFixed(1),
                width: (width + 8).toFixed(1),
                height: (size * 1.1).toFixed(1),
                fill: 'transparent'
            }));

            // Grupo interno animado: sube y escala en :hover
            const liftGroup = createSvgEl('g', { class: 'letter-lift' });

            const baseTextAttrs = {
                'text-anchor': 'middle',
                'font-family': fontFamily,
                'font-weight': fontWeight,
                'font-size': size
            };

            const addTextLayer = (extraAttrs) => {
                const t = createSvgEl('text', { ...baseTextAttrs, ...extraAttrs });
                t.textContent = ch;
                liftGroup.appendChild(t);
            };

                       if (style === 'antigravity') {
                // 1. Sombra sólida desplazada estilo cómic
                addTextLayer({
                    x: 4, y: 6,
                    fill: '#141112', stroke: '#141112',
                    'stroke-width': 22, 'stroke-linejoin': 'round', 'paint-order': 'stroke'
                });
                // 2. Contorno exterior tinta cómic
                addTextLayer({
                    x: 0, y: 0,
                    fill: '#141112', stroke: '#141112',
                    'stroke-width': 18, 'stroke-linejoin': 'round', 'paint-order': 'stroke'
                });
                // 3. Borde blanco cálido interior
                addTextLayer({
                    x: 0, y: 0,
                    fill: '#FFFDF7', stroke: '#FFFDF7',
                    'stroke-width': 8.5, 'stroke-linejoin': 'round', 'paint-order': 'stroke'
                });
                // 4. Relleno degradado oro -> mandarina
                addTextLayer({
                    x: 0, y: 0,
                    fill: 'url(#comic-yellow-orange)'
                });
                // 5. Trama de puntos cómic más sutil y limpia
                addTextLayer({
                    x: 0, y: 0,
                    fill: 'url(#comic-halftone)',
                    opacity: '0.32'
                });
            } else {
                // 1. Sombra sólida desplazada para Collectors
                addTextLayer({
                    x: 3, y: 5,
                    fill: '#141112', stroke: '#141112',
                    'stroke-width': 16, 'stroke-linejoin': 'round', 'paint-order': 'stroke'
                });
                // 2. Contorno exterior tinta cómic
                addTextLayer({
                    x: 0, y: 0,
                    fill: '#141112', stroke: '#141112',
                    'stroke-width': 13, 'stroke-linejoin': 'round', 'paint-order': 'stroke'
                });
                // 3. Perfil interior sutil claro para separar el rojo del fondo oscuro
                addTextLayer({
                    x: 0, y: 0,
                    fill: '#FFE8E8', stroke: '#FFE8E8',
                    'stroke-width': 3.5, 'stroke-linejoin': 'round', 'paint-order': 'stroke'
                });
                // 4. Relleno rojo escarlata luminoso
                addTextLayer({
                    x: 0, y: 0,
                    fill: 'url(#comic-red)'
                });
            }


            outerGroup.appendChild(liftGroup);
            layer.appendChild(outerGroup);

            cursor += width + gap;
        });
    };

    const buildComicLogo = () => {
        layer.innerHTML = '';

        // Título principal en arco con perspectiva de izquierda (grande) a derecha (menor)
        renderArcWord({
            text: 'ANTIGRAVITY',
            sizes: [148, 142, 136, 130, 124, 118, 112, 106, 98, 92, 86],
            fontFamily: "'Lilita One', sans-serif",
            fontWeight: '400',
            letterGap: 14,
            curve: {
                p0: { x: 40, y: 245 },
                p1: { x: 525, y: 95 },
                p2: { x: 1060, y: 220 }
            },
            style: 'antigravity'
        });

        // Subtítulo "Collectors" anidado debajo del arco
        renderArcWord({
            text: 'Collectors',
            sizes: 82,
            fontFamily: "'Fredoka', sans-serif",
            fontWeight: '700',
            letterGap: 8,
            curve: {
                p0: { x: 240, y: 335 },
                p1: { x: 590, y: 245 },
                p2: { x: 940, y: 320 }
            },
            style: 'collectors'
        });
    };

    // Espera a que carguen Google Fonts antes de medir el ancho de cada letra
    if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(buildComicLogo);
    } else {
        buildComicLogo();
    }
});
