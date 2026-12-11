/**
 * firebaseConfig.js — Configuración oficial de Firebase Web App (Spec 007)
 * Proyecto dedicado: reservas-calendario-ve (Cloud Firestore Standard — us-east1)
 * Compatible con navegador (file:// y GitHub Pages) y Node.js (pruebas TDD).
 */

(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define([], factory);
  } else if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.RESERVAS_FIREBASE_CONFIG = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  return Object.freeze({
    apiKey: 'AIzaSyBxmJx9yZh8JdwqItiDhHvUbdamOJ1sggg',
    authDomain: 'reservas-calendario-ve.firebaseapp.com',
    projectId: 'reservas-calendario-ve',
    storageBucket: 'reservas-calendario-ve.firebasestorage.app',
    messagingSenderId: '291452340701',
    appId: '1:291452340701:web:15bdd0f8cab89115e6ce34',
    firestoreDatabaseId: '(default)',
    firestoreLocation: 'us-east1'
  });
}));
