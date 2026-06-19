const API_URL = 'http://localhost:5000/api';

// DOM Elements
const notesList = document.getElementById('notesList');
const categoryList = document.getElementById('categoryList');
const searchInput = document.getElementById('searchInput');
const sortSelect = document.getElementById('sortSelect');
const emptyState = document.getElementById('emptyState');
const noteEditor = document.getElementById('noteEditor');
const createForm = document.getElementById('createForm');
const noteTitle = document.getElementById('noteTitle');
const noteContent = document.getElementById('noteContent');
const noteCategory = document.getElementById('noteCategory');
const tagsContainer = document.getElementById('tagsContainer');
const tagInput = document.getElementById('tagInput');
const lastSaved = document.getElementById('lastSaved');
const charCount = document.getElementById('charCount');
const newCharCount = document.getElementById('newCharCount');
const toast = document.getElementById('toast');
const deleteModal = document.getElementById('deleteModal');
const sidebar = document.getElementById('sidebar');
const sidebarOverlay = document.getElementById('sidebarOverlay');

// State
let notes = [];
let currentNote = null;
let currentCategory = 'all';
let currentColor = 'default';
let currentTags = [];
let autoSaveTimeout = null;

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    loadNotes();
    loadStats();
    setupEventListeners();
    setupFormattingToolbar();
});

// Event Listeners
function setupEventListeners() {
    // New Note buttons
    document.getElementById('newNoteBtn').addEventListener('click', showCreateForm);
    document.getElementById('emptyNewBtn').addEventListener('click', showCreateForm);
    
    // Create form
    document.getElementById('cancelCreateBtn').addEventListener('click', hideCreateForm);
    document.getElementById('submitCreateBtn').addEventListener('click', createNote);
    document.getElementById('saveCreateBtn').addEventListener('click', createNote);
    
    // Editor buttons
    document.getElementById('saveNoteBtn').addEventListener('click', updateNote);
    document.getElementById('deleteNoteBtn').addEventListener('click', showDeleteModal);
    document.getElementById('pinNoteBtn').addEventListener('click', togglePin);
    
    // Delete modal
    document.getElementById('cancelDeleteBtn').addEventListener('click', hideDeleteModal);
    document.getElementById('confirmDeleteBtn').addEventListener('click', deleteNote);
    
    // Search
    searchInput.addEventListener('input', debounce(() => {
        loadNotes();
    }, 300));
    
    // Sort
    sortSelect.addEventListener('change', () => {
        loadNotes();
    });
    
    // Categories
    categoryList.addEventListener('click', (e) => {
        const btn = e.target.closest('.chip');
        if (btn) {
            document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
            btn.classList.add('active');
            currentCategory = btn.dataset.category;
            document.getElementById('headerTitle').textContent = 
                currentCategory === 'all' ? 'All Notes' : currentCategory;
            loadNotes();
        }
    });
    
    // Color picker
    document.querySelectorAll('.color-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.color-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentColor = btn.dataset.color;
        });
    });
    
    // Tags
    tagInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && tagInput.value.trim()) {
            e.preventDefault();
            addTag(tagInput.value.trim());
            tagInput.value = '';
        }
        if (e.key === 'Backspace' && !tagInput.value && currentTags.length) {
            removeTag(currentTags.length - 1);
        }
    });
    
    // Character count for editor
    noteContent.addEventListener('input', () => {
        updateCharCount(noteContent, charCount);
        scheduleAutoSave();
    });
    
    // Character count for create form
    const newContent = document.getElementById('newContent');
    newContent.addEventListener('input', () => {
        updateCharCount(newContent, newCharCount);
    });
    
    // Mobile menu
    document.getElementById('mobileMenu').addEventListener('click', () => {
        sidebar.classList.add('open');
        sidebarOverlay.classList.add('show');
    });
    
    document.getElementById('mobileClose').addEventListener('click', closeSidebar);
    sidebarOverlay.addEventListener('click', closeSidebar);
}

// Formatting Toolbar
function setupFormattingToolbar() {
    // Editor formatting buttons
    const toolbar = document.getElementById('formattingToolbar');
    if (toolbar) {
        setupToolbarButtons(toolbar, noteContent);
    }
    
    // Create form formatting buttons
    const createToolbar = document.getElementById('createFormattingToolbar');
    const newContent = document.getElementById('newContent');
    if (createToolbar && newContent) {
        setupToolbarButtons(createToolbar, newContent);
    }
    
    // Font family selects
    document.getElementById('fontFamily').addEventListener('change', (e) => {
        document.execCommand('fontName', false, e.target.value);
        noteContent.focus();
    });
    
    document.getElementById('fontSize').addEventListener('change', (e) => {
        document.execCommand('fontSize', false, e.target.value);
        noteContent.focus();
    });
    
    document.getElementById('createFontFamily').addEventListener('change', (e) => {
        document.execCommand('fontName', false, e.target.value);
        document.getElementById('newContent').focus();
    });
    
    document.getElementById('createFontSize').addEventListener('change', (e) => {
        document.execCommand('fontSize', false, e.target.value);
        document.getElementById('newContent').focus();
    });
    
    // Clear format button
    document.getElementById('clearFormat').addEventListener('click', () => {
        document.execCommand('removeFormat', false, null);
        noteContent.focus();
    });
}

function setupToolbarButtons(toolbar, contentElement) {
    const formatBtns = toolbar.querySelectorAll('.format-btn[data-command]');
    
    formatBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            const command = btn.dataset.command;
            
            // Focus on content element
            contentElement.focus();
            
            // Execute command
            document.execCommand(command, false, null);
            
            // Update active state
            updateFormatButtons(toolbar);
        });
    });
    
    // Update active state on selection change
    contentElement.addEventListener('mouseup', () => {
        updateFormatButtons(toolbar);
    });
    
    contentElement.addEventListener('keyup', () => {
        updateFormatButtons(toolbar);
    });
}

function updateFormatButtons(toolbar) {
    const formatBtns = toolbar.querySelectorAll('.format-btn[data-command]');
    
    formatBtns.forEach(btn => {
        const command = btn.dataset.command;
        if (document.queryCommandState(command)) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });
}

function updateCharCount(element, countElement) {
    const text = element.innerText || element.textContent;
    const count = text.replace(/\n/g, '').length;
    countElement.textContent = `${count} characters`;
}

function closeSidebar() {
    sidebar.classList.remove('open');
    sidebarOverlay.classList.remove('show');
}

// Auto-save functionality
function scheduleAutoSave() {
    if (autoSaveTimeout) {
        clearTimeout(autoSaveTimeout);
    }
    autoSaveTimeout = setTimeout(() => {
        if (currentNote && noteTitle.value.trim() && noteContent.innerHTML.trim()) {
            updateNote(true);
        }
    }, 2000);
}

// API Functions
async function loadNotes() {
    try {
        let url = `${API_URL}/notes?category=${currentCategory}&sort=${sortSelect.value}`;
        if (searchInput.value) {
            url += `&search=${encodeURIComponent(searchInput.value)}`;
        }
        
        const response = await fetch(url);
        const data = await response.json();
        
        if (data.success) {
            notes = data.notes;
            renderNotesList();
            loadCategories();
            loadStats();
        }
    } catch (error) {
        console.error('Failed to load notes:', error);
        showToast('Failed to load notes', true);
    }
}

async function loadCategories() {
    try {
        const response = await fetch(`${API_URL}/categories`);
        const data = await response.json();
        
        if (data.success) {
            renderCategories(data.categories);
        }
    } catch (error) {
        console.error('Failed to load categories');
    }
}

async function loadStats() {
    try {
        const response = await fetch(`${API_URL}/stats`);
        const data = await response.json();
        
        if (data.success) {
            document.getElementById('statTotal').textContent = data.stats.total;
            document.getElementById('statPinned').textContent = data.stats.pinned;
            document.getElementById('totalCount').textContent = data.stats.total;
        }
    } catch (error) {
        console.error('Failed to load stats');
    }
}

async function createNote() {
    const title = document.getElementById('newTitle').value.trim();
    const content = document.getElementById('newContent').innerHTML.trim();
    const category = document.getElementById('newCategory').value;
    
    if (!title) {
        showToast('Please enter a title', true);
        return;
    }
    
    if (!content || content === '<br>') {
        showToast('Please enter some content', true);
        return;
    }
    
    try {
        const response = await fetch(`${API_URL}/notes`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                title, 
                content, 
                category, 
                color: currentColor,
                tags: []
            })
        });
        
        const data = await response.json();
        
        if (data.success) {
            showToast('Note created successfully!');
            hideCreateForm();
            await loadNotes();
            selectNote(data.note);
        } else {
            showToast(data.message || 'Failed to create note', true);
        }
    } catch (error) {
        console.error('Create error:', error);
        showToast('Failed to create note', true);
    }
}

async function updateNote(silent = false) {
    if (!currentNote) return;
    
    const title = noteTitle.value.trim();
    const content = noteContent.innerHTML.trim();
    const category = noteCategory.value;
    
    if (!title || !content || content === '<br>') {
        if (!silent) {
            showToast('Title and content are required', true);
        }
        return;
    }
    
    try {
        const response = await fetch(`${API_URL}/notes/${currentNote.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                title, 
                content, 
                category, 
                color: currentColor, 
                tags: currentTags 
            })
        });
        
        const data = await response.json();
        
        if (data.success) {
            currentNote = data.note;
            lastSaved.textContent = `Saved ${formatDate(data.note.updatedAt)}`;
            
            if (!silent) {
                showToast('Note saved!');
            }
            
            await loadNotes();
            
            const updatedNote = notes.find(n => n.id === currentNote.id);
            if (updatedNote) {
                currentNote = updatedNote;
            }
        } else {
            if (!silent) {
                showToast(data.message || 'Failed to save', true);
            }
        }
    } catch (error) {
        console.error('Update error:', error);
        if (!silent) {
            showToast('Failed to save note', true);
        }
    }
}

async function deleteNote() {
    if (!currentNote) return;
    
    try {
        const response = await fetch(`${API_URL}/notes/${currentNote.id}`, {
            method: 'DELETE'
        });
        
        const data = await response.json();
        
        if (data.success) {
            showToast('Note deleted');
            currentNote = null;
            noteEditor.classList.add('hidden');
            emptyState.classList.remove('hidden');
            hideDeleteModal();
            await loadNotes();
        } else {
            showToast(data.message || 'Failed to delete', true);
        }
    } catch (error) {
        console.error('Delete error:', error);
        showToast('Failed to delete note', true);
    }
}

async function togglePin() {
    if (!currentNote) return;
    
    try {
        const response = await fetch(`${API_URL}/notes/${currentNote.id}/pin`, {
            method: 'PUT'
        });
        
        const data = await response.json();
        
        if (data.success) {
            currentNote = data.note;
            document.getElementById('pinNoteBtn').classList.toggle('active', currentNote.pinned);
            showToast(currentNote.pinned ? 'Note pinned!' : 'Note unpinned!');
            await loadNotes();
        }
    } catch (error) {
        console.error('Pin error:', error);
        showToast('Failed to pin note', true);
    }
}

// UI Functions
function renderNotesList() {
    if (notes.length === 0) {
        notesList.innerHTML = `
            <div style="text-align: center; padding: 40px 20px; color: var(--text-muted);">
                <div style="font-size: 32px; margin-bottom: 8px;">📭</div>
                <p style="font-size: 13px;">No notes found</p>
            </div>
        `;
        return;
    }
    
    notesList.innerHTML = notes.map(note => {
        // Strip HTML for preview
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = note.content;
        const plainText = tempDiv.textContent || tempDiv.innerText || '';
        
        return `
            <div class="note-item ${currentNote && currentNote.id === note.id ? 'active' : ''} ${note.pinned ? 'pinned' : ''}"
                 data-id="${note.id}">
                <div class="note-item-header">
                    <div class="note-item-title">${escapeHtml(note.title)}</div>
                    ${note.pinned ? '<span class="pin-icon">📌</span>' : ''}
                </div>
                <div class="note-item-preview">${escapeHtml(plainText.substring(0, 80))}</div>
                <div class="note-item-footer">
                    <span class="note-item-date">${formatDate(note.updatedAt)}</span>
                    <span class="note-item-badge badge-${note.category.toLowerCase()}">${note.category}</span>
                </div>
            </div>
        `;
    }).join('');
    
    // Add click listeners
    document.querySelectorAll('.note-item').forEach(item => {
        item.addEventListener('click', () => {
            const noteId = item.dataset.id;
            const note = notes.find(n => n.id === noteId);
            if (note) selectNote(note);
        });
    });
}

function renderCategories(categories) {
    const categoryEmojis = {
        'Work': '💼',
        'Personal': '👤',
        'Ideas': '💡',
        'Todo': '✅',
        'Study': '📚',
        'General': '📁'
    };
    
    const buttons = categories.map(cat => `
        <button class="chip ${currentCategory === cat.name ? 'active' : ''}" data-category="${cat.name}">
            <span class="chip-icon">${categoryEmojis[cat.name] || '📁'}</span>
            <span>${cat.name}</span>
            <span class="chip-count">${cat.count}</span>
        </button>
    `).join('');
    
    categoryList.innerHTML = `
        <button class="chip ${currentCategory === 'all' ? 'active' : ''}" data-category="all">
            <span class="chip-icon">📁</span>
            <span>All</span>
            <span class="chip-count">${notes.length}</span>
        </button>
        ${buttons}
    `;
    
    // Re-add click listeners
    categoryList.querySelectorAll('.chip').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
            btn.classList.add('active');
            currentCategory = btn.dataset.category;
            document.getElementById('headerTitle').textContent = 
                currentCategory === 'all' ? 'All Notes' : currentCategory;
            loadNotes();
        });
    });
}

function selectNote(note) {
    currentNote = note;
    noteTitle.value = note.title;
    noteContent.innerHTML = note.content;
    noteCategory.value = note.category;
    currentColor = note.color || 'default';
    currentTags = [...(note.tags || [])];
    
    // Update UI
    document.querySelectorAll('.color-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.color === currentColor);
    });
    
    document.getElementById('pinNoteBtn').classList.toggle('active', note.pinned);
    lastSaved.textContent = `Saved ${formatDate(note.updatedAt)}`;
    updateCharCount(noteContent, charCount);
    
    renderTags();
    
    emptyState.classList.add('hidden');
    noteEditor.classList.remove('hidden');
    createForm.classList.add('hidden');
    
    renderNotesList();
    closeSidebar();
}

function renderTags() {
    tagsContainer.querySelectorAll('.tag').forEach(tag => tag.remove());
    
    currentTags.forEach((tag, index) => {
        const tagEl = document.createElement('span');
        tagEl.className = 'tag';
        tagEl.innerHTML = `
            ${escapeHtml(tag)} 
            <span class="tag-remove" data-index="${index}">
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M18 6 6 18"></path>
                    <path d="m6 6 12 12"></path>
                </svg>
            </span>
        `;
        tagsContainer.insertBefore(tagEl, tagInput);
    });
    
    tagsContainer.querySelectorAll('.tag-remove').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const index = parseInt(btn.dataset.index);
            removeTag(index);
        });
    });
}

function addTag(tag) {
    if (!currentTags.includes(tag)) {
        currentTags.push(tag);
        renderTags();
    }
}

function removeTag(index) {
    currentTags.splice(index, 1);
    renderTags();
}

function showCreateForm() {
    document.getElementById('newTitle').value = '';
    document.getElementById('newContent').innerHTML = '';
    document.getElementById('newCategory').value = 'General';
    newCharCount.textContent = '0 characters';
    
    emptyState.classList.add('hidden');
    noteEditor.classList.add('hidden');
    createForm.classList.remove('hidden');
    closeSidebar();
    
    setTimeout(() => {
        document.getElementById('newTitle').focus();
    }, 100);
}

function hideCreateForm() {
    createForm.classList.add('hidden');
    
    if (currentNote) {
        noteEditor.classList.remove('hidden');
    } else {
        emptyState.classList.remove('hidden');
    }
}

function showDeleteModal() {
    deleteModal.classList.remove('hidden');
}

function hideDeleteModal() {
    deleteModal.classList.add('hidden');
}

function showToast(message, isError = false) {
    const toastMessage = toast.querySelector('.toast-message');
    const toastIcon = toast.querySelector('.toast-icon');
    
    toastMessage.textContent = message;
    toastIcon.textContent = isError ? '✕' : '✓';
    toast.className = 'toast' + (isError ? ' error' : '');
    toast.classList.add('show');
    
    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

function formatDate(dateString) {
    const date = new Date(dateString);
    const now = new Date();
    const diff = now - date;
    
    if (diff < 60000) return 'just now';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
    if (diff < 604800000) return `${Math.floor(diff / 86400000)}d ago`;
    
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}
