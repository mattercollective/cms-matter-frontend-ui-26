import { useMemo, useState, useEffect, useRef } from 'react';
import { Search, ShieldCheck, Mail, Copy, CheckCheck, UsersRound, Building2, Plus, Loader2 } from 'lucide-react';
import { getProfiles, ProfileAccess } from '@/api/profiles';
import type { ProfileResult } from '@/api/data';

interface UserRec {
  id: string; email: string; name: string; is_admin: boolean; created_at: string; updated_at: string; organizations: { id: string; name: string }[];
}

export default function Users() {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [roleFilter, setRoleFilter] = useState<'all' | 'admin' | 'normal'>('all');
  const [users, setUsers] = useState<UserRec[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const debounceTimer = useRef<number | null>(null);

  useEffect(() => {
    if (debounceTimer.current) window.clearTimeout(debounceTimer.current);
    debounceTimer.current = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 350); // 350ms debounce
    return () => { if (debounceTimer.current) window.clearTimeout(debounceTimer.current); };
  }, [search]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true); setError(null);
      const access = roleFilter === 'admin' ? ProfileAccess.Admin : roleFilter === 'normal' ? ProfileAccess.Normal : undefined;
      const res = await getProfiles(debouncedSearch, access);
      if (cancelled) return;
      if (!res.ok || !res.data) {
        setError('Failed to load users');
        setUsers([]);
      } else {
        setUsers(res.data as ProfileResult[]);
      }
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [debouncedSearch, roleFilter]);

  const filtered = useMemo(() => users, [users]);

  const handleCopy = (id: string, email: string) => {
    navigator.clipboard.writeText(email).then(() => {
      setCopiedId(id);
      setTimeout(() => setCopiedId(c => (c === id ? null : c)), 1500);
    }).catch(() => {/* ignore */});
  };

  return (
    <div className="w-full mx-auto p-6">
      <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-indigo-100 text-indigo-600 ring-1 ring-indigo-200 grid place-items-center dark:bg-indigo-600/20 dark:text-indigo-300 dark:ring-indigo-500/30">
            <UsersRound className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-semibold text-slate-800 dark:text-slate-100">Users</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">Manage platform users & roles</p>
          </div>
        </div>
        <div className="flex items-center justify-end">
          <button
            type="button"
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium px-4 py-2 shadow focus:outline-none focus:ring-2 focus:ring-indigo-400/70 dark:bg-indigo-600/80 dark:hover:bg-indigo-600"
          >
            <Plus className="h-4 w-4" />
            Create User
          </button>
        </div>
      </div>
      <div className="w-full rounded-2xl border bg-white/70 backdrop-blur px-5 py-6 shadow-xl border-slate-200 dark:border-slate-800 dark:bg-slate-950/70">
        {/* Toolbar */}
        <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4 flex-1 w-full flex-wrap">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500" />
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search users, emails, orgs..."
                className="w-full rounded-lg bg-white border border-slate-300 pl-9 pr-3 py-2 text-sm text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200 dark:placeholder-slate-500"
              />
            </div>
            <div className="flex items-center gap-2 h-10">
              <div className="relative">
                <select
                  aria-label="Role filter"
                  value={roleFilter}
                  onChange={e => setRoleFilter(e.target.value as any)}
                  className="block h-10 rounded-lg bg-white dark:bg-slate-900/70 border border-slate-300 dark:border-slate-700/60 text-sm pl-3 pr-9 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500/60 text-slate-700 dark:text-slate-200 appearance-none"
                >
                  <option value="all">All Users</option>
                  <option value="admin">Admin Users</option>
                  <option value="normal">Normal Users</option>
                </select>
                {/* custom chevron */}
                <svg className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9" /></svg>
              </div>
            </div>
            <div className="hidden md:flex gap-4 text-xs">
              {/* Removed Total/Admins counts */}
            </div>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className="px-2 py-1 rounded-md bg-slate-200/70 dark:bg-slate-700/60 text-slate-700 dark:text-slate-300">{filtered.length} showing</span>
          </div>
        </div>

        <div className="relative min-h-[240px]">
          {loading && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-white/60 dark:bg-slate-950/40 backdrop-blur-[1px] rounded-xl z-10" aria-busy="true">
              <Loader2 className="h-8 w-8 animate-spin text-indigo-600 dark:text-indigo-400" />
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300 tracking-wide">Loading users…</span>
            </div>
          )}
          {error && !loading && (
            <div className="py-16 text-center text-red-500 text-sm">{error}</div>
          )}
          {!loading && !error && (
            <div className="overflow-x-auto">
              {filtered.length > 0 ? (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      <th className="text-left py-2 px-3">Name</th>
                      <th className="text-left py-2 px-3">Email</th>
                      <th className="text-left py-2 px-3">Organizations</th>
                      <th className="text-right py-2 px-3 w-px"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {filtered.map(u => (
                      <tr key={u.id} className="group hover:bg-slate-50 dark:hover:bg-slate-900/40 transition-colors">
                        <td className="py-3 px-3 align-top">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="h-9 w-9 rounded-lg grid place-items-center ring-1 ring-indigo-400/30 bg-indigo-600/90 text-white font-semibold text-xs">
                              {u.name.split(/\s+/).slice(0,2).map(p=>p[0]).join('').toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-medium text-slate-800 dark:text-slate-100 truncate max-w-[220px]" title={u.name}>{u.name}</span>
                                {u.is_admin && (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide px-2 py-1 rounded-md bg-indigo-600 text-white shadow ring-1 ring-indigo-400/50">
                                    <ShieldCheck className="h-3 w-3" /> Admin
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 align-top">
                          <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 min-w-0">
                            <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-slate-500" />
                            <span className="truncate max-w-[260px]" title={u.email}>{u.email}</span>
                            <button
                              onClick={() => handleCopy(u.id, u.email)}
                              className="ml-1 text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-200 transition"
                              aria-label="Copy email"
                            >
                              {copiedId === u.id ? <CheckCheck className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                            </button>
                          </div>
                          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-2">
                            <span>Created {new Date(u.created_at).toLocaleDateString()}</span>
                            <span className="opacity-40">•</span>
                            <span>Updated {new Date(u.updated_at).toLocaleDateString()}</span>
                          </div>
                        </td>
                        <td className="py-3 px-3 align-top">
                          <div className="flex flex-wrap gap-1.5">
                            {u.organizations.length === 0 && (
                              <span className="px-2 py-1 rounded-md bg-slate-100 text-slate-500 dark:bg-slate-800/60 dark:text-slate-400 text-[10px] tracking-wide uppercase">No Orgs</span>
                            )}
                            {u.organizations.map(o => (
                              <span key={o.id} className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200 text-[10px] font-medium dark:bg-indigo-600/20 dark:text-indigo-300 dark:ring-indigo-500/40">
                                <Building2 className="h-3 w-3" /> {o.name}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="py-3 px-3 align-top">
                          <div className="ml-auto flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition">
                            <button
                              type="button"
                              className="inline-flex items-center gap-1 rounded-md border text-xs font-medium px-2.5 py-1 transition border-slate-300 bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900 dark:border-slate-700/70 dark:bg-slate-800/40 dark:hover:bg-slate-800/70 dark:text-slate-300 dark:hover:text-white"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className="inline-flex items-center gap-1 rounded-md border text-xs font-medium px-2.5 py-1 transition border-red-200 bg-red-50 text-red-600 hover:bg-red-100 hover:text-red-700 dark:border-red-500/40 dark:bg-red-900/30 dark:text-red-300 dark:hover:bg-red-900/50"
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div className="py-16 flex flex-col items-center justify-center text-center text-slate-500 dark:text-slate-400">
                  <Search className="h-8 w-8 mb-3 opacity-40" />
                  <p className="text-sm font-medium">No users match that search</p>
                  <p className="text-xs opacity-70">Try another keyword or clear the search box</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}