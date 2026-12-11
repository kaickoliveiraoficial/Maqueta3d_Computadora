const visor = document.querySelector('#visor');
const ficha = document.querySelector('#ficha');
const listaPiezas = document.querySelector('#lista-piezas');

const introHTML = ficha.innerHTML;

let despiezado = false;
let actual = null;

const VISTA_MONTADO = '25deg 78deg 92%';
const VISTA_DESPIEZADO = '-30deg 75deg 110%';

customElements.whenDefined('model-viewer').then(function () {
  customElements.get('model-viewer').minimumRenderScale = 1;
});

if (location.protocol === 'file:') {
  document.querySelector('#aviso-servidor').hidden = false;
}

PIEZAS.forEach(function (p, i) {
  visor.insertAdjacentHTML('beforeend', `
    <button class="punto" slot="hotspot-${p.id}" data-surface="${p.superficie}" data-numero="${i}">
      <span class="numero">${i + 1}</span>
      <span class="nombre">${p.nombre}</span>
    </button>`);

  listaPiezas.insertAdjacentHTML('beforeend', `
    <li><button data-numero="${i}"><span class="num">${i + 1}</span>${p.nombre}</button></li>`);
});

visor.addEventListener('progress', function (e) {
  const porcentaje = Math.round(e.detail.totalProgress * 100);
  document.querySelector('#porcentaje').textContent = porcentaje + ' %';
});

visor.addEventListener('load', function () {
  document.querySelector('#carga').classList.add('oculta');
  anime.animate('.punto', {
    scale: [0, 1],
    delay: anime.stagger(80, { start: 300 }),
    duration: 600,
    ease: 'outBack(1.7)',
  });
});

function colocarCamara() {
  if (actual === null) {
    visor.cameraTarget = 'auto auto auto';
    visor.cameraOrbit = despiezado ? VISTA_DESPIEZADO : VISTA_MONTADO;
  } else {
    const p = PIEZAS[actual];
    visor.cameraTarget = despiezado ? p.objetivoDespiece : p.objetivo;
    visor.cameraOrbit = (despiezado ? '-30deg 75deg' : p.angulo) + ' ' + p.distancia;
  }
}

function cambiarModo(modoDespiezado) {
  if (modoDespiezado === despiezado) return;
  despiezado = modoDespiezado;

  visor.timeScale = despiezado ? 1 : -1;
  visor.play({ repetitions: 1 });

  document.querySelector('#btn-montado').classList.toggle('activo', !despiezado);
  document.querySelector('#btn-despiezado').classList.toggle('activo', despiezado);
  colocarCamara();
}

function seleccionar(numero) {
  actual = numero;

  document.querySelectorAll('.punto, .lista button').forEach(function (el) {
    el.classList.remove('activo');
  });

  if (numero === null) {
    visor.classList.remove('con-seleccion');
    ficha.innerHTML = introHTML;
  } else {
    document.querySelector('.punto[data-numero="' + numero + '"]').classList.add('activo');
    document.querySelector('.lista button[data-numero="' + numero + '"]').classList.add('activo');
    visor.classList.add('con-seleccion');
    mostrarFicha(numero);

    anime.animate('.punto.activo', { scale: [1, 1.4, 1], duration: 500, ease: 'outQuad' });
  }
  colocarCamara();
}

function mostrarFicha(numero) {
  const p = PIEZAS[numero];

  let filas = '';
  p.datos.forEach(function (dato) {
    filas += `<dt>${dato[0]}</dt><dd>${dato[1]}</dd>`;
  });

  let piezaSuelta = '';
  if (p.modelo) {
    piezaSuelta = `
      <figure class="pieza-suelta">
        <model-viewer src="${p.modelo}" alt="${p.nombre}" auto-rotate camera-controls disable-zoom
          interaction-prompt="none" shadow-intensity="1" camera-orbit="30deg 65deg auto"></model-viewer>
        <figcaption>Pieza suelta: arrástrala para girarla. Modelo ${p.creditoModelo} (CC BY 4.0).</figcaption>
      </figure>`;
  }

  ficha.innerHTML = `
    <div class="ficha-cabecera">
      <span class="ficha-numero">${numero + 1}</span>
      <div>
        <h2>${p.nombre}</h2>
        <p class="ficha-ingles">${p.ingles} en inglés</p>
      </div>
      <button class="cerrar" id="btn-cerrar" aria-label="Cerrar">×</button>
    </div>
    <div class="ficha-cuerpo">
      <p class="ficha-que">${p.que}</p>
      ${piezaSuelta}
      <h3>Datos clave</h3>
      <dl class="datos">${filas}</dl>
      <h3>Se conecta a</h3>
      <p>${p.conecta}</p>
      <div class="bloque web">
        <h3>En desarrollo web</h3>
        <p>${p.daw}</p>
      </div>
      <div class="bloque aviso-pieza">
        <h3>Precaución</h3>
        <p>${p.precaucion}</p>
      </div>
      <a class="mas-info" href="${p.enlace}" target="_blank">Más información en Wikipedia</a>
    </div>
    <div class="ficha-pie">
      <button class="boton" id="btn-anterior">Anterior</button>
      <span>${numero + 1} de ${PIEZAS.length}</span>
      <button class="boton" id="btn-siguiente">Siguiente</button>
    </div>`;

  anime.animate('.ficha-cuerpo > *', {
    opacity: [0, 1],
    translateY: [10, 0],
    delay: anime.stagger(40),
    duration: 400,
  });
}

function mover(paso) {
  if (actual === null) {
    seleccionar(0);
    return;
  }
  let siguiente = actual + paso;
  if (siguiente >= PIEZAS.length) siguiente = 0;
  if (siguiente < 0) siguiente = PIEZAS.length - 1;
  seleccionar(siguiente);
}

document.querySelector('#btn-montado').addEventListener('click', function () { cambiarModo(false); });
document.querySelector('#btn-despiezado').addEventListener('click', function () { cambiarModo(true); });

document.querySelector('#btn-girar').addEventListener('click', function () {
  visor.autoRotate = !visor.autoRotate;
  this.classList.toggle('activo', visor.autoRotate);
});

document.querySelector('#btn-centrar').addEventListener('click', function () {
  seleccionar(null);
});

visor.addEventListener('click', function (e) {
  const punto = e.target.closest('.punto');
  if (punto) seleccionar(Number(punto.dataset.numero));
});

listaPiezas.addEventListener('click', function (e) {
  const boton = e.target.closest('button');
  if (boton) seleccionar(Number(boton.dataset.numero));
});

ficha.addEventListener('click', function (e) {
  if (e.target.id === 'btn-recorrido') seleccionar(0);
  if (e.target.id === 'btn-cerrar') seleccionar(null);
  if (e.target.id === 'btn-anterior') mover(-1);
  if (e.target.id === 'btn-siguiente') mover(1);
});

document.addEventListener('keydown', function (e) {
  if (e.key === 'ArrowRight') mover(1);
  if (e.key === 'ArrowLeft') mover(-1);
  if (e.key === 'Escape') seleccionar(null);
  if (e.key === 'd' || e.key === 'D') cambiarModo(!despiezado);
});
