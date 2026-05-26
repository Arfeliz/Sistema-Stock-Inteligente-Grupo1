import express from 'express';
import cors from 'cors';
import helmet from 'helmet';

import authRouter     from './routes/auth';
import productosRouter from './routes/productos';
import estantesRouter  from './routes/estantes';
import alertasRouter   from './routes/alertas';
import adminRouter     from './routes/admin';
import historialRouter from './routes/historial';
import { errorHandler } from './middleware/errorHandler';

const app = express();

// ── Security & parsing ────────────────────────────────────────────────────────
app.use(helmet());
app.use(cors({
  origin: [
    process.env.FRONTEND_URL ?? 'http://localhost:5174',
    'http://localhost:5173',
    'http://localhost:5174',
  ],
  credentials: true,
}));
app.use(express.json());

// ── Routes ────────────────────────────────────────────────────────────────────
app.use('/api/auth',      authRouter);
app.use('/api/productos', productosRouter);
app.use('/api/estantes',  estantesRouter);
app.use('/api/config',    alertasRouter);
app.use('/api/admin',     adminRouter);
app.use('/api/historial', historialRouter);

// ── Health check ──────────────────────────────────────────────────────────────
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ── Global error handler ──────────────────────────────────────────────────────
app.use(errorHandler);

export default app;
