// backend/controllers/chatAgenteController.js
const Servicio = require("../models/Servicio");
const Cita = require("../models/Cita");

const sesiones = new Map();
let ultimaCotizacionGlobal = null;
const CATEGORIAS = [
  { key: "EST", nombre: "Estructuras Metálicas" },
  { key: "ACA", nombre: "Acabados" },
  { key: "CIV", nombre: "Obra Civil" },
];

function obtenerCategoriaServicio(idServicio = "") {
  const prefijo = idServicio.trim().toUpperCase().slice(0, 3);
  const encontrada = CATEGORIAS.find((c) => c.key === prefijo);
  return encontrada ? encontrada.nombre : "Construcción y Obra";
}

function formatearCOP(valor) {
  if (typeof valor !== "number" || Number.isNaN(valor)) return "$0";
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(valor);
}

function generarIdCita() {
  const fecha = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const aleatorio = Math.floor(1000 + Math.random() * 9000);
  return `CITA-${fecha}-${aleatorio}`;
}

function normalizarTexto(txt = "") {
  return txt
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function extraerNombreLimpio(textoOriginal) {
  const matchExplicito = textoOriginal.match(
    /(?:me llamo|soy|nombre[:\s]+)([a-záéíóúñ\s]{2,45})/i
  );
  let candidato = matchExplicito ? matchExplicito[1] : textoOriginal;

  candidato = candidato
    .split(
      /\b(?:celular|cel|telefono|tel|correo|email|e-mail|localidad|barrio|direccion|dir|fecha)\b/i
    )[0]
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, "")
    .replace(/\b3\d{9}\b/g, "")
    .replace(/[,;:\-\d]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (candidato.length >= 2 && candidato.length <= 50) {
    return candidato
      .split(" ")
      .map((p) => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase())
      .join(" ");
  }
  return "";
}

exports.procesarMensaje = async (req, res) => {
  try {
    const { message, sessionId = "default" } = req.body;
    if (!message || !message.trim()) {
      return res.status(400).json({ reply: "Por favor escribe tu consulta para ayudarte." });
    }

    const textoOriginal = message.trim();
    const textoNorm = normalizarTexto(textoOriginal);

    const estadoSesion = sesiones.get(sessionId) || {
      paso: null, // null | 'esperando_confirmacion_visita' | 'esperando_datos_cita'
      ultimoServicio: null,
      ultimosServicios: [],
      ultimaCantidad: null,
      ultimoSubtotal: null,
      ultimoTotalConIva: null,
      resumenMultiple: null,
      datosParciales: {},
      citaRegistradaReciente: false,
    };

    // 1. Detectar despedidas o agradecimientos finales
    if (
      /^(?:muchas\s+)?gracias[!.]*$/i.test(textoNorm) ||
      /\b(?:hasta luego|adios|chao|feliz dia|feliz tarde|feliz noche|nos vemos)\b/i.test(textoNorm)
    ) {
      sesiones.delete(sessionId);
      return res.json({
        reply:
          "Con mucho gusto. Gracias por comunicarte con Neoconstrucciones Integrales S.A.S. Si necesitas otra cotización o asesoría en el futuro, aquí estaremos para ayudarte. ¡Que tengas un excelente día!",
      });
    }

    // 1b. Si ya se registró una cita recientemente y el usuario confirma/cierra ("ok", "ya lo envie", "listo")
    if (
      estadoSesion.citaRegistradaReciente &&
      /^(?:ok|okay|listo|perfecto|ya lo envie|entendido|de acuerdo)[!.]*$/i.test(
        textoNorm
      )
    ) {
      sesiones.set(sessionId, {
        ...estadoSesion,
        paso: null,
        datosParciales: {},
        citaRegistradaReciente: false,
      });

      return res.json({
        reply:
          "¡Perfecto! Tu solicitud de visita técnica ya quedó registrada y nuestro equipo se pondrá en contacto contigo. ¿Deseas consultar otro servicio o cotizar algo adicional?",
      });
    }
    
    const serviciosActivos = await Servicio.find({ estado: { $ne: "Inactivo" } }).lean();

    // 2. Captura de datos para agendar la visita técnica (Nombre, Celular y Correo)
    if (estadoSesion.paso === "esperando_datos_cita") {
      const matchCelular = textoOriginal.match(/\b3\d{9}\b/);
      const matchCorreo = textoOriginal.match(
        /[a-zA-Z0-9áéíóúÁÉÍÓÚñÑ._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/
      );
      const matchFecha = textoOriginal.match(/\b\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?\b/);
      const matchHora = textoOriginal.match(/\b(?:1[0-2]|0?[1-9])(?::[0-5]\d)?\s*(?:am|pm|a\.m\.|p\.m\.)\b/i);
      const nombreDetectado = extraerNombreLimpio(textoOriginal);

      const datos = {
        nombre: nombreDetectado || estadoSesion.datosParciales?.nombre || "",
        celular: matchCelular ? matchCelular[0] : estadoSesion.datosParciales?.celular || "",
        correo: matchCorreo
          ? matchCorreo[0].toLowerCase()
          : estadoSesion.datosParciales?.correo || "",
        fecha: matchFecha ? matchFecha[0] : estadoSesion.datosParciales?.fecha || "",
        hora: matchHora ? matchHora[0].toLowerCase() : estadoSesion.datosParciales?.hora || "",
        notasExtra: [estadoSesion.datosParciales?.notasExtra, textoOriginal]
          .filter(Boolean)
          .join(" | "),
      };

      const faltantes = [];
      if (!datos.nombre) faltantes.push("nombre completo");
      if (!datos.celular) faltantes.push("número de celular (10 dígitos)");
      if (!datos.correo) faltantes.push("correo electrónico");

      if (faltantes.length > 0) {
        sesiones.set(sessionId, {
          ...estadoSesion,
          paso: "esperando_datos_cita",
          datosParciales: datos,
        });

        return res.json({
          reply:
            `Para completar el registro de tu visita técnica aún me falta tu ${faltantes.join(", ")}.\n` +
            `Por favor escríbelo para confirmar la solicitud (también puedes indicar localidad o fecha tentativa).`,
        });
      }

    const cotizacionRespaldo =
        estadoSesion.resumenMultiple || estadoSesion.ultimoServicio
          ? estadoSesion
          : ultimaCotizacionGlobal && Date.now() - ultimaCotizacionGlobal.timestamp < 30 * 60 * 1000
          ? ultimaCotizacionGlobal
          : null;

      const idCita = generarIdCita();
      const resumenCotizacion = cotizacionRespaldo?.resumenMultiple
        ? `Servicios: ${cotizacionRespaldo.resumenMultiple} | Total aprox. consolidado con IVA: ${formatearCOP(cotizacionRespaldo.ultimoTotalConIva || 0)}`
        : cotizacionRespaldo?.ultimoServicio
        ? `Servicio: ${cotizacionRespaldo.ultimoServicio.nombre} (${cotizacionRespaldo.ultimoServicio.idServicio}) | Cantidad: ${cotizacionRespaldo.ultimaCantidad || "por definir"} ${cotizacionRespaldo.ultimoServicio.unidad} | Total aprox. con IVA: ${formatearCOP(cotizacionRespaldo.ultimoTotalConIva || 0)}`
        : "Consulta general de obra";

     // Extraer categorías únicas
let categoriaFinal = "Visita técnica / Cotización";

if (cotizacionRespaldo?.ultimosServicios?.length > 0) {
  // Caso múltiple servicios: extraer categorías únicas
  const categoriasUnicas = [
    ...new Set(
      cotizacionRespaldo.ultimosServicios.map((srv) =>
        obtenerCategoriaServicio(srv.idServicio)
      )
    ),
  ];
  categoriaFinal = categoriasUnicas.join(" / ");
  
} else if (cotizacionRespaldo?.ultimoServicio) {
  // Caso un solo servicio
  categoriaFinal = obtenerCategoriaServicio(cotizacionRespaldo.ultimoServicio.idServicio);
  
} else if (cotizacionRespaldo?.resumenMultiple) {
  // Fallback: si no tenemos los objetos servicio, extraer del string (ej: "CIV-003", "ACA-001")
  const matches = cotizacionRespaldo.resumenMultiple.match(/(EST|ACA|CIV)-\d+/g) || [];
  if (matches.length > 0) {
    const categoriasUnicas = [
      ...new Set(matches.map((codigo) => obtenerCategoriaServicio(codigo))),
    ];
    categoriaFinal = categoriasUnicas.join(" / ");
  }
}

const nuevaCita = await Cita.create({
  idCita,
  nombreCliente: datos.nombre,
  celular: Number(datos.celular),
  correo: datos.correo,
  tipoServicio: categoriaFinal, // ← Ahora solo muestra "Obra Civil / Acabados" o "Acabados"
  fecha: datos.fecha,
  hora: datos.hora || "",
  estado: "pendiente",
  notas: `Agendada desde chat web. ${resumenCotizacion}. Detalle cliente: "${datos.notasExtra}"`,
});

      sesiones.set(sessionId, {
        paso: null,
        ultimoServicio: estadoSesion.ultimoServicio,
        ultimaCantidad: estadoSesion.ultimaCantidad,
        ultimoSubtotal: estadoSesion.ultimoSubtotal,
        ultimoTotalConIva: estadoSesion.ultimoTotalConIva,
        datosParciales: {},
        citaRegistradaReciente: true,
      });

      return res.json({
        reply:
          `¡Listo, ${nuevaCita.nombreCliente}! Quedó registrada tu solicitud de visita técnica.\n\n` +
          `• Código de cita: ${nuevaCita.idCita}\n` +
          `• Celular: ${nuevaCita.celular}\n` +
          `• Correo: ${nuevaCita.correo}\n` +
          `• Estado: ${nuevaCita.estado}\n\n` +
          `Un asesor revisará tu requerimiento y te contactará pronto para coordinar fecha y hora. ¡Gracias por confiar en Neoconstrucciones Integrales S.A.S.!`,
      });
    }

   // 3. Confirmación afirmativa tras ofrecer visita
    if (/^(?:si|sí|claro|dale|ok|por favor|me interesa|listo)[!.]*$/i.test(textoNorm)) {
      sesiones.set(sessionId, {
        ...estadoSesion,
        paso: "esperando_datos_cita",
        datosParciales: {},
      });

      return res.json({
        reply:
          "Perfecto, programemos tu visita técnica. Por favor envíame en un mensaje:\n" +
          "1. Tu nombre completo\n" +
          "2. Tu número de celular (10 dígitos)\n" +
          "3. Tu correo electrónico\n" +
          "4. Localidad o dirección aproximada y fecha tentativa",
      });
    }

    // 4. Solicitud directa de agendar visita
    if (
      textoNorm === "3" ||
      textoNorm.includes("visita") ||
      textoNorm.includes("agendar") ||
      textoNorm.includes("cita")
    ) {
      sesiones.set(sessionId, {
        ...estadoSesion,
        paso: "esperando_datos_cita",
        datosParciales: {},
      });

      return res.json({
        reply:
          "Con gusto programamos tu visita técnica. Por favor envíame en un mensaje:\n" +
          "1. Tu nombre completo\n" +
          "2. Tu número de celular (10 dígitos)\n" +
          "3. Tu correo electrónico\n" +
          "4. Localidad o tipo de obra y fecha tentativa (si ya la tienes)",
      });
    }

   // 5. Normalizar sinónimos o errores de escritura frecuentes (ej. "mezannine" -> "mezzanine")
    const textoBusqueda = textoNorm
      .replace(/\bme[sz]a+n+i+n+e+s?\b/g, "mezzanine")
      .replace(/\bpanet[eo]s?\b/g, "panete")
      .replace(/\bcercha\b/g, "cerchas")
      .replace(/\bcubierta\b/g, "cubiertas")
      .replace(/\btejas\b/g, "teja");

     // Detectar cantidad (acepta "30metros", "30 metros", "30 m2", "40 metros cuadrados", etc.)
    const matchCantidad = textoBusqueda.match(
      /(\d+(?:[.,]\d+)?)\s*(m2|m²|metros?(?:\s+cuadrados?|\s+lineales?)?|ml|kg|kilogramos?|und|unidades)?/i
    );

    // Evaluar si el usuario pidió ver una categoría específica (Estructuras Metálicas / Acabados / Obra Civil)
    const categoriaConsultada = CATEGORIAS.find((cat) => {
      if (cat.key === "EST") {
        return textoBusqueda.includes("estructura") || textoBusqueda.includes("metalica");
      }
      if (cat.key === "ACA") {
        return textoBusqueda.includes("acabado");
      }
      if (cat.key === "CIV") {
        return textoBusqueda.includes("obra civil") || textoBusqueda.includes("civil");
      }
      return false;
    });

    const palabrasExcluidas = [
      "para",
      "tipo",
      "manos",
      "liso",
      "obra",
      "acabado",
      "acabados",
      "estructura",
      "metalica",
      "metalicas",
      "metro",
      "metros",
      "lineal",
      "cuadrado",
      "cuadrados",
      "area",
      "kilogramo",
      "kilogramos",
      "dos",
      "caras",
    ];

    // 6. Buscar TODOS los servicios coincidentes en el mensaje (usando .filter en lugar de .find)
    const serviciosDetectadosEnMensaje = serviciosActivos.filter((srv) => {
      const nombreSrv = normalizarTexto(srv.nombre);
      const idSrv = normalizarTexto(srv.idServicio);

      const palabrasClave = nombreSrv
        .split(/[\s()/+-]+/)
        .filter((p) => p.length > 4 && !palabrasExcluidas.includes(p));

      const coincideNombre =
        textoBusqueda.includes(nombreSrv) ||
        palabrasClave.some((palabra) => textoBusqueda.includes(palabra));

      return textoBusqueda.includes(idSrv) || coincideNombre;
    });

    // Si solo escribió la cantidad (ej. "30metros") tras haber preguntado por uno o varios servicios
    const soloEscribioCantidad =
      Boolean(matchCantidad) &&
      serviciosDetectadosEnMensaje.length === 0 &&
      textoBusqueda.replace(matchCantidad[0], "").trim().length <= 3;

    const serviciosCoincidentes =
      serviciosDetectadosEnMensaje.length > 0
        ? serviciosDetectadosEnMensaje
        : soloEscribioCantidad && estadoSesion.ultimosServicios?.length
        ? estadoSesion.ultimosServicios
        : [];

   // Helper: busca el número asociado al servicio específico sin que palabras compartidas roben el metraje
    function obtenerCantidadParaServicio(srv, cantidadGeneral) {
      const nombreSrv = normalizarTexto(srv.nombre);
      const palabrasClave = nombreSrv
        .split(/[\s()/+-]+/)
        .filter((p) => p.length > 4 && !palabrasExcluidas.includes(p));

      // Priorizar primero las palabras más específicas (ej. "veneciano" antes que "estuco")
      const palabrasOrdenadas = [...palabrasClave].sort((a, b) => {
        const esGenericaA = a === "estuco" ? 1 : 0;
        const esGenericaB = b === "estuco" ? 1 : 0;
        if (esGenericaA !== esGenericaB) return esGenericaA - esGenericaB;
        return b.length - a.length;
      });

      const candidatosTexto = [nombreSrv, ...palabrasOrdenadas];

      for (const candidato of candidatosTexto) {
        const idx = textoBusqueda.indexOf(candidato);
        if (idx !== -1) {
          const fragmentoPosterior = textoBusqueda.slice(
            idx + candidato.length,
            idx + candidato.length + 32
          );
          const matchEsp = fragmentoPosterior.match(
            /[^0-9\n]*?(\d+(?:[.,]\d+)?)\s*(?:m2|m²|metros?(?:\s+cuadrados?|\s+lineales?)?|ml|kg|kilogramos?|und|unidades)?/i
          );
          if (matchEsp) {
            const valor = parseFloat(matchEsp[1].replace(",", "."));
            if (valor > 0) return valor;
          }
        }
      }

      return cantidadGeneral;
    }
        // 7. Si menciona 1 o MÁS servicios + cantidad -> Calcula cada uno y entrega el total consolidado con IVA (sin unitarios ni materiales)
    if (serviciosCoincidentes.length > 0 && matchCantidad) {
      const cantidadGeneral = parseFloat(matchCantidad[1].replace(",", "."));
      if (cantidadGeneral > 0) {
        let subtotalGlobal = 0;
        const detallesLineas = [];
        const resumenesParaCita = [];

        for (const srv of serviciosCoincidentes) {
          const cantSrv = obtenerCantidadParaServicio(srv, cantidadGeneral);
          const precioUnit = Number(srv.precioUnitario || 0);
          const subtotalSrv = cantSrv * precioUnit;
          const totalSrvConIva = subtotalSrv + Math.round(subtotalSrv * 0.19);
          const categoriaNombre = obtenerCategoriaServicio(srv.idServicio);

          subtotalGlobal += subtotalSrv;
          detallesLineas.push(
            `• ${srv.nombre.trim()} (${categoriaNombre}) — ${cantSrv} ${srv.unidad}: aprox. ${formatearCOP(totalSrvConIva)} COP (IVA incluido)`
          );
          resumenesParaCita.push(
            `${srv.nombre.trim()} (${srv.idServicio}) x ${cantSrv} ${srv.unidad}`
          );
        }

        const ivaGlobal = Math.round(subtotalGlobal * 0.19);
        const totalGlobalConIva = subtotalGlobal + ivaGlobal;

      sesiones.set(sessionId, {
          paso: "esperando_confirmacion_visita",
          ultimosServicios: serviciosCoincidentes,
          ultimoServicio: serviciosCoincidentes[0],
          ultimaCantidad: cantidadGeneral,
          ultimoSubtotal: subtotalGlobal,
          ultimoTotalConIva: totalGlobalConIva,
          resumenMultiple: resumenesParaCita.join(" + "),
          datosParciales: {},
        });

        ultimaCotizacionGlobal = {
          ultimosServicios: serviciosCoincidentes,
          ultimoServicio: serviciosCoincidentes[0],
          ultimaCantidad: cantidadGeneral,
          ultimoSubtotal: subtotalGlobal,
          ultimoTotalConIva: totalGlobalConIva,
          resumenMultiple: resumenesParaCita.join(" + "),
          timestamp: Date.now(),
        };

        // Respuesta si es UN solo servicio
        if (serviciosCoincidentes.length === 1) {
          const srv = serviciosCoincidentes[0];
          const categoriaNombre = obtenerCategoriaServicio(srv.idServicio);
          return res.json({
            reply:
              `El servicio de ${srv.nombre.trim()} pertenece a la categoría de ${categoriaNombre} y para ${cantidadGeneral} ${srv.unidad} tiene un costo aproximado de ${formatearCOP(totalGlobalConIva)} COP (IVA incluido).\n\n` +
              `Ten en cuenta que este costo es aproximado, ya que puede variar según los materiales seleccionados o el tamaño y condiciones de la infraestructura.\n\n` +
              `¿Deseas agendar tu visita técnica para confirmar medidas y presupuesto formal? (Responde "sí" o "agendar visita")`,
          });
        }

        // Respuesta si son VARIOS servicios (ej. "pañete, estuco y pintura 50 metros")
        return res.json({
          reply:
            `Para los ${serviciosCoincidentes.length} servicios solicitados el estimado aproximado es:\n\n` +
            `${detallesLineas.join("\n")}\n\n` +
            `• Total aproximado consolidado (IVA incluido): ${formatearCOP(totalGlobalConIva)} COP\n\n` +
            `Ten en cuenta que este costo es aproximado, ya que puede variar según los materiales seleccionados o el tamaño y condiciones de la infraestructura.\n\n` +
            `¿Deseas agendar tu visita técnica para confirmar medidas y presupuesto formal? (Responde "sí" o "agendar visita")`,
        });
      }
    }

    // 8. Si consultó una categoría específica (sin pedir un servicio puntual) -> Lista solo nombres, sin costos
    if (categoriaConsultada && serviciosCoincidentes.length === 0) {
      const listaCat = serviciosActivos.filter(
        (s) => s.idServicio && s.idServicio.toUpperCase().startsWith(categoriaConsultada.key)
      );

      const nombresServicios = listaCat.length
        ? listaCat.map((s) => `• ${s.nombre.trim()}`).join("\n")
        : "• Proyectos y soluciones personalizadas bajo diseño técnico";

      return res.json({
        reply:
          `En la categoría de ${categoriaConsultada.nombre} contamos con:\n\n` +
          `${nombresServicios}\n\n` +
          `Si deseas conocer un costo aproximado, indícame qué servicio o servicios necesitas y el área o cantidad (por ejemplo: "pañete, estuco y pintura 50 m2").`,
      });
    }

    // 9. Si menciona 1 o varios servicios SIN cantidad -> Indica categoría(s) y pide metraje
    if (serviciosCoincidentes.length > 0) {
      sesiones.set(sessionId, {
        ...estadoSesion,
        paso: null,
        ultimosServicios: serviciosCoincidentes,
        ultimoServicio: serviciosCoincidentes[0],
      });

      if (serviciosCoincidentes.length === 1) {
        const srv = serviciosCoincidentes[0];
        const categoriaNombre = obtenerCategoriaServicio(srv.idServicio);
        return res.json({
          reply:
            `El servicio de ${srv.nombre.trim()} pertenece a nuestra categoría de ${categoriaNombre}.\n` +
            (srv.descripcion ? `${srv.descripcion}\n\n` : "\n") +
            `¿Cuántos ${srv.unidad} aproximadamente necesitas para calcular el valor estimado de tu proyecto?`,
        });
      }

      const listaDetectados = serviciosCoincidentes
        .map((s) => `• ${s.nombre.trim()} (${obtenerCategoriaServicio(s.idServicio)})`)
        .join("\n");

      return res.json({
        reply:
          `Identifiqué estos servicios para tu proyecto:\n\n${listaDetectados}\n\n` +
          `¿Cuántos m² aproximadamente necesitas para calcular el valor estimado total?`,
      });
    }

    // 10. Si pregunta por "material" o "materiales" -> Explica sin revelar costos unitarios
    if (textoBusqueda.includes("material")) {
      return res.json({
        reply:
          "En Neoconstrucciones Integrales S.A.S. suministramos e instalamos materiales certificados de alta calidad incluidos dentro de cada proyecto, según la línea que necesites:\n\n" +
          "• Estructuras Metálicas\n" +
          "• Acabados\n" +
          "• Obra Civil\n\n" +
          "Indícame qué servicio o proyecto deseas realizar y el área aproximada para darte un estimado.",
      });
    }

    // 11. Si dice "servicio" / "servicios" / "catalogo" / "1" -> Muestra las 3 categorías principales
    if (
      textoBusqueda === "1" ||
      textoBusqueda.includes("servicio") ||
      textoBusqueda.includes("catalogo") ||
      textoBusqueda.includes("categoria")
    ) {
      return res.json({
        reply:
          "En Neoconstrucciones Integrales S.A.S. trabajamos en tres categorías principales:\n\n" +
          "• Estructuras Metálicas\n" +
          "• Acabados\n" +
          "• Obra Civil\n\n" +
          "Puedes escribir el nombre de una categoría para ver nuestros servicios, o decirme directamente qué proyecto y metraje deseas cotizar (por ejemplo: \"mezzanine 40 metros cuadrados\").",
      });
    }
    // 12. Fallback si escribe un trabajo que no está tarifado aún en catálogo (sin revelar precios de otros servicios)
    if (
      textoNorm.length > 2 &&
      !["hola", "buenos dias", "buenas tardes", "buenas noches", "menu", "inicio", "ayuda"].includes(
        textoNorm
      )
    ) {
      sesiones.set(sessionId, {
        ...estadoSesion,
        paso: "esperando_confirmacion_visita",
      });

      return res.json({
        reply:
          `Para "${textoOriginal}" realizamos presupuestos personalizados según los materiales y el tamaño de la infraestructura dentro de nuestras líneas de Estructuras Metálicas, Acabados y Obra Civil.\n\n` +
          `¿Deseas agendar una visita técnica para evaluar tu proyecto y darte una cotización formal? (Responde "sí" o "agendar visita")`,
      });
    }

    // 13. Menú inicial limpio con NEO
    return res.json({
      reply:
        "Hola, soy NEO el asesor virtual de Neoconstrucciones Integrales S.A.S. Puedo ayudarte con:\n\n" +
        "1. Conocer nuestras categorías de servicios (Estructuras Metálicas, Acabados y Obra Civil)\n" +
        "2. Calcular un costo aproximado para tu proyecto (ej. mezanine de 40 metros cuadrados)\n" +
        "3. Agendar una visita técnica\n\n" +
        "¿En qué te puedo apoyar hoy?",
    });
  } catch (error) {
    console.error("Error en procesarMensaje:", error);
    return res.status(500).json({
      reply: "Ocurrió un inconveniente temporal al consultar la información. Por favor intenta nuevamente.",
    });
  }
};