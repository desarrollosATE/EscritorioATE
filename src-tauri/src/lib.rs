use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::env;
use std::fs::{self, File};
use std::io::{self, Read};
use std::path::PathBuf;
use std::process::Command;
use std::sync::atomic::{AtomicBool, Ordering};
use std::thread;
use std::time::Duration;
use tauri::http::Response;
use tauri::{Emitter, Manager};
use winreg::enums::*;
use winreg::RegKey;

#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;

// Endpoint público definitivo de actualizaciones editoriales (GitHub Releases)
const MANIFEST_URL: &str =
    "https://github.com/desarrollosATE/EscritorioATE/releases/latest/download/manifest.json";
// Endpoint HTTPS del registro de perfil y garantía (Firebase Cloud Functions — ate-escritorio-registro)
const PROFILE_ENDPOINT_URL: &str =
    "https://us-central1-ate-escritorio-registro.cloudfunctions.net/registrarPerfil";
const APP_VERSION: &str = env!("CARGO_PKG_VERSION");
const USER_AGENT: &str = "Escritorio-ATE/0.1.0 (+https://github.com/desarrollosATE/EscritorioATE)";

static ACTUALIZACION_EN_CURSO: AtomicBool = AtomicBool::new(false);
static SINCRONIZACION_PERFIL_EN_CURSO: AtomicBool = AtomicBool::new(false);

struct AtomicGuard(&'static AtomicBool);

impl AtomicGuard {
    fn try_acquire(flag: &'static AtomicBool) -> Option<Self> {
        if flag
            .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
            .is_ok()
        {
            Some(Self(flag))
        } else {
            None
        }
    }
}

impl Drop for AtomicGuard {
    fn drop(&mut self) {
        self.0.store(false, Ordering::SeqCst);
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

#[derive(Debug, Serialize, Deserialize, Clone, Default)]
pub struct DeviceIdentity {
    pub bios_serial: String,
    pub baseboard_serial: String,
    pub hardware_uuid: String,
    pub manufacturer: String,
    pub model: String,
    pub primary_serial: String,
    pub primary_kind: String,
}

#[derive(Debug, Serialize, Deserialize, Clone, Default)]
pub struct ProfileIdentityInput {
    pub full_name: String,
    pub dni: String,
    pub email: String,
    pub phone: String,
}

#[derive(Debug, Serialize, Deserialize, Clone, Default)]
pub struct ProfileWorkInput {
    pub sector: String,
    pub locality: String,
    pub workplace: String,
    pub workplace_other: String,
    pub role_or_scale: String,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct ProfileSubmission {
    pub consent_accepted: bool,
    pub consent_version: String,
    pub identity: ProfileIdentityInput,
    pub work: ProfileWorkInput,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct LocalProfileState {
    pub sync_status: String, // "pending" | "synced"
    pub receipt_code: Option<String>,
    pub registered_at: Option<String>,
    pub updated_at: Option<String>,
    pub last_error: Option<String>,
    pub consent_accepted: bool,
    pub consent_version: String,
    pub identity: ProfileIdentityInput,
    pub work: ProfileWorkInput,
    pub device: DeviceIdentity,
    pub editorial_version: String,
}

#[derive(Debug, Serialize)]
struct ProfileApiPayload<'a> {
    consent_accepted: bool,
    consent_version: &'a str,
    identity: &'a ProfileIdentityInput,
    work: &'a ProfileWorkInput,
    device: &'a DeviceIdentity,
    app: ProfileApiApp<'a>,
}

#[derive(Debug, Serialize)]
struct ProfileApiApp<'a> {
    app_version: &'a str,
    editorial_version: &'a str,
}

#[derive(Debug, Deserialize)]
struct ProfileApiResponse {
    ok: bool,
    receipt_code: Option<String>,
    registered_at: Option<String>,
    updated_at: Option<String>,
    error: Option<String>,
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

fn limpiar_serial_oem(raw: &str) -> String {
    let trimmed = raw.trim();
    let lower = trimmed.to_ascii_lowercase();
    if trimmed.is_empty()
        || matches!(
            lower.as_str(),
            "default string"
                | "to be filled by o.e.m."
                | "to be filled by oem"
                | "system serial number"
                | "none"
                | "n/a"
                | "not specified"
                | "0"
                | "00000000"
                | "00000000-0000-0000-0000-000000000000"
                | "ffffffff-ffff-ffff-ffff-ffffffffffff"
        )
    {
        String::new()
    } else {
        trimmed.to_string()
    }
}

fn leer_identidad_hardware_windows() -> DeviceIdentity {
    #[derive(Deserialize, Default)]
    struct RawHw {
        bios_serial: Option<String>,
        product_serial: Option<String>,
        baseboard_serial: Option<String>,
        hardware_uuid: Option<String>,
        manufacturer: Option<String>,
        model: Option<String>,
    }

    let ps_script = r#"
$bios = (Get-CimInstance Win32_BIOS -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty SerialNumber)
$prod = (Get-CimInstance Win32_ComputerSystemProduct -ErrorAction SilentlyContinue | Select-Object -First 1)
$board = (Get-CimInstance Win32_BaseBoard -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty SerialNumber)
$cs = (Get-CimInstance Win32_ComputerSystem -ErrorAction SilentlyContinue | Select-Object -First 1)
[pscustomobject]@{
  bios_serial = [string]$bios
  product_serial = [string]$prod.IdentifyingNumber
  baseboard_serial = [string]$board
  hardware_uuid = [string]$prod.UUID
  manufacturer = [string]$cs.Manufacturer
  model = [string]$cs.Model
} | ConvertTo-Json -Compress
"#;

    let mut cmd = Command::new("powershell.exe");
    cmd.args([
        "-NoProfile",
        "-NonInteractive",
        "-WindowStyle",
        "Hidden",
        "-Command",
        ps_script,
    ]);
    #[cfg(target_os = "windows")]
    {
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }

    let raw: RawHw = cmd
        .output()
        .ok()
        .and_then(|out| {
            if out.status.success() {
                String::from_utf8(out.stdout).ok()
            } else {
                None
            }
        })
        .and_then(|txt| serde_json::from_str::<RawHw>(txt.trim()).ok())
        .unwrap_or_default();

    let bios_primary = limpiar_serial_oem(raw.bios_serial.as_deref().unwrap_or(""));
    let product_serial = limpiar_serial_oem(raw.product_serial.as_deref().unwrap_or(""));
    let bios_serial = if !bios_primary.is_empty() {
        bios_primary
    } else {
        product_serial
    };
    let baseboard_serial = limpiar_serial_oem(raw.baseboard_serial.as_deref().unwrap_or(""));
    let hardware_uuid = limpiar_serial_oem(raw.hardware_uuid.as_deref().unwrap_or(""));
    let manufacturer = raw.manufacturer.unwrap_or_default().trim().to_string();
    let model = raw.model.unwrap_or_default().trim().to_string();

    let (primary_serial, primary_kind) = if !bios_serial.is_empty() {
        (bios_serial.clone(), "bios_serial".to_string())
    } else if !baseboard_serial.is_empty() {
        (baseboard_serial.clone(), "baseboard_serial".to_string())
    } else if !hardware_uuid.is_empty() {
        (hardware_uuid.clone(), "hardware_uuid".to_string())
    } else {
        (String::new(), "none".to_string())
    };

    DeviceIdentity {
        bios_serial,
        baseboard_serial,
        hardware_uuid,
        manufacturer,
        model,
        primary_serial,
        primary_kind,
    }
}

fn leer_perfil_local() -> Option<LocalProfileState> {
    let data_dir = obtener_directorio_datos().ok()?;
    let path = data_dir.join("profile.json");
    let raw = fs::read_to_string(&path).ok()?;
    serde_json::from_str(&raw).ok()
}

fn escribir_perfil_local(state: &LocalProfileState) -> Result<(), String> {
    let data_dir = obtener_directorio_datos()?;
    let path = data_dir.join("profile.json");
    let tmp = data_dir.join("profile.json.tmp");
    let serialized = serde_json::to_string_pretty(state).map_err(|e| e.to_string())?;
    fs::write(&tmp, serialized).map_err(|e| e.to_string())?;
    fs::rename(&tmp, &path).map_err(|e| e.to_string())?;
    Ok(())
}

fn intentar_enviar_perfil_a_servidor(state: &mut LocalProfileState) -> Result<bool, String> {
    if !state.consent_accepted {
        return Err("Falta aceptar el consentimiento informado.".to_string());
    }
    let client = reqwest::blocking::Client::builder()
        .user_agent(USER_AGENT)
        .connect_timeout(Duration::from_secs(15))
        .timeout(Duration::from_secs(25))
        .build()
        .map_err(|e| e.to_string())?;

    let payload = ProfileApiPayload {
        consent_accepted: state.consent_accepted,
        consent_version: &state.consent_version,
        identity: &state.identity,
        work: &state.work,
        device: &state.device,
        app: ProfileApiApp {
            app_version: APP_VERSION,
            editorial_version: &state.editorial_version,
        },
    };

    let response = match client.post(PROFILE_ENDPOINT_URL).json(&payload).send() {
        Ok(resp) => resp,
        Err(err) => {
            state.sync_status = "pending".to_string();
            state.last_error = Some(format!(
                "Sin conexión o servidor temporalmente inaccesible ({}). Se enviará automáticamente al conectar.",
                err
            ));
            let _ = escribir_perfil_local(state);
            return Ok(false);
        }
    };

    let status = response.status();
    let parsed: Result<ProfileApiResponse, _> = response.json();

    match (status.is_success(), parsed) {
        (true, Ok(body)) if body.ok => {
            state.sync_status = "synced".to_string();
            state.receipt_code = body.receipt_code.or(state.receipt_code.clone());
            state.registered_at = body.registered_at.or(state.registered_at.clone());
            state.updated_at = body.updated_at;
            state.last_error = None;
            escribir_perfil_local(state)?;
            Ok(true)
        }
        (false, Ok(body)) => {
            let msg = body
                .error
                .unwrap_or_else(|| format!("El servidor rechazó el registro (HTTP {}).", status));
            state.sync_status = "pending".to_string();
            state.last_error = Some(msg.clone());
            let _ = escribir_perfil_local(state);
            Err(msg)
        }
        _ => {
            state.sync_status = "pending".to_string();
            state.last_error = Some(format!(
                "Respuesta inesperada del servidor (HTTP {}). Se reintentará automáticamente.",
                status
            ));
            let _ = escribir_perfil_local(state);
            Ok(false)
        }
    }
}

fn sincronizar_perfil_pendiente_interno() -> Option<LocalProfileState> {
    let _guard = AtomicGuard::try_acquire(&SINCRONIZACION_PERFIL_EN_CURSO)?;
    let mut state = leer_perfil_local()?;
    if state.sync_status != "pending" || !state.consent_accepted {
        return None;
    }
    state.editorial_version = obtener_version_editorial_actual();
    if let Ok(true) = intentar_enviar_perfil_a_servidor(&mut state) {
        Some(state)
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
    let _guard = match AtomicGuard::try_acquire(&ACTUALIZACION_EN_CURSO) {
        Some(g) => g,
        None => return Ok(None),
    };

    let manifest_client = reqwest::blocking::Client::builder()
        .user_agent(USER_AGENT)
        .connect_timeout(Duration::from_secs(15))
        .timeout(Duration::from_secs(20))
        .build()
        .map_err(|e| e.to_string())?;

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

    let download_client = reqwest::blocking::Client::builder()
        .user_agent(USER_AGENT)
        .connect_timeout(Duration::from_secs(20))
        .timeout(Duration::from_secs(1800))
        .build()
        .map_err(|e| e.to_string())?;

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

    if !target_version_dir.join("index.html").exists() {
        let _ = fs::remove_dir_all(&target_version_dir);
        let _ = fs::remove_file(&temp_zip_path);
        return Err(
            "El paquete no contiene un archivo index.html válido en la raíz.".to_string(),
        );
    }

    let pointer = ActiveVersionPointer {
        current_version: manifest.version.clone(),
    };
    let pointer_path = data_dir.join("active_version.json");
    let pointer_temp = data_dir.join("active_version.json.tmp");

    let serialized = serde_json::to_string_pretty(&pointer).map_err(|e| e.to_string())?;
    fs::write(&pointer_temp, serialized).map_err(|e| e.to_string())?;
    fs::rename(&pointer_temp, &pointer_path).map_err(|e| e.to_string())?;

    let _ = fs::remove_file(&temp_zip_path);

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
        if let Some(synced) = sincronizar_perfil_pendiente_interno() {
            let _ = app_handle.emit("perfil-sincronizado", synced);
        }
    });
}

#[tauri::command]
fn obtener_identidad_equipo() -> DeviceIdentity {
    leer_identidad_hardware_windows()
}

#[tauri::command]
fn obtener_perfil_local() -> Option<LocalProfileState> {
    leer_perfil_local()
}

#[tauri::command]
fn guardar_y_enviar_perfil(payload: ProfileSubmission) -> Result<LocalProfileState, String> {
    if !payload.consent_accepted {
        return Err(
            "Tenés que aceptar el consentimiento informado antes de guardar y enviar tus datos."
                .to_string(),
        );
    }
    let existing = leer_perfil_local();
    let device = leer_identidad_hardware_windows();
    let editorial_version = obtener_version_editorial_actual();

    let mut state = LocalProfileState {
        sync_status: "pending".to_string(),
        receipt_code: existing.as_ref().and_then(|s| s.receipt_code.clone()),
        registered_at: existing.as_ref().and_then(|s| s.registered_at.clone()),
        updated_at: existing.as_ref().and_then(|s| s.updated_at.clone()),
        last_error: None,
        consent_accepted: payload.consent_accepted,
        consent_version: payload.consent_version,
        identity: payload.identity,
        work: payload.work,
        device,
        editorial_version,
    };

    escribir_perfil_local(&state)?;
    intentar_enviar_perfil_a_servidor(&mut state)?;
    Ok(state)
}

#[tauri::command]
fn sincronizar_perfil_pendiente(app_handle: tauri::AppHandle) {
    thread::spawn(move || {
        if let Some(synced) = sincronizar_perfil_pendiente_interno() {
            let _ = app_handle.emit("perfil-sincronizado", synced);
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

            thread::spawn(move || {
                let mut reintentos_offline = 0u32;
                let mut espera = Duration::from_secs(5);

                loop {
                    thread::sleep(espera);

                    if let Some(synced) = sincronizar_perfil_pendiente_interno() {
                        let _ = app_handle.emit("perfil-sincronizado", synced);
                    }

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
            verificar_actualizacion_en_segundo_plano,
            obtener_identidad_equipo,
            obtener_perfil_local,
            guardar_y_enviar_perfil,
            sincronizar_perfil_pendiente
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
