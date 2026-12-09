import fs from "node:fs/promises";
import path from "node:path";
import { enTransaccion } from "../config/dbOrganizador.js";
import { env } from "../config/env.js";
import * as adjuntosRepository from "../repositories/adjuntosRepository.js";
import * as actividadRepository from "../repositories/actividadRepository.js";
import { notificar } from "./notificacionesService.js";
import { accesoATarea, exigirProyectoActivo, exigirTareaActiva } from "./permisosService.js";
import { datosInvalidos, noAutorizado, noEncontrado } from "../utils/customError.js";
import { ACCIONES, TIPOS_NOTIFICACION } from "../utils/constantes.js";
import { nombreAlAzar, nombreOriginalSeguro, reconocerAdjunto, rutaDeAdjunto } from "../utils/adjuntos.js";

// Reglas de los adjuntos:
//   · Ve y descarga: cualquiera que pueda ver la tarea (integrante del proyecto o administrador).
//   · Sube: lo mismo, mientras ni la tarea ni el proyecto estén archivados.
//   · Elimina: quien lo subió, quien gestiona el proyecto o un administrador.

const rutaEnDisco = (adjunto) => rutaDeAdjunto(env.adjuntos.dir, adjunto.id_tarea, adjunto.nombre_guardado);

// Borra archivos del disco sin fallar si alguno ya no está: la fila ya quedó deshabilitada
// y un archivo huérfano no es motivo para devolverle un error a quien borró.
const borrarDelDisco = async (adjuntos) => {
  for (const adjunto of adjuntos) {
    await fs.unlink(rutaEnDisco(adjunto)).catch((error) => {
      if (error.code !== "ENOENT") console.error(`No se pudo borrar el adjunto ${adjunto.id_tarea_adjunto} del disco:`, error.message);
    });
  }
};

export const listar = async (usuario, id_tarea) => {
  await accesoATarea(usuario, id_tarea);
  return adjuntosRepository.listarDeTarea(id_tarea);
};

// Se llama ANTES de recibir los archivos (ver routes/tareasRoutes.js) y de nuevo al guardarlos.
export const exigirPuedeAdjuntar = async (usuario, id_tarea) => {
  const acceso = await accesoATarea(usuario, id_tarea);
  exigirProyectoActivo(acceso.proyecto);
  exigirTareaActiva(acceso.tarea);
  return acceso;
};

// Guarda los archivos recibidos (req.files de multer) como adjuntos de la tarea.
// `paraComentario`: los sube el formulario de comentarios, que enseguida los vincula a su comentario;
// en ese caso no se avisa ni se anota en la bitácora, porque de eso se encarga el comentario.
// Devuelve { ids_subidos, adjuntos } con la lista completa de la tarea.
export const agregar = async (usuario, id_tarea, archivos, { paraComentario = false } = {}) => {
  const { tarea } = await exigirPuedeAdjuntar(usuario, id_tarea);
  if (archivos.length === 0) throw datosInvalidos({ archivos: "Elegí al menos un archivo" });

  const nuevos = archivos.map((archivo) => {
    const nombre_original = nombreOriginalSeguro(archivo.originalname);
    const tipo = reconocerAdjunto(archivo.originalname, archivo.buffer);
    if (!tipo) throw datosInvalidos({ archivos: `"${nombre_original}" no es una imagen ni un PDF válido` });
    return {
      contenido: archivo.buffer,
      id_tarea,
      id_usuario: usuario.id_usuario,
      nombre_original,
      nombre_guardado: nombreAlAzar(tipo.extension),
      tipo_mime: tipo.mime,
      tamano: archivo.size,
    };
  });

  // Primero al disco y después a la base: si la base falla, se borra lo que ya se escribió.
  await fs.mkdir(path.join(env.adjuntos.dir, String(id_tarea)), { recursive: true });
  const escritos = [];
  try {
    for (const nuevo of nuevos) {
      // "wx": falla si el archivo ya existe, así un nombre repetido nunca pisa otro adjunto.
      await fs.writeFile(rutaEnDisco(nuevo), nuevo.contenido, { flag: "wx" });
      escritos.push(nuevo);
    }

    const ids_subidos = await enTransaccion(async (connection) => {
      const ids = [];
      for (const nuevo of nuevos) ids.push(await adjuntosRepository.insertar(nuevo, connection));
      if (paraComentario) return ids;

      const cuales = nuevos.length === 1 ? `"${nuevos[0].nombre_original}"` : `${nuevos.length} archivos`;
      await actividadRepository.registrar(
        {
          id_usuario: usuario.id_usuario,
          accion: ACCIONES.ADJUNTO_AGREGADO,
          id_proyecto: tarea.id_proyecto,
          id_tarea,
          descripcion: `adjuntó ${cuales} a la tarea "${tarea.titulo}"`,
        },
        connection,
      );
      await notificar(
        {
          destinatarios: [...tarea.responsables.map((responsable) => responsable.id_usuario), tarea.id_usuario_alta],
          id_usuario_origen: usuario.id_usuario,
          id_tnotificacion: TIPOS_NOTIFICACION.ADJUNTO,
          id_tarea,
          id_proyecto: tarea.id_proyecto,
          texto: nuevos.length === 1 ? `Se adjuntó ${cuales} a la tarea "${tarea.titulo}"` : `Se adjuntaron ${cuales} a la tarea "${tarea.titulo}"`,
        },
        connection,
      );
      return ids;
    });

    return { ids_subidos, adjuntos: await adjuntosRepository.listarDeTarea(id_tarea) };
  } catch (error) {
    await Promise.all(escritos.map((escrito) => fs.unlink(rutaEnDisco(escrito)).catch(() => {})));
    throw error;
  }
};

// Datos para servir el archivo: dónde está y con qué nombre y tipo se entrega.
export const obtenerArchivo = async (usuario, id_tarea, id_tarea_adjunto) => {
  await accesoATarea(usuario, id_tarea);
  const adjunto = await adjuntosRepository.obtener(id_tarea_adjunto);
  if (!adjunto || adjunto.id_tarea !== id_tarea) throw noEncontrado("El archivo no existe");

  const ruta = rutaEnDisco(adjunto);
  try {
    await fs.access(ruta);
  } catch {
    // Está en la base pero no en el disco (carpeta de adjuntos mal configurada o archivo borrado a mano).
    console.error(`El adjunto ${id_tarea_adjunto} no está en el disco: ${ruta}`);
    throw noEncontrado("El archivo ya no está disponible");
  }
  return { ruta, tipo_mime: adjunto.tipo_mime, nombre_original: adjunto.nombre_original };
};

export const eliminar = async (usuario, id_tarea, id_tarea_adjunto) => {
  const { tarea, proyecto, puedeGestionar } = await accesoATarea(usuario, id_tarea);
  exigirProyectoActivo(proyecto);
  exigirTareaActiva(tarea);

  const adjunto = await adjuntosRepository.obtener(id_tarea_adjunto);
  if (!adjunto || adjunto.id_tarea !== id_tarea) throw noEncontrado("El archivo no existe");
  if (adjunto.id_usuario !== usuario.id_usuario && !puedeGestionar) {
    throw noAutorizado("Solo podés eliminar los archivos que subiste vos");
  }

  await enTransaccion(async (connection) => {
    await adjuntosRepository.deshabilitar([id_tarea_adjunto], connection);
    await actividadRepository.registrar(
      {
        id_usuario: usuario.id_usuario,
        accion: ACCIONES.ADJUNTO_ELIMINADO,
        id_proyecto: tarea.id_proyecto,
        id_tarea,
        descripcion: `eliminó el archivo "${adjunto.nombre_original}" de la tarea "${tarea.titulo}"`,
      },
      connection,
    );
  });
  await borrarDelDisco([adjunto]);
  return adjuntosRepository.listarDeTarea(id_tarea);
};

// ───────────── Adjuntos de un comentario (los usa tareasService) ─────────────

// Verifica que esos adjuntos se puedan pegar a un comentario nuevo de `usuario` en esa tarea:
// tienen que ser de la tarea, haberlos subido él y no estar ya en otro comentario.
export const exigirAdjuntosParaComentario = async (usuario, id_tarea, ids_adjuntos) => {
  if (ids_adjuntos.length === 0) return;
  const adjuntos = await adjuntosRepository.obtenerVarios(ids_adjuntos);
  const validos =
    adjuntos.length === ids_adjuntos.length &&
    adjuntos.every((a) => a.id_tarea === id_tarea && a.id_usuario === usuario.id_usuario && a.id_tarea_comentario === null);
  if (!validos) throw datosInvalidos({ ids_adjuntos: "Alguno de los archivos no se puede adjuntar a este comentario" });
};

// Al eliminar un comentario se van también sus archivos. Devuelve los que hay que borrar del disco
// una vez confirmada la transacción (con borrarArchivosDe).
export const deshabilitarDeComentario = async (id_tarea_comentario, connection) => {
  const adjuntos = await adjuntosRepository.listarDeComentario(id_tarea_comentario, connection);
  if (adjuntos.length > 0) {
    await adjuntosRepository.deshabilitar(adjuntos.map((a) => a.id_tarea_adjunto), connection);
  }
  return adjuntos;
};

export const borrarArchivosDe = borrarDelDisco;
