const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const cors = require('cors');

const app = express();
app.use(express.json());
app.use(cors());

const SECRET = 'your-secret-key';
const REFRESH_SECRET = 'your-refresh-secret';

// Base de datos simulada
const users = [];
const refreshTokens = new Set();

// Registro
app.post('/api/register', async (req, res) => {
  const { email, password, name } = req.body;
  
  if (users.find(u => u.email === email)) {
    return res.status(400).json({ error: 'Usuario ya existe' });
  }
  
  const hashedPassword = await bcrypt.hash(password, 10);
  const user = { id: Date.now(), email, name, password: hashedPassword };
  users.push(user);
  
  res.json({ message: 'Usuario registrado' });
});

// Login
app.post('/api/login', async (req, res) => {
  const { email, password, remember } = req.body;
  
  const user = users.find(u => u.email === email);
  if (!user || !(await bcrypt.compare(password, user.password))) {
    return res.status(401).json({ error: 'Credenciales inválidas' });
  }
  
  const accessToken = jwt.sign({ id: user.id, email: user.email }, SECRET, { expiresIn: '15m' });
  const refreshToken = jwt.sign({ id: user.id }, REFRESH_SECRET, { expiresIn: remember ? '30d' : '7d' });
  
  refreshTokens.add(refreshToken);
  
  res.json({
    accessToken,
    refreshToken,
    user: { id: user.id, email: user.email, name: user.name }
  });
});

// Refresh token
app.post('/api/refresh', (req, res) => {
  const { refreshToken } = req.body;
  
  if (!refreshToken || !refreshTokens.has(refreshToken)) {
    return res.status(403).json({ error: 'Token inválido' });
  }
  
  try {
    const payload = jwt.verify(refreshToken, REFRESH_SECRET);
    const accessToken = jwt.sign({ id: payload.id }, SECRET, { expiresIn: '15m' });
    res.json({ accessToken });
  } catch {
    res.status(403).json({ error: 'Token expirado' });
  }
});

// Logout
app.post('/api/logout', (req, res) => {
  const { refreshToken } = req.body;
  refreshTokens.delete(refreshToken);
  res.json({ message: 'Logout exitoso' });
});

// Ruta protegida
app.get('/api/protected', (req, res) => {
  const token = req.headers.authorization?.split(' ')[1];
  
  if (!token) return res.status(401).json({ error: 'No autorizado' });
  
  try {
    const payload = jwt.verify(token, SECRET);
    res.json({ message: 'Acceso permitido', userId: payload.id });
  } catch {
    res.status(401).json({ error: 'Token inválido' });
  }
});

app.listen(5000, () => console.log('Server running on port 5000'));