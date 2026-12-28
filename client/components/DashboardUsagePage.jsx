import React, { createContext, useContext, useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Coins, CreditCard, Pencil, Plus, RefreshCw, Search, Trash2, Users, X } from 'lucide-react';
import { deleteDashboardMember, fetchDashboardMembers, fetchDashboardUsage, saveDashboardMember } from '../lib/api.js';
import './dashboard-usage.css';

const DashboardContext = createContext(null);
const blankMember = { name: '', email: '', role: 'User' };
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
  const [fields, setFields] = useState(member ? { name: member.name, email: member.email, role: member.role || 'User' } : blankMember);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    setPending(true);
    setError('');
    try {
      await saveDashboardMember(fields, editing);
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
          ['email', 'Email', 'email']
        ].map(([key, label, type]) => (
          <label key={key}>{label}
            <input type={type} required={key === 'email'}
              readOnly={key === 'email' && editing} value={fields[key] ?? ''}
              onChange={event => setFields({ ...fields, [key]: event.target.value })} />
          </label>
        ))}
        <label>Dashboard role
          <select value={fields.role} disabled={member?.isPrimaryAdmin || pending} onChange={event => setFields({ ...fields, role: event.target.value })}>
            <option value="User">User</option>
            <option value="Admin">Admin</option>
          </select>
        </label>
      </div>
      <p className="usage-muted">Admin: manage dashboard access and view team usage. User: use the dashboard and view their own usage.</p>
      {error && <p role="alert" className="usage-error">{error}</p>}
      <button className="usage-button usage-primary" disabled={pending}>{pending ? 'Saving…' : editing ? 'Save changes' : 'Approve email'}</button>
    </form>
  );
}

function DashboardContent({ manage }) {
  const { data, error, loading, refresh } = useContext(DashboardContext);
  const [editor, setEditor] = useState(undefined);
  const [filter, setFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [deletingEmail, setDeletingEmail] = useState('');
  const [actionError, setActionError] = useState('');
  const reduceMotion = useReducedMotion();

  async function removeUser(user) {
    const label = user.name || user.email;
    if (!window.confirm(`Remove "${label}" (${user.email}) and revoke their active sessions?`)) return;
    setDeletingEmail(user.email);
    setActionError('');
    try {
      await deleteDashboardMember(user.email);
      refresh();
    } catch (err) {
      setActionError(err.message || 'Failed to delete user.');
    } finally {
      setDeletingEmail('');
    }
  }
  const rows = (manage ? data?.members : data?.users) || [];
  const query = filter.trim().toLowerCase();
  const matching = rows.filter(user => (roleFilter === 'all' || !manage || (user.role || 'User') === roleFilter) && [user.name, user.email].some(value => value?.toLowerCase().includes(query)));
  const cards = data ? (manage ? [
    ['Approved users', rows.length, Users],
    ['Have signed in', rows.filter(user => user.signedIn).length, CreditCard],
    ['Awaiting first sign-in', rows.filter(user => !user.signedIn).length, Coins]
  ] : [
    ...(data.admin ? [['Total Credit', data.totalCredit ?? 'Unavailable', CreditCard, 'ScrapeCreators team balance remaining']] : []),
    ['Total Use Credit', data.totalCreditsUsed, Coins, 'ScrapeCreators charges recorded by ContentPulse'],
    ['Users in report', rows.length, Users, 'Users with recorded dashboard access']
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
      {(error || actionError) && <p role="alert" className="usage-error">{actionError || error}</p>}
      {loading && !data && <p role="status" className="usage-muted">Loading dashboard…</p>}
      {data && <div className="usage-cards">
        {cards.map(([label, value, Icon, helper]) => <div className="usage-panel usage-card" key={label}>
          <span className="usage-card-icon"><Icon size={19} /></span><span>{label}</span>
          <strong>{typeof value === 'number' ? number.format(value) : value ?? '—'}</strong>
          {helper && <small>{helper}</small>}
        </div>)}
      </div>}
      {manage && editor !== undefined && <MemberEditor key={editor?.email ?? 'new'} member={editor} onClose={() => setEditor(undefined)} />}
      {data && <section className="usage-panel usage-directory">
          <div className="usage-toolbar">
            <h2>{manage ? 'User directory' : 'Total Use Credit by User'}</h2>
            {manage && <label className="usage-search">Role <select aria-label="Filter users by role" value={roleFilter} onChange={event => setRoleFilter(event.target.value)}><option value="all">All roles</option><option value="Admin">Admin</option><option value="User">User</option></select></label>}
            <label className="usage-search"><Search size={16} /><input aria-label="Search users" placeholder="Search users" value={filter}
              onChange={event => setFilter(event.target.value)} /></label>
          </div>
          <div className="usage-table-scroll">
            <table>
              <thead><tr>
                <th scope="col">Name</th>
                {manage && <th scope="col">Role</th>}
                <th scope="col">{manage ? 'Status' : 'Last sign-in'}</th>
                {manage && <th scope="col">Usage</th>}
                <th scope="col">{manage ? 'Actions' : 'Credits used'}</th>
              </tr></thead>
              <tbody>
                {matching.map(user => <tr key={user.email}>
                  <td><strong>{user.name || user.email}</strong>{user.name && <small>{user.email}</small>}</td>
                  {manage && <td><span className={`usage-status ${user.role === 'Admin' ? 'usage-admin' : ''}`}>{user.isPrimaryAdmin ? 'Primary Admin' : user.role || 'User'}</span></td>}
                  <td>{manage ? (
                    <>
                      <span className={`usage-status ${user.signedIn ? 'usage-active' : ''}`}>{user.signedIn ? 'Has signed in' : 'Approved'}</span>
                      {user.lastLogin && <small>{new Date(user.lastLogin).toLocaleDateString()}</small>}
                    </>
                  ) : user.lastLogin ? new Date(user.lastLogin).toLocaleString() : '—'}</td>
                  {manage && <td><strong>{number.format(user.credits || 0)}</strong><small>{number.format(user.lookups || 0)} lookups</small></td>}
                  <td>{manage ? (
                    <div className="usage-actions" style={{ justifyContent: 'flex-end' }}>
                      <button className="usage-button" onClick={() => setEditor(user)} aria-label={`Edit ${user.name || user.email}`}><Pencil size={14} /> Edit</button>
                      {!user.isPrimaryAdmin && (
                        <button
                          className="usage-button"
                          style={{ color: '#c8102e', borderColor: '#fecdd3' }}
                          disabled={deletingEmail === user.email}
                          onClick={() => removeUser(user)}
                          aria-label={`Remove ${user.name || user.email}`}
                        >
                          <Trash2 size={14} /> {deletingEmail === user.email ? '…' : 'Remove'}
                        </button>
                      )}
                    </div>
                  ) : <><strong>{number.format(user.credits)}</strong><small>{number.format(user.lookups)} lookups</small></>}</td>
                </tr>)}
                {!matching.length && <tr><td colSpan={manage ? 5 : 3}>No matching users.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>}
    </motion.section>
  );
}

export default function DashboardUsagePage({ manage = false }) {
  return <DashboardProvider manage={manage}><DashboardContent manage={manage} /></DashboardProvider>;
}
