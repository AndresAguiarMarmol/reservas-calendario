# Spec 005 — Sección de Reportes Básicos de Gestión (Ocupación, Ingresos, Cobranza y Agenda)

Estado: implementada

## 1. Contexto y Objetivo
Para administrar exitosamente un portafolio de apartamentos, casas y locales en Venezuela, el operador necesita transformar sus propiedades y reservaciones en información gerencial y operativa accionable sin depender de planillas manuales ni herramientas externas.

El objetivo de esta especificación es incorporar una **Sección de Reportes** 100% offline con los 5 reportes fundamentales de gestión de arriendos (en **USD** y con filtros geográficos de **Venezuela**), más exportación a **CSV (Excel)** e **Impresión / Guardar PDF**.

## 2. Usuarios y Roles
- **Operador / Administrador del Portafolio:** Consulta indicadores ejecutivos, evalúa rentabilidad por propiedad y por Estado/Ciudad, hace seguimiento de cuentas por cobrar y coordina entradas y salidas diarias.

## 3. Historias de Usuario
- **HU-1:** Como operador, quiero ver un resumen ejecutivo con tasa de ocupación, ingresos confirmados, saldos por cobrar, ADR, RevPAR y cancelaciones del período elegido, para evaluar la salud del negocio al instante.
- **HU-2:** Como operador, quiero comparar la ocupación y los ingresos USD entre cada propiedad y entre cada Estado de Venezuela, para identificar qué inmuebles y plazas rinden mejor.
- **HU-3:** Como operador, quiero consultar un listado de cuentas por cobrar y reservas comprometidas pendientes con acceso directo a confirmar el pago o escribir por WhatsApp al cliente, para reducir morosidad y cierres perdidos.
- **HU-4:** Como operador, quiero revisar la agenda cronológica de check-ins y check-outs del período para coordinar entregas de llaves y limpieza sin olvidos.
- **HU-5:** Como operador, quiero exportar los reportes a formato CSV compatible con Excel o imprimirlos/guardarlos como PDF desde el navegador para compartir resultados con socios o propietarios.

## 4. Definiciones y Glosario
- **Período de Reporte (`Desde` – `Hasta`):** Ventana de fechas calendario inclusivas sobre la cual se evalúan noches, ocupación e ingresos (`totalDiasPeriodo` noches posibles por propiedad activa).
- **Prorrateo por Noches (Estándar BNB/Hotelero):** Cuando una reservación cruza los límites del período consultado, solo se contabilizan las noches que caen dentro del período y la fracción proporcional de su monto estimado (`montoEstimado × nochesEnPeriodo / nochesTotales`).
- **ADR (Tarifa Promedio Diaria):** Ingresos confirmados del período divididos entre las noches ocupadas confirmadas del período (en USD).
- **RevPAR (Ingreso por Noche Disponible):** Ingresos confirmados del período divididos entre el total de noches disponibles del portafolio filtrado en el período (en USD).
- **Saldo por Cobrar:** Diferencia positiva entre el monto estimado y el abono registrado de una reservación vigente (`max(0, montoEstimado - abono)`).

## 5. Requisitos Funcionales (EARS)
- **RF-1:** EL SISTEMA incorpora la sección **Reportes** dentro del área operativa protegida por licenciamiento, con selector de período (**Desde** y **Hasta**), accesos rápidos (*Este mes*, *Mes anterior*, *Año actual*, *Próximos 30 días*) y filtros combinables por **Tipo de inmueble** y cascada **Estado → Ciudad** de Venezuela.
- **RF-2:** CUANDO el operador selecciona un período válido (`Hasta >= Desde`), EL SISTEMA calcula y presenta el **Reporte 1 (Resumen Ejecutivo)** con: Tasa de Ocupación Efectiva (%), Noches Ocupadas y Comprometidas, Ingresos Confirmados (USD), Ingresos Comprometidos (USD), Saldo por Cobrar (USD), ADR (USD), RevPAR (USD), total de reservas vigentes y Tasa de Cancelación (%).
- **RF-3:** CUANDO una reservación atraviesa el inicio o el fin del período consultado, EL SISTEMA prorratea exactamente las noches y los ingresos proporcionales correspondientes únicamente a las noches comprendidas dentro del período.
- **RF-4:** EL SISTEMA genera el **Reporte 2 (Desempeño por Propiedad)** listando cada inmueble del filtro con su Estado/Ciudad, Tipo, noches ocupadas, noches comprometidas, porcentaje de ocupación con indicador visual, ingresos confirmados USD, saldo pendiente USD y ADR USD, ordenado por mayor ingreso confirmado.
- **RF-5:** EL SISTEMA genera el **Reporte 3 (Desempeño por Estado de Venezuela)** agrupando las propiedades por Estado y mostrando cantidad de propiedades, noches ocupadas, noches comprometidas, porcentaje de ocupación, ingresos confirmados USD y saldo por cobrar USD.
- **RF-6:** EL SISTEMA genera el **Reporte 4 (Cuentas por Cobrar y Compromisos Pendientes)** listando las reservaciones vigentes del período con saldo pendiente mayor a cero o estado *Comprometido*, priorizando las que tienen fecha límite vencida y ofreciendo acciones directas para inspeccionar/confirmar pago o abrir WhatsApp hacia el cliente.
- **RF-7:** EL SISTEMA genera el **Reporte 5 (Agenda de Check-ins y Check-outs)** listando cronológicamente las salidas (check-outs) y entradas (check-ins) de reservaciones vigentes que ocurren dentro del período (mostrando salidas antes que entradas en el mismo día para coordinación operativa).
- **RF-8:** SI el rango de fechas es inválido (`Hasta < Desde`) o el portafolio/período no contiene datos, ENTONCES EL SISTEMA informa claramente el error o muestra métricas en cero (`0` / `0%`) sin errores matemáticos ni valores indefinidos.
- **RF-9:** CUANDO el operador presiona **"Exportar CSV"**, EL SISTEMA descarga un archivo CSV codificado en UTF-8 con compatibilidad directa para Excel (preservando acentos y caracteres especiales) correspondiente al reporte visible; CUANDO presiona **"Imprimir / PDF"**, EL SISTEMA prepara una vista limpia de impresión del reporte ocultando barras de navegación y controles auxiliares.

## 6. Requisitos No Funcionales
- **RNF-1 (100% Offline y Cero Dependencias):** Todos los cálculos, tablas, exportación CSV y vista de impresión operan sin conexión a internet y sin librerías externas.
- **RNF-2 (Responsividad y Contraste):** Las tarjetas KPI y tablas de reportes se adaptan desde 375 px (con desplazamiento horizontal suave en tablas) tanto en modo Claro como Oscuro.
- **RNF-3 (Cero Regresiones):** Mantiene intactos Spec 001 (licenciamiento y anti-tamper), Spec 002 (mapa de calor, modelo BNB y respaldos), Spec 003 (Venezuela/USD) y Spec 004 (check-out +7 días y cascada Estado→Ciudad).

## 7. Casos Límite y Manejo de Errores
- **Pool vacío o 0 noches ocupadas:** Ocupación = `0%`, ADR = `$0 USD`, RevPAR = `$0 USD`, Tasa de cancelación = `0%` (sin `NaN` ni `Infinity`).
- **Reserva de fin de año (28 dic → 2 ene) reportando Diciembre:** Contabiliza 4 de 5 noches (80% del monto) en Diciembre y 1 de 5 noches (20%) en Enero.
- **Abono superior al monto estimado:** El saldo pendiente se acota a `$0 USD`.
- **Reservas canceladas:** Se contabilizan solo en *Canceladas* y *Tasa de Cancelación (%)*, sin sumar a ocupación, ingresos ni cobranza.
- **Propiedad archivada con reservas en el período:** Se incluye en las tablas de desempeño histórico del período sin distorsionar el cálculo de noches disponibles de propiedades activas.
- **Textos con comas, comillas o tildes en CSV:** Se escapan conforme a RFC 4180 y el archivo incluye marca UTF-8 BOM.

## 8. Fuera de Alcance
- Impuestos fiscales (IVA / IGTF), emisión de facturas o contabilidad de egresos/gastos de mantenimiento.
- Envío automático programado de reportes por correo electrónico.

## 9. Criterios de Finalización (DoD)
- [x] Requisitos `RF-1` a `RF-9` verificados mediante pruebas unitarias TDD e integración en verde.
- [x] Suite completa `npm test` pasando al 100% sin regresiones.
- [x] Compilación fija `2026 12 005` aplicada, `AGENTS.md`/`memory.md` actualizados y cambios publicados en GitHub (`origin/main`).
