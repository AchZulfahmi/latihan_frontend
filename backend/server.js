// server.js
const jsonServer = require('json-server');
const server = jsonServer.create();
const router = jsonServer.router('db.json');
const middlewares = jsonServer.defaults();
const jwt = require('jsonwebtoken');
const bodyParser = require('body-parser');

const SECRET_KEY = 'frontend-secret';
const expiresIn = '1h';

server.use(middlewares);
server.use(bodyParser.urlencoded({ extended: true }));
server.use(bodyParser.json());

// ===== Helper: Generate Token =====
function createToken(payload) {
  return jwt.sign(payload, SECRET_KEY, { expiresIn });
}

// ===== Helper: Verifikasi Token =====
function verifyToken(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ message: 'Token diperlukan' });

  const token = authHeader.split(' ')[1];
  try {
    jwt.verify(token, SECRET_KEY);
    next();
  } catch (err) {
    console.log('Token verification error:', err.message);
    res.status(401).json({ message: 'Token tidak valid atau kadaluarsa' });
  }
}

// ===== REGISTER =====
server.post('/api/auth/register', (req, res) => {
  try {
    const { name, email, password } = req.body;
    const db = router.db;
    const existingUser = db.get('users').find({ email }).value();

    if (existingUser) {
      return res.status(400).json({ message: 'Email sudah terdaftar' });
    }

    const users = db.get('users').value();

    // cari id terbesar lalu +1
    const maxId = users.length > 0 ? Math.max(...users.map(u => u.id)) : 0;
    const newUser = { id: maxId + 1, name, email, password };

    db.get('users').push(newUser).write();

    res.status(200).json({ message: 'Registrasi berhasil! Silakan login.' });
  } catch (err) {
    console.error('Error register:', err.message);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// ===== LOGIN =====
server.post('/api/auth/login', (req, res) => {
  try {
    const { email, password } = req.body;
    const db = router.db;
    const user = db.get('users').find({ email, password }).value();

    if (!user) return res.status(400).json({ message: 'Email atau password salah' });

    const token = createToken({ email });
    res.status(200).json({ token });
  } catch (err) {
    console.error('Error login:', err.message);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// ===== Proteksi Semua Rute Mulai Dari /items =====
server.use('/api/items', verifyToken);

// GET semua user
server.get('/api/users', (req, res) => {
  try {
    const db = router.db;
    const users = db.get('users').value();
    res.status(200).json(users);
  } catch (err) {
    console.error('Error getting users:', err.message);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// GET user tertentu berdasarkan ID
server.get('/api/users/:id', (req, res) => {
  try {
    const db = router.db;
    const id = Number(req.params.id);
    const user = db.get('users').find({ id }).value();

    if (!user) {
      return res.status(404).json({ message: 'User tidak ditemukan' });
    }

    res.status(200).json(user);
  } catch (err) {
    console.error('Error getting user by id:', err.message);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// ===== CRUD untuk items =====

// GET items (dengan token)
server.get('/api/items', (req, res) => {
  try {
    const db = router.db;
    const items = db.get('items').value();
    res.status(200).json(items);
  } catch (err) {
    console.error('Error getting items:', err.message);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// GET item tertentu berdasarkan ID
server.get('/api/items/:id', (req, res) => {
  const db = router.db;
  const id = Number(req.params.id);
  const item = db.get('items').find({ id }).value();

  if (!item) {
    return res.status(404).json({ message: 'Item tidak ditemukan' });
  }

  res.status(200).json(item);
});


// POST new item
server.post('/api/items', (req, res) => {
  try {
    const db = router.db;
    const { title, description } = req.body;

    if (!title || !description) {
      return res.status(400).json({ message: 'Title dan description wajib diisi' });
    }

    const items = db.get('items').value();
    const lastId = items.length > 0 ? items[items.length - 1].id : 0;
    const newItem = { id: lastId + 1, title, description };

    db.get('items').push(newItem).write();
    res.status(200).json(newItem);
  } catch (err) {
    console.error('Error adding item:', err.message);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// PUT update item
server.put('/api/items/:id', (req, res) => {
  try {
    const db = router.db;
    const id = Number(req.params.id);
    const item = db.get('items').find({ id }).value();

    if (!item) return res.status(404).json({ message: 'Item tidak ditemukan' });

    const updatedItem = db.get('items').find({ id }).assign(req.body).write();
    res.status(200).json(updatedItem);
  } catch (err) {
    console.error('Error updating item:', err.message);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// DELETE item
server.delete('/api/items/:id', (req, res) => {
  try {
    const db = router.db;
    const id = Number(req.params.id);
    const item = db.get('items').find({ id }).value();

    if (!item) return res.status(404).json({ message: 'Item tidak ditemukan' });

    db.get('items').remove({ id }).write();
    res.status(200).json({ message: 'Item berhasil dihapus' });
  } catch (err) {
    console.error('Error deleting item:', err.message);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// Jalankan server
server.listen(5000, () => {
  console.log('✅ JSON Server with Auth running on http://localhost:5000');
});
