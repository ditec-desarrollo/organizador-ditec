import { useMemo } from "react";
import { Button } from "@mui/material";
import { useNavigate } from "react-router-dom";
import { DragDropContext, Draggable, Droppable } from "@hello-pangea/dnd";
import { useDatos, useUsuario } from "../../context/contextos";
import { claseEstadoTarea } from "../../utils/estados";
import { puedeActualizarTarea } from "../../utils/permisos";
import TarjetaTarea from "./TarjetaTarea";

// La columna de un estado final va de la última finalizada a la primera. Una tarea recién soltada ahí
// puede no tener fecha todavía (la pone el back): se toma como la más reciente.
const momentoFinalizacion = (tarea) => (tarea.fecha_finalizacion ? Date.parse(tarea.fecha_finalizacion) : Infinity);
const ordenarPorFinalizacion = (lista) =>
  [...lista].sort((a, b) => momentoFinalizacion(b) - momentoFinalizacion(a) || b.id_tarea - a.id_tarea);

// Tablero Kanban: una columna por estado de tarea (las columnas salen del catálogo del back).
// Solo se pueden arrastrar las tarjetas que el usuario puede actualizar; el back vuelve a validarlo.
//   onMover(id_tarea, id_etarea, indice) -> lo resuelve hooks/useTareas.js
//   idProyecto -> si el tablero es de un proyecto, el enlace al historial ya lo lleva elegido
// La columna de un estado final muestra solo lo finalizado en los últimos días; lo anterior está en el Historial.
const Tablero = ({ tareas, onMover, mostrarProyecto = true, idProyecto }) => {
  const { usuario } = useUsuario();
  const { catalogos, abrirTarea } = useDatos();
  const navigate = useNavigate();
  const diasFinalizadas = catalogos.configuracion.dias_finalizadas_en_tablero;

  const columnas = useMemo(
    () =>
      catalogos.estadosTarea.map((estado) => {
        const delEstado = tareas.filter((tarea) => tarea.id_etarea === estado.id_etarea);
        return { ...estado, tareas: estado.es_final === 1 ? ordenarPorFinalizacion(delEstado) : delEstado };
      }),
    [catalogos.estadosTarea, tareas],
  );

  const alSoltar = ({ draggableId, source, destination }) => {
    if (!destination) return;
    if (destination.droppableId === source.droppableId && destination.index === source.index) return;
    // Una columna final se ordena por fecha de finalización: reordenarla a mano no cambiaría nada.
    const final = catalogos.estadosTarea.find((e) => String(e.id_etarea) === destination.droppableId)?.es_final === 1;
    if (final && destination.droppableId === source.droppableId) return;
    onMover(Number(draggableId), Number(destination.droppableId), destination.index);
  };

  return (
    <DragDropContext onDragEnd={alSoltar}>
      <div className="org-tablero">
        {columnas.map((columna) => (
          <section key={columna.id_etarea} className={`org-columna ${claseEstadoTarea(columna.id_etarea)}`} aria-label={columna.nombre_etarea}>
            <header className="org-columna__cabecera">
              <span className="org-columna__marca" aria-hidden="true" />
              <h3 className="org-columna__titulo">{columna.nombre_etarea}</h3>
              <span className="org-columna__cantidad">{columna.tareas.length}</span>
            </header>

            <Droppable droppableId={String(columna.id_etarea)}>
              {(zona, estadoZona) => (
                <div
                  ref={zona.innerRef}
                  {...zona.droppableProps}
                  className={`org-columna__lista${estadoZona.isDraggingOver ? " org-columna__lista--sobre" : ""}`}
                >
                  {columna.tareas.map((tarea, indice) => {
                    const movible = puedeActualizarTarea(usuario, tarea);
                    return (
                      <Draggable key={tarea.id_tarea} draggableId={String(tarea.id_tarea)} index={indice} isDragDisabled={!movible}>
                        {(arrastre, estadoArrastre) => (
                          <TarjetaTarea
                            tarea={tarea}
                            mostrarProyecto={mostrarProyecto}
                            onAbrir={abrirTarea}
                            arrastre={arrastre}
                            arrastrando={estadoArrastre.isDragging}
                            fija={!movible}
                          />
                        )}
                      </Draggable>
                    );
                  })}
                  {zona.placeholder}
                  {columna.tareas.length === 0 && !estadoZona.isDraggingOver && <p className="org-columna__vacia">Sin tareas</p>}
                </div>
              )}
            </Droppable>
            {columna.es_final === 1 && (
              <p className="org-columna__nota">
                Solo las de los últimos {diasFinalizadas} días.
                <Button size="small" onClick={() => navigate(idProyecto ? `/historial?id_proyecto=${idProyecto}` : "/historial")}>
                  Ver anteriores
                </Button>
              </p>
            )}
          </section>
        ))}
      </div>
    </DragDropContext>
  );
};

export default Tablero;
