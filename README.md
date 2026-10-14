# Escritorio ATE — paquete offline para integración

Este repositorio contiene un corte ejecutable de **Escritorio ATE** destinado a evaluar y construir su aplicación instalable para Windows.

No incluye el pipeline editorial, inventarios, extracciones, proformas, fuentes de generación ni herramientas de catalogación. El contenido de `www/` es el producto estático ya generado: HTML, CSS, JavaScript y los documentos y recursos que deben estar disponibles sin conexión en la notebook.

## Punto de entrada

La aplicación debe abrir:

```text
www/index.html
```

El paquete utiliza rutas relativas y no necesita un servidor remoto. Los vínculos externos son ampliaciones online y deben abrirse en el navegador predeterminado del sistema. La ausencia de conexión no debe impedir el inicio ni la navegación por el contenido local.

## Alcance de este corte

- Producto editorial en revisión; todavía puede recibir correcciones de texto y diseño.
- Objetivo inicial: Windows 11 x64 sobre notebooks de prestaciones moderadas, con 8 GB de RAM.
- Ventana única iniciada maximizada, no en modo quiosco.
- Sin backend, autenticación, telemetría ni almacenamiento de datos personales.
- Sin inteligencia artificial local en el alcance actual.

## Alternativas de integración

El contenido puede envolverse con Tauri 2, Electron u otra tecnología que cumpla los requisitos de `INTEGRACION.md`. La propuesta debe mantener el funcionamiento offline y no convertir enlaces externos en dependencias de arranque.

## Uso local para revisión

Puede abrirse `www/index.html` directamente. Para revisar el comportamiento desde un servidor local:

```powershell
python -m http.server 8000 --directory www
```

Luego abrir `http://localhost:8000`.

## Propiedad y uso

Los contenidos y recursos se comparten para trabajo interno y evaluación técnica del proyecto Escritorio ATE. La presencia de un archivo en este repositorio no implica una licencia abierta ni autorización para reutilizarlo fuera del proyecto.
