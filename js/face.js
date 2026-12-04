'use strict';
/* Busca tu cara: SOLO recorte local + enlaces. No identifica a nadie, no guarda nada. */
const FC = {};
FC.engines = [
  { name: 'Google Lens', url: 'https://lens.google.com/', how: 'Toca «Subir» o el ícono de cámara y elige la imagen. Es el que mejor encuentra la MISMA foto (no caras parecidas).', free: true },
  { name: 'Bing Visual Search', url: 'https://www.bing.com/visualsearch', how: 'Toca el ícono de cámara/«Buscar con una imagen» y sube el archivo.', free: true },
  { name: 'Yandex Imágenes', url: 'https://yandex.com/images/', how: 'Toca el ícono de cámara en la barra de búsqueda y sube la imagen. Muy bueno para encontrar copias.', free: true },
  { name: 'TinEye', url: 'https://tineye.com/', how: 'Toca la flecha «↑» y sube la imagen. Encuentra copias exactas y su fecha más antigua.', free: true },
  { name: 'PimEyes', url: 'https://pimeyes.com/en', how: 'Busca por parecido de cara. GRATIS solo ves resultados borrosos/limitados; ver todo y los enlaces cuesta dinero. Úsalo solo con TU cara.', free: false },
  { name: 'FaceCheck.ID', url: 'https://facecheck.id/', how: 'Parecido de cara. Los resultados salen borrosos gratis; ver completo cuesta. Úsalo solo con TU cara.', free: false }
];
FC.detect = async function (bmp) {
  if (!('FaceDetector' in window)) return null;
  try { const fd = new FaceDetector({ fastMode: false, maxDetectedFaces: 5 }); const r = await fd.detect(bmp); return r.map(f => f.boundingBox); } catch (e) { return null; }
};
