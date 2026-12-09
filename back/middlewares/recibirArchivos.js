import multer from "multer";
import { env } from "../config/env.js";
import CustomError, { datosInvalidos } from "../utils/customError.js";
import { MAXIMO_POR_ENVIO } from "../utils/adjuntos.js";

// Recibe archivos (multipart/form-data) y los deja en req.files, en memoria.
// Van a memoria y no directo a disco porque antes de guardarlos hay que mirar su contenido
// (utils/adjuntos.js); con los límites de abajo, un envío ocupa como mucho unos pocos MB.
// Mismo patrón que recibirArchivos de smt-php y subirArchivo de Mapa Interactivo.
const subida = multer({
  storage: multer.memoryStorage(),
  // Sin esto, un nombre con acentos ("informe técnico.pdf") llega mal codificado.
  defParamCharset: "utf8",
  limits: {
    fileSize: env.adjuntos.maxMb * 1024 * 1024,
    files: MAXIMO_POR_ENVIO,
    fields: 5,
  },
});

// Traduce los errores de multer a los que usa el resto de la API ({ message, errores }).
const traducir = (error) => {
  if (!(error instanceof multer.MulterError)) return error;
  if (error.code === "LIMIT_FILE_SIZE") {
    return new CustomError(`Cada archivo puede pesar hasta ${env.adjuntos.maxMb} MB`, 413);
  }
  if (error.code === "LIMIT_FILE_COUNT" || error.code === "LIMIT_UNEXPECTED_FILE") {
    return datosInvalidos({ archivos: `Se pueden subir hasta ${MAXIMO_POR_ENVIO} archivos por vez` });
  }
  return new CustomError("No se pudo recibir el archivo", 400);
};

// recibirArchivos("archivos") -> middleware para una ruta. Va siempre DESPUÉS de verificar que
// el usuario puede adjuntar: así no se recibe nada de alguien que no tiene permiso.
export const recibirArchivos = (campo) => (req, res, next) => {
  if (!req.is("multipart/form-data")) {
    return next(new CustomError("Los archivos se envían como multipart/form-data", 415));
  }
  subida.array(campo, MAXIMO_POR_ENVIO)(req, res, (error) => next(error ? traducir(error) : undefined));
};

export default recibirArchivos;
