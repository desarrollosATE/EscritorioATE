/* Búsqueda local: se prepara al enviar el formulario y nunca consulta la red. */
(function (global) {
  const ignored = new Set([
    'evidence', 'source_ref', 'source_refs', 'source_id', 'source_ids',
    'url', 'href', 'local_path', 'thumbnail', 'image', 'images', 'gallery',
    'resources', 'online_resources', 'offline_resources', 'source_groups',
    'publisher', 'ecosystem', 'id', 'style', 'format', 'cell_links',
    'cell_targets', 'external_url', 'internal_target',
  ]);
  const fold = value => String(value || '').normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es');

  function readableText(value) {
    const parts = [];
    function visit(item, key = '') {
      if (item == null || ignored.has(key)) return;
      if (typeof item === 'string' || typeof item === 'number') {
        parts.push(String(item));
      } else if (Array.isArray(item)) {
        item.forEach(child => visit(child));
      } else if (typeof item === 'object') {
        Object.entries(item).forEach(([name, child]) => visit(child, name));
      }
    }
    visit(value);
    return parts.join(' ').replace(/\s+/g, ' ').trim();
  }

  function buildEntries(data) {
    const entries = [];
    const sectionNames = {
      tecnologia: 'Nuevas ciudadanías y tecnología',
      identidad: 'Nuestra identidad y nuestra obra',
      derechos: 'Legislación y derechos fundamentales',
      salario: 'Tu salario y tu futuro',
      salud: 'Salud y bienestar',
      educacion: 'Educación y herramientas para la vida',
    };
    const add = (title, section, content, route, params = {}, anchor = '') => {
      if (title) entries.push({title, section, content, route, params, anchor});
    };
    const addSections = (sections, parentTitle, section, route, params, prefix) => {
      (sections || []).forEach((part, index) => add(
        part.heading || part.title,
        `${section} · ${parentTitle}`,
        part,
        route,
        params,
        `${prefix}-parte-${index + 1}`,
      ));
    };
    for (const section of data.institutional_sections || []) {
      const id = section.id;
      const route = id === 'tecnologia' ? 'digital'
        : id === 'salud' ? 'health'
        : id === 'educacion' ? 'education' : 'institutional';
      add(section.title, section.title, {presentation: section.presentation}, route,
        route === 'institutional' ? {section: id} : {});
    }
    for (const [sectionId, group] of Object.entries(data.institutional_experience?.sections || {})) {
      for (const route of group.routes || []) {
        const params = {section: sectionId, id: route.id};
        add(route.title, sectionNames[sectionId],
          {description: route.description, summary_paragraphs: route.summary_paragraphs},
          'institutional-route', params);
        addSections(route.sections, route.title, sectionNames[sectionId],
          'institutional-route', params, `${sectionId}-${route.id}`);
      }
    }
    for (const route of data.health_review?.routes || []) {
      const params = {id: route.id};
      add(route.title, sectionNames.salud,
        {description: route.description, summary_paragraphs: route.summary_paragraphs},
        'health-route', params);
      addSections(route.sections, route.title, sectionNames.salud,
        'health-route', params, `salud-${route.id}`);
    }
    for (const module of data.route?.modules || []) {
      if (!['m0', 'm1', 'm2', 'm3-tools', 'm4-publica'].includes(module.id)) continue;
      add(module.title, sectionNames.tecnologia, {promise: module.promise}, 'module', {id: module.id});
      if (['m0', 'm1', 'm2'].includes(module.id)) {
        module.pieces.forEach((piece, index) => {
          const entry = data.digital.find(item => item.id === piece.id);
          add(piece.title, `${sectionNames.tecnologia} · ${module.title}`, entry || piece,
            'module', {id: module.id}, `modulo-${module.id}-parte-${index + 1}`);
        });
      } else if (module.id === 'm3-tools') {
        module.pieces.forEach(piece => {
          const entry = data.digital.find(item => item.id === piece.id);
          add(piece.title, `${sectionNames.tecnologia} · ${module.title}`, entry || piece,
            'digital-entry', {id: piece.id, module: module.id});
        });
      }
    }
    for (const story of data.identity?.stories || []) {
      const params = {id: story.id};
      add(story.title, sectionNames.identidad,
        {description: story.description, summary_paragraphs: story.summary_paragraphs},
        'identity-story', params);
      addSections(story.sections, story.title, sectionNames.identidad,
        'identity-story', params, `identidad-${story.id}`);
    }
    const documents = data.editorial_network?.documents || [];
    for (const id of ['R0211', 'R0336', 'R0377']) {
      const document = documents.find(item => item.source_id === id);
      if (!document) continue;
      add(document.title, sectionNames.identidad,
        {summary_paragraphs: document.summary_paragraphs}, 'ate-document', {id});
      addSections(document.sections, document.title, sectionNames.identidad,
        'ate-document', {id}, `ate-document-${id}`);
    }
    const history = documents.find(item => item.source_id === 'R0340');
    if (history) {
      add(history.title, sectionNames.identidad,
        {summary_paragraphs: history.summary_paragraphs}, 'ate-history');
      addSections(history.sections, history.title, sectionNames.identidad,
        'ate-history', {}, 'historia-capitulo');
    }
    const timeline = data.identity?.timeline;
    if (timeline) {
      add(timeline.title, sectionNames.identidad,
        {summary_paragraphs: timeline.summary_paragraphs}, 'training-timeline');
      (timeline.eras || []).forEach((era, index) => add(
        era.years ? `${era.years} · ${era.short_title}` : era.short_title,
        `${sectionNames.identidad} · ${timeline.title}`,
        era,
        'training-timeline', {}, `historia-formacion-parte-${index + 1}`,
      ));
    }
    return entries;
  }

  function find(entries, query, limit = 30) {
    const term = fold(query.trim());
    if ([...term].length < 3) return {total: 0, results: []};
    const matches = [];
    for (const entry of entries) {
      const body = readableText(entry.content);
      const titleMatch = fold(entry.title).includes(term);
      const bodyIndex = fold(body).indexOf(term);
      if (!titleMatch && bodyIndex < 0) continue;
      const start = Math.max(0, bodyIndex >= 0 ? bodyIndex - 72 : 0);
      const snippet = body.slice(start, start + 205).trim();
      matches.push({
        ...entry,
        snippet: `${start ? '…' : ''}${snippet}${start + 205 < body.length ? '…' : ''}`,
        rank: titleMatch ? 2 : 1,
      });
    }
    matches.sort((a, b) => b.rank - a.rank || a.title.localeCompare(b.title, 'es'));
    return {total: matches.length, results: matches.slice(0, limit)};
  }

  global.ATE_SEARCH = {buildEntries, find, fold};
  if (typeof module !== 'undefined') module.exports = global.ATE_SEARCH;
})(typeof window !== 'undefined' ? window : globalThis);
