import { DatabaseSync } from 'node:sqlite';
import { scryptSync, randomBytes, timingSafeEqual } from 'node:crypto';

export class AppError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const fail = (status, message) => { throw new AppError(status, message); };
const FIELDS = ['code', 'name', 'venue', 'category', 'startsAt', 'price', 'seats'];
const hash = (password, salt) => scryptSync(password, salt, 32);
const isCount = (n) => Number.isInteger(n) && n >= 1;

export function createService(path, now = () => new Date()) {
  const db = new DatabaseSync(path);
  db.exec(`
    CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, email TEXT UNIQUE, salt BLOB, hash BLOB, role TEXT);
    CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY, code TEXT UNIQUE, name TEXT, venue TEXT,
      category TEXT, startsAt TEXT, price REAL, seats INTEGER);
    CREATE TABLE IF NOT EXISTS bookings(id INTEGER PRIMARY KEY, userId INTEGER, eventId INTEGER,
      tickets INTEGER, total REAL, bookedAt TEXT, status TEXT);`);
  const get = (sql, ...a) => db.prepare(sql).get(...a);
  const all = (sql, ...a) => db.prepare(sql).all(...a);
  const run = (sql, ...a) => db.prepare(sql).run(...a);
  const atomic = (work) => {
    db.exec('BEGIN IMMEDIATE');
    try { const result = work(); db.exec('COMMIT'); return result; }
    catch (e) { db.exec('ROLLBACK'); throw e; }
  };
  const getEvent = (id) => get('SELECT * FROM events WHERE id=?', id) ?? fail(404, 'Event not found');
  const getBooking = (id) => get('SELECT * FROM bookings WHERE id=?', id) ?? fail(404, 'Booking not found');
  const started = (e) => new Date(e.startsAt) <= now();

  function validate(e) {
    for (const f of ['code', 'name', 'venue', 'category'])
      if (typeof e[f] !== 'string' || !e[f].trim()) fail(400, `${f} is required`);
    if (Number.isNaN(Date.parse(e.startsAt))) fail(400, 'startsAt must be a valid date');
    if (!Number.isFinite(e.price) || e.price < 0) fail(400, 'price must be 0 or more');
    if (!Number.isInteger(e.seats) || e.seats < 0) fail(400, 'seats must be a whole number');
    return FIELDS.map((f) => (f === 'startsAt' ? new Date(e[f]).toISOString() : e[f]));
  }
  function save(sql, values) {
    try { return run(sql, ...values); }
    catch (e) { if (/UNIQUE/.test(e.message)) fail(409, 'Event code already exists'); throw e; }
  }

  return {
    register(email, password, role = 'user') {
      if (!/^\S+@\S+\.\S+$/.test(email) || typeof password !== 'string' || password.length < 8)
        fail(400, 'Valid email and password of 8+ characters required');
      if (get('SELECT 1 FROM users WHERE email=?', email)) fail(409, 'Email already registered');
      const salt = randomBytes(16);
      const r = run('INSERT INTO users(email,salt,hash,role) VALUES(?,?,?,?)', email, salt, hash(password, salt), role);
      return { id: Number(r.lastInsertRowid), email, role };
    },
    login(email, password) {
      const u = get('SELECT * FROM users WHERE email=?', String(email));
      if (!u || !timingSafeEqual(hash(String(password), u.salt), u.hash)) fail(401, 'Invalid credentials');
      return { id: u.id, email: u.email, role: u.role };
    },
    getEvent,
    addEvent(data) {
      const r = save(`INSERT INTO events(${FIELDS}) VALUES(?,?,?,?,?,?,?)`, validate(data));
      return getEvent(r.lastInsertRowid);
    },
    updateEvent(id, changes) {
      const values = validate({ ...getEvent(id), ...changes });
      save(`UPDATE events SET ${FIELDS.map((f) => `${f}=?`)} WHERE id=?`, [...values, id]);
      return getEvent(id);
    },
    deleteEvent(id) {
      getEvent(id);
      if (get("SELECT 1 FROM bookings WHERE eventId=?", id)) fail(409, 'Event has bookings and cannot be deleted');
      run('DELETE FROM events WHERE id=?', id);
    },
    search({ name, venue, category, from, to, minPrice, maxPrice } = {}) {
      const end = to?.length === 10 ? `${to}T23:59:59.999Z` : to;
      const has = (text, part) => !part || text.toLowerCase().includes(part.toLowerCase());
      return all('SELECT * FROM events ORDER BY startsAt').filter((e) =>
        !started(e) && has(e.name, name) && has(e.venue, venue) &&
        (!category || e.category === category) &&
        (!from || new Date(e.startsAt) >= new Date(from)) &&
        (!end || new Date(e.startsAt) <= new Date(end)) &&
        (!minPrice || e.price >= Number(minPrice)) && (!maxPrice || e.price <= Number(maxPrice)));
    },
    addSeats(id, seats) {
      if (!isCount(seats)) fail(400, 'seats must be a whole number of at least 1');
      getEvent(id);
      run('UPDATE events SET seats=seats+? WHERE id=?', seats, id);
      return getEvent(id);
    },
    book(userId, eventId, tickets) {
      return atomic(() => {
        const e = getEvent(eventId);
        if (!isCount(tickets)) fail(400, 'tickets must be a whole number of at least 1');
        if (started(e)) fail(400, 'Event has already started');
        if (tickets > e.seats) fail(400, 'Not enough seats available');
        run('UPDATE events SET seats=seats-? WHERE id=?', tickets, eventId);
        const r = run("INSERT INTO bookings(userId,eventId,tickets,total,bookedAt,status) VALUES(?,?,?,?,?,'confirmed')",
          userId, eventId, tickets, e.price * tickets, now().toISOString());
        return getBooking(r.lastInsertRowid);
      });
    },
    myBookings: (userId) => all(`SELECT b.*, e.name AS eventName, e.startsAt FROM bookings b
      JOIN events e ON e.id=b.eventId WHERE userId=? ORDER BY b.id DESC`, userId),
    cancel(userId, id) {
      return atomic(() => {
        const b = getBooking(id);
        if (b.userId !== userId) fail(403, 'Not your booking');
        if (b.status === 'cancelled') fail(400, 'Booking already cancelled');
        if (started(getEvent(b.eventId))) fail(400, 'Event has already started');
        run("UPDATE bookings SET status='cancelled' WHERE id=?", id);
        run('UPDATE events SET seats=seats+? WHERE id=?', b.tickets, b.eventId);
        return getBooking(id);
      });
    },
  };
}
