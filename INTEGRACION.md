# Contrato mínimo de integración

La solución propuesta para producir el instalable debe respetar estas condiciones.

## Funcionamiento

1. Cargar `www/index.html` y todos sus recursos desde el almacenamiento local.
2. Iniciar sin conexión y conservar navegables todos los contenidos offline.
3. Abrir los vínculos `https://` en el navegador predeterminado, no dentro de una vista con privilegios nativos.
4. Permitir la apertura de PDF, DOCX, XLSX y otros documentos locales incluidos en `www/assets/` mediante una aplicación compatible del sistema o una experiencia explícitamente implementada.
5. Mantener historial de navegación, retorno, foco visible y uso completo mediante teclado.
6. Iniciar la ventana maximizada, permitiendo minimizar, restaurar y cerrar normalmente.
7. No solicitar ni almacenar datos personales.

## Seguridad

- No ejecutar JavaScript descargado de Internet.
- No habilitar acceso general del contenido web al sistema de archivos o al shell.
- Aplicar una política de contenido restrictiva y una lista explícita de operaciones nativas.
- Validar cualquier URL antes de entregarla al sistema operativo.
- Conservar una copia local funcional aunque una actualización se interrumpa.

## Instalación objetivo

- Windows 11 x64 con soporte vigente.
- Instalación para todos los usuarios del equipo.
- Funcionamiento offline desde el primer inicio.
- Acceso desde el escritorio y el menú Inicio.
- Registro normal de desinstalación en Windows.
- Compatibilidad con instalación silenciosa para la imagen del fabricante.
- El producto debe conservarse o reinstalarse desde la imagen de recuperación acordada con el proveedor.

## Separación futura

La arquitectura debería permitir mantener dos versiones independientes:

- versión de la aplicación o carcasa;
- versión del paquete editorial alojado actualmente en `www/`.

Una actualización editorial nunca debe reemplazar contenido activo hasta haber descargado y verificado completamente el nuevo paquete.

## Pruebas mínimas

- Arranque con la red deshabilitada.
- Navegación completa a 1024 × 768 y en la resolución nativa del equipo.
- Apertura de todos los archivos locales enlazados.
- Comportamiento correcto de vínculos online con y sin conexión.
- Instalación silenciosa, actualización, desinstalación y reinstalación.
- Suspensión y reanudación de Windows.
- Medición de tiempo de inicio, memoria y espacio ocupado.
