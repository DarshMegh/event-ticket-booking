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
      <h1 className="text-5xl font-bold">Box<span className="text-rose-600">Office</span></h1>
      <input name="email" type="email" placeholder="Email" required />
      <input name="password" type="password" placeholder="Password (8+ characters)" minLength="8" required />
      <button value="login">Log in</button><button value="register">Create account</button>
      <p role="alert">{error}</p>
    </form>
  );
}

const POSTERS = { concert: 'from-fuchsia-600 to-indigo-900', sports: 'from-emerald-500 to-teal-900',
  theatre: 'from-amber-500 to-red-900', conference: 'from-sky-500 to-slate-900' };

function EventCard({ event, isAdmin, act, onEdit }) {
  const [tickets, setTickets] = useState(1);
  const [extra, setExtra] = useState(10);
  const state = bookState(event);
  return (
    <li className="flex flex-col overflow-hidden rounded-xl bg-white shadow-md">
      <div className={`flex aspect-[4/5] flex-col justify-end bg-gradient-to-br p-4 text-white ${POSTERS[event.category.toLowerCase()] ?? 'from-rose-500 to-purple-900'}`}>
        <h2 className="break-words text-3xl font-bold leading-tight">{event.name}</h2>
        <p className="capitalize">{event.category}</p>
      </div>
      <div className="grid gap-2 p-3">
        <p className="font-bold">{when(event.startsAt)}</p>
        <p className="text-gray-600">{event.venue}</p>
        <p>₹{event.price} <span className="text-sm text-gray-600">({event.seats} seats left)</span></p>
        <div className="flex gap-2">
          <input className="!w-20" aria-label="Tickets" type="number" min="1" max={event.seats} value={tickets} onChange={(e) => setTickets(e.target.value)} />
          <button className="flex-1 capitalize" disabled={state !== 'open'} onClick={() => act(`/events/${event.id}/book`, 'POST', { tickets: Number(tickets) }, 'Booked')}>
            {state === 'open' ? 'Book' : state}
          </button>
        </div>
        {isAdmin && <details>
          <summary className="cursor-pointer text-sm">Manage event</summary>
          <div className="mt-2 grid gap-2">
            <input aria-label="Seats to add" type="number" min="1" value={extra} onChange={(e) => setExtra(e.target.value)} />
            <button onClick={() => act(`/events/${event.id}/add-seats`, 'POST', { seats: Number(extra) }, 'Seats added')}>Add seats</button>
            <button onClick={() => onEdit(event)}>Edit</button>
            <button onClick={() => act(`/events/${event.id}`, 'DELETE', undefined, 'Deleted')}>Delete</button>
          </div>
        </details>}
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
    <>
    <header className="sticky top-0 z-10 bg-white shadow">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 p-3">
        <strong className="text-2xl">Box<span className="text-rose-600">Office</span></strong>
        <input className="min-w-40 flex-1" aria-label="Search events" placeholder="Search for concerts, plays and sports"
          value={filters.name ?? ''} onChange={(e) => { setFilters({ ...filters, name: e.target.value }); if (page !== 'events') go('events'); }} />
        <button onClick={logout}>Log out</button>
      </div>
      <nav className="bg-slate-800">
        <div className="mx-auto flex max-w-6xl flex-wrap gap-2 px-3 py-2">
          <button className="nav" onClick={() => go('events')}>Events</button>
          <button className="nav" onClick={() => go('bookings')}>My Bookings</button>
          {isAdmin && <button className="nav" onClick={() => setEditing({})}>Add event</button>}
        </div>
      </nav>
    </header>
    <main className="mx-auto max-w-6xl p-4">
      <p role="status" className="mb-3">{message}</p>
      {editing && <EventForm key={editing.id ?? 'new'} event={editing} onClose={() => setEditing(null)}
        onSave={(body) => act(editing.id ? `/events/${editing.id}` : '/events', editing.id ? 'PUT' : 'POST', body, 'Event saved')} />}
      {page === 'events' && (<>
        <div className="mb-3 flex flex-wrap gap-2">
          {['', 'concert', 'sports', 'theatre', 'conference'].map((c) => (
            <button key={c} className={`chip capitalize ${(filters.category ?? '') === c ? '!bg-rose-600 !text-white' : ''}`}
              onClick={() => setFilters({ ...filters, category: c })}>{c || 'All'}</button>
          ))}
        </div>
        <details className="mb-4"><summary className="cursor-pointer">More filters</summary>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
          {[['venue'], ['from', 'date'], ['to', 'date'], ['minPrice', 'number'], ['maxPrice', 'number']].map(([key, type]) => (
            <label key={key}>{{ minPrice: 'Min price', maxPrice: 'Max price' }[key] ?? key[0].toUpperCase() + key.slice(1)}
              <input type={type} onChange={(e) => setFilters({ ...filters, [key]: e.target.value })} />
            </label>
          ))}
        </div>
        </details>
      </>)}
      {!items.length && <p>{page === 'events' ? 'No upcoming events match.' : 'No bookings yet.'}</p>}
      <ul className={page === 'events' ? 'grid grid-cols-1 gap-5 sm:grid-cols-3 lg:grid-cols-4' : 'grid gap-4'}>
        {page === 'events'
          ? items.map((e) => <EventCard key={e.id} event={e} isAdmin={isAdmin} act={act} onEdit={setEditing} />)
          : items.filter((b) => b.eventName).map((b) => (
            <li key={b.id} className="rounded-xl border-l-8 border-rose-600 bg-white p-4 shadow">
              <h2 className="text-xl font-bold">{b.eventName}</h2>
              <p>{when(b.startsAt)}, {b.tickets} tickets, ₹{b.total}, {b.status}</p>
              {canCancel(b) && <button onClick={() => act(`/bookings/${b.id}/cancel`, 'POST', undefined, 'Cancelled')}>Cancel</button>}
            </li>
          ))}
      </ul>
    </main>
    </>
  );
}

createRoot(document.getElementById('root')).render(<App />);
