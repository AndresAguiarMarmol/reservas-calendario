# Spec 003 — Acceso Directo por Licenciamiento y Localización Integral a Venezuela

Estado: implementada

## 1. Contexto y Objetivo
La aplicación **Reservas-Calendario** será operada para administrar propiedades de alquiler ubicadas en todo el territorio de **Venezuela**, y el control comercial de uso recaerá exclusivamente en el sistema de **Licenciamiento Offline** (prueba gratuita de 7 días + activación por token).

El objetivo de esta especificación es:
1. Eliminar la pantalla de contraseña inicial y el cierre de sesión para que el operador ingrese directamente al espacio de trabajo siempre que su período de prueba o licencia esté vigente, conservando las políticas activas anti-inspección y el bloqueo estricto cuando la licencia expire.
2. Localizar íntegramente el área geográfica y la configuración operativa a **Venezuela**: catálogo completo de sus **23 Estados, Distrito Capital y Dependencias Federales** con sus principales ciudades, selectores dependientes Estado → Ciudad, moneda en **Dólares Estadounidenses (USD)**, prefijos telefónicos de clientes `+58` y compatibilidad retroactiva con respaldos o propiedades creadas previamente.

## 2. Usuarios y Roles
- **Operador / Administrador del Portafolio (Venezuela):** Abre la aplicación y entra directamente a gestionar propiedades, mapa de calor, disponibilidad, reservaciones y respaldos mientras su prueba de 7 días o licencia offline esté activa.
- **Emisor de Licencias (Andrés Aguiar — Santiago de Chile):** Mantiene la firma reglamentaria de autoría y el canal de emisión de licencias (`+56933395447`).

## 3. Historias de Usuario
- **HU-1:** Como operador con licencia o período de prueba vigente, quiero acceder directamente al Mapa de Calor al abrir la aplicación sin tener que escribir una contraseña cada vez, para agilizar la atención diaria a clientes.
- **HU-2:** Como propietario del software, quiero que el licenciamiento offline (prueba de 7 días y bloqueo por expiración) y las políticas anti-inspección sigan operando plenamente tras retirar la contraseña inicial.
- **HU-3:** Como operador en Venezuela, quiero seleccionar el **Estado** y la **Ciudad** de cada apartamento, casa o local desde el catálogo oficial de Venezuela (con libertad para escribir localidades específicas), y filtrar el mapa de calor, la disponibilidad y las propiedades por Estado y Ciudad.
- **HU-4:** Como operador en Venezuela, quiero que todas las tarifas, montos, abonos y resúmenes de WhatsApp para clientes reflejen **USD (`$`)** y formato de contacto venezolano (`+58`), sin perder datos al importar respaldos de versiones anteriores.

## 4. Definiciones y Glosario
- **Entidad Federal (Estado):** Cualquiera de las 25 divisiones territoriales de Venezuela (23 Estados + Distrito Capital + Dependencias Federales).
- **Acceso Directo por Licenciamiento:** Modelo de arranque sin pantalla de login donde la única puerta de acceso es la vigencia del período de prueba gratuito de 7 días o de un token de licencia válido.
- **Moneda Operativa:** Dólares estadounidenses (**USD**), expresados con el símbolo `$` y etiqueta `USD` para tarifas, montos estimados, abonos y mensajes a clientes.

## 5. Requisitos Funcionales (EARS)

### A. Acceso Directo sin Contraseña Inicial
- **RF-1:** CUANDO el operador abre la aplicación con un período de prueba vigente o una licencia offline activa, EL SISTEMA presenta directamente el espacio principal operativo sin mostrar ninguna pantalla de contraseña ni requerir inicio de sesión.
- **RF-2:** SI el período de prueba de 7 días o la licencia temporal ha expirado sin un token válido activo, ENTONCES EL SISTEMA oculta el contenido operativo y muestra de inmediato la pantalla bloqueante de activación de licencia hasta que se valide un token offline válido.
- **RF-3:** EL SISTEMA elimina todos los controles de cierre de sesión y pantallas de clave maestra, manteniendo intactas las políticas activas anti-inspección y la verificación criptográfica offline de licencias.

### B. Área Geográfica Venezuela (Estados y Ciudades)
- **RF-4:** EL SISTEMA dispone de un catálogo completo y offline de Venezuela integrado por las **25 entidades federales** (23 Estados, Distrito Capital y Dependencias Federales) junto con sus principales ciudades y destinos turísticos/comerciales.
- **RF-5:** CUANDO el operador registra o edita una propiedad, EL SISTEMA permite seleccionar el **Estado** desde la lista oficial de Venezuela y ofrece sugerencias automáticas de **Ciudades** correspondientes a ese Estado (permitiendo también ingresar manualmente cualquier localidad o sector específico).
- **RF-6:** CUANDO el operador filtra el Mapa de Calor consolidado, consulta Disponibilidad o filtra el Pool de Propiedades, EL SISTEMA permite filtrar por **Estado** (selector oficial de Venezuela) y por **Ciudad** (acotada al Estado elegido o búsqueda de texto libre insensible a acentos).
- **RF-7:** EL SISTEMA reemplaza en toda la interfaz, etiquetas, mensajes de error y resúmenes el término "Región" por **"Estado"** y "Ciudad / Comuna" por **"Ciudad"**.

### C. Configuración Localizada a Venezuela y Retrocompatibilidad
- **RF-8:** EL SISTEMA formatea todas las tarifas por día/semana/mes, montos estimados, abonos y mensajes manuales de WhatsApp al cliente en **Dólares Estadounidenses (USD)**, y utiliza ejemplos y prefijo de referencia venezolano (`+58`) para teléfonos de clientes.
- **RF-9:** EL SISTEMA mantiene intacta la firma de autoría reglamentaria en el pie de página (`Análisis/Diseño de Andres Aguiar V`, versión fija `YYYY MM NNN`, Santiago de Chile y contacto `+56933395447`) y el canal de solicitud de licencias por WhatsApp hacia `+56933395447`.
- **RF-10:** SI existen propiedades almacenadas previamente o se restaura un respaldo portátil anterior que contenga el campo geográfico `region` en lugar de `estado`, ENTONCES EL SISTEMA migra transparentemente ese valor hacia `estado` sin perder datos ni rechazar respaldos válidos previos.

## 6. Requisitos No Funcionales
- **RNF-1 (100% Offline):** El catálogo completo de Estados y Ciudades de Venezuela debe funcionar sin internet y en apertura directa local.
- **RNF-2 (Compatibilidad de Licencias):** El protocolo de licenciamiento (`REQ|<dispositivo>|<correo>`, sal y verificación de firma) debe permanecer 100% compatible con el Administrador de Licencias existente.
- **RNF-3 (Cero Regresiones):** Todas las funcionalidades de Spec 002 (modelo BNB, mapa de calor anual consolidado/individual, bloqueo de solapamientos, alertas de compromiso vencido, WhatsApp manual y respaldos) deben continuar operando al 100%.

## 7. Casos Límite y Manejo de Errores
- **Cambio de Estado en formulario de propiedad:** Al cambiar de Estado (ej. de *Miranda* a *Nueva Esparta*), las sugerencias de ciudades se actualizan de inmediato a las ciudades del nuevo Estado sin bloquear el guardado si el usuario escribe una población local.
- **Búsqueda sin acentos en Venezuela:** Buscar `"merida"`, `"anzoategui"`, `"tachira"`, `"bolivar"`, `"falcon"` o `"lecheria"` coincide correctamente con las entidades y ciudades con tilde.
- **Restauración de respaldo antiguo (Spec 002):** Un respaldo exportado antes de Spec 003 (con `region`) pasa la validación de integridad y se restaura convirtiendo `region` → `estado` automáticamente.
- **Vencimiento de licencia sin botón de logout:** Cuando expira la licencia, el diálogo bloqueante no puede cerrarse con `Esc` ni clic externo y solo se desbloquea al ingresar un token válido.

## 8. Fuera de Alcance
- Conversión automática de tasa BCV / cambio diario entre USD y Bolívares en tiempo real.
- Mapas geográficos satelitales o integración con Google Maps / OpenStreetMap.
- Sincronización en la nube o multi-usuario.

## 9. Criterios de Finalización (DoD)
- [x] Todos los Requisitos Funcionales (`RF-1` a `RF-10`) verificados mediante pruebas unitarias e integración en verde.
- [x] Catálogo de las 25 entidades federales de Venezuela y sus ciudades validado por pruebas automatizadas.
- [x] Suite completa pasando al 100% sin pantalla de contraseña inicial y con licenciamiento + anti-tamper intactos.
- [x] Compilación de versión fija `2026 12 003` aplicada, documentación sincronizada y rama `main` publicada en GitHub.

## 10. Dudas Abiertas
- Ninguna pendiente (moneda USD, firma/licencias de autor mantenidas y ejecución continua aprobadas por el usuario).
