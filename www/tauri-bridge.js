// tauri-bridge.js - Puente nativo Tauri para Escritorio ATE
(function () {
  const isTauri = window.__TAURI_INTERNALS__ !== undefined;

  async function invocar(comando, args = {}) {
    if (isTauri && window.__TAURI_INTERNALS__?.invoke) {
      return await window.__TAURI_INTERNALS__.invoke(comando, args);
    }
    console.warn(`[Tauri Mock] Invocando "${comando}":`, args);
    return null;
  }

  // API pública disponible en window.EscritorioATE
  window.EscritorioATE = {
    isTauri,
    async obtenerVersion() {
      try {
        return await invocar('obtener_version_editorial_actual');
      } catch (err) {
        console.error('Error al consultar versión editorial:', err);
        return 'desconocida';
      }
    },
    async actualizarContenido(manifestUrl) {
      return await invocar('actualizar_contenido_editorial', { manifestUrl });
    },
    async verificarActualizacion() {
      return await invocar('verificar_actualizacion_en_segundo_plano');
    }
  };

  // Interceptor de navegación y apertura de archivos locales
  document.addEventListener('click', async (event) => {
    const anchor = event.target.closest('a');
    if (!anchor || !anchor.href) return;

    const href = anchor.getAttribute('href');
    if (!href || href.startsWith('#') || href.startsWith('javascript:')) return;

    // 1. Enlaces web -> Navegador predeterminado de Windows
    if (href.startsWith('http://') || href.startsWith('https://')) {
      event.preventDefault();
      if (isTauri) {
        await invocar('abrir_recurso', { ruta: href });
      } else {
        window.open(href, '_blank');
      }
      return;
    }

    // 2. Documentos locales -> Aplicación predeterminada del sistema
    const docExtensions = /\.(pdf|docx?|xlsx?|pptx?|odt|ods|txt)$/i;
    if (docExtensions.test(href)) {
      event.preventDefault();
      const targetPath = new URL(href, window.location.href).href;
      if (isTauri) {
        await invocar('abrir_recurso', { ruta: targetPath });
      } else {
        window.open(targetPath, '_blank');
      }
    }
  });
})();