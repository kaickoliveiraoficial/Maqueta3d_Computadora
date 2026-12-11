# Anatomía de un PC: maqueta 3D interactiva

Proyecto de Sistemas Informáticos (1.º DAW, opción A). HTML, CSS y JavaScript con dos librerías:
**model-viewer** (Google) para el modelo 3D y **anime.js** para las animaciones de la interfaz.

## Cómo abrirla

Hay que abrirla con un servidor local: en VS Code, clic derecho en `index.html` y
**Open with Live Server**. Con doble clic no funciona, porque el navegador bloquea la carga
de los modelos 3D desde archivos locales (la propia página lo avisa).

No necesita internet: todas las librerías y modelos están en la carpeta.

## Cómo se usa

- Arrastrar: girar. Rueda del ratón: zoom.
- Clic en un número o en la lista: la cámara va a esa pieza y se abre su ficha.
- Montado / Despiezado (o tecla `D`). Girar: giro automático.
- `←` `→`: pieza anterior o siguiente. `Esc`: volver a la introducción.

## Cómo funciona

1. `<model-viewer src="modelos/pc.glb" camera-controls>` muestra el PC y ya permite girarlo y hacer zoom.
2. **Los números** son botones dentro de `<model-viewer>` con `slot="hotspot-..."`. El atributo
   `data-surface` los pega a un punto de la pieza, así se mueven con ella al despiezar.
3. **El despiece** es una animación que va dentro del modelo (se llama "Despiece").
   - Despiezar: `visor.timeScale = 1; visor.play({ repetitions: 1 })` (hacia delante).
   - Montar: `visor.timeScale = -1; visor.play({ repetitions: 1 })` (hacia atrás).
4. **La cámara**: al elegir una pieza cambiamos `visor.cameraTarget` (a dónde mira) y
   `visor.cameraOrbit` (desde dónde mira). model-viewer hace el movimiento suave solo.
5. **La ficha** se rellena con los datos de `js/datos.js`. Si la pieza tiene modelo suelto,
   aparece otro `<model-viewer>` pequeño girando.
6. **anime.js**: hace aparecer los números al cargar, el salto del número elegido y la entrada del texto de la ficha.

## Archivos

```
index.html            Estructura de la página
css/estilos.css       Diseño
js/datos.js           Textos de las 10 fichas y datos de cámara de cada pieza
js/maqueta.js         Interacción: números, despiece, cámara, fichas y teclado
modelos/              pc.glb (PC completo) y las piezas sueltas
lib/                  model-viewer y anime.js
preparacion-modelos/  Cómo se prepararon los modelos (no hace falta para la web)
CREDITOS.txt          Autores y licencias de los modelos 3D
```

## Créditos

Los modelos 3D tienen licencia CC BY 4.0: `CREDITOS.txt`
