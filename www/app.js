const DATA=window.PORTAL_DATA;
const main=document.querySelector('main');
const back=document.querySelector('#back');
const backToTop=document.querySelector('#back-to-top');
const readingPosition=document.querySelector('#reading-position');
const readingArticleTitle=document.querySelector('#reading-article-title');
const readingCurrentPart=document.querySelector('#reading-current-part');
const readingIndexToggle=document.querySelector('#reading-index-toggle');
const readingIndex=document.querySelector('#reading-index');
let readingTargets=[];
let readingFrame=0;
const HOME_VISUALS={
  tecnologia:{background:'assets/visual/btn_tecnologia.png',button:'assets/visual/btn_tecnologia_ing.png'},
  identidad:{background:'assets/visual/btn_identidad.png',button:'assets/visual/btn_identidad_ingresar.png'},
  legislacion:{background:'assets/visual/btn_legislacion.png',button:'assets/visual/btn_legislacion_ingresar.png'},
  salario:{background:'assets/visual/btn_salario.png',button:'assets/visual/btn_salario_ingresar.png'},
  salud:{background:'assets/visual/btn_salud.png',button:'assets/visual/btn_salud_ingresar.png'},
  educ:{background:'assets/visual/btn_educ.png',button:'assets/visual/btn_educ_ingresar.png'},
};
const searchForm=document.querySelector('#site-search-form');
const searchInput=document.querySelector('#site-search-input');
let searchEntries;
let searchResults=[];
const welcomeDialog=document.querySelector('#notebook-welcome');
const welcomeDismiss=document.querySelector('#welcome-dismiss');
let welcomeSeenThisSession=false;
const displayText=(value='')=>typeof value==='string'||typeof value==='number'?String(value):value&&typeof value==='object'?(value.text||value.title||value.heading||''):'';
const escapeHtml=(value='')=>displayText(value).replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
const displayHeading=value=>{const title=displayText(value).replace(/\s+/g,' ').trim();if(!title||title!==title.toLocaleUpperCase('es-AR')||!/[A-ZÁÉÍÓÚÑ]/.test(title))return title;if(new Set(['ATE','ESI','IAPOS','EPOC','OMS','ACV','SIPSAL','DIPART','CYMAT','VIH','COVID-19']).has(title))return title;const lowered=title.toLocaleLowerCase('es-AR').replace(/[A-ZÁÉÍÓÚÑa-záéíóúñ]/u,letter=>letter.toLocaleUpperCase('es-AR'));return lowered.replace(/\b(ate|esi|iapos|epoc|oms|acv|sipsal|dipart|cymat|vih)\b/giu,acronym=>acronym.toLocaleUpperCase('es-AR'))};
let uiTermSequence=0;
const richText=value=>displayText(value).split(/(\[\[ui:[a-z0-9-]+\]\])/g).map(part=>{const match=part.match(/^\[\[ui:([a-z0-9-]+)\]\]$/);const term=match&&DATA.ui_glossary?.[match[1]];if(!term)return escapeHtml(part);const id=`ui-help-${++uiTermSequence}`;return `<span class="ui-term-wrap"><button type="button" class="ui-term" data-ui-help aria-expanded="false" aria-controls="${id}" aria-describedby="${id}">${escapeHtml(term.label)}</button><span id="${id}" class="ui-term-help" role="tooltip">${escapeHtml(term.help)}</span></span>`}).join('');
const state={history:[],route:'home',params:{}};
const primaryStructure=DATA.education_structure.levels.find(level=>level.id==='primaria');
const cycleTitle=id=>primaryStructure.cycles.find(cycle=>cycle.id===id)?.title||id;
const areaTitle=id=>primaryStructure.areas.find(area=>area.id===id)?.title||id;
const sectionData=id=>DATA.institutional_sections.find(section=>section.id===id);
const partInventory=(sectionId,partId)=>DATA.inventory_index.sections[sectionId].parts[partId];
const sourceLabel=id=>DATA.source_catalog?.[id]?.display_label||DATA.supplemental_sources?.[id]?.display_label||id;
const sourceRefLabel=value=>{const match=String(value||'').match(/^(R\d{4})(?:\s*·\s*(.*))?$/);return match?`${sourceLabel(match[1])}${match[2]?` · ${match[2]}`:''}`:String(value||'')};
const whySection=id=>{const why=sectionData(id)?.why;if(!why)return '';const context=id==='tecnologia'?DATA.institutional_experience.sections.tecnologia.historical_context?.[0]:null;const history=context?`<div class="why-history"><h3>${escapeHtml(context.heading)}</h3><p class="why-history-lead">Una continuidad institucional que conecta formación, acceso y soberanía tecnológica.</p>${context.paragraphs.map(paragraph=>`<p>${escapeHtml(paragraph)}</p>`).join('')}</div>`:'';return `<details class="section-why"><summary><span>${escapeHtml(why.title)}</span><span class="why-toggle" aria-hidden="true">＋</span></summary><div class="why-body">${why.paragraphs.map(p=>`<p>${escapeHtml(p)}</p>`).join('')}${history}</div></details>`};
const plannedOffline=id=>{const section=sectionData(id);return `<section class="grid compact-grid">${section.parts.map(part=>`<article class="card placeholder-card"><span class="tag soon">Recorrido a desarrollar</span><h3>${escapeHtml(part.title)}</h3><p>Espacio previsto para organizar una consulta útil y autónoma dentro de la notebook.</p></article>`).join('')}</section>`};
const offlineZone=content=>`<section class="section-zone">${content}</section>`;
const cardArrow=(external=false)=>`<span class="card-arrow" aria-hidden="true">${external?'↗':'→'}</span>`;
const routeCards=id=>{const exp=DATA.institutional_experience.sections[id];if(!exp)return plannedOffline(id);const ready=exp.routes.map(route=>`<button class="card" data-route="institutional-route" data-section="${id}" data-id="${route.id}"><h3>${escapeHtml(route.title)}</h3><p>${escapeHtml(route.description)}</p>${cardArrow()}</button>`).join('');return `<section class="grid compact-grid">${ready}</section>`};
const sectionLanding=(id,offline)=>{const section=sectionData(id);return shell('Inicio',section.title,section.presentation,`${whySection(id)}${offlineZone(offline||routeCards(id))}`)};
const routeIds=route=>[route.source_id,...(route.sections||[]).flatMap(section=>(section.evidence||[]).map(item=>item.source_id))].filter(Boolean);
const summaryParagraphs=route=>{const paragraphs=(route.summary_paragraphs||[]).filter(Boolean);return route.summary_full?paragraphs:paragraphs.slice(0,4)};
const articleSummary=route=>`<section class="article-summary" aria-label="Síntesis">${summaryParagraphs(route).map(paragraph=>`<p>${escapeHtml(paragraph)}</p>`).join('')}</section>`;
const paragraphText=displayText;
const routeAnchor=(prefix,index)=>`${prefix}-parte-${index+1}`;
const contentMap=(route,prefix)=>{const sections=route.sections||[];if(!sections.length)return '';const item=(section,index)=>`<li><button class="${section.featured?'map-featured':''}" data-reading-target="${routeAnchor(prefix,index)}"><span class="map-item-number" aria-hidden="true">${String(index+1).padStart(2,'0')}</span><span class="map-item-title">${escapeHtml(displayHeading(section.heading))}${section.featured?'<small>Explorá la galería de colecciones</small>':''}</span></button></li>`;const grouped=sections.some(section=>section.map_group);let body;if(grouped){const groups=[];for(const [index,section] of sections.entries()){let group=groups.find(entry=>entry.title===section.map_group);if(!group){group={title:section.map_group,items:[]};groups.push(group)}group.items.push({section,index})}body=`<div class="content-map-groups">${groups.map(group=>`<section><h3>${escapeHtml(group.title)}</h3><ol>${group.items.map(({section,index})=>item(section,index)).join('')}</ol></section>`).join('')}</div>`}else body=`<ol>${sections.map(item).join('')}</ol>`;return `<nav class="content-map" aria-label="Mapa del contenido">${body}</nav>`};
const articleVisual=(route,prefix)=>route.hide_content_map?'':route.diagram?healthDiagram(route.diagram):contentMap(route,prefix);
const sectionSteps=section=>(section.steps||[]).length?`<ol class="reading-steps">${section.steps.map(step=>`<li>${richText(paragraphText(step))}</li>`).join('')}</ol>`:'';
const sourceRun=run=>{let value=escapeHtml(run.text).replace(/\n/g,'<br>');const classes=[];if(run.color==='0B6B3A')classes.push('source-green');if(run.color==='163A5F')classes.push('source-blue');if(Number(run.size_pt)>=14)classes.push('source-large');else if(Number(run.size_pt)>=12.5)classes.push('source-emphasis');if(classes.length)value=`<span class="${classes.join(' ')}">${value}</span>`;if(run.underline)value=`<u>${value}</u>`;if(run.italic)value=`<em>${value}</em>`;if(run.bold)value=`<strong>${value}</strong>`;return value};
const linkedSourceText=(value,links=[])=>{let parts=[{text:String(value||''),url:null}];for(const link of links){if(!link.text||!link.url)continue;parts=parts.flatMap(part=>{if(part.url)return [part];const chunks=part.text.split(link.text);return chunks.flatMap((chunk,index)=>index<chunks.length-1?[{text:chunk,url:null},{text:link.text,url:link.url}]:[{text:chunk,url:null}])})}return parts.map(part=>part.url?`<a href="${escapeHtml(part.url)}" target="_blank" rel="noopener">${richText(part.text)}</a>`:richText(part.text)).join('')};
const sourceBlockText=(block,targets=new Map())=>{if((block.runs||[]).length)return block.runs.map(sourceRun).join('');if(block.external_url)return `<a href="${escapeHtml(block.external_url)}" target="_blank" rel="noopener">${richText(block.text)}</a>`;const termPrefix=block.term_label?`${block.term_label}:`:'';if(termPrefix&&String(block.text||'').startsWith(termPrefix))return `<strong class="source-term">${escapeHtml(termPrefix)}</strong>${linkedSourceText(block.text.slice(termPrefix.length),block.inline_links)}`;const match=String(block.text||'').match(/^(.*?)\s*→\s*([^→]+)$/);if(match){const destination=block.internal_target;const target=destination?routeAnchor(`derechos-${destination.route_id}`,destination.section_index):targets.get(normalizedTitle(match[2]));if(target)return `${linkedSourceText(match[1],block.inline_links)} <button class="inline-reading-link" data-reading-target="${escapeHtml(target)}"${destination?` data-reading-route="${escapeHtml(destination.route_id)}"`:''}>→ ${escapeHtml(match[2].trim())}</button>`}return linkedSourceText(block.text,block.inline_links)};
const sourceTable=block=>{
  const rows=block.rows||[];
  if(!rows.length)return '';
  const head=rows[0]||[];
  const label=head.map(displayText).filter(Boolean).join(' · ')||'Tabla de valores';
  const numberedCategory=String(head[0]||'').trim()==='Categoría'
    &&rows.slice(1).every(row=>/^\d+$/.test(String(row[0]||'').trim()));
  const tableClass=numberedCategory?'source-table source-table--narrow-first':'source-table';
  const cell=(value,row,col)=>{
    const key=`${row},${col}`;
    const target=block.cell_targets?.[key];
    if(target)return sourceBlockText({text:value,internal_target:target});
    const url=block.cell_links?.[key];
    return url?`<a href="${escapeHtml(url)}" target="_blank" rel="noopener">${escapeHtml(value).replace(/\n/g,'<br>')}</a>`:escapeHtml(value).replace(/\n/g,'<br>');
  };
  return `<div class="source-table-wrap" tabindex="0" role="region" aria-label="${escapeHtml(label)}"><table class="${tableClass}" aria-label="${escapeHtml(label)}"><thead><tr>${head.map((value,col)=>`<th scope="col">${cell(value,0,col)}</th>`).join('')}</tr></thead><tbody>${rows.slice(1).map((row,rowIndex)=>`<tr>${row.map((value,col)=>col===0?`<th scope="row">${cell(value,rowIndex+1,col)}</th>`:`<td>${cell(value,rowIndex+1,col)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
};
const sectionBlocks=(section,targets=new Map())=>{if(!section.blocks)return (section.paragraphs||[]).map(paragraphText).filter(Boolean).map(text=>`<p>${richText(text)}</p>`).join('');let html='';let openList='';for(const block of section.blocks){if(block.kind==='list_item'){const nextList=block.list_kind==='ordered'?'ol':'ul';if(openList!==nextList){if(openList)html+=`</${openList}>`;html+=`<${nextList} class="source-list source-list-depth-${Math.min(Number(block.level)||0,3)}">`;openList=nextList}html+=`<li class="source-list-item-depth-${Math.min(Number(block.level)||0,3)}">${sourceBlockText(block,targets)}</li>`;continue}if(openList){html+=`</${openList}>`;openList=''}if(block.kind==='table'){html+=sourceTable(block)}else if(block.kind==='heading'){const level=Math.min(Math.max(Number(block.level)||2,2)+1,4);html+=`<h${level} class="source-subheading source-level-${Number(block.level)||2}">${displayHeading(block.text)===block.text?sourceBlockText(block,targets):escapeHtml(displayHeading(block.text))}</h${level}>`}else{const indented=Number(block.format?.left_indent_pt)>0?' source-indented':'';html+=`<p class="source-paragraph${indented}">${sourceBlockText(block,targets)}</p>`}}if(openList)html+=`</${openList}>`;return html};
const galleryBlock=entries=>entries?.length?`<div class="cultural-gallery">${entries.map(entry=>`<article class="collection-card">${entry.thumbnail?`<img src="${escapeHtml(entry.thumbnail)}" alt="${escapeHtml(entry.title)}" loading="lazy" width="480" height="360">`:`<div class="collection-cover" aria-hidden="true"><span>Libros · Música · Cine</span><strong>${escapeHtml(entry.group)}</strong></div>`}<div class="collection-body"><h3>${escapeHtml(entry.title)}</h3><p>${escapeHtml(entry.description)}</p>${(entry.links||[]).map(link=>`<a href="${escapeHtml(link.url)}" target="_blank" rel="noopener">🔗 ${escapeHtml(link.title)}</a>`).join('')}</div></article>`).join('')}</div>`:'';
const readingSections=(route,prefix)=>{const sections=route.sections||[];const targets=new Map();sections.forEach((section,index)=>{if(section.heading)targets.set(normalizedTitle(section.heading),routeAnchor(prefix,index));if(section.map_group&&!targets.has(normalizedTitle(section.map_group)))targets.set(normalizedTitle(section.map_group),routeAnchor(prefix,index))});return sections.map((section,index)=>`<section class="plain-reading-section" id="${routeAnchor(prefix,index)}">${section.map_group&&normalizedTitle(section.map_group)!==normalizedTitle(section.heading)?`<span class="reading-group-badge">${escapeHtml(section.map_group)}</span>`:''}${section.heading&&!section.suppress_heading?`<h2>${escapeHtml(displayHeading(section.heading))}</h2>`:''}${sectionBlocks(section,targets)}${sectionSteps(section)}${healthDiagram(section.diagram)}${galleryBlock(section.gallery)}${quizBlock(section.quiz||[])}</section>`).join('')};
const normalizedTitle=value=>displayText(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/gi,'').toLowerCase();
const longReading=(route,prefix='lectura')=>{const sections=(route.sections||[]).map((section,index)=>({...section,suppress_heading:section.suppress_heading||(index===0&&normalizedTitle(section.heading)===normalizedTitle(route.title)),paragraphs:(section.paragraphs||[]).filter((paragraph,i)=>i!==0||normalizedTitle(paragraph)!==normalizedTitle(section.heading))}));return `<div class="plain-reading">${readingSections({...route,sections},prefix)}</div>`};
const primaryAction=route=>route.primary_action?`<a class="button primary-route-action" href="${escapeHtml(route.primary_action.url)}" target="_blank" rel="noopener">${escapeHtml(route.primary_action.title)} ↗</a>`:'';
const inventoryOnline=(sectionId,partId)=>{const part=DATA.inventory_index.sections?.[sectionId]?.parts?.[partId];return (part?.ecosystems||[]).flatMap(group=>group.resources||[]).filter(resource=>/^https?:\/\//.test(resource.url||''))};
const resourceWords=text=>String(text||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().match(/[a-z0-9]{4,}/g)||[];
const resourceHints={
  'trabajo-y-carrera':'estatuto carrera escalafon normativa laboral empleo publico decreto 2695',
  'reclamos-administrativos':'procedimiento administrativo ley 14428 expediente decreto 4174 normativa',
  'organizacion-colectiva':'negociacion colectiva sindical convenio colectivo libertad sindical oit',
  'derechos-humanos':'memoria sitios victimas terrorismo estado ruvte memoria abierta',
  'violencia-laboral-genero':'violencia genero acoso laboral convenio 190',
  'ley-micaela':'micaela genero capacitacion funcion publica',
  'violencia-digital':'violencia digital ciberacoso convivencia imagenes consentimiento',
  'ley-ema':'ema violencia digital ciberacoso grooming',
  'ley-yolanda':'yolanda ambiental ambiente formacion funcion publica',
  recibo:'recibo sueldo digital asignacion categoria decreto 2695',
  'salario-indirecto':'iaposs jubilaciones art licencias proteccion social',
  iapos:'iapos afiliados prestaciones atencion virtual',
  'mutual-finanzas':'seguro mutual seguridad social contingencias'
};
const resourceOrigin=resource=>{if(resource.publisher||resource.ecosystem)return resource.publisher||resource.ecosystem;try{const host=new URL(resource.url).hostname.replace(/^www\./,'');if(host==='educ.ar'||host.endsWith('.educ.ar'))return 'Educ.ar';if(host==='argentina.gob.ar'||host.endsWith('.argentina.gob.ar'))return 'Argentina.gob.ar';if(host==='santafe.gov.ar'||host.endsWith('.santafe.gov.ar'))return 'Gobierno de Santa Fe';if(host==='atesantafe.com.ar'||host.endsWith('.atesantafe.com.ar')||host==='documentos.atesantafe.com.ar')return 'ATE Santa Fe';return host}catch{return 'Sitio oficial'}};
const onlineResourceList=resources=>`<ul class="online-links">${resources.map(resource=>`<li><a href="${escapeHtml(resource.url)}" target="_blank" rel="noopener"><strong>🔗 ${escapeHtml(resource.title)}</strong><span>${resource.scope_label?`${escapeHtml(resource.scope_label)} · `:''}${escapeHtml(resourceOrigin(resource))}</span></a></li>`).join('')}</ul>`;
const onlineResourcesBlock=resources=>resources.length?`<section class="article-footer-block online-resources"><h2>Recursos online</h2>${onlineResourceList(resources)}</section>`:'';
const groupedOnlineResourcesBlock=groups=>(groups||[]).length?`<section class="article-footer-block online-resources grouped-online-resources"><h2>Recursos online</h2>${groups.map(group=>`<section><h3>${escapeHtml(group.title)}</h3>${onlineResourceList(group.resources||[])}</section>`).join('')}</section>`:'';
const offlineResourcesBlock=resources=>(resources||[]).length?`<section class="article-footer-block offline-resources"><h2>Recursos offline</h2><ul class="online-links">${resources.map(resource=>`<li><a href="${escapeHtml(resource.href||resource.local_path)}"><strong>▣ ${escapeHtml(resource.title)}</strong><span>${escapeHtml(resource.description||resource.publisher||'Disponible sin conexión')}</span></a></li>`).join('')}</ul></section>`:'';
const routeResources=(resources=[],sectionId='',partId='',context='')=>{const curated=[...new Map(resources.filter(resource=>/^https?:\/\//.test(resource.url||'')).map(resource=>[resource.url,resource])).values()];const stop=new Set(['para','como','desde','sobre','entre','hacia','santa','recorrido','derechos','trabajo','trabajadores','provincial']);const enriched=`${context} ${resourceHints[context]||''}`;const terms=new Set(resourceWords(enriched).filter(word=>!stop.has(word)));const candidates=inventoryOnline(sectionId,partId).filter(resource=>/^https?:\/\//.test(resource.url||'')&&!curated.some(item=>item.url===resource.url)).map(resource=>({resource,score:resourceWords(resource.title).filter(word=>terms.has(word)).length})).filter(item=>item.score>0).sort((a,b)=>b.score-a.score).map(item=>item.resource);return onlineResourcesBlock([...curated,...candidates].slice(0,3))};
const toolResourcesBlock=resources=>`<section class="article-footer-block tool-resources"><h2>Recursos online</h2><div class="tool-links">${resources.map(resource=>`<a href="${escapeHtml(resource.url)}" target="_blank" rel="noopener"><span class="tool-icon ${escapeHtml(resource.icon_class)}" aria-hidden="true">${escapeHtml(resource.icon)}</span><span><strong>${escapeHtml(resource.title)}</strong><small>${escapeHtml(resource.publisher)}</small></span></a>`).join('')}</div></section>`;
const siblingNavigation=(sectionId,currentId)=>{const routes=DATA.institutional_experience.sections[sectionId]?.routes||[];if(routes.length<2)return '';return `<nav class="sibling-nav" aria-label="Otros recorridos de la sección"><h2>También en esta sección</h2><div>${routes.map(route=>route.id===currentId?`<span class="sibling-link active" aria-current="page">${escapeHtml(route.title)}</span>`:`<button class="sibling-link" data-route="institutional-route" data-section="${sectionId}" data-id="${route.id}">${escapeHtml(route.title)}</button>`).join('')}</div></nav>`};

function card(title,text,route,extra='',accent='',visual=''){
  const artwork=HOME_VISUALS[visual];
  return `<button class="card home-card ${accent}" data-route="${route}" ${extra} style="--card-art:url('${artwork.background}')"><span class="home-card-copy"><h2>${escapeHtml(title)}</h2><p>${escapeHtml(text)}</p></span><img class="home-card-enter" src="${artwork.button}" alt="" aria-hidden="true"></button>`;
}
function shell(crumb,title,subtitle,body){const breadcrumb=crumb&&crumb!=='Inicio'?`<p class="breadcrumb">${escapeHtml(crumb)}</p>`:'';return `<header class="page-head">${breadcrumb}<h1>${escapeHtml(title)}</h1><p>${escapeHtml(subtitle)}</p></header>${body}`}
function home(){return `<section class="hero desktop-hero"><div class="desktop-hero-copy"><h1>Bienvenida, bienvenido a Escritorio ATE</h1><p>Información, materiales y herramientas para tu vida laboral, social y personal. Podés recorrer los contenidos también sin conexión.</p><div class="home-quick-bar"><button type="button" class="home-quick-btn primary" data-route="profile">Completar Mi perfil (garantía)</button><button type="button" class="home-quick-btn" data-route="module" data-id="m0">Guía de uso de Escritorio ATE →</button></div></div></section><section class="grid home-grid" aria-label="Secciones de Escritorio ATE">${card('Nuevas ciudadanías y tecnología','Notebook, inteligencia artificial, vida digital y herramientas para trabajar.','digital','','theme-technology','tecnologia')}${card('Nuestra identidad y nuestra obra','Historia, cultura, formación y acción social de ATE Santa Fe.','institutional','data-section="identidad"','theme-identity','identidad')}${card('Legislación y derechos fundamentales','Normas laborales, derechos humanos, igualdad y protección integral.','institutional','data-section="derechos"','theme-legislation','legislacion')}${card('Tu salario y tu futuro','Salario, seguridad social, IAPOS, jubilaciones y protección mutual.','institutional','data-section="salario"','theme-salary','salario')}${card('Salud y bienestar','Información y recursos para comprender, prevenir y cuidar la salud.','health','','theme-health','salud')}${card('Educación y herramientas para la vida','Orientaciones y recursos para acompañar trayectorias educativas.','education','','theme-education','educ')}</section>`}
function searchPage(query){
  const found=window.ATE_SEARCH.find(searchEntries||[],query);
  searchResults=found.results;
  const count=found.total===1?'1 resultado':`${found.total} resultados`;
  const cards=found.results.map((item,index)=>`<button type="button" class="search-result" data-search-result="${index}"><span class="search-result-section">${escapeHtml(item.section)}</span><strong>${escapeHtml(item.title)}</strong><span class="search-result-snippet">${escapeHtml(item.snippet)}</span><span class="search-result-arrow" aria-hidden="true">→</span></button>`).join('');
  return `<section class="search-page"><header class="page-head"><h1>Resultados de búsqueda</h1><p><strong>${escapeHtml(count)}</strong> para «${escapeHtml(query)}». Se muestran hasta 30 resultados del contenido disponible en la notebook.</p></header>${cards?`<div class="search-results">${cards}</div>`:'<p>No encontramos esa cadena en los recorridos disponibles. Probá con otra palabra o una expresión más corta.</p>'}</section>`;
}
const technologyModules=()=>DATA.route.modules.filter(module=>['m0','m1','m2','m3-tools','m4-publica'].includes(module.id)).sort((a,b)=>Number(a.number)-Number(b.number));
const moduleNavigation=activeId=>`<nav class="sibling-nav module-nav" aria-label="Otros módulos de Nuevas ciudadanías y tecnología"><h2>También en esta sección</h2><div>${technologyModules().map(module=>module.id===activeId?`<span class="sibling-link active" aria-current="page">${escapeHtml(module.title)}</span>`:`<button class="sibling-link" data-route="module" data-id="${module.id}">${escapeHtml(module.title)}</button>`).join('')}</div></nav>`;
const modulePieceNavigation=(module,currentId)=>`<nav class="sibling-nav" aria-label="Otros contenidos del módulo"><h2>También en este módulo</h2><div>${module.pieces.map(item=>item.id===currentId?`<span class="sibling-link active" aria-current="page">${escapeHtml(item.title)}</span>`:`<button class="sibling-link" data-route="digital-entry" data-id="${item.id}">${escapeHtml(item.title)}</button>`).join('')}</div></nav>`;
const modulePartBody=(entry,showSubheadings=true,anchor='')=>`<section class="module-part" ${anchor?`id="${anchor}"`:''}><h2>${escapeHtml(entry.title)}</h2>${(entry.sections||[]).map(section=>`${showSubheadings?`<h3>${escapeHtml(section.heading)}</h3>`:''}${sectionBlocks(section)}${sectionSteps(section)}`).join('')}</section>`;
const moduleOverviewPart=(entry,index,id)=>`${modulePartBody(entry,!(id==='m0'&&index===0),routeAnchor(`modulo-${id}`,index))}${id==='m2'?onlineResourcesBlock(DATA.digital_module_overviews.module_2_online_resources[entry.id]||[]):''}`;
function moduleOverview(id){const module=DATA.route.modules.find(item=>item.id===id);const config=DATA.digital_module_overviews.modules[id];const entries=module.pieces.map(piece=>DATA.digital.find(item=>item.id===piece.id)).filter(Boolean);const summary={summary_paragraphs:config.summary_paragraphs};const map={sections:entries.map(entry=>({heading:entry.title}))};const content=entries.map((entry,index)=>moduleOverviewPart(entry,index,id)).join('');const resources=id==='m1'?toolResourcesBlock(config.tools||[]):'';return `<article class="article module-overview"><header class="article-head"><p class="breadcrumb">Nuevas ciudadanías y tecnología</p><h1>${escapeHtml(module.title)}</h1><p class="lead">${escapeHtml(module.promise)}</p></header>${articleSummary(summary)}${contentMap(map,`modulo-${id}`)}<div class="module-reading">${content}</div>${resources}${moduleNavigation(id)}</article>`}
function digital(){const section=sectionData('tecnologia');const modules=technologyModules();const notebook=modules.find(m=>m.id==='m0');const standard=modules.filter(m=>['m1','m2','m3-tools'].includes(m.id));const publicModule=modules.find(m=>m.id==='m4-publica');const arrow='<span class="card-arrow" aria-hidden="true">→</span>';const guide=`<button class="notebook-guide" data-route="module" data-id="m0"><span class="notebook-guide-icon" aria-hidden="true">⌁</span><span><strong>${escapeHtml(notebook.title)}</strong><small>${escapeHtml(notebook.promise)}</small></span>${arrow}</button>`;const cards=standard.map(m=>`<button class="card technology-card" data-route="module" data-id="${m.id}"><h2>${escapeHtml(m.title)}</h2><p>${escapeHtml(m.promise)}</p>${arrow}</button>`).join('');const publicCard=`<button class="card technology-card public-digital-card" data-route="module" data-id="${publicModule.id}"><span><h2>${escapeHtml(publicModule.title)}</h2><p>${escapeHtml(publicModule.promise)}</p></span>${arrow}</button>`;return shell('Inicio',section.title,section.presentation,`${whySection('tecnologia')}${offlineZone(`${guide}<section class="grid module-grid" aria-label="Recorridos de tecnología">${cards}${publicCard}</section>`)}`)}
function modulePage(id){if(['m0','m1','m2'].includes(id))return moduleOverview(id);const m=DATA.route.modules.find(x=>x.id===id);const management=id==='m4-publica';const pieces=management?DATA.institutional_experience.sections.tecnologia.routes:m.pieces;return shell('Nuevas ciudadanías y tecnología',m.title,m.promise,`${id==='m3-tools'?articleSummary(DATA.workspace_workshop):''}<div class="list">${pieces.map(p=>{const entry=DATA.digital.find(item=>item.id===p.id);return `<button class="list-button" data-route="${management?'institutional-route':'digital-entry'}" data-section="${management?'tecnologia':''}" data-id="${p.id}" data-module="${id}"><span><strong>${escapeHtml(p.title)}</strong><small>${escapeHtml(p.description||entry?.opening||'Aprendizaje guiado con ejemplos y fuentes para seguir practicando.')}</small></span><span class="arrow">→</span></button>`}).join('')}</div>${moduleNavigation(id)}`)}
function education(){const section=sectionData('educacion');return shell('Inicio',section.title,section.presentation,`<section class="education-construction empty"><span class="construction-icon" aria-hidden="true">✦</span><h2>Estamos trabajando en esta sección</h2><p>Los contenidos educativos permanecen preservados mientras definimos su nueva organización.</p><button class="button" data-action="back">Volver a la sección anterior</button></section>`)}
function primary(){return shell('Inicio · Educación y herramientas para la vida','Educación Primaria','Elegí el ciclo que está transitando la niña o el niño. Los objetivos describen una orientación para la enseñanza durante ese período.',`<section class="grid">${primaryStructure.cycles.map(cycle=>{const hasEntries=DATA.education.some(entry=>entry.cycle===cycle.id);return `<button class="card accent-orange" data-route="cycle" data-cycle="${cycle.id}">${hasEntries?'':'<span class="tag soon">Próximamente</span>'}<h2>${escapeHtml(cycle.title)}</h2><p>${hasEntries?'Orientaciones y recursos organizados por las áreas incorporadas en este ciclo.':'Los contenidos de este ciclo se incorporarán en una etapa posterior.'}</p>${cardArrow()}</button>`}).join('')}</section>`)}
const featuredHref=resource=>resource.online_url||resource.local_path;
const featuredAction=resource=>resource.online_url?'Abrir fuente con conexión ↗':'Abrir sin conexión →';
function cyclePage(cycle){const connected=DATA.education_online.filter(resource=>resource.cycles.includes(cycle));const general=DATA.education_offline.cycle_resources.filter(resource=>resource.cycle===cycle);const offline=general.length?`<h2 class="section-title">Para conocer la propuesta educativa</h2><section class="grid">${general.map(resource=>`<a class="card accent-orange card-link" href="${escapeHtml(featuredHref(resource))}" target="_blank" rel="noopener"><h2>${escapeHtml(resource.title)}</h2><p>${escapeHtml(resource.description)}</p>${cardArrow(Boolean(resource.online_url))}</a>`).join('')}</section>`:'';const online=connected.length?`<h2 class="section-title">Para explorar con conexión</h2><section class="grid">${connected.map(resource=>`<button class="card accent-orange" data-route="online-entry" data-id="${resource.resource_id}"><h2>${escapeHtml(resource.title)}</h2><p>${escapeHtml(resource.description)}</p>${cardArrow()}</button>`).join('')}</section>`:'';return shell('Inicio · Educación y herramientas para la vida · Educación Primaria',cycleTitle(cycle),'Elegí un área para conocer los objetivos que orientan la enseñanza y consultar sus recursos.',`<section class="grid">${primaryStructure.areas.map(area=>{const entry=DATA.education.find(item=>item.cycle===cycle&&item.area===area.id);return entry?`<button class="card accent-orange" data-route="education-entry" data-id="${entry.id}"><h2>${escapeHtml(area.title)}</h2><p>Objetivos y recursos para este ciclo.</p>${cardArrow()}</button>`:`<button class="card accent-orange" data-route="soon" data-title="${escapeHtml(area.title)} · ${escapeHtml(cycleTitle(cycle))}"><span class="tag soon">Próximamente</span><h2>${escapeHtml(area.title)}</h2><p>Área prevista para este ciclo.</p>${cardArrow()}</button>`}).join('')}</section>${offline}${online}`)}
function evidenceList(item){const refs=item.source_references||[];if(!refs.length)return '';return `<details class="content-block sources"><summary>Fuentes y referencias</summary><ul>${refs.map(r=>`<li>${escapeHtml(sourceLabel(r.source_id))}${r.page?`, página ${r.page}`:''}${r.segment_id?` · segmento ${escapeHtml(r.segment_id)}`:''}</li>`).join('')}</ul></details>`}
function eduEntry(id){const e=DATA.education.find(x=>x.id===id);const resources=e.offline_resources.map(resource=>`<li><a class="resource-link" href="${escapeHtml(resource.local_path)}" target="_blank" rel="noopener"><strong>${escapeHtml(resource.title)}</strong><span>Abrir sin conexión</span></a></li>`).join('');const added=DATA.education_offline.area_resources.filter(resource=>resource.cycle===e.cycle&&resource.area===e.area);const addedBlock=added.length?`<section class="content-block"><h2>Para leer y acompañar</h2><ul class="resource-list">${added.map(resource=>`<li><a class="resource-link" href="${escapeHtml(featuredHref(resource))}" target="_blank" rel="noopener"><strong>${escapeHtml(resource.title)}</strong><span>${escapeHtml(resource.description)} · ${featuredAction(resource)}</span></a></li>`).join('')}</ul></section>`:'';return `<article class="article"><header class="article-head"><p class="breadcrumb">Educación y herramientas para la vida · Educación Primaria · ${escapeHtml(cycleTitle(e.cycle))} · ${escapeHtml(areaTitle(e.area))}</p><h1>${escapeHtml(e.title)}</h1></header><aside class="family-note"><h2>Una orientación para las familias</h2><p>${escapeHtml(e.family_note)}</p></aside><section class="content-block"><h2>Objetivos que orientan la enseñanza</h2><ol class="objectives">${e.objectives.map(objective=>`<li>${escapeHtml(objective.text)}</li>`).join('')}</ol></section><section class="content-block"><h2>Documentos de referencia</h2><ul class="resource-list">${resources}</ul></section>${addedBlock}${evidenceList(e)}</article>`}
function digitalEntry(id){const entry=DATA.digital.find(item=>item.id===id);if(['m0','m1','m2'].includes(entry._module))return moduleOverview(entry._module);const route={...entry,description:entry.opening||'',sections:entry.sections||[]};const module=DATA.route.modules.find(item=>item.id===entry._module);const modulePieces=modulePieceNavigation(module,id);const resources=(entry.resources||[]).map(resource=>({title:resource.title,url:resource.url,publisher:resource.publisher,ecosystem:resource.ecosystem}));const part=entry._module==='m3-tools'?'herramientas':'ciudadania';const body=`${articleSummary(route)}${articleVisual(route,`digital-${id}`)}${longReading(route,`digital-${id}`)}${routeResources(resources,'tecnologia',part,entry.title)}${modulePieces}${moduleNavigation(entry._module)}`;return `<article class="article layered-article"><header class="article-head"><p class="breadcrumb">Nuevas ciudadanías y tecnología · ${escapeHtml(module.title)}</p><h1>${escapeHtml(entry.title)}</h1></header>${body}</article>`}
function onlineEntry(id){const resource=DATA.education_online.find(item=>item.resource_id===id);return `<article class="article"><header class="article-head"><p class="breadcrumb">Educación y herramientas para la vida · Educación Primaria · ${escapeHtml(cycleTitle(resource.cycles[0]))} · Recursos con conexión</p><span class="tag review">Asignación al ciclo en evaluación</span><h1>${escapeHtml(resource.title)}</h1><p class="lead">${escapeHtml(resource.description)}</p></header><section class="content-block"><h2>¿Quién lo publica?</h2><p><strong>${escapeHtml(resource.publisher)}</strong></p><p>${escapeHtml(resource.publisher_context)}</p></section><section class="content-block"><h2>¿Por qué puede servir?</h2><p>${escapeHtml(resource.relevance)}</p><dl class="resource-facts"><div><dt>Nivel y ciclo propuesto</dt><dd>${escapeHtml(resource.level)} · ${escapeHtml(cycleTitle(resource.cycles[0]))}</dd></div><div><dt>Áreas</dt><dd>${resource.areas.map(areaTitle).map(escapeHtml).join(', ')}</dd></div><div><dt>Para abrirlo</dt><dd>Necesita conexión · ${resource.requires_account?'Requiere cuenta':'No requiere cuenta para consultar'} · ${resource.downloadable?'Ofrece descarga':'No registramos una descarga directa'}</dd></div><div><dt>Verificación</dt><dd>${escapeHtml(resource.verified_at)}</dd></div></dl><a class="button" href="${escapeHtml(resource.url)}" target="_blank" rel="noopener">Abrir en Educ.ar ↗</a></section>${evidenceList({source_references:resource.evidence})}</article>`}
const healthSourceCard=source=>`<li class="review-source"><div><strong>${escapeHtml(sourceLabel(source.resource_id))}</strong><span>${escapeHtml(source.publisher)}</span><small>${escapeHtml(source.type||source.ecosystem)}${source.jurisdiction?` · ${escapeHtml(source.jurisdiction)}`:''}</small></div>${source.url?`<a href="${escapeHtml(source.url)}" target="_blank" rel="noopener">Abrir con conexión ↗</a>`:''}</li>`;
function health(){const review=DATA.health_review;const routes=`<section class="grid health-routes">${review.routes.map(route=>`<button class="card accent-mint" data-route="health-route" data-id="${route.id}"><h2>${escapeHtml(route.title)}</h2><p>${escapeHtml(route.description)}</p>${cardArrow()}</button>`).join('')}</section>`;return shell('Inicio',review.title,sectionData('salud').presentation,`${whySection('salud')}${offlineZone(routes,'Textos, mapas y puertas de consulta que funcionan aun sin internet.')}`)}
const healthEvidence=items=>items?.length?`<details class="content-sources"><summary>Fuentes de este bloque</summary><ul>${items.map(item=>`<li><strong>${escapeHtml(sourceLabel(item.source_id))}</strong> · ${escapeHtml(item.locator)}</li>`).join('')}</ul></details>`:'';
const healthSections=route=>(route.sections||[]).map(section=>`<section class="content-block"><h2>${escapeHtml(displayHeading(section.heading))}</h2>${section.paragraphs.map(text=>`<p>${escapeHtml(text)}</p>`).join('')}${healthDiagram(section.diagram)}</section>`).join('');
const healthDiagram=diagram=>diagram?`<figure class="health-diagram"><figcaption><strong>${escapeHtml(diagram.title)}</strong><span>${escapeHtml(diagram.caption)}</span></figcaption><ol>${diagram.steps.map((step,index)=>`<li><span>${index+1}</span><div><strong>${escapeHtml(step.title)}</strong><p>${escapeHtml(step.text)}</p></div></li>`).join('')}</ol></figure>`:'';
const institutionalPart=(sectionId,id)=>{if(sectionId==='derechos'){if(['trabajo-y-carrera','licencias-y-paritarias','reclamos-administrativos','organizacion-colectiva','ley-micaela','ley-ema','ley-yolanda'].includes(id))return 'digesto';if(['violencia-laboral','violencia-laboral-genero','violencia-digital'].includes(id))return 'actuar'}if(sectionId==='tecnologia')return 'ciudadania';return id};
const technologyPublicRoute=route=>{const online=(route.resources||[]).filter(resource=>!route.offline_resources?.some(offline=>offline.source_id&&resource.title.toLowerCase().includes('manual de usuario')));return `<article class="article layered-article"><header class="article-head"><p class="breadcrumb">Nuevas ciudadanías y tecnología · Gestión pública digital</p><h1>${escapeHtml(route.title)}</h1></header>${longReading(route,`tecnologia-${route.id}`)}${primaryAction(route)}${offlineResourcesBlock(route.offline_resources)}${onlineResourcesBlock(online)}${managementNavigation(route.id)}${moduleNavigation('m4-publica')}</article>`};
function institutionalRoute(sectionId,id){const section=sectionData(sectionId);const route=DATA.institutional_experience.sections[sectionId].routes.find(item=>item.id===id);if(sectionId==='tecnologia')return technologyPublicRoute(route);if(sectionId==='derechos')return `<article class="article layered-article legislation-article"><header class="article-head"><p class="breadcrumb">${escapeHtml(section.title)}</p><h1>${escapeHtml(route.title)}</h1></header>${articleSummary(route)}${route.overview_table?sourceTable(route.overview_table):''}${contentMap(route,`${sectionId}-${id}`)}${longReading(route,`${sectionId}-${id}`)}${offlineResourcesBlock(route.offline_resources)}${groupedOnlineResourcesBlock(route.online_resource_groups)}${siblingNavigation(sectionId,id)}</article>`;return `<article class="article layered-article"><header class="article-head"><p class="breadcrumb">${escapeHtml(section.title)}</p><h1>${escapeHtml(route.title)}</h1>${primaryAction(route)}</header>${articleSummary(route)}${articleVisual(route,`${sectionId}-${id}`)}${longReading(route,`${sectionId}-${id}`)}${routeResources(route.resources,sectionId,institutionalPart(sectionId,id),id)}${siblingNavigation(sectionId,id)}</article>`}
const manualAccess=item=>`<li><button class="resource-link manual-preview-link" data-route="manual-page" data-page="${item.page}" data-title="${escapeHtml(item.title)}" data-summary="${escapeHtml(item.summary||'')}"><strong>${escapeHtml(item.title)}</strong><span>Ver ficha del documento · página ${item.page}</span></button></li>`;
function healthRoute(id){const review=DATA.health_review;const route=review.routes.find(item=>item.id===id);const online=[...new Map((route.source_groups||[]).flatMap(group=>group.sources||[]).filter(source=>source.url).map(source=>[source.url,{title:source.title,url:source.url,publisher:source.publisher,ecosystem:source.ecosystem}])).values()];const sibling=`<nav class="sibling-nav" aria-label="Otros recorridos de Salud y bienestar"><h2>También en esta sección</h2><div>${review.routes.map(item=>item.id===id?`<span class="sibling-link active" aria-current="page">${escapeHtml(item.title)}</span>`:`<button class="sibling-link" data-route="health-route" data-id="${item.id}">${escapeHtml(item.title)}</button>`).join('')}</div></nav>`;return `<article class="article health-article layered-article"><header class="article-head"><p class="breadcrumb">Salud y bienestar</p><h1>${escapeHtml(route.title)}</h1></header>${articleSummary(route)}${articleVisual(route,`salud-${id}`)}${longReading(route,`salud-${id}`)}${offlineResourcesBlock(route.offline_resources)}${routeResources(online,'salud',id,route.title)}${sibling}</article>`}
function manualPage(page,title,summary){const source=DATA.health_review.source;return `<article class="article manual-source-page"><header class="article-head"><p class="breadcrumb">Salud y bienestar · Cuidarnos es prevenir</p><h1>${escapeHtml(title)}</h1><p class="lead">${escapeHtml(summary)}</p></header><section class="content-block destination-preview"><h2>Destino de este acceso</h2><p>En el paquete completo, este acceso abre el documento local indicado en la página exacta.</p><dl class="resource-facts"><div><dt>Documento</dt><dd>${escapeHtml(sourceLabel(source.resource_id))}</dd></div><div><dt>Autoría</dt><dd>${escapeHtml(source.author)}</dd></div><div><dt>Ecosistema</dt><dd>${escapeHtml(source.ecosystem)}</dd></div><div><dt>Tipo</dt><dd>${escapeHtml(source.type)}</dd></div><div><dt>Referencia exacta</dt><dd>Página ${escapeHtml(page)} de ${escapeHtml(source.pages)}</dd></div></dl></section></article>`}
const identitySources=(paragraphs,sourceId)=>`<details class="content-sources"><summary>Fuente</summary><p>${escapeHtml(sourceLabel(sourceId))} · párrafos ${escapeHtml(paragraphs[0]?.id||'')}–${escapeHtml(paragraphs.at(-1)?.id||'')}.</p></details>`;
function identity(){
  const data=DATA.identity;
  const documents=DATA.editorial_network.documents;
  const history=documents.find(item=>item.source_id==='R0340');
  const sourceCard=(sourceId,description,title)=>{const document=documents.find(item=>item.source_id===sourceId);return document?`<button class="card" data-route="ate-document" data-id="${sourceId}"><h2>${escapeHtml(title||document.title)}</h2><p>${escapeHtml(description)}</p>${cardArrow()}</button>`:''};
  const storyCard=id=>{const item=data.stories.find(story=>story.id===id);return item?`<button class="card" data-route="identity-story" data-id="${item.id}"><h2>${escapeHtml(item.title)}</h2>${cardArrow()}</button>`:''};
  const groups=[
    {id:'cultura',title:'Cultura',cards:['bienes-culturales','cine-auditorio','casa-espana','sala-cervantes'].map(storyCard).join('')},
    {id:'formacion',title:'Formación',cards:`<button class="card" data-route="training-timeline"><h2>Reseña histórica de Capacitación 1990–2026</h2><p>Más de tres décadas de formación, acceso a tecnologías y construcción de derechos.</p>${cardArrow()}</button>${sourceCard('R0377','Oferta de cursos y talleres, destinatarios, modalidades, becas, avales y puntaje.')}`},
    {id:'accion-social',title:'Acción social',cards:`${sourceCard('R0336','Centro de Salud Integral, prevención y cuidado de afiliadas, afiliados y familias.')}${sourceCard('R0211','Una política sostenida para acompañar el comienzo de cada ciclo lectivo.','Campaña escolar')}${['vivienda','predio','hotel','residencias','ate-social'].map(storyCard).join('')}`},
  ];
  const historyCard=history?`<button class="card identity-history-card" data-route="ate-history"><h2>${escapeHtml(history.title)}</h2><p>Un recorrido cronológico por la organización, las luchas, los derechos y las obras construidas en la provincia.</p>${cardArrow()}</button>`:'';
  const grouped=groups.map(group=>`<section class="identity-group" id="identidad-${group.id}"><header class="zone-head"><h2>${group.title}</h2></header><div class="grid identity-grid">${group.cards}</div></section>`).join('');
  return shell('Inicio',data.title,sectionData('identidad').presentation,`${whySection('identidad')}<section class="identity-map"><div class="grid identity-grid" id="identidad-historia">${historyCard}</div>${grouped}</section>`)
}
function legislation(){const section=sectionData('derechos');const routes=DATA.institutional_experience.sections.derechos.routes;const routeButton=route=>`<button class="card" data-route="institutional-route" data-section="derechos" data-id="${route.id}"><h2>${escapeHtml(route.title)}</h2><p>${escapeHtml(route.description)}</p>${cardArrow()}</button>`;return shell('Inicio',section.title,section.presentation,`${whySection('derechos')}<section class="legislation-entry"><header class="zone-head"><div><h2>Conocer, ejercer y defender derechos</h2><p>Los contenidos reúnen normas laborales, herramientas de organización, marcos frente a las violencias y una perspectiva de Derechos Humanos, memoria y comunidad.</p></div><a class="digesto-link" href="https://documentos.atesantafe.com.ar/digesto" target="_blank" rel="noopener">Abrir Digesto <span aria-hidden="true">↗</span></a></header><div class="grid legislation-grid">${routes.map(routeButton).join('')}</div></section>`)}
const identityArticleNav=active=>`<nav class="sibling-nav" aria-label="Otros recorridos de Nuestra identidad y nuestra obra"><h2>También en esta sección</h2><div>${active==='historia'?`<span class="sibling-link active" aria-current="page">Historia de ATE Santa Fe</span>`:`<button class="sibling-link" data-route="ate-history">Historia de ATE Santa Fe</button>`}${['cultura','formacion','accion-social'].map(target=>active===target?`<span class="sibling-link active" aria-current="page">${target==='cultura'?'Cultura':target==='formacion'?'Formación':'Acción social'}</span>`:`<button class="sibling-link" data-route="institutional" data-section="identidad" data-identity-target="${target}">${target==='cultura'?'Cultura':target==='formacion'?'Formación':'Acción social'}</button>`).join('')}</div></nav>`;
const identitySequence=[
  {key:'historia',title:'Historia de ATE Santa Fe',route:'ate-history'},
  {key:'bienes-culturales',title:'Bienes culturales',route:'identity-story',id:'bienes-culturales'},
  {key:'cine-auditorio',title:'Cine Auditorio ATE',route:'identity-story',id:'cine-auditorio'},
  {key:'casa-espana',title:'ATE Casa España',route:'identity-story',id:'casa-espana'},
  {key:'sala-cervantes',title:'Sala Cervantes',route:'identity-story',id:'sala-cervantes'},
  {key:'historia-capacitacion',title:'Reseña histórica de Capacitación 1990–2026',route:'training-timeline'},
  {key:'oferta-capacitacion',title:'Oferta de ATE Capacitaciones',route:'ate-document',id:'R0377'},
  {key:'centro-salud',title:'Centro de Salud Integral',route:'ate-document',id:'R0336'},
  {key:'campana-escolar',title:'Campaña escolar',route:'ate-document',id:'R0211'},
  {key:'vivienda',title:'Vivienda y refacción',route:'identity-story',id:'vivienda'},
  {key:'predio',title:'Predio UNL–ATE',route:'identity-story',id:'predio'},
  {key:'hotel',title:'Hotel Colonia de vacaciones UNL ATE',route:'identity-story',id:'hotel'},
  {key:'residencias',title:'Residencias estudiantiles y Becas Germán Abdala',route:'identity-story',id:'residencias'},
  {key:'ate-social',title:'ATE Mutual y ATE Social',route:'identity-story',id:'ate-social'},
];
const identityContinue=()=>'';
const identityGroupNavigation=(group,active)=>{const keys=group==='cultura'?['bienes-culturales','cine-auditorio','casa-espana','sala-cervantes']:group==='formacion'?['historia-capacitacion','oferta-capacitacion']:['centro-salud','campana-escolar','vivienda','predio','hotel','residencias','ate-social'];return `<nav class="sibling-nav" aria-label="Otros contenidos de ${group}"><h2>También en ${group==='cultura'?'Cultura':group==='formacion'?'Formación':'Acción social'}</h2><div>${identitySequence.filter(item=>keys.includes(item.key)).map(item=>item.key===active?`<span class="sibling-link active" aria-current="page">${escapeHtml(item.title)}</span>`:`<button class="sibling-link" data-route="${item.route}" ${item.id?`data-id="${item.id}"`:''}>${escapeHtml(item.title)}</button>`).join('')}</div></nav>`};
const managementNavigation=active=>`<nav class="sibling-nav"><h2>También en este módulo</h2><div>${DATA.institutional_experience.sections.tecnologia.routes.map(item=>item.id===active?`<span class="sibling-link active" aria-current="page">${escapeHtml(item.title)}</span>`:`<button class="sibling-link" data-route="institutional-route" data-section="tecnologia" data-id="${item.id}">${escapeHtml(item.title)}</button>`).join('')}</div></nav>`;
const quizBlock=quiz=>quiz.length?`<section class="self-check"><h2>Probá lo que aprendiste</h2>${quiz.map((item,i)=>`<fieldset><legend>${escapeHtml(item.question)}</legend>${item.options.map((option,j)=>`<label><input type="radio" name="quiz-${i}-${escapeHtml(item.id||'unit')}" value="${j}">${escapeHtml(option)}</label>`).join('')}<details><summary>Ver respuesta y explicación</summary><p><strong>${escapeHtml(item.answer)}</strong></p><p>${escapeHtml(item.explanation)}</p></details></fieldset>`).join('')}</section>`:'';
const historyChronology=chronology=>{
  if(!chronology?.events?.length)return '';
  const events=chronology.events;
  const item=(event,index)=>{
    const date=`<span class="chronology-year">${escapeHtml(event.years)}</span>`;
    const title=`<span class="chronology-event-label">${escapeHtml(event.title)}</span>`;
    const excerpt=`<p class="chronology-excerpt">${escapeHtml(event.description)}</p>`;
    const above=index%2===1;
    return `<li class="chronology-event chronology-tone-${index%5}${above?' is-above':' is-below'}"><div class="chronology-upper">${above?`${date}${title}`:excerpt}</div><span class="chronology-axis" aria-hidden="true"></span><div class="chronology-lower">${above?excerpt:`${title}${date}`}</div></li>`;
  };
  return `<section class="history-chronology" aria-label="Línea de tiempo de ATE"><header class="chronology-heading"><h2>Una construcción colectiva de lucha, derechos y solidaridad</h2><p>1925–2026 · Más de un siglo de organización, lucha y construcción colectiva.</p></header><div class="chronology-window"><ol class="chronology-track" aria-label="Hitos en orden cronológico" tabindex="0">${events.map(item).join('')}</ol></div><nav class="chronology-controls" aria-label="Desplazamiento de la cronología"><button type="button" class="chronology-nav chronology-prev" data-timeline-move="-1" aria-label="Hitos anteriores">←</button><input class="chronology-slider" type="range" min="0" max="1000" value="0" aria-label="Desplazar la línea de tiempo" aria-valuetext="Primeros hitos"><button type="button" class="chronology-nav chronology-next" data-timeline-move="1" aria-label="Hitos siguientes">→</button></nav></section>`;
};
const identityPart=family=>({cultura:'cultura',habitat:'viviendas',encuentro:'bienes-obras',turismo:'bienes-obras',servicios:'bienes-obras',educacion:'formacion'}[family]||'memoria');
const formatStat=value=>Number(value).toLocaleString('es-AR');
const healthStatistics=stats=>{if(!stats)return '';const rows=stats.vaccination||[];const maxPatients=Math.max(...rows.map(row=>row.patients));const maxDoses=Math.max(...rows.map(row=>row.doses));const preventive=stats.preventive_day;return `<section class="health-statistics" aria-labelledby="health-statistics-title"><header><p class="eyebrow">Datos informados a ${escapeHtml(stats.reported_cutoff)}</p><h2 id="health-statistics-title">Prevención y vacunación en cifras</h2><p>Los datos permiten dimensionar dos líneas sostenidas por el Centro de Salud Integral. Pacientes atendidos y dosis aplicadas son medidas diferentes.</p></header><div class="health-stat-chart" role="img" aria-label="Pacientes atendidos y dosis aplicadas entre 2023 y septiembre de 2026">${rows.map(row=>`<div class="health-stat-year"><strong>${row.year}</strong><div><span>Pacientes · ${formatStat(row.patients)}</span><i class="patients" style="width:${Math.round(row.patients/maxPatients*100)}%"></i></div><div><span>Dosis · ${formatStat(row.doses)}</span><i class="doses" style="width:${Math.round(row.doses/maxDoses*100)}%"></i></div></div>`).join('')}</div><p class="health-stat-total"><strong>Total 2023–2026:</strong> ${formatStat(stats.vaccination_totals.patients)} pacientes atendidos y ${formatStat(stats.vaccination_totals.doses)} dosis aplicadas.</p><div class="preventive-stat"><div><strong>${formatStat(preventive.completed_attendances)}</strong><span>atenciones médicas completadas en el programa Día Preventivo</span></div><dl><div><dt>Personas únicas</dt><dd>${formatStat(preventive.unique_people)}</dd></div><div><dt>Adultos</dt><dd>${formatStat(preventive.adults)}</dd></div><div><dt>Pediátricos</dt><dd>${formatStat(preventive.pediatric)}</dd></div></dl><p>${escapeHtml(preventive.note)}</p></div></section>`};
function ateDocument(id){const document=DATA.editorial_network.documents.find(item=>item.source_id===id);const route={...document,sections:document.sections||[]};const active=id==='R0377'?'formacion':'accion-social';const key={R0377:'oferta-capacitacion',R0336:'centro-salud',R0211:'campana-escolar'}[id];const displayTitle=id==='R0211'?'Una política sostenida de acompañamiento escolar':document.title;return `<article class="article layered-article"><header class="article-head"><p class="breadcrumb">Nuestra identidad y nuestra obra</p><h1>${escapeHtml(displayTitle)}</h1></header>${articleSummary(route)}${id==='R0377'?contentMap(route,`ate-document-${id}`):articleVisual(route,`ate-document-${id}`)}${id==='R0336'?healthStatistics(DATA.health_review.statistics):''}${longReading(route,`ate-document-${id}`)}${routeResources([],'identidad','memoria',displayTitle)}${identityGroupNavigation(active,key)}${identityArticleNav(active)}</article>`}
function ateHistory(){const document=DATA.editorial_network.documents.find(item=>item.source_id==='R0340');const route={...document};return `<article class="article history-article"><header class="article-head"><p class="breadcrumb">Nuestra identidad y nuestra obra</p><h1>${escapeHtml(document.title)}</h1></header>${articleSummary(route)}${contentMap(route,'historia-capitulo')}${historyChronology(document.chronology)}${longReading(route,'historia-capitulo')}${identityArticleNav('historia')}</article>`}
function identityStory(id){const item=DATA.identity.stories.find(x=>x.id===id);const sections=(item.sections||[]).map(section=>({...section,heading:section.heading||section.title}));const route={...item,sections};const active=item.family==='cultura'?'cultura':item.family==='educacion'?'formacion':'accion-social';const withMap=['bienes-culturales','cine-auditorio','casa-espana','residencias','ate-social'].includes(id);const preface=(item.preface_paragraphs||[]).map(p=>`<p>${escapeHtml(p)}</p>`).join('');const resources=id==='residencias'?onlineResourcesBlock(route.online_resources||[]):id==='ate-social'?'':routeResources([],'identidad',identityPart(item.family),item.title);return `<article class="article layered-article"><header class="article-head"><p class="breadcrumb">Nuestra identidad y nuestra obra</p><h1>${escapeHtml(item.title)}</h1></header>${articleSummary(route)}${withMap?contentMap(route,`identidad-${id}`):''}${preface}${longReading(route,`identidad-${id}`)}${resources}${identityGroupNavigation(active,id)}${identityArticleNav(active)}</article>`}
function trainingTimeline(){const t=DATA.identity.timeline;const sections=t.eras.map(era=>({heading:era.years?`${era.years} · ${era.short_title}`:era.short_title,blocks:era.items.map(item=>({kind:/^Heading/.test(item.style||'')?'heading':'paragraph',text:item.text}))}));const route={...t,sections};return `<article class="article timeline-page"><header class="article-head"><p class="breadcrumb">Nuestra identidad y nuestra obra · Formación</p><h1>${escapeHtml(t.title)}</h1></header>${articleSummary(route)}${contentMap(route,'historia-formacion')}${longReading(route,'historia-formacion')}${onlineResourcesBlock(t.online_resources||[])}${identityGroupNavigation('formacion','historia-capacitacion')}${identityArticleNav('formacion')}</article>`}
function institutionalPage(id){return id==='identidad'?identity():id==='derechos'?legislation():sectionLanding(id)}
function soon(title){return shell('Inicio',title,'Esta sección forma parte del proyecto y se incorporará en una próxima etapa.',`<div class="empty"><span class="tag soon">Próximamente</span><h2>Estamos preparando este espacio</h2><p>Ya podés recorrer las secciones que tienen contenidos en revisión.</p><button class="button" data-route="home">Volver al inicio</button></div>`)}
let lastReadingIndex=-1;
function setReadingRailCollapsed(collapsed){
  readingPosition.classList.toggle('collapsed',collapsed);
  readingIndex.hidden=collapsed;
  readingIndexToggle.setAttribute('aria-expanded',String(!collapsed));
  readingIndexToggle.firstChild.textContent=collapsed?'Índice ':'Ocultar índice ';
  main.classList.toggle('has-reading-rail',!collapsed&&!readingPosition.hidden);
  backToTop.classList.toggle('index-open',!collapsed&&!readingPosition.hidden);
}
function updateReadingPosition(){
  readingFrame=0;
  if(readingPosition.hidden||!readingTargets.length)return;
  const marker=window.innerHeight*.28;
  let current=0;
  for(let index=0;index<readingTargets.length;index++){
    if(readingTargets[index].element.getBoundingClientRect().top<=marker)current=index;
    else break;
  }
  readingCurrentPart.textContent=readingTargets[current].title;
  if(current===lastReadingIndex)return;
  lastReadingIndex=current;
  readingIndex.querySelectorAll('button').forEach((button,index)=>{
    button.classList.toggle('active',index===current);
    if(index===current)button.setAttribute('aria-current','location');
    else button.removeAttribute('aria-current');
  });
  const active=readingIndex.children[current];
  if(active&&!readingIndex.hidden){
    readingIndex.scrollTop=Math.max(0,active.offsetTop-readingIndex.offsetTop-readingIndex.clientHeight/2);
  }
}
function scheduleReadingPosition(){
  if(!readingFrame)readingFrame=requestAnimationFrame(updateReadingPosition);
}
function setupReadingPosition(){
  const map=main.querySelector('.content-map');
  readingTargets=map?[...map.querySelectorAll('[data-reading-target]')].map(button=>{
    const element=document.getElementById(button.dataset.readingTarget);
    const title=button.querySelector('.map-item-title')?.firstChild?.textContent.trim()||element?.querySelector('h2')?.textContent.trim()||'';
    return {element,title};
  }).filter(item=>item.element&&item.title):[];
  const hasIndex=Boolean(main.querySelector('article')&&readingTargets.length>=2);
  readingPosition.hidden=!hasIndex;
  readingArticleTitle.textContent=main.querySelector('.article-head h1')?.textContent.trim()||'';
  readingIndex.replaceChildren(...(hasIndex?readingTargets:[]).map(item=>{
    const button=document.createElement('button');
    button.type='button';
    button.dataset.readingTarget=item.element.id;
    button.textContent=item.title;
    return button;
  }));
  lastReadingIndex=-1;
  if(hasIndex){
    setReadingRailCollapsed(window.innerWidth<1180);
    scheduleReadingPosition();
  }else{
    main.classList.remove('has-reading-rail');
    backToTop.classList.remove('index-open');
  }
}
function updateChronologyControls(track){
  if(!track?.children.length)return;
  const itemWidth=track.children[0].getBoundingClientRect().width||220;
  const first=Math.min(track.children.length,Math.floor(track.scrollLeft/itemWidth)+1);
  const last=Math.min(track.children.length,Math.ceil((track.scrollLeft+track.clientWidth-2)/itemWidth));
  const chronology=track.closest('.history-chronology');
  const slider=chronology.querySelector('.chronology-slider');
  const maxScroll=Math.max(0,track.scrollWidth-track.clientWidth);
  const progress=maxScroll?track.scrollLeft/maxScroll:0;
  slider.value=String(Math.round(progress*1000));
  slider.style.setProperty('--chronology-progress',`${progress*100}%`);
  slider.setAttribute('aria-valuetext',`Hitos ${first} a ${last} de ${track.children.length}`);
  slider.disabled=!maxScroll;
  chronology.querySelector('.chronology-prev').disabled=track.scrollLeft<=1;
  chronology.querySelector('.chronology-next').disabled=track.scrollLeft+track.clientWidth>=track.scrollWidth-1;
}
function render(route,params={},push=true){
  if(push&&state.route)state.history.push({route:state.route,params:state.params});
  state.route=route;state.params=params;
  const views={home:()=>home(),search:()=>searchPage(params.query),updates:()=>window.ATE_PERSONAL.page('updates'),favorites:()=>window.ATE_PERSONAL.page('favorites'),profile:()=>window.ATE_PERSONAL.page('profile'),institutional:()=>institutionalPage(params.section),'institutional-route':()=>institutionalRoute(params.section,params.id),digital:()=>digital(),module:()=>modulePage(params.id),education:()=>education(),primary:()=>primary(),cycle:()=>cyclePage(params.cycle),'education-entry':()=>eduEntry(params.id),'online-entry':()=>onlineEntry(params.id),health:()=>health(),'health-route':()=>healthRoute(params.id),'manual-page':()=>manualPage(params.page,params.title,params.summary),'digital-entry':()=>digitalEntry(params.id),'identity-story':()=>identityStory(params.id),'training-timeline':()=>trainingTimeline(),'ate-document':()=>ateDocument(params.id),'ate-history':()=>ateHistory(),soon:()=>soon(params.title)};
  main.innerHTML=(views[route]||views.home)();
  if(route!=='home')main.insertAdjacentHTML('afterbegin','<button class="article-back" type="button" data-action="back">← Volver</button>');
  setupReadingPosition();
  window.ATE_PERSONAL.decorate(main,state);
  const chronologyTrack=main.querySelector('.chronology-track');
  if(chronologyTrack)requestAnimationFrame(()=>updateChronologyControls(chronologyTrack));
  const activeSection=route==='digital'||route==='module'||route==='digital-entry'?'tecnologia':route==='health'||route==='health-route'||route==='manual-page'?'salud':route==='education'||route==='primary'||route==='cycle'||route==='education-entry'||route==='online-entry'?'educacion':route==='ate-document'||route==='ate-history'||route==='identity-story'||route==='training-timeline'?'identidad':params.section||null;
  main.dataset.theme=activeSection||'home';
  readingPosition.dataset.theme=activeSection||'home';
  document.querySelectorAll('[data-nav-section]').forEach(button=>button.classList.toggle('active',button.dataset.navSection===activeSection));
  document.querySelectorAll('[data-nav-personal]').forEach(button=>button.classList.toggle('active',button.dataset.navPersonal===route));
  document.querySelectorAll('.bottom-nav button').forEach(b=>b.classList.toggle('active',b.dataset.route===route||(route==='primary'||route==='cycle'||route==='education-entry'||route==='online-entry')&&b.dataset.route==='education'||(route==='module'||route==='digital-entry')&&b.dataset.route==='digital'));
  window.scrollTo(0,0);main.focus({preventScroll:true});
  if(route==='digital'&&!welcomeSeenThisSession&&welcomeDialog?.showModal){
    welcomeSeenThisSession=true;
    try{if(localStorage.getItem('ate-notebook-welcome-dismissed')!=='1')welcomeDialog.showModal()}catch{welcomeDialog.showModal()}
  }
}
document.addEventListener('click',e=>{const el=e.target.closest('[data-route]');if(!el)return;const identityTarget=el.dataset.identityTarget;render(el.dataset.route,{id:el.dataset.id,module:el.dataset.module,cycle:el.dataset.cycle,title:el.dataset.title,summary:el.dataset.summary,page:el.dataset.page,section:el.dataset.section,part:el.dataset.part});if(identityTarget)requestAnimationFrame(()=>document.getElementById(`identidad-${identityTarget}`)?.scrollIntoView({behavior:'smooth',block:'start'}))});
document.addEventListener('click',event=>{
  const toggle=event.target.closest('[data-favorite-toggle]');
  if(toggle){
    const target=window.ATE_PERSONAL.reference(state.route,state.params,toggle.dataset.favoriteAnchor);
    const saved=window.ATE_PERSONAL.toggle(target,toggle.dataset.favoriteTitle,toggle.dataset.favoriteLocation);
    main.querySelectorAll('[data-favorite-toggle]').forEach(button=>{
      if(button.dataset.favoriteToggle!==toggle.dataset.favoriteToggle)return;
      button.setAttribute('aria-pressed',String(saved));
      button.setAttribute('aria-label',`${saved?'Quitar de':'Agregar a'} favoritos: ${button.dataset.favoriteTitle}`);
      button.textContent=saved?'★':'☆';
    });
    return;
  }
  const remove=event.target.closest('[data-favorite-remove]');
  if(remove){const item=window.ATE_PERSONAL.find(remove.dataset.favoriteRemove);if(item)window.ATE_PERSONAL.toggle(item.target,item.title,item.location);render('favorites',{},false);return}
  const open=event.target.closest('[data-favorite-open]');
  if(open){const item=window.ATE_PERSONAL.find(open.dataset.favoriteOpen);if(!item)return;render(item.target.route,item.target.params);if(item.target.anchor)requestAnimationFrame(()=>document.getElementById(item.target.anchor)?.scrollIntoView({block:'start'}))}
});
searchForm.addEventListener('submit',event=>{
  event.preventDefault();
  const query=searchInput.value.trim();
  searchInput.setCustomValidity([...query].length<3?'Escribí al menos tres caracteres para buscar.':'');
  if(!searchInput.reportValidity())return;
  if(!searchEntries)searchEntries=window.ATE_SEARCH.buildEntries(DATA);
  render('search',{query});
});
searchInput.addEventListener('input',()=>searchInput.setCustomValidity(''));
document.addEventListener('click',event=>{
  const trigger=event.target.closest('[data-search-result]');
  if(!trigger)return;
  const result=searchResults[Number(trigger.dataset.searchResult)];
  if(!result)return;
  render(result.route,result.params);
  if(result.anchor)requestAnimationFrame(()=>document.getElementById(result.anchor)?.scrollIntoView({behavior:'smooth',block:'start'}));
});
document.addEventListener('click',e=>{const action=e.target.closest('[data-action="back"]');if(action)back.click()});
document.addEventListener('click',e=>{const term=e.target.closest('[data-ui-help]');document.querySelectorAll('[data-ui-help]').forEach(button=>{if(button!==term){button.setAttribute('aria-expanded','false');button.setAttribute('data-ui-dismissed','true')}});if(term){term.removeAttribute('data-ui-dismissed');term.setAttribute('aria-expanded',term.getAttribute('aria-expanded')==='true'?'false':'true')}});
document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelectorAll('[data-ui-help]').forEach(button=>{button.setAttribute('aria-expanded','false');button.setAttribute('data-ui-dismissed','true')})});
document.addEventListener('focusin',e=>{const term=e.target.closest('[data-ui-help]');if(term)term.removeAttribute('data-ui-dismissed')});
document.addEventListener('pointerover',e=>{const term=e.target.closest('[data-ui-help]');if(term)term.removeAttribute('data-ui-dismissed')});
document.addEventListener('click',e=>{const trigger=e.target.closest('[data-reading-target]');if(!trigger)return;const routeId=trigger.dataset.readingRoute;if(routeId&&!(state.route==='institutional-route'&&state.params.section==='derechos'&&state.params.id===routeId)){render('institutional-route',{section:'derechos',id:routeId})}requestAnimationFrame(()=>document.getElementById(trigger.dataset.readingTarget)?.scrollIntoView({behavior:'smooth',block:'start'}))});
readingIndexToggle.addEventListener('click',()=>setReadingRailCollapsed(!readingPosition.classList.contains('collapsed')));
readingIndex.addEventListener('click',event=>{
  if(event.target.closest('[data-reading-target]')&&window.innerWidth<1180)setReadingRailCollapsed(true);
});
document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&!readingPosition.hidden&&!readingPosition.classList.contains('collapsed')){
    setReadingRailCollapsed(true);
    readingIndexToggle.focus({preventScroll:true});
  }
});
window.addEventListener('scroll',scheduleReadingPosition,{passive:true});
window.addEventListener('resize',scheduleReadingPosition);
document.addEventListener('click',e=>{const filter=e.target.closest('[data-identity-filter]');if(filter){document.querySelectorAll('[data-identity-filter]').forEach(x=>x.classList.toggle('active',x===filter));document.querySelectorAll('.identity-grid [data-family]').forEach(card=>card.hidden=filter.dataset.identityFilter!=='all'&&card.dataset.family!==filter.dataset.identityFilter)}const era=e.target.closest('[data-era]');if(era){document.querySelectorAll('[data-era]').forEach(x=>x.classList.toggle('active',x===era));document.querySelectorAll('[data-era-panel]').forEach(x=>x.classList.toggle('active',x.dataset.eraPanel===era.dataset.era))}});
back.addEventListener('click',()=>{const prev=state.history.pop();if(prev){state.route=prev.route;state.params=prev.params;render(prev.route,prev.params,false)}else render('home',{},false)});
const closeWelcome=()=>{if(welcomeDismiss.checked){try{localStorage.setItem('ate-notebook-welcome-dismissed','1')}catch{}}welcomeDialog.close()};
document.querySelector('#welcome-later').addEventListener('click',closeWelcome);
document.querySelector('#welcome-profile')?.addEventListener('click',()=>{closeWelcome();render('profile')});
document.querySelector('#welcome-open').addEventListener('click',()=>{closeWelcome();render('module',{id:'m0'})});
welcomeDialog.addEventListener('close',()=>{welcomeSeenThisSession=true});
backToTop.addEventListener('click',()=>window.scrollTo({top:0,behavior:'smooth'}));
window.addEventListener('scroll',()=>backToTop.classList.toggle('visible',window.scrollY>500),{passive:true});
const reviewHash=location.hash.match(/^#review\/derechos\/([a-z0-9-]+)\/(\d+)$/);
const reviewRoute=reviewHash&&DATA.institutional_experience.sections.derechos.routes.find(item=>item.id===reviewHash[1]);
if(reviewRoute&&Number(reviewHash[2])<reviewRoute.sections.length){render('institutional-route',{section:'derechos',id:reviewRoute.id},false);requestAnimationFrame(()=>document.getElementById(routeAnchor(`derechos-${reviewRoute.id}`,Number(reviewHash[2])))?.scrollIntoView({block:'start'}))}else render('home',{},false);

document.addEventListener('click',event=>{
  const move=event.target.closest('[data-timeline-move]');
  if(move){
    const track=move.closest('.history-chronology').querySelector('.chronology-track');
    const itemWidth=track.children[0]?.getBoundingClientRect().width||220;
    const visible=Math.max(1,Math.floor(track.clientWidth/itemWidth));
    const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    track.scrollBy({left:Number(move.dataset.timelineMove)*visible*itemWidth,behavior:reducedMotion?'instant':'smooth'});
    return;
  }
});
document.addEventListener('scroll',event=>{
  const track=event.target;
  if(!track.classList?.contains('chronology-track'))return;
  updateChronologyControls(track);
},true);
document.addEventListener('input',event=>{
  const slider=event.target.closest('.chronology-slider');
  if(!slider)return;
  const track=slider.closest('.history-chronology').querySelector('.chronology-track');
  const maxScroll=Math.max(0,track.scrollWidth-track.clientWidth);
  track.scrollTo({left:Number(slider.value)/1000*maxScroll,behavior:'instant'});
});
window.addEventListener('resize',()=>updateChronologyControls(main.querySelector('.chronology-track')));
