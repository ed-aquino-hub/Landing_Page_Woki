// Datos del titular de Woki: la única fuente para las páginas legales, el Libro de
// Reclamaciones y los correos que envía el servidor (server.mjs).
//
// CÓMO RELLENARLO (persona natural):
// - nombre:    nombres y apellidos completos, tal como figuran en la ficha RUC.
// - ruc:       11 dígitos; el de una persona natural empieza por 10.
// - domicilio: domicilio fiscal completo (dirección, distrito, provincia y región).
// - documentosActualizados: fecha que se muestra en los documentos legales.
//
// Mientras nombre, ruc o domicilio estén vacíos, las páginas muestran el texto genérico
// y `npm run check:produccion` avisa de que falta completarlos.
// Este archivo es JavaScript plano para que lo lean tanto Astro como server.mjs.

export const titular = {
  tipo: 'Persona natural',
  nombre: 'Gerson Eduardo Verastegui Cruz',
  ruc: '10712529232',
  domicilio: 'Jr. Diamante Mz. UV Lt. 14, Urb. Ciudad Real de Minas, Cerro de Pasco, Pasco',
  nombreComercial: 'Woki Taxi',
  correoSoporte: 'soporte@woki.pe',
  correoLegal: 'legal@woki.pe',
  documentosActualizados: '24 de diciembre de 2026',
};

/** Plazo legal de respuesta del Libro de Reclamaciones, en días hábiles. */
export const plazoRespuestaReclamos = 15;

/** Lista de lo que falta o está mal en los datos del titular (vacía si todo está bien). */
export function revisarTitular(datos = titular) {
  const problemas = [];
  if (!datos.nombre.trim()) problemas.push('Falta el nombre del titular.');
  if (!datos.ruc.trim()) problemas.push('Falta el RUC.');
  else if (!/^\d{11}$/.test(datos.ruc.trim())) problemas.push('El RUC debe tener 11 dígitos.');
  else if (datos.tipo === 'Persona natural' && !datos.ruc.trim().startsWith('10')) problemas.push('El RUC de una persona natural empieza por 10.');
  if (!datos.domicilio.trim()) problemas.push('Falta el domicilio fiscal.');
  return problemas;
}

/** true cuando el titular está completo y sus datos pueden publicarse. */
export const titularCompleto = revisarTitular().length === 0;

/** Frase de identificación: «Nombre, persona natural con RUC … y domicilio en …». */
export const identificacionTitular = titularCompleto
  ? `${titular.nombre.trim()}, ${titular.tipo.toLowerCase()} con RUC ${titular.ruc.trim()} y domicilio en ${titular.domicilio.trim()}`
  : '';
