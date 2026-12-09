import { useEffect, useState } from "react";
import { tareasApi } from "../services/api";
import { avisarError } from "../utils/avisos";

// Los adjuntos se piden con el token (no hay carpeta pública), y una etiqueta <img> o un enlace
// común no lo mandan. Por eso se bajan con axios y se muestran desde una URL temporal del
// navegador. Es el mismo recurso que usa Movilidad para los archivos protegidos.

// URL temporal de un adjunto, para usarla en un <img>. Se libera sola al desmontar.
//   const { url, error } = useArchivoAdjunto(adjunto);
export const useArchivoAdjunto = (adjunto, { activa = true } = {}) => {
  const [estado, setEstado] = useState({ url: null, error: false });
  const { id_tarea, id_tarea_adjunto } = adjunto;

  useEffect(() => {
    if (!activa) return undefined;
    let vigente = true;
    let creada = null;

    tareasApi
      .archivoDeAdjunto(id_tarea, id_tarea_adjunto)
      .then((archivo) => {
        if (!vigente) return;
        creada = URL.createObjectURL(archivo);
        setEstado({ url: creada, error: false });
      })
      .catch(() => {
        if (vigente) setEstado({ url: null, error: true });
      });

    return () => {
      vigente = false;
      if (creada) URL.revokeObjectURL(creada);
    };
  }, [id_tarea, id_tarea_adjunto, activa]);

  return estado;
};

const UN_MINUTO = 60 * 1000;

// Abre un adjunto en una pestaña nueva. La pestaña se abre antes de pedir el archivo:
// si se abriera después, el navegador la bloquearía por no venir directo de un clic.
export const abrirAdjunto = async (adjunto) => {
  const pestana = window.open("", "_blank");
  try {
    const archivo = await tareasApi.archivoDeAdjunto(adjunto.id_tarea, adjunto.id_tarea_adjunto);
    const url = URL.createObjectURL(archivo);
    // La URL temporal se libera sola: para entonces la pestaña ya cargó el archivo.
    setTimeout(() => URL.revokeObjectURL(url), UN_MINUTO);
    if (pestana) {
      pestana.opener = null;
      pestana.location.href = url;
    } else {
      // El navegador no dejó abrir la pestaña: se descarga con su nombre original.
      const enlace = document.createElement("a");
      enlace.href = url;
      enlace.download = adjunto.nombre_original;
      enlace.click();
    }
  } catch (error) {
    pestana?.close();
    avisarError(error, "No se pudo abrir el archivo");
  }
};

export default useArchivoAdjunto;
