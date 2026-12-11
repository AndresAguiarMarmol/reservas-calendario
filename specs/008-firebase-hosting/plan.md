# Plan Técnico — Spec 008: Publicación en Firebase Hosting

1. **Pruebas TDD (Rojo):** Crear `tests/firebase-hosting.test.js` validando que `firebase.json` incluye `firestore` + `hosting` (`public: "."`, `cleanUrls: true`, lista `ignore` completa excluyendo archivos internos/sensibles y `headers` de caché/seguridad) y que `package.json` incluye `"deploy:hosting"`.
2. **Configuración (`firebase.json` y `package.json`):** Añadir `hosting` a `firebase.json` y `"deploy:hosting"` a `package.json`.
3. **Compilación y Despliegue:** Ejecutar `npm run build` (`2026 12 008`), validar `npm test` (100% verde), ejecutar `npx -y firebase-tools@latest deploy --only hosting --project reservas-calendario-ve --non-interactive` y verificar HTTP `200` en `https://reservas-calendario-ve.web.app` + HTTP `404` en `/memory.md` y `/firestore.rules`.
4. **Cierre SDD y GitHub:** Actualizar `spec.md`, `tasks.md`, `AGENTS.md` y `memory.md`, hacer commit limpio y `git push origin main`.
