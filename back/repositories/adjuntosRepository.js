import { consultar, TABLA_PERSONA } from "../config/dbOrganizador.js";
import { nombreCompleto } from "./usuariosRepository.js";

// Lo que se muestra de un adjunto. nombre_guardado (el nombre en disco) no sale de acá:
// solo lo usa el back para encontrar el archivo.
const SELECT_ADJUNTO = `
  SELECT
    a.id_tarea_adjunto,
    a.id_tarea,
    a.id_tarea_comentario,
    a.id_usuario,
    ${nombreCompleto("p")} AS nombre_usuario,
    a.nombre_original,
    a.tipo_mime,
    a.tamano,
    a.fecha_alta
  FROM tarea_adjunto a
  INNER JOIN usuario u ON u.id_usuario = a.id_usuario
  LEFT JOIN ${TABLA_PERSONA} p ON p.id_persona = u.id_persona`;

const marcas = (ids) => ids.map(() => "?").join(", ");

export const insertar = async (datos, connection) => {
  const resultado = await consultar(
    `INSERT INTO tarea_adjunto (id_tarea, id_usuario, nombre_original, nombre_guardado, tipo_mime, tamano)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [datos.id_tarea, datos.id_usuario, datos.nombre_original, datos.nombre_guardado, datos.tipo_mime, datos.tamano],
    connection,
  );
  return resultado.insertId;
};

// Todos los archivos de la tarea, incluidos los que se adjuntaron en un comentario. Los más nuevos primero.
export const listarDeTarea = (id_tarea, connection) =>
  consultar(
    `${SELECT_ADJUNTO}
     WHERE a.id_tarea = ? AND a.habilita = 1
     ORDER BY a.fecha_alta DESC, a.id_tarea_adjunto DESC`,
    [id_tarea],
    connection,
  );

// Un adjunto con su nombre en disco, para servirlo o borrarlo. null si no existe o fue eliminado.
export const obtener = async (id_tarea_adjunto, connection) => {
  const filas = await consultar(
    `SELECT id_tarea_adjunto, id_tarea, id_tarea_comentario, id_usuario, nombre_original, nombre_guardado, tipo_mime, tamano
     FROM tarea_adjunto
     WHERE id_tarea_adjunto = ? AND habilita = 1
     LIMIT 1`,
    [id_tarea_adjunto],
    connection,
  );
  return filas[0] ?? null;
};

export const obtenerVarios = (ids, connection) =>
  consultar(
    `SELECT id_tarea_adjunto, id_tarea, id_tarea_comentario, id_usuario, nombre_original, nombre_guardado
     FROM tarea_adjunto
     WHERE habilita = 1 AND id_tarea_adjunto IN (${marcas(ids)})`,
    ids,
    connection,
  );

export const listarDeComentario = (id_tarea_comentario, connection) =>
  consultar(
    `SELECT id_tarea_adjunto, id_tarea, nombre_original, nombre_guardado
     FROM tarea_adjunto
     WHERE id_tarea_comentario = ? AND habilita = 1`,
    [id_tarea_comentario],
    connection,
  );

// Deja los adjuntos como parte de un comentario.
export const vincularAComentario = (ids, id_tarea_comentario, connection) =>
  consultar(
    `UPDATE tarea_adjunto SET id_tarea_comentario = ? WHERE id_tarea_adjunto IN (${marcas(ids)})`,
    [id_tarea_comentario, ...ids],
    connection,
  );

// Borrado lógico: la fila queda (se conserva quién subió qué). El archivo lo borra el service.
export const deshabilitar = (ids, connection) =>
  consultar(`UPDATE tarea_adjunto SET habilita = 0 WHERE id_tarea_adjunto IN (${marcas(ids)})`, ids, connection);
