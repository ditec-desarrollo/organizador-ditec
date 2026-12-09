import { Router } from "express";
import { soloGestores } from "../middlewares/verifyRole.js";
import {
  actualizarTarea,
  agregarComentario,
  archivarTarea,
  crearTarea,
  eliminarComentario,
  listarActualizaciones,
  listarComentarios,
  listarTareas,
  moverTarea,
  obtenerTarea,
  registrarActualizacion,
} from "../controllers/tareasControllers.js";
import {
  descargarAdjunto,
  eliminarAdjunto,
  listarAdjuntos,
  subirAdjuntos,
  verificarQuePuedeAdjuntar,
} from "../controllers/adjuntosControllers.js";
import { recibirArchivos } from "../middlewares/recibirArchivos.js";

const router = Router();

router.get("/", listarTareas);
router.post("/", soloGestores, crearTarea);
router.get("/:id_tarea", obtenerTarea);
router.put("/:id_tarea", soloGestores, actualizarTarea);
router.patch("/:id_tarea/archivar", soloGestores, archivarTarea);

// Seguimiento: el responsable de la tarea o quien gestiona el proyecto (lo valida el service).
router.patch("/:id_tarea/mover", moverTarea);
router.get("/:id_tarea/actualizaciones", listarActualizaciones);
router.post("/:id_tarea/actualizaciones", registrarActualizacion);

router.get("/:id_tarea/comentarios", listarComentarios);
router.post("/:id_tarea/comentarios", agregarComentario);
router.delete("/:id_tarea/comentarios/:id_tarea_comentario", eliminarComentario);

// Archivos adjuntos (imágenes y PDF). Los ve y los sube cualquier integrante del proyecto;
// el permiso se verifica antes de recibir los archivos. Elimina quien lo subió o quien gestiona.
router.get("/:id_tarea/adjuntos", listarAdjuntos);
router.post("/:id_tarea/adjuntos", verificarQuePuedeAdjuntar, recibirArchivos("archivos"), subirAdjuntos);
router.get("/:id_tarea/adjuntos/:id_tarea_adjunto/archivo", descargarAdjunto);
router.delete("/:id_tarea/adjuntos/:id_tarea_adjunto", eliminarAdjunto);

export default router;
