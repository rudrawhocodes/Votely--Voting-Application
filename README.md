# Votely — Secure MERN Polling & Voting Platform

Votely is a modern, production-grade polling and voting platform engineered with the MERN stack (MongoDB, Express, React, Node.js), Vite, and Tailwind CSS. It features secure cookie-based authentication, real-time Socket.IO updates, poll scheduling & lazy expiration, multiple-choice voting, anonymized results, categories & tags, QR code sharing, comments & reactions, creator dashboard analytics, and CSV/JSON data export.

## Architecture & Tech Stack

- **Backend**: Node.js, Express, Mongoose, Socket.IO, Nodemailer, JSON Web Tokens (JWT) in httpOnly cookies, bcryptjs.
- **Frontend**: React, Vite, Tailwind CSS, Lucide icons.
- **Database**: MongoDB with compound indexes for high performance and unique voting integrity.

## Quick Start (Local Development)

1. **Prerequisites**: Node.js (v18+) and MongoDB Community Server running locally on port 27017.
2. **Environment Setup**:
   Copy `.env.example` to `server/.env` and configure values.
3. **Install Dependencies**:
   ```bash
   cd server && npm install
   cd ../client && npm install
   ```
4. **Run Tests**:
   ```bash
   cd server && npm test
   ```
5. **Start Development Servers**:
   - Backend (Port 5001): `cd server && npm run dev`
   - Frontend (Port 5173): `cd client && npm run dev`

## Docker Deployment

```bash
docker-compose up --build
```
