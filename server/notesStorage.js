const fs = require('fs');
const path = require('path');

const dataDir = path.join(__dirname, 'data');
const dataFile = path.join(dataDir, 'notes.json');

function ensureDataFile() {
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  if (!fs.existsSync(dataFile)) {
    fs.writeFileSync(dataFile, '[]', 'utf-8');
  }
}

async function readNotes() {
  ensureDataFile();
  const raw = await fs.promises.readFile(dataFile, 'utf-8');
  try {
    const data = JSON.parse(raw);
    if (Array.isArray(data)) {
      return data;
    }
    return [];
  } catch (error) {
    console.error('Failed to parse notes file:', error);
    return [];
  }
}

async function writeNotes(notes) {
  ensureDataFile();
  await fs.promises.writeFile(dataFile, JSON.stringify(notes, null, 2), 'utf-8');
}

async function getNotes() {
  return readNotes();
}

async function saveNotes(notes) {
  await writeNotes(notes);
}

module.exports = {
  getNotes,
  saveNotes,
};
