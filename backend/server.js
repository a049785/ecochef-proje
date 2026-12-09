require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

const catalogoRoutes = require('./routes/catalogoRoutes');
const despensaRoutes = require('./routes/despensaRoutes');
const perfilRoutes = require('./routes/perfilRoutes');
const authRoutes = require('./routes/authRoutes');
const adminRoutes = require('./routes/adminRoutes');
const { googleAuthMiddleware } = require('./middleware/googleAuth');

const app = express();
const PORT = process.env.PORT || 8080;

// CORS configurado para permitir credenciais (cookies/auth headers)
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:8080',
  credentials: true,
}));
app.use(express.json());

// Servir ficheiros estáticos do frontend (em produção)
app.use(express.static(path.join(__dirname, 'public')));

// Verificacao rapida de estado da API
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'EcoChef API' });
});

// Rotas de autenticação (públicas)
app.use('/api/auth', authRoutes);

// Configuração pública para o frontend (ex.: Google Client ID)
app.get('/api/config', (req, res) => {
  res.json({
    googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  });
});

// Middleware de autenticação para rotas protegidas
app.use('/api', googleAuthMiddleware);

// Rotas da aplicação (protegidas)
app.use('/api', catalogoRoutes);
app.use('/api', despensaRoutes);
app.use('/api', perfilRoutes);

// Rotas de Administração (protegidas + requireAdmin)
app.use('/api/admin', adminRoutes);

// Fallback para SPA (servir index.html para rotas não-API)
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public/index.html'));
  });

// Tratamento global de erros
app.use((err, req, res, next) => {
  console.error('[API Error]', err.message);
  res.status(500).json({ error: 'Erro interno do servidor.' });
});

app.listen(PORT, () => {
  console.log(`Servidor EcoChef a correr na porta ${PORT}`);
});