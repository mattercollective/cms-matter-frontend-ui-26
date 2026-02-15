import { useMemo, useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Search, ShieldCheck, Mail, Copy, CheckCheck, Building2, Plus, Loader2, ChevronUp, X, Clock } from 'lucide-react';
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
  // Last sign-in state
  const [lastSignIns, setLastSignIns] = useState<Record<string, string | null>>({});
  const [loadingSignIns, setLoadingSignIns] = useState(false);

  // Fetch last sign-in for a specific user
  const fetchLastSignIn = async (userId: string): Promise<string | null> => {
    try {
      const res = await fetch(`/api/admin/profiles/${userId}/last-sign-in`, {
        method: 'GET',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' }
      });
      
      if (res.ok) {
        const timestamp = await res.json();
        return timestamp || null;
      }
    } catch (e) {
      console.error(`Failed to fetch last sign-in for user ${userId}:`, e);
    }
    return null;
  };

  // Fetch last sign-ins for all current users
  const fetchAllLastSignIns = async (userList: UserRec[]) => {
    if (userList.length === 0) return;
    
    setLoadingSignIns(true);
    const results = await Promise.all(
      userList.map(async (user) => ({
        id: user.id,
        lastSignIn: await fetchLastSignIn(user.id)
      }))
    );
    
    const signInMap: Record<string, string | null> = {};
    results.forEach(({ id, lastSignIn }) => {
      signInMap[id] = lastSignIn;
    });
    
    setLastSignIns(signInMap);
    setLoadingSignIns(false);
  };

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
        const userData = res.data.data || [];
        setUsers(userData);
        setCurrentPage(res.data.page);
        setTotalPages(res.data.total_pages);
        setPageSize(res.data.page_size);
        setTotal(res.data.total);
        // Fetch last sign-in data for all users
        fetchAllLastSignIns(userData);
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
      const userData = res.data.data || [];
      setUsers(userData);
      setCurrentPage(res.data.page);
      setTotalPages(res.data.total_pages);
      setPageSize(res.data.page_size);
      setTotal(res.data.total);
      // Fetch last sign-in data for all users
      fetchAllLastSignIns(userData);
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
    <div className="flex items-center gap-2 text-xs">
      <button
        onClick={handlePrev}
        disabled={currentPage <= 1 || loading}
        className="h-8 w-8 inline-flex items-center justify-center border border-zinc-800 bg-transparent text-zinc-500 hover:bg-white hover:text-black hover:border-white transition-all duration-200 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-zinc-500 disabled:hover:border-zinc-800"
      >
        <span className="sr-only">Previous</span>
        <svg className="h-4 w-4" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5l-5 5 5 5"/></svg>
      </button>
      <span className="px-2 text-zinc-400 font-medium">Page {currentPage} of {totalPages}</span>
      <button
        onClick={handleNext}
        disabled={currentPage >= totalPages || loading}
        className="h-8 w-8 inline-flex items-center justify-center border border-zinc-800 bg-transparent text-zinc-500 hover:bg-white hover:text-black hover:border-white transition-all duration-200 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-zinc-500 disabled:hover:border-zinc-800"
      >
        <span className="sr-only">Next</span>
        <svg className="h-4 w-4" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M8 5l5 5-5 5"/></svg>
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
    <div className="w-full mx-auto p-8 bg-black min-h-screen text-zinc-300 font-sans selection:bg-orange-900 selection:text-white">
      {/* Header */}
      <div className="mb-8 flex items-end justify-between border-b border-zinc-900 pb-6">
        <div>
          <h1 className="text-3xl font-bold text-white tracking-tight uppercase flex items-center gap-2">
            <span className="text-orange-600">USERS</span>
          </h1>
          <p className="text-[10px] font-bold text-zinc-500 tracking-[0.2em] mt-2 uppercase">
            {loading ? 'Loading…' : 'Browse and manage all users'}
          </p>
        </div>
        <div>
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
            className="h-[38px] px-4 rounded-sm bg-white text-black text-xs font-bold uppercase tracking-widest hover:bg-zinc-200 transition-colors focus:outline-none flex items-center justify-center gap-2"
          >
            <Plus className="h-3 w-3" />
            <span>Create User</span>
          </button>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="mb-6 flex items-end gap-6">
        <div className="relative flex-1">
          <label className="block text-[10px] font-bold uppercase tracking-widest text-orange-600 mb-2">SEARCH</label>
          <div className="relative group">
            <Search className="absolute left-0 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500 group-focus-within:text-white transition-colors" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="SEARCH USERS..."
              className="w-full bg-transparent border-b border-zinc-800 pl-8 pr-3 py-2 text-sm text-white placeholder-zinc-700 focus:outline-none focus:border-white transition-colors font-medium tracking-wide"
            />
          </div>
        </div>
        <div className="flex flex-col">
          <label htmlFor="role-filter" className="block text-[10px] font-bold uppercase tracking-widest text-orange-600 mb-2">ROLE</label>
          <select
            id="role-filter"
            aria-label="Role filter"
            value={roleFilter}
            onChange={e => setRoleFilter(e.target.value as any)}
            className="min-w-[140px] h-[38px] bg-transparent border-b border-zinc-800 text-white text-sm focus:outline-none focus:border-white transition-colors font-medium cursor-pointer"
          >
            <option value="all" className="bg-black text-white">All Users</option>
            <option value="admin" className="bg-black text-white">Admin Users</option>
            <option value="normal" className="bg-black text-white">Normal Users</option>
          </select>
        </div>
      </div>

      {/* Clear Filters Button */}
      {(search || roleFilter !== 'all') && (
        <div className="mb-6">
          <button
            onClick={() => {
              // Clear debounce timer
              if (debounceTimer.current) {
                window.clearTimeout(debounceTimer.current);
                debounceTimer.current = null;
              }
              // Reset filters to defaults
              setSearch('');
              setDebouncedSearch('');
              setRoleFilter('all');
              setCurrentPage(1);
            }}
            className="text-[10px] font-bold uppercase tracking-widest text-rose-500 hover:text-rose-400 flex items-center gap-2 transition-colors"
          >
            <X className="h-3 w-3" />
            Clear Filters
          </button>
        </div>
      )}

      {/* Users Table */}
      <div className="border bg-black border-zinc-800">
        {/* Top summary + pagination */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-800 bg-zinc-900/30">
          <span className="text-xs font-bold uppercase tracking-widest text-zinc-500">{renderCountText()}</span>
          {!loading && !error && users.length > 0 && <Pagination />}
        </div>
        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-8 text-center text-sm text-zinc-400">
              <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2 text-orange-600" />
              Loading users…
            </div>
          ) : error ? (
            <div className="p-8 text-center text-red-400 text-sm">{error}</div>
          ) : filtered.length > 0 ? (
            <table className="w-full">
              <thead className="bg-zinc-900/50 border-b border-zinc-800">
                <tr>
                  <th className="px-4 py-3 text-left text-[10px] font-bold uppercase tracking-widest text-zinc-400">
                    <button
                      type="button"
                      onClick={() => setOrder('name')}
                      className="inline-flex items-center gap-1 hover:text-zinc-200"
                    >
                      <span>Name</span>
                      {order === 'name' && <ChevronUp className="h-3.5 w-3.5 opacity-70" />}
                    </button>
                  </th>
                  <th className="px-4 py-3 text-left text-[10px] font-bold uppercase tracking-widest text-zinc-400">
                    <button
                      type="button"
                      onClick={() => setOrder('email')}
                      className="inline-flex items-center gap-1 hover:text-zinc-200"
                    >
                      <span>Email</span>
                      {order === 'email' && <ChevronUp className="h-3.5 w-3.5 opacity-70" />}
                    </button>
                  </th>
                  <th className="px-4 py-3 text-left text-[10px] font-bold uppercase tracking-widest text-zinc-400">Organizations</th>
                  <th className="px-4 py-3 text-left text-[10px] font-bold uppercase tracking-widest text-zinc-400">Last Signin</th>
                  <th className="px-4 py-3 text-right text-[10px] font-bold uppercase tracking-widest text-zinc-400">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(u => (
                  <tr key={u.id} className="group border-b border-zinc-800 hover:bg-zinc-900/30 transition-colors">
                    <td className="px-4 py-3.5 text-sm text-zinc-200 font-medium">
                      <div className="flex items-center gap-2">
                        <span>{u.name}</span>
                        {u.is_admin && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide px-2 py-1 bg-orange-900/30 text-orange-400 border border-orange-900/50">
                            <ShieldCheck className="h-3 w-3" /> Admin
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-zinc-400">
                      <div className="flex items-center gap-2">
                        <Mail className="h-3.5 w-3.5 shrink-0" />
                        <span>{u.email}</span>
                        <button
                          onClick={() => handleCopy(u.id, u.email)}
                          className="ml-1 text-zinc-500 hover:text-zinc-300 transition"
                          aria-label="Copy email"
                        >
                          {copiedId === u.id ? <CheckCheck className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                      <div className="mt-1 text-xs text-zinc-500 flex flex-wrap items-center gap-2">
                        <span>Created {new Date(u.created_at).toLocaleDateString()}</span>
                        <span className="opacity-40">•</span>
                        <span>Updated {new Date(u.updated_at).toLocaleDateString()}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-zinc-400">
                      <div className="flex flex-wrap gap-1.5">
                        {u.organizations.length === 0 && (
                          <span className="text-zinc-500">No organizations</span>
                        )}
                        {u.organizations.map(o => (
                          <span key={o.id} className="inline-flex items-center gap-1 px-2 py-1 bg-orange-900/30 text-orange-400 border border-orange-900/50 text-[10px] font-medium">
                            <Building2 className="h-3 w-3" /> {o.name}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-zinc-400">
                      {loadingSignIns ? (
                        <div className="flex items-center gap-1.5 text-zinc-500">
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span className="text-[11px]">Loading...</span>
                        </div>
                      ) : lastSignIns[u.id] ? (
                        <div className="flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                          <div className="flex flex-col">
                            <span className="text-[11px] text-zinc-300 font-medium">
                              {new Date(lastSignIns[u.id]!).toLocaleDateString(undefined, { 
                                month: 'short', 
                                day: 'numeric', 
                                year: 'numeric' 
                              })}
                            </span>
                            <span className="text-[10px] text-zinc-500">
                              {new Date(lastSignIns[u.id]!).toLocaleTimeString(undefined, { 
                                hour: 'numeric', 
                                minute: '2-digit',
                                hour12: true 
                              })}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5 shrink-0 text-zinc-700" />
                          <span className="text-[11px] text-zinc-600 italic">Never signed in</span>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2 justify-end opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          type="button"
                          className="inline-flex items-center gap-1 border text-xs font-bold uppercase tracking-wider px-2.5 py-1 transition border-orange-900/50 bg-orange-900/30 text-orange-400 hover:bg-orange-900/50"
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
                          className="inline-flex items-center gap-1 border text-xs font-bold uppercase tracking-wider px-2.5 py-1 transition border-red-900/50 bg-red-900/30 text-red-400 hover:bg-red-900/50"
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
            <div className="p-8 text-center text-sm text-zinc-400">
              No users found.
            </div>
          )}
        </div>
        {/* Bottom pagination */}
        {!loading && !error && users.length > 0 && (
          <div className="flex items-center justify-between px-6 py-4 border-t border-zinc-800 bg-zinc-900/30">
            <span className="text-xs font-bold uppercase tracking-widest text-zinc-500">{renderCountText()}</span>
            <Pagination />
          </div>
        )}
      </div>
      {showCreate && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog" aria-modal="true" aria-labelledby="create-user-title"
          onKeyDown={(e) => { if (e.key === 'Escape' && !creating) setShowCreate(false); }}
        >
          <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={() => !creating && setShowCreate(false)} />
          <div className="relative w-full max-w-md border border-zinc-800 bg-black shadow-xl p-6 flex flex-col gap-5">
            <div className="flex items-center justify-between border-b border-zinc-900 pb-4">
              <h2 id="create-user-title" className="text-lg font-bold text-white uppercase tracking-wide">Create User</h2>
              <button
                onClick={() => !creating && setShowCreate(false)}
                className="text-zinc-500 hover:text-zinc-300 text-2xl leading-none"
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
                    const userData = refreshed.data.data || [];
                    setUsers(userData);
                    setCurrentPage(refreshed.data.page);
                    setTotalPages(refreshed.data.total_pages);
                    setPageSize(refreshed.data.page_size);
                    setTotal(refreshed.data.total);
                    // Fetch last sign-in data for all users
                    fetchAllLastSignIns(userData);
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
                <label htmlFor="create-user-email" className="text-[10px] font-bold uppercase tracking-widest text-orange-600">Email</label>
                <input
                  id="create-user-email"
                  type="email"
                  value={newEmail}
                  onChange={e => setNewEmail(e.target.value)}
                  className="w-full border-b border-zinc-800 bg-transparent px-0 py-2 text-sm text-white placeholder-zinc-700 focus:outline-none focus:border-white transition-colors"
                  placeholder="e.g. elaine@example.com"
                  required
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="create-user-name" className="text-[10px] font-bold uppercase tracking-widest text-orange-600">Name</label>
                <input
                  id="create-user-name"
                  type="text"
                  value={newName}
                  onChange={e => setNewName(e.target.value)}
                  className="w-full border-b border-zinc-800 bg-transparent px-0 py-2 text-sm text-white placeholder-zinc-700 focus:outline-none focus:border-white transition-colors"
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
                    'relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none',
                    newIsAdmin ? 'bg-orange-600' : 'bg-zinc-700'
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
                    'inline-flex items-center px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide border',
                    newIsAdmin
                      ? 'bg-orange-900/30 text-orange-400 border-orange-900/50'
                      : 'bg-zinc-800 text-zinc-400 border-zinc-700'
                  ].join(' ')}
                >
                  {newIsAdmin ? 'ADMIN USER' : 'NORMAL USER'}
                </span>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-bold uppercase tracking-widest text-orange-600">
                  Organizations (optional)
                </label>
                
                {/* Chips for selected organizations */}
                <div className="flex flex-wrap gap-2 mb-2">
                  {selectedOrgs.map(org => (
                    <div key={org.id} className="inline-flex items-center gap-1.5 bg-orange-900/30 text-orange-400 border border-orange-900/50 px-2.5 py-1 text-sm font-medium">
                      <Building2 className="h-3.5 w-3.5" />
                      <span>{org.name}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedOrgIds(prev => prev.filter(id => id !== org.id));
                          setSelectedOrgs(prev => prev.filter(o => o.id !== org.id));
                        }}
                        className="ml-1 hover:bg-orange-900/60 p-0.5 transition-colors"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Search input with dropdown */}
                <div className="relative" ref={orgDropdownRef}>
                  <div className="relative">
                    <input
                      type="text"
                      value={orgSearchQuery}
                      onChange={e => setOrgSearchQuery(e.target.value)}
                      onFocus={() => setShowOrgDropdown(true)}
                      placeholder="Search to add organizations..."
                      className="w-full border-b border-zinc-800 bg-transparent px-0 py-2 text-sm text-white placeholder-zinc-700 focus:outline-none focus:border-white transition-colors"
                    />
                    {searchingOrgs && (
                      <div className="absolute right-0 top-1/2 -translate-y-1/2">
                        <Loader2 className="h-4 w-4 animate-spin text-zinc-400" />
                      </div>
                    )}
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
                      className="bg-zinc-900 border border-zinc-800 shadow-lg max-h-60 overflow-y-auto"
                    >
                      {searchingOrgs ? (
                        <div className="px-3 py-2 text-sm text-zinc-400 flex items-center gap-2">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Searching...
                        </div>
                      ) : orgSearchResults.length === 0 ? (
                        <div className="px-3 py-2 text-sm text-zinc-500">
                          {orgSearchQuery.trim() ? 'No organizations found' : 'Type to search organizations'}
                        </div>
                      ) : (
                        orgSearchResults
                          .filter(org => org && org.id && org.name)
                          .filter(org => !selectedOrgIds.includes(String(org.id)))
                          .map((org) => (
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
                              className="w-full text-left px-3 py-2 text-sm hover:bg-zinc-800 text-zinc-200 border-b border-zinc-800 last:border-b-0"
                            >
                              {org.name}
                            </button>
                          ))
                      )}
                    </div>,
                    document.body
                  )}
                </div>
              </div>
              {createError && <p className="text-xs text-red-400">{createError}</p>}
              <div className="flex items-center justify-end gap-3 pt-2">
                <button 
                  type="button" 
                  disabled={creating} 
                  onClick={() => setShowCreate(false)} 
                  className="text-sm px-3 py-1.5 border border-zinc-800 bg-transparent text-zinc-400 hover:bg-zinc-900 hover:text-white uppercase tracking-wider font-bold"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  disabled={creating || !newEmail.trim() || !newName.trim()} 
                  className="inline-flex items-center gap-2 text-sm px-4 py-2 bg-orange-600 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-orange-700 text-white uppercase tracking-wider font-bold focus:outline-none"
                >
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
          <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={() => !deleting && setShowDelete(false)} />
          <div className="relative w-full max-w-md border border-zinc-800 bg-black shadow-xl p-6 flex flex-col gap-5">
            <div className="flex items-center justify-between border-b border-zinc-900 pb-4">
              <h2 id="delete-user-title" className="text-lg font-bold text-white uppercase tracking-wide">Delete User</h2>
              <button
                onClick={() => !deleting && setShowDelete(false)}
                className="text-zinc-500 hover:text-zinc-300 text-2xl leading-none"
                aria-label="Close dialog"
              >&times;</button>
            </div>
            <div className="space-y-4 text-sm">
              <p className="text-zinc-300">
                Are you sure you want to permanently delete <span className="font-semibold text-white">{deleteTarget?.name}</span>?
              </p>
              <p className="text-xs text-red-400 bg-red-900/30 border border-red-900/50 px-3 py-2">
                This action is permanent. The user will be removed and will no longer have access to the platform.
              </p>
              {deleteError && <p className="text-xs text-red-400">{deleteError}</p>}
              <div className="flex items-center justify-end gap-3 pt-2">
                <button 
                  type="button" 
                  disabled={deleting} 
                  onClick={() => setShowDelete(false)} 
                  className="text-sm px-3 py-1.5 border border-zinc-800 bg-transparent text-zinc-400 hover:bg-zinc-900 hover:text-white uppercase tracking-wider font-bold"
                >
                  Cancel
                </button>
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
                  className="inline-flex items-center gap-2 text-sm px-4 py-2 bg-red-600 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-red-700 text-white uppercase tracking-wider font-bold focus:outline-none"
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
          <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={() => !savingEdit && closeEditModal()} />
          <div className="relative w-full max-w-md border border-zinc-800 bg-black shadow-xl p-6 flex flex-col gap-5">
            <div className="flex items-center justify-between border-b border-zinc-900 pb-4">
              <h2 id="edit-user-title" className="text-lg font-bold text-white uppercase tracking-wide">Edit User</h2>
              <button
                onClick={() => !savingEdit && closeEditModal()}
                className="text-zinc-500 hover:text-zinc-300 text-2xl leading-none"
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
                    const userData = refreshed.data.data || [];
                    setUsers(userData);
                    setCurrentPage(refreshed.data.page);
                    setTotalPages(refreshed.data.total_pages);
                    setPageSize(refreshed.data.page_size);
                    setTotal(refreshed.data.total);
                    // Fetch last sign-in data for all users
                    fetchAllLastSignIns(userData);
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
                <label htmlFor="edit-user-email" className="text-[10px] font-bold uppercase tracking-widest text-orange-600">Email</label>
                <input
                  id="edit-user-email"
                  type="email"
                  value={editEmail}
                  onChange={e => setEditEmail(e.target.value)}
                  className="w-full border-b border-zinc-800 bg-transparent px-0 py-2 text-sm text-white placeholder-zinc-700 focus:outline-none focus:border-white transition-colors"
                  placeholder="e.g. elaine@example.com"
                  required
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="edit-user-name" className="text-[10px] font-bold uppercase tracking-widest text-orange-600">Name</label>
                <input
                  id="edit-user-name"
                  type="text"
                  value={editName}
                  onChange={e => setEditName(e.target.value)}
                  className="w-full border-b border-zinc-800 bg-transparent px-0 py-2 text-sm text-white placeholder-zinc-700 focus:outline-none focus:border-white transition-colors"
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
                    'relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none',
                    editIsAdmin ? 'bg-orange-600' : 'bg-zinc-700'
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
                    'inline-flex items-center px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide border',
                    editIsAdmin
                      ? 'bg-orange-900/30 text-orange-400 border-orange-900/50'
                      : 'bg-zinc-800 text-zinc-400 border-zinc-700'
                  ].join(' ')}
                >
                  {editIsAdmin ? 'ADMIN USER' : 'NORMAL USER'}
                </span>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-bold uppercase tracking-widest text-orange-600">
                  Organizations
                </label>
                
                {/* Chips for selected organizations */}
                <div className="flex flex-wrap gap-2 mb-2">
                  {editSelectedOrgs.map(org => (
                    <div key={org.id} className="inline-flex items-center gap-1.5 bg-orange-900/30 text-orange-400 border border-orange-900/50 px-2.5 py-1 text-sm font-medium">
                      <Building2 className="h-3.5 w-3.5" />
                      <span>{org.name}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditSelectedOrgIds(prev => prev.filter(id => id !== org.id));
                          setEditSelectedOrgs(prev => prev.filter(o => o.id !== org.id));
                        }}
                        className="ml-1 hover:bg-orange-900/60 p-0.5 transition-colors"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Search input with dropdown */}
                <div className="relative" ref={editOrgDropdownRef}>
                  <div className="relative">
                    <input
                      type="text"
                      value={editOrgSearchQuery}
                      onChange={e => setEditOrgSearchQuery(e.target.value)}
                      onFocus={() => setShowEditOrgDropdown(true)}
                      placeholder="Search to add organizations..."
                      className="w-full border-b border-zinc-800 bg-transparent px-0 py-2 text-sm text-white placeholder-zinc-700 focus:outline-none focus:border-white transition-colors"
                    />
                    {searchingEditOrgs && (
                      <div className="absolute right-0 top-1/2 -translate-y-1/2">
                        <Loader2 className="h-4 w-4 animate-spin text-zinc-400" />
                      </div>
                    )}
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
                      className="bg-zinc-900 border border-zinc-800 shadow-lg max-h-60 overflow-y-auto"
                    >
                      {searchingEditOrgs ? (
                        <div className="px-3 py-2 text-sm text-zinc-400 flex items-center gap-2">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Searching...
                        </div>
                      ) : editOrgSearchResults.length === 0 ? (
                        <div className="px-3 py-2 text-sm text-zinc-500">
                          {editOrgSearchQuery.trim() ? 'No organizations found' : 'Type to search organizations'}
                        </div>
                      ) : (
                        editOrgSearchResults
                          .filter(org => org && org.id && org.name)
                          .filter(org => !editSelectedOrgIds.includes(String(org.id)))
                          .map((org) => (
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
                              className="w-full text-left px-3 py-2 text-sm hover:bg-zinc-800 text-zinc-200 border-b border-zinc-800 last:border-b-0"
                            >
                              {org.name}
                            </button>
                          ))
                      )}
                    </div>,
                    document.body
                  )}
                </div>

              </div>
              {editError && <p className="text-xs text-red-400">{editError}</p>}
              <div className="flex items-center justify-end gap-3 pt-2">
                <button type="button" disabled={savingEdit} onClick={closeEditModal} className="text-sm px-3 py-1.5 border border-zinc-800 bg-transparent text-zinc-400 hover:bg-zinc-900 hover:text-white uppercase tracking-wider font-bold">Cancel</button>
                <button type="submit" disabled={savingEdit || !editEmail.trim() || !editName.trim()} className="inline-flex items-center gap-2 text-sm px-4 py-2 bg-orange-600 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-orange-700 text-white uppercase tracking-wider font-bold focus:outline-none">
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