import { useState } from 'react';

const FIELDS = [['code', 'text'], ['name', 'text'], ['venue', 'text'], ['category', 'text'],
  ['startsAt', 'datetime-local'], ['price', 'number'], ['seats', 'number']];
const local = (iso) => iso ? new Date(new Date(iso) - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '';

export default function EventForm({ event, onSave, onClose }) {
  const [form, setForm] = useState({ ...event, startsAt: local(event.startsAt) });
  const submit = (e) => {
    e.preventDefault();
    onSave({ ...form, price: Number(form.price), seats: Number(form.seats),
      startsAt: new Date(form.startsAt).toISOString() });
  };
  return (
    <form onSubmit={submit} className="mb-6 grid gap-3 sm:grid-cols-2">
      {FIELDS.map(([key, type]) => (
        <label key={key}>{key === 'startsAt' ? 'Starts at' : key[0].toUpperCase() + key.slice(1)}
          <input required type={type} min="0" value={form[key] ?? ''} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
        </label>
      ))}
      <button>Save event</button><button type="button" onClick={onClose}>Close</button>
    </form>
  );
}
