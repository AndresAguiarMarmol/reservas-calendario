# Spec 008: Publicación en Firebase Hosting (`reservas-calendario-ve.web.app`)

- **Estado:** implementada
- **Fecha:** 2026-12-11
- **Compilación objetivo:** `2026 12 008`
- **URL de producción:** `https://reservas-calendario-ve.web.app`

---

## 1. Contexto y Objetivo
Configurar y desplegar **Reservas-Calendario** en **Firebase Hosting** bajo el proyecto dedicado `reservas-calendario-ve`, manteniendo intacta la portabilidad por `file://`, GitHub Pages y Cloud Firestore, asegurando que ningún archivo de desarrollo, pruebas, documentación o respaldo demo se publique en el CDN.

---

## 2. Requisitos Funcionales (Sintaxis EARS)

- **RF-1 (Configuración `hosting` en `firebase.json`):** El archivo `firebase.json` deberá declarar el bloque `hosting` con `"public": "."`, `"cleanUrls": true`, `"trailingSlash": false`, conservando intacta la sección `firestore`.
- **RF-2 (Aislamiento estricto de archivos internos mediante `ignore`):** El arreglo `hosting.ignore` deberá excluir explícitamente `tests/**`, `specs/**`, `docs/**`, `scripts/**`, `data/**`, `firestore.rules`, `firestore.indexes.json`, `firebase.json`, `.firebaserc`, `package.json`, `package-lock.json`, `AGENTS.md`, `memory.md`, `plantilla_base_apps_skill_md.md`, `**/.*` y `**/node_modules/**`.
- **RF-3 (Cabeceras HTTP de caché y seguridad):** `hosting.headers` deberá configurar `Cache-Control` sin caché obsoleto para `/index.html` y cabeceras estándar de seguridad (`X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`).
- **RF-4 (Script reutilizable de despliegue):** `package.json` deberá exponer el script `"deploy:hosting"` apuntando al proyecto `reservas-calendario-ve`.
- **RF-5 (Despliegue en vivo y verificación HTTP):** La app compilada en `2026 12 008` deberá quedar publicada en vivo en `https://reservas-calendario-ve.web.app` respondiendo HTTP `200`, sin exponer archivos internos ignorados (`/memory.md`, `/firestore.rules`).

---

## 3. Requisitos No Funcionales (RNF)

- **RNF-1 (Cero cambios funcionales ni visuales):** Ningún archivo JS de negocio, CSS ni `firestore.rules` deberá sufrir regresiones.
- **RNF-2 (Cobertura TDD completa):** `tests/firebase-hosting.test.js` y las 53 pruebas anteriores deberán pasar al 100% en verde (`npm test`).

---

## 4. Definition of Done (DoD)
- [x] Suite TDD `tests/firebase-hosting.test.js` creada y ejecutada en ciclo Rojo → Verde.
- [x] `firebase.json` actualizado con bloque `hosting` seguro y `package.json` con `"deploy:hosting"`.
- [x] Compilación fija `2026 12 008` generada con `npm run build` y `npm test` 100% en verde.
- [x] Despliegue en vivo exitoso en `https://reservas-calendario-ve.web.app` y verificado con prueba HTTP real.
- [x] `AGENTS.md`, `memory.md` y `spec.md` actualizados, commit limpio y push a `origin/main`.
