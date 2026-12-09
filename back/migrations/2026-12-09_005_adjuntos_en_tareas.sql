-- Archivos adjuntos en las tareas (imágenes y PDF), sueltos o dentro de un comentario.
-- Ejecutar en la base organizador_smt (desarrollo y producción) con `npm run migrar`.
--
-- Solo agrega una tabla y un tipo de notificación: no modifica nada existente,
-- así que el back anterior sigue funcionando.

-- ───────────── Adjuntos de cada tarea ─────────────
-- Acá van los datos del archivo; el archivo en sí se guarda en disco, en
-- <ADJUNTOS_DIR>/<id_tarea>/<nombre_guardado>.
-- nombre_guardado es un nombre al azar: el nombre original solo se muestra, nunca se usa para armar una ruta.
-- Si id_tarea_comentario tiene valor, el archivo se adjuntó al escribir ese comentario.
-- Al eliminarlo se pone habilita = 0 (queda registrado quién subió qué) y se borra el archivo del disco.
CREATE TABLE tarea_adjunto (
  id_tarea_adjunto     INT           NOT NULL AUTO_INCREMENT,
  id_tarea             INT           NOT NULL,
  id_tarea_comentario  INT               NULL,            -- comentario al que pertenece, si se adjuntó en uno
  id_usuario           INT           NOT NULL,            -- quién lo subió
  nombre_original      VARCHAR(255)  NOT NULL,            -- como se llamaba en la máquina de quien lo subió
  nombre_guardado      VARCHAR(80)   NOT NULL,            -- nombre al azar con el que quedó en disco
  tipo_mime            VARCHAR(100)  NOT NULL,            -- con qué tipo se sirve (sale de una lista fija)
  tamano               INT UNSIGNED  NOT NULL,            -- en bytes
  habilita             TINYINT(1)    NOT NULL DEFAULT 1,
  fecha_alta           DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fecha_modificacion   DATETIME          NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id_tarea_adjunto),
  UNIQUE KEY uq_tarea_adjunto_nombre_guardado (nombre_guardado),
  KEY idx_tarea_adjunto_tarea (id_tarea, habilita),
  KEY idx_tarea_adjunto_comentario (id_tarea_comentario),
  CONSTRAINT fk_tadjunto_tarea FOREIGN KEY (id_tarea) REFERENCES tarea (id_tarea),
  CONSTRAINT fk_tadjunto_comentario FOREIGN KEY (id_tarea_comentario) REFERENCES tarea_comentario (id_tarea_comentario),
  CONSTRAINT fk_tadjunto_usuario FOREIGN KEY (id_usuario) REFERENCES usuario (id_usuario)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO tipo_notificacion (id_tnotificacion, nombre_tnotificacion) VALUES
  (8, 'Archivo adjunto');
