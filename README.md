# Escritorio ATE — ATE CDP Santa Fe

Aplicación de escritorio offline-first para notebooks Windows 11 x64 entregadas por la **Asociación Trabajadores del Estado (ATE CDP Santa Fe)**, junto con su canal oficial de actualizaciones editoriales por **GitHub Releases**.

- **Sitio institucional:** https://www.ate.org
- **Versión actual del instalador:** `1.0.0` (Tauri 2 + WebView2 Evergreen offline)
- **Canal de actualizaciones:** `https://github.com/desarrollosATE/EscritorioATE/releases/latest/download/manifest.json`

## Características principales

- **Funcionamiento 100 % offline:** todos los contenidos de las seis secciones institucionales, la búsqueda local, los documentos PDF/imágenes y los favoritos funcionan sin conexión a internet.
- **Instalación institucional (`perMachine`):** se instala para todos los usuarios en `C:\Program Files\Escritorio ATE`, inicia automáticamente maximizado con Windows (`$COMMONSTARTUP\Escritorio ATE.lnk`) y se registra con `SystemComponent = 1` para evitar su eliminación accidental desde cuentas estándar.
- **Actualización editorial automática y atómica:** al detectar conexión a internet (arranque con reintentos en segundo plano y evento `online` de WebView2), consulta el último Release publicado, descarga el paquete `.zip`, verifica su integridad **SHA-256** byte a byte, actualiza `active_version.json` de forma atómica y aplica la nueva edición automáticamente en Inicio sin interrumpir lectura ni formularios, conservando los favoritos del usuario.
- **Mi perfil (registro de garantía y futuras actualizaciones por sector):** lee automáticamente el número de serie del equipo (`BIOS/SMBIOS`, con respaldo de placa madre / UUID), muestra los datos en pantalla y los envía únicamente con consentimiento informado explícito al backend Firebase separado (`ate-escritorio-registro`), con cola local offline y comprobante de registro. Los desplegables laborales se editan en `www/profile-catalog.json`.

## Compilación del instalador Windows

El repositorio incluye un workflow reproducible en `.github/workflows/build-windows.yml` (**Actions → Compilar instalador Windows → Run workflow**) que genera `Escritorio ATE_1.0.0_x64-setup.exe` y su archivo `.sha256`.

Para compilar localmente en Windows con Rust y Visual Studio C++ Build Tools, consultar `COMPILACION DEL INSTALADOR.md`.

## Publicación de actualizaciones editoriales

Cada actualización editorial se publica en **GitHub Releases** (marcada como *Latest*) con dos archivos adjuntos:

1. `escritorio-ate-<version>.zip` (contenido de `www/` con `index.html` en la raíz).
2. `manifest.json` con los campos `version`, `package_url` y `sha256`.

## Propiedad y uso

Los contenidos, recursos gráficos y el código de empaquetado corresponden al proyecto **Escritorio ATE** de **ATE CDP Santa Fe**. La publicación pública del repositorio responde al funcionamiento del canal de distribución de actualizaciones y no implica una licencia abierta de reutilización fuera del proyecto.
