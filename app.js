/**
 * NoteScan AI – app.js v1.0.0
 * "Tal. Gem. Handl."
 *
 * Arkitektur:
 * - State: simpelt objekt med reaktive opdateringer
 * - Storage: localStorage med JSON serialisering
 * - UI: imperativt DOM med template-funktioner
 * - Events: delegeret event handling + direkte bindinger
 */

'use strict';

// ============================================================
// KONSTANTER
// ============================================================

const APP_VERSION = '1.0.0';
const STORAGE_KEY = 'notescan_notes_v1';
const LAST_SYNC_KEY = 'notescan_last_sync';

const CATEGORIES = [
  { id: 'idé',     label: 'Idé',     icon: '💡' },
  { id: 'kunde',   label: 'Kunde',   icon: '🤝' },
  { id: 'projekt', label: 'Projekt', icon: '📂' },
  { id: 'sop',     label: 'SOP',     icon: '📋' },
  { id: 'golf',    label: 'Golf',    icon: '⛳' },
  { id: 'politik', label: 'Politik', icon: '🏛️' },
  { id: 'job',     label: 'Job',     icon: '💼' },
  { id: 'privat',  label: 'Privat',  icon: '🔒' },
  { id: 'andet',   label: 'Andet',   icon: '📝' },
];

const CAT_MAP = Object.fromEntries(CATEGORIES.map(c => [c.id, c]));

// ============================================================
// STATE
// ============================================================

let state = {
  notes: [],
  filter: { query: '', category: 'all' },
  openModal: null,   // 'new' | 'edit' | 'view' | 'prompt' | 'gdpr'
  activeNoteId: null,
  editDraft: null,   // { title, body, category }
};

// ============================================================
// STORAGE
// ============================================================

function loadNotes() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    state.notes = raw ? JSON.parse(raw) : [];
  } catch (e) {
    console.error('[NoteScan] Fejl ved indlæsning:', e);
    state.notes = [];
  }
}

function saveNotes() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.notes));
    localStorage.setItem(LAST_SYNC_KEY, new Date().toISOString());
  } catch (e) {
    console.error('[NoteScan] Fejl ved gemning:', e);
    showToast('Kunne ikke gemme – muligvis fuld lagerplads', 'error');
  }
}

// ============================================================
// NOTE CRUD
// ============================================================

function generateId() {
  return `note_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function createNote({ title, body, category }) {
  const now = new Date().toISOString();
  const note = {
    id: generateId(),
    title: title.trim() || 'Unavngivet note',
    body: body.trim(),
    category: category || 'andet',
    createdAt: now,
    updatedAt: now,
    pinned: false,
  };
  state.notes.unshift(note);
  saveNotes();
  return note;
}

function updateNote(id, fields) {
  const idx = state.notes.findIndex(n => n.id === id);
  if (idx === -1) return;
  state.notes[idx] = {
    ...state.notes[idx],
    ...fields,
    updatedAt: new Date().toISOString(),
  };
  saveNotes();
  return state.notes[idx];
}

function deleteNote(id) {
  state.notes = state.notes.filter(n => n.id !== id);
  saveNotes();
}

function togglePin(id) {
  const note = state.notes.find(n => n.id === id);
  if (!note) return;
  updateNote(id, { pinned: !note.pinned });
}

function getNoteById(id) {
  return state.notes.find(n => n.id === id) || null;
}

// ============================================================
// FILTRERING & SORTERING
// ============================================================

function getFilteredNotes() {
  const { query, category } = state.filter;
  const q = query.toLowerCase().trim();

  let notes = state.notes.filter(note => {
    const matchCat = category === 'all' || note.category === category;
    const matchQ = !q || [note.title, note.body, note.category]
      .some(field => field.toLowerCase().includes(q));
    return matchCat && matchQ;
  });

  // Fastgjorte øverst, derefter nyeste
  notes.sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return new Date(b.updatedAt) - new Date(a.updatedAt);
  });

  return notes;
}

// ============================================================
// DATOFORMATERING
// ============================================================

function formatDate(isoString) {
  const date = new Date(isoString);
  const now = new Date();
  const diffMs = now - date;
  const diffMin = Math.floor(diffMs / 60000);
  const diffH = Math.floor(diffMs / 3600000);
  const diffD = Math.floor(diffMs / 86400000);

  if (diffMin < 1)  return 'Nu';
  if (diffMin < 60) return `${diffMin} min siden`;
  if (diffH  < 24)  return `${diffH} t siden`;
  if (diffD  === 1) return 'I går';
  if (diffD  < 7)   return `${diffD} dage siden`;

  return date.toLocaleDateString('da-DK', {
    day: 'numeric', month: 'short',
    year: diffD > 365 ? 'numeric' : undefined,
  });
}

// ============================================================
// PROMPT GENERATOR
// ============================================================

function generatePrompt(note) {
  const cat = CAT_MAP[note.category] || CAT_MAP['andet'];
  const excerpt = note.body.length > 300
    ? note.body.slice(0, 297) + '...'
    : note.body;

  return {
    task: `Hjælp mig med følgende opgave relateret til ${cat.label}:\n${note.title}`,
    background: `Kontekst og baggrund:\n${excerpt || 'Ingen yderligere kontekst angivet.'}`,
    requirements: [
      'Giv et klart og struktureret svar',
      `Tag højde for konteksten: ${cat.label}`,
      'Brug dansk som primært sprog',
      'Vær konkret og handlingsorienteret',
    ].join('\n• '),
    nextSteps: [
      'Opsummer de vigtigste pointer',
      'Foreslå konkrete næste skridt',
      'Identificer eventuelle risici eller udfordringer',
    ].join('\n• '),
  };
}

function promptToText(prompt) {
  return [
    `📌 OPGAVE\n${prompt.task}`,
    `📋 BAGGRUND\n${prompt.background}`,
    `✅ KRAV\n• ${prompt.requirements}`,
    `🚀 NÆSTE SKRIDT\n• ${prompt.nextSteps}`,
  ].join('\n\n---\n\n');
}

// ============================================================
// RENDER HJÆLPEFUNKTIONER
// ============================================================

function getCatInfo(catId) {
  return CAT_MAP[catId] || { label: 'Andet', icon: '📝' };
}

function renderCatBadge(catId) {
  const cat = getCatInfo(catId);
  return `<span class="cat-badge cat-${catId}" style="--cat-color:var(--cat-${catId})">${cat.icon} ${cat.label}</span>`;
}

function renderNoteCard(note, index) {
  const cat = getCatInfo(note.category);
  const excerpt = note.body
    ? note.body.slice(0, 120).replace(/\n/g, ' ')
    : 'Ingen indhold endnu…';

  return `
    <article class="note-card${note.pinned ? ' pinned' : ''}"
             style="--cat-color:var(--cat-${note.category})"
             data-id="${note.id}"
             data-action="open-note"
             style="animation-delay:${index * 30}ms"
             role="button"
             tabindex="0"
             aria-label="Åbn note: ${note.title}">

      <div class="card-header">
        <h3 class="card-title">${escapeHtml(note.title)}</h3>
        ${note.pinned ? '<span class="pin-badge" title="Fastgjort">📌</span>' : ''}
      </div>

      <div class="card-meta">
        <span class="card-date">${formatDate(note.updatedAt)}</span>
        ${renderCatBadge(note.category)}
      </div>

      <p class="card-excerpt">${escapeHtml(excerpt)}${note.body.length > 120 ? '…' : ''}</p>

      <div class="card-actions" role="group" aria-label="Handlinger for ${note.title}">
        <button class="card-btn" data-action="open-note" data-id="${note.id}"
                aria-label="Åbn">
          <span class="btn-emoji">📖</span>Åbn
        </button>
        <button class="card-btn${note.pinned ? ' pin-active' : ''}"
                data-action="toggle-pin" data-id="${note.id}"
                aria-label="${note.pinned ? 'Fjern fastgøring' : 'Fastgør'}">
          <span class="btn-emoji">${note.pinned ? '📌' : '📍'}</span>
          ${note.pinned ? 'Løsn' : 'Fastgør'}
        </button>
        <button class="card-btn" data-action="share-note" data-id="${note.id}"
                aria-label="Del">
          <span class="btn-emoji">↗️</span>Del
        </button>
        <button class="card-btn danger" data-action="delete-note" data-id="${note.id}"
                aria-label="Slet">
          <span class="btn-emoji">🗑️</span>Slet
        </button>
      </div>
    </article>`;
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.appendChild(document.createTextNode(text));
  return div.innerHTML;
}

// ============================================================
// RENDER HOVED UI
// ============================================================

function renderNotesList() {
  const list = document.getElementById('notes-list');
  const countEl = document.getElementById('note-count');
  const emptyEl = document.getElementById('empty-state');
  const pinnedHeader = document.getElementById('pinned-header');

  const filtered = getFilteredNotes();
  const pinned = filtered.filter(n => n.pinned);
  const unpinned = filtered.filter(n => !n.pinned);

  // Opdater tæller
  const total = state.notes.length;
  countEl.textContent = filtered.length === total
    ? `${total} note${total !== 1 ? 'r' : ''}`
    : `${filtered.length} / ${total}`;

  if (filtered.length === 0) {
    list.innerHTML = '';
    emptyEl.style.display = 'flex';
    pinnedHeader.style.display = 'none';

    const isSearching = state.filter.query || state.filter.category !== 'all';
    document.getElementById('empty-icon').textContent = isSearching ? '🔍' : '📝';
    document.getElementById('empty-title').textContent = isSearching
      ? 'Ingen noter matcher søgningen'
      : 'Ingen noter endnu';
    document.getElementById('empty-desc').textContent = isSearching
      ? 'Prøv andre søgeord eller nulstil filtret'
      : 'Tryk "+ Ny note" for at oprette din første note';
    return;
  }

  emptyEl.style.display = 'none';

  let html = '';

  // Fastgjorte sektion
  if (pinned.length > 0) {
    pinnedHeader.style.display = 'flex';
    html += pinned.map((n, i) => renderNoteCard(n, i)).join('');
  } else {
    pinnedHeader.style.display = 'none';
  }

  // Resten
  if (unpinned.length > 0) {
    if (pinned.length > 0) {
      html += `<div class="divider"></div>`;
    }
    html += unpinned.map((n, i) => renderNoteCard(n, pinned.length + i)).join('');
  }

  list.innerHTML = html;
}

function renderCategoryFilter() {
  const bar = document.getElementById('category-bar');
  const all = `<button class="cat-chip${state.filter.category === 'all' ? ' active' : ''}"
                        data-category="all">Alle</button>`;
  const cats = CATEGORIES.map(c =>
    `<button class="cat-chip${state.filter.category === c.id ? ' active' : ''}"
              data-category="${c.id}">${c.icon} ${c.label}</button>`
  ).join('');
  bar.innerHTML = all + cats;
}

// ============================================================
// MODALER
// ============================================================

/* Åbn/luk generisk modal */
function openModal(id) {
  const overlay = document.getElementById(`modal-${id}`);
  if (!overlay) return;
  state.openModal = id;
  overlay.classList.add('open');
  overlay.querySelector('.modal-body')?.scrollTo(0, 0);
  // Fokus på første input efter animation
  setTimeout(() => {
    const first = overlay.querySelector('input, textarea');
    if (first && window.innerWidth > 480) first.focus();
  }, 350);
}

function closeModal(id) {
  const overlay = document.getElementById(`modal-${id}`);
  if (!overlay) return;
  overlay.classList.remove('open');
  if (state.openModal === id) state.openModal = null;
}

function closeAllModals() {
  document.querySelectorAll('.modal-overlay.open')
    .forEach(el => el.classList.remove('open'));
  state.openModal = null;
}

/* ── NY NOTE MODAL ── */
function openNewNoteModal() {
  state.editDraft = { title: '', body: '', category: 'andet' };
  populateNoteForm('new');
  openModal('new-note');
}

function populateNoteForm(mode) {
  const prefix = mode === 'new' ? 'new' : 'edit';
  document.getElementById(`${prefix}-title`).value = state.editDraft.title;
  document.getElementById(`${prefix}-body`).value = state.editDraft.body;

  // Kategori-gitter
  document.querySelectorAll(`#modal-${prefix}-note .cat-option`).forEach(opt => {
    opt.classList.toggle('selected', opt.dataset.cat === state.editDraft.category);
  });
}

function saveNewNote() {
  const title = document.getElementById('new-title').value.trim();
  const body = document.getElementById('new-body').value.trim();
  const category = state.editDraft.category || 'andet';

  if (!title && !body) {
    showToast('Skriv en titel eller noget indhold', 'error');
    document.getElementById('new-title').focus();
    return;
  }

  const note = createNote({ title, body, category });
  closeModal('new-note');
  renderNotesList();
  showToast(`✅ "${note.title}" er gemt`);
}

/* ── VISNINGSMODAL ── */
function openViewModal(id) {
  const note = getNoteById(id);
  if (!note) return;
  state.activeNoteId = id;

  const cat = getCatInfo(note.category);
  const modal = document.getElementById('modal-view-note');

  modal.querySelector('.note-view-title').textContent = note.title;
  modal.querySelector('.note-view-date').textContent = formatDate(note.updatedAt);
  modal.querySelector('.note-view-cat').innerHTML = renderCatBadge(note.category);
  modal.querySelector('.note-view-content').textContent = note.body || 'Ingen indhold.';

  const pinBtn = modal.querySelector('[data-view-action="pin"]');
  pinBtn.querySelector('.btn-emoji').textContent = note.pinned ? '📌' : '📍';
  pinBtn.querySelector('.btn-label').textContent = note.pinned ? 'Løsn' : 'Fastgør';
  pinBtn.classList.toggle('active', note.pinned);

  openModal('view-note');
}

/* ── REDIGERINGSMODAL ── */
function openEditModal(id) {
  const note = getNoteById(id);
  if (!note) return;
  state.activeNoteId = id;
  state.editDraft = { title: note.title, body: note.body, category: note.category };
  closeModal('view-note');
  populateNoteForm('edit');
  openModal('edit-note');
}

function saveEditNote() {
  const id = state.activeNoteId;
  const title = document.getElementById('edit-title').value.trim();
  const body = document.getElementById('edit-body').value.trim();
  const category = state.editDraft.category || 'andet';

  if (!title && !body) {
    showToast('Skriv noget indhold for at gemme', 'error');
    return;
  }

  const updated = updateNote(id, { title: title || 'Unavngivet', body, category });
  closeModal('edit-note');
  renderNotesList();
  showToast(`✅ Ændringer gemt`);

  // Genåbn visning
  openViewModal(id);
}

/* ── PROMPT MODAL ── */
function openPromptModal(id) {
  const note = getNoteById(id || state.activeNoteId);
  if (!note) return;

  const prompt = generatePrompt(note);
  const fullText = promptToText(prompt);

  const modal = document.getElementById('modal-prompt');
  modal.querySelector('.prompt-task').textContent = prompt.task;
  modal.querySelector('.prompt-background').textContent = prompt.background;
  modal.querySelector('.prompt-requirements').textContent = '• ' + prompt.requirements;
  modal.querySelector('.prompt-nextsteps').textContent = '• ' + prompt.nextSteps;
  modal.querySelector('.prompt-full-text').value = fullText;

  openModal('prompt');
}

/* ── GDPR MODAL ── */
function openGdprModal() {
  const count = state.notes.length;
  document.getElementById('gdpr-note-count').textContent = count;
  openModal('gdpr');
}

// ============================================================
// DEL
// ============================================================

function shareNote(id) {
  const note = getNoteById(id);
  if (!note) return;
  const text = `${note.title}\n\n${note.body}\n\n— NoteScan AI`;

  if (navigator.share) {
    navigator.share({ title: note.title, text })
      .then(() => showToast('Delt ✓'))
      .catch(() => {});
  } else {
    copyToClipboard(text);
    showToast('📋 Kopieret til udklipsholder');
  }
}

function copyToClipboard(text) {
  if (navigator.clipboard?.writeText) {
    return navigator.clipboard.writeText(text)
      .then(() => showToast('📋 Kopieret!'))
      .catch(() => legacyCopy(text));
  }
  legacyCopy(text);
}

function legacyCopy(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.cssText = 'position:fixed;top:-9999px;opacity:0';
  document.body.appendChild(ta);
  ta.focus();
  ta.select();
  document.execCommand('copy');
  document.body.removeChild(ta);
}

// ============================================================
// EKSPORT / SLET ALT
// ============================================================

function exportNotes() {
  const data = {
    exported: new Date().toISOString(),
    version: APP_VERSION,
    count: state.notes.length,
    notes: state.notes,
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `notescan-export-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast(`📥 ${state.notes.length} noter eksporteret`);
}

function deleteAllNotes() {
  showConfirm({
    icon: '⚠️',
    title: 'Slet alle noter?',
    message: `Dette sletter alle ${state.notes.length} noter permanent. Det kan ikke fortrydes.`,
    confirmLabel: 'Slet alle',
    confirmClass: 'btn-danger',
    onConfirm: () => {
      state.notes = [];
      saveNotes();
      closeModal('gdpr');
      renderNotesList();
      showToast('🗑️ Alle noter er slettet');
    },
  });
}

// ============================================================
// CONFIRM DIALOG
// ============================================================

let confirmCallback = null;

function showConfirm({ icon, title, message, confirmLabel, confirmClass, onConfirm }) {
  const overlay = document.getElementById('confirm-overlay');
  overlay.querySelector('.confirm-icon').textContent = icon;
  overlay.querySelector('.confirm-title').textContent = title;
  overlay.querySelector('.confirm-message').textContent = message;
  const btn = overlay.querySelector('#confirm-ok');
  btn.textContent = confirmLabel;
  btn.className = `btn ${confirmClass || 'btn-primary'}`;
  confirmCallback = onConfirm;
  overlay.classList.add('open');
}

function closeConfirm() {
  document.getElementById('confirm-overlay').classList.remove('open');
  confirmCallback = null;
}

// ============================================================
// TOAST
// ============================================================

function showToast(message, type = 'success') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  container.appendChild(toast);
  requestAnimationFrame(() => {
    requestAnimationFrame(() => toast.classList.add('show'));
  });
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

// ============================================================
// SLET ENKELT NOTE
// ============================================================

function confirmDeleteNote(id) {
  const note = getNoteById(id);
  if (!note) return;
  showConfirm({
    icon: '🗑️',
    title: 'Slet note?',
    message: `"${note.title}" slettes permanent.`,
    confirmLabel: 'Slet',
    confirmClass: 'btn-danger',
    onConfirm: () => {
      deleteNote(id);
      closeAllModals();
      renderNotesList();
      showToast('🗑️ Note slettet');
    },
  });
}

// ============================================================
// SERVICE WORKER & PWA
// ============================================================

let swRegistration = null;
let newWorkerWaiting = false;

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;

  // VIGTIGT: Relativ sti (ikke '/service-worker.js') – fungerer på GitHub Pages
  // /notescan/service-worker.js registreres med scope /notescan/
  navigator.serviceWorker.register('./service-worker.js')
    .then(reg => {
      swRegistration = reg;
      console.log('[NoteScan] Service Worker registreret. Scope:', reg.scope);

      // Tjek om der allerede venter en opdatering
      if (reg.waiting) {
        newWorkerWaiting = true;
        showUpdateBanner();
      }

      reg.addEventListener('updatefound', () => {
        const newWorker = reg.installing;
        newWorker.addEventListener('statechange', () => {
          if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
            newWorkerWaiting = true;
            showUpdateBanner();
          }
        });
      });

      // Periodisk opdateringstjek (hvert 60. minut)
      setInterval(() => reg.update(), 60 * 60 * 1000);
    })
    .catch(err => console.error('[NoteScan] SW fejl:', err));

  // Lyt efter kontrolskifte → reload for at aktivere ny version
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (newWorkerWaiting) {
      newWorkerWaiting = false;
      window.location.reload();
    }
  });
}

function showUpdateBanner() {
  const banner = document.getElementById('update-banner');
  banner.classList.add('show');
}

function applyUpdate() {
  if (!swRegistration?.waiting) return;
  swRegistration.waiting.postMessage({ type: 'SKIP_WAITING' });
}

// PWA install prompt
let deferredInstallPrompt = null;
const installBtn = null; // Ingen synlig install-knap i v1.0

window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  deferredInstallPrompt = e;
  // Kan trigges fra settings-knap i fremtidig version
});

// ============================================================
// EVENT DELEGATION
// ============================================================

function initEventListeners() {

  // ── Søgning ──
  const searchInput = document.getElementById('search-input');
  const searchClear = document.getElementById('search-clear');

  searchInput.addEventListener('input', () => {
    state.filter.query = searchInput.value;
    searchClear.classList.toggle('visible', !!searchInput.value);
    renderNotesList();
  });

  searchClear.addEventListener('click', () => {
    searchInput.value = '';
    state.filter.query = '';
    searchClear.classList.remove('visible');
    searchInput.focus();
    renderNotesList();
  });

  // ── Kategorifilter ──
  document.getElementById('category-bar').addEventListener('click', e => {
    const chip = e.target.closest('.cat-chip');
    if (!chip) return;
    state.filter.category = chip.dataset.category;
    renderCategoryFilter();
    renderNotesList();
  });

  // ── Ny note knap (top) ──
  document.getElementById('btn-new-note-top').addEventListener('click', openNewNoteModal);
  document.getElementById('fab-new-note').addEventListener('click', openNewNoteModal);

  // ── GDPR / Settings ──
  document.getElementById('btn-settings').addEventListener('click', openGdprModal);

  // ── Noteliste: delegeret ──
  document.getElementById('notes-list').addEventListener('click', e => {
    const card = e.target.closest('[data-action]');
    if (!card) {
      // Klik direkte på notekort åbner det
      const noteCard = e.target.closest('.note-card');
      if (noteCard && !e.target.closest('.card-btn')) {
        openViewModal(noteCard.dataset.id);
      }
      return;
    }

    const { action, id } = card.dataset;
    e.stopPropagation();

    switch (action) {
      case 'open-note':    openViewModal(id); break;
      case 'toggle-pin':
        togglePin(id);
        renderNotesList();
        showToast(getNoteById(id)?.pinned ? '📌 Fastgjort' : 'Løsnet');
        break;
      case 'share-note':   shareNote(id); break;
      case 'delete-note':  confirmDeleteNote(id); break;
    }
  });

  // Tastatur tilgængelighed på notekort
  document.getElementById('notes-list').addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') {
      const card = e.target.closest('.note-card');
      if (card && e.target === card) {
        e.preventDefault();
        openViewModal(card.dataset.id);
      }
    }
  });

  // ── Ny note modal ──
  document.getElementById('btn-cancel-new').addEventListener('click', () => closeModal('new-note'));
  document.getElementById('btn-save-new').addEventListener('click', saveNewNote);

  document.querySelectorAll('#modal-new-note .cat-option').forEach(opt => {
    opt.addEventListener('click', () => {
      state.editDraft.category = opt.dataset.cat;
      document.querySelectorAll('#modal-new-note .cat-option').forEach(o =>
        o.classList.toggle('selected', o.dataset.cat === opt.dataset.cat));
    });
  });

  // Gem med Ctrl+Enter
  document.getElementById('new-body').addEventListener('keydown', e => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) saveNewNote();
  });

  // ── Visningsmodal handlinger ──
  document.getElementById('modal-view-note').addEventListener('click', e => {
    const btn = e.target.closest('[data-view-action]');
    if (!btn) return;
    const { viewAction } = btn.dataset;
    const id = state.activeNoteId;

    switch (viewAction) {
      case 'edit':
        openEditModal(id);
        break;
      case 'pin':
        togglePin(id);
        openViewModal(id); // genindlæs
        showToast(getNoteById(id)?.pinned ? '📌 Fastgjort' : 'Løsnet');
        break;
      case 'share':
        shareNote(id);
        break;
      case 'prompt':
        closeModal('view-note');
        openPromptModal(id);
        break;
      case 'delete':
        confirmDeleteNote(id);
        break;
    }
  });

  document.getElementById('btn-close-view').addEventListener('click', () => closeModal('view-note'));

  // ── Redigeringsmodal ──
  document.getElementById('btn-cancel-edit').addEventListener('click', () => {
    closeModal('edit-note');
    openViewModal(state.activeNoteId);
  });
  document.getElementById('btn-save-edit').addEventListener('click', saveEditNote);

  document.querySelectorAll('#modal-edit-note .cat-option').forEach(opt => {
    opt.addEventListener('click', () => {
      state.editDraft.category = opt.dataset.cat;
      document.querySelectorAll('#modal-edit-note .cat-option').forEach(o =>
        o.classList.toggle('selected', o.dataset.cat === opt.dataset.cat));
    });
  });

  document.getElementById('edit-body').addEventListener('keydown', e => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) saveEditNote();
  });

  // ── Prompt modal ──
  document.getElementById('btn-copy-prompt').addEventListener('click', () => {
    const text = document.getElementById('prompt-full-text').value;
    copyToClipboard(text);
    showToast('📋 Prompt kopieret!');
  });

  document.getElementById('btn-close-prompt').addEventListener('click', () => {
    closeModal('prompt');
    openViewModal(state.activeNoteId);
  });

  // ── GDPR modal ──
  document.getElementById('btn-close-gdpr').addEventListener('click', () => closeModal('gdpr'));
  document.getElementById('btn-export').addEventListener('click', exportNotes);
  document.getElementById('btn-delete-all').addEventListener('click', deleteAllNotes);

  // ── Confirm dialog ──
  document.getElementById('confirm-ok').addEventListener('click', () => {
    if (confirmCallback) confirmCallback();
    closeConfirm();
  });
  document.getElementById('confirm-cancel').addEventListener('click', closeConfirm);
  document.getElementById('confirm-overlay').addEventListener('click', e => {
    if (e.target === e.currentTarget) closeConfirm();
  });

  // ── Luk modal ved klik på overlay ──
  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', e => {
      if (e.target === overlay) {
        closeModal(overlay.id.replace('modal-', ''));
      }
    });
  });

  // ── ESC lukker modaler ──
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeAllModals();
  });

  // ── Update banner ──
  document.getElementById('btn-update').addEventListener('click', applyUpdate);

  // ── Tilbage til top ──
  const main = document.querySelector('.main-content');
  const backToTop = document.getElementById('back-to-top');

  main.addEventListener('scroll', () => {
    backToTop.classList.toggle('visible', main.scrollTop > 300);
  });

  backToTop.addEventListener('click', () => {
    main.scrollTo({ top: 0, behavior: 'smooth' });
  });
}

// ============================================================
// KATEGORI FORM TEMPLATE
// ============================================================

function buildCatGrid(containerId) {
  const container = document.getElementById(containerId);
  if (!container) return;
  container.innerHTML = CATEGORIES.map(c => `
    <button class="cat-option${state.editDraft?.category === c.id ? ' selected' : ''}"
            data-cat="${c.id}"
            type="button"
            aria-pressed="${state.editDraft?.category === c.id}">
      <span class="cat-icon">${c.icon}</span>
      <span>${c.label}</span>
    </button>`).join('');
}

// ============================================================
// INIT
// ============================================================

function init() {
  loadNotes();
  renderCategoryFilter();
  renderNotesList();
  registerServiceWorker();
  initEventListeners();

  // Byg kategori-gitter i formular
  buildCatGrid('new-cat-grid');
  buildCatGrid('edit-cat-grid');

  // Re-bind cat options (bygget dynamisk)
  rebindCatOptions('new', 'modal-new-note');
  rebindCatOptions('edit', 'modal-edit-note');

  // Vis version i console
  console.log(`%cNoteScan AI v${APP_VERSION}`, 'color:#3b82f6;font-size:14px;font-weight:bold');
  console.log('%cTal. Gem. Handl.', 'color:#94a3b8;font-size:11px');
}

function rebindCatOptions(mode, modalId) {
  const modal = document.getElementById(`modal-${mode}-note`);
  if (!modal) return;
  modal.querySelectorAll('.cat-option').forEach(opt => {
    opt.addEventListener('click', () => {
      state.editDraft.category = opt.dataset.cat;
      modal.querySelectorAll('.cat-option').forEach(o => {
        o.classList.toggle('selected', o.dataset.cat === opt.dataset.cat);
        o.setAttribute('aria-pressed', o.dataset.cat === opt.dataset.cat);
      });
    });
  });
}

// Start appen
document.addEventListener('DOMContentLoaded', init);
