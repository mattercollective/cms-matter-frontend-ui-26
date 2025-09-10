import { useMemo, useState } from 'react';
import { Search, ShieldCheck, Mail, Copy, CheckCheck, UsersRound, Building2, Plus } from 'lucide-react';

// Sample data (kept as provided)
const users = [
  {
    id: '320330f2-1929-47ca-b0b6-2b6e82bafdfe',
    email: 'jamorrison1t@gmail.com',
    name: 'Xander Morrison',
    is_admin: true,
    created_at: '2025-08-21T22:28:40.307868Z',
    updated_at: '2025-08-21T22:28:40.307868Z',
    organizations: [] as any[]
  },
  {
    id: '9f97a634-b72c-47d6-8647-d2336ba0678a',
    email: 'jxandermorrison@gmail.com',
    name: 'Test User',
    is_admin: false,
    created_at: '2025-08-22T01:42:45.356647Z',
    updated_at: '2025-08-22T01:42:45.356647Z',
    organizations: [] as any[]
  },
  {
    id: 'e845d66b-35bf-4b79-b657-3d3ea2baefc2',
    email: 'xander@matter.is',
    name: 'Xander Morrison',
    is_admin: true,
    created_at: '2025-08-16T01:39:20.755365Z',
    updated_at: '2025-08-16T01:39:20.755365Z',
    organizations: [
      {
        id: 'e4a00388-99cd-4fb8-9a7b-b7bab74ae6e0',
        name: 'Matter Collective'
      },
      {
        id: '6af53c61-c304-4a90-90fb-99f0951dd56d',
        name: 'Rebel Creator Services'
      }
    ]
  }
];

interface UserRec {
  id: string; email: string; name: string; is_admin: boolean; created_at: string; updated_at: string; organizations: { id: string; name: string }[];
}

export default function Users() {
  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [roleFilter, setRoleFilter] = useState<'all' | 'admin' | 'normal'>('all'); // placeholder state (no filtering logic yet)

  const filtered = useMemo(() => {
    if (!search.trim()) return users as UserRec[];
    const q = search.toLowerCase();
    return (users as UserRec[]).filter(u =>
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.organizations.some(o => o.name.toLowerCase().includes(q))
    );
  }, [search]);

  const totalAdmins = users.filter(u => u.is_admin).length;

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
              <div className="px-3 py-2 rounded-lg bg-slate-100 ring-1 ring-slate-200 text-slate-600 dark:bg-slate-800/40 dark:ring-slate-700/60 dark:text-slate-300">Total: {users.length}</div>
              <div className="px-3 py-2 rounded-lg bg-indigo-50 ring-1 ring-indigo-200 text-indigo-600 dark:bg-indigo-600/20 dark:ring-indigo-500/40 dark:text-indigo-300">Admins: {totalAdmins}</div>
            </div>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className="px-2 py-1 rounded-md bg-slate-200/70 dark:bg-slate-700/60 text-slate-700 dark:text-slate-300">{filtered.length} showing</span>
          </div>
        </div>

        {/* Grid */}
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {filtered.map(u => (
            <div
              key={u.id}
              className="group relative rounded-xl border bg-gradient-to-br from-white/90 to-white/60 dark:from-slate-900/80 dark:to-slate-900/40 border-slate-200 dark:border-slate-800 p-4 shadow-sm hover:shadow-md transition-shadow overflow-hidden"
            >
              <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition pointer-events-none">
                <div className="absolute -top-16 -right-16 h-40 w-40 rounded-full bg-indigo-500/10 blur-3xl" />
                <div className="absolute -bottom-12 -left-10 h-40 w-40 rounded-full bg-fuchsia-500/10 blur-3xl" />
              </div>
              <div className="relative flex items-start gap-3">
                <div className="h-11 w-11 rounded-lg grid place-items-center ring-1 ring-indigo-400/30 bg-indigo-600/90 text-white font-semibold shadow-md text-sm">
                  {u.name.split(/\s+/).slice(0,2).map(p=>p[0]).join('').toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-medium text-slate-800 dark:text-slate-100 leading-tight truncate max-w-[150px]" title={u.name}>{u.name}</h3>
                    {u.is_admin && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide px-2 py-1 rounded-md bg-indigo-600 text-white shadow ring-1 ring-indigo-400/50">
                        <ShieldCheck className="h-3 w-3" /> Admin
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 truncate">
                    <Mail className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate" title={u.email}>{u.email}</span>
                    <button
                      onClick={() => handleCopy(u.id, u.email)}
                      className="ml-1 text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-200 transition"
                      aria-label="Copy email"
                    >
                      {copiedId === u.id ? <CheckCheck className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {u.organizations.length === 0 && (
                      <span className="px-2 py-1 rounded-md bg-slate-100 text-slate-500 dark:bg-slate-800/60 dark:text-slate-400 text-[10px] tracking-wide uppercase">No Orgs</span>
                    )}
                    {u.organizations.map(o => (
                      <span key={o.id} className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200 text-[10px] font-medium dark:bg-indigo-600/20 dark:text-indigo-300 dark:ring-indigo-500/40">
                        <Building2 className="h-3 w-3" /> {o.name}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-500">
                <span>Created {new Date(u.created_at).toLocaleDateString()}</span>
                <span className="opacity-40">•</span>
                <span>Updated {new Date(u.updated_at).toLocaleDateString()}</span>
              </div>
            </div>
          ))}
          {filtered.length === 0 && (
            <div className="col-span-full py-16 flex flex-col items-center justify-center text-center text-slate-500 dark:text-slate-400">
              <Search className="h-8 w-8 mb-3 opacity-40" />
              <p className="text-sm font-medium">No users match that search</p>
              <p className="text-xs opacity-70">Try another keyword or clear the search box</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}