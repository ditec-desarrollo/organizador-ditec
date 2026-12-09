import { IconButton, Skeleton, Tooltip } from "@mui/material";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import PictureAsPdfOutlinedIcon from "@mui/icons-material/PictureAsPdfOutlined";
import BrokenImageOutlinedIcon from "@mui/icons-material/BrokenImageOutlined";
import { abrirAdjunto, useArchivoAdjunto } from "../../hooks/useArchivoAdjunto";
import { esImagen, mostrarTamano } from "../../utils/adjuntos";
import { mostrarFechaHora } from "../../utils/fechas";

// Vista previa de una imagen adjunta. Se baja con el token (ver useArchivoAdjunto).
const Miniatura = ({ adjunto }) => {
  const { url, error } = useArchivoAdjunto(adjunto);
  if (error) return <BrokenImageOutlinedIcon aria-label="No se pudo cargar la imagen" />;
  if (!url) return <Skeleton variant="rounded" animation="wave" width="100%" height="100%" />;
  return <img src={url} alt="" />;
};

// Un archivo adjunto: miniatura (o ícono de PDF), nombre que lo abre en una pestaña nueva y sus datos.
//   conAutor    -> muestra quién lo subió y cuándo (en la solapa Archivos; en un comentario ya se ve arriba)
//   onEliminar  -> si se pasa, muestra el botón de eliminar
const ItemAdjunto = ({ adjunto, conAutor = false, onEliminar }) => (
  <div className="org-adjunto">
    <button
      type="button"
      className="org-adjunto__vista"
      onClick={() => abrirAdjunto(adjunto)}
      aria-label={`Abrir ${adjunto.nombre_original}`}
    >
      {esImagen(adjunto) ? <Miniatura adjunto={adjunto} /> : <PictureAsPdfOutlinedIcon />}
    </button>

    <div className="org-adjunto__datos">
      <button type="button" className="org-adjunto__nombre" onClick={() => abrirAdjunto(adjunto)} title={adjunto.nombre_original}>
        {adjunto.nombre_original}
      </button>
      <span className="org-lista__meta">
        {mostrarTamano(adjunto.tamano)}
        {conAutor && ` · ${adjunto.nombre_usuario} · ${mostrarFechaHora(adjunto.fecha_alta)}`}
        {conAutor && adjunto.id_tarea_comentario ? " · en un comentario" : ""}
      </span>
    </div>

    {onEliminar && (
      <Tooltip title="Eliminar archivo">
        <IconButton size="small" onClick={() => onEliminar(adjunto)} aria-label={`Eliminar ${adjunto.nombre_original}`}>
          <DeleteOutlineRoundedIcon fontSize="small" />
        </IconButton>
      </Tooltip>
    )}
  </div>
);

export default ItemAdjunto;
