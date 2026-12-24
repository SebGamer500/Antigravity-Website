document.addEventListener('DOMContentLoaded', () => {
    const track = document.getElementById('carousel-track');
    const grupoOriginal = track?.querySelector('.carousel-group');
    if (!track || !grupoOriginal) return;

    const totalImagenes = grupoOriginal.querySelectorAll('img').length;
    if (totalImagenes <= 1) return;

    // Clona el bloque completo para que al llegar al -50% el reinicio sea invisible
    const grupoClon = grupoOriginal.cloneNode(true);
    grupoClon.setAttribute('aria-hidden', 'true');
    track.appendChild(grupoClon);

    // Mantiene la misma velocidad aunque agregues o quites fotos en el HTML
    const segundosPorImagen = 10;
    const duracionTotal = totalImagenes * segundosPorImagen;

    track.style.animation = `carrusel-continuo ${duracionTotal}s linear infinite`;
});
