// Reglas de la hoja de reclamación compartidas por el formulario (navegador) y el
// servidor (server/reclamaciones.mjs), para que ambos validen exactamente lo mismo.

export const tiposRegistro = ['reclamo', 'queja'];

export const tiposDocumento = ['DNI', 'Carné de extranjería', 'Pasaporte'];

export const serviciosReclamables = ['Viaje como pasajero', 'Servicio como conductor', 'Atención o soporte', 'Otro'];

/** Formato de cada tipo de documento. */
export const formatoDocumento = {
  DNI: /^\d{8}$/,
  'Carné de extranjería': /^[A-Za-z0-9]{8,12}$/,
  Pasaporte: /^[A-Za-z0-9]{6,12}$/,
};

/** Largo máximo de cada campo de texto. */
export const largoMaximo = {
  nombre: 120,
  numeroDocumento: 15,
  domicilio: 200,
  telefono: 20,
  correo: 254,
  apoderadoNombre: 120,
  apoderadoDocumento: 15,
  descripcionServicio: 200,
  detalle: 3000,
  pedido: 1500,
};

export const formatoCorreo = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Teléfono sin espacios ni guiones: opcionalmente +, y de 6 a 15 dígitos. */
export const formatoTelefono = /^\+?\d{6,15}$/;
export const limpiarTelefono = (valor) => String(valor).replace(/[\s-]/g, '');

export const montoMaximo = 1_000_000;
