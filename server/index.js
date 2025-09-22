const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { WebSocketServer } = require('ws');
const { getNotes, saveNotes } = require('./notesStorage');

const app = express();
const port = process.env.PORT || 3000;
const uploadDir = path.join(__dirname, 'uploads');

if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

app.use(cors());
app.use(bodyParser.json());
app.use('/uploads', express.static(uploadDir));

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || '.mp3';
    const safeName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
    cb(null, safeName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
});

function createNote({ type, content, audioUrl, transcript }) {
  const now = new Date().toISOString();
  return {
    id: `${Date.now()}-${Math.round(Math.random() * 1e9)}`,
    type,
    content,
    audioUrl,
    transcript,
    createdAt: now,
    updatedAt: now,
  };
}

async function broadcastNotes(wss) {
  if (!wss || wss.clients.size === 0) {
    return;
  }
  const notes = await getNotesSorted();
  const payload = JSON.stringify({ type: 'notes', payload: notes });
  wss.clients.forEach((client) => {
    if (client.readyState === 1) {
      client.send(payload);
    }
  });
}

async function getNotesSorted() {
  const notes = await getNotes();
  return notes.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
}

app.get('/notes', async (req, res) => {
  try {
    const notes = await getNotesSorted();
    res.json(notes);
  } catch (error) {
    console.error('Failed to load notes', error);
    res.status(500).json({ message: '读取笔记失败' });
  }
});

app.post('/notes', upload.single('audio'), async (req, res) => {
  try {
    const { type = 'text', content = '', transcript = '' } = req.body;
    const notes = await getNotes();

    if (type === 'audio') {
      if (!req.file) {
        return res.status(400).json({ message: '语音文件缺失' });
      }
      const audioUrl = `/uploads/${req.file.filename}`;
      const note = createNote({ type: 'audio', audioUrl, transcript });
      notes.push(note);
      await saveNotes(notes);
      await broadcastNotes(app.get('wss'));
      return res.status(201).json(note);
    }

    const trimmed = content.trim();
    if (!trimmed) {
      return res.status(400).json({ message: '文字内容不能为空' });
    }

    const note = createNote({ type: 'text', content: trimmed });
    notes.push(note);
    await saveNotes(notes);
    await broadcastNotes(app.get('wss'));
    res.status(201).json(note);
  } catch (error) {
    console.error('Failed to create note', error);
    res.status(500).json({ message: '创建笔记失败' });
  }
});

app.put('/notes/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { content, transcript } = req.body;
    const notes = await getNotes();
    const index = notes.findIndex((item) => item.id === id);
    if (index === -1) {
      return res.status(404).json({ message: '笔记不存在' });
    }

    if (typeof content === 'string') {
      notes[index].content = content.trim();
    }
    if (typeof transcript === 'string') {
      notes[index].transcript = transcript.trim();
    }
    notes[index].updatedAt = new Date().toISOString();

    await saveNotes(notes);
    await broadcastNotes(app.get('wss'));
    res.json(notes[index]);
  } catch (error) {
    console.error('Failed to update note', error);
    res.status(500).json({ message: '更新笔记失败' });
  }
});

app.delete('/notes/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const notes = await getNotes();
    const index = notes.findIndex((item) => item.id === id);
    if (index === -1) {
      return res.status(404).json({ message: '笔记不存在' });
    }

    const [removed] = notes.splice(index, 1);
    await saveNotes(notes);

    if (removed.type === 'audio' && removed.audioUrl) {
      const absolutePath = path.join(__dirname, removed.audioUrl.replace(/^\/+/, ''));
      fs.promises
        .unlink(absolutePath)
        .catch(() => console.warn('Failed to remove audio file:', absolutePath));
    }

    await broadcastNotes(app.get('wss'));
    res.json({ success: true });
  } catch (error) {
    console.error('Failed to delete note', error);
    res.status(500).json({ message: '删除笔记失败' });
  }
});

const server = app.listen(port, () => {
  console.log(`Server is running on http://localhost:${port}`);
});

const wss = new WebSocketServer({ server, path: '/ws' });
app.set('wss', wss);

wss.on('connection', async (ws) => {
  console.log('Client connected');
  const notes = await getNotesSorted();
  ws.send(JSON.stringify({ type: 'notes', payload: notes }));

  ws.on('close', () => {
    console.log('Client disconnected');
  });
});

process.on('SIGINT', () => {
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});
