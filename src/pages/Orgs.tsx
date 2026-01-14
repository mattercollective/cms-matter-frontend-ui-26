import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Plus, RotateCw, Loader2, Edit, Trash2, X, Copy } from 'lucide-react';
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
		<tr className="group border-b border-zinc-800 hover:bg-zinc-900/30 transition-colors">
			<td className="px-4 py-3.5 text-sm text-zinc-200 font-medium">
				<div className="flex items-center gap-2">
					<span>{org.name}</span>
					<button
						type="button"
						onClick={handleCopyId}
						title={org.id}
						className="opacity-0 group-hover:opacity-100 transition-opacity text-zinc-500 hover:text-zinc-300"
					>
						<Copy className="h-4 w-4" />
					</button>
					{copied && (
						<span className="text-xs text-emerald-400 font-medium">
							Copied!
						</span>
					)}
				</div>
			</td>
			<td className="px-4 py-3.5 text-sm text-zinc-400">
				{hasParent ? (
					<button
						type="button"
						onClick={() => onViewChildren({ id: org.parent_id!, name: org.parent_name! } as OrganizationResult)}
						className="text-orange-500 hover:text-orange-400 underline font-medium"
					>
						{org.parent_name}
					</button>
				) : (
					<span>—</span>
				)}
			</td>
			<td className="px-4 py-3.5 text-xs text-zinc-400">
				{hasChildren ? (
					<button
						type="button"
						onClick={() => onViewChildren(org)}
						className="text-orange-500 hover:text-orange-400 underline font-medium"
					>
						{org.num_of_children} {org.num_of_children === 1 ? 'child' : 'children'}
					</button>
				) : (
					<span>0 children</span>
				)}
			</td>
			<td className="px-4 py-3.5 text-xs text-zinc-400">
				{org.base_split || 0}
			</td>
			<td className="px-4 py-3.5 text-xs text-zinc-400">
				{new Date(org.created_at).toLocaleDateString()}
			</td>
			<td className="px-4 py-3.5 text-xs text-zinc-400">
				{new Date(org.updated_at).toLocaleDateString()}
			</td>
			<td className="px-4 py-3.5">
				<div className="flex items-center gap-2 justify-end opacity-0 group-hover:opacity-100 transition-opacity">
					<button
						type="button"
						onClick={() => onChannels(org)}
						className="inline-flex items-center gap-1 border text-xs font-bold uppercase tracking-wider px-2.5 py-1 transition border-zinc-700 bg-zinc-800/50 text-zinc-300 hover:bg-zinc-700/70"
					>
						Channels
					</button>
					<button
						type="button"
						onClick={() => onEdit(org)}
						className="inline-flex items-center gap-1 border text-xs font-bold uppercase tracking-wider px-2.5 py-1 transition border-orange-900/50 bg-orange-900/30 text-orange-400 hover:bg-orange-900/50"
					>
						<Edit className="h-3 w-3" />
						Edit
					</button>
					<button
						type="button"
						onClick={() => onDelete(org)}
						className="inline-flex items-center gap-1 border text-xs font-bold uppercase tracking-wider px-2.5 py-1 transition border-red-900/50 bg-red-900/30 text-red-400 hover:bg-red-900/50"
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
	// Step 1: Show loading animation immediately
	setLoading(true);
	
	// Fetch full org details to get parent information
	const orgDetails = await getOrganization(org.id);
	const fullOrg = orgDetails.ok && orgDetails.data ? orgDetails.data : org;
	
	// Step 2: Clear Search and Type filters (without triggering useEffect reload)
	setSearch('');
	setDebouncedSearch('');
	setOrgTypeFilter('all');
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
	
	// Step 3 & 4: Load directly with the parent filter (cleared search, no type filter)
	await loadOrgs('', 1, fullOrg.id, undefined);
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
		<div className="w-full mx-auto p-8 bg-black min-h-screen text-zinc-300 font-sans selection:bg-orange-900 selection:text-white">
			{/* Header */}
			<div className="mb-8 flex items-end justify-between border-b border-zinc-900 pb-6">
				<div>
					<h1 className="text-3xl font-bold text-white tracking-tight uppercase flex items-center gap-2">
						<span className="text-orange-600">ORGANIZATIONS</span>
					</h1>
					<p className="text-[10px] font-bold text-zinc-500 tracking-[0.2em] mt-2 uppercase">
						{loading || initialLoading ? 'Loading…' : 'Browse and manage all organizations'}
					</p>
				</div>
				<div>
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
						className="h-[38px] px-4 rounded-sm bg-white text-black text-xs font-bold uppercase tracking-widest hover:bg-zinc-200 transition-colors focus:outline-none flex items-center justify-center gap-2"
					>
						<Plus className="h-3 w-3" />
						<span>Create Organization</span>
					</button>
				</div>
			</div>

			{/* Search and Download */}
			<div className="mb-4 flex items-end gap-6">
				<div className="relative flex-1">
					<label className="block text-[10px] font-bold uppercase tracking-widest text-orange-600 mb-2">SEARCH</label>
					<div className="relative group">
						<Search className="absolute left-0 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500 group-focus-within:text-white transition-colors" />
						<input
							value={search}
							onChange={(e) => setSearch(e.target.value)}
							placeholder="SEARCH ORGANIZATIONS..."
							className="w-full bg-transparent border-b border-zinc-800 pl-8 pr-3 py-2 text-sm text-white placeholder-zinc-700 focus:outline-none focus:border-white transition-colors font-medium tracking-wide"
						/>
					</div>
				</div>
				{/* Organization Type Filter - only show when on root view */}
				{parentFilter === null && (
					<div className="flex flex-col">
						<label htmlFor="org-type-filter" className="block text-[10px] font-bold uppercase tracking-widest text-orange-600 mb-2">TYPE</label>
						<select
							id="org-type-filter"
							value={orgTypeFilter}
							onChange={(e) => setOrgTypeFilter(e.target.value as 'all' | 'root' | 'child')}
							className="min-w-[140px] h-[38px] bg-transparent border-b border-zinc-800 text-white text-sm focus:outline-none focus:border-white transition-colors font-medium cursor-pointer"
						>
							<option value="all" className="bg-black text-white">All</option>
							<option value="root" className="bg-black text-white">Root orgs</option>
							<option value="child" className="bg-black text-white">Child orgs</option>
						</select>
					</div>
				)}
				<div className="flex flex-col">
					<label className="block text-[10px] font-bold uppercase tracking-widest text-transparent mb-2 select-none">Download</label>
					<button
						type="button"
						className="inline-flex items-center justify-center gap-2 border border-zinc-800 bg-transparent text-zinc-400 hover:bg-white hover:text-black hover:border-white text-sm font-bold uppercase tracking-wider px-4 py-2 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-zinc-400 disabled:hover:border-zinc-800"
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
				<div className="flex flex-col">
					<label className="block text-[10px] font-bold uppercase tracking-widest text-transparent mb-2 select-none">Refresh</label>
					<button
						onClick={() => {
							const isRoot = parentFilter === null && orgTypeFilter !== 'all' 
								? orgTypeFilter === 'root' 
								: undefined;
							loadOrgs(debouncedSearch, currentPage, parentFilter, isRoot);
						}}
						disabled={loading || initialLoading}
						className="inline-flex items-center justify-center gap-2 border border-zinc-800 bg-transparent text-zinc-400 hover:bg-white hover:text-black hover:border-white text-sm font-bold uppercase tracking-wider px-4 py-2 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-zinc-400 disabled:hover:border-zinc-800"
					>
						<RotateCw className={`h-4 w-4 ${(loading || initialLoading) ? 'animate-spin' : ''}`} />
						Refresh
					</button>
				</div>
			</div>

			{/* Clear Filters Button */}
			{(search || parentFilter !== null || (parentFilter === null && orgTypeFilter !== 'all')) && (
				<div className="mb-8">
					<button
						onClick={() => {
							setSearch('');
							setDebouncedSearch('');
							setParentFilter(null);
							setBreadcrumbs([]);
							setOrgTypeFilter('all');
							setCurrentPage(1);
							loadOrgs('', 1, null, undefined);
						}}
						className="text-[10px] font-bold uppercase tracking-widest text-rose-500 hover:text-rose-400 flex items-center gap-2 transition-colors"
					>
						<X className="h-3 w-3" />
						Clear Filters
					</button>
				</div>
			)}			{/* Breadcrumb Navigation */}
			{breadcrumbs.length > 0 && (
				<div className="mb-6 flex items-center gap-2 text-sm">
					<button
						onClick={() => handleBreadcrumbClick(-1)}
						className="text-orange-500 hover:text-orange-400 font-medium uppercase tracking-wide text-xs"
					>
						All Organizations
					</button>
					{breadcrumbs.map((crumb, index) => (
						<div key={crumb.id} className="flex items-center gap-2">
							<span className="text-zinc-600">/</span>
							{index === breadcrumbs.length - 1 ? (
								<span className="text-zinc-200 font-medium uppercase tracking-wide text-xs">{crumb.name}</span>
							) : (
								<button
									onClick={() => handleBreadcrumbClick(index)}
									className="text-orange-500 hover:text-orange-400 font-medium uppercase tracking-wide text-xs"
								>
									{crumb.name}
								</button>
							)}
						</div>
					))}
				</div>
			)}

			{/* Organizations Table */}
			<div className="border bg-black border-zinc-800">
				{/* Top summary + pagination */}
				<div className="flex items-center justify-between px-6 py-4 border-b border-zinc-800 bg-zinc-900/30">
					<span className="text-xs font-bold uppercase tracking-widest text-zinc-500">{renderCountText()}</span>
					{!loading && !initialLoading && orgs && orgs.length > 0 && <Pagination />}
				</div>
				<div className="overflow-x-auto">
					{(initialLoading || loading) ? (
						<div className="p-8 text-center text-sm text-zinc-400">
							<Loader2 className="h-6 w-6 animate-spin mx-auto mb-2 text-orange-600" />
							Loading organizations…
						</div>
					) : error ? (
						<div className="p-8 text-center">
							<p className="text-sm text-red-400 mb-3">{error}</p>
							<button
								onClick={() => {
									const isRoot = parentFilter === null && orgTypeFilter !== 'all' 
										? orgTypeFilter === 'root' 
										: undefined;
									loadOrgs(debouncedSearch, currentPage, parentFilter, isRoot);
								}}
								className="inline-flex items-center gap-2 bg-red-900/30 hover:bg-red-900/50 border border-red-900/50 text-red-400 text-xs font-bold uppercase tracking-wider px-3 py-1.5"
							>
								Retry
							</button>
						</div>
					) : orgs.length === 0 ? (
						<div className="p-8 text-center text-sm text-zinc-400">
							No organizations found.
						</div>
					) : (
						<table className="w-full">
							<thead className="bg-zinc-900/50 border-b border-zinc-800">
								<tr>
									<th className="px-4 py-3 text-left text-[10px] font-bold uppercase tracking-widest text-zinc-400">Name</th>
									<th className="px-4 py-3 text-left text-[10px] font-bold uppercase tracking-widest text-zinc-400">Parent</th>
									<th className="px-4 py-3 text-left text-[10px] font-bold uppercase tracking-widest text-zinc-400">Children</th>
									<th className="px-4 py-3 text-left text-[10px] font-bold uppercase tracking-widest text-zinc-400">Base Split</th>
									<th className="px-4 py-3 text-left text-[10px] font-bold uppercase tracking-widest text-zinc-400">Created</th>
									<th className="px-4 py-3 text-left text-[10px] font-bold uppercase tracking-widest text-zinc-400">Updated</th>
									<th className="px-4 py-3 text-right text-[10px] font-bold uppercase tracking-widest text-zinc-400">Actions</th>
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
					<div className="flex items-center justify-between px-6 py-4 border-t border-zinc-800 bg-zinc-900/30">
						<span className="text-xs font-bold uppercase tracking-widest text-zinc-500">{renderCountText()}</span>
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
					<div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={() => !creating && setShowCreate(false)} />
					<div className="relative w-full max-w-md border border-zinc-800 bg-black shadow-xl p-6 flex flex-col gap-5">
						<div className="flex items-center justify-between border-b border-zinc-900 pb-4">
							<h2 id="create-org-title" className="text-lg font-bold text-white uppercase tracking-wide">Create Organization</h2>
							<button
								onClick={() => !creating && setShowCreate(false)}
								className="text-zinc-500 hover:text-zinc-300 text-2xl leading-none"
								aria-label="Close dialog"
							>&times;</button>
						</div>
						<form onSubmit={handleCreateSubmit} className="space-y-4">
							<div className="space-y-2">
								<label htmlFor="create-org-name" className="text-[10px] font-bold uppercase tracking-widest text-orange-600">Name</label>
								<input
									id="create-org-name"
									type="text"
									value={newName}
									onChange={e => setNewName(e.target.value)}
									className="w-full border-b border-zinc-800 bg-transparent px-0 py-2 text-sm text-white placeholder-zinc-700 focus:outline-none focus:border-white transition-colors"
									placeholder="e.g. Pendant Publishing"
									required
								/>
							</div>
							<div className="space-y-2 relative" ref={parentDropdownRef}>
								<label className="text-[10px] font-bold uppercase tracking-widest text-orange-600">Parent Organization (optional)</label>
								<div className="relative">
									{newParent && newParentName ? (
										<div className="w-full border-b border-zinc-800 bg-transparent px-0 py-2 text-sm">
											<div className="inline-flex items-center gap-1.5 bg-orange-900/30 text-orange-400 border border-orange-900/50 px-2.5 py-1 text-sm font-medium">
												<span>{newParentName}</span>
												<button
													type="button"
													onClick={() => {
														setNewParent('');
														setNewParentName('');
														setParentSearchQuery('');
														setParentSearchResults([]);
													}}
													className="ml-1 hover:bg-orange-900/60 p-0.5 transition-colors"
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
												className="w-full border-b border-zinc-800 bg-transparent px-0 py-2 text-sm text-white placeholder-zinc-700 focus:outline-none focus:border-white transition-colors"
												placeholder="Search for parent organization..."
											/>
											{searchingParents && (
												<div className="absolute right-0 top-1/2 -translate-y-1/2">
													<Loader2 className="h-4 w-4 animate-spin text-zinc-400" />
												</div>
											)}
										</>
									)}
								</div>
								{!newParent && showParentDropdown && parentSearchResults.length > 0 && (
									<div className="absolute z-10 w-full mt-1 bg-zinc-900 border border-zinc-800 shadow-lg max-h-60 overflow-y-auto">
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
												className="w-full text-left px-3 py-2 text-sm hover:bg-zinc-800 text-zinc-200 border-b border-zinc-800 last:border-b-0"
											>
												{org.name}
											</button>
										))}
									</div>
								)}
								{!newParent && showParentDropdown && debouncedParentSearch && !searchingParents && parentSearchResults.length === 0 && (
									<div className="absolute z-10 w-full mt-1 bg-zinc-900 border border-zinc-800 shadow-lg px-3 py-2 text-sm text-zinc-500">
										No organizations found
									</div>
								)}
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
									disabled={creating || !newName.trim()} 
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

			{/* Edit Modal */}
			{showEdit && (
				<div
					className="fixed inset-0 z-50 flex items-center justify-center p-4"
					role="dialog" 
					aria-modal="true" 
					aria-labelledby="edit-org-title"
					onKeyDown={(e) => { if (e.key === 'Escape' && !savingEdit) setShowEdit(false); }}
				>
					<div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={() => !savingEdit && setShowEdit(false)} />
					<div className="relative w-full max-w-md border border-zinc-800 bg-black shadow-xl p-6 flex flex-col gap-5">
						<div className="flex items-center justify-between border-b border-zinc-900 pb-4">
							<h2 id="edit-org-title" className="text-lg font-bold text-white uppercase tracking-wide">Edit Organization</h2>
							<button
								onClick={() => !savingEdit && setShowEdit(false)}
								className="text-zinc-500 hover:text-zinc-300 text-2xl leading-none"
								aria-label="Close dialog"
							>&times;</button>
						</div>
						<form onSubmit={handleEditSubmit} className="space-y-4">
							<div className="space-y-2">
								<label htmlFor="edit-org-name" className="text-[10px] font-bold uppercase tracking-widest text-orange-600">Name</label>
								<input
									id="edit-org-name"
									type="text"
									value={editName}
									onChange={e => setEditName(e.target.value)}
									className="w-full border-b border-zinc-800 bg-transparent px-0 py-2 text-sm text-white placeholder-zinc-700 focus:outline-none focus:border-white transition-colors"
									placeholder="Organization name"
									required
								/>
							</div>
							<div className="space-y-2 relative" ref={editParentDropdownRef}>
								<label className="text-[10px] font-bold uppercase tracking-widest text-orange-600">Parent Organization (optional)</label>
								<div className="relative">
									{editParent && editParentName ? (
										<div className="w-full border-b border-zinc-800 bg-transparent px-0 py-2 text-sm">
											<div className="inline-flex items-center gap-1.5 bg-orange-900/30 text-orange-400 border border-orange-900/50 px-2.5 py-1 text-sm font-medium">
												<span>{editParentName}</span>
												<button
													type="button"
													onClick={() => {
														setEditParent('');
														setEditParentName('');
														setEditParentSearchQuery('');
														setEditParentSearchResults([]);
													}}
													className="ml-1 hover:bg-orange-900/60 p-0.5 transition-colors"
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
												className="w-full border-b border-zinc-800 bg-transparent px-0 py-2 text-sm text-white placeholder-zinc-700 focus:outline-none focus:border-white transition-colors"
												placeholder="Search for parent organization..."
											/>
											{searchingEditParents && (
												<div className="absolute right-0 top-1/2 -translate-y-1/2">
													<Loader2 className="h-4 w-4 animate-spin text-zinc-400" />
												</div>
											)}
										</>
									)}
								</div>
								{!editParent && showEditParentDropdown && editParentSearchResults.length > 0 && (
									<div className="absolute z-10 w-full mt-1 bg-zinc-900 border border-zinc-800 shadow-lg max-h-60 overflow-y-auto">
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
												className="w-full text-left px-3 py-2 text-sm hover:bg-zinc-800 text-zinc-200 border-b border-zinc-800 last:border-b-0"
											>
												{org.name}
											</button>
										))}
									</div>
								)}
								{!editParent && showEditParentDropdown && debouncedEditParentSearch && !searchingEditParents && editParentSearchResults.length === 0 && (
									<div className="absolute z-10 w-full mt-1 bg-zinc-900 border border-zinc-800 shadow-lg px-3 py-2 text-sm text-zinc-500">
										No organizations found
									</div>
								)}
							</div>
							{editError && <p className="text-xs text-red-400">{editError}</p>}
							<div className="flex items-center justify-end gap-3 pt-2">
								<button 
									type="button" 
									disabled={savingEdit} 
									onClick={() => setShowEdit(false)} 
									className="text-sm px-3 py-1.5 border border-zinc-800 bg-transparent text-zinc-400 hover:bg-zinc-900 hover:text-white uppercase tracking-wider font-bold"
								>
									Cancel
								</button>
								<button 
									type="submit" 
									disabled={savingEdit || !editName.trim()} 
									className="inline-flex items-center gap-2 text-sm px-4 py-2 bg-orange-600 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-orange-700 text-white uppercase tracking-wider font-bold focus:outline-none"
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
					<div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={() => !deleting && setShowDelete(false)} />
					<div className="relative w-full max-w-md border border-zinc-800 bg-black shadow-xl p-6 flex flex-col gap-5">
						<div className="flex items-center justify-between border-b border-zinc-900 pb-4">
							<h2 id="delete-org-title" className="text-lg font-bold text-white uppercase tracking-wide">Delete Organization</h2>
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
								This action is permanent and any YouTube assets assigned to this organization will have no owner.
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
									onClick={confirmDelete} 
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
		</div>
	);
}
