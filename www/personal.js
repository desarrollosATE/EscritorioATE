/* Preferencias locales. El perfil no recoge datos hasta acordar su contrato con Portal ATE. */
(function (root) {
  'use strict';

  const STORAGE_KEY = 'escritorio-ate:favoritos:v1';
  let sessionFavorites = [];
  let memoryOnly = false;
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

  function decorate(container, state) {
    if (['home', 'favorites', 'updates', 'profile'].includes(state.route)) return;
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
    if (name === 'profile') return `<section class="personal-page"><header class="page-head"><h1>Mi perfil</h1><p>Un espacio para vincular tus intereses y las prestaciones de ATE Santa Fe.</p></header><div class="profile-panel"><h2>Tu espacio personal</h2><p>Los contenidos generales, la búsqueda y los favoritos pueden usarse sin completar un perfil. Cuando se integre con Portal ATE, este espacio explicará qué información se solicita y para qué se utiliza.</p><p>Las funciones vinculadas a la afiliación se habilitarán cuando exista una forma institucional de verificarla.</p></div></section>`;
    const items = read();
    return `<section class="personal-page"><header class="page-head"><h1>Favoritos</h1><p>Tus accesos guardados en esta notebook.</p></header>${items.length ? `<ul class="favorites-list">${items.map(item => `<li><button type="button" class="favorite-entry" data-favorite-open="${escape(item.key)}"><strong>${escape(item.title)}</strong>${item.location ? `<small>${escape(item.location)}</small>` : ''}</button><button type="button" class="favorite-remove" data-favorite-remove="${escape(item.key)}" aria-label="Quitar de favoritos: ${escape(item.title)}">Quitar</button></li>`).join('')}</ul>` : '<div class="profile-panel"><h2>Todavía no guardaste favoritos</h2><p>La estrella junto al título de cada apartado te permite reunir aquí las partes que quieras consultar nuevamente.</p></div>'}</section>`;
  }

  root.ATE_PERSONAL = { reference, keyOf, read, toggle, find, decorate, page };
  if (typeof module !== 'undefined') module.exports = root.ATE_PERSONAL;
})(typeof window !== 'undefined' ? window : globalThis);
