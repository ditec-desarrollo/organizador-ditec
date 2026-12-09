import crypto from "node:crypto";
import path from "node:path";

// Reglas de los archivos adjuntos: qué tipos se aceptan, cómo se nombran en disco y dónde quedan.
// Son funciones puras (no tocan el disco ni la base) para poder probarlas solas.

const empiezaCon = (contenido, bytes, desde = 0) =>
  contenido.length >= desde + bytes.length && bytes.every((byte, i) => contenido[desde + i] === byte);
const texto = (contenido, desde, hasta) => contenido.subarray(desde, hasta).toString("latin1");

const esJpeg = (contenido) => empiezaCon(contenido, [0xff, 0xd8, 0xff]);
const esPng = (contenido) => empiezaCon(contenido, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const esGif = (contenido) => ["GIF87a", "GIF89a"].includes(texto(contenido, 0, 6));
const esWebp = (contenido) => texto(contenido, 0, 4) === "RIFF" && texto(contenido, 8, 12) === "WEBP";
// La especificación de PDF admite basura antes del encabezado: los lectores lo buscan en los primeros 1024 bytes.
const esPdf = (contenido) => texto(contenido, 0, 1024).includes("%PDF-");

// Extensión -> tipo con el que se sirve el archivo y cómo reconocer su contenido.
// No alcanza con la extensión: un ejecutable renombrado a .jpg no tiene que pasar.
const TIPOS = {
  ".jpg": { mime: "image/jpeg", coincide: esJpeg },
  ".jpeg": { mime: "image/jpeg", coincide: esJpeg },
  ".png": { mime: "image/png", coincide: esPng },
  ".gif": { mime: "image/gif", coincide: esGif },
  ".webp": { mime: "image/webp", coincide: esWebp },
  ".pdf": { mime: "application/pdf", coincide: esPdf },
};

export const EXTENSIONES_DE_ADJUNTO = Object.keys(TIPOS);

// Cuántos archivos se pueden subir en un mismo envío.
export const MAXIMO_POR_ENVIO = 5;

// Devuelve { extension, mime } si el archivo es de un tipo permitido y su contenido es de ese tipo; si no, null.
export const reconocerAdjunto = (nombreOriginal, contenido) => {
  const extension = path.extname(String(nombreOriginal ?? "")).toLowerCase();
  const tipo = TIPOS[extension];
  if (!tipo || !Buffer.isBuffer(contenido) || !tipo.coincide(contenido)) return null;
  return { extension, mime: tipo.mime };
};

// Nombre con el que queda en disco: al azar, para que no se pueda adivinar ni dependa de lo que mandó el usuario.
export const nombreAlAzar = (extension) => `${crypto.randomBytes(16).toString("hex")}${extension}`;

const NOMBRE_GUARDADO = new RegExp(`^[a-f0-9]{32}(${EXTENSIONES_DE_ADJUNTO.map((e) => `\\${e}`).join("|")})$`);

// El nombre original solo se guarda para mostrarlo. Igual se limpia: sin carpetas (venga con / o con \),
// sin caracteres de control y con un largo que entre en la columna.
export const nombreOriginalSeguro = (nombre) => {
  const sinCarpetas = String(nombre ?? "").replace(/\\/g, "/").split("/").pop();
  const limpio = sinCarpetas.replace(/[\u0000-\u001f\u007f]/g, "").trim();
  if (limpio.length <= 255) return limpio || "archivo";
  const extension = path.extname(limpio).slice(0, 10);
  return `${limpio.slice(0, 255 - extension.length)}${extension}`;
};

// Ruta en disco de un adjunto: <directorio>/<id_tarea>/<nombre_guardado>.
// Solo acepta un id entero y un nombre con la forma que genera nombreAlAzar: aunque la base
// trajera otra cosa, no se puede armar una ruta que salga de la carpeta de adjuntos.
export const rutaDeAdjunto = (directorio, id_tarea, nombre_guardado) => {
  if (!Number.isInteger(id_tarea) || id_tarea < 1 || !NOMBRE_GUARDADO.test(String(nombre_guardado))) {
    throw new Error("Ruta de adjunto inválida");
  }
  return path.join(directorio, String(id_tarea), nombre_guardado);
};

// Cabecera Content-Disposition para servir el archivo con su nombre original.
// "inline": el navegador lo muestra (son solo imágenes y PDF) en vez de forzar la descarga.
// El nombre va dos veces: una versión solo ASCII, que entienden todos, y la real en UTF-8.
export const cabeceraDeNombre = (nombre_original) => {
  const ascii = nombre_original.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  return `inline; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(nombre_original)}`;
};
