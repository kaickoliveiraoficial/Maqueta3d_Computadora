# Preparación de los modelos 3D

Esta carpeta solo explica cómo se prepararon los archivos de la
carpeta `modelos/` a partir de los modelos descargados de Sketchfab.

Se usó la librería [glTF Transform](https://gltf-transform.dev/) con Node.js:

- `preparar-pc.mjs`: junta las mallas de cada pieza del PC completo, añade la animación
  "Despiece" (cada pieza se desplaza un poco hacia fuera), reduce las texturas a 2048 px en
  formato WebP y calcula los puntos de los números y los centros de cámara que hay en `js/datos.js`.
- `preparar-piezas.mjs`: convierte las piezas sueltas a `.glb` más ligeros.

Para repetirlo (poniendo los modelos originales en `originales/`):

```
npm install @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions sharp gl-matrix
node preparar-pc.mjs originales/dream_computer_setup/scene.gltf ../modelos/pc.glb pc-info.json
node preparar-piezas.mjs
```
