use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::env;
use std::fs::{self, File};
use std::io::{self, Read};
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::thread;
use std::time::Duration;
use tauri::http::Response;
use tauri::{Emitter, Manager};
use winreg::enums::*;
use winreg::RegKey;

// Endpoint público definitivo de actualizaciones editoriales (GitHub Releases)
const MANIFEST_URL: &str =
    "https://github.com/desarrollosATE/EscritorioATE/releases/latest/download/manifest.json";
const USER_AGENT: &str = "Escritorio-ATE/0.1.0 (+https://github.com/desarrollosATE/EscritorioATE)";

static ACTUALIZACION_EN_CURSO: AtomicBool = AtomicBool::new(false);

struct UpdateGuard;

impl UpdateGuard {
    fn try_acquire() -> Option<Self> {
        if ACTUALIZACION_EN_CURSO
            .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
            .is_ok()
        {
            Some(Self)
        } else {
            None
        }
    }
}

impl Drop for UpdateGuard {
    fn drop(&mut self) {
        ACTUALIZACION_EN_CURSO.store(false, Ordering::SeqCst);
    }
}

// --- ESTRUCTURAS DE DATOS ---

#[derive(Debug, Serialize, Deserialize)]
pub struct ManifestUpdate {
    pub version: String,
    pub package_url: String,
    pub sha256: String,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct UpdateResponse {
    pub success: bool,
    pub message: String,
    pub version: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
struct ActiveVersionPointer {
    pub current_version: String,
}

// --- UTILIDADES ---

fn asegurar_inicio_con_windows() {
    if let Ok(exe_path) = env::current_exe() {
        let hkcu = RegKey::predef(HKEY_CURRENT_USER);
        if let Ok((key, _)) = hkcu.create_subkey(r"Software\Microsoft\Windows\CurrentVersion\Run") {
            let comando = format!("\"{}\"", exe_path.to_string_lossy());
            let _ = key.set_value("EscritorioATE", &comando);
        }
    }
}

fn obtener_directorio_datos() -> Result<PathBuf, String> {
    let local_appdata =
        env::var("LOCALAPPDATA").map_err(|_| "No se encontró LOCALAPPDATA".to_string())?;
    let path = PathBuf::from(local_appdata).join("ar.org.ate.escritorio");
    fs::create_dir_all(&path).map_err(|e| e.to_string())?;
    Ok(path)
}

fn obtener_version_activa_id() -> Option<String> {
    let data_dir = obtener_directorio_datos().ok()?;
    let pointer_file = data_dir.join("active_version.json");
    let raw = fs::read_to_string(&pointer_file).ok()?;
    let pointer: ActiveVersionPointer = serde_json::from_str(&raw).ok()?;
    Some(pointer.current_version)
}

fn obtener_directorio_contenido_activo() -> Option<PathBuf> {
    let data_dir = obtener_directorio_datos().ok()?;
    let current_ver = obtener_version_activa_id()?;
    let version_dir = data_dir.join("versions").join(&current_ver);

    if version_dir.join("index.html").exists() {
        Some(version_dir)
    } else {
        None
    }
}

fn validar_version_segura(version: &str) -> Result<(), String> {
    if version.is_empty()
        || version.len() > 64
        || version.contains("..")
        || !version
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_'))
    {
        return Err(format!("Identificador de versión inválido: {}", version));
    }
    Ok(())
}

fn validar_url_paquete(url: &str) -> Result<(), String> {
    if url.starts_with("https://")
        || url.starts_with("http://localhost:")
        || url.starts_with("http://127.0.0.1:")
    {
        Ok(())
    } else {
        Err(format!("URL de paquete no permitida: {}", url))
    }
}

fn limpiar_versiones_antiguas(
    versions_dir: &PathBuf,
    version_nueva: &str,
    version_anterior: Option<&str>,
) {
    if let Ok(entries) = fs::read_dir(versions_dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            if !path.is_dir() {
                continue;
            }
            if let Some(name) = path.file_name().and_then(|n| n.to_str()) {
                let conservar = name == version_nueva
                    || version_anterior.map(|prev| prev == name).unwrap_or(false);
                if !conservar {
                    let _ = fs::remove_dir_all(&path);
                }
            }
        }
    }
}

// --- LÓGICA CENTRAL DE ACTUALIZACIÓN ATÓMICA ---

fn ejecutar_ciclo_actualizacion(
    manifest_url: &str,
    solo_si_es_nueva: bool,
) -> Result<Option<UpdateResponse>, String> {
    let _guard = match UpdateGuard::try_acquire() {
        Some(g) => g,
        None => return Ok(None),
    };

    // Cliente rápido para consultar el manifiesto JSON (sin colgar hilos si no hay red)
    let manifest_client = reqwest::blocking::Client::builder()
        .user_agent(USER_AGENT)
        .connect_timeout(Duration::from_secs(15))
        .timeout(Duration::from_secs(20))
        .build()
        .map_err(|e| e.to_string())?;

    // 1. Obtener y validar manifiesto
    let manifest: ManifestUpdate = manifest_client
        .get(manifest_url)
        .send()
        .map_err(|e| format!("Sin conexión o servidor inaccesible: {}", e))?
        .error_for_status()
        .map_err(|e| format!("Error HTTP consultando manifiesto: {}", e))?
        .json()
        .map_err(|e| format!("Formato inválido de manifiesto: {}", e))?;

    validar_version_segura(&manifest.version)?;
    validar_url_paquete(&manifest.package_url)?;

    let version_anterior = obtener_version_activa_id();

    // Si es consulta automática en segundo plano y ya tenemos esa versión activa, salir sin descargar
    if solo_si_es_nueva {
        if let Some(ref activa) = version_anterior {
            if activa == &manifest.version {
                return Ok(None);
            }
        }
    }

    let data_dir = obtener_directorio_datos()?;
    let downloads_dir = data_dir.join("downloads");
    let versions_dir = data_dir.join("versions");
    fs::create_dir_all(&downloads_dir).map_err(|e| e.to_string())?;
    fs::create_dir_all(&versions_dir).map_err(|e| e.to_string())?;

    let temp_zip_path = downloads_dir.join(format!("{}.zip.tmp", manifest.version));

    // Cliente separado para descargar el ZIP completo (~150-200 MB en conexiones hogareñas)
    let download_client = reqwest::blocking::Client::builder()
        .user_agent(USER_AGENT)
        .connect_timeout(Duration::from_secs(20))
        .timeout(Duration::from_secs(1800))
        .build()
        .map_err(|e| e.to_string())?;

    // 2. Descarga del ZIP
    let mut response = download_client
        .get(&manifest.package_url)
        .send()
        .map_err(|e| format!("Error descargando paquete ZIP: {}", e))?;

    if !response.status().is_success() {
        return Err(format!(
            "El servidor respondió con estado HTTP {}",
            response.status()
        ));
    }

    {
        let mut temp_file = File::create(&temp_zip_path)
            .map_err(|e| format!("Error creando archivo temporal: {}", e))?;
        io::copy(&mut response, &mut temp_file)
            .map_err(|e| format!("Error guardando archivo ZIP: {}", e))?;
    }

    // 3. Verificación SHA-256 byte por byte
    let mut hasher = Sha256::new();
    {
        let mut file_to_hash = File::open(&temp_zip_path)
            .map_err(|e| format!("Error abriendo archivo temporal para validación: {}", e))?;
        let mut buffer = [0u8; 8192];
        loop {
            let n = file_to_hash.read(&mut buffer).map_err(|e| e.to_string())?;
            if n == 0 {
                break;
            }
            hasher.update(&buffer[..n]);
        }
    }
    let hash_result = hasher.finalize();
    let calculated_hash: String = hash_result.iter().map(|b| format!("{:02x}", b)).collect();

    if calculated_hash.to_lowercase() != manifest.sha256.to_lowercase() {
        let _ = fs::remove_file(&temp_zip_path);
        return Err(format!(
            "Fallo de integridad SHA-256. Esperado: {}, Calculado: {}",
            manifest.sha256, calculated_hash
        ));
    }

    // 4. Extracción en carpeta aislada
    let target_version_dir = versions_dir.join(&manifest.version);
    if target_version_dir.exists() {
        let _ = fs::remove_dir_all(&target_version_dir);
    }
    fs::create_dir_all(&target_version_dir).map_err(|e| e.to_string())?;

    {
        let zip_file = File::open(&temp_zip_path).map_err(|e| e.to_string())?;
        let mut archive =
            zip::ZipArchive::new(zip_file).map_err(|e| format!("Archivo ZIP corrupto: {}", e))?;

        for i in 0..archive.len() {
            let mut file = archive.by_index(i).map_err(|e| e.to_string())?;
            let outpath = match file.enclosed_name() {
                Some(path) => target_version_dir.join(path),
                None => continue,
            };

            if file.is_dir() {
                fs::create_dir_all(&outpath).map_err(|e| e.to_string())?;
            } else {
                if let Some(p) = outpath.parent() {
                    if !p.exists() {
                        fs::create_dir_all(p).map_err(|e| e.to_string())?;
                    }
                }
                let mut outfile = File::create(&outpath).map_err(|e| e.to_string())?;
                io::copy(&mut file, &mut outfile).map_err(|e| e.to_string())?;
            }
        }
    }

    // 5. Validación de contenido
    if !target_version_dir.join("index.html").exists() {
        let _ = fs::remove_dir_all(&target_version_dir);
        let _ = fs::remove_file(&temp_zip_path);
        return Err(
            "El paquete no contiene un archivo index.html válido en la raíz.".to_string(),
        );
    }

    // 6. Actualización atómica de active_version.json
    let pointer = ActiveVersionPointer {
        current_version: manifest.version.clone(),
    };
    let pointer_path = data_dir.join("active_version.json");
    let pointer_temp = data_dir.join("active_version.json.tmp");

    let serialized = serde_json::to_string_pretty(&pointer).map_err(|e| e.to_string())?;
    fs::write(&pointer_temp, serialized).map_err(|e| e.to_string())?;
    fs::rename(&pointer_temp, &pointer_path).map_err(|e| e.to_string())?;

    let _ = fs::remove_file(&temp_zip_path);

    // 7. Conservar solo la versión activa y la anterior (rollback) para no llenar el disco
    limpiar_versiones_antiguas(&versions_dir, &manifest.version, version_anterior.as_deref());

    Ok(Some(UpdateResponse {
        success: true,
        message: "Actualización instalada con éxito.".to_string(),
        version: Some(manifest.version),
    }))
}

// --- COMANDOS EXPUESTOS ---

#[tauri::command]
fn abrir_recurso(ruta: String) -> Result<(), String> {
    open::that(&ruta).map_err(|e| e.to_string())
}

#[tauri::command]
fn obtener_version_editorial_actual() -> String {
    if let Some(active_dir) = obtener_directorio_contenido_activo() {
        if let Some(name) = active_dir.file_name() {
            return name.to_string_lossy().to_string();
        }
    }
    "fábrica (v1.0.0)".to_string()
}

#[tauri::command]
fn actualizar_contenido_editorial(
    manifest_url: Option<String>,
) -> Result<UpdateResponse, String> {
    let url = manifest_url.unwrap_or_else(|| MANIFEST_URL.to_string());
    match ejecutar_ciclo_actualizacion(&url, false)? {
        Some(res) => Ok(res),
        None => Ok(UpdateResponse {
            success: true,
            message: "Ya contás con la última edición disponible.".to_string(),
            version: obtener_version_activa_id(),
        }),
    }
}

#[tauri::command]
fn verificar_actualizacion_en_segundo_plano(app_handle: tauri::AppHandle) {
    thread::spawn(move || {
        if let Ok(Some(update_info)) = ejecutar_ciclo_actualizacion(MANIFEST_URL, true) {
            let _ = app_handle.emit("actualizacion-editorial-lista", update_info);
        }
    });
}

// --- EJECUCIÓN PRINCIPAL ---

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    asegurar_inicio_con_windows();

    tauri::Builder::default()
        .plugin(tauri_plugin_log::Builder::new().build())
        .setup(|app| {
            let app_handle = app.handle().clone();

            // Hilo en segundo plano: reintenta al arrancar (esperando Wi-Fi en inicio automático
            // de Windows) y luego vuelve a consultar periódicamente sin bloquear la UI offline.
            thread::spawn(move || {
                let mut reintentos_offline = 0u32;
                let mut espera = Duration::from_secs(5);

                loop {
                    thread::sleep(espera);

                    match ejecutar_ciclo_actualizacion(MANIFEST_URL, true) {
                        Ok(Some(update_info)) => {
                            let _ = app_handle.emit("actualizacion-editorial-lista", update_info);
                            reintentos_offline = 0;
                            espera = Duration::from_secs(3600);
                        }
                        Ok(None) => {
                            reintentos_offline = 0;
                            espera = Duration::from_secs(3600);
                        }
                        Err(_) => {
                            reintentos_offline = reintentos_offline.saturating_add(1);
                            espera = match reintentos_offline {
                                1 => Duration::from_secs(20),
                                2 => Duration::from_secs(60),
                                _ => Duration::from_secs(300),
                            };
                        }
                    }
                }
            });

            Ok(())
        })
        .register_uri_scheme_protocol("app-asset", |ctx, request| {
            let path = request.uri().path();
            let relative_path = path.trim_start_matches('/');
            let target_file = if relative_path.is_empty() {
                "index.html"
            } else {
                relative_path
            };

            // 1. Intentar servir desde la versión activa descargada en %LOCALAPPDATA%
            if let Some(active_dir) = obtener_directorio_contenido_activo() {
                let local_file_path = active_dir.join(target_file);
                if local_file_path.exists() && local_file_path.is_file() {
                    if let Ok(content) = fs::read(&local_file_path) {
                        let mime = mime_guess::from_path(&local_file_path).first_or_octet_stream();
                        return Response::builder()
                            .header("Content-Type", mime.as_ref())
                            .header("Access-Control-Allow-Origin", "*")
                            .body(content)
                            .unwrap();
                    }
                }
            }

            // 2. Fallback: Servir los assets empaquetados de fábrica
            let app_handle = ctx.app_handle();
            if let Some(asset) = app_handle.asset_resolver().get(target_file.to_string()) {
                return Response::builder()
                    .header("Content-Type", asset.mime_type)
                    .header("Access-Control-Allow-Origin", "*")
                    .body(asset.bytes)
                    .unwrap();
            }

            Response::builder()
                .status(404)
                .body("Recurso no encontrado".as_bytes().to_vec())
                .unwrap()
        })
        .invoke_handler(tauri::generate_handler![
            abrir_recurso,
            obtener_version_editorial_actual,
            actualizar_contenido_editorial,
            verificar_actualizacion_en_segundo_plano
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
