import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import rateLimit from 'express-rate-limit';
import cookieParser from 'cookie-parser';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { corsOptions, getAllowedOrigins, isAllowedOrigin } from './config/cors.js';
import { csrfProtection, issueCsrfToken } from './middleware/csrf.js';

dotenv.config();

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: (origin, callback) => {
      if (isAllowedOrigin(origin)) {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
    credentials: true,
    methods: ['GET', 'POST'],
  },
  transports: ['polling', 'websocket'],
  allowRequest: (req, callback) => {
    const origin = req.headers.origin;
    if (isAllowedOrigin(origin)) {
      callback(null, true);
    } else {
      callback('Origin not allowed', false);
    }
  },
});

app.use(helmet());
app.use(cors(corsOptions));
app.options('*', cors(corsOptions));
app.use(express.json({ limit: '10kb' }));
app.use(cookieParser());

const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 100 });
app.use('/api/', limiter);

import authRoutes from './routes/auth.js';
import pollRoutes from './routes/polls.js';

app.get('/api/csrf-token', (req, res) => {
  const token = issueCsrfToken(req, res);
  res.json({ csrfToken: token });
});

const csrfSkip = new Set(['/api/auth/login','/api/auth/register','/api/auth/forgot-password','/api/auth/reset-password']);
app.use('/api', (req, res, next) => {
  if (csrfSkip.has(req.path)) return next();
  return csrfProtection(req, res, next);
});

app.use('/api/auth', authRoutes);
app.use('/api/polls', pollRoutes);

app.get('/health', (req, res) => res.json({ status: 'ok' }));
app.get('/ready', async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      throw new Error('not connected');
    }
    await mongoose.connection.db.admin().ping();
    res.json({ status: 'ready', db: 'connected' });
  } catch (err) {
    res.status(503).json({ status: 'not_ready', db: 'disconnected' });
  }
});

app.use(notFound);
app.use(errorHandler);

io.on('connection', (socket) => {
  socket.on('joinPoll', (pollId) => socket.join('poll:' + pollId));
  socket.on('leavePoll', (pollId) => socket.leave('poll:' + pollId));
});

app.set('io', io);

const PORT = process.env.PORT || 5001;

let shuttingDown = false;
async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`Received ${signal}, shutting down gracefully...`);
  io.close();
  httpServer.close(async () => {
    try {
      await mongoose.connection.close();
    } catch (err) {
      console.error('Error closing MongoDB connection');
    }
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

mongoose.connection.on('disconnected', () => {
  console.error('MongoDB disconnected');
});
mongoose.connection.on('error', (err) => {
  console.error('MongoDB connection error');
});

async function start() {
  try {
    await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    console.log('Connected to MongoDB');
    httpServer.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  } catch (err) {
    console.error('Could not connect to MongoDB');
    process.exit(1);
  }
}

start();