/**
 * venezuelaLocations.js — Catálogo Oficial Offline de Estados y Ciudades de Venezuela (Spec 003)
 * Incluye los 23 Estados, el Distrito Capital y las Dependencias Federales (25 entidades)
 * con sus ciudades principales, capitales y destinos turísticos/comerciales.
 */

(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define([], factory);
  } else if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.VenezuelaLocations = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const COUNTRY = 'Venezuela';
  const CURRENCY_CODE = 'USD';
  const CURRENCY_SYMBOL = '$';
  const PHONE_PREFIX = '+58';
  const LOCALE = 'es-VE';

  const VENEZUELA_ESTADOS = Object.freeze({
    'Amazonas': Object.freeze([
      'Puerto Ayacucho', 'San Fernando de Atabapo', 'Maroa', 'San Carlos de Río Negro', 'San Juan de Manapiare', 'La Esmeralda'
    ]),
    'Anzoátegui': Object.freeze([
      'Barcelona', 'Puerto La Cruz', 'Lechería', 'Guanta', 'El Tigre', 'San José de Guanipa',
      'Anaco', 'Cantaura', 'Puerto Píritu', 'Píritu', 'Clarines', 'Pariaguán', 'Aragua de Barcelona', 'Soledad'
    ]),
    'Apure': Object.freeze([
      'San Fernando de Apure', 'Guasdualito', 'Achaguas', 'Biruaca', 'Elorza', 'Bruzual', 'Mantecal', 'San Juan de Payara'
    ]),
    'Aragua': Object.freeze([
      'Maracay', 'Turmero', 'La Victoria', 'Cagua', 'El Limón', 'Villa de Cura', 'Palo Negro',
      'San Mateo', 'Santa Cruz', 'Colonia Tovar', 'Choroní', 'Ocumare de la Costa', 'Las Tejerías', 'San Sebastián de los Reyes'
    ]),
    'Barinas': Object.freeze([
      'Barinas', 'Socopó', 'Barinitas', 'Santa Bárbara de Barinas', 'Sabaneta', 'Barrancas', 'Ciudad Bolivia', 'Libertad'
    ]),
    'Bolívar': Object.freeze([
      'Puerto Ordaz', 'San Félix', 'Ciudad Guayana', 'Ciudad Bolívar', 'Upata', 'Santa Elena de Uairén',
      'Caicara del Orinoco', 'Guasipati', 'Tumeremo', 'El Callao', 'El Palmar', 'Maripa'
    ]),
    'Carabobo': Object.freeze([
      'Valencia', 'Naguanagua', 'San Diego', 'Puerto Cabello', 'Guacara', 'Tocuyito',
      'Los Guayos', 'Mariara', 'Morón', 'Bejuma', 'Miranda', 'Montalbán', 'Güigüe', 'San Joaquín'
    ]),
    'Cojedes': Object.freeze([
      'San Carlos', 'Tinaquillo', 'Tinaco', 'El Baúl', 'Las Vegas', 'Macapo', 'El Pao', 'Libertad'
    ]),
    'Delta Amacuro': Object.freeze([
      'Tucupita', 'Pedernales', 'Curiapo', 'Sierra Imataca'
    ]),
    'Dependencias Federales': Object.freeze([
      'Gran Roque (Los Roques)', 'Isla La Tortuga', 'Isla La Blanquilla', 'Isla de Patos', 'Archipiélago Las Aves'
    ]),
    'Distrito Capital': Object.freeze([
      'Caracas', 'El Paraíso', 'Altamira', 'La Candelaria', 'Sabana Grande', 'San Bernardino', 'Catia', 'El Junquito', 'Caricuao'
    ]),
    'Falcón': Object.freeze([
      'Coro', 'Punto Fijo', 'Tucacas', 'Chichiriviche', 'Adícora', 'Dabajuro',
      'Churuguara', 'Pueblo Nuevo', 'La Vela de Coro', 'Mene de Mauroa', 'Puerto Cumarebo', 'Yaracal'
    ]),
    'Guárico': Object.freeze([
      'San Juan de los Morros', 'Calabozo', 'Valle de la Pascua', 'Altagracia de Orituco',
      'Zaraza', 'Tucupido', 'El Sombrero', 'Camaguán', 'Chaguaramas', 'Las Mercedes del Llano'
    ]),
    'La Guaira': Object.freeze([
      'La Guaira', 'Maiquetía', 'Catia La Mar', 'Macuto', 'Caraballeda', 'Naiguatá', 'Carayaca', 'Urimare', 'Los Caracas'
    ]),
    'Lara': Object.freeze([
      'Barquisimeto', 'Cabudare', 'Carora', 'El Tocuyo', 'Quíbor', 'Duaca', 'Sanare', 'Sarare', 'Siquisique'
    ]),
    'Mérida': Object.freeze([
      'Mérida', 'Ejido', 'El Vigía', 'Tovar', 'Mucuchíes', 'Bailadores', 'Lagunillas',
      'Tabay', 'Timotes', 'Santo Domingo', 'Nueva Bolivia', 'Santa Cruz de Mora', 'Apartaderos'
    ]),
    'Miranda': Object.freeze([
      'Los Teques', 'Baruta', 'Chacao', 'El Hatillo', 'Petare', 'Guarenas', 'Guatire',
      'San Antonio de los Altos', 'Carrizal', 'Charallave', 'Cúa', 'Ocumare del Tuy',
      'Santa Teresa del Tuy', 'Higuerote', 'Río Chico', 'Caucagua', 'Carenero', 'Tacarigua'
    ]),
    'Monagas': Object.freeze([
      'Maturín', 'Punta de Mata', 'Caripe', 'Caripito', 'Temblador', 'Aguasay', 'Barrancas del Orinoco', 'Caicara de Maturín', 'Aragua de Maturín'
    ]),
    'Nueva Esparta': Object.freeze([
      'Porlamar', 'Pampatar', 'La Asunción', 'Juan Griego', 'Playa El Agua', 'Playa Parguito',
      'El Yaque', 'San Juan Bautista', 'El Valle del Espíritu Santo', 'Villa Rosa', 'Boca de Río', 'Isla de Coche'
    ]),
    'Portuguesa': Object.freeze([
      'Guanare', 'Acarigua', 'Araure', 'Turén', 'Biscucuy', 'Ospino', 'Píritu', 'Agua Blanca', 'Guanarito'
    ]),
    'Sucre': Object.freeze([
      'Cumaná', 'Carúpano', 'Güiria', 'Río Caribe', 'Cariaco', 'Araya', 'Casanay', 'Irapa', 'Yaguaraparo', 'Playa Medina', 'Mochima'
    ]),
    'Táchira': Object.freeze([
      'San Cristóbal', 'Táriba', 'Rubio', 'San Antonio del Táchira', 'Ureña', 'La Fría',
      'Colón', 'La Grita', 'Cordero', 'Capacho', 'Palmira', 'Michelena', 'Santa Ana del Táchira'
    ]),
    'Trujillo': Object.freeze([
      'Valera', 'Trujillo', 'Boconó', 'Betijoque', 'Sabana de Mendoza', 'Motatán',
      'Pampán', 'Pampanito', 'Escuque', 'Carache', 'La Puerta', 'Isnotú'
    ]),
    'Yaracuy': Object.freeze([
      'San Felipe', 'Yaritagua', 'Chivacoa', 'Nirgua', 'Cocorote', 'Independencia', 'Aroa', 'Urachiche', 'Boraure'
    ]),
    'Zulia': Object.freeze([
      'Maracaibo', 'San Francisco', 'Cabimas', 'Ciudad Ojeda', 'Machiques', 'Santa Bárbara del Zulia',
      'Los Puertos de Altagracia', 'Villa del Rosario', 'Lagunillas', 'Mene Grande', 'Bachaquero', 'La Concepción', 'Santa Rita', 'Caja Seca'
    ])
  });

  function normalizarTexto(value) {
    if (typeof value !== 'string') return '';
    return value
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  const ESTADO_LIST = Object.freeze(Object.keys(VENEZUELA_ESTADOS));
  const NORMALIZED_MAP = new Map(ESTADO_LIST.map(est => [normalizarTexto(est), est]));

  function obtenerEstados() {
    return ESTADO_LIST.slice();
  }

  function buscarEntidadPorNombre(nombre) {
    const norm = normalizarTexto(nombre);
    if (!norm) return null;
    return NORMALIZED_MAP.get(norm) || null;
  }

  function esEstadoValido(nombre) {
    return Boolean(buscarEntidadPorNombre(nombre));
  }

  function obtenerCiudadesPorEstado(estado) {
    const canonical = buscarEntidadPorNombre(estado);
    if (!canonical) return [];
    return VENEZUELA_ESTADOS[canonical].slice();
  }

  function obtenerTodasLasCiudades() {
    const out = [];
    for (const est of ESTADO_LIST) {
      for (const ciudad of VENEZUELA_ESTADOS[est]) {
        out.push({ estado: est, ciudad });
      }
    }
    return out;
  }

  return Object.freeze({
    COUNTRY,
    CURRENCY_CODE,
    CURRENCY_SYMBOL,
    PHONE_PREFIX,
    LOCALE,
    VENEZUELA_ESTADOS,
    obtenerEstados,
    buscarEntidadPorNombre,
    esEstadoValido,
    obtenerCiudadesPorEstado,
    obtenerTodasLasCiudades
  });
}));
