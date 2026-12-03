'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const VenezuelaLocations = require('../assets/js/venezuelaLocations.js');

test('RF-4 y RNF-1: catálogo oficial contiene las 25 entidades federales de Venezuela con ciudades no vacías', () => {
  const estados = VenezuelaLocations.obtenerEstados();
  assert.equal(estados.length, 25, 'Debe incluir los 23 Estados + Distrito Capital + Dependencias Federales');

  const expectedSample = [
    'Amazonas', 'Anzoátegui', 'Apure', 'Aragua', 'Barinas', 'Bolívar',
    'Carabobo', 'Cojedes', 'Delta Amacuro', 'Distrito Capital', 'Falcón',
    'Guárico', 'La Guaira', 'Lara', 'Mérida', 'Miranda', 'Monagas',
    'Nueva Esparta', 'Portuguesa', 'Sucre', 'Táchira', 'Trujillo',
    'Yaracuy', 'Zulia', 'Dependencias Federales'
  ];

  for (const nombre of expectedSample) {
    assert.ok(estados.includes(nombre), `Falta la entidad federal: ${nombre}`);
    const ciudades = VenezuelaLocations.obtenerCiudadesPorEstado(nombre);
    assert.ok(Array.isArray(ciudades) && ciudades.length >= 1, `Debe listar ciudades para ${nombre}`);
  }
});

test('RF-4 y RF-5: búsqueda insensible a acentos y verificación de ciudades principales de Venezuela', () => {
  assert.equal(VenezuelaLocations.esEstadoValido('Anzoátegui'), true);
  assert.equal(VenezuelaLocations.esEstadoValido('anzoategui'), true);
  assert.equal(VenezuelaLocations.esEstadoValido('merida'), true);
  assert.equal(VenezuelaLocations.esEstadoValido('Estado Inexistente'), false);

  const ciudadesAnz = VenezuelaLocations.obtenerCiudadesPorEstado('anzoategui');
  assert.ok(ciudadesAnz.includes('Lechería'));
  assert.ok(ciudadesAnz.includes('Puerto La Cruz'));
  assert.ok(ciudadesAnz.includes('Barcelona'));

  const ciudadesNE = VenezuelaLocations.obtenerCiudadesPorEstado('Nueva Esparta');
  assert.ok(ciudadesNE.includes('Porlamar'));
  assert.ok(ciudadesNE.includes('Pampatar'));

  const ciudadesDC = VenezuelaLocations.obtenerCiudadesPorEstado('Distrito Capital');
  assert.ok(ciudadesDC.includes('Caracas'));

  const ciudadesZulia = VenezuelaLocations.obtenerCiudadesPorEstado('Zulia');
  assert.ok(ciudadesZulia.includes('Maracaibo'));
});
