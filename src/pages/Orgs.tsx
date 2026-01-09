import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, Search, Plus, RotateCw, Loader2, Edit, Trash2, X, Copy } from 'lucide-react';
import { getOrganizations, downloadOrganizations, createOrganization, editOrganization, deleteOrganization, getOrganization } from '@/api/orgs';
import type { OrganizationResult } from '@/api/data';

// Simple row component for flat table display
function OrgRow({ org, onEdit, onDelete, onChannels, onViewChildren }: { 
	org: OrganizationResult; 
	onEdit: (org: OrganizationResult) => void; 
	onDelete: (org: OrganizationResult) => void; 
	onChannels: (org: OrganizationResult) => void; 
	onViewChildren: (org: OrganizationResult) => void;
}) {
	const [copied, setCopied] = useState(false);
	const hasChildren = (org.num_of_children || 0) > 0;
	const hasParent = org.parent_id != null;
	
	const handleCopyId = () => {
		navigator.clipboard.writeText(org.id);
		setCopied(true);
		setTimeout(() => setCopied(false), 2000);
	};

	return (
		<tr className="group border-b border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900/50 transition-colors">
			<td className="px-4 py-3.5 text-sm text-slate-700 dark:text-slate-200 font-medium">
				<div className="flex items-center gap-2">
					<span>{org.name}</span>
					<button
						type="button"
						onClick={handleCopyId}
						title={org.id}
						className="opacity-0 group-hover:opacity-100 transition-opacity text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300"
					>
						<Copy className="h-4 w-4" />
					</button>
					{copied && (
						<span className="text-xs text-green-600 dark:text-green-400 font-medium">
							Copied!
						</span>
					)}
				</div>
			</td>
			<td className="px-4 py-3.5 text-sm text-slate-600 dark:text-slate-300">
				{hasParent ? (
					<button
						type="button"
						onClick={() => onViewChildren({ id: org.parent_id!, name: org.parent_name! } as OrganizationResult)}
						className="text-indigo-600 hover:text-indigo-800 dark:text-indigo-400 dark:hover:text-indigo-300 underline font-medium"
					>
						{org.parent_name}
					</button>
				) : (
					<span>—</span>
				)}
			</td>
			<td className="px-4 py-3.5 text-xs text-slate-500 dark:text-slate-400">
				{hasChildren ? (
					<button
						type="button"
						onClick={() => onViewChildren(org)}
						className="text-indigo-600 hover:text-indigo-800 dark:text-indigo-400 dark:hover:text-indigo-300 underline font-medium"
					>
						{org.num_of_children} {org.num_of_children === 1 ? 'child' : 'children'}
					</button>
				) : (
					<span>0 children</span>
				)}
			</td>
			<td className="px-4 py-3.5 text-xs text-slate-500 dark:text-slate-400">
				{org.base_split || 0}
			</td>
			<td className="px-4 py-3.5 text-xs text-slate-500 dark:text-slate-400">
				{new Date(org.created_at).toLocaleDateString()}
			</td>
			<td className="px-4 py-3.5 text-xs text-slate-500 dark:text-slate-400">
				{new Date(org.updated_at).toLocaleDateString()}
			</td>
			<td className="px-4 py-3.5">
				<div className="flex items-center gap-2 justify-end opacity-0 group-hover:opacity-100 transition-opacity">
					<button
						type="button"
						onClick={() => onChannels(org)}
						className="inline-flex items-center gap-1 rounded-md border text-xs font-medium px-2.5 py-1 transition border-slate-300 bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-700 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-300 dark:hover:bg-slate-700/70"
					>
						Channels
					</button>
					<button
						type="button"
						onClick={() => onEdit(org)}
						className="inline-flex items-center gap-1 rounded-md border text-xs font-medium px-2.5 py-1 transition border-indigo-300 bg-indigo-50 text-indigo-600 hover:bg-indigo-100 hover:text-indigo-700 dark:border-indigo-500/40 dark:bg-indigo-900/30 dark:text-indigo-300 dark:hover:bg-indigo-900/50"
					>
						<Edit className="h-3 w-3" />
						Edit
					</button>
					<button
						type="button"
						onClick={() => onDelete(org)}
						className="inline-flex items-center gap-1 rounded-md border text-xs font-medium px-2.5 py-1 transition border-red-200 bg-red-50 text-red-600 hover:bg-red-100 hover:text-red-700 dark:border-red-500/40 dark:bg-red-900/30 dark:text-red-300 dark:hover:bg-red-900/50"
					>
						<Trash2 className="h-3 w-3" />
						Delete
					</button>
				</div>
			</td>
		</tr>
	);
}

// Main component
export default function Orgs() {
	const navigate = useNavigate();
	const [search, setSearch] = useState('');
	const [debouncedSearch, setDebouncedSearch] = useState('');
	const [orgs, setOrgs] = useState<OrganizationResult[]>([]);
	const [loading, setLoading] = useState(false);
	const [initialLoading, setInitialLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [downloading, setDownloading] = useState(false);
	
	// Parent filter state
	const [parentFilter, setParentFilter] = useState<string | null>(null);
	const [breadcrumbs, setBreadcrumbs] = useState<Array<{ id: string; name: string }>>([]);
	// Organization type filter (only for All Organizations view)
	const [orgTypeFilter, setOrgTypeFilter] = useState<'all' | 'root' | 'child'>('all');
	
	// Pagination state
	const [currentPage, setCurrentPage] = useState(1);
	const [totalPages, setTotalPages] = useState(0);
	const [pageSize, setPageSize] = useState(10);
	const [total, setTotal] = useState(0);
	
	// Create Organization modal state
	const [showCreate, setShowCreate] = useState(false);
	const [newName, setNewName] = useState('');
	const [newParent, setNewParent] = useState<string>('');
	const [newParentName, setNewParentName] = useState<string>('');
	const [parentSearchQuery, setParentSearchQuery] = useState('');
	const [debouncedParentSearch, setDebouncedParentSearch] = useState('');
	const [parentSearchResults, setParentSearchResults] = useState<OrganizationResult[]>([]);
	const [showParentDropdown, setShowParentDropdown] = useState(false);
	const [searchingParents, setSearchingParents] = useState(false);
	const [creating, setCreating] = useState(false);
	const [createError, setCreateError] = useState<string | null>(null);
	
	// Edit Organization modal state
	const [showEdit, setShowEdit] = useState(false);
	const [editTarget, setEditTarget] = useState<OrganizationResult | null>(null);
	const [editName, setEditName] = useState('');
	const [editParent, setEditParent] = useState<string>('');
	const [editParentName, setEditParentName] = useState<string>('');
	const [editParentSearchQuery, setEditParentSearchQuery] = useState('');
	const [debouncedEditParentSearch, setDebouncedEditParentSearch] = useState('');
	const [editParentSearchResults, setEditParentSearchResults] = useState<OrganizationResult[]>([]);
	const [showEditParentDropdown, setShowEditParentDropdown] = useState(false);
	const [searchingEditParents, setSearchingEditParents] = useState(false);
	const [savingEdit, setSavingEdit] = useState(false);
	const [editError, setEditError] = useState<string | null>(null);
	
	// Delete modal state
	const [showDelete, setShowDelete] = useState(false);
	const [deleteTarget, setDeleteTarget] = useState<OrganizationResult | null>(null);
	const [deleting, setDeleting] = useState(false);
	const [deleteError, setDeleteError] = useState<string | null>(null);
	
	const hasLoadedRef = useRef(false);
	const parentDropdownRef = useRef<HTMLDivElement>(null);
	const editParentDropdownRef = useRef<HTMLDivElement>(null);

	// Debounce search input
	useEffect(() => {
		const handle = setTimeout(() => setDebouncedSearch(search.trim()), 350);
		return () => clearTimeout(handle);
	}, [search]);

	// Debounce parent search (Create modal)
	useEffect(() => {
		const handle = setTimeout(() => setDebouncedParentSearch(parentSearchQuery.trim()), 350);
		return () => clearTimeout(handle);
	}, [parentSearchQuery]);

	// Debounce parent search (Edit modal)
	useEffect(() => {
		const handle = setTimeout(() => setDebouncedEditParentSearch(editParentSearchQuery.trim()), 350);
		return () => clearTimeout(handle);
	}, [editParentSearchQuery]);

	// Close dropdown on click outside (Create modal)
	useEffect(() => {
		if (!showParentDropdown) return;
		
		const handleClickOutside = (event: MouseEvent) => {
			if (parentDropdownRef.current && !parentDropdownRef.current.contains(event.target as Node)) {
				setShowParentDropdown(false);
			}
		};
		
		document.addEventListener('mousedown', handleClickOutside);
		return () => document.removeEventListener('mousedown', handleClickOutside);
	}, [showParentDropdown]);

	// Close dropdown on click outside (Edit modal)
	useEffect(() => {
		if (!showEditParentDropdown) return;
		
		const handleClickOutside = (event: MouseEvent) => {
			if (editParentDropdownRef.current && !editParentDropdownRef.current.contains(event.target as Node)) {
				setShowEditParentDropdown(false);
			}
		};
		
		document.addEventListener('mousedown', handleClickOutside);
		return () => document.removeEventListener('mousedown', handleClickOutside);
	}, [showEditParentDropdown]);

	// Search for parent organizations (Create modal)
	useEffect(() => {
		if (!debouncedParentSearch) {
			setParentSearchResults([]);
			return;
		}
		
		const searchParents = async () => {
			setSearchingParents(true);
			try {
				const url = new URL('/api/admin/search/organizations', window.location.origin);
				url.searchParams.set('search', debouncedParentSearch);
				
				const res = await fetch(url.toString(), {
					method: 'GET',
					credentials: 'include',
					headers: { 'Content-Type': 'application/json' }
				});
				
				if (res.ok) {
					const data = await res.json();
					setParentSearchResults(data || []);
				}
			} catch (e) {
				console.error('Failed to search parent organizations:', e);
			} finally {
				setSearchingParents(false);
			}
		};
		
		searchParents();
	}, [debouncedParentSearch]);

	// Search for parent organizations (Edit modal)
	useEffect(() => {
		if (!debouncedEditParentSearch) {
			setEditParentSearchResults([]);
			return;
		}
		
		const searchEditParents = async () => {
			setSearchingEditParents(true);
			try {
				const url = new URL('/api/admin/search/organizations', window.location.origin);
				url.searchParams.set('search', debouncedEditParentSearch);
				
				const res = await fetch(url.toString(), {
					method: 'GET',
					credentials: 'include',
					headers: { 'Content-Type': 'application/json' }
				});
				
				if (res.ok) {
					const data = await res.json();
					setEditParentSearchResults(data || []);
				}
			} catch (e) {
				console.error('Failed to search parent organizations:', e);
			} finally {
				setSearchingEditParents(false);
			}
		};
		
		searchEditParents();
	}, [debouncedEditParentSearch]);

	const handleChannels = (org: OrganizationResult) => {
		navigate('/admin/channels', { state: { preselectedOrgId: org.id } });
	};

	const loadOrgs = useCallback(async (searchQuery?: string, page?: number, parent?: string | null, isRoot?: boolean) => {
		setError(null);
		if (!hasLoadedRef.current) {
			setInitialLoading(true);
		} else {
			setLoading(true);
		}
		
		try {
			const res = await getOrganizations(searchQuery, page, parent || undefined, isRoot);
			if (!res.ok || !res.data) {
				setError('Failed to load organizations');
				if (!hasLoadedRef.current) setOrgs([]);
				return;
			}
			
			setOrgs(res.data.data || []);
			setCurrentPage(res.data.page);
			setTotalPages(res.data.total_pages);
			setPageSize(res.data.page_size);
			setTotal(res.data.total);
			
			hasLoadedRef.current = true;
		} catch (e: any) {
			setError(e?.message || 'Unexpected error');
			if (!hasLoadedRef.current) setOrgs([]);
		} finally {
			setLoading(false);
			setInitialLoading(false);
		}
	}, []);

	// Reload when search, parentFilter, or orgTypeFilter changes
	useEffect(() => {
		setCurrentPage(1);
		// Only apply orgTypeFilter when on root view (no parentFilter)
		const isRoot = parentFilter === null && orgTypeFilter !== 'all' 
			? orgTypeFilter === 'root' 
			: undefined;
		loadOrgs(debouncedSearch, 1, parentFilter, isRoot);
	}, [debouncedSearch, parentFilter, orgTypeFilter, loadOrgs]);

	const handleNext = () => {
		if (currentPage >= totalPages) return;
		const nextPage = currentPage + 1;
		const isRoot = parentFilter === null && orgTypeFilter !== 'all' 
			? orgTypeFilter === 'root' 
			: undefined;
		loadOrgs(debouncedSearch, nextPage, parentFilter, isRoot);
	};

	const handlePrev = () => {
		if (currentPage <= 1) return;
		const prevPage = currentPage - 1;
		const isRoot = parentFilter === null && orgTypeFilter !== 'all' 
			? orgTypeFilter === 'root' 
			: undefined;
		loadOrgs(debouncedSearch, prevPage, parentFilter, isRoot);
	};

	const renderCountText = () => {
		if (loading || initialLoading) return 'Loading…';
		if (total > 0) {
			const startIdx = (currentPage - 1) * pageSize + 1;
			const endIdx = Math.min(currentPage * pageSize, total);
			const suffix = total === 1 ? 'organization' : 'organizations';
			return `${startIdx}-${endIdx} of ${total} ${suffix}`;
		}
		return '0 organizations';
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

	function handleEdit(org: OrganizationResult) {
		setEditTarget(org);
		setEditName(org.name);
		setEditParent(org.parent_id || '');
		setEditParentName(org.parent_name || '');
		setEditParentSearchQuery('');
		setEditParentSearchResults([]);
		setShowEditParentDropdown(false);
		setEditError(null);
		setShowEdit(true);
		setTimeout(() => {
			const el = document.getElementById('edit-org-name');
			el?.focus();
		}, 30);
	}

	function handleDelete(org: OrganizationResult) {
		setDeleteTarget(org);
		setDeleteError(null);
	setShowDelete(true);
}

async function handleViewChildren(org: OrganizationResult) {
	// Only set loading if we're actually changing the filter
	if (parentFilter !== org.id) {
		setLoading(true);
	}
	
	// Fetch full org details to get parent information
	const orgDetails = await getOrganization(org.id);
	const fullOrg = orgDetails.ok && orgDetails.data ? orgDetails.data : org;
	
	setParentFilter(fullOrg.id);
	
	// Build simple breadcrumb: only show parent (if exists) and current org
	const newBreadcrumbs: { id: string; name: string }[] = [];
	
	// If org has a parent, add it first
	if (fullOrg.parent_id && fullOrg.parent_name) {
		newBreadcrumbs.push({ id: fullOrg.parent_id, name: fullOrg.parent_name });
	}
	
	// Add the clicked org
	newBreadcrumbs.push({ id: fullOrg.id, name: fullOrg.name });
	setBreadcrumbs(newBreadcrumbs);
	
	setCurrentPage(1);
}

async function handleBreadcrumbClick(index: number) {
	if (index === -1) {
		// Root level - only set loading if we're actually changing the filter
		if (parentFilter !== null) {
			setLoading(true);
		}
		setParentFilter(null);
		setBreadcrumbs([]);
	} else {
		// Navigate to specific level
		const clickedCrumb = breadcrumbs[index];
		
		// Fetch full org details to get parent information
		const orgDetails = await getOrganization(clickedCrumb.id);
		const fullOrg = orgDetails.ok && orgDetails.data ? orgDetails.data : null;
		
		// Only set loading if we're actually changing the filter
		if (parentFilter !== clickedCrumb.id) {
			setLoading(true);
		}
		
		// Build simple breadcrumb: only show parent (if exists) and current org
		const newBreadcrumbs: { id: string; name: string }[] = [];
		
		// If org has a parent, add it first
		if (fullOrg && fullOrg.parent_id && fullOrg.parent_name) {
			newBreadcrumbs.push({ id: fullOrg.parent_id, name: fullOrg.parent_name });
		}
		
		// Add the clicked org
		newBreadcrumbs.push({ id: clickedCrumb.id, name: clickedCrumb.name });
		
		setBreadcrumbs(newBreadcrumbs);
		setParentFilter(clickedCrumb.id);
	}
	setCurrentPage(1);
}

	async function handleCreateSubmit(e: React.FormEvent) {
		e.preventDefault();
		if (!newName.trim()) return;
		setCreating(true);
		setCreateError(null);
		try {
			const res = await createOrganization({ name: newName.trim(), parent: newParent || undefined });
			if (!res.ok) {
				setCreateError('Failed to create organization');
				return;
			}
			const isRoot = parentFilter === null && orgTypeFilter !== 'all' 
				? orgTypeFilter === 'root' 
				: undefined;
			await loadOrgs(debouncedSearch, currentPage, parentFilter, isRoot);
			setShowCreate(false);
			setNewName('');
			setNewParent('');
			setNewParentName('');
			setParentSearchQuery('');
			setParentSearchResults([]);
			setShowParentDropdown(false);
		} catch (err: any) {
			setCreateError(err?.message || 'Unexpected error');
		} finally {
			setCreating(false);
		}
	}

	async function confirmDelete() {
		if (!deleteTarget) return;
		setDeleting(true);
		setDeleteError(null);
		try {
			const res = await deleteOrganization(deleteTarget.id);
			if (!res.ok) {
				setDeleteError('Failed to delete organization');
				return;
			}
			setShowDelete(false);
			setDeleteTarget(null);
			const isRoot = parentFilter === null && orgTypeFilter !== 'all' 
				? orgTypeFilter === 'root' 
				: undefined;
			await loadOrgs(debouncedSearch, currentPage, parentFilter, isRoot);
		} catch (e: any) {
			setDeleteError(e?.message || 'Unexpected error');
		} finally {
			setDeleting(false);
		}
	}

	async function handleEditSubmit(e: React.FormEvent) {
		e.preventDefault();
		if (!editTarget) return;
		if (!editName.trim()) { 
			setEditError('Name is required'); 
			return; 
		}
		
		setSavingEdit(true);
		setEditError(null);
		try {
			const payload: any = { name: editName.trim() };
			payload.parent = editParent || undefined;
			const res = await editOrganization(editTarget.id, payload);
			if (!res.ok) {
				setEditError('Failed to update organization');
				return;
			}
			const isRoot = parentFilter === null && orgTypeFilter !== 'all' 
				? orgTypeFilter === 'root' 
				: undefined;
			await loadOrgs(debouncedSearch, currentPage, parentFilter, isRoot);
			setShowEdit(false);
			setEditTarget(null);
			setEditName('');
			setEditParent('');
			setEditParentName('');
			setEditParentSearchQuery('');
			setEditParentSearchResults([]);
		} catch (err: any) {
			setEditError(err?.message || 'Unexpected error');
		} finally {
			setSavingEdit(false);
		}
	}

	return (
		<div className="w-full mx-auto p-6">
			<div className="mb-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
				<div className="flex items-center gap-3">
					<div className="h-10 w-10 rounded-xl bg-indigo-100 text-indigo-600 ring-1 ring-indigo-200 grid place-items-center dark:bg-indigo-600/20 dark:text-indigo-300 dark:ring-indigo-500/30">
						<Building2 className="h-5 w-5" />
					</div>
					<div>
						<h1 className="text-xl font-semibold text-slate-800 dark:text-slate-100">Organizations</h1>
						<p className="text-xs text-slate-500 dark:text-slate-400">
							{loading || initialLoading ? 'Loading…' : 'Browse and manage all organizations'}
						</p>
					</div>
				</div>
				<div className="flex items-center justify-end">
					<button
						type="button"
						onClick={() => { 
							setNewName('');
							setNewParent('');
							setNewParentName('');
							setParentSearchQuery('');
							setParentSearchResults([]);
							setShowParentDropdown(false);
							setCreateError(null);
							setShowCreate(true); 
							setTimeout(() => {
								const el = document.getElementById('create-org-name');
								el?.focus();
							}, 20); 
						}}
						className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium px-4 py-2 shadow focus:outline-none focus:ring-2 focus:ring-indigo-400/70 dark:bg-indigo-600/80 dark:hover:bg-indigo-600"
					>
						<Plus className="h-4 w-4" />
						Create Organization
					</button>
				</div>
			</div>

			{/* Search and Download */}
			<div className="mb-4 flex items-start gap-3">
				<div className="relative flex-1">
					<label className="block text-[10px] font-medium uppercase tracking-wide text-transparent mb-1">SEARCH</label>
					<div className="relative">
						<Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500" />
						<input
							value={search}
							onChange={(e) => setSearch(e.target.value)}
							placeholder="Search organizations…"
							className="w-full rounded-lg bg-white border border-slate-300 pl-9 pr-3 py-2 text-sm text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200 dark:placeholder-slate-500"
						/>
					</div>
				</div>
				{/* Organization Type Filter - only show when on root view */}
				{parentFilter === null && (
					<div className="flex-none">
						<label className="block text-[10px] font-medium uppercase tracking-wide mb-1">Type</label>
						<div className="relative">
							<select
								value={orgTypeFilter}
								onChange={(e) => setOrgTypeFilter(e.target.value as 'all' | 'root' | 'child')}
								className="h-[38px] inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium px-4 shadow focus:outline-none focus:ring-2 focus:ring-indigo-400/40 dark:border-slate-700/70 dark:bg-slate-800/40 dark:hover:bg-slate-800/70 dark:text-slate-200"
							>
								<option value="all">All</option>
								<option value="root">Root orgs</option>
								<option value="child">Child orgs</option>
							</select>
						</div>
					</div>
				)}
				<div className="flex-none">
					<label className="block text-[10px] font-medium uppercase tracking-wide text-transparent mb-1 select-none">Download</label>
					<button
						type="button"
						className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium px-4 py-2 shadow focus:outline-none focus:ring-2 focus:ring-indigo-400/40 disabled:opacity-50 disabled:cursor-not-allowed dark:border-slate-700/70 dark:bg-slate-800/40 dark:hover:bg-slate-800/70 dark:text-slate-200"
						aria-label={downloading ? 'Downloading CSV' : 'Download CSV'}
						disabled={downloading}
						onClick={async () => {
							try {
								setDownloading(true);
								const isRoot = parentFilter === null && orgTypeFilter !== 'all' 
									? orgTypeFilter === 'root' 
									: undefined;
								const res = await downloadOrganizations(debouncedSearch || '', parentFilter || undefined, isRoot);
								if (!res.ok) {
									console.error(res.error || 'Failed to download CSV');
									if (typeof window !== 'undefined') {
										alert(res.error || 'Failed to download CSV');
									}
								}
							} finally {
								setDownloading(false);
							}
						}}
					>
						{downloading ? (
							<svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" opacity="0.25"/><path d="M12 2a10 10 0 0 1 10 10" /></svg>
						) : (
							<svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>
						)}
						<span>{downloading ? 'Downloading…' : 'Download CSV'}</span>
			</button>
			</div>
			<div className="flex-none">
				<label className="block text-[10px] font-medium uppercase tracking-wide text-transparent mb-1 select-none">Refresh</label>
				<button
					onClick={() => {
						const isRoot = parentFilter === null && orgTypeFilter !== 'all' 
							? orgTypeFilter === 'root' 
							: undefined;
						loadOrgs(debouncedSearch, currentPage, parentFilter, isRoot);
					}}
					disabled={loading || initialLoading}
					className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium px-4 py-2 shadow focus:outline-none focus:ring-2 focus:ring-indigo-400/40 disabled:opacity-50 disabled:cursor-not-allowed dark:border-slate-700/70 dark:bg-slate-800/40 dark:hover:bg-slate-800/70 dark:text-slate-200"
				>
					<RotateCw className={`h-4 w-4 ${(loading || initialLoading) ? 'animate-spin' : ''}`} />
					Refresh
				</button>
			</div>
		</div>			{/* Breadcrumb Navigation */}
			{breadcrumbs.length > 0 && (
				<div className="mb-4 flex items-center gap-2 text-sm">
					<button
						onClick={() => handleBreadcrumbClick(-1)}
						className="text-indigo-600 hover:text-indigo-800 dark:text-indigo-400 dark:hover:text-indigo-300 font-medium"
					>
						All Organizations
					</button>
					{breadcrumbs.map((crumb, index) => (
						<div key={crumb.id} className="flex items-center gap-2">
							<span className="text-slate-400 dark:text-slate-500">/</span>
							{index === breadcrumbs.length - 1 ? (
								<span className="text-slate-700 dark:text-slate-200 font-medium">{crumb.name}</span>
							) : (
								<button
									onClick={() => handleBreadcrumbClick(index)}
									className="text-indigo-600 hover:text-indigo-800 dark:text-indigo-400 dark:hover:text-indigo-300 font-medium"
								>
									{crumb.name}
								</button>
							)}
						</div>
					))}
				</div>
			)}

			{/* Organizations Table */}
			<div className="rounded-2xl border bg-white/70 backdrop-blur shadow-xl border-slate-200 dark:border-slate-800 dark:bg-slate-950/70">
				{/* Top summary + pagination */}
				<div className="flex items-center justify-between px-4 py-2 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
					<span>{renderCountText()}</span>
					{!loading && !initialLoading && orgs && orgs.length > 0 && <Pagination />}
				</div>
				<div className="overflow-x-auto">
					{(initialLoading || loading) ? (
						<div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
							<Loader2 className="h-6 w-6 animate-spin mx-auto mb-2 text-indigo-600 dark:text-indigo-400" />
							Loading organizations…
						</div>
					) : error ? (
						<div className="p-8 text-center">
							<p className="text-sm text-red-600 dark:text-red-400 mb-3">{error}</p>
							<button
								onClick={() => {
									const isRoot = parentFilter === null && orgTypeFilter !== 'all' 
										? orgTypeFilter === 'root' 
										: undefined;
									loadOrgs(debouncedSearch, currentPage, parentFilter, isRoot);
								}}
								className="inline-flex items-center gap-2 rounded-md bg-red-600/90 hover:bg-red-600 text-white text-xs font-semibold px-3 py-1.5"
							>
								Retry
							</button>
						</div>
					) : orgs.length === 0 ? (
						<div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
							No organizations found.
						</div>
					) : (
						<table className="w-full">
							<thead className="bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800">
								<tr>
									<th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">Name</th>
									<th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">Parent</th>
									<th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">Children</th>
									<th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">Base Split</th>
									<th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">Created</th>
									<th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">Updated</th>
									<th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">Actions</th>
								</tr>
							</thead>
							<tbody>
								{orgs.map(org => (
									<OrgRow
										key={org.id}
										org={org}
										onEdit={handleEdit}
										onDelete={handleDelete}
										onChannels={handleChannels}
										onViewChildren={handleViewChildren}
									/>
								))}
							</tbody>
						</table>
					)}
				</div>
				{/* Bottom pagination */}
				{!loading && !initialLoading && orgs && orgs.length > 0 && (
					<div className="flex items-center justify-between px-4 py-2 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
						<span>{renderCountText()}</span>
						<Pagination />
					</div>
				)}
			</div>

			{/* Create Modal */}
			{showCreate && (
				<div
					className="fixed inset-0 z-50 flex items-center justify-center p-4"
					role="dialog" 
					aria-modal="true" 
					aria-labelledby="create-org-title"
					onKeyDown={(e) => { if (e.key === 'Escape') setShowCreate(false); }}
				>
					<div className="absolute inset-0 bg-slate-950/40 backdrop-blur-sm" onClick={() => !creating && setShowCreate(false)} />
					<div className="relative w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700/70 bg-white dark:bg-slate-900 shadow-xl p-6 flex flex-col gap-5">
						<div className="flex items-center justify-between">
							<h2 id="create-org-title" className="text-base font-semibold text-slate-800 dark:text-slate-100">Create Organization</h2>
							<button
								onClick={() => !creating && setShowCreate(false)}
								className="text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 text-2xl leading-none"
								aria-label="Close dialog"
							>&times;</button>
						</div>
						<form onSubmit={handleCreateSubmit} className="space-y-4">
							<div className="space-y-2">
								<label htmlFor="create-org-name" className="text-xs font-medium uppercase tracking-wide text-slate-600 dark:text-slate-300">Name</label>
								<input
									id="create-org-name"
									type="text"
									value={newName}
									onChange={e => setNewName(e.target.value)}
									className="w-full rounded-lg border border-slate-300 dark:border-slate-600/70 bg-white dark:bg-slate-800/60 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/60"
									placeholder="e.g. Pendant Publishing"
									required
								/>
							</div>
							<div className="space-y-2 relative" ref={parentDropdownRef}>
								<label className="text-xs font-medium uppercase tracking-wide text-slate-600 dark:text-slate-300">Parent Organization (optional)</label>
								<div className="relative">
									{newParent && newParentName ? (
										<div className="w-full rounded-lg border border-slate-300 dark:border-slate-600/70 bg-white dark:bg-slate-800/60 px-3 py-2 text-sm">
											<div className="inline-flex items-center gap-1.5 bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 rounded-md px-2.5 py-1 text-sm font-medium">
												<span>{newParentName}</span>
												<button
													type="button"
													onClick={() => {
														setNewParent('');
														setNewParentName('');
														setParentSearchQuery('');
														setParentSearchResults([]);
													}}
													className="ml-1 hover:bg-indigo-200 dark:hover:bg-indigo-800/60 rounded-sm p-0.5 transition-colors"
													aria-label="Remove parent organization"
												>
													<X className="h-3.5 w-3.5" />
												</button>
											</div>
										</div>
									) : (
										<>
											<input
												type="text"
												value={parentSearchQuery}
												onChange={(e) => {
													setParentSearchQuery(e.target.value);
													setShowParentDropdown(true);
												}}
												onFocus={() => setShowParentDropdown(true)}
												className="w-full rounded-lg border border-slate-300 dark:border-slate-600/70 bg-white dark:bg-slate-800/60 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/60"
												placeholder="Search for parent organization..."
											/>
											{searchingParents && (
												<div className="absolute right-3 top-1/2 -translate-y-1/2">
													<Loader2 className="h-4 w-4 animate-spin text-slate-400" />
												</div>
											)}
										</>
									)}
								</div>
								{!newParent && showParentDropdown && parentSearchResults.length > 0 && (
									<div className="absolute z-10 w-full mt-1 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg shadow-lg max-h-60 overflow-y-auto">
										{parentSearchResults.map((org) => (
											<button
												key={org.id}
												type="button"
												onClick={() => {
													setNewParent(org.id);
													setNewParentName(org.name);
													setParentSearchQuery('');
													setShowParentDropdown(false);
												}}
												className="w-full text-left px-3 py-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border-b border-slate-100 dark:border-slate-700 last:border-b-0"
											>
												{org.name}
											</button>
										))}
									</div>
								)}
								{!newParent && showParentDropdown && debouncedParentSearch && !searchingParents && parentSearchResults.length === 0 && (
									<div className="absolute z-10 w-full mt-1 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg shadow-lg px-3 py-2 text-sm text-slate-500 dark:text-slate-400">
										No organizations found
									</div>
								)}
							</div>
							{createError && <p className="text-xs text-red-600 dark:text-red-400">{createError}</p>}
							<div className="flex items-center justify-end gap-3 pt-2">
								<button 
									type="button" 
									disabled={creating} 
									onClick={() => setShowCreate(false)} 
									className="text-sm px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-600/70 bg-white dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/60"
								>
									Cancel
								</button>
								<button 
									type="submit" 
									disabled={creating || !newName.trim()} 
									className="inline-flex items-center gap-2 text-sm px-4 py-2 rounded-md bg-indigo-600 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-indigo-700 text-white focus:outline-none focus:ring-2 focus:ring-indigo-400/60"
								>
									{creating && <Loader2 className="h-4 w-4 animate-spin" />}
									Create
								</button>
							</div>
						</form>
					</div>
				</div>
			)}

			{/* Edit Modal */}
			{showEdit && (
				<div
					className="fixed inset-0 z-50 flex items-center justify-center p-4"
					role="dialog" 
					aria-modal="true" 
					aria-labelledby="edit-org-title"
					onKeyDown={(e) => { if (e.key === 'Escape' && !savingEdit) setShowEdit(false); }}
				>
					<div className="absolute inset-0 bg-slate-950/40 backdrop-blur-sm" onClick={() => !savingEdit && setShowEdit(false)} />
					<div className="relative w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700/70 bg-white dark:bg-slate-900 shadow-xl p-6 flex flex-col gap-5">
						<div className="flex items-center justify-between">
							<h2 id="edit-org-title" className="text-base font-semibold text-slate-800 dark:text-slate-100">Edit Organization</h2>
							<button
								onClick={() => !savingEdit && setShowEdit(false)}
								className="text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 text-2xl leading-none"
								aria-label="Close dialog"
							>&times;</button>
						</div>
						<form onSubmit={handleEditSubmit} className="space-y-4">
							<div className="space-y-2">
								<label htmlFor="edit-org-name" className="text-xs font-medium uppercase tracking-wide text-slate-600 dark:text-slate-300">Name</label>
								<input
									id="edit-org-name"
									type="text"
									value={editName}
									onChange={e => setEditName(e.target.value)}
									className="w-full rounded-lg border border-slate-300 dark:border-slate-600/70 bg-white dark:bg-slate-800/60 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/60"
									placeholder="Organization name"
									required
								/>
							</div>
							<div className="space-y-2 relative" ref={editParentDropdownRef}>
								<label className="text-xs font-medium uppercase tracking-wide text-slate-600 dark:text-slate-300">Parent Organization (optional)</label>
								<div className="relative">
									{editParent && editParentName ? (
										<div className="w-full rounded-lg border border-slate-300 dark:border-slate-600/70 bg-white dark:bg-slate-800/60 px-3 py-2 text-sm">
											<div className="inline-flex items-center gap-1.5 bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 rounded-md px-2.5 py-1 text-sm font-medium">
												<span>{editParentName}</span>
												<button
													type="button"
													onClick={() => {
														setEditParent('');
														setEditParentName('');
														setEditParentSearchQuery('');
														setEditParentSearchResults([]);
													}}
													className="ml-1 hover:bg-indigo-200 dark:hover:bg-indigo-800/60 rounded-sm p-0.5 transition-colors"
													aria-label="Remove parent organization"
												>
													<X className="h-3.5 w-3.5" />
												</button>
											</div>
										</div>
									) : (
										<>
											<input
												type="text"
												value={editParentSearchQuery}
												onChange={(e) => {
													setEditParentSearchQuery(e.target.value);
													setShowEditParentDropdown(true);
												}}
												onFocus={() => setShowEditParentDropdown(true)}
												className="w-full rounded-lg border border-slate-300 dark:border-slate-600/70 bg-white dark:bg-slate-800/60 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/60"
												placeholder="Search for parent organization..."
											/>
											{searchingEditParents && (
												<div className="absolute right-3 top-1/2 -translate-y-1/2">
													<Loader2 className="h-4 w-4 animate-spin text-slate-400" />
												</div>
											)}
										</>
									)}
								</div>
								{!editParent && showEditParentDropdown && editParentSearchResults.length > 0 && (
									<div className="absolute z-10 w-full mt-1 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg shadow-lg max-h-60 overflow-y-auto">
										{editParentSearchResults.map((org) => (
											<button
												key={org.id}
												type="button"
												onClick={() => {
													setEditParent(org.id);
													setEditParentName(org.name);
													setEditParentSearchQuery('');
													setShowEditParentDropdown(false);
												}}
												className="w-full text-left px-3 py-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border-b border-slate-100 dark:border-slate-700 last:border-b-0"
											>
												{org.name}
											</button>
										))}
									</div>
								)}
								{!editParent && showEditParentDropdown && debouncedEditParentSearch && !searchingEditParents && editParentSearchResults.length === 0 && (
									<div className="absolute z-10 w-full mt-1 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg shadow-lg px-3 py-2 text-sm text-slate-500 dark:text-slate-400">
										No organizations found
									</div>
								)}
							</div>
							{editError && <p className="text-xs text-red-600 dark:text-red-400">{editError}</p>}
							<div className="flex items-center justify-end gap-3 pt-2">
								<button 
									type="button" 
									disabled={savingEdit} 
									onClick={() => setShowEdit(false)} 
									className="text-sm px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-600/70 bg-white dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/60"
								>
									Cancel
								</button>
								<button 
									type="submit" 
									disabled={savingEdit || !editName.trim()} 
									className="inline-flex items-center gap-2 text-sm px-4 py-2 rounded-md bg-indigo-600 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-indigo-700 text-white focus:outline-none focus:ring-2 focus:ring-indigo-400/60"
								>
									{savingEdit && <Loader2 className="h-4 w-4 animate-spin" />}
									Save Changes
								</button>
							</div>
						</form>
					</div>
				</div>
			)}

			{/* Delete Modal */}
			{showDelete && (
				<div
					className="fixed inset-0 z-50 flex items-center justify-center p-4"
					role="dialog" 
					aria-modal="true" 
					aria-labelledby="delete-org-title"
					onKeyDown={(e) => { if (e.key === 'Escape' && !deleting) setShowDelete(false); }}
				>
					<div className="absolute inset-0 bg-slate-950/40 backdrop-blur-sm" onClick={() => !deleting && setShowDelete(false)} />
					<div className="relative w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700/70 bg-white dark:bg-slate-900 shadow-xl p-6 flex flex-col gap-5">
						<div className="flex items-center justify-between">
							<h2 id="delete-org-title" className="text-base font-semibold text-slate-800 dark:text-slate-100">Delete Organization</h2>
							<button
								onClick={() => !deleting && setShowDelete(false)}
								className="text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 text-2xl leading-none"
								aria-label="Close dialog"
							>&times;</button>
						</div>
						<div className="space-y-4 text-sm">
							<p className="text-slate-600 dark:text-slate-300">
								Are you sure you want to permanently delete <span className="font-semibold">{deleteTarget?.name}</span>?
							</p>
							<p className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-500/30 rounded-md px-3 py-2">
								This action is permanent and any YouTube assets assigned to this organization will have no owner.
							</p>
							{deleteError && <p className="text-xs text-red-600 dark:text-red-400">{deleteError}</p>}
							<div className="flex items-center justify-end gap-3 pt-2">
								<button 
									type="button" 
									disabled={deleting} 
									onClick={() => setShowDelete(false)} 
									className="text-sm px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-600/70 bg-white dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/60"
								>
									Cancel
								</button>
								<button 
									type="button" 
									disabled={deleting} 
									onClick={confirmDelete} 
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
		</div>
	);
}
