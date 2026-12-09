// Reglas de los archivos adjuntos del lado del navegador. Las de verdad las aplica el back
// (back/utils/adjuntos.js); acá se repiten para avisar antes de subir algo que igual sería rechazado.

// Valores por si el back todavía no los manda en GET /catalogos (configuracion.adjuntos).
const REGLAS_POR_DEFECTO = {
  max_mb: 5,
  extensiones: [".jpg", ".jpeg", ".png", ".gif", ".webp", ".pdf"],
  maximo_por_envio: 5,
};

export const reglasDeAdjuntos = (catalogos) => catalogos?.configuracion?.adjuntos ?? REGLAS_POR_DEFECTO;

export const textoDeReglas = (reglas) => `Imágenes o PDF, hasta ${reglas.max_mb} MB cada uno`;

export const esImagen = (adjunto) => adjunto.tipo_mime.startsWith("image/");

// 1536 -> "2 KB" · 3250586 -> "3,1 MB"
export const mostrarTamano = (bytes) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
};

const extensionDe = (nombre) => {
  const punto = nombre.lastIndexOf(".");
  return punto === -1 ? "" : nombre.slice(punto).toLowerCase();
};

// Revisa los archivos que eligió el usuario. `yaElegidos` son los que ya tenía en la lista.
// Devuelve { aceptados, errores }: los que se pueden sumar y un mensaje por cada uno que no.
export const revisarArchivos = (archivos, reglas, yaElegidos = 0) => {
  const aceptados = [];
  const errores = [];
  for (const archivo of archivos) {
    if (!reglas.extensiones.includes(extensionDe(archivo.name))) {
      errores.push(`"${archivo.name}" no es una imagen ni un PDF.`);
    } else if (archivo.size > reglas.max_mb * 1024 * 1024) {
      errores.push(`"${archivo.name}" pesa ${mostrarTamano(archivo.size)}: el máximo es ${reglas.max_mb} MB.`);
    } else if (archivo.size === 0) {
      errores.push(`"${archivo.name}" está vacío.`);
    } else if (yaElegidos + aceptados.length >= reglas.maximo_por_envio) {
      errores.push(`Se pueden subir hasta ${reglas.maximo_por_envio} archivos por vez: "${archivo.name}" quedó afuera.`);
    } else {
      aceptados.push(archivo);
    }
  }
  return { aceptados, errores };
};
