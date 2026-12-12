import express from 'express';
import jwt from 'jsonwebtoken';
import { createService } from './service.js';

const { JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD, PORT = 3000 } = process.env;
if (!JWT_SECRET) throw new Error('Set JWT_SECRET');
const s = createService(process.env.DB_PATH ?? 'tickets.db');
if (ADMIN_EMAIL && ADMIN_PASSWORD) {
  try { s.register(ADMIN_EMAIL, ADMIN_PASSWORD, 'admin'); }
  catch (e) { if (e.status !== 409) throw e; }
}

const app = express();
app.use(express.json());
const session = (user) => ({ user, token: jwt.sign(user, JWT_SECRET, { expiresIn: '8h' }) });
const auth = (req, res, next) => {
  try { req.user = jwt.verify(req.headers.authorization?.split(' ')[1], JWT_SECRET); next(); }
  catch { res.status(401).json({ error: 'Login required' }); }
};
const admin = (req, res, next) =>
  req.user.role === 'admin' ? next() : res.status(403).json({ error: 'Admin only' });
const id = (req) => Number(req.params.id);

app.post('/api/auth/register', (req, res) =>
  res.status(201).json(session(s.register(req.body?.email, req.body?.password))));
app.post('/api/auth/login', (req, res) => res.json(session(s.login(req.body?.email, req.body?.password))));
app.use('/api', auth);
app.get('/api/events', (req, res) => res.json(s.search()));
app.get('/api/events/search', (req, res) => res.json(s.search(req.query)));
app.post('/api/events', admin, (req, res) => res.status(201).json(s.addEvent(req.body ?? {})));
app.put('/api/events/:id', admin, (req, res) => res.json(s.updateEvent(id(req), req.body ?? {})));
app.delete('/api/events/:id', admin, (req, res) => { s.deleteEvent(id(req)); res.sendStatus(204); });
app.post('/api/events/:id/book', (req, res) =>
  res.status(201).json(s.book(req.user.id, id(req), req.body?.tickets)));
app.post('/api/events/:id/add-seats', admin, (req, res) => res.json(s.addSeats(id(req), req.body?.seats)));
app.get('/api/bookings/me', (req, res) => res.json(s.myBookings(req.user.id)));
app.post('/api/bookings/:id/cancel', (req, res) => res.json(s.cancel(req.user.id, id(req))));
app.use((err, req, res, next) =>
  res.status(err.status ?? 500).json({ error: err.status ? err.message : 'Server error' }));
app.listen(PORT, () => console.log(`API on ${PORT}`));
