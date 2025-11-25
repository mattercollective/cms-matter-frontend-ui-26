import { useMemo, useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Search, ShieldCheck, Mail, Copy, CheckCheck, UsersRound, Building2, Plus, Loader2, ChevronUp, X } from 'lucide-react';
import { getProfiles, createProfile, editProfile, deleteProfile, ProfileAccess, type ProfileOrder } from '@/api/profiles';
import type { OrganizationResult } from '@/api/data';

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
  const [order, setOrder] = useState<ProfileOrder>('name');
  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [total, setTotal] = useState(0);
  const debounceTimer = useRef<number | null>(null);
  // Create User modal state
  const [showCreate, setShowCreate] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [newName, setNewName] = useState('');
  const [newIsAdmin, setNewIsAdmin] = useState(false);
  const [selectedOrgIds, setSelectedOrgIds] = useState<string[]>([]);
  const [selectedOrgs, setSelectedOrgs] = useState<Array<{ id: string; name: string }>>([]);
  const [orgSearchQuery, setOrgSearchQuery] = useState('');
  const [debouncedOrgSearch, setDebouncedOrgSearch] = useState('');
  const [orgSearchResults, setOrgSearchResults] = useState<OrganizationResult[]>([]);
  const [showOrgDropdown, setShowOrgDropdown] = useState(false);
  const [searchingOrgs, setSearchingOrgs] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  // Delete confirmation modal state (modeled after Orgs.tsx)
  const [showDelete, setShowDelete] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<UserRec | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  // Edit User modal state
  const [showEdit, setShowEdit] = useState(false);
  const [editTarget, setEditTarget] = useState<UserRec | null>(null);
  const [editEmail, setEditEmail] = useState('');
  const [editName, setEditName] = useState('');
  const [editIsAdmin, setEditIsAdmin] = useState(false);
  const [editSelectedOrgIds, setEditSelectedOrgIds] = useState<string[]>([]);
  const [editSelectedOrgs, setEditSelectedOrgs] = useState<Array<{ id: string; name: string }>>([]);
  const [editOrgSearchQuery, setEditOrgSearchQuery] = useState('');
  const [debouncedEditOrgSearch, setDebouncedEditOrgSearch] = useState('');
  const [editOrgSearchResults, setEditOrgSearchResults] = useState<OrganizationResult[]>([]);
  const [showEditOrgDropdown, setShowEditOrgDropdown] = useState(false);
  const [searchingEditOrgs, setSearchingEditOrgs] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const editOrgDropdownRef = useRef<HTMLDivElement>(null);
  const editOrgDropdownPortalRef = useRef<HTMLDivElement>(null);
  const orgDropdownRef = useRef<HTMLDivElement>(null);
  const orgDropdownPortalRef = useRef<HTMLDivElement>(null);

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
      const res = await getProfiles(debouncedSearch, access, order, 1);
      if (cancelled) return;
      if (!res.ok || !res.data) {
        setError('Failed to load users');
        setUsers([]);
      } else {
        setUsers(res.data.data || []);
        setCurrentPage(res.data.page);
        setTotalPages(res.data.total_pages);
        setPageSize(res.data.page_size);
        setTotal(res.data.total);
      }
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [debouncedSearch, roleFilter, order]);

  // Helper function to load users for a specific page
  const loadUsers = async (page: number) => {
    setLoading(true); setError(null);
    const access = roleFilter === 'admin' ? ProfileAccess.Admin : roleFilter === 'normal' ? ProfileAccess.Normal : undefined;
    const res = await getProfiles(debouncedSearch, access, order, page);
    if (!res.ok || !res.data) {
      setError('Failed to load users');
      setUsers([]);
    } else {
      setUsers(res.data.data || []);
      setCurrentPage(res.data.page);
      setTotalPages(res.data.total_pages);
      setPageSize(res.data.page_size);
      setTotal(res.data.total);
    }
    setLoading(false);
  };

  // Pagination handlers
  const handleNext = () => {
    if (currentPage < totalPages) loadUsers(currentPage + 1);
  };

  const handlePrev = () => {
    if (currentPage > 1) loadUsers(currentPage - 1);
  };

  const renderCountText = () => {
    if (loading) return 'Loading…';
    if (total > 0) {
      const startIdx = (currentPage - 1) * pageSize + 1;
      const endIdx = Math.min(currentPage * pageSize, total);
      const suffix = total === 1 ? 'user' : 'users';
      return `${startIdx}-${endIdx} of ${total} ${suffix}`;
    }
    return '0 users';
  };

  const Pagination = () => (
    <div className="flex items-center gap-1 text-xs">
      <button
        onClick={handlePrev}
        disabled={currentPage <= 1 || loading}
        className="h-7 w-7 inline-flex items-center justify-center rounded-md border border-slate-300 bg-white/70 text-slate-600 hover:bg-white disabled:opacity-40 disabled:hover:bg-white dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300 dark:hover:bg-slate-700/60"
      >
        <span className="sr-only">Previous</span>
        <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5l-5 5 5 5"/></svg>
      </button>
      <span className="px-2 text-slate-600 dark:text-slate-400">Page {currentPage} of {totalPages}</span>
      <button
        onClick={handleNext}
        disabled={currentPage >= totalPages || loading}
        className="h-7 w-7 inline-flex items-center justify-center rounded-md border border-slate-300 bg-white/70 text-slate-600 hover:bg-white disabled:opacity-40 disabled:hover:bg-white dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300 dark:hover:bg-slate-700/60"
      >
        <span className="sr-only">Next</span>
        <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M8 5l5 5-5 5"/></svg>
      </button>
    </div>
  );

  // Debounce Create modal org search
  useEffect(() => {
    const handle = setTimeout(() => setDebouncedOrgSearch(orgSearchQuery.trim()), 350);
    return () => clearTimeout(handle);
  }, [orgSearchQuery]);

  // Debounce Edit modal org search
  useEffect(() => {
    const handle = setTimeout(() => setDebouncedEditOrgSearch(editOrgSearchQuery.trim()), 350);
    return () => clearTimeout(handle);
  }, [editOrgSearchQuery]);

  // Search for organizations (Create modal)
  useEffect(() => {
    if (!debouncedOrgSearch) {
      setOrgSearchResults([]);
      return;
    }
    
    const searchOrgs = async () => {
      setSearchingOrgs(true);
      try {
        const url = new URL('/api/admin/search/organizations', window.location.origin);
        url.searchParams.set('search', debouncedOrgSearch);
        
        const res = await fetch(url.toString(), {
          method: 'GET',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' }
        });
        
        if (res.ok) {
          const data = await res.json();
          setOrgSearchResults(data || []);
        }
      } catch (e) {
        console.error('Failed to search organizations:', e);
      } finally {
        setSearchingOrgs(false);
      }
    };
    
    searchOrgs();
  }, [debouncedOrgSearch]);

  // Search for organizations (Edit modal)
  useEffect(() => {
    if (!debouncedEditOrgSearch) {
      setEditOrgSearchResults([]);
      return;
    }
    
    const searchOrgs = async () => {
      setSearchingEditOrgs(true);
      try {
        const url = new URL('/api/admin/search/organizations', window.location.origin);
        url.searchParams.set('search', debouncedEditOrgSearch);
        
        const res = await fetch(url.toString(), {
          method: 'GET',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' }
        });
        
        if (res.ok) {
          const data = await res.json();
          setEditOrgSearchResults(data || []);
        }
      } catch (e) {
        console.error('Failed to search organizations:', e);
      } finally {
        setSearchingEditOrgs(false);
      }
    };
    
    searchOrgs();
  }, [debouncedEditOrgSearch]);

  // Close dropdown on click outside (Create modal)
  useEffect(() => {
    if (!showOrgDropdown) return;
    
    const handleClickOutside = (event: MouseEvent) => {
      const isInsideInput = orgDropdownRef.current && orgDropdownRef.current.contains(event.target as Node);
      const isInsidePortal = orgDropdownPortalRef.current && orgDropdownPortalRef.current.contains(event.target as Node);
      
      if (!isInsideInput && !isInsidePortal) {
        setShowOrgDropdown(false);
      }
    };
    
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showOrgDropdown]);

  // Close dropdown on click outside (Edit modal)
  useEffect(() => {
    if (!showEditOrgDropdown) return;
    
    const handleClickOutside = (event: MouseEvent) => {
      const isInsideInput = editOrgDropdownRef.current && editOrgDropdownRef.current.contains(event.target as Node);
      const isInsidePortal = editOrgDropdownPortalRef.current && editOrgDropdownPortalRef.current.contains(event.target as Node);
      
      if (!isInsideInput && !isInsidePortal) {
        setShowEditOrgDropdown(false);
      }
    };
    
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showEditOrgDropdown]);

  const closeEditModal = () => {
    setShowEdit(false);
    setEditOrgSearchQuery('');
    setEditOrgSearchResults([]);
    setShowEditOrgDropdown(false);
    setEditSelectedOrgs([]);
  };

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
            onClick={async () => {
              setShowCreate(true);
              setCreateError(null);
              setNewEmail('');
              setNewName('');
              setNewIsAdmin(false);
              setSelectedOrgIds([]);
              setSelectedOrgs([]);
              setOrgSearchQuery('');
              setOrgSearchResults([]);
              setShowOrgDropdown(false);
              setTimeout(() => { document.getElementById('create-user-email')?.focus(); }, 30);
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium px-4 py-2 shadow focus:outline-none focus:ring-2 focus:ring-indigo-400/70 dark:bg-indigo-600/80 dark:hover:bg-indigo-600"
          >
            <Plus className="h-4 w-4" />
            Create User
          </button>
        </div>
      </div>
  <div className="w-full rounded-2xl border bg-white/70 backdrop-blur px-5 py-6 shadow-xl border-slate-200 dark:border-slate-800 dark:bg-slate-950/70 will-change-transform">
        {/* Toolbar */}
        <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4 flex-1 w-full flex-wrap">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500" />
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search users by name or email..."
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
          {/* Count badge removed as requested */}
        </div>

        {/* Users Table */}
        <div className="rounded-2xl border bg-white/70 backdrop-blur shadow-xl border-slate-200 dark:border-slate-800 dark:bg-slate-950/70">
          {/* Top summary + pagination */}
          <div className="flex items-center justify-between px-4 py-2 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
            <span>{renderCountText()}</span>
            {!loading && !error && users.length > 0 && <Pagination />}
          </div>
          <div className="overflow-x-auto">
            {loading ? (
              <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2 text-indigo-600 dark:text-indigo-400" />
                Loading users…
              </div>
            ) : error ? (
              <div className="p-8 text-center text-red-500 text-sm">{error}</div>
            ) : filtered.length > 0 ? (
              <table className="w-full text-sm">
                  <thead>
                    <tr className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      <th className="text-left py-2 px-3" aria-sort={order === 'name' ? 'ascending' : 'none'}>
                        <button
                          type="button"
                          onClick={() => setOrder('name')}
                          className="inline-flex items-center gap-1 hover:text-slate-700 dark:hover:text-slate-300"
                        >
                          <span>Name</span>
                          {order === 'name' && <ChevronUp className="h-3.5 w-3.5 opacity-70" />}
                        </button>
                      </th>
                      <th className="text-left py-2 px-3" aria-sort={order === 'email' ? 'ascending' : 'none'}>
                        <button
                          type="button"
                          onClick={() => setOrder('email')}
                          className="inline-flex items-center gap-1 hover:text-slate-700 dark:hover:text-slate-300"
                        >
                          <span>Email</span>
                          {order === 'email' && <ChevronUp className="h-3.5 w-3.5 opacity-70" />}
                        </button>
                      </th>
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
                              onClick={() => {
                                // Prefill fields from selected user
                                setEditTarget(u);
                                setEditEmail(u.email);
                                setEditName(u.name);
                                setEditIsAdmin(!!u.is_admin);
                                setEditSelectedOrgIds(u.organizations?.map(o => String(o.id)) ?? []);
                                setEditSelectedOrgs(u.organizations?.map(o => ({ id: String(o.id), name: o.name })) ?? []);
                                setEditOrgSearchQuery('');
                                setEditOrgSearchResults([]);
                                setShowEditOrgDropdown(false);
                                setEditError(null);
                                // Show modal immediately for responsiveness
                                setShowEdit(true);
                                setTimeout(() => { document.getElementById('edit-user-name')?.focus(); }, 30);
                              }}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className="inline-flex items-center gap-1 rounded-md border text-xs font-medium px-2.5 py-1 transition border-red-200 bg-red-50 text-red-600 hover:bg-red-100 hover:text-red-700 dark:border-red-500/40 dark:bg-red-900/30 dark:text-red-300 dark:hover:bg-red-900/50"
                              disabled={deletingId === u.id}
                              onClick={() => {
                                if (deletingId) return;
                                setDeleteTarget(u);
                                setDeleteError(null);
                                setShowDelete(true);
                              }}
                            >
                              {deletingId === u.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                              <span>Delete</span>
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
          {/* Bottom pagination */}
          {!loading && !error && users.length > 0 && (
            <div className="flex items-center justify-between px-4 py-2 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
              <span>{renderCountText()}</span>
              <Pagination />
            </div>
          )}
        </div>
      </div>
      {showCreate && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog" aria-modal="true" aria-labelledby="create-user-title"
          onKeyDown={(e) => { if (e.key === 'Escape' && !creating) setShowCreate(false); }}
        >
          <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-sm" onClick={() => !creating && setShowCreate(false)} />
          <div className="relative w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700/70 bg-white dark:bg-slate-900 shadow-xl p-6 flex flex-col gap-5">
            <div className="flex items-center justify-between">
              <h2 id="create-user-title" className="text-base font-semibold text-slate-800 dark:text-slate-100">Create User</h2>
              <button
                onClick={() => !creating && setShowCreate(false)}
                className="text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300"
                aria-label="Close dialog"
              >&times;</button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newEmail.trim() || !newName.trim()) return;
                setCreating(true);
                setCreateError(null);
                try {
                  const payload = {
                    email: newEmail.trim(),
                    name: newName.trim(),
                    is_admin: newIsAdmin,
                    organizations: selectedOrgIds.length ? selectedOrgIds : undefined,
                  };
                  const res = await createProfile(payload);
                  if (!res.ok) {
                    setCreateError('Failed to create user');
                    return;
                  }
                  // Refresh users list to reflect new record
                  const access = roleFilter === 'admin' ? ProfileAccess.Admin : roleFilter === 'normal' ? ProfileAccess.Normal : undefined;
                  const refreshed = await getProfiles(debouncedSearch, access, order, 1);
                  if (refreshed.ok && refreshed.data) {
                    setUsers(refreshed.data.data || []);
                    setCurrentPage(refreshed.data.page);
                    setTotalPages(refreshed.data.total_pages);
                    setPageSize(refreshed.data.page_size);
                    setTotal(refreshed.data.total);
                  }
                  setShowCreate(false);
                } catch (err: any) {
                  setCreateError(err?.message || 'Unexpected error');
                } finally {
                  setCreating(false);
                }
              }}
              className="space-y-4"
            >
              <div className="space-y-2">
                <label htmlFor="create-user-email" className="text-xs font-medium uppercase tracking-wide text-slate-600 dark:text-slate-300">Email</label>
                <input
                  id="create-user-email"
                  type="email"
                  value={newEmail}
                  onChange={e => setNewEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-600/70 bg-white dark:bg-slate-800/60 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/60"
                  placeholder="e.g. elaine@example.com"
                  required
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="create-user-name" className="text-xs font-medium uppercase tracking-wide text-slate-600 dark:text-slate-300">Name</label>
                <input
                  id="create-user-name"
                  type="text"
                  value={newName}
                  onChange={e => setNewName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-600/70 bg-white dark:bg-slate-800/60 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/60"
                  placeholder="e.g. Elaine Benes"
                  required
                />
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  role="switch"
                  aria-checked={newIsAdmin}
                  aria-labelledby="create-user-admin-label"
                  onClick={() => setNewIsAdmin(v => !v)}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setNewIsAdmin(v => !v); } }}
                  className={[
                    'relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500/60',
                    newIsAdmin ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'
                  ].join(' ')}
                  aria-label="Toggle admin"
                >
                  <span
                    className={[
                      'inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform',
                      newIsAdmin ? 'translate-x-5' : 'translate-x-1'
                    ].join(' ')}
                  />
                </button>
                <span
                  className={[
                    'inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wide ring-1',
                    newIsAdmin
                      ? 'bg-indigo-600 text-white ring-indigo-400/40'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800/60 dark:text-slate-300 ring-slate-300/60 dark:ring-slate-600/50'
                  ].join(' ')}
                >
                  {newIsAdmin ? 'ADMIN USER' : 'NORMAL USER'}
                </span>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-medium uppercase tracking-wide text-slate-600 dark:text-slate-300">
                  Organizations
                </label>
                
                {/* Chips for selected organizations */}
                <div className="flex flex-wrap gap-2 mb-2">
                  {selectedOrgs.map(org => (
                    <div key={org.id} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 text-sm border border-indigo-200 dark:border-indigo-800/50">
                      <Building2 className="h-3.5 w-3.5" />
                      <span className="font-medium">{org.name}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedOrgIds(prev => prev.filter(id => id !== org.id));
                          setSelectedOrgs(prev => prev.filter(o => o.id !== org.id));
                        }}
                        className="ml-1 hover:bg-indigo-200 dark:hover:bg-indigo-800/60 rounded p-0.5 transition-colors"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Search input with dropdown */}
                <div className="relative" ref={orgDropdownRef}>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500 pointer-events-none" />
                    <input
                      type="text"
                      value={orgSearchQuery}
                      onChange={e => setOrgSearchQuery(e.target.value)}
                      onFocus={() => setShowOrgDropdown(true)}
                      placeholder="Search to add organizations..."
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-600/70 bg-white dark:bg-slate-800/60 pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/60"
                    />
                  </div>

                  {/* Dropdown portal */}
                  {showOrgDropdown && createPortal(
                    <div
                      ref={orgDropdownPortalRef}
                      style={{
                        position: 'fixed',
                        top: orgDropdownRef.current ? orgDropdownRef.current.getBoundingClientRect().bottom + 4 : 0,
                        left: orgDropdownRef.current ? orgDropdownRef.current.getBoundingClientRect().left : 0,
                        width: orgDropdownRef.current ? orgDropdownRef.current.getBoundingClientRect().width : 'auto',
                        zIndex: 9999,
                      }}
                      className="bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600/70 rounded-lg shadow-lg max-h-60 overflow-y-auto"
                    >
                      {searchingOrgs ? (
                        <div className="px-3 py-2 text-sm text-slate-500 dark:text-slate-400 flex items-center gap-2">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Searching...
                        </div>
                      ) : orgSearchResults.length === 0 ? (
                        <div className="px-3 py-2 text-sm text-slate-500 dark:text-slate-400">
                          {orgSearchQuery.trim() ? 'No organizations found' : 'Type to search organizations'}
                        </div>
                      ) : (
                        orgSearchResults
                          .filter(org => org && org.id && org.name)
                          .filter(org => !selectedOrgIds.includes(String(org.id)))
                          .map((org, idx, arr) => (
                            <button
                              key={org.id}
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setSelectedOrgIds(prev => [...prev, String(org.id)]);
                                setSelectedOrgs(prev => [...prev, { id: String(org.id), name: org.name }]);
                                setOrgSearchQuery('');
                                setOrgSearchResults([]);
                                setShowOrgDropdown(false);
                              }}
                              className={`w-full text-left px-3 py-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-700/60 flex items-center gap-2 ${
                                idx < arr.length - 1 ? 'border-b border-slate-200 dark:border-slate-700' : ''
                              }`}
                            >
                              <Building2 className="h-4 w-4 text-slate-400 dark:text-slate-500" />
                              <span className="text-slate-700 dark:text-slate-200">{org.name}</span>
                            </button>
                          ))
                      )}
                    </div>,
                    document.body
                  )}
                </div>

                <p className="text-[11px] text-slate-500 dark:text-slate-400">You can associate the user with multiple organizations.</p>
              </div>
              {createError && <p className="text-xs text-red-600 dark:text-red-400">{createError}</p>}
              <div className="flex items-center justify-end gap-3 pt-2">
                <button type="button" disabled={creating} onClick={() => setShowCreate(false)} className="text-sm px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-600/70 bg-white dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/60">Cancel</button>
                <button type="submit" disabled={creating || !newEmail.trim() || !newName.trim()} className="inline-flex items-center gap-2 text-sm px-4 py-2 rounded-md bg-indigo-600 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-indigo-700 text-white focus:outline-none focus:ring-2 focus:ring-indigo-400/60">
                  {creating && <Loader2 className="h-4 w-4 animate-spin" />}
                  Create
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {showDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog" aria-modal="true" aria-labelledby="delete-user-title"
          onKeyDown={(e) => { if (e.key === 'Escape' && !deleting) setShowDelete(false); }}
        >
          <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-sm" onClick={() => !deleting && setShowDelete(false)} />
          <div className="relative w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700/70 bg-white dark:bg-slate-900 shadow-xl p-6 flex flex-col gap-5">
            <div className="flex items-center justify-between">
              <h2 id="delete-user-title" className="text-base font-semibold text-slate-800 dark:text-slate-100">Delete User</h2>
              <button
                onClick={() => !deleting && setShowDelete(false)}
                className="text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300"
                aria-label="Close dialog"
              >&times;</button>
            </div>
            <div className="space-y-4 text-sm">
              <p className="text-slate-600 dark:text-slate-300">
                Are you sure you want to permanently delete{' '}
                <span className="font-semibold">{deleteTarget?.name}</span>
                {deleteTarget?.email ? <span className="opacity-70"> ({deleteTarget.email})</span> : null}?
              </p>
              <p className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-500/30 rounded-md px-3 py-2">
                This action is permanent. The user will be removed and will no longer have access to the platform.
              </p>
              {deleteError && <p className="text-xs text-red-600 dark:text-red-400">{deleteError}</p>}
              <div className="flex items-center justify-end gap-3 pt-2">
                <button type="button" disabled={deleting} onClick={() => setShowDelete(false)} className="text-sm px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-600/70 bg-white dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/60">Cancel</button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={async () => {
                    if (!deleteTarget) return;
                    setDeleting(true);
                    setDeleteError(null);
                    setDeletingId(deleteTarget.id);
                    try {
                      const res = await deleteProfile(deleteTarget.id);
                      if (!res.ok) {
                        setDeleteError('Failed to delete user');
                        return;
                      }
                      // Close first for snappy UX, then update list
                      setShowDelete(false);
                      setUsers(prev => prev.filter(x => x.id !== deleteTarget.id));
                      setDeleteTarget(null);
                    } catch (e: any) {
                      setDeleteError(e?.message || 'Unexpected error');
                    } finally {
                      setDeleting(false);
                      setDeletingId(null);
                    }
                  }}
                  className="inline-flex items-center gap-2 text-sm px-4 py-2 rounded-md bg-red-600 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-red-700 text-white focus:outline-none focus:ring-2 focus:ring-red-400/60"
                >
                  {deleting && <Loader2 className="h-4 w-4 animate-spin" />}
                  Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {showEdit && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog" aria-modal="true" aria-labelledby="edit-user-title"
          onKeyDown={(e) => { if (e.key === 'Escape' && !savingEdit) closeEditModal(); }}
        >
          <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-sm" onClick={() => !savingEdit && closeEditModal()} />
          <div className="relative w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700/70 bg-white dark:bg-slate-900 shadow-xl p-6 flex flex-col gap-5">
            <div className="flex items-center justify-between">
              <h2 id="edit-user-title" className="text-base font-semibold text-slate-800 dark:text-slate-100">Edit User</h2>
              <button
                onClick={() => !savingEdit && closeEditModal()}
                className="text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300"
                aria-label="Close dialog"
              >&times;</button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!editTarget) return;
                if (!editEmail.trim() || !editName.trim()) return;
                setSavingEdit(true);
                setEditError(null);
                try {
                  const updates = {
                    email: editEmail.trim(),
                    name: editName.trim(),
                    is_admin: editIsAdmin,
                    organizations: editSelectedOrgIds.length ? editSelectedOrgIds : undefined,
                  };
                  const res = await editProfile(editTarget.id, updates);
                  if (!res.ok) {
                    setEditError('Failed to update user');
                    return;
                  }
                  // Refresh list to reflect changes per current filters/order
                  const access = roleFilter === 'admin' ? ProfileAccess.Admin : roleFilter === 'normal' ? ProfileAccess.Normal : undefined;
                  const refreshed = await getProfiles(debouncedSearch, access, order, currentPage);
                  if (refreshed.ok && refreshed.data) {
                    setUsers(refreshed.data.data || []);
                    setCurrentPage(refreshed.data.page);
                    setTotalPages(refreshed.data.total_pages);
                    setPageSize(refreshed.data.page_size);
                    setTotal(refreshed.data.total);
                  }
                  closeEditModal();
                  setEditTarget(null);
                } catch (err: any) {
                  setEditError(err?.message || 'Unexpected error');
                } finally {
                  setSavingEdit(false);
                }
              }}
              className="space-y-4"
            >
              <div className="space-y-2">
                <label htmlFor="edit-user-email" className="text-xs font-medium uppercase tracking-wide text-slate-600 dark:text-slate-300">Email</label>
                <input
                  id="edit-user-email"
                  type="email"
                  value={editEmail}
                  onChange={e => setEditEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-600/70 bg-white dark:bg-slate-800/60 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/60"
                  placeholder="e.g. elaine@example.com"
                  required
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="edit-user-name" className="text-xs font-medium uppercase tracking-wide text-slate-600 dark:text-slate-300">Name</label>
                <input
                  id="edit-user-name"
                  type="text"
                  value={editName}
                  onChange={e => setEditName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-600/70 bg-white dark:bg-slate-800/60 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/60"
                  placeholder="e.g. Elaine Benes"
                  required
                />
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  role="switch"
                  aria-checked={editIsAdmin}
                  aria-labelledby="edit-user-admin-label"
                  onClick={() => setEditIsAdmin(v => !v)}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setEditIsAdmin(v => !v); } }}
                  className={[
                    'relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500/60',
                    editIsAdmin ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'
                  ].join(' ')}
                  aria-label="Toggle admin"
                >
                  <span
                    className={[
                      'inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform',
                      editIsAdmin ? 'translate-x-5' : 'translate-x-1'
                    ].join(' ')}
                  />
                </button>
                <span
                  className={[
                    'inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wide ring-1',
                    editIsAdmin
                      ? 'bg-indigo-600 text-white ring-indigo-400/40'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800/60 dark:text-slate-300 ring-slate-300/60 dark:ring-slate-600/50'
                  ].join(' ')}
                >
                  {editIsAdmin ? 'ADMIN USER' : 'NORMAL USER'}
                </span>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-medium uppercase tracking-wide text-slate-600 dark:text-slate-300">
                  Organizations
                </label>
                
                {/* Chips for selected organizations */}
                <div className="flex flex-wrap gap-2 mb-2">
                  {editSelectedOrgs.map(org => (
                    <div key={org.id} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 text-sm border border-indigo-200 dark:border-indigo-800/50">
                      <Building2 className="h-3.5 w-3.5" />
                      <span className="font-medium">{org.name}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditSelectedOrgIds(prev => prev.filter(id => id !== org.id));
                          setEditSelectedOrgs(prev => prev.filter(o => o.id !== org.id));
                        }}
                        className="ml-1 hover:bg-indigo-200 dark:hover:bg-indigo-800/60 rounded p-0.5 transition-colors"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Search input with dropdown */}
                <div className="relative" ref={editOrgDropdownRef}>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500 pointer-events-none" />
                    <input
                      type="text"
                      value={editOrgSearchQuery}
                      onChange={e => setEditOrgSearchQuery(e.target.value)}
                      onFocus={() => setShowEditOrgDropdown(true)}
                      placeholder="Search to add organizations..."
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-600/70 bg-white dark:bg-slate-800/60 pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/60"
                    />
                  </div>

                  {/* Dropdown portal */}
                  {showEditOrgDropdown && createPortal(
                    <div
                      ref={editOrgDropdownPortalRef}
                      style={{
                        position: 'fixed',
                        top: editOrgDropdownRef.current ? editOrgDropdownRef.current.getBoundingClientRect().bottom + 4 : 0,
                        left: editOrgDropdownRef.current ? editOrgDropdownRef.current.getBoundingClientRect().left : 0,
                        width: editOrgDropdownRef.current ? editOrgDropdownRef.current.getBoundingClientRect().width : 'auto',
                        zIndex: 9999,
                      }}
                      className="bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600/70 rounded-lg shadow-lg max-h-60 overflow-y-auto"
                    >
                      {searchingEditOrgs ? (
                        <div className="px-3 py-2 text-sm text-slate-500 dark:text-slate-400 flex items-center gap-2">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Searching...
                        </div>
                      ) : editOrgSearchResults.length === 0 ? (
                        <div className="px-3 py-2 text-sm text-slate-500 dark:text-slate-400">
                          {editOrgSearchQuery.trim() ? 'No organizations found' : 'Type to search organizations'}
                        </div>
                      ) : (
                        editOrgSearchResults
                          .filter(org => org && org.id && org.name)
                          .filter(org => !editSelectedOrgIds.includes(String(org.id)))
                          .map((org, idx, arr) => (
                            <button
                              key={org.id}
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setEditSelectedOrgIds(prev => [...prev, String(org.id)]);
                                setEditSelectedOrgs(prev => [...prev, { id: String(org.id), name: org.name }]);
                                setEditOrgSearchQuery('');
                                setEditOrgSearchResults([]);
                                setShowEditOrgDropdown(false);
                              }}
                              className={`w-full text-left px-3 py-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-700/60 flex items-center gap-2 ${
                                idx < arr.length - 1 ? 'border-b border-slate-200 dark:border-slate-700' : ''
                              }`}
                            >
                              <Building2 className="h-4 w-4 text-slate-400 dark:text-slate-500" />
                              <span className="text-slate-700 dark:text-slate-200">{org.name}</span>
                            </button>
                          ))
                      )}
                    </div>,
                    document.body
                  )}
                </div>

                <p className="text-[11px] text-slate-500 dark:text-slate-400">Associate the user with one or more organizations.</p>
              </div>
              {editError && <p className="text-xs text-red-600 dark:text-red-400">{editError}</p>}
              <div className="flex items-center justify-end gap-3 pt-2">
                <button type="button" disabled={savingEdit} onClick={closeEditModal} className="text-sm px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-600/70 bg-white dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/60">Cancel</button>
                <button type="submit" disabled={savingEdit || !editEmail.trim() || !editName.trim()} className="inline-flex items-center gap-2 text-sm px-4 py-2 rounded-md bg-indigo-600 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-indigo-700 text-white focus:outline-none focus:ring-2 focus:ring-indigo-400/60">
                  {savingEdit && <Loader2 className="h-4 w-4 animate-spin" />}
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}