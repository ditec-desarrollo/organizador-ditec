import * as adjuntosService from "../services/adjuntosService.js";
import { cabeceraDeNombre } from "../utils/adjuntos.js";
import { idDeRuta } from "../utils/validador.js";

const idTarea = (req) => idDeRuta(req.params.id_tarea, "id_tarea");
const idAdjunto = (req) => idDeRuta(req.params.id_tarea_adjunto, "id_tarea_adjunto");

export const listarAdjuntos = async (req, res) => {
  res.json(await adjuntosService.listar(req.usuario, idTarea(req)));
};

// Va antes de recibirArchivos en la ruta: si el usuario no puede adjuntar en esa tarea,
// se corta acá y los archivos ni se reciben.
export const verificarQuePuedeAdjuntar = async (req, res, next) => {
  await adjuntosService.exigirPuedeAdjuntar(req.usuario, idTarea(req));
  next();
};

// ?para_comentario=1 lo manda el formulario de comentarios (ver adjuntosService.agregar).
export const subirAdjuntos = async (req, res) => {
  const resultado = await adjuntosService.agregar(req.usuario, idTarea(req), req.files ?? [], {
    paraComentario: req.query.para_comentario === "1",
  });
  res.status(201).json(resultado);
};

export const descargarAdjunto = async (req, res) => {
  const archivo = await adjuntosService.obtenerArchivo(req.usuario, idTarea(req), idAdjunto(req));
  res.sendFile(archivo.ruta, {
    // La ruta la arma el back entera (utils/adjuntos.js). Sin esto, si ADJUNTOS_DIR pasa por una
    // carpeta cuyo nombre empieza con punto, Express la trata como oculta y responde 404.
    dotfiles: "allow",
    headers: {
      // El tipo sale de la lista fija de utils/adjuntos.js, no de lo que declaró quien lo subió.
      "Content-Type": archivo.tipo_mime,
      "Content-Disposition": cabeceraDeNombre(archivo.nombre_original),
      // Lo puede guardar el navegador de quien lo pidió, pero ningún intermediario.
      "Cache-Control": "private, max-age=3600",
    },
  });
};

export const eliminarAdjunto = async (req, res) => {
  res.json(await adjuntosService.eliminar(req.usuario, idTarea(req), idAdjunto(req)));
};
