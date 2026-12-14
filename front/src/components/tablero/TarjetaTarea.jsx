import EventRoundedIcon from "@mui/icons-material/EventRounded";
import AttachFileRoundedIcon from "@mui/icons-material/AttachFileRounded";
import { clasePrioridad } from "../../utils/estados";
import { alertaVencimiento, textoVencimiento } from "../../utils/fechas";
import BarraAvance from "../ui/BarraAvance";
import { ChipPrioridad } from "../ui/Chips";
import NumeroTarea from "../ui/NumeroTarea";
import ResponsablesTarea from "../ui/ResponsablesTarea";

const CLASE_VENCIMIENTO = { vencida: "org-dato--alerta", proxima: "org-dato--aviso" };

// Tarjeta del tablero. El borde izquierdo toma el color de la prioridad.
// `arrastre` son las props que entrega @hello-pangea/dnd (ref, draggableProps, dragHandleProps).
const TarjetaTarea = ({ tarea, mostrarProyecto, onAbrir, arrastre, arrastrando = false, fija = false }) => (
  <article
    ref={arrastre?.innerRef}
    {...arrastre?.draggableProps}
    {...arrastre?.dragHandleProps}
    className={`org-tarjeta ${clasePrioridad(tarea.id_prioridad)}${arrastrando ? " org-tarjeta--arrastrando" : ""}${fija ? " org-tarjeta--fija" : ""}`}
    onClick={() => onAbrir(tarea.id_tarea)}
    onKeyDown={(evento) => {
      // Enter abre el detalle; la barra espaciadora queda para arrastrar con el teclado.
      if (evento.key === "Enter") onAbrir(tarea.id_tarea);
    }}
    tabIndex={0}
    aria-label={`Tarea #${tarea.id_tarea}: ${tarea.titulo}`}
  >
    <div>
      <div className="org-tarjeta__encabezado">
        <h4 className="org-tarjeta__titulo">{tarea.titulo}</h4>
        <NumeroTarea id={tarea.id_tarea} />
      </div>
      {mostrarProyecto && <p className="org-tarjeta__proyecto">{tarea.nombre_proyecto}</p>}
    </div>

    <div className="org-tarjeta__fila">
      <ChipPrioridad id={tarea.id_prioridad} nombre={tarea.nombre_prioridad} />
      <span className={`org-dato ${CLASE_VENCIMIENTO[alertaVencimiento(tarea)] ?? ""}`}>
        <EventRoundedIcon />
        {textoVencimiento(tarea)}
      </span>
    </div>

    <BarraAvance valor={tarea.porcentaje_avance} />

    <div className="org-tarjeta__fila">
      <ResponsablesTarea responsables={tarea.responsables} />
      {tarea.total_adjuntos > 0 && (
        <span className="org-dato" title={tarea.total_adjuntos === 1 ? "1 archivo adjunto" : `${tarea.total_adjuntos} archivos adjuntos`}>
          <AttachFileRoundedIcon />
          {tarea.total_adjuntos}
        </span>
      )}
    </div>
  </article>
);

export default TarjetaTarea;
