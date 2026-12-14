/* Preferencias locales y registro de perfil/garantía de Escritorio ATE. */
(function (root) {
  'use strict';

  const STORAGE_KEY = 'escritorio-ate:favoritos:v1';
  let sessionFavorites = [];
  let memoryOnly = false;
  let cachedCatalog = null;

  const escape = value => String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[character]));

  function reference(route, params = {}, anchor = '') {
    const result = { route, params: {}, anchor };
    for (const name of ['id', 'section', 'module', 'cycle', 'page', 'part']) {
      if (params[name] !== undefined && params[name] !== '') result.params[name] = params[name];
    }
    return result;
  }

  function keyOf(target) {
    return JSON.stringify([target.route, target.params.section || '', target.params.id || '',
      target.params.module || '', target.params.cycle || '', target.params.page || '',
      target.params.part || '', target.anchor || '']);
  }

  function read() {
    if (memoryOnly) return sessionFavorites;
    try {
      const value = JSON.parse(root.localStorage.getItem(STORAGE_KEY) || '[]');
      return Array.isArray(value) ? value.filter(item => item && item.target && item.title) : [];
    } catch {
      memoryOnly = true;
      return sessionFavorites;
    }
  }

  function write(items) {
    sessionFavorites = items;
    if (!memoryOnly) {
      try { root.localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); }
      catch { memoryOnly = true; }
    }
  }

  function toggle(target, title, location) {
    const items = read();
    const key = keyOf(target);
    const next = items.some(item => item.key === key)
      ? items.filter(item => item.key !== key)
      : [...items, { key, target, title, location }];
    write(next);
    return next.some(item => item.key === key);
  }

  function find(key) {
    return read().find(item => item.key === key);
  }

  async function loadCatalog() {
    if (cachedCatalog) return cachedCatalog;
    try {
      const resp = await fetch('profile-catalog.json');
      if (resp.ok) {
        cachedCatalog = await resp.json();
        return cachedCatalog;
      }
    } catch {}
    cachedCatalog = {
      catalog_version: 'fallback',
      consent_version: '2026-12-14-v1',
      sectors: [{ id: 'otro', label: 'Otro sector', workplaces: ['Otro'] }],
      localities: ['Santa Fe', 'Rosario', 'Otra'],
      scales: ['Planta permanente', 'Otro'],
    };
    return cachedCatalog;
  }

  function formatDateTime(iso) {
    if (!iso) return '';
    try {
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return iso;
      return d.toLocaleString('es-AR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return iso;
    }
  }

  function renderStatusBanner(state) {
    if (!state) {
      return `<div class="profile-status profile-status-idle" role="status">
        <strong>Registro pendiente</strong>
        <p>Completá tus datos para registrar esta notebook ante ATE Santa Fe (garantía y futuras actualizaciones por sector). Los contenidos offline, la búsqueda y los favoritos funcionan siempre sin completar este formulario.</p>
      </div>`;
    }
    if (state.sync_status === 'synced') {
      return `<div class="profile-status profile-status-synced" role="status">
        <strong>Equipo registrado en ATE Santa Fe</strong>
        <p>Comprobante de registro: <code class="profile-receipt">${escape(state.receipt_code || 'Confirmado')}</code>${state.registered_at ? ` · Registrado el ${escape(formatDateTime(state.registered_at))}` : ''}</p>
        <p class="profile-status-note">Si cambiás de lugar de trabajo o correo electrónico, podés actualizar tus datos y volver a enviarlos.</p>
      </div>`;
    }
    return `<div class="profile-status profile-status-pending" role="status">
      <strong>Datos guardados en esta notebook · Pendiente de envío</strong>
      <p>Cuando la notebook se conecte a internet, Escritorio ATE enviará el registro automáticamente y mostrará tu comprobante.${state.last_error ? ` <span class="profile-status-detail">(${escape(state.last_error)})</span>` : ''}</p>
      <button type="button" class="profile-retry-btn" id="profile-retry-btn">Reintentar envío ahora</button>
    </div>`;
  }

  function renderDeviceSummary(device) {
    if (!device) return '<p>Leyendo identificación del equipo…</p>';
    const bios = device.bios_serial || '';
    const board = device.baseboard_serial || '';
    const uuid = device.hardware_uuid || '';
    const modelLine = [device.manufacturer, device.model].filter(Boolean).join(' · ');

    if (bios) {
      return `<dl class="profile-device-grid">
        <div><dt>Número de serie del equipo (BIOS)</dt><dd><code>${escape(bios)}</code></dd></div>
        ${modelLine ? `<div><dt>Modelo detectado</dt><dd>${escape(modelLine)}</dd></div>` : ''}
      </dl>`;
    }
    const fallback = board || uuid;
    return `<dl class="profile-device-grid">
      <div><dt>Identificador automático del equipo</dt><dd><code>${escape(fallback || 'No disponible en vista previa')}</code></dd></div>
      ${modelLine ? `<div><dt>Modelo detectado</dt><dd>${escape(modelLine)}</dd></div>` : ''}
    </dl>
    <p class="profile-device-note">En este equipo de prueba el campo BIOS viene genérico de fábrica; Escritorio ATE toma automáticamente el identificador de hardware de respaldo.</p>`;
  }

  function populateSelect(select, options, selectedValue, placeholder) {
    select.innerHTML = '';
    const first = select.ownerDocument.createElement('option');
    first.value = '';
    first.textContent = placeholder;
    select.append(first);
    for (const opt of options) {
      const el = select.ownerDocument.createElement('option');
      el.value = opt;
      el.textContent = opt;
      if (opt === selectedValue) el.selected = true;
      select.append(el);
    }
  }

  async function initProfilePage(container) {
    const rootEl = container.querySelector('#ate-profile-root');
    if (!rootEl) return;

    const statusHost = rootEl.querySelector('#profile-status-host');
    const deviceHost = rootEl.querySelector('#profile-device-host');
    const form = rootEl.querySelector('#ate-profile-form');
    const feedback = rootEl.querySelector('#profile-form-feedback');
    const submitBtn = rootEl.querySelector('#profile-submit-btn');

    const fullNameInput = form.querySelector('[name="full_name"]');
    const dniInput = form.querySelector('[name="dni"]');
    const emailInput = form.querySelector('[name="email"]');
    const phoneInput = form.querySelector('[name="phone"]');
    const sectorSelect = form.querySelector('[name="sector"]');
    const localitySelect = form.querySelector('[name="locality"]');
    const localityOtherWrap = form.querySelector('#profile-locality-other-wrap');
    const localityOtherInput = form.querySelector('[name="locality_other"]');
    const workplaceSelect = form.querySelector('[name="workplace"]');
    const workplaceOtherWrap = form.querySelector('#profile-workplace-other-wrap');
    const workplaceOtherInput = form.querySelector('[name="workplace_other"]');
    const scaleSelect = form.querySelector('[name="role_or_scale"]');
    const consentCheck = form.querySelector('[name="consent_accepted"]');

    const [catalog, device, savedState] = await Promise.all([
      loadCatalog(),
      root.EscritorioATE?.obtenerIdentidadEquipo ? root.EscritorioATE.obtenerIdentidadEquipo() : null,
      root.EscritorioATE?.obtenerPerfilLocal ? root.EscritorioATE.obtenerPerfilLocal() : null,
    ]);

    deviceHost.innerHTML = renderDeviceSummary(device);
    statusHost.innerHTML = renderStatusBanner(savedState);

    const sectorLabels = (catalog.sectors || []).map(s => s.label);
    const savedSector = savedState?.work?.sector || '';
    populateSelect(sectorSelect, sectorLabels, savedSector, 'Seleccioná tu sector o repartición');

    const localities = catalog.localities || ['Santa Fe', 'Otra'];
    const savedLocality = savedState?.work?.locality || '';
    const localityInList = localities.includes(savedLocality);
    populateSelect(
      localitySelect,
      localities,
      localityInList ? savedLocality : (savedLocality ? 'Otra' : ''),
      'Seleccioná tu localidad'
    );
    if (savedLocality && !localityInList) {
      localityOtherWrap.hidden = false;
      localityOtherInput.value = savedLocality;
    }

    const updateWorkplaces = (sectorLabel, selectedWorkplace = '') => {
      const sectorObj = (catalog.sectors || []).find(s => s.label === sectorLabel);
      const places = sectorObj ? sectorObj.workplaces : ['Otro'];
      populateSelect(workplaceSelect, places, selectedWorkplace, 'Seleccioná tu lugar de trabajo');
      workplaceOtherWrap.hidden = workplaceSelect.value.toLowerCase() !== 'otro';
    };

    updateWorkplaces(savedSector, savedState?.work?.workplace || '');
    if (savedState?.work?.workplace_other) {
      workplaceOtherInput.value = savedState.work.workplace_other;
    }

    populateSelect(
      scaleSelect,
      catalog.scales || ['Planta permanente', 'Otro'],
      savedState?.work?.role_or_scale || '',
      'Seleccioná escalafón o vínculo (opcional)'
    );

    if (savedState?.identity) {
      fullNameInput.value = savedState.identity.full_name || '';
      dniInput.value = savedState.identity.dni || '';
      emailInput.value = savedState.identity.email || '';
      phoneInput.value = savedState.identity.phone || '';
    }
    if (savedState?.consent_accepted) {
      consentCheck.checked = true;
    }

    sectorSelect.addEventListener('change', () => {
      updateWorkplaces(sectorSelect.value, '');
      workplaceOtherInput.value = '';
    });

    workplaceSelect.addEventListener('change', () => {
      const isOther = workplaceSelect.value.toLowerCase() === 'otro';
      workplaceOtherWrap.hidden = !isOther;
      workplaceOtherInput.required = isOther;
      if (!isOther) workplaceOtherInput.value = '';
    });

    localitySelect.addEventListener('change', () => {
      const isOther = localitySelect.value.toLowerCase() === 'otra';
      localityOtherWrap.hidden = !isOther;
      localityOtherInput.required = isOther;
      if (!isOther) localityOtherInput.value = '';
    });

    const wireRetryButton = () => {
      const retryBtn = statusHost.querySelector('#profile-retry-btn');
      if (!retryBtn) return;
      retryBtn.addEventListener('click', async () => {
        retryBtn.disabled = true;
        retryBtn.textContent = 'Enviando…';
        try {
          if (root.EscritorioATE?.sincronizarPerfilPendiente) {
            await root.EscritorioATE.sincronizarPerfilPendiente();
            setTimeout(async () => {
              const latest = await root.EscritorioATE.obtenerPerfilLocal();
              statusHost.innerHTML = renderStatusBanner(latest);
              wireRetryButton();
            }, 2500);
          }
        } catch {
          retryBtn.disabled = false;
          retryBtn.textContent = 'Reintentar envío ahora';
        }
      });
    };
    wireRetryButton();

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      feedback.hidden = true;
      feedback.textContent = '';

      if (!consentCheck.checked) {
        feedback.className = 'profile-feedback profile-feedback-error';
        feedback.textContent = 'Tenés que marcar la casilla de consentimiento informado antes de enviar tus datos.';
        feedback.hidden = false;
        consentCheck.focus();
        return;
      }

      const resolvedLocality =
        localitySelect.value.toLowerCase() === 'otra'
          ? localityOtherInput.value.trim()
          : localitySelect.value.trim();

      const payload = {
        consent_accepted: true,
        consent_version: catalog.consent_version || '2026-12-14-v1',
        identity: {
          full_name: fullNameInput.value.trim(),
          dni: dniInput.value.replace(/\D+/g, ''),
          email: emailInput.value.trim().toLowerCase(),
          phone: phoneInput.value.trim(),
        },
        work: {
          sector: sectorSelect.value.trim(),
          locality: resolvedLocality,
          workplace: workplaceSelect.value.trim(),
          workplace_other: workplaceOtherInput.value.trim(),
          role_or_scale: scaleSelect.value.trim(),
        },
      };

      submitBtn.disabled = true;
      submitBtn.textContent = 'Guardando y enviando…';

      try {
        const result = await root.EscritorioATE.guardarYEnviarPerfil(payload);
        statusHost.innerHTML = renderStatusBanner(result);
        wireRetryButton();
        feedback.className =
          result.sync_status === 'synced'
            ? 'profile-feedback profile-feedback-ok'
            : 'profile-feedback profile-feedback-warn';
        feedback.textContent =
          result.sync_status === 'synced'
            ? `¡Registro confirmado! Guardá o consultá acá tu comprobante: ${result.receipt_code || ''}.`
            : 'Tus datos se guardaron en la notebook y se enviarán automáticamente apenas haya conexión a internet.';
        feedback.hidden = false;
      } catch (err) {
        feedback.className = 'profile-feedback profile-feedback-error';
        feedback.textContent = typeof err === 'string' ? err : (err?.message || 'No se pudo completar el registro. Revisá los campos.');
        feedback.hidden = false;
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Guardar y enviar a ATE';
      }
    });

    const listenFn = root.__TAURI__?.event?.listen;
    if (typeof listenFn === 'function' && !root.__ATE_PROFILE_SYNC_LISTENER__) {
      root.__ATE_PROFILE_SYNC_LISTENER__ = true;
      listenFn('perfil-sincronizado', (event) => {
        const host = document.querySelector('#profile-status-host');
        if (host && event.payload) {
          host.innerHTML = renderStatusBanner(event.payload);
        }
      });
    }
  }

  function decorate(container, state) {
    if (state.route === 'profile') {
      initProfilePage(container);
      return;
    }
    if (['home', 'favorites', 'updates'].includes(state.route)) return;
    const title = container.querySelector('.article-head h1');
    const location = container.querySelector('.article-head .breadcrumb, .page-head .breadcrumb')?.textContent.trim() || '';
    const targets = [];
    const articleTitle = title?.textContent.trim() || '';
    const sections = container.querySelectorAll('.plain-reading-section[id], .module-part[id]');
    for (const section of sections) {
      const heading = section.querySelector(':scope > h2');
      if (heading) {
        targets.push({ host: heading, title: heading.textContent.trim(), anchor: section.id,
          location: [location, articleTitle].filter(Boolean).join(' · ') });
      } else if (section === sections[0] && title) {
        targets.push({ host: title, title: articleTitle, anchor: section.id, location });
      }
    }
    if (!targets.length && title) targets.push({ host: title, title: articleTitle, anchor: '', location });
    const saved = new Set(read().map(item => item.key));
    for (const entry of targets) {
      const target = reference(state.route, state.params, entry.anchor);
      const key = keyOf(target);
      const button = container.ownerDocument.createElement('button');
      button.type = 'button';
      button.className = 'favorite-toggle';
      button.dataset.favoriteToggle = key;
      button.dataset.favoriteTitle = entry.title;
      button.dataset.favoriteLocation = entry.location;
      button.dataset.favoriteAnchor = entry.anchor;
      button.setAttribute('aria-pressed', String(saved.has(key)));
      button.setAttribute('aria-label', `${saved.has(key) ? 'Quitar de' : 'Agregar a'} favoritos: ${entry.title}`);
      button.textContent = saved.has(key) ? '★' : '☆';
      entry.host.append(button);
    }
  }

  function page(name) {
    if (name === 'updates') return `<section class="personal-page"><header class="page-head"><h1>Novedades</h1><p>Cambios incorporados al Escritorio ATE de esta notebook.</p></header><ol class="updates-list"><li><time datetime="2026-11-11">11 de noviembre de 2026</time><h2>Hitos para recorrer</h2><p>La historia de ATE Santa Fe reúne sus hitos en una línea de tiempo que podés recorrer y consultar.</p></li><li><h2>Favoritos en cada apartado</h2><p>La estrella aparece junto al título desarrollado de cada apartado, para que guardes lo que te interesa volver a leer.</p></li><li><time datetime="2026-11-03">3 de noviembre de 2026</time><h2>Índice de lectura a la derecha</h2><p>En los recorridos extensos podés ver sus partes y saltar directamente a cada una. El índice señala dónde estás mientras leés.</p></li><li><h2>Búsqueda dentro del Escritorio</h2><p>El buscador local encuentra títulos y pasajes de los contenidos disponibles sin conexión.</p></li></ol></section>`;
    if (name === 'profile') {
      return `<section class="personal-page profile-page" id="ate-profile-root">
        <header class="page-head">
          <h1>Mi perfil y registro del equipo</h1>
          <p>Registrá tus datos para vincular esta notebook a la garantía y recibir futuras actualizaciones según tu sector laboral.</p>
        </header>
        <div id="profile-status-host"></div>
        <section class="profile-panel profile-device-box" aria-labelledby="profile-device-title">
          <h2 id="profile-device-title">Identificación automática de esta notebook</h2>
          <p class="profile-hint">Escritorio ATE lee este código directamente del equipo (no tenés que escribirlo) y lo incluye junto con tu registro.</p>
          <div id="profile-device-host"><p>Leyendo identificación del equipo…</p></div>
        </section>
        <form id="ate-profile-form" class="profile-panel profile-form" novalidate>
          <h2>Tus datos personales y laborales</h2>
          <div class="profile-grid">
            <label class="profile-field">
              <span>Nombre y apellido *</span>
              <input type="text" name="full_name" required minlength="3" maxlength="120" autocomplete="name" placeholder="Ej. María Laura Gómez">
            </label>
            <label class="profile-field">
              <span>DNI (sin puntos) *</span>
              <input type="text" name="dni" required inputmode="numeric" maxlength="12" placeholder="Ej. 32456789">
            </label>
            <label class="profile-field">
              <span>Correo electrónico *</span>
              <input type="email" name="email" required maxlength="160" autocomplete="email" placeholder="nombre@ejemplo.com">
            </label>
            <label class="profile-field">
              <span>Teléfono / WhatsApp (opcional)</span>
              <input type="tel" name="phone" maxlength="40" autocomplete="tel" placeholder="Ej. 342 555 1234">
            </label>
            <label class="profile-field">
              <span>Sector / Repartición *</span>
              <select name="sector" required></select>
            </label>
            <label class="profile-field">
              <span>Localidad *</span>
              <select name="locality" required></select>
            </label>
            <label class="profile-field" id="profile-locality-other-wrap" hidden>
              <span>Especificá tu localidad *</span>
              <input type="text" name="locality_other" maxlength="120" placeholder="Nombre de la localidad">
            </label>
            <label class="profile-field">
              <span>Lugar de trabajo *</span>
              <select name="workplace" required></select>
            </label>
            <label class="profile-field" id="profile-workplace-other-wrap" hidden>
              <span>Especificá tu lugar de trabajo *</span>
              <input type="text" name="workplace_other" maxlength="160" placeholder="Ej. Escuela N.º ..., SAMCo ..., Oficina ...">
            </label>
            <label class="profile-field">
              <span>Escalafón / Vínculo laboral</span>
              <select name="role_or_scale"></select>
            </label>
          </div>

          <div class="profile-consent-box">
            <h3>Aviso de envío de datos a ATE Santa Fe</h3>
            <p>Al confirmar, esta notebook enviará a <strong>ATE Provincia de Santa Fe</strong> únicamente los datos que completaste en este formulario, el <strong>número de serie / identificador automático del equipo</strong> que figura arriba y la versión instalada de Escritorio ATE.</p>
            <p>Esta información se utiliza para el <strong>registro de garantía del equipo</strong> y para ofrecer futuras <strong>actualizaciones editoriales pertinentes a tu sector laboral</strong>. Escritorio ATE no accede a tus archivos personales ni monitorea tu actividad fuera de esta aplicación.</p>
            <label class="profile-consent-check">
              <input type="checkbox" name="consent_accepted" required>
              <span>Comprendo y autorizo el envío de estos datos y del número de serie de esta notebook a ATE Santa Fe.</span>
            </label>
          </div>

          <div id="profile-form-feedback" class="profile-feedback" role="alert" hidden></div>

          <div class="profile-actions">
            <button type="submit" id="profile-submit-btn" class="profile-submit-btn">Guardar y enviar a ATE</button>
          </div>
        </form>
      </section>`;
    }
    const items = read();
    return `<section class="personal-page"><header class="page-head"><h1>Favoritos</h1><p>Tus accesos guardados en esta notebook.</p></header>${items.length ? `<ul class="favorites-list">${items.map(item => `<li><button type="button" class="favorite-entry" data-favorite-open="${escape(item.key)}"><strong>${escape(item.title)}</strong>${item.location ? `<small>${escape(item.location)}</small>` : ''}</button><button type="button" class="favorite-remove" data-favorite-remove="${escape(item.key)}" aria-label="Quitar de favoritos: ${escape(item.title)}">Quitar</button></li>`).join('')}</ul>` : '<div class="profile-panel"><h2>Todavía no guardaste favoritos</h2><p>La estrella junto al título de cada apartado te permite reunir aquí las partes que quieras consultar nuevamente.</p></div>'}</section>`;
  }

  root.ATE_PERSONAL = { reference, keyOf, read, toggle, find, decorate, page };
  if (typeof module !== 'undefined') module.exports = root.ATE_PERSONAL;
})(typeof window !== 'undefined' ? window : globalThis);
