import { avisarError, avisarExito } from "../../utils/avisos";

// Copia el texto aunque el navegador no ofrezca navigator.clipboard (página servida por HTTP en la red interna).
const copiarTexto = async (texto) => {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(texto);
    return;
  }
  const area = document.createElement("textarea");
  area.value = texto;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.appendChild(area);
  area.select();
  const copiado = document.execCommand("copy");
  area.remove();
  if (!copiado) throw new Error("No se pudo copiar");
};

// Número de la tarea (#123) para nombrarla rápido. Al tocarlo se copia al portapapeles.
// `grande`: versión para el título del detalle.
// `soloTexto`: mismo aspecto pero sin copiar, para filas que ya son un botón (un botón no puede ir dentro de otro).
// Corta el clic y el Enter para que no abran el detalle de la tarjeta o la fila que lo contiene.
const NumeroTarea = ({ id, grande = false, soloTexto = false }) => {
  const texto = `#${id}`;

  if (soloTexto) return <span className="org-numero-tarea org-numero-tarea--texto">{texto}</span>;

  const copiar = async (evento) => {
    evento.stopPropagation();
    try {
      await copiarTexto(texto);
      avisarExito(`Se copió ${texto}`);
    } catch {
      avisarError("Probá seleccionando el número a mano.", "No se pudo copiar");
    }
  };

  return (
    <button
      type="button"
      className={`org-numero-tarea${grande ? " org-numero-tarea--grande" : ""}`}
      onClick={copiar}
      // Solo Enter y espacio (activan el botón); Escape tiene que seguir cerrando el detalle.
      onKeyDown={(evento) => {
        if (evento.key === "Enter" || evento.key === " ") evento.stopPropagation();
      }}
      title={`Copiar ${texto}`}
      aria-label={`Tarea ${texto}. Copiar el número`}
    >
      {texto}
    </button>
  );
};

export default NumeroTarea;
