import React, { createContext, useContext, useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Coins, CreditCard, MapPin, Pencil, Plus, RefreshCw, Search, Users, X } from 'lucide-react';
import { fetchDashboardMembers, fetchDashboardUsage, saveDashboardMember } from '../lib/api.js';
import './dashboard-usage.css';

const DashboardContext = createContext(null);
const blankMember = { name: '', email: '', location: '', latitude: '', longitude: '' };
const number = new Intl.NumberFormat();

function DashboardProvider({ manage, children }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const refresh = () => setRevision(value => value + 1);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    (manage ? fetchDashboardMembers : fetchDashboardUsage)(controller.signal)
      .then(value => { if (!controller.signal.aborted) setData(value); })
      .catch(error => { if (!controller.signal.aborted) setError(error.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [manage, revision]);

  return <DashboardContext.Provider value={{ data, error, loading, refresh }}>{children}</DashboardContext.Provider>;
}

function MemberEditor({ member, onClose }) {
  const { refresh } = useContext(DashboardContext);
  const editing = Boolean(member);
  const [fields, setFields] = useState(member ?? blankMember);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    setPending(true);
    setError('');
    try {
      await saveDashboardMember({
        ...fields,
        latitude: fields.latitude == null || fields.latitude === '' ? null : Number(fields.latitude),
        longitude: fields.longitude == null || fields.longitude === '' ? null : Number(fields.longitude)
      }, editing);
      refresh();
      onClose();
    } catch (error) {
      setError(error.message);
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="usage-panel usage-editor" onSubmit={submit}>
      <div className="usage-toolbar">
        <h2>{editing ? 'Edit user' : 'Add user'}</h2>
        <button type="button" className="usage-button" onClick={onClose} disabled={pending} aria-label="Close editor"><X size={16} /></button>
      </div>
      <div className="usage-fields">
        {[
          ['name', 'Display name', 'text'],
          ['email', 'Email', 'email'],
          ['location', 'Office or city', 'text'],
          ['latitude', 'Latitude', 'number'],
          ['longitude', 'Longitude', 'number']
        ].map(([key, label, type]) => (
          <label key={key}>{label}
            <input type={type} step={type === 'number' ? 'any' : undefined} required={key === 'email'}
              readOnly={key === 'email' && editing} value={fields[key] ?? ''}
              onChange={event => setFields({ ...fields, [key]: event.target.value })} />
          </label>
        ))}
      </div>
      <p className="usage-muted">Add both coordinates to show this office on the map.</p>
      {error && <p role="alert" className="usage-error">{error}</p>}
      <button className="usage-button usage-primary" disabled={pending}>{pending ? 'Saving…' : editing ? 'Save changes' : 'Approve email'}</button>
    </form>
  );
}

function LocationMap({ rows }) {
  const [selection, setSelection] = useState('');
  const sites = [...new Map(rows
    .filter(user => user.location && Number.isFinite(user.latitude) && Number.isFinite(user.longitude))
    .map(user => [JSON.stringify([user.location, user.latitude, user.longitude]), user])).entries()];
  const office = sites.find(([key]) => key === selection)?.[1] ?? sites[0]?.[1];
  const bounds = office ? [office.longitude - .12, office.latitude - .08, office.longitude + .12, office.latitude + .08] : [102, 10, 108, 15];
  const query = new URLSearchParams({ bbox: bounds.join(','), layer: 'mapnik' });
  if (office) query.set('marker', [office.latitude, office.longitude].join(','));
  return (
    <aside className="usage-panel usage-map">
      <div className="usage-toolbar"><h2><MapPin size={17} /> Office map</h2></div>
      {sites.length > 0 ? (
        <label className="usage-map-label">Office
          <select value={sites.some(([id]) => id === selection) ? selection : sites[0][0]} onChange={event => setSelection(event.target.value)}>
            {sites.map(([id, user]) => <option key={id} value={id}>{user.location}</option>)}
          </select>
        </label>
      ) : <p className="usage-muted">No office locations have been added.</p>}
      <iframe title={office ? `Map of ${office.location}` : 'Map of Cambodia'} loading="lazy"
        referrerPolicy="no-referrer" src={`https://www.openstreetmap.org/export/embed.html?${query}`} />
    </aside>
  );
}

function DashboardContent({ manage }) {
  const { data, error, loading, refresh } = useContext(DashboardContext);
  const [editor, setEditor] = useState(undefined);
  const [filter, setFilter] = useState('');
  const reduceMotion = useReducedMotion();
  const rows = (manage ? data?.members : data?.users) || [];
  const query = filter.trim().toLowerCase();
  const matching = rows.filter(user => [user.name, user.email, user.location].some(value => value?.toLowerCase().includes(query)));
  const cards = data ? (manage ? [
    ['Approved users', rows.length, Users],
    ['Have signed in', rows.filter(user => user.signedIn).length, CreditCard],
    ['Awaiting first sign-in', rows.filter(user => !user.signedIn).length, Coins]
  ] : [
    ...(data.admin ? [['Total Credit', data.totalCredit ?? 'Unavailable', CreditCard, 'ScrapeCreators team balance remaining']] : []),
    ['Total Use Credit', data.totalCreditsUsed, Coins, 'ScrapeCreators charges recorded by ContentPulse'],
    ['Signed-in users', rows.length, Users, 'Users in this report']
  ]) : [];

  return (
    <motion.section className="usage-dashboard"
      initial={reduceMotion ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduceMotion ? 0 : .24 }}>
      <div className="usage-toolbar usage-top">
        <div><h2>{manage ? 'Dashboard access' : 'Credit overview'}</h2></div>
        <div className="usage-actions">
          <button className="usage-button" disabled={loading} onClick={refresh}><RefreshCw size={15} /> Refresh data</button>
          {manage && <button className="usage-button usage-primary" onClick={() => setEditor(null)}><Plus size={16} /> Add user</button>}
        </div>
      </div>
      {error && <p role="alert" className="usage-error">{error}</p>}
      {loading && !data && <p role="status" className="usage-muted">Loading dashboard…</p>}
      {data && <div className="usage-cards">
        {cards.map(([label, value, Icon, helper]) => <div className="usage-panel usage-card" key={label}>
          <span className="usage-card-icon"><Icon size={19} /></span><span>{label}</span>
          <strong>{typeof value === 'number' ? number.format(value) : value ?? '—'}</strong>
          {helper && <small>{helper}</small>}
        </div>)}
      </div>}
      {manage && editor !== undefined && <MemberEditor key={editor?.email ?? 'new'} member={editor} onClose={() => setEditor(undefined)} />}
      {data && <div className="usage-grid">
        <section className="usage-panel usage-directory">
          <div className="usage-toolbar">
            <h2>{manage ? 'User directory' : 'Total Use Credit by User'}</h2>
            <label className="usage-search"><Search size={16} /><input aria-label="Search users" placeholder="Search users" value={filter}
              onChange={event => setFilter(event.target.value)} /></label>
          </div>
          <div className="usage-table-scroll">
            <table>
              <thead><tr><th scope="col">Name</th><th scope="col">{manage ? 'Access' : 'Last sign-in'}</th>
                <th scope="col">{manage ? 'Actions' : 'Credits used'}</th></tr></thead>
              <tbody>
                {matching.map(user => <tr key={user.email}>
                  <td><strong>{user.name || user.email}</strong>{user.name && <small>{user.email}</small>}{user.location && <small>{user.location}</small>}</td>
                  <td>{manage ? <span className={`usage-status ${user.signedIn ? 'usage-active' : ''}`}>{user.signedIn ? 'Signed in' : 'Approved'}</span>
                    : user.lastLogin ? new Date(user.lastLogin).toLocaleString() : '—'}</td>
                  <td>{manage ? <button className="usage-button" onClick={() => setEditor(user)} aria-label={`Edit ${user.name || user.email}`}><Pencil size={14} /> Edit</button>
                    : <><strong>{number.format(user.credits)}</strong><small>{number.format(user.lookups)} lookups</small></>}</td>
                </tr>)}
                {!matching.length && <tr><td colSpan={3}>No matching users.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
        <LocationMap rows={rows} />
      </div>}
    </motion.section>
  );
}

export default function DashboardUsagePage({ manage = false }) {
  return <DashboardProvider manage={manage}><DashboardContent manage={manage} /></DashboardProvider>;
}
