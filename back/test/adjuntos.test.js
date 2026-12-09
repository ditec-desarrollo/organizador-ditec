// Reglas de los archivos adjuntos que se pueden probar sin base de datos:
// qué tipos pasan, cómo se nombran y ubican en disco, y cómo responde la recepción de archivos.
import "./preparar.js";
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import express from "express";

const { EXTENSIONES_DE_ADJUNTO, MAXIMO_POR_ENVIO, cabeceraDeNombre, nombreAlAzar, nombreOriginalSeguro, reconocerAdjunto, rutaDeAdjunto } =
  await import("../utils/adjuntos.js");
const { recibirArchivos } = await import("../middlewares/recibirArchivos.js");
const { manejoErrores } = await import("../middlewares/manejoErrores.js");
const { datosComentario } = await import("../validations/tareasValidation.js");
const { default: CustomError } = await import("../utils/customError.js");

// Comienzos reales de cada tipo de archivo, con relleno.
const con = (bytes, total = 64) => Buffer.concat([Buffer.from(bytes), Buffer.alloc(total)]);
const JPEG = con([0xff, 0xd8, 0xff, 0xe0]);
const PNG = con([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const GIF = con(Buffer.from("GIF89a"));
const WEBP = Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBP"), Buffer.alloc(32)]);
const PDF = con(Buffer.from("%PDF-1.7\n"));
const EJECUTABLE = con(Buffer.from("MZ")); // así empieza un .exe de Windows
const HTML = Buffer.from("<html><script>alert(1)</script></html>");

test("se aceptan imágenes y PDF cuyo contenido coincide con la extensión", () => {
  assert.deepEqual(reconocerAdjunto("foto.jpg", JPEG), { extension: ".jpg", mime: "image/jpeg" });
  assert.deepEqual(reconocerAdjunto("foto.JPEG", JPEG), { extension: ".jpeg", mime: "image/jpeg" });
  assert.deepEqual(reconocerAdjunto("captura.png", PNG), { extension: ".png", mime: "image/png" });
  assert.deepEqual(reconocerAdjunto("animado.gif", GIF), { extension: ".gif", mime: "image/gif" });
  assert.deepEqual(reconocerAdjunto("liviana.webp", WEBP), { extension: ".webp", mime: "image/webp" });
  assert.deepEqual(reconocerAdjunto("Informe técnico.PDF", PDF), { extension: ".pdf", mime: "application/pdf" });
  assert.deepEqual(EXTENSIONES_DE_ADJUNTO, [".jpg", ".jpeg", ".png", ".gif", ".webp", ".pdf"]);
});

test("se rechaza lo que no es imagen ni PDF, aunque tenga la extensión cambiada", () => {
  assert.equal(reconocerAdjunto("virus.exe", EJECUTABLE), null, "extensión no permitida");
  assert.equal(reconocerAdjunto("virus.jpg", EJECUTABLE), null, "un ejecutable renombrado a .jpg");
  assert.equal(reconocerAdjunto("pagina.png", HTML), null, "HTML disfrazado de imagen");
  assert.equal(reconocerAdjunto("foto.jpg", PNG), null, "el contenido es de otro tipo que la extensión");
  assert.equal(reconocerAdjunto("planilla.xlsx", con(Buffer.from("PK"))), null);
  assert.equal(reconocerAdjunto("dibujo.svg", Buffer.from("<svg></svg>")), null, "un SVG puede traer scripts");
  assert.equal(reconocerAdjunto("sin-extension", JPEG), null);
  assert.equal(reconocerAdjunto("vacio.pdf", Buffer.alloc(0)), null);
  assert.equal(reconocerAdjunto("foto.jpg", "no es un buffer"), null);
  assert.equal(reconocerAdjunto("foto.jpg.exe", JPEG), null, "manda la última extensión");
});

test("el nombre en disco es al azar y no depende del nombre original", () => {
  const nombres = new Set(Array.from({ length: 200 }, () => nombreAlAzar(".png")));
  assert.equal(nombres.size, 200, "no se repiten");
  for (const nombre of nombres) assert.match(nombre, /^[a-f0-9]{32}\.png$/);
});

test("el nombre original se limpia: sin carpetas ni caracteres de control", () => {
  assert.equal(nombreOriginalSeguro("../../etc/passwd"), "passwd");
  assert.equal(nombreOriginalSeguro("C:\\Users\\alguien\\Escritorio\\foto final.png"), "foto final.png");
  assert.equal(nombreOriginalSeguro("informe\u0000\n.pdf"), "informe.pdf");
  assert.equal(nombreOriginalSeguro("Presupuesto año 2026 – versión.pdf"), "Presupuesto año 2026 – versión.pdf");
  assert.equal(nombreOriginalSeguro(""), "archivo");
  assert.equal(nombreOriginalSeguro(undefined), "archivo");
  const largo = nombreOriginalSeguro(`${"a".repeat(400)}.pdf`);
  assert.equal(largo.length, 255);
  assert.ok(largo.endsWith(".pdf"), "al acortar se conserva la extensión");
});

test("la ruta en disco solo se arma con un id entero y un nombre generado por el back", () => {
  const base = path.join("almacen", "adjuntos");
  const nombre = nombreAlAzar(".pdf");
  assert.equal(rutaDeAdjunto(base, 98, nombre), path.join(base, "98", nombre));
  for (const malo of ["../../etc/passwd", "..\\..\\clave.pem", "foto.png", `${"a".repeat(32)}.exe`, `../${nombre}`, "", null]) {
    assert.throws(() => rutaDeAdjunto(base, 98, malo), /inválida/, String(malo));
  }
  for (const id of [0, -1, 1.5, "98", null, undefined]) {
    assert.throws(() => rutaDeAdjunto(base, id, nombre), /inválida/, String(id));
  }
});

test("la cabecera para servir el archivo no se rompe con comillas ni acentos", () => {
  const cabecera = cabeceraDeNombre('informe "final" año.pdf');
  assert.ok(cabecera.startsWith('inline; filename="informe _final_ a_o.pdf"'));
  assert.ok(cabecera.endsWith("filename*=UTF-8''informe%20%22final%22%20a%C3%B1o.pdf"));
  assert.ok(!/[\r\n]/.test(cabeceraDeNombre("a\r\nSet-Cookie: x=1.pdf")), "no se pueden inyectar cabeceras");
});

test("comentario: el texto es obligatorio salvo que lleve archivos", () => {
  assert.deepEqual(datosComentario({ comentario: " Hola " }), { comentario: "Hola", ids_mencionados: [], ids_adjuntos: [] });
  assert.deepEqual(datosComentario({ ids_adjuntos: [7, 7, 9] }), { comentario: "", ids_mencionados: [], ids_adjuntos: [7, 9] });
  const sinNada = (() => {
    try {
      datosComentario({ comentario: "   " });
    } catch (error) {
      return error;
    }
  })();
  assert.ok(sinNada instanceof CustomError && sinNada.errores.comentario, "sin texto ni archivos no es un comentario");
  for (const ids_adjuntos of ["7", [1, "x"], [0], Array.from({ length: MAXIMO_POR_ENVIO + 1 }, (_, i) => i + 1)]) {
    assert.throws(() => datosComentario({ comentario: "Hola", ids_adjuntos }), (error) => Boolean(error.errores?.ids_adjuntos));
  }
});

// ───────────── Recepción de archivos (multer de verdad, sin base) ─────────────

let servidor;
let url;

before(async () => {
  const app = express();
  app.post("/subir", recibirArchivos("archivos"), (req, res) => {
    res.json(req.files.map((archivo) => ({ nombre: archivo.originalname, bytes: archivo.size, enMemoria: Buffer.isBuffer(archivo.buffer) })));
  });
  app.use(manejoErrores);
  await new Promise((resolve) => {
    servidor = app.listen(0, "127.0.0.1", resolve);
  });
  url = `http://127.0.0.1:${servidor.address().port}/subir`;
});

after(() => new Promise((resolve) => servidor.close(resolve)));

const enviar = (archivos, campo = "archivos") => {
  const formulario = new FormData();
  for (const [nombre, contenido] of archivos) formulario.append(campo, new Blob([contenido]), nombre);
  return fetch(url, { method: "POST", body: formulario });
};

test("recibe varios archivos en memoria y respeta los nombres con acentos", async () => {
  const respuesta = await enviar([["Informe técnico ñandú.pdf", PDF], ["foto.png", PNG]]);
  assert.equal(respuesta.status, 200);
  assert.deepEqual(await respuesta.json(), [
    { nombre: "Informe técnico ñandú.pdf", bytes: PDF.length, enMemoria: true },
    { nombre: "foto.png", bytes: PNG.length, enMemoria: true },
  ]);
});

test("un archivo más grande que el máximo responde 413 con un mensaje claro", async () => {
  const respuesta = await enviar([["enorme.pdf", Buffer.alloc(5 * 1024 * 1024 + 1)]]);
  assert.equal(respuesta.status, 413);
  assert.deepEqual(await respuesta.json(), { message: "Cada archivo puede pesar hasta 5 MB" });
});

test("más archivos que el máximo por envío, o en otro campo, responde 400", async () => {
  const muchos = await enviar(Array.from({ length: MAXIMO_POR_ENVIO + 1 }, (_, i) => [`foto-${i}.png`, PNG]));
  assert.equal(muchos.status, 400);
  assert.ok((await muchos.json()).errores.archivos);

  const otroCampo = await enviar([["foto.png", PNG]], "adjunto");
  assert.equal(otroCampo.status, 400);
});

test("si el pedido no es multipart responde 415", async () => {
  const respuesta = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
  assert.equal(respuesta.status, 415);
});
