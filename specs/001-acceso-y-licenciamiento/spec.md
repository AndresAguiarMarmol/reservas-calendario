# Spec 001 — Acceso Obligatorio, Protección Anti-Inspección y Licenciamiento Offline

Estado: implementada

## 1. Contexto y Objetivo
**Reservas-Calendario** necesita iniciar su desarrollo sobre una base segura, protegida y comercializable antes de construir el calendario y la gestión de reservas.
El objetivo de esta especificación es establecer tres pilares obligatorios desde el primer arranque:
1. Una puerta de acceso obligatoria mediante clave maestra verificada criptográficamente.
2. Políticas activas de disuasión y protección contra inspección no autorizada de la aplicación.
3. Un sistema autónomo de licenciamiento sin conexión a internet, con período de prueba gratuita de 7 días, identificador único por dispositivo y activación mediante token oficial compatible con el panel Administrador de Licencias.

## 2. Usuarios y Roles
- **Operador / Administrador de la App:** Persona que abre **Reservas-Calendario**, inicia sesión con la clave de acceso, consulta el estado de su licencia, solicita su activación por WhatsApp y activa un token de licencia.
- **Emisor de Licencias (Andrés Aguiar):** Recibe la solicitud de activación con el código del dispositivo y el correo del usuario, y entrega el token de activación correspondiente desde el Administrador de Licencias.

## 3. Historias de Usuario
- **HU-1:** Como operador de la aplicación, quiero que al abrir **Reservas-Calendario** se me solicite obligatoriamente la clave de acceso antes de mostrar cualquier contenido operativo, para evitar el uso no autorizado.
- **HU-2:** Como propietario del software, quiero que la aplicación disuada y bloquee acciones comunes de inspección y copia no autorizada, para proteger la integridad de la herramienta.
- **HU-3:** Como nuevo usuario, quiero disponer automáticamente de un período de prueba gratuita de 7 días desde mi primer uso sin necesidad de conexión a internet, para evaluar la aplicación de inmediato.
- **HU-4:** Como usuario en período de prueba o con prueba vencida, quiero visualizar mi código de solicitud de licencia, enviarlo por WhatsApp con un clic y pegar el token de activación recibido, para desbloquear la aplicación de forma permanente o temporal según el plan contratado.
- **HU-5:** Como operador autenticado, quiero ver siempre de forma clara el estado actual de mi licencia (en escritorio y teléfono móvil) y poder cerrar mi sesión cuando termine de usar la aplicación.

## 4. Definiciones y Glosario
- **Identificador de Dispositivo:** Código único persistente asignado automáticamente al equipo/navegador en su primer uso, usado para vincular la licencia a ese dispositivo.
- **Período de Prueba (Trial):** Ventana gratuita de 7 días calendario contados desde la primera apertura registrada en el dispositivo.
- **Código de Solicitud (`REQ`):** Cadena estructurada con formato `REQ|<identificador_dispositivo>|<correo>` que el usuario envía al emisor para obtener su token.
- **Token de Activación:** Código firmado criptográficamente emitido por el Administrador de Licencias para un dispositivo, un correo y una fecha de vencimiento (o vigencia vitalicia), verificable sin conexión a internet.
- **Estado de Licencia:** Situación vigente del dispositivo, que puede ser *Prueba Activa*, *Prueba Vencida*, *Licencia Activa (con días restantes)* o *Licencia Vitalicia Activa*.

## 5. Requisitos Funcionales (EARS)

### A. Acceso Obligatorio y Gestión de Sesión
- **RF-1:** CUANDO el usuario abre la aplicación sin una sesión activa, EL SISTEMA oculta el contenido operativo principal y presenta una pantalla de acceso obligatoria solicitando la clave maestra.
- **RF-2:** CUANDO el usuario envía la clave maestra en la pantalla de acceso, EL SISTEMA valida la credencial mediante verificación criptográfica sin comparar ni exponer la clave original en texto visible.
- **RF-3:** CUANDO la clave ingresada es válida, EL SISTEMA inicia la sesión activa del operador, oculta la pantalla de acceso y evalúa inmediatamente el estado de licenciamiento del dispositivo.
- **RF-4:** SI la clave ingresada es vacía o incorrecta, ENTONCES EL SISTEMA rechaza el ingreso, mantiene oculto el contenido principal, muestra un mensaje claro de error y devuelve el foco al campo de contraseña.
- **RF-5:** MIENTRAS la sesión permanezca abierta en la ventana actual del navegador y el usuario recargue la aplicación, EL SISTEMA conserva la sesión sin exigir nuevamente la clave maestra.
- **RF-6:** CUANDO el operador presiona la acción "Cerrar sesión", EL SISTEMA finaliza la sesión activa de inmediato, oculta el contenido principal y vuelve a mostrar la pantalla de acceso obligatoria.

### B. Políticas de Protección Anti-Inspección
- **RF-7:** CUANDO el usuario intenta abrir el menú contextual con clic secundario sobre elementos que no sean campos editables de texto, EL SISTEMA bloquea la acción y muestra una notificación breve indicando que el contenido está protegido.
- **RF-8:** CUANDO el usuario presiona accesos directos de inspección o visualización de código fuente (tecla de herramientas de desarrollo, inspector de elementos, consola, ver código fuente o guardar página), EL SISTEMA intercepta el atajo y muestra una notificación informativa de restricción.
- **RF-9:** CUANDO la aplicación inicia, EL SISTEMA emite un mensaje disuasivo de advertencia de seguridad en la consola de diagnóstico y protege las configuraciones base contra alteración en tiempo de ejecución.

### C. Licenciamiento Offline y Período de Prueba
- **RF-10:** CUANDO la aplicación detecta que el dispositivo no posee un Identificador de Dispositivo registrado, EL SISTEMA genera automáticamente un identificador único y lo conserva entre reinicios del navegador.
- **RF-11:** CUANDO la aplicación se ejecuta por primera vez en un dispositivo sin licencia activa, EL SISTEMA registra la fecha y hora de inicio del período de prueba gratuita de 7 días.
- **RF-12:** MIENTRAS el período de prueba de 7 días esté vigente y no exista licencia activada, EL SISTEMA permite acceder al espacio principal de la aplicación y muestra un indicador visible (tanto en móvil como en escritorio) con los días restantes de prueba.
- **RF-13:** SI el período de prueba de 7 días ha expirado y no existe una licencia activa válida, ENTONCES EL SISTEMA bloquea el acceso al contenido principal mediante una pantalla de activación de licencia que impide continuar operando hasta ingresar un token válido.
- **RF-14:** CUANDO el usuario abre el panel o pantalla de licenciamiento, EL SISTEMA muestra su Identificador de Dispositivo, permite ingresar o confirmar su correo de contacto, genera automáticamente el Código de Solicitud (`REQ|<dispositivo>|<correo>`) con opción de copiarlo al portapapeles y ofrece un enlace directo a WhatsApp (`+56933395447`) con el mensaje de solicitud precargado para **Reservas-Calendario**.
- **RF-15:** CUANDO el usuario ingresa un Token de Activación y presiona "Activar Licencia", EL SISTEMA valida sin conexión a internet su formato, campos obligatorios, pertenencia al Identificador de Dispositivo actual, fecha de vigencia y autenticidad de la firma criptográfica.
- **RF-16:** CUANDO el Token de Activación supera todas las validaciones, EL SISTEMA guarda la licencia de forma persistente, desbloquea inmediatamente la aplicación y actualiza el indicador superior a "Licencia Activa" (o "Licencia Vitalicia Activa").
- **RF-17:** SI el Token de Activación tiene formato inválido, está incompleto, pertenece a otro dispositivo, está vencido o posee una firma alterada, ENTONCES EL SISTEMA rechaza la activación y muestra el motivo específico del rechazo sin desbloquear la aplicación.
- **RF-18:** CUANDO una licencia temporal previamente activada alcanza su fecha de vencimiento, EL SISTEMA revoca automáticamente el estado activo y presenta la pantalla de bloqueo para renovación de licencia.

### D. Estructura Base de la Aplicación y Estándar Visual
- **RF-19:** MIENTRAS el usuario esté autenticado y cuente con prueba o licencia vigente, EL SISTEMA muestra el encabezado de **Reservas-Calendario** con el indicador de licencia clickeable (para abrir el panel de activación), alternancia de tema Claro/Oscuro persistente, botón de cierre de sesión, un espacio principal preparado para futuras funcionalidades y el pie de página reglamentario con autoría (`Análisis/Diseño de Andres Aguiar V`), versión fija de compilación (`YYYY MM NNN`) y contacto directo (`+56933395447`).

## 6. Requisitos No Funcionales
- **RNF-1 (Operación Offline y Apertura Directa):** El acceso, la verificación criptográfica y el licenciamiento deben funcionar al 100% sin conexión a internet y al abrir la aplicación directamente desde archivo local o desde un servidor estático.
- **RNF-2 (Compatibilidad con Emisor de Licencias):** El formato del Código de Solicitud (`REQ`) y la verificación de firma del Token de Activación deben ser 100% compatibles con los tokens emitidos por el panel Administrador de Licencias existente.
- **RNF-3 (Responsividad y Ergonomía Móvil):** La pantalla de acceso, el panel de licenciamiento y el indicador superior de licencia deben visualizarse sin recortes ni desbordes horizontales desde anchos de pantalla de 375 px hasta escritorio.
- **RNF-4 (Accesibilidad):** Contrastes mínimos WCAG AA tanto en tema claro como oscuro, etiquetas asociadas a todos los campos de formulario y soporte completo de teclado (`Enter`, `Escape`, `Tab`).
- **RNF-5 (Resiliencia de Almacenamiento):** Ante almacenamiento bloqueado (modo incógnito estricto) o datos locales corruptos, la aplicación debe recuperarse de forma controlada sin fallos fatales y sin conceder acceso indebido.

## 7. Casos Límite y Manejo de Errores
- **Clave con espacios accidentales al inicio o final:** Los espacios extremos se limpian antes de validar; una cadena compuesta solo por espacios se considera vacía y es rechazada.
- **Token pegado con comillas o saltos de línea (desde WhatsApp o correo):** El sistema depura espacios, saltos de línea y comillas envolventes antes de decodificar y verificar el token.
- **Token con mayúsculas/minúsculas distintas en el dispositivo o correo:** La comparación del Identificador de Dispositivo y correo tolera diferencias de capitalización sin falsos rechazos.
- **Manipulación o corrupción de datos guardados de licencia:** Si los datos persistidos de licencia están alterados o incompletos, el sistema los descarta de forma segura y vuelve a evaluar el estado real de prueba o bloqueo.
- **Prueba en borde exacto de expiración (0 ms restantes):** En el instante exacto en que se cumplen los 7 días sin licencia válida, el período de prueba se considera expirado y se activa el bloqueo.
- **Licencia vitalicia (sin fecha de expiración):** Se reconoce como vigente indefinidamente y muestra la etiqueta de licencia vitalicia activa.
- **Clic derecho dentro de campos de contraseña, correo o token:** Se permite normalmente para que el usuario pueda pegar su contraseña o su token de licencia sin fricción.

## 8. Fuera de Alcance
- Funcionalidades del calendario, creación/edición de reservas, clientes, servicios, horarios o notificaciones de citas (se especificarán en specs posteriores).
- Autenticación con múltiples cuentas de usuario en la nube, recuperación de contraseña por correo o sincronización con bases de datos remotas.
- Emisión o generación de tokens de licencia dentro de esta misma aplicación cliente (esa función corresponde exclusivamente al panel Administrador de Licencias).

## 9. Criterios de Finalización (DoD)
- [x] Todos los Requisitos Funcionales (`RF-1` a `RF-19`) verificados mediante pruebas unitarias automatizadas y revisión de interfaz.
- [x] Suite completa de pruebas unitarias pasando al 100% en verde.
- [x] Verificación de flujo completo en escritorio y vista móvil (375 px): acceso denegado/concedido, prueba de 7 días, copia de código `REQ`, enlace WhatsApp, rechazo de token inválido, activación con token válido y bloqueo por vencimiento.
- [x] Sin errores ni advertencias críticas en consola.
- [x] Documentación del proyecto (`AGENTS.md` y `memory.md`) sincronizada y compilación de versión ejecutada.

## 10. Dudas Abiertas
- Ninguna pendiente tras la confirmación inicial del usuario (clave maestra con el mismo hash de Landing Page Novaprint, prueba gratuita de 7 días compatible con Administrador de Licencias y acceso obligatorio al arranque). Si deseas ajustar algún requisito antes de pasar al Plan Técnico (`plan.md`), indícalo en tu revisión.
