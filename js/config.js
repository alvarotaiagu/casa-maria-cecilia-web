/* ------------------------------------------------------------------
   Casa María Cecilia · config.js (agente Web)
   Los datos del negocio (ref/DATOS-CECILIA.md, recogidos el 2026-12-16).
   Lo que no se sabe no se inventa: va a null y en la página sale «por
   confirmar» (lista en PENDIENTES.md). El HTML lleva los mismos valores
   como respaldo; mandan estos.
   ------------------------------------------------------------------ */
window.CECILIA_CONFIG = {
  ficticio: false,

  nombre: 'Casa María Cecilia',
  tipo: 'Casa de aldea compartida',          // se alquila por habitaciones
  categoria: 3,                              // trisqueles
  registro: 'CA.AS.1135',
  lugar: 'Vega de Rengos, Cangas del Narcea',
  direccion: 'Vega de Rengos s/n, 33183 Cangas del Narcea (Asturias)',
  // coordenadas de la ficha oficial de Fuentes del Narcea (sin comprobar con el Catastro; lo mira el agente Valle)
  lat: 43.045901,
  lon: -6.616942,
  anfitriones: 'Gloria y Toño',
  titular: null,                             // por confirmar (aviso legal): no se sabe a nombre de quién está

  telefono: '985 91 11 32',
  telefonoEnlace: '+34985911132',
  movil: '648 668 253',
  movilEnlace: '+34648668253',
  whatsapp: null,                            // por confirmar: no se ha comprobado que el móvil lo tenga
  email: 'casamariacecilia@hotmail.com',
  facebook: 'https://www.facebook.com/CasaMariaCecilia',
  instagram: 'https://www.instagram.com/casa_mariacecilia/',
  // su ficha de Booking, sin aid ni label (el simulador le añade checkin, checkout, group_adults, group_children y no_rooms)
  booking: 'https://www.booking.com/hotel/es/casa-maria-cecilia.es.html',
  mapa: 'Casa María Cecilia, Vega de Rengos, Cangas del Narcea, Asturias',
  google: 'https://www.google.com/maps/search/?api=1&query=Casa+Mar%C3%ADa+Cecilia+Vega+de+Rengos',

  // Habitaciones: 5 dobles (de matrimonio y de dos camas; cuál es cuál, por confirmar) y 2 camas supletorias
  habitaciones: 5,
  plazas: 10,
  supletorias: 2,
  tiposHabitacion: [
    { id: 'matrimonio', nombre: 'De matrimonio', detalle: 'Una cama de matrimonio' },
    { id: 'dos-camas', nombre: 'De dos camas', detalle: 'Dos camas individuales' },
  ],
  // cuántas de cada tipo: por confirmar. El simulador supone 3 de matrimonio y 2 de dos camas (SUPUESTO).
  reparto: null,
  repartoSupuesto: { matrimonio: 3, 'dos-camas': 2 },

  // Precios de la ficha oficial de Fuentes del Narcea (habitación doble, por noche)
  precioBaja: 45,
  precioAlta: 50,
  precioSupletoria: 15,
  desayunoIncluido: null,                    // por confirmar
  // Temporada alta: la ficha no dice qué fechas son. SUPUESTO del simulador (dicho en la página):
  // Semana Santa, del 1 de julio al 15 de septiembre y del 23 de diciembre al 6 de enero.
  temporadaAltaSupuesta: true,
  minNoches: 1,                              // supuesto del simulador

  // Condiciones (Booking vía J2Ski; por confirmar con ellos)
  entrada: 'de 16:00 a 22:00',
  salida: 'de 8:00 a 11:30',
  horariosConfirmados: false,
  normas: ['Avisar de la hora de llegada', 'No se aceptan despedidas de soltero ni grupos parecidos', 'Para reservar, mayor de 18 años'],

  // Reseñas de Google (Sensación Rural, consultado el 2026-12-16)
  notaGoogle: 4.9,
  resenasGoogle: 129,

  zonaHoraria: 'Europe/Madrid',
};
