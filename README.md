# Metadatos

Sitio web (PWA) para ver y borrar los metadatos de tus archivos, **100 % en tu navegador**: nada se sube a ningún servidor.

**Web:** https://alfredo829-dot.github.io/metadatos/

- Fotos (JPEG/PNG/WebP/HEIC/TIFF/RAW basados en TIFF): EXIF, IPTC, XMP, ICC, GPS, MakerNote (solo textos), miniatura incrustada.
- Video (MP4/MOV/MKV/WebM…): MediaInfo (duración, códecs, fechas, GPS si existe). Audio (MP3/M4A/FLAC/OGG/WAV): etiquetas, portada, bitrate.
- PDF, docx/xlsx/pptx/odt, ZIP, y datos genéricos de cualquier archivo (tipo real por magic bytes, MD5/SHA-1/SHA-256, hex).
- Mapa OpenStreetMap (Leaflet), resumen de privacidad en español, limpieza (JPEG/PNG/WebP/MP3 sin pérdida, MP4 GPS, Office, canvas), exportar JSON/CSV/TXT, comparar, buscar por URL.
- Correo: análisis de .eml / encabezados (SPF/DKIM/DMARC, saltos, IP de origen, phishing) y revisión de tus propios correos (DNS, desechables, Gravatar, filtraciones vía XposedOrNot bajo demanda).
- Aparatos: enlaces oficiales de seguridad de cada proveedor + lectura de este dispositivo.
- Tu cara: recorte local + enlaces a buscadores de imagen (solo con tus propias fotos).

Librerías incluidas en `vendor/` (offline): exifr, mediainfo.js (WASM), music-metadata, pdf.js, JSZip, SparkMD5, Leaflet, lista de dominios desechables (`disposable-email-domains`).
Pruebas headless: `test/` (Playwright + exiftool).
