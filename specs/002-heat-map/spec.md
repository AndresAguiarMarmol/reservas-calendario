# Spec 002 — Gestión de Ocupación, Mapa de Calor tipo GitHub y Reservaciones de Propiedades

Estado: implementada

## 1. Contexto y Objetivo
El cliente administra un portafolio (pool) de propiedades compuestas por **apartamentos, casas y locales** ubicados en distintas ciudades y regiones del país, destinados al alquiler por **días, semanas o meses**.

Actualmente se requiere una herramienta operativa que permita al administrador:
1. Mantener un registro ordenado del pool de propiedades y su disponibilidad real sin riesgo de dobles reservas.
2. Visualizar de forma inmediata y panorámica la ocupación anual mediante un **mapa de calor tipo GitHub** (tanto consolidado de todo el portafolio como individual por propiedad), distinguiendo días **Ocupados**, **Comprometidos** y **Desocupados**.
3. Consultar rápidamente qué propiedades están 100% libres para un rango de fechas, tipo de inmueble, ubicación y capacidad, y crear reservaciones para nuevos clientes directamente desde esa consulta o desde el mapa de calor.

## 2. Usuarios y Roles
- **Operador / Administrador del Portafolio:** Único usuario autenticado de la aplicación (tras superar la puerta de acceso y verificación de licencia de Spec 001). Registra y administra propiedades, consulta el mapa de calor consolidado e individual, busca disponibilidad para nuevos clientes y gestiona el ciclo de vida completo de las reservaciones (crear, confirmar, editar y cancelar).
- **Cliente Arrendatario (actor externo):** Persona o empresa que solicita un alquiler por días, semanas o meses. No opera directamente el sistema en esta versión; sus datos de contacto y condiciones de estadía son registrados por el Operador.

## 3. Historias de Usuario
- **HU-1:** Como operador, quiero registrar y organizar apartamentos, casas y locales de todo el país con sus características y tarifas referenciales, para mantener centralizado mi portafolio de arriendo.
- **HU-2:** Como operador, quiero ver un mapa de calor anual consolidado de todo mi pool de propiedades y poder filtrar o entrar al mapa individual de cada propiedad, para detectar al instante períodos de alta demanda, huecos disponibles y reservas pendientes de confirmación.
- **HU-3:** Como operador, quiero buscar qué propiedades activas están 100% libres en un rango de fechas según tipo de inmueble, ciudad/región y capacidad mínima, para responder rápidamente a un cliente nuevo e iniciar su reservación en un solo paso.
- **HU-4:** Como operador, quiero registrar reservaciones bajo el modelo de noches (check-in / check-out) impidiendo cualquier cruce con días ocupados o comprometidos, para eliminar por completo el riesgo de sobreventa.
- **HU-5:** Como operador, quiero hacer clic sobre cualquier día del mapa de calor para inspeccionar el detalle de ocupación, confirmar manualmente una reserva comprometida cuando el cliente paga, editar fechas o cancelar y liberar los días, así como recibir una alerta visual cuando una reserva comprometida supera su fecha límite de confirmación.
- **HU-6:** Como operador, quiero archivar/desactivar una propiedad que ya tiene historial de reservas en lugar de eliminarla permanentemente, para no perder trazabilidad de ocupación histórica.

## 4. Definiciones y Glosario
- **Propiedad:** Unidad arrendable del portafolio, clasificada en uno de tres tipos: **Apartamento**, **Casa** o **Local**. Puede estar en estado **Activa** (disponible para nuevas reservas) o **Archivada/Desactivada** (excluida de nuevas reservas pero conservando su historial).
- **Modelo de Noches (Modelo BNB):** Regla de ocupación donde una reservación con fecha de inicio (*check-in*) y fecha de término (*check-out*) ocupa todas las noches desde `check-in` hasta la noche anterior al `check-out` (intervalo semiabierto `[check-in, check-out)`). El día de `check-out` queda libre para recibir un nuevo `check-in` ese mismo día. La estancia mínima es de 1 noche (`check-out > check-in`).
- **Estado Ocupado:** Día o reservación **confirmada y pagada** (alquiler en firme).
- **Estado Comprometido:** Día o reservación **pendiente de confirmación** (bloquea temporalmente las noches contra nuevas reservas hasta que el operador confirme el pago o la cancele manualmente).
- **Estado Desocupado:** Día libre sin reservación activa (ni ocupada ni comprometida) para una propiedad.
- **Mapa de Calor tipo GitHub:** Grilla anual de 12 meses organizada por semanas y días de la semana, donde cada celda representa un día calendario coloreado según su estado (vista individual) o según la intensidad de ocupación del portafolio (vista consolidada).
- **Modalidad de Alquiler:** Tipo de estadía acordada con el cliente: **Días**, **Semanas** o **Meses**.
- **Solapamiento (Conflicto de Fechas):** Situación en que dos reservaciones activas (*Ocupadas* o *Comprometidas*) de una misma propiedad comparten al menos una noche dentro de sus intervalos `[check-in, check-out)`.

## 5. Requisitos Funcionales (EARS)

### A. Gestión del Pool de Propiedades
- **RF-1:** CUANDO el operador registra una nueva propiedad, EL SISTEMA permite ingresar los datos obligatorios (**Nombre o Código**, **Tipo** [Apartamento / Casa / Local], **Ciudad/Comuna** y **Región**) y los datos complementarios (**Dirección exacta**, **Capacidad de personas**, **Tarifa referencial por día**, **Tarifa referencial por semana**, **Tarifa referencial por mes** y **Notas**), creando la propiedad en estado **Activa**.
- **RF-2:** SI el operador intenta guardar una propiedad sin completar los campos obligatorios, con capacidad menor a 1, con tarifas negativas o con un Nombre/Código ya existente en otra propiedad activa, ENTONCES EL SISTEMA rechaza el guardado e indica de forma específica los campos a corregir.
- **RF-3:** CUANDO el operador edita los datos de una propiedad existente, EL SISTEMA actualiza su información preservando intactas todas sus reservaciones históricas, actuales y futuras.
- **RF-4:** SI el operador intenta eliminar una propiedad que posee reservaciones registradas (activas, futuras o históricas), ENTONCES EL SISTEMA impide la eliminación destructiva y ofrece la acción **Archivar / Desactivar**; MIENTRAS una propiedad permanezca archivada, EL SISTEMA la excluye de las búsquedas de disponibilidad y bloquea la creación de nuevas reservas sobre ella, pero conserva su historial de ocupación y permite reactivarla posteriormente.
- **RF-5:** CUANDO el operador consulta el listado del pool de propiedades, EL SISTEMA permite filtrar por estado (**Activas**, **Archivadas** o **Todas**), **Tipo de inmueble**, **Ciudad/Región** y búsqueda por texto en nombre o código.

### B. Mapa de Calor de Ocupación tipo GitHub
- **RF-6:** CUANDO el operador accede a la vista principal de ocupación, EL SISTEMA muestra un **mapa de calor tipo GitHub** correspondiente al año calendario completo (12 meses, con etiquetas de meses y días de la semana), acompañado de un selector para navegar entre años (año actual, anteriores y futuros) y una leyenda explícita de estados e intensidades.
- **RF-7:** EL SISTEMA permite alternar en todo momento entre dos modos del mapa de calor: **Vista Consolidada del Pool** y **Vista Individual por Propiedad** (seleccionando cualquier propiedad del portafolio), permitiendo además acotar la vista consolidada por **Tipo de inmueble** y **Ciudad/Región**.
- **RF-8:** MIENTRAS esté activa la **Vista Individual por Propiedad**, EL SISTEMA colorea cada día calendario del año seleccionado de forma inequívoca según el estado de esa noche bajo el modelo BNB (`[check-in, check-out)`): **Desocupado**, **Comprometido** u **Ocupado**, mostrando además un distintivo visual cuando una reserva comprometida tenga su fecha límite de confirmación vencida.
- **RF-9:** MIENTRAS esté activa la **Vista Consolidada del Pool**, EL SISTEMA calcula para cada día calendario la ocupación sobre las propiedades activas filtradas y aplica una escala visual gradual de intensidad según el porcentaje de ocupación del día (desde 0% libre hasta 100% ocupado), distinguiendo también los días que presentan propiedades comprometidas pendientes de confirmación.
- **RF-10:** MIENTRAS se visualiza cualquier año y modo del mapa de calor, EL SISTEMA muestra un panel resumen con métricas del período visible: porcentaje de ocupación, total de noches ocupadas, total de noches comprometidas y cantidad de propiedades consideradas.
- **RF-11:** CUANDO el operador hace clic sobre un día en la **Vista Individual por Propiedad**, EL SISTEMA:
  - Si el día está **Ocupado** o **Comprometido**, abre el detalle completo de la reservación asociada con acciones directas para **Confirmar pago (pasar a Ocupado)**, **Editar reservación** o **Cancelar y liberar días**.
  - Si el día está **Desocupado** y la propiedad está activa, ofrece iniciar inmediatamente una nueva reservación con esa propiedad y esa fecha precargada como *check-in*.
- **RF-12:** CUANDO el operador inspecciona o hace clic sobre un día en la **Vista Consolidada del Pool**, EL SISTEMA presenta el desglose exacto de ese día indicando cuántas propiedades están **Ocupadas**, **Comprometidas** y **Desocupadas**, junto al listado de propiedades por estado con acceso directo al detalle de cada reservación o a iniciar una reservación sobre cualquiera de las propiedades desocupadas.

### C. Consulta de Disponibilidad para Nuevos Clientes
- **RF-13:** EL SISTEMA ofrece una sección de consulta de disponibilidad donde el operador puede ingresar **Fecha de check-in**, **Fecha de check-out** y combinar los filtros de **Tipo de inmueble**, **Ciudad/Región** y **Capacidad mínima**.
- **RF-14:** CUANDO el operador ejecuta una consulta de disponibilidad con un rango válido (`check-out > check-in`), EL SISTEMA muestra exclusivamente las propiedades **Activas** que cumplen todos los filtros seleccionados y se encuentran **100% desocupadas en todas las noches del rango `[check-in, check-out)`** (incluyendo propiedades cuyo *check-out* previo coincide con el nuevo *check-in*), exhibiendo sus datos principales, tarifas referenciales y un botón directo **"Reservar"**.
- **RF-15:** CUANDO el operador presiona **"Reservar"** en una propiedad del listado de disponibles, EL SISTEMA abre el formulario de nueva reservación con la propiedad, el *check-in*, el *check-out* y la cantidad de noches calculada previamente completados.

### D. Gestión y Ciclo de Vida de Reservaciones
- **RF-16:** CUANDO el operador crea una reservación, EL SISTEMA permite registrar: **Propiedad activa**, **Fecha de check-in**, **Fecha de check-out**, **Estado** (*Comprometido* u *Ocupado*), **Nombre del cliente**, **Teléfono/WhatsApp**, **Modalidad de alquiler** (*Días*, *Semanas* o *Meses*), **Monto estimado**, **Abono recibido**, **Fecha límite de confirmación** (opcional cuando el estado es *Comprometido*) y **Observaciones**.
- **RF-17:** SI el operador intenta guardar una reservación con fecha de *check-out* anterior o igual a la fecha de *check-in*, con campos obligatorios vacíos (propiedad, fechas, estado, nombre del cliente o modalidad), con montos negativos o sobre una propiedad archivada, ENTONCES EL SISTEMA bloquea el guardado y muestra un mensaje claro indicando la causa del error.
- **RF-18:** SI el rango `[check-in, check-out)` de una nueva reservación o de una reservación editada se superpone al menos una noche con cualquier reservación vigente (*Ocupada* o *Comprometida*) de la misma propiedad, ENTONCES EL SISTEMA rechaza el guardado de forma estricta e informa las fechas y la reservación con la que existe conflicto.
- **RF-19:** CUANDO el operador confirma manualmente una reservación en estado **Comprometido**, EL SISTEMA cambia su estado a **Ocupado**, permite registrar o actualizar el abono/monto pagado y actualiza de inmediato el color y métricas en ambas vistas del mapa de calor.
- **RF-20:** CUANDO el operador edita una reservación existente o decide **Cancelar** una reservación (previa confirmación explícita), EL SISTEMA aplica la modificación validando nuevamente la ausencia de solapamientos o libera de inmediato las noches canceladas en el mapa de calor, manteniendo la reservación marcada como cancelada en el historial sin bloquear disponibilidad futura.
- **RF-21:** MIENTRAS existan reservaciones en estado **Comprometido** cuya *fecha límite de confirmación* sea anterior o igual a la fecha actual del sistema, EL SISTEMA exhibe una alerta visual destacada al operador listando dichas reservaciones pendientes para su seguimiento manual, sin cancelar ni liberar sus días automáticamente.
- **RF-22:** CUANDO se crea, edita, confirma o cancela una propiedad o reservación, EL SISTEMA persiste los cambios de manera confiable para que permanezcan íntegros tras recargar o volver a abrir la aplicación.

### E. Comunicación Manual y Respaldo Portátil de Datos
- **RF-23:** CUANDO el operador visualiza el detalle de una reservación que tiene un teléfono de cliente registrado y presiona la acción **"Enviar resumen por WhatsApp"**, EL SISTEMA abre de forma manual el canal de WhatsApp dirigido a ese teléfono con un mensaje precargado que incluye nombre del cliente, propiedad, ubicación, fechas de check-in/check-out, modalidad, estado y monto/abono; SI la reservación no tiene teléfono válido, ENTONCES EL SISTEMA informa al operador que debe completar el número antes de compartir el resumen.
- **RF-24:** CUANDO el operador solicita generar un respaldo manual, EL SISTEMA descarga una copia completa y portátil de todas las propiedades y reservaciones registradas; CUANDO el operador selecciona un respaldo para restaurar, EL SISTEMA valida primero la estructura e integridad del respaldo, solicita confirmación explícita antes de reemplazar la información actual y, SI el respaldo está dañado o incompleto, ENTONCES rechaza la restauración manteniendo intactos los datos vigentes.

## 6. Requisitos No Funcionales
- **RNF-1 (Operación Offline y Rendimiento):** El cálculo de disponibilidad, la detección de solapamientos y el renderizado del mapa de calor anual de 365/366 días deben ejecutarse al 100% sin conexión a internet y actualizarse en menos de 300 milisegundos al cambiar de año, propiedad o filtro con hasta 100 propiedades y 1.000 reservaciones registradas.
- **RNF-2 (Responsividad y Ergonomía Móvil):** Todas las vistas (listado de propiedades, buscador de disponibilidad, formularios de reserva y mapa de calor con desplazamiento horizontal suave si el ancho es reducido) deben ser completamente operables desde 375 px de ancho hasta monitores de escritorio, sin pérdida de controles ni superposiciones.
- **RNF-3 (Accesibilidad y Contraste):** Los colores de los estados *Ocupado*, *Comprometido* y *Desocupado* deben ser claramente diferenciables tanto en modo Claro como en modo Oscuro (cumpliendo WCAG AA en textos y leyendas), con soporte de navegación por teclado y descripciones accesibles para cada día del mapa de calor.
- **RNF-4 (Integridad con Spec 001):** Toda la funcionalidad de esta especificación debe operar exclusivamente dentro del espacio protegido tras superar la puerta de acceso obligatoria y mientras el período de prueba o la licencia offline se encuentren vigentes.
- **RNF-5 (Resiliencia ante Datos Vacíos o Corruptos):** Al iniciar sin propiedades registradas, la aplicación debe mostrar estados vacíos claros que guíen al operador a crear su primera propiedad; ante datos guardados corruptos o incompletos, debe recuperarse de forma controlada sin bloquear la aplicación.

## 7. Casos Límite y Manejo de Errores
- **Reserva que cruza de un año a otro (ej. 28 de diciembre de 2026 al 5 de enero de 2027):** Las noches de diciembre se reflejan en el mapa de calor de 2026 y las noches de enero (hasta la noche del 4 de enero) se reflejan correctamente en el mapa de calor de 2027, detectando solapamientos a través del cambio de año.
- **Año bisiesto (366 días, ej. 2028):** El mapa de calor incluye el 29 de febrero sin desplazar los días de la semana ni distorsionar el cálculo de ocupación.
- **Rotación el mismo día (Back-to-back BNB):** Si el Cliente A tiene reserva del 10 al 15 de marzo (`check-out` el 15) y el Cliente B solicita del 15 al 20 de marzo (`check-in` el 15), el sistema **permite** la reserva sin marcar conflicto.
- **Estancia de 1 sola noche vs. mismo día:** Del 10 al 11 de marzo es válido (ocupa la noche del 10); del 10 al 10 de marzo es inválido y debe ser rechazado.
- **Reserva larga por semanas o meses (ej. 6 meses continuos):** Todas las noches intermedias se colorean correctamente y cualquier intento de reservar un día intermedio es rechazado con detalle del conflicto.
- **Edición de la propia reserva:** Al extender o acortar fechas de una reserva existente (ej. cambiar del 10–15 al 10–17), el sistema excluye la propia reserva del chequeo de solapamientos para no bloquearse contra sí misma, pero sí verifica cruces con todas las demás reservas de esa propiedad.
- **Propiedad con 0 reservas vs. pool vacío:** Si el pool no tiene propiedades activas, el mapa consolidado muestra 0% de ocupación sin divisiones por cero (`NaN`) y orienta al operador a registrar o activar una propiedad.
- **Propiedad archivada con reservas futuras ya confirmadas:** Sus reservas ya existentes siguen visibles en su mapa individual e historial, pero la propiedad no aparece en el buscador de disponibilidad para nuevos clientes ni admite nuevas reservas mientras permanezca archivada.
- **Cancelación y re-reserva inmediata:** Tras cancelar una reserva del 5 al 10 de abril, esas noches quedan inmediatamente *Desocupadas* y disponibles para una nueva reservación.
- **Resumen manual de WhatsApp sin teléfono:** Si una reserva fue creada sin teléfono o con un número sin dígitos suficientes, la acción manual de WhatsApp no abre un enlace roto y muestra un aviso claro al operador.
- **Restauración de respaldo dañado o vacío:** Si el operador intenta cargar un respaldo alterado, incompatible o incompleto, el sistema detiene la restauración, informa el error y no altera ninguna propiedad ni reservación existente.

## 8. Fuera de Alcance
- **Portal público para clientes finales:** La aplicación es de uso exclusivo del operador autenticado; los clientes no consultan ni reservan por sí mismos en esta versión.
- **Pasarelas de pago, cobros en línea, boletas o facturación electrónica** (el sistema solo registra montos referenciales/abonos y confirmación manual del operador).
- **Sincronización en la nube, base de datos remota y operación multi-usuario simultánea** (esta versión opera 100% local/offline en el dispositivo del operador).
- **Envío automático de mensajes, recordatorios o notificaciones por correo electrónico o WhatsApp** (solo se incluye el acceso manual desde el detalle de una reserva).
- **Generación de reportes administrativos o contables en formatos de documento o planilla (PDF / Excel).**

## 9. Criterios de Finalización (DoD)
- [x] Todos los Requisitos Funcionales (`RF-1` a `RF-24`) implementados y verificados mediante pruebas automatizadas deterministas y recorrido funcional completo.
- [x] Verificación explícita de todos los casos límite: modelo BNB (rotación mismo día), cruce de año, año bisiesto, bloqueo estricto ante solapamientos, edición propia sin falso conflicto, archivo de propiedades con historial, alertas de compromiso vencido, resumen manual de WhatsApp y validación/restauración de respaldos.
- [x] Suite completa de pruebas pasando al 100% sin regresiones sobre Spec 001 (acceso, anti-tamper y licenciamiento).
- [x] Validación visual y ergonómica en escritorio y móvil (375 px) en tema Claro y Oscuro, sin errores en consola.
- [x] Memoria y guía del proyecto sincronizadas tras completar la implementación.

## 10. Dudas Abiertas
- Ninguna pendiente: todas las aclaraciones fueron resueltas por el usuario y consolidadas en los requisitos `RF-1` a `RF-24` y en la sección Fuera de Alcance.
