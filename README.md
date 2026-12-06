# SaludSinBarreras — Grupo 5

Plataforma web de telemedicina accesible para personas con discapacidad visual, auditiva, motriz, cognitiva o del habla.
Prototipo de la materia Usabilidad y Accesibilidad (ULEAM), construido a partir de los formatos F1 a F4.

La interfaz incorpora como referencia visual el [logotipo del portal del IESS](https://www.iess.gob.ec/wp-content/themes/s5_business_line/images/s5_logo.png) y utiliza Open Sans, disponible localmente bajo la licencia incluida en `public/fonts/OFL-Open-Sans.txt`. Es un prototipo académico independiente.

**Equipo:** Elkin Delgado Licoa (líder y desarrollo) · Jork Lucas Garcia (análisis) · Jhonny Castillo Mero (pruebas y desarrollo de apoyo)

## Cómo ejecutarlo

Consulta [requisitos del profesor, pruebas y guía para la PC de la universidad](ESTADO-PROYECTO.md).

```bash
npm install
npm run dev          # frontend en http://localhost:4321
npm run agente       # agente IA no conversacional en Rust (http://127.0.0.1:8787), en otra terminal
```

El agente Rust es opcional: si no está encendido, el frontend usa su motor local y todo sigue funcionando.
Necesita Rust 1.80 o superior (`cargo`). Pruebas del agente: `npm run agente:test`.

Otros comandos: `npm run build`, `npm run preview`, `npm run check` (tipos con `astro check`).

## Cuentas de prueba

Inicia sesión en `/login` con el usuario de la tabla; el tipo de cuenta se identifica automáticamente. La contraseña de estas cuentas ficticias es `salud2026`. Al entrar como paciente se aplican sus apoyos guardados.

| Rol | Usuario | Persona |
|---|---|---|
| Profesional | `MSP-130982` | Dra. Valeria Viteri, Medicina General |
| Profesional | `MSP-118455` | Dr. Andrés Cedeño, Psicología |
| Profesional | `MSP-142310` | Dra. Camila Zamora, Pediatría |
| Paciente | `9900000001` | Mateo Pérez, 8 años, discapacidad auditiva |
| Paciente | `9900000002` | Sofía Torres, 7 años, sin discapacidad registrada |
| Paciente | `9900000003` | Daniel Ruiz, 10 años, sin discapacidad registrada |

Las cuentas antiguas de ejemplo y sus citas se retiran de las vistas. En los navegadores que ya las tenían se conserva un respaldo local; los registros de otras personas se mantienen. Los identificadores y contactos de los niños son ficticios.

Los datos viven en el navegador (localStorage) y se sincronizan entre pestañas: abre al paciente en una pestaña y a la
profesional en otra para ver los avisos en vivo. Para volver a los datos de ejemplo: **Ayuda › Opciones de la demostración**.

## Flujo sugerido para la presentación

1. **Paciente nuevo** (`/paciente/registro`): marcar una discapacidad muestra sus apoyos y, al guardar, el menú de accesibilidad se configura solo.
2. **Profesional** (`/profesional`): confirmar citas y consultar la ficha de apoyos.
3. **Videoconsulta** (`/profesional/consulta`, `/paciente/sala`): el agente Rust comparte la comunicación en tiempo real y permite conectar la cámara y el micrófono entre dispositivos.
4. **Cierre clínico**: resumen IA → firma → receta (genera recordatorios) → historia clínica → seguimiento.

## Estructura

```
src/
  components/      AccessibilityMenu (F3), SessionTimeout (F4 2.2.1), VideoRoom (sala compartida)
  layouts/         BaseLayout: navegación por rol, ayuda fija, regiones vivas
  lib/
    accessibility.ts, shortcuts.ts    opciones del menú y atajos Alt+Shift
    forms.ts, review.ts, autosave.ts  validación, revisión antes de enviar y borradores (F4)
    supports.ts                       discapacidad → apoyos → opciones del menú (tabla del F4)
    data/                             citas, profesionales, intérpretes, consulta, tratamiento, historia
    ai-harness/                       harness no conversacional (proveedor por defecto: agente Rust)
    realtime.ts                       canal de la videoconsulta (WebSocket del agente o modo local)
  pages/
    paciente/  profesional/  interprete/  login, ayuda, trazabilidad, ia-harness
backend/agente-ia/                    agente en Rust (Axum): tareas cerradas, glosas LSEc, lector, WebSocket
```

## Trazabilidad

La página `/trazabilidad` relaciona cada requisito del F2 (RF-01 a RF-24) con su pantalla, las 15 opciones del menú del
F3 con su criterio WCAG y los criterios del F4 con su implementación.

## Límites del prototipo

- Las glosas y pictogramas se generan por reglas como apoyo visual. El personaje y las ilustraciones del alfabeto manual son experimentales y no han sido validados por personas conocedoras de LSEC; no traducen una consulta a Lengua de Señas Ecuatoriana.
- La videollamada usa WebRTC y requiere que los dispositivos puedan conectarse directamente; todavía no dispone de servidor de retransmisión. Para usar cámara y micrófono desde otro dispositivo es necesario acceder mediante HTTPS.
- No hay servidor de datos ni autenticación real: es un prototipo para validar usabilidad y accesibilidad.
