import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { api } from './api.js';
import { bookState, canCancel, toQuery } from './rules.js';
import EventForm from './Admin.jsx';
import './index.css';

const when = (iso) => new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });

function Login({ onLogin }) {
  const [error, setError] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    const action = e.nativeEvent.submitter.value;
    try {
      const { token, user } = await api(`/auth/${action}`, { method: 'POST', body: Object.fromEntries(new FormData(e.target)) });
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(user));
      onLogin(user);
    } catch (err) { setError(err.message); }
  };
  return (
    <form onSubmit={submit} className="mx-auto mt-24 grid max-w-sm gap-3 p-4">
      <h1 className="text-5xl font-bold">Box Office</h1>
      <input name="email" type="email" placeholder="Email" required />
      <input name="password" type="password" placeholder="Password (8+ characters)" minLength="8" required />
      <button value="login">Log in</button><button value="register">Create account</button>
      <p role="alert">{error}</p>
    </form>
  );
}

function EventCard({ event, isAdmin, act, onEdit }) {
  const [tickets, setTickets] = useState(1);
  const [extra, setExtra] = useState(10);
  const state = bookState(event);
  return (
    <li className="flex flex-col rounded-xl bg-indigo-50 text-indigo-950 sm:flex-row">
      <div className="flex-1 p-4">
        <h2 className="text-2xl font-bold">{event.name}</h2>
        <p>{event.venue}, {when(event.startsAt)}</p>
        <p>{event.category}, {event.seats} seats left</p>
      </div>
      <div className="grid gap-2 border-t-2 border-dashed border-indigo-300 p-4 sm:w-52 sm:border-l-2 sm:border-t-0">
        <strong className="text-xl">₹{event.price}</strong>
        <input aria-label="Tickets" type="number" min="1" max={event.seats} value={tickets} onChange={(e) => setTickets(e.target.value)} />
        <button disabled={state !== 'open'} onClick={() => act(`/events/${event.id}/book`, 'POST', { tickets: Number(tickets) }, 'Booked')}>
          {state === 'open' ? 'Book' : state}
        </button>
        {isAdmin && <>
          <input aria-label="Seats to add" type="number" min="1" value={extra} onChange={(e) => setExtra(e.target.value)} />
          <button onClick={() => act(`/events/${event.id}/add-seats`, 'POST', { seats: Number(extra) }, 'Seats added')}>Add seats</button>
          <button onClick={() => onEdit(event)}>Edit</button>
          <button onClick={() => act(`/events/${event.id}`, 'DELETE', undefined, 'Deleted')}>Delete</button>
        </>}
      </div>
    </li>
  );
}

function App() {
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('user')));
  const [page, setPage] = useState('events');
  const [items, setItems] = useState([]);
  const [filters, setFilters] = useState({});
  const [editing, setEditing] = useState(null);
  const [message, setMessage] = useState('');
  const logout = () => { localStorage.clear(); setUser(null); };
  const load = async () => {
    try { setItems(await api(page === 'events' ? '/events/search' + toQuery(filters) : '/bookings/me')); }
    catch (e) { e.message === 'Login required' ? logout() : setMessage(e.message); }
  };
  useEffect(() => { if (user) load(); }, [user, page, filters]);
  const act = async (path, method, body, done) => {
    try { await api(path, { method, body }); setMessage(done); setEditing(null); await load(); }
    catch (e) { setMessage(e.message); }
  };
  const go = (next) => { setItems([]); setPage(next); setMessage(''); };
  if (!user) return <Login onLogin={setUser} />;
  const isAdmin = user.role === 'admin';
  return (
    <main className="mx-auto max-w-3xl p-4">
      <nav className="mb-6 flex flex-wrap gap-2">
        <button onClick={() => go('events')}>Events</button>
        <button onClick={() => go('bookings')}>My Bookings</button>
        {isAdmin && <button onClick={() => setEditing({})}>Add event</button>}
        <button onClick={logout}>Log out</button>
      </nav>
      <p role="status" className="mb-3">{message}</p>
      {editing && <EventForm key={editing.id ?? 'new'} event={editing} onClose={() => setEditing(null)}
        onSave={(body) => act(editing.id ? `/events/${editing.id}` : '/events', editing.id ? 'PUT' : 'POST', body, 'Event saved')} />}
      {page === 'events' && (
        <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {[['name'], ['venue'], ['category'], ['from', 'date'], ['to', 'date'], ['minPrice', 'number'], ['maxPrice', 'number']].map(([key, type]) => (
            <label key={key}>{{ minPrice: 'Min price', maxPrice: 'Max price' }[key] ?? key[0].toUpperCase() + key.slice(1)}
              <input type={type} onChange={(e) => setFilters({ ...filters, [key]: e.target.value })} />
            </label>
          ))}
        </div>
      )}
      {!items.length && <p>{page === 'events' ? 'No upcoming events match.' : 'No bookings yet.'}</p>}
      <ul className="grid gap-4">
        {page === 'events'
          ? items.map((e) => <EventCard key={e.id} event={e} isAdmin={isAdmin} act={act} onEdit={setEditing} />)
          : items.filter((b) => b.eventName).map((b) => (
            <li key={b.id} className="rounded-xl bg-indigo-50 p-4 text-indigo-950">
              <h2 className="text-xl font-bold">{b.eventName}</h2>
              <p>{when(b.startsAt)}, {b.tickets} tickets, ₹{b.total}, {b.status}</p>
              {canCancel(b) && <button onClick={() => act(`/bookings/${b.id}/cancel`, 'POST', undefined, 'Cancelled')}>Cancel</button>}
            </li>
          ))}
      </ul>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);
