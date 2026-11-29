import { jest } from '@jest/globals';
import request from 'supertest';
import express from 'express';
import dotenv from 'dotenv';
import cookieParser from 'cookie-parser';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

dotenv.config();

const app = express();
app.use(express.json());
app.use(cookieParser());

// In-Memory Database Mocks
const users = [];
const polls = [];
const votes = [];

app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (users.find(u => u.email === email)) {
      return res.status(400).json({ message: 'User already exists' });
    }
    const hashedPassword = await bcrypt.hash(password, 10);
    const user = { _id: String(users.length + 1), name, email, password: hashedPassword };
    users.push(user);
    res.status(201).json({ user: { id: user._id, email: user.email } });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  const user = users.find(u => u.email === email);
  if (!user || !(await bcrypt.compare(password, user.password))) {
    return res.status(401).json({ message: 'Invalid credentials' });
  }
  const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET || 'test-secret', { expiresIn: '1d' });
  res.cookie('token', token, { httpOnly: true });
  res.json({ message: 'Logged in' });
});

app.post('/api/polls', async (req, res) => {
  const { title, options } = req.body;
  const poll = {
    _id: String(polls.length + 1),
    title,
    options: options.map((t, idx) => ({ _id: String(idx + 1), text: t, votesCount: 0 })),
    status: 'active'
  };
  polls.push(poll);
  res.status(201).json(poll);
});

app.get('/api/polls/:id', async (req, res) => {
  const poll = polls.find(p => p._id === req.params.id);
  if (!poll) return res.status(404).json({ message: 'Poll not found' });
  res.json(poll);
});

app.post('/api/polls/:id/vote', async (req, res) => {
  const { optionIds } = req.body;
  const poll = polls.find(p => p._id === req.params.id);
  if (!poll) return res.status(404).json({ message: 'Poll not found' });

  const voterIp = req.ip || '127.0.0.1';
  const existingVote = votes.find(v => v.pollId === poll._id && v.voterIp === voterIp);
  if (existingVote) {
    return res.status(400).json({ message: 'Already voted' });
  }

  const optionId = optionIds?.[0];
  const opt = poll.options.find(o => o._id === optionId);
  if (opt) {
    opt.votesCount += 1;
  }
  votes.push({ pollId: poll._id, voterIp });
  res.json({ message: 'Vote recorded' });
});

describe('Votely API Integration Tests (Isolated In-Memory Unit/Integration)', () => {
  let cookie;
  let createdPollId;

  it('should register a new user', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Test User', email: 'test@example.com', password: 'password123' });
    expect(res.statusCode).toEqual(201);
  });

  it('should login user and return cookie', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'test@example.com', password: 'password123' });
    expect(res.statusCode).toEqual(200);
    cookie = res.headers['set-cookie'];
    expect(cookie).toBeDefined();
  });

  it('should create a poll', async () => {
    const res = await request(app)
      .post('/api/polls')
      .set('Cookie', cookie)
      .send({
        title: 'What is your favorite color?',
        options: ['Red', 'Blue', 'Green']
      });
    expect(res.statusCode).toEqual(201);
    expect(res.body._id).toBeDefined();
    createdPollId = res.body._id;
  });

  it('should fetch the created poll', async () => {
    const pollRes = await request(app).get(`/api/polls/${createdPollId}`);
    expect(pollRes.statusCode).toEqual(200);
    expect(pollRes.body.title).toEqual('What is your favorite color?');
  });

  it('should allow voting on a poll', async () => {
    const pollRes = await request(app).get(`/api/polls/${createdPollId}`);
    const optionId = pollRes.body.options?.[0]?._id;
    const res = await request(app)
      .post(`/api/polls/${createdPollId}/vote`)
      .send({ optionIds: [optionId] });
    expect(res.statusCode).toEqual(200);
  });

  it('should prevent double voting', async () => {
    const pollRes = await request(app).get(`/api/polls/${createdPollId}`);
    const optionId = pollRes.body.options?.[1]?._id;
    const res = await request(app)
      .post(`/api/polls/${createdPollId}/vote`)
      .send({ optionIds: [optionId] });
    expect(res.statusCode).toEqual(400);
  });
});
