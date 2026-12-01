export const STORAGE_KEY = 'metabolic-web.destinations.v1';
const HASH = /^[a-f0-9]{64}$/;
const CUSTOM = /^C([1-9][0-9]*)$/;
const CONTROL = /[\u0000-\u001f\u007f-\u009f]/u;
const OWN = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const textOrder = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const requireValue = (condition, message) => { if (!condition) throw new Error(message); };
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const string = value => typeof value === 'string' && value.length > 0 && !CONTROL.test(value);
const encodePart = value => encodeURIComponent(value).replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());

export function normalizeText(value) { return String(value).normalize('NFKC').toLowerCase(); }
export function queryTokens(value) { return [...new Set(normalizeText(value).split(/\s+/u).filter(Boolean))]; }

function safeComponent(value) {
  if (value === '.' || value === '..' || CONTROL.test(value) || value.includes('\\')) return false;
  return true;
}

export function encodedDOI(doi) {
  if (typeof doi !== 'string' || !/^10\.[0-9]+\/[^\s]+$/u.test(doi) || CONTROL.test(doi)) return null;
  const segments = doi.split('/');
  if (segments.some(part => !safeComponent(part))) return null;
  return segments.map(encodePart).join('/');
}

export function validateCustomBase(input) {
  requireValue(typeof input === 'string' && !CONTROL.test(input), 'Use an HTTP or HTTPS URL without control characters.');
  const raw = input.trim();
  requireValue(/^https?:\/\//i.test(raw) && !raw.includes('\\') && !raw.includes('?') && !raw.includes('#'), 'Use an HTTP or HTTPS URL without a query or fragment.');
  const rawPath = raw.replace(/^https?:\/\/[^/]+/i, '').replace(/\/+$/, '');
  for (const segment of rawPath.split('/').slice(1)) {
    requireValue(segment.length > 0, 'Remove ambiguous empty path components.');
    let decoded = segment;
    for (let i = 0; i < 4; i++) {
      requireValue(safeComponent(decoded) && !decoded.includes('/') && !/\s/u.test(decoded), 'Remove unsafe path components.');
      if (!decoded.includes('%')) break;
      let next;
      try { next = decodeURIComponent(decoded); } catch { throw new Error('Use valid URL path encoding.'); }
      if (next === decoded) break;
      decoded = next;
    }
    requireValue(safeComponent(decoded) && !decoded.includes('/') && !decoded.includes('%') && !/\s/u.test(decoded), 'Remove unsafe path components.');
  }
  let url;
  try { url = new URL(raw); } catch { throw new Error('Enter a complete HTTP or HTTPS URL.'); }
  requireValue(['http:', 'https:'].includes(url.protocol) && Boolean(url.hostname) && !url.username && !url.password && !url.search && !url.hash, 'Use a URL with a hostname and no credentials, query or fragment.');
  return url.href.replace(/\/+$/, '');
}

export function officialURL(input) {
  if (typeof input !== 'string' || CONTROL.test(input) || input.includes('\\') || !/^https?:\/\//i.test(input)) return null;
  try {
    const url = new URL(input);
    return url.hostname && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}

export function githubURL(path, type) {
  if (!string(path) || !['file', 'directory'].includes(type) || path.startsWith('/') || path.includes('\\')) return null;
  const parts = path.split('/');
  if (parts.some(part => !part || !safeComponent(part))) return null;
  return 'https://github.com/choppyair/metabolicindex/' + (type === 'file' ? 'blob' : 'tree') + '/main/' + parts.map(encodePart).join('/');
}

export function defaultSettings() {
  return {version: 1, next_custom_id: 1, order: ['D', 'I'], destinations: {D: {enabled: true}, I: {enabled: false}}};
}

export function recoverSettings(input) {
  if (!object(input) || input.version !== 1) return defaultSettings();
  const sources = object(input.destinations) ? input.destinations : {};
  const result = defaultSettings();
  for (const id of ['D', 'I']) {
    if (object(sources[id]) && typeof sources[id].enabled === 'boolean') result.destinations[id].enabled = sources[id].enabled;
  }
  let largest = 0;
  for (const [id, value] of Object.entries(sources)) {
    const match = CUSTOM.exec(id);
    if (!match || !Number.isSafeInteger(Number(match[1])) || !object(value)) continue;
    try {
      const base = validateCustomBase(value.base_url);
      if (typeof value.enabled !== 'boolean' || (value.name !== undefined && (typeof value.name !== 'string' || CONTROL.test(value.name)))) continue;
      result.destinations[id] = {enabled: value.enabled, base_url: base, name: value.name || ''};
      largest = Math.max(largest, Number(match[1]));
    } catch { /* Invalid entries do not discard valid preferences. */ }
  }
  const previous = Number.isSafeInteger(input.next_custom_id) && input.next_custom_id > 0 ? input.next_custom_id : 1;
  result.next_custom_id = Math.max(previous, largest + 1);
  const seen = new Set();
  result.order = (Array.isArray(input.order) ? input.order : []).filter(id => typeof id === 'string' && OWN(result.destinations, id) && !seen.has(id) && seen.add(id));
  for (const id of Object.keys(result.destinations)) if (!seen.has(id)) { result.order.push(id); seen.add(id); }
  return result;
}

export function parseStoredSettings(raw) {
  try { return recoverSettings(JSON.parse(raw)); } catch { return defaultSettings(); }
}

export function addDestination(settings, base, name = '') {
  const next = recoverSettings(settings);
  requireValue(typeof name === 'string' && !CONTROL.test(name), 'Use a name without control characters.');
  requireValue(Number.isSafeInteger(next.next_custom_id), 'The browser cannot allocate another destination label. Reset destinations to start numbering again.');
  const id = 'C' + next.next_custom_id;
  next.destinations[id] = {enabled: true, name: name.trim(), base_url: validateCustomBase(base)};
  next.order.push(id);
  next.next_custom_id++;
  return next;
}

export function editDestination(settings, id, base, name = '') {
  const next = recoverSettings(settings);
  requireValue(CUSTOM.test(id) && OWN(next.destinations, id), 'Choose an existing custom destination.');
  requireValue(typeof name === 'string' && !CONTROL.test(name), 'Use a name without control characters.');
  next.destinations[id] = {...next.destinations[id], base_url: validateCustomBase(base), name: name.trim()};
  return next;
}

export function deleteDestination(settings, id) {
  const next = recoverSettings(settings);
  if (CUSTOM.test(id)) { delete next.destinations[id]; next.order = next.order.filter(item => item !== id); }
  return next;
}

export function moveDestination(settings, id, position) {
  const next = recoverSettings(settings);
  const old = next.order.indexOf(id);
  if (old < 0 || !Number.isInteger(position)) return next;
  next.order.splice(old, 1);
  next.order.splice(Math.max(0, Math.min(position, next.order.length)), 0, id);
  return next;
}

export function destinationLinks(record, settings) {
  const encoded = encodedDOI(record.doi);
  const links = [];
  for (const id of settings.order) {
    const destination = settings.destinations[id];
    if (!destination?.enabled) continue;
    let href = null, label = id, name;
    if (id === 'D') {
      if (record.doi) {
        href = encoded ? 'https://doi.org/' + encoded : officialURL(record.official_url);
        name = 'Canonical DOI source';
      } else {
        href = officialURL(record.official_url) || (/^[0-9]+$/.test(record.pmid || '') ? 'https://pubmed.ncbi.nlm.nih.gov/' + record.pmid + '/' : null);
        label = 'S'; name = 'Official source';
      }
    } else if (id === 'I') {
      if (record.availability === 'held') href = githubURL(record.github_path, record.github_path_type);
      name = 'GitHub index';
    } else if (CUSTOM.test(id) && encoded) {
      try { href = validateCustomBase(destination.base_url) + '/' + encoded; } catch { /* An unusable destination is inapplicable. */ }
      name = destination.name || 'Custom destination ' + id.slice(1);
    }
    if (href) links.push({id, label, name, href});
  }
  return links;
}

export function buildSearchIndex(records, dictionary) {
  return records.map(record => {
    const basic = [record.title, ...(record.authors || []), record.doi, record.pmid, record.isbn, record.description, record.kind].filter(value => value !== undefined).join('\n');
    const all = [], confirmed = [], allTags = new Set(), confirmedTags = new Set();
    for (const [index, status] of record.classifications) {
      const tag = dictionary[index], words = tag.group + '\n' + tag.label;
      all.push(words); allTags.add(tag.id);
      if (status === 1) { confirmed.push(words); confirmedTags.add(tag.id); }
    }
    return {record, text: normalizeText(basic + '\n' + all.join('\n')), confirmedText: normalizeText(basic + '\n' + confirmed.join('\n')), allTags, confirmedTags, title: normalizeText(record.title), identifier: normalizeText(record.doi || record.pmid || record.isbn || record.id)};
  });
}

export function selectRecords(index, state) {
  const tokens = queryTokens(state.q || '');
  const tags = state.tags || [];
  const counts = new Map();
  const matches = index.filter(entry => {
    const text = state.confirmed ? entry.confirmedText : entry.text;
    const classifications = state.confirmed ? entry.confirmedTags : entry.allTags;
    if (!tokens.every(token => text.includes(token)) || !tags.every(tag => classifications.has(tag))) return false;
    for (const tag of classifications) counts.set(tag, (counts.get(tag) || 0) + 1);
    return true;
  });
  matches.sort((a, b) => {
    let comparison = 0;
    if (state.sort === 'year') comparison = (b.record.year || 0) - (a.record.year || 0);
    else comparison = textOrder(state.sort === 'identifier' ? a.identifier : a.title, state.sort === 'identifier' ? b.identifier : b.title);
    return comparison || textOrder(a.record.id, b.record.id);
  });
  const size = [25, 50, 100].includes(state.size) ? state.size : 25;
  const pages = Math.max(1, Math.ceil(matches.length / size));
  const page = Math.max(1, Math.min(Number.isSafeInteger(state.page) ? state.page : 1, pages));
  return {total: matches.length, counts, pages, page, records: matches.slice((page - 1) * size, page * size).map(entry => entry.record)};
}

export function parseSearchState(query, dictionary) {
  const params = new URLSearchParams(query);
  const allowed = new Set(dictionary.map(tag => tag.id));
  const rawPage = params.get('page'), rawSize = params.get('size');
  const page = /^[1-9][0-9]*$/.test(rawPage || '') && Number.isSafeInteger(Number(rawPage)) ? Number(rawPage) : 1;
  return {q: params.get('q') || '', tags: [...new Set(params.getAll('tag').filter(tag => allowed.has(tag)))], confirmed: params.get('confirmed') === '1', sort: ['title', 'identifier', 'year'].includes(params.get('sort')) ? params.get('sort') : 'title', page, size: ['25', '50', '100'].includes(rawSize) ? Number(rawSize) : 25};
}

export function searchQuery(state) {
  const params = new URLSearchParams();
  if (state.q) params.set('q', state.q);
  for (const tag of [...new Set(state.tags)].sort(textOrder)) params.append('tag', tag);
  if (state.confirmed) params.set('confirmed', '1');
  if (state.sort !== 'title') params.set('sort', state.sort);
  if (state.size !== 25) params.set('size', String(state.size));
  if (state.page > 1) params.set('page', String(state.page));
  const query = params.toString();
  return query ? '?' + query : '';
}

export function createRecordCache(renderRecord, limit = 256) {
  const nodes = new Map();
  return {
    get(record, confirmed) {
      const key = record.id + ':' + Number(confirmed);
      let node = nodes.get(key);
      if (node) nodes.delete(key);
      else node = renderRecord(record, confirmed);
      nodes.set(key, node);
      if (nodes.size > limit) nodes.delete(nodes.keys().next().value);
      return node;
    },
    clear() { nodes.clear(); },
    get size() { return nodes.size; }
  };
}

export function updateFilterControls(filterNodes, groups, counts, tags) {
  const selected = new Set(tags);
  for (const group of groups) group.visible = 0;
  for (const [id, nodes] of filterNodes) {
    const count = counts.get(id) || 0, checked = selected.has(id), visible = count > 0 || checked;
    if (nodes.input.checked !== checked) nodes.input.checked = checked;
    if (nodes.lastCount !== count) { nodes.countText.data = String(count); nodes.lastCount = count; }
    if (nodes.label.hidden === visible) nodes.label.hidden = !visible;
    if (visible) nodes.group.visible++;
  }
  for (const group of groups) {
    const hidden = group.visible === 0;
    if (group.node.hidden !== hidden) group.node.hidden = hidden;
  }
}

export function validateManifest(manifest, release) {
  requireValue(object(manifest) && manifest.schema_version === 1 && HASH.test(manifest.release_id) && manifest.release_id === release, 'This page and its release manifest do not agree.');
  requireValue(Number.isSafeInteger(manifest.held_count) && manifest.held_count >= 0 && Number.isSafeInteger(manifest.missing_count) && manifest.missing_count >= 0, 'The release has invalid catalog counts.');
  requireValue(manifest.missing_published === undefined || typeof manifest.missing_published === 'boolean', 'The release has an invalid publication state.');
  requireValue(manifest.missing_published !== false || manifest.missing_count === 0, 'The unpublished catalog must contain no records.');
  requireValue(object(manifest.assets), 'The release has no asset inventory.');
  for (const key of ['held', 'missing', 'classifications', 'css', 'app', 'schema']) {
    const asset = manifest.assets[key];
    requireValue(object(asset) && HASH.test(asset.sha256) && Number.isSafeInteger(asset.bytes) && asset.bytes >= 0, 'Invalid release asset: ' + key + '.');
    const extension = key === 'app' ? 'js' : key === 'css' ? 'css' : 'json';
    requireValue(typeof asset.path === 'string' && /^[A-Za-z0-9_/-]+\.[a-z]+$/.test(asset.path) && asset.path.split('/').every(part => part && part !== '.' && part !== '..') && asset.path.endsWith('/' + asset.sha256 + '.' + extension), 'Unsafe or inconsistent release asset path: ' + key + '.');
  }
  return manifest;
}

export async function sha256(bytes) {
  return [...new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', bytes))].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

export async function validateDictionary(dictionary) {
  requireValue(Array.isArray(dictionary), 'The classification dictionary is invalid.');
  let previous = '';
  for (const tag of dictionary) {
    requireValue(object(tag) && Object.keys(tag).length === 3 && HASH.test(tag.id) && string(tag.group) && string(tag.label) && tag.id > previous, 'The classification dictionary has invalid or repeated entries.');
    requireValue(await sha256(new TextEncoder().encode(JSON.stringify([tag.group, tag.label]))) === tag.id, 'A classification identifier does not match its definition.');
    previous = tag.id;
  }
  return dictionary;
}

export function validateCatalog(catalog, dictionary, kind, count) {
  requireValue(object(catalog) && Object.keys(catalog).length === 3 && catalog.schema_version === 1 && catalog.kind === kind && Array.isArray(catalog.records) && catalog.records.length === count, 'The catalog does not match this release or collection.');
  const allowed = new Set(['id', 'doi', 'pmid', 'isbn', 'title', 'authors', 'year', 'kind', 'description', 'official_url', 'availability', 'github_path', 'github_path_type', 'classifications']);
  const ids = new Set(), identifiers = new Map();
  for (const record of catalog.records) {
    requireValue(object(record) && Object.keys(record).every(key => allowed.has(key)) && /^[A-Za-z0-9_-]{1,128}$/.test(record.id) && !ids.has(record.id) && string(record.title) && string(record.kind) && record.availability === kind && Array.isArray(record.classifications), 'The catalog contains an invalid or repeated resource.');
    ids.add(record.id);
    for (const key of ['doi', 'pmid', 'isbn']) if (OWN(record, key)) {
      const valid = typeof record[key] === 'string' && (key === 'doi' ? /^10\.[0-9]+\/[^\s]+$/u.test(record[key]) && !CONTROL.test(record[key]) : key === 'pmid' ? /^[0-9]+$/.test(record[key]) : /^(?:[0-9]{9}[0-9X]|[0-9]{13})$/.test(record[key]));
      requireValue(valid, 'A resource has an invalid publication identifier.');
      const identity = key + ':' + (key === 'doi' ? record[key].replace(/[A-Z]/g, c => c.toLowerCase()) : record[key]);
      const previous = identifiers.get(identity);
      const publicationTitle = title => normalizeText(title.replace(/\s*\[(?:sample|supplied text conversion|supplied EPUB variant)\]\s*$/iu, ''));
      const sameEdition = key === 'isbn' && previous?.availability === record.availability && publicationTitle(previous.title) === publicationTitle(record.title);
      requireValue(!previous || sameEdition, 'The catalog repeats a conflicting publication identifier.'); identifiers.set(identity, record);
    }
    requireValue(!OWN(record, 'authors') || Array.isArray(record.authors) && record.authors.every(string), 'A resource has invalid authors.');
    requireValue(!OWN(record, 'year') || Number.isInteger(record.year) && record.year > 0 && record.year <= 9999, 'A resource has an invalid publication year.');
    requireValue(!OWN(record, 'description') || typeof record.description === 'string' && !CONTROL.test(record.description) && [...record.description].length <= 600, 'A resource has an invalid description.');
    requireValue(!OWN(record, 'official_url') || officialURL(record.official_url), 'A resource has an unsafe official URL.');
    requireValue(kind === 'held' ? Boolean(githubURL(record.github_path, record.github_path_type)) : !OWN(record, 'github_path') && !OWN(record, 'github_path_type'), 'A resource has an invalid source path.');
    const references = new Set();
    for (const ref of record.classifications) {
      requireValue(Array.isArray(ref) && ref.length === 2 && Number.isInteger(ref[0]) && ref[0] >= 0 && ref[0] < dictionary.length && (ref[1] === 0 || ref[1] === 1) && !references.has(ref[0]), 'A resource has an invalid or repeated classification.');
      references.add(ref[0]);
    }
  }
  return catalog;
}

async function fetchAsset(descriptor, base) {
  const response = await fetch(new URL(descriptor.path, base), {credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error'});
  requireValue(response.ok, 'A release asset is unavailable (HTTP ' + response.status + ').');
  const bytes = await response.arrayBuffer();
  requireValue(bytes.byteLength === descriptor.bytes && await sha256(bytes) === descriptor.sha256, 'A release asset failed its integrity check.');
  return bytes;
}

function jsonBytes(bytes) {
  try { return JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(bytes)); } catch { throw new Error('A release asset is not valid UTF-8 JSON.'); }
}

export async function loadRelease({base, manifestPath, kind, appURL, cssURL}) {
  const match = /^releases\/([a-f0-9]{64})\/manifest\.json$/.exec(manifestPath || '');
  requireValue(match && ['held', 'missing'].includes(kind), 'This page has an invalid release reference.');
  requireValue(globalThis.crypto?.subtle, 'This browser needs a secure connection and SHA-256 support to load the catalog.');
  const response = await fetch(new URL(manifestPath, base), {credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error'});
  requireValue(response.ok, 'This release is unavailable (HTTP ' + response.status + '). It may have been retired.');
  const manifest = validateManifest(await response.json(), match[1]);
  requireValue(new URL(manifest.assets.app.path, base).href === appURL && new URL(manifest.assets.css.path, base).href === cssURL, 'This page uses assets from a different release.');
  const names = [kind, 'classifications', 'schema', 'css', 'app'];
  const bytes = await Promise.all(names.map(name => fetchAsset(manifest.assets[name], base)));
  const schema = jsonBytes(bytes[2]);
  requireValue(object(schema) && schema.$schema === 'https://json-schema.org/draft/2020-12/schema' && object(schema.$defs) && ['record', 'catalog', 'classifications', 'manifest'].every(key => object(schema.$defs[key])), 'This release uses an unsupported public schema.');
  const dictionary = await validateDictionary(jsonBytes(bytes[1]));
  const catalog = validateCatalog(jsonBytes(bytes[0]), dictionary, kind, manifest[kind + '_count']);
  return {manifest, dictionary, records: catalog.records};
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function externalLink(link, text) {
  const anchor = element('a', '', text);
  anchor.href = link.href; anchor.target = '_blank'; anchor.rel = 'noopener noreferrer'; anchor.referrerPolicy = 'no-referrer';
  anchor.title = link.name; anchor.setAttribute('aria-label', text + ' — ' + link.name + ' (opens in a new tab)');
  return anchor;
}

function destinationName(id, destination) {
  return id === 'D' ? 'DOI / official source' : id === 'I' ? 'GitHub index' : destination.name || 'Custom destination ' + id.slice(1);
}

function settingsController(onChange) {
  let settings = defaultSettings(), persistent = true, dragged = null;
  const status = document.getElementById('storage-status');
  try { settings = parseStoredSettings(window.localStorage.getItem(STORAGE_KEY)); } catch { persistent = false; }
  function announce() { status.textContent = persistent ? 'Preferences stay in this browser.' : 'Storage is unavailable. Preferences will last for this page session.'; }
  function save(next, focusId) {
    settings = next;
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings)); persistent = true; } catch { persistent = false; }
    draw(); onChange(settings);
    if (focusId) { const target = document.getElementById(focusId); if (target?.disabled) target.closest('.destination-row')?.querySelector('input')?.focus(); else target?.focus(); }
  }
  function editor(id, done) {
    const wrapper = element('div', 'destination-editor');
    const current = id ? settings.destinations[id] : {};
    const prefix = id || 'new';
    const baseLabel = element('label', '', 'Base URL'); baseLabel.htmlFor = prefix + '-base';
    const base = element('input'); base.id = baseLabel.htmlFor; base.type = 'url'; base.placeholder = 'https://library.example/papers'; base.value = current.base_url || ''; base.autocomplete = 'off'; base.spellcheck = false;
    const nameLabel = element('label', '', 'Name (optional)'); nameLabel.htmlFor = prefix + '-name';
    const name = element('input'); name.id = nameLabel.htmlFor; name.type = 'text'; name.value = current.name || ''; name.autocomplete = 'off';
    const actions = element('div', 'editor-actions'), submit = element('button', '', id ? 'Save changes' : 'Add destination'); submit.type = 'button';
    const error = element('p', 'editor-error'); error.id = prefix + '-error'; error.setAttribute('role', 'alert'); base.setAttribute('aria-describedby', error.id);
    const perform = () => {
      try { const next = id ? editDestination(settings, id, base.value, name.value) : addDestination(settings, base.value, name.value); done(next); }
      catch (failure) { error.textContent = failure.message; base.setAttribute('aria-invalid', 'true'); base.focus(); }
    };
    submit.addEventListener('click', perform);
    for (const input of [base, name]) input.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); perform(); } });
    actions.append(submit);
    if (id) { const cancel = element('button', '', 'Cancel'); cancel.type = 'button'; cancel.addEventListener('click', () => { draw(); document.getElementById(id + '-edit')?.focus(); }); actions.append(cancel); }
    wrapper.append(baseLabel, base, nameLabel, name, actions, error);
    return wrapper;
  }
  function draw() {
    const list = document.getElementById('destinations'); list.replaceChildren();
    settings.order.forEach((id, position) => {
      const destination = settings.destinations[id], name = destinationName(id, destination);
      const row = element('div', 'destination-row'); row.draggable = true; row.dataset.destination = id; row.dataset.destinationId = id;
      const top = element('div', 'destination-top'), label = element('label', 'destination-label'), checkbox = element('input'); checkbox.type = 'checkbox'; checkbox.checked = destination.enabled; checkbox.id = id + '-enabled';
      checkbox.addEventListener('change', () => save({...settings, destinations: {...settings.destinations, [id]: {...destination, enabled: checkbox.checked}}}, checkbox.id));
      label.append(checkbox, element('strong', '', id), element('span', '', name));
      const actions = element('div', 'destination-actions');
      for (const [delta, symbol, direction] of [[-1, '↑', 'up'], [1, '↓', 'down']]) {
        const button = element('button', 'move-button', symbol); button.type = 'button'; button.id = id + '-' + direction; button.disabled = position + delta < 0 || position + delta >= settings.order.length; button.setAttribute('aria-label', 'Move ' + id + ' ' + direction); button.title = 'Move ' + id + ' ' + direction;
        button.addEventListener('click', () => save(moveDestination(settings, id, position + delta), button.id)); actions.append(button);
      }
      top.append(label, actions); row.append(top);
      if (CUSTOM.test(id)) {
        const tools = element('div', 'destination-tools'), edit = element('button', 'text-button', 'Edit'), remove = element('button', 'text-button', 'Delete'); edit.type = remove.type = 'button'; edit.id = id + '-edit'; edit.setAttribute('aria-label', 'Edit ' + id); remove.setAttribute('aria-label', 'Delete ' + id);
        edit.addEventListener('click', () => { const existing = row.querySelector('.destination-editor'); if (existing) { existing.remove(); return; } row.append(editor(id, next => save(next, id + '-edit'))); document.getElementById(id + '-base').focus(); });
        remove.addEventListener('click', () => save(deleteDestination(settings, id), 'new-base'));
        tools.append(edit, remove); row.append(tools);
      }
      row.addEventListener('dragstart', event => { if (['INPUT', 'BUTTON'].includes(event.target.tagName)) { event.preventDefault(); return; } dragged = id; event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', id); row.classList.add('dragging'); });
      row.addEventListener('dragover', event => { if (dragged && dragged !== id) { event.preventDefault(); event.dataTransfer.dropEffect = 'move'; row.classList.add('drop-target'); } });
      row.addEventListener('dragleave', () => row.classList.remove('drop-target'));
      row.addEventListener('drop', event => { event.preventDefault(); if (dragged && dragged !== id) save(moveDestination(settings, dragged, position), dragged + '-enabled'); dragged = null; row.classList.remove('drop-target'); });
      row.addEventListener('dragend', () => { dragged = null; document.querySelectorAll('.dragging,.drop-target').forEach(node => node.classList.remove('dragging', 'drop-target')); });
      list.append(row);
    });
    document.getElementById('new-destination').replaceChildren(editor(null, next => save(next, 'new-base'))); announce();
  }
  document.getElementById('reset-destinations').addEventListener('click', () => save(defaultSettings(), 'D-enabled'));
  window.addEventListener('storage', event => {
    if (event.key !== STORAGE_KEY && event.key !== null) return;
    settings = parseStoredSettings(event.newValue); draw(); onChange(settings);
  });
  draw();
  return () => settings;
}

async function start() {
  const byId = id => document.getElementById(id);
  byId('reload').addEventListener('click', () => window.location.reload());
  const mobile = window.matchMedia('(max-width: 740px)');
  byId('sidebar').open = !mobile.matches;
  mobile.addEventListener('change', event => { byId('sidebar').open = !event.matches; });
  let dictionary = [], index = [], state, ready = false, unpublished = false;
  const filterNodes = new Map(), groups = [];
  const recordCache = createRecordCache(renderRecord);
  const getSettings = settingsController(() => { recordCache.clear(); if (ready) render(); });
  function renderRecord(record, confirmed) {
    const article = element('article', 'record'), heading = element('div', 'record-heading'), title = element('h3'); article.dataset.recordId = record.id;
    const links = destinationLinks(record, getSettings());
    title.append(links.length ? externalLink(links[0], record.title) : document.createTextNode(record.title)); heading.append(title);
    if (links.length) { const destinations = element('div', 'record-links'); destinations.setAttribute('aria-label', 'Resource destinations'); for (const link of links) destinations.append(externalLink(link, link.label)); heading.append(destinations); }
    article.append(heading);
    article.append(element('p', 'record-meta', [record.authors?.join(', '), record.year || 'Year unknown', record.kind].filter(Boolean).join(' · ')));
    if (record.description) article.append(element('p', 'record-description', record.description));
    const identifiers = [['DOI', record.doi], ['PMID', record.pmid], ['ISBN', record.isbn]].filter(([, value]) => value).map(([name, value]) => name + ': ' + value);
    if (identifiers.length) article.append(element('p', 'record-identifiers', identifiers.join(' · ')));
    const tags = element('div', 'tags');
    for (const [reference, status] of record.classifications) {
      if (confirmed && status !== 1) continue;
      const definition = dictionary[reference], tag = element('span', 'tag' + (status === 0 ? ' suggested' : ''));
      tag.title = definition.group; tag.append(document.createTextNode(definition.group + ': ' + definition.label + ' '), element('span', 'tag-status', status === 1 ? '· Confirmed' : '· Suggested')); tags.append(tag);
    }
    if (tags.childNodes.length) article.append(tags);
    return article;
  }
  function render() {
    const selection = selectRecords(index, state); state.page = selection.page;
    const start = selection.total ? (selection.page - 1) * state.size + 1 : 0;
    byId('result-count').textContent = unpublished ? 'The missing-resource catalog is not published in this release.' : selection.total.toLocaleString() + ' resources' + (selection.total ? ' · ' + start + '–' + Math.min(selection.page * state.size, selection.total) + ' shown' : '');
    byId('empty-state').hidden = unpublished || selection.total !== 0;
    byId('record-list').replaceChildren(...selection.records.map(record => recordCache.get(record, state.confirmed)));
    byId('record-list').setAttribute('aria-busy', 'false');
    byId('pagination').hidden = unpublished || selection.total === 0;
    byId('previous-page').disabled = selection.page <= 1; byId('next-page').disabled = selection.page >= selection.pages;
    byId('page-label').textContent = 'Page ' + selection.page + ' of ' + selection.pages;
    updateFilterControls(filterNodes, groups, selection.counts, state.tags);
    const query = searchQuery(state);
    try { window.history.replaceState(null, '', window.location.pathname + query + window.location.hash); } catch { /* Search still works when history updates are unavailable. */ }
    document.querySelectorAll('[data-nav]').forEach(anchor => { anchor.href = (anchor.dataset.nav === 'held' ? 'index.html' : 'missing.html') + searchQuery({...state, page: 1}); });
  }
  function setControls() { byId('query').value = state.q; byId('confirmed').checked = state.confirmed; byId('sort').value = state.sort; byId('page-size').value = String(state.size); }
  function change(patch) { state = {...state, ...patch, page: 1}; render(); }
  function buildFilters() {
    const sorted = [...dictionary].sort((a, b) => textOrder(normalizeText(a.group), normalizeText(b.group)) || textOrder(normalizeText(a.label), normalizeText(b.label)) || textOrder(a.id, b.id));
    const grouped = new Map();
    for (const tag of sorted) {
      let group = grouped.get(tag.group);
      if (!group) { const node = element('details', 'filter-group'); node.append(element('summary', '', tag.group), element('div', 'filter-options')); group = {node, visible: 0}; grouped.set(tag.group, group); groups.push(group); byId('filters').append(node); }
      const label = element('label', 'filter-option'), input = element('input'), count = element('span', 'filter-count', '0'); input.type = 'checkbox'; input.value = tag.id; input.setAttribute('aria-label', tag.group + ': ' + tag.label);
      input.addEventListener('change', () => change({tags: input.checked ? [...state.tags, tag.id] : state.tags.filter(id => id !== tag.id)}));
      label.append(input, element('span', 'filter-label', tag.label), count); group.node.lastChild.append(label); filterNodes.set(tag.id, {input, countText: count.firstChild, label, group, lastCount: 0});
      if (state.tags.includes(tag.id)) group.node.open = true;
    }
  }
  try {
    const css = document.querySelector('link[rel=stylesheet]');
    const loaded = await loadRelease({base: document.baseURI, manifestPath: document.querySelector('meta[name=release-manifest]')?.content, kind: document.body.dataset.catalog, appURL: import.meta.url, cssURL: css?.href});
    dictionary = loaded.dictionary; index = buildSearchIndex(loaded.records, dictionary); state = parseSearchState(window.location.search, dictionary);
    unpublished = document.body.dataset.catalog === 'missing' && loaded.manifest.missing_published === false;
    if (loaded.manifest.missing_published === false) document.querySelector('[data-nav=missing]').hidden = true;
    if (unpublished) {
      document.querySelector('.page-heading>p:last-child').textContent = 'The missing-resource catalog is not published in this release.';
      document.querySelector('.search-box').hidden = true; document.querySelector('.display-controls').hidden = true; byId('filters-heading').closest('section').hidden = true;
    }
    buildFilters(); setControls(); ready = true; render();
    byId('query').addEventListener('input', () => change({q: byId('query').value}));
    byId('confirmed').addEventListener('change', () => change({confirmed: byId('confirmed').checked}));
    byId('sort').addEventListener('change', () => change({sort: byId('sort').value}));
    byId('page-size').addEventListener('change', () => change({size: Number(byId('page-size').value)}));
    byId('clear-filters').addEventListener('click', () => change({tags: []}));
    byId('previous-page').addEventListener('click', () => { state.page--; render(); byId('results').focus(); });
    byId('next-page').addEventListener('click', () => { state.page++; render(); byId('results').focus(); });
    window.addEventListener('popstate', () => { state = parseSearchState(window.location.search, dictionary); setControls(); render(); });
  } catch (failure) {
    byId('record-list').replaceChildren(); byId('record-list').setAttribute('aria-busy', 'false'); byId('result-count').textContent = 'Catalog unavailable';
    byId('error-message').textContent = failure.message + ' Reload this page to request the current release. If the problem continues, try again later.';
    byId('load-error').hidden = false;
    for (const id of ['query', 'confirmed', 'sort', 'page-size', 'clear-filters']) byId(id).disabled = true;
  }
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once: true});
  else start();
}
