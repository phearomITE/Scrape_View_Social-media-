import React, { useEffect, useState } from 'react';
import { addDashboardMember, fetchDashboardMembers, fetchDashboardUsage } from '../lib/api.js';

export default function DashboardUsagePage({ manage = false }) {
  const [data, setData] = useState(null);
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const load = manage ? fetchDashboardMembers : fetchDashboardUsage;
    load(controller.signal).then(setData).catch(error => {
      if (!controller.signal.aborted) setError(error.message);
    });
    return () => controller.abort();
  }, [manage]);

  async function addMember(event) {
    event.preventDefault();
    setPending(true);
    setError('');
    try {
      await addDashboardMember(email);
      setEmail('');
      setData(await fetchDashboardMembers());
    } catch (error) {
      setError(error.message);
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="space-y-4">
      {manage ? (
        <form onSubmit={addMember} className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 p-4">
          <label className="grid gap-1 text-sm font-medium">User email
            <input type="email" required value={email} onChange={event => setEmail(event.target.value)}
              className="rounded-lg border border-slate-300 bg-transparent px-3 py-2" />
          </label>
          <button disabled={pending} className="rounded-lg bg-emerald-800 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
            {pending ? 'Adding…' : 'Add user'}
          </button>
        </form>
      ) : data && (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              ...(data.admin ? [['ScrapeCreators credits remaining', data.totalCredit?.toLocaleString() ?? 'Unavailable']] : []),
              ['Total Use', data.totalUse.toLocaleString()],
              ['Signed-in users', data.users.length]
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                <div className="text-sm opacity-75">{label}</div>
                <div className="mt-1 text-xl font-bold tabular-nums">{value}</div>
              </div>
            ))}
          </div>
          <p className="text-sm opacity-75">Total Use counts video lookup requests recorded by ContentPulse.{data.admin ? ' Credits remaining is the live ScrapeCreators team balance.' : ''}</p>
        </>
      )}
      {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
      {!data && !error && <p role="status">Loading…</p>}
      {data && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-100 dark:bg-slate-800">
              <tr><th className="p-3">Email</th><th className="p-3">{manage ? 'Status' : 'Last sign-in'}</th>
                {!manage && <th className="p-3 text-right">Lookups</th>}</tr>
            </thead>
            <tbody>
              {(manage ? data.members : data.users).map(user => (
                <tr key={user.email} className="border-t border-slate-200 dark:border-slate-700">
                  <td className="p-3">{user.email}</td>
                  <td className="p-3">{manage ? (user.signedIn ? 'Signed in' : 'Invited') : new Date(user.lastLogin).toLocaleString()}</td>
                  {!manage && <td className="p-3 text-right tabular-nums">{user.lookups.toLocaleString()}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
