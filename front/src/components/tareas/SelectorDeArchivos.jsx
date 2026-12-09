import { useRef, useState } from "react";
import { Button, Chip } from "@mui/material";
import AttachFileRoundedIcon from "@mui/icons-material/AttachFileRounded";
import { useDatos } from "../../context/contextos";
import { mostrarTamano, reglasDeAdjuntos, revisarArchivos, textoDeReglas } from "../../utils/adjuntos";

// Botón para elegir archivos y lista de los elegidos, cada uno con su "quitar".
// Lo usan la solapa Archivos y el formulario de comentarios. No sube nada: solo arma la lista
// (`archivos` / `onChange`); quien lo usa decide cuándo subirlos.
// Revisa tipo, tamaño y cantidad con las mismas reglas que el back y muestra por qué rechaza cada uno.
const SelectorDeArchivos = ({ archivos, onChange, deshabilitado = false, etiqueta = "Adjuntar archivos" }) => {
  const { catalogos } = useDatos();
  const reglas = reglasDeAdjuntos(catalogos);
  const entrada = useRef(null);
  const [errores, setErrores] = useState([]);

  const alElegir = (evento) => {
    const revision = revisarArchivos([...evento.target.files], reglas, archivos.length);
    setErrores(revision.errores);
    if (revision.aceptados.length > 0) onChange([...archivos, ...revision.aceptados]);
    // Se limpia para que elegir de nuevo el mismo archivo vuelva a disparar el cambio.
    evento.target.value = "";
  };

  const quitar = (indice) => {
    setErrores([]);
    onChange(archivos.filter((_, i) => i !== indice));
  };

  return (
    <div className="org-selector">
      <input
        ref={entrada}
        type="file"
        multiple
        hidden
        accept={reglas.extensiones.join(",")}
        onChange={alElegir}
        aria-label={etiqueta}
      />
      <div className="org-selector__fila">
        <Button
          size="small"
          variant="outlined"
          startIcon={<AttachFileRoundedIcon />}
          onClick={() => entrada.current.click()}
          disabled={deshabilitado || archivos.length >= reglas.maximo_por_envio}
        >
          {etiqueta}
        </Button>
        <span className="org-lista__meta">{textoDeReglas(reglas)}</span>
      </div>

      {archivos.length > 0 && (
        <div className="org-selector__elegidos">
          {archivos.map((archivo, indice) => (
            <Chip
              key={`${archivo.name}-${archivo.size}-${indice}`}
              size="small"
              label={`${archivo.name} · ${mostrarTamano(archivo.size)}`}
              onDelete={deshabilitado ? undefined : () => quitar(indice)}
            />
          ))}
        </div>
      )}

      {errores.length > 0 && (
        <ul className="org-selector__errores" role="alert">
          {errores.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default SelectorDeArchivos;
