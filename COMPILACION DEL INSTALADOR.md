# Instructivo de Compilación: Generación del Instalador `.exe` (Escritorio ATE)

Esta guía detalla los pasos necesarios para clonar la rama de integración nativa y compilar el instalador ejecutable para Windows 11 x64 (`Escritorio ATE_0.1.0_x64-setup.exe`) con WebView2 empaquetado para instalación sin conexión.

---

## 1. Requisitos del Entorno de Compilación (Windows)

Antes de clonar el proyecto, la máquina donde se compilará debe contar con:

1. **Git:** Para clonar y cambiar de rama.
2. **Node.js (v18 o superior):** Incluye `npm` y `npx` para ejecutar la CLI de Tauri.
3. **Rust (`rustc` y `cargo` v1.90+):** Instalado mediante `rustup` con el toolchain MSVC de Windows (`x86_64-pc-windows-msvc`).
4. **Microsoft C++ Build Tools (Visual Studio Build Tools):** Con la carga de trabajo *"Desarrollo para el escritorio con C++"* (Windows 10/11 SDK y compilador MSVC) instalada.

---

## 2. Clonar el Repositorio y Posicionarse en la Rama Tauri

Abrí una terminal de **PowerShell** en la carpeta donde quieras alojar el código y ejecutá:

```powershell
git clone https://github.com/patorodriguez/escritorio-ate-offline.git
cd escritorio-ate-offline
git checkout implemetacion-ejecutable-tauri
```

*(Nota: verificá que el nombre de la rama se escriba exactamente `implemetacion-ejecutable-tauri`).*

---

## 3. Verificaciones Previas antes de Compilar

1. **Endpoint de actualizaciones (`src-tauri/src/lib.rs`):**
   Revisá la constante `MANIFEST_URL` al inicio de `src-tauri/src/lib.rs`:
   * Para pruebas locales: `"http://localhost:8080/manifest.json"`
   * Para ensayo remoto o producción: reemplazar por la URL HTTPS definitiva del servidor antes de compilar.
2. **Modo offline de WebView2 (`src-tauri/tauri.conf.json`):**
   Confirmá que dentro de `"bundle" -> "windows"` figure `"webviewInstallMode": { "type": "offlineInstaller" }` para que el instalador incluya el runtime de WebView2 (~450 MB totales) y no dependa de internet durante el aprovisionamiento. EN CASO DE NO NECESITARLO BORRÁ ESAS DOS LINEAS DEL JSON, EL EXE TENDRÁ ALREDEDOR DE 150 MB.

---

## 4. Ejecutar la Compilación de Producción (`build`)

En la raíz del proyecto (`escritorio-ate-offline`), ejecutá:

```powershell
npx @tauri-apps/cli build
```

*La primera compilación demorará varios minutos mientras Cargo descarga y compila las dependencias de Rust y Tauri descarga el paquete standalone de WebView2.*

---

## 5. Ubicación del Ejecutable y Cálculo de Hash

Al finalizar sin errores, el instalador listo para distribuir se genera en:

```text
src-tauri\target\release\bundle\nsis\Escritorio ATE_0.1.0_x64-setup.exe
```

Para registrar el hash SHA-256 y la revisión exacta de Git junto con el entregable, ejecutá en PowerShell:

```powershell
git rev-parse --short HEAD
(Get-FileHash -Algorithm SHA256 ".\src-tauri\target\release\bundle\nsis\Escritorio ATE_0.1.0_x64-setup.exe").Hash.ToLower()
```

---

## Solución de Problemas Frecuentes en el Build

* **Error `link.exe not found` o fallo de compilador C++:** Faltan las *Visual Studio C++ Build Tools*. Instalar el componente *"MSVC v143 - VS 2022 C++ x64/x86 build tools"* y *"Windows 11 SDK"* desde el Visual Studio Installer y reiniciar la terminal.
* **Fallo al descargar WebView2 durante el build:** Si hay un proxy corporativo o corte de red mientras Tauri baja el instalador offline de Microsoft, volver a correr `npx @tauri-apps/cli build` una vez restablecida la conexión.