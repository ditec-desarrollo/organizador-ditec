import { useState } from "react";
import { Button } from "@mui/material";
import UploadRoundedIcon from "@mui/icons-material/UploadRounded";
import { confirmarBorrado } from "../../common/alerta";
import { useDatos, useUsuario } from "../../context/contextos";
import { useConsulta } from "../../hooks/useConsulta";
import { tareasApi } from "../../services/api";
import { avisarError, avisarExito } from "../../utils/avisos";
import { Consulta, EstadoVacio } from "../ui/Estados";
import ItemAdjunto from "./ItemAdjunto";
import SelectorDeArchivos from "./SelectorDeArchivos";

// Solapa "Archivos" del detalle de una tarea: todos sus adjuntos (también los que se subieron
// dentro de un comentario) y el formulario para sumar más.
//   puedeAdjuntar  -> false si la tarea o el proyecto están archivados
//   puedeGestionar -> quien gestiona el proyecto puede eliminar cualquier archivo; el resto, solo los suyos
const AdjuntosTarea = ({ idTarea, puedeAdjuntar, puedeGestionar }) => {
  const { usuario } = useUsuario();
  const { refrescar } = useDatos();
  const consulta = useConsulta(() => tareasApi.adjuntos(idTarea), [idTarea]);
  const [elegidos, setElegidos] = useState([]);
  const [subiendo, setSubiendo] = useState(false);
  // Cambia con cada subida: reinicia el selector para que no queden a la vista los avisos de la elección anterior.
  const [subidas, setSubidas] = useState(0);

  const subir = async (evento) => {
    evento.preventDefault();
    if (elegidos.length === 0) return;
    setSubiendo(true);
    try {
      const { adjuntos } = await tareasApi.adjuntar(idTarea, elegidos);
      consulta.setDatos(adjuntos);
      setElegidos([]);
      setSubidas((cantidad) => cantidad + 1);
      avisarExito(elegidos.length === 1 ? "Archivo adjuntado" : "Archivos adjuntados");
      // Cambió la cantidad de archivos: se actualizan el contador de la solapa y la tarjeta del tablero.
      refrescar();
    } catch (error) {
      avisarError(error, "No se pudieron subir los archivos");
    } finally {
      setSubiendo(false);
    }
  };

  const eliminar = async (adjunto) => {
    const { isConfirmed } = await confirmarBorrado({
      title: "¿Eliminar el archivo?",
      text: `"${adjunto.nombre_original}" se borra y no se puede recuperar.`,
    });
    if (!isConfirmed) return;
    try {
      consulta.setDatos(await tareasApi.eliminarAdjunto(idTarea, adjunto.id_tarea_adjunto));
      refrescar();
    } catch (error) {
      avisarError(error);
    }
  };

  const puedeEliminar = (adjunto) => puedeAdjuntar && (puedeGestionar || adjunto.id_usuario === usuario.id_usuario);

  return (
    <>
      <Consulta consulta={consulta}>
        {(adjuntos) =>
          adjuntos.length === 0 ? (
            <EstadoVacio titulo="Todavía no hay archivos" texto="Acá aparecen las imágenes y los PDF que se adjuntan a la tarea o a sus comentarios." />
          ) : (
            <div className="org-adjuntos">
              {adjuntos.map((adjunto) => (
                <ItemAdjunto
                  key={adjunto.id_tarea_adjunto}
                  adjunto={adjunto}
                  conAutor
                  onEliminar={puedeEliminar(adjunto) ? eliminar : undefined}
                />
              ))}
            </div>
          )
        }
      </Consulta>

      {puedeAdjuntar ? (
        <form onSubmit={subir} className="d-flex flex-column gap-2 mt-3" noValidate>
          <SelectorDeArchivos key={subidas} archivos={elegidos} onChange={setElegidos} deshabilitado={subiendo} />
          {elegidos.length > 0 && (
            <div className="d-flex justify-content-end">
              <Button type="submit" variant="contained" startIcon={<UploadRoundedIcon />} disabled={subiendo}>
                {subiendo ? "Subiendo…" : elegidos.length === 1 ? "Subir archivo" : `Subir ${elegidos.length} archivos`}
              </Button>
            </div>
          )}
        </form>
      ) : (
        <p className="org-lista__meta mt-3">La tarea está archivada: no admite archivos nuevos.</p>
      )}
    </>
  );
};

export default AdjuntosTarea;
