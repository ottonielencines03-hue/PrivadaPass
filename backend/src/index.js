import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import authRoutes from './routes/auth.routes.js';
import viviendasRoutes from './routes/viviendas.routes.js';
import visitantesRoutes from './routes/visitantes.routes.js';
import pasesRoutes from './routes/pases.routes.js';
import accesosRoutes from './routes/accesos.routes.js';
import alertasRoutes from './routes/alertas.routes.js';
import analiticaRoutes from './routes/analitica.routes.js';
import usuariosRoutes from './routes/usuarios.routes.js';
import errorHandler from './middlewares/errorHandler.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middlewares
app.use(helmet());
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Rutas
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    message: 'PrivadaPass API is running',
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/viviendas', viviendasRoutes);
app.use('/api/visitantes', visitantesRoutes);
app.use('/api/pases', pasesRoutes);
app.use('/api/accesos', accesosRoutes);
app.use('/api/alertas', alertasRoutes);
app.use('/api/analitica', analiticaRoutes);
app.use('/api/usuarios', usuariosRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada' });
});

// Middleware global de manejo de errores
app.use(errorHandler);

const isMainModule =
  process.argv[1] &&
  path.resolve(process.argv[1]).toLowerCase() ===
    path.resolve(fileURLToPath(import.meta.url)).toLowerCase();

if (isMainModule) {
  app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
  });
}

export default app;
