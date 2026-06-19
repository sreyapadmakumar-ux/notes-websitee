const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = 5000;
const DB_FILE = path.join(__dirname, 'database.json');

// Middleware
app.use(cors());
app.use(express.json());

// Helper: Read database
function readDatabase() {
    if (!fs.existsSync(DB_FILE)) {
        fs.writeFileSync(DB_FILE, JSON.stringify({ notes: [] }, null, 2));
    }
    const data = fs.readFileSync(DB_FILE, 'utf8');
    return JSON.parse(data);
}

// Helper: Write database
function writeDatabase(data) {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

// GET all notes with filtering
app.get('/api/notes', (req, res) => {
    try {
        const db = readDatabase();
        const { search, category, sort } = req.query;
        
        let notes = db.notes;
        
        // Filter by search
        if (search) {
            const query = search.toLowerCase();
            notes = notes.filter(note => 
                note.title.toLowerCase().includes(query) ||
                note.content.toLowerCase().includes(query) ||
                note.tags.some(tag => tag.toLowerCase().includes(query))
            );
        }
        
        // Filter by category
        if (category && category !== 'all') {
            notes = notes.filter(note => note.category === category);
        }
        
        // Sort notes
        if (sort === 'oldest') {
            notes.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
        } else if (sort === 'title') {
            notes.sort((a, b) => a.title.localeCompare(b.title));
        } else {
            notes.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
        }
        
        res.json({ 
            success: true, 
            notes,
            total: notes.length
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// GET single note
app.get('/api/notes/:id', (req, res) => {
    try {
        const db = readDatabase();
        const note = db.notes.find(n => n.id === req.params.id);
        
        if (!note) {
            return res.status(404).json({ success: false, message: 'Note not found' });
        }
        
        res.json({ success: true, note });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// POST create note
app.post('/api/notes', (req, res) => {
    try {
        const { title, content, category, tags, color } = req.body;
        
        if (!title || !content) {
            return res.status(400).json({ success: false, message: 'Title and content are required' });
        }
        
        const db = readDatabase();
        const newNote = {
            id: uuidv4(),
            title,
            content,
            category: category || 'General',
            tags: tags || [],
            color: color || 'default',
            pinned: false,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };
        
        db.notes.unshift(newNote);
        writeDatabase(db);
        
        res.status(201).json({ success: true, note: newNote });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// PUT update note
app.put('/api/notes/:id', (req, res) => {
    try {
        const db = readDatabase();
        const index = db.notes.findIndex(n => n.id === req.params.id);
        
        if (index === -1) {
            return res.status(404).json({ success: false, message: 'Note not found' });
        }
        
        const { title, content, category, tags, color, pinned } = req.body;
        
        db.notes[index] = {
            ...db.notes[index],
            title: title !== undefined ? title : db.notes[index].title,
            content: content !== undefined ? content : db.notes[index].content,
            category: category !== undefined ? category : db.notes[index].category,
            tags: tags !== undefined ? tags : db.notes[index].tags,
            color: color !== undefined ? color : db.notes[index].color,
            pinned: pinned !== undefined ? pinned : db.notes[index].pinned,
            updatedAt: new Date().toISOString()
        };
        
        writeDatabase(db);
        
        res.json({ success: true, note: db.notes[index] });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// DELETE note
app.delete('/api/notes/:id', (req, res) => {
    try {
        const db = readDatabase();
        const index = db.notes.findIndex(n => n.id === req.params.id);
        
        if (index === -1) {
            return res.status(404).json({ success: false, message: 'Note not found' });
        }
        
        const deleted = db.notes.splice(index, 1);
        writeDatabase(db);
        
        res.json({ success: true, note: deleted[0] });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// PUT toggle pin
app.put('/api/notes/:id/pin', (req, res) => {
    try {
        const db = readDatabase();
        const note = db.notes.find(n => n.id === req.params.id);
        
        if (!note) {
            return res.status(404).json({ success: false, message: 'Note not found' });
        }
        
        note.pinned = !note.pinned;
        note.updatedAt = new Date().toISOString();
        
        // Sort: pinned first
        db.notes.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
        
        writeDatabase(db);
        
        res.json({ success: true, note });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// GET categories with counts
app.get('/api/categories', (req, res) => {
    try {
        const db = readDatabase();
        const categoryMap = {};
        
        db.notes.forEach(note => {
            categoryMap[note.category] = (categoryMap[note.category] || 0) + 1;
        });
        
        const categories = Object.entries(categoryMap).map(([name, count]) => ({
            name,
            count
        }));
        
        res.json({ success: true, categories });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// GET stats
app.get('/api/stats', (req, res) => {
    try {
        const db = readDatabase();
        const stats = {
            total: db.notes.length,
            pinned: db.notes.filter(n => n.pinned).length,
            categories: [...new Set(db.notes.map(n => n.category))].length
        };
        
        res.json({ success: true, stats });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// Serve static files from frontend
app.use(express.static(path.join(__dirname, '../frontend')));

// Start server
app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
