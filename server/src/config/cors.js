const DEV_ORIGIN = 'http://localhost:5173';

export function getAllowedOrigins() {
  const origins = new Set();
  const clientOrigin = process.env.CLIENT_ORIGIN;
  if (clientOrigin) {
    origins.add(clientOrigin);
  }
  if (process.env.NODE_ENV !== 'production') {
    origins.add(DEV_ORIGIN);
  }
  return [...origins].filter(Boolean);
}

export function isAllowedOrigin(origin) {
  if (!origin) return true; // non-browser / same-origin requests
  return getAllowedOrigins().includes(origin);
}

export const corsOptions = {
  origin: (origin, callback) => {
    if (isAllowedOrigin(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  optionsSuccessStatus: 204,
};