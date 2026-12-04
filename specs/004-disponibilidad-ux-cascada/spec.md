# Spec 004 — Check-out Automático (+7 Días) en Disponibilidad y Cascada Estado → Ciudad

Estado: implementada

## 1. Contexto y Objetivo
Para agilizar la consulta de disponibilidad a nuevos clientes en **Reservas-Calendario (Venezuela)**, el operador necesita dos mejoras directas de usabilidad:
1. Que al elegir una fecha de **check-in** en *Consultar Disponibilidad en Venezuela*, el sistema calcule automáticamente el **check-out 7 días después** (manteniendo el campo completamente editable para estadías más cortas o largas).
2. Que al seleccionar o cambiar un **Estado** de Venezuela, el control de **Ciudad** cargue automáticamente la lista desplegable exacta de ciudades pertenecientes a ese Estado (limpiando cualquier ciudad previa de otro Estado).

## 2. Usuarios y Roles
- **Operador / Administrador del Portafolio (Venezuela):** Consulta disponibilidad y filtra propiedades o el mapa de calor por Estado y Ciudad con el mínimo esfuerzo manual.

## 3. Historias de Usuario
- **HU-1:** Como operador, quiero que al elegir una fecha de *check-in* en *Consultar Disponibilidad en Venezuela*, el *check-out* se complete automáticamente 7 días después, pudiendo ajustarlo libremente si el cliente requiere otra duración.
- **HU-2:** Como operador, quiero que al cambiar el **Estado** de Venezuela, la lista de **Ciudades** se actualice automáticamente con las ciudades de ese Estado para seleccionar rápidamente sin escribir ni arrastrar ciudades de otro Estado.

## 4. Requisitos Funcionales (EARS)
- **RF-1:** CUANDO el operador ingresa inicialmente a la sección *Consultar Disponibilidad en Venezuela*, EL SISTEMA establece por defecto la fecha de *check-in* en el día actual y la fecha de *check-out* 7 días calendario después.
- **RF-2:** CUANDO el operador selecciona o modifica la fecha de *check-in* en *Consultar Disponibilidad en Venezuela* con una fecha válida, EL SISTEMA recalcula automáticamente el campo *check-out* exactamente 7 días calendario después (respetando cambios de mes, año y años bisiestos) y fija como fecha mínima seleccionable el día siguiente al *check-in*.
- **RF-3:** MIENTRAS el operador modifique manualmente la fecha de *check-out* a cualquier fecha posterior al *check-in* (1 noche, varios días, semanas o meses), EL SISTEMA conserva el valor editado sin sobrescribirlo hasta que el operador vuelva a cambiar el *check-in*.
- **RF-4:** CUANDO el operador selecciona o cambia un **Estado** en los filtros de *Consultar Disponibilidad*, *Mapa de Calor* o *Pool de Propiedades*, EL SISTEMA actualiza automáticamente la lista desplegable de **Ciudad** mostrando exclusivamente la opción "Todas las ciudades" y las ciudades correspondientes al Estado seleccionado (incluyendo cualquier ciudad personalizada ya registrada en propiedades de ese Estado), descartando cualquier ciudad previamente seleccionada que no pertenezca al nuevo Estado.
- **RF-5:** CUANDO el operador selecciona "Todos los Estados" en los filtros, EL SISTEMA actualiza la lista desplegable de **Ciudad** ofreciendo "Todas las ciudades" junto al listado consolidado de ciudades disponibles.
- **RF-6:** CUANDO el operador cambia el **Estado** en el formulario de creación o edición de una propiedad, EL SISTEMA actualiza de inmediato las ciudades sugeridas para ese Estado y limpia el campo de ciudad si el valor previo pertenecía a otro Estado.

## 5. Requisitos No Funcionales
- **RNF-1:** Operación 100% offline y determinista sin dependencias externas.
- **RNF-2:** Cero regresiones sobre Spec 001 (licenciamiento y anti-tamper), Spec 002 (modelo BNB, mapa de calor y respaldos) y Spec 003 (catálogo de Venezuela y USD).

## 6. Casos Límite y Manejo de Errores
- **Cruce de mes/año y bisiesto:** Check-in `2026-12-28` → Check-out automático `2027-01-04`; Check-in `2028-02-24` → Check-out automático `2028-03-02`.
- **Check-in borrado o incompleto:** No produce errores ni fechas inválidas en check-out.
- **Ciudad personalizada existente:** Si una propiedad del Estado *Mérida* fue registrada con una población local no incluida en el catálogo base, esa población se integra automáticamente en la lista desplegable de ciudades de *Mérida*.

## 7. Fuera de Alcance
- Cambiar la duración por defecto en el formulario modal de creación de reserva cuando se pulsa un día puntual del mapa de calor (se mantiene en 1 noche salvo que venga desde *Consultar Disponibilidad*, donde hereda exactamente el rango buscado).

## 8. Criterios de Finalización (DoD)
- [x] Requisitos `RF-1` a `RF-6` implementados y verificados mediante pruebas TDD en verde.
- [x] Suite completa `npm test` pasando al 100%.
- [x] Compilación `2026 12 004` generada, `AGENTS.md`/`memory.md` actualizados y cambios publicados en GitHub (`origin/main`).
