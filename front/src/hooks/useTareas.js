import { useCallback } from "react";
import { useDatos } from "../context/contextos";
import { tareasApi } from "../services/api";
import { avisarError } from "../utils/avisos";
import { useConsulta } from "./useConsulta";

// "123" o "#123" -> "123". Cualquier otra búsqueda -> null.
const numeroBuscado = (texto) => /^#?\s*(\d+)$/.exec(texto ?? "")?.[1] ?? null;

// El back busca solo en el título y en el proyecto. Si se escribió un número, se piden las tareas
// sin la búsqueda (con el resto de los filtros) y se filtra acá: la tarea con ese número, más las que
// lo tengan en el título o en el proyecto (lo mismo que hubiera encontrado el back).
const listarTareas = async (filtros) => {
  const numero = numeroBuscado(filtros.buscar);
  if (!numero) return tareasApi.listar(filtros);

  const texto = filtros.buscar.toLowerCase();
  const tareas = await tareasApi.listar({ ...filtros, buscar: "", limite: 2000 });
  return tareas.filter(
    (t) =>
      String(t.id_tarea) === numero ||
      t.titulo?.toLowerCase().includes(texto) ||
      t.nombre_proyecto?.toLowerCase().includes(texto),
  );
};

// Tareas según los filtros + la acción de mover una tarjeta del tablero.
export const useTareas = (filtros) => {
  const { refrescar, catalogos } = useDatos();
  const consulta = useConsulta(() => listarTareas(filtros), [JSON.stringify(filtros)]);
  const { datos: tareas, setDatos, recargar } = consulta;

  // Mueve la tarea a la columna `id_etarea`, en la posición `indice` (entre las tarjetas visibles).
  // Primero se actualiza la pantalla y después se guarda; si el back lo rechaza, se vuelve atrás.
  const mover = useCallback(
    async (id_tarea, id_etarea, indice) => {
      const anteriores = tareas;
      const movida = tareas.find((t) => t.id_tarea === id_tarea);
      if (!movida) return;

      const estado = catalogos.estadosTarea.find((e) => e.id_etarea === id_etarea);
      const columna = tareas.filter((t) => t.id_etarea === id_etarea && t.id_tarea !== id_tarea);
      columna.splice(indice, 0, {
        ...movida,
        id_etarea,
        nombre_etarea: estado?.nombre_etarea ?? movida.nombre_etarea,
        es_final: estado?.es_final ?? movida.es_final,
        porcentaje_avance: estado?.es_final === 1 ? 100 : movida.porcentaje_avance,
        // Igual que el back: la fecha se pone al entrar a un estado final y se borra al salir.
        // La columna final se ordena por esta fecha, así la recién finalizada queda primera.
        fecha_finalizacion: estado?.es_final === 1 ? (movida.fecha_finalizacion ?? new Date().toISOString()) : null,
      });
      const resto = tareas.filter((t) => t.id_etarea !== id_etarea && t.id_tarea !== id_tarea);
      setDatos([...resto, ...columna]);

      try {
        await tareasApi.mover(id_tarea, { id_etarea, ids_columna: columna.map((t) => t.id_tarea) });
        // Avisa al resto de la app (indicadores, historial, notificaciones) que algo cambió.
        refrescar();
      } catch (error) {
        setDatos(anteriores);
        avisarError(error, "No se pudo mover la tarea");
        recargar();
      }
    },
    [tareas, catalogos.estadosTarea, setDatos, refrescar, recargar],
  );

  return { ...consulta, tareas, mover };
};

export default useTareas;
