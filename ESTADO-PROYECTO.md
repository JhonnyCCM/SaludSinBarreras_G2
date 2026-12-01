# Requisitos del profesor y estado

Las notas se interpretaron como: ficha de usuario con discapacidad, categoría y condición específica, porcentaje, menú por categoría, tareas personalizadas, procesos simples y avatar de apoyo.

| Requisito | Implementación | Verificación reproducible |
|---|---|---|
| Ficha y registro específicos | Registro en 4 pasos y `/paciente/perfil`; categoría, condición, porcentaje opcional y apoyos elegidos | Registro completo y edición con persistencia en Playwright |
| Menú por discapacidad | Perfiles visual, auditivo, motriz, cognitivo y del habla combinables; ajustes individuales conservados | Combinación, recarga y teclado en Playwright |
| Personalización | Apoyos aplicados al entrar como paciente; tareas por discapacidad y estado de la cita | Panel, ficha antigua y perfil múltiple |
| Simplificación | Accesos directos a la próxima tarea y guía de pasos sin exigir porcentaje | Validación 0–100 y opción de no informarlo |
| IA / avatar | Alba, avatar SVG con texto y voz; guía contextual determinista. Agente Rust para tareas clínicas cerradas | Pantallas de los tres roles y pruebas del agente |

El avatar orienta el uso de la aplicación; no es un avatar animado que traduzca LSEc. Esa traducción requiere un modelo/servicio y validación con usuarios e intérpretes que todavía no están disponibles. Las glosas existentes siguen siendo apoyo textual por reglas.

## Para trabajar desde la PC de la universidad

Instalar Git y Node.js 24. En una terminal, para una copia nueva:

```powershell
git clone https://github.com/JhonnyCCM/SaludSinBarreras_G2.git
cd SaludSinBarreras_G2
npm ci
npm run dev
```

Para una copia existente sin cambios locales pendientes:

```powershell
git pull --ff-only origin main
npm ci
npm run dev
```

Abrir http://localhost:4321. No se necesita `.env` ni claves para la demo local. Los datos guardados en el navegador de una PC no viajan por Git; las cuentas de ejemplo sí están en el código. No resetear los datos de ejemplo si se quieren conservar registros creados durante las pruebas.

Agente opcional: instalar Rust estable (Windows también requiere Visual Studio Build Tools con C++) y ejecutar `npm run agente` en otra terminal. Sin agente funciona el motor local.

## Pruebas

```powershell
npm run check
npm run build
npx playwright install chromium
npm run test:e2e
npm run agente:test
```

GitHub Actions repite compilación, validación y pruebas al subir cambios. Las pruebas automáticas no sustituyen una evaluación con NVDA/TalkBack, cámara, micrófono e intérpretes reales.

Resultado local del 1 de diciembre de 2026: análisis de 63 archivos sin errores ni advertencias; compilación de 24 páginas; 23 pruebas Rust aprobadas en la validación del agente; 35 pruebas Playwright aprobadas con Microsoft Edge. Esto no acredita conformidad WCAG completa ni pruebas con dispositivos reales.

## Acceso preparado en un paso

La pantalla inicial y el login muestran tarjetas con los pacientes existentes y sus apoyos. Pulsar «Entrar como…» inicia la sesión y abre el panel personalizado sin pedir nuevamente rol, discapacidad, contraseña ni registro. El formulario tradicional sigue disponible. Se eliminó el paso independiente de «Aplicar sus apoyos», que modificaba la apariencia sin iniciar sesión.

María cubre la categoría auditiva; Carlos, la visual; Rosa, motriz y cognitiva; y Andrés, del habla. El perfil nuevo se incorpora a navegadores con datos antiguos sin restablecer fichas ni citas y sin inventar porcentajes. Los apoyos elegidos en una ficha existente se siguen utilizando al entrar.

Las 14 pruebas añadidas comprueban acceso desde inicio/login para los cuatro pacientes, aplicación de ajustes, teclado y móvil, migración sin pérdida ni duplicados, acceso de profesional/intérprete y continuación de tareas del mismo rol sin redirecciones externas ni vueltas innecesarias al login.

La ampliación cubre confirmar/reprogramar/cancelar citas, cancelar la confirmación con Esc, solicitar intérprete, aceptar/rechazar con motivo, retirar solicitudes de citas canceladas, emitir receta y generar recordatorios, registrar y persistir una toma, crear/retirar/reactivar permisos, descargar y leer la transcripción TXT, avisos y conservación del foco. Mantiene las pruebas previas de registro, ficha, apoyos, reserva, firma de resumen y pantallas por rol.

Se ejecuta Axe con reglas WCAG A/AA hasta 2.2 en las 24 rutas de contenido y el menú abierto en cada rol, además de diálogos y errores de receta. El resultado final no detecta infracciones automáticas en esos estados. Se comprueba también el menú en móvil de 390 px con texto al 200 %, alto contraste y desplazamiento de tablas por teclado.

Correcciones de esta ampliación:

- Restaurar el foco tras reprogramar/cancelar, responder intérprete, marcar avisos, registrar tomas, cambiar permisos y actualizar los enlaces de la guía.
- Limpiar errores al reabrir el rechazo de intérprete; bloquear respuestas repetidas, citas canceladas y aceptación sin disponibilidad/acreditación.
- Impedir recetas sin medicamentos, días fraccionarios o primera hora inválida.
- Ampliar áreas de selección de índices y enlaces de errores; permitir desplazar tablas por teclado y mantener columnas legibles.
- Evitar desbordamiento del menú con texto al 200 % en móvil.

Si ya tienes Microsoft Edge y quieres usarlo en las pruebas de Windows, puedes evitar la descarga de Chromium:

```powershell
$env:PLAYWRIGHT_CHANNEL='msedge'
npm run test:e2e
```

## Pendientes identificados

- Autenticación y base de datos reales; actualmente sesión y datos locales de demostración.
- Video remoto real (WebRTC) entre equipos; las pestañas actuales muestran cámara local.
- Avatar de interpretación LSEc validado, si ese es el alcance esperado por el profesor.
- Evaluación manual con personas de las cinco categorías y lectores de pantalla.
- Revisar la migración mayor de Astro: `npm audit` reportaba 5 alertas al instalar las dependencias. No se aplica `--force` sin evaluar compatibilidad.
- Entrega real de SMS/correo: los avisos son parte del prototipo local.
