import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Plus, Loader2, Edit, Trash2, X, Copy, ScrollText, Pencil } from 'lucide-react';
import { getOrganizations, downloadOrganizations, createOrganization, editOrganization, deleteOrganization, getOrganization } from '@/api/orgs';
import type { OrganizationResult } from '@/api/data';
import { getCookie } from '@/api/data';
import { useToast } from '@/components/Toast';
import { getBaseContracts, type BaseContract } from '@/api/baseContracts';

interface PayeeResult {
  id: string;
  name: string;
  email: string;
}

// Simple row component for flat table display
function OrgRow({ org, onEdit, onDelete, onChannels, onViewChildren, onCreateBaseContract, onCreatePayee, onEditPayee }: { 
	org: OrganizationResult; 
	onEdit: (org: OrganizationResult) => void; 
	onDelete: (org: OrganizationResult) => void; 
	onChannels: (org: OrganizationResult) => void; 
	onViewChildren: (org: OrganizationResult) => void;
	onCreateBaseContract: (org: OrganizationResult) => void;
	onCreatePayee: (orgId: string, orgName: string) => void;
	onEditPayee: (payeeId: string, payeeName: string, orgName: string) => void;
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
			<td className="px-4 py-3.5 text-xs text-zinc-400">
				{new Date(org.created_at).toLocaleDateString()}
			</td>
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
			<td className="px-4 py-3.5 text-sm text-zinc-400 text-left">
				{hasParent ? (
					<button
						type="button"
						onClick={() => onViewChildren({ id: org.parent_id!, name: org.parent_name! } as OrganizationResult)}
						className="text-orange-500 hover:text-orange-400 underline font-medium text-left"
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
				{org.contract_base_id ? (
					<span className="text-zinc-300 font-medium">{org.contract_base_matter_split}%</span>
				) : (
					<div className="group/contract relative inline-block">
						<span className="text-red-500 font-medium group-hover/contract:opacity-0 transition-opacity whitespace-nowrap">! No Base Contract</span>
						<span
							onClick={() => onCreateBaseContract(org)}
							className="absolute inset-0 opacity-0 group-hover/contract:opacity-100 transition-opacity inline-flex items-center justify-start text-xs font-bold uppercase tracking-wider text-emerald-400 whitespace-nowrap cursor-pointer"
						>
							Create 
						</span>
					</div>
				)}
			</td>
			<td className="px-4 py-3.5 text-xs text-zinc-400">
				{org.payee_name ? (
					<button
						type="button"
						onClick={() => org.payee_id && org.payee_name && onEditPayee(org.payee_id, org.payee_name, org.name)}
						className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium bg-zinc-800/50 text-zinc-200 border border-zinc-700/50 rounded-sm hover:bg-orange-900/30 hover:text-orange-400 hover:border-orange-900/50 transition-all group/payee-edit"
					>
						<span>{org.payee_name}</span>
						<Pencil className="h-3 w-3 opacity-0 group-hover/payee-edit:opacity-100 transition-opacity" />
					</button>
				) : org.contract_base_pay_parent ? (
					<span className="inline-flex items-center px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-purple-900/30 text-purple-400 border border-purple-900/50 rounded-sm">
						Parent
					</span>
				) : (
					<div className="group/payee relative inline-block">
						<span className="text-red-500 font-medium group-hover/payee:opacity-0 transition-opacity whitespace-nowrap">! No Payee</span>
						<button
							type="button"
							onClick={() => onCreatePayee(org.id, org.name)}
							className="absolute inset-0 opacity-0 group-hover/payee:opacity-100 transition-opacity inline-flex items-center justify-start text-xs font-bold uppercase tracking-wider text-emerald-400 whitespace-nowrap cursor-pointer hover:text-emerald-300"
						>
							Create
						</button>
					</div>
				)}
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
					</button>
					<button
						type="button"
						onClick={() => onDelete(org)}
						className="inline-flex items-center gap-1 border text-xs font-bold uppercase tracking-wider px-2.5 py-1 transition border-red-900/50 bg-red-900/30 text-red-400 hover:bg-red-900/50"
					>
						<Trash2 className="h-3 w-3" />
					</button>
				</div>
			</td>
		</tr>
	);
}

// Main component
export default function Orgs() {
	const navigate = useNavigate();
	const { showToast } = useToast();
	const [activeTab, setActiveTab] = useState<'organizations' | 'base-splits'>('organizations');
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

	// Base Contracts state
	const [isDialogOpen, setIsDialogOpen] = useState(false);
	const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
	const [editingContract, setEditingContract] = useState<BaseContract | null>(null);

	// Payee Creation state
	const [createPayeeDialogOpen, setCreatePayeeDialogOpen] = useState(false);
	const [newPayeeName, setNewPayeeName] = useState('');
	const [payeeOrgId, setPayeeOrgId] = useState<string | null>(null);
	const [payeeOrgName, setPayeeOrgName] = useState<string>('');
	const [creatingPayee, setCreatingPayee] = useState(false);

	// Payee Edit state
	const [editPayeeDialogOpen, setEditPayeeDialogOpen] = useState(false);
	const [editPayeeId, setEditPayeeId] = useState<string | null>(null);
	const [editPayeeName, setEditPayeeName] = useState('');
	const [editPayeeOrgName, setEditPayeeOrgName] = useState<string>('');
	const [updatingPayee, setUpdatingPayee] = useState(false);
	const [selectedOrganization, setSelectedOrganization] = useState<OrganizationResult | null>(null);
	const [organizations, setOrganizations] = useState<OrganizationResult[]>([]);
	const [loadingOrganizations, setLoadingOrganizations] = useState(false);
	const [organizationSearch, setOrganizationSearch] = useState<string>('');
	const [organizationDropdownOpen, setOrganizationDropdownOpen] = useState(false);
	const organizationDropdownRef = useRef<HTMLDivElement>(null);
	const organizationSearchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

	const [payees, setPayees] = useState<PayeeResult[]>([]);
	const [loadingPayees, setLoadingPayees] = useState(false);
	const [payeeSearch, setPayeeSearch] = useState<string>('');
	const [activePayeeDropdownIndex, setActivePayeeDropdownIndex] = useState<number | null>(null);

	const [matterSplit, setMatterSplit] = useState<string>('');
	const [payParent, setPayParent] = useState(false);
	const [parentSplit, setParentSplit] = useState<string>('0');
	const [referrals, setReferrals] = useState<{ payee: PayeeResult | null; split: string }[]>([]);
	const payeeSearchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const [isSubmitting, setIsSubmitting] = useState(false);

	// Base Contracts table state
	const [baseContracts, setBaseContracts] = useState<BaseContract[]>([]);
	const [loadingContracts, setLoadingContracts] = useState(false);
	const [contractsError, setContractsError] = useState<string | null>(null);
	const [contractsCurrentPage, setContractsCurrentPage] = useState(1);
	const [contractsTotalPages, setContractsTotalPages] = useState(1);
	const [contractsTotal, setContractsTotal] = useState(0);
	const [payeeLookup, setPayeeLookup] = useState<Record<string, string>>({});
	const [deletingIds, setDeletingIds] = useState<Set<string>>(new Set());
	const [contractsSearch, setContractsSearch] = useState<string>('');
	const [debouncedContractsSearch, setDebouncedContractsSearch] = useState<string>('');
	const contractsSearchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const [deleteContractDialogOpen, setDeleteContractDialogOpen] = useState(false);
	const [contractToDelete, setContractToDelete] = useState<BaseContract | null>(null);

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

	function handleCreatePayee(orgId: string, orgName: string) {
		setPayeeOrgId(orgId);
		setPayeeOrgName(orgName);
		setNewPayeeName('');
		setCreatePayeeDialogOpen(true);
		// Focus input after a tick
		setTimeout(() => {
			const el = document.getElementById('new-payee-name');
			if (el) el.focus();
		}, 50);
	}

	function handleEditPayee(payeeId: string, payeeName: string, orgName: string) {
		setEditPayeeId(payeeId);
		setEditPayeeName(payeeName);
		setEditPayeeOrgName(orgName);
		setEditPayeeDialogOpen(true);
		// Focus input after a tick
		setTimeout(() => {
			const el = document.getElementById('edit-payee-name');
			if (el) el.focus();
		}, 50);
	}

	async function handleEditPayeeSubmit(e: React.FormEvent) {
		e.preventDefault();
		if (!editPayeeName.trim() || !editPayeeId) return;

		setUpdatingPayee(true);
		try {
			const csrf = getCookie('csrf');
			const response = await fetch(`/api/admin/payees/${editPayeeId}`, {
				method: 'PATCH',
				headers: {
					'Content-Type': 'application/json',
					...(csrf ? { 'X-CSRF-Token': csrf } : {}),
				},
				body: JSON.stringify({
					name: editPayeeName.trim()
				})
			});

			if (response.ok) {
				showToast('Payee updated successfully', 'success');
				setEditPayeeDialogOpen(false);
				
				// Reload the list
				const isRoot = parentFilter === null && orgTypeFilter !== 'all' 
					? orgTypeFilter === 'root' 
					: undefined;
				loadOrgs(debouncedSearch, currentPage, parentFilter, isRoot);
			} else {
				const data = await response.json().catch(() => ({}));
				showToast(data.error || 'Failed to update payee', 'error');
			}
		} catch (error) {
			console.error('Error updating payee:', error);
			showToast('An error occurred while updating payee', 'error');
		} finally {
			setUpdatingPayee(false);
		}
	}

	async function handleCreatePayeeSubmit(e: React.FormEvent) {
		e.preventDefault();
		if (!newPayeeName.trim() || !payeeOrgId) return;

		setCreatingPayee(true);
		try {
			const csrf = getCookie('csrf');
			const response = await fetch('/api/admin/payees', {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					...(csrf ? { 'X-CSRF-Token': csrf } : {}),
				},
				body: JSON.stringify({
					name: newPayeeName.trim(),
					organization: payeeOrgId,
					within_organization: payeeOrgId
				})
			});

			if (response.ok) {
				showToast('Payee created successfully', 'success');
				setCreatePayeeDialogOpen(false);
				
				// Reload the list
				const isRoot = parentFilter === null && orgTypeFilter !== 'all' 
					? orgTypeFilter === 'root' 
					: undefined;
				loadOrgs(debouncedSearch, currentPage, parentFilter, isRoot);
			} else {
				const data = await response.json().catch(() => ({}));
				showToast(data.error || 'Failed to create payee', 'error');
			}
		} catch (error) {
			console.error('Error creating payee:', error);
			showToast('An error occurred while creating payee', 'error');
		} finally {
			setCreatingPayee(false);
		}
	}

	function handleCreateBaseContract(org: OrganizationResult) {
		// Set the organization for the base contract
		setSelectedOrganization(org);
		// Reset form fields
		setMatterSplit('');
		setPayParent(false);
		setParentSplit('0');
		setReferrals([]);
		// Open the dialog
		setIsDialogOpen(true);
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

	// Fetch organizations with search support (for base contracts)
	const fetchOrganizations = useCallback(async (search: string = '') => {
		setLoadingOrganizations(true);
		try {
			const queryParams = new URLSearchParams();
			if (search) queryParams.append('search', search);

			const response = await fetch('/api/organizations?' + queryParams.toString(), {
				method: 'GET',
				credentials: 'include',
				headers: { 'Content-Type': 'application/json' },
			});
			if (response.ok) {
				const data = await response.json();
				if (data?.data) {
					setOrganizations(data.data);
				}
			}
		} catch (error) {
			console.error('Failed to load organizations:', error);
		} finally {
			setLoadingOrganizations(false);
		}
	}, []);

	// Fetch payees with search support
	const fetchPayees = useCallback(async (search: string = '') => {
		setLoadingPayees(true);
		try {
			const queryParams = new URLSearchParams();
			if (search) queryParams.append('search', search);

			const response = await fetch('/api/admin/payees?' + queryParams.toString(), {
				method: 'GET',
				credentials: 'include',
				headers: { 'Content-Type': 'application/json' },
			});
			if (response.ok) {
				const data = await response.json();
				if (data?.data) {
					setPayees(data.data);
				}
			}
		} catch (error) {
			console.error('Failed to load payees:', error);
		} finally {
			setLoadingPayees(false);
		}
	}, []);

	// Load base contracts
	const loadBaseContracts = useCallback(async (page: number = 1) => {
		setLoadingContracts(true);
		setContractsError(null);
		try {
			const response = await getBaseContracts(page, 50, debouncedContractsSearch || undefined);
			if (response.ok && response.data) {
				setBaseContracts(response.data.data);
				setContractsCurrentPage(response.data.page);
				setContractsTotalPages(response.data.total_pages);
				setContractsTotal(response.data.total);

				// Build payee lookup
				const payeeIds = new Set<string>();
				
				response.data.data.forEach(contract => {
					contract.contract_referral.forEach(ref => {
						payeeIds.add(ref.payee);
					});
				});

				// Fetch payee names
				if (payeeIds.size > 0) {
					const payeeResponse = await fetch('/api/admin/payees', {
						method: 'GET',
						credentials: 'include',
						headers: { 'Content-Type': 'application/json' },
					});
					if (payeeResponse.ok) {
						const payeeData = await payeeResponse.json();
						if (payeeData?.data) {
							const lookup: Record<string, string> = {};
							payeeData.data.forEach((payee: PayeeResult) => {
								lookup[payee.id] = payee.name;
							});
							setPayeeLookup(lookup);
						}
					}
				}
			} else {
				setContractsError('Failed to load base contracts');
			}
		} catch (error) {
			console.error('Error loading base contracts:', error);
			setContractsError('An error occurred while loading base contracts');
		} finally {
			setLoadingContracts(false);
		}
	}, [debouncedContractsSearch]);

	// Load base contracts on mount
	useEffect(() => {
		if (activeTab === 'base-splits') {
			loadBaseContracts(contractsCurrentPage);
		}
	}, [activeTab]);

	// Debounced search effect for contracts
	useEffect(() => {
		if (contractsSearchDebounceRef.current) {
			clearTimeout(contractsSearchDebounceRef.current);
		}
		contractsSearchDebounceRef.current = setTimeout(() => {
			setDebouncedContractsSearch(contractsSearch.trim());
		}, 500);
		return () => {
			if (contractsSearchDebounceRef.current) {
				clearTimeout(contractsSearchDebounceRef.current);
			}
		};
	}, [contractsSearch]);

	// Reload when debounced search changes
	useEffect(() => {
		if (activeTab === 'base-splits') {
			setContractsCurrentPage(1);
			loadBaseContracts(1);
		}
	}, [debouncedContractsSearch, activeTab]);

	// Handle edit base contract
	const handleEditContract = async (contract: BaseContract) => {
		setEditingContract(contract);
		
		// Find and set the organization
		const org = organizations.find(o => o.id === contract.organization_id);
		if (!org) {
			// Fetch the specific organization if not in the list
			try {
				const response = await fetch('/api/organizations', {
					method: 'GET',
					credentials: 'include',
					headers: { 'Content-Type': 'application/json' },
				});
				if (response.ok) {
					const data = await response.json();
					const foundOrg = data.data?.find((o: OrganizationResult) => o.id === contract.organization_id);
					if (foundOrg) {
						setSelectedOrganization(foundOrg);
					}
				}
			} catch (error) {
				console.error('Failed to load organization:', error);
			}
		} else {
			setSelectedOrganization(org);
		}
		
		// Set form values
		setMatterSplit(contract.matter_split.toString());
		setPayParent(contract.pay_parent);
		setParentSplit(contract.parent_split?.toString() || '0');
		
		// Set referrals with full payee objects
		const referralsWithPayees = await Promise.all(
			contract.contract_referral.map(async (ref) => {
				const payee = payees.find(p => p.id === ref.payee);
				if (payee) {
					return { payee, split: ref.split.toString() };
				}
				// If payee not in current list, fetch all payees
				return { payee: { id: ref.payee, name: payeeLookup[ref.payee] || ref.payee, email: '' }, split: ref.split.toString() };
			})
		);
		setReferrals(referralsWithPayees);
		
		setIsEditDialogOpen(true);
	};

	// Handle delete base contract - opens confirmation dialog
	const handleDeleteContract = (contract: BaseContract) => {
		setContractToDelete(contract);
		setDeleteContractDialogOpen(true);
	};

	// Confirm delete base contract
	const handleDeleteContractConfirm = async () => {
		if (!contractToDelete) return;

		setDeletingIds(prev => new Set(prev).add(contractToDelete.id));
		setDeleteContractDialogOpen(false);

		try {
			const csrf = getCookie('csrf');
			const response = await fetch(`/api/admin/base-contracts/${contractToDelete.organization_id}`, {
				method: 'DELETE',
				credentials: 'include',
				headers: {
					'Content-Type': 'application/json',
					...(csrf ? { 'X-CSRF-Token': csrf } : {}),
				},
			});

			if (response.ok) {
				showToast('Base contract deleted successfully', 'success');
				loadBaseContracts(contractsCurrentPage);
			} else {
				const errorData = await response.json().catch(() => ({}));
				showToast(errorData?.error || 'Failed to delete base contract', 'error');
			}
		} catch (error) {
			console.error('Error deleting base contract:', error);
			showToast('An error occurred while deleting the base contract', 'error');
		} finally {
			setDeletingIds(prev => {
				const next = new Set(prev);
				next.delete(contractToDelete.id);
				return next;
			});
			setContractToDelete(null);
		}
	};

	// Cancel delete base contract
	const handleDeleteContractCancel = () => {
		setDeleteContractDialogOpen(false);
		setContractToDelete(null);
	};

	// Load organizations when dialog opens and when search changes
	useEffect(() => {
		if (!isDialogOpen && !isEditDialogOpen) return;

		if (organizationSearchDebounceRef.current) {
			clearTimeout(organizationSearchDebounceRef.current);
		}

		organizationSearchDebounceRef.current = setTimeout(() => {
			fetchOrganizations(organizationSearch);
		}, 300);

		return () => {
			if (organizationSearchDebounceRef.current) {
				clearTimeout(organizationSearchDebounceRef.current);
			}
		};
	}, [isDialogOpen, isEditDialogOpen, organizationSearch, fetchOrganizations]);

	// Load payees when search changes (if dropdown is active) or initial
	useEffect(() => {
		if (payeeSearchDebounceRef.current) {
			clearTimeout(payeeSearchDebounceRef.current);
		}
		payeeSearchDebounceRef.current = setTimeout(() => {
			fetchPayees(payeeSearch);
		}, 300);
		return () => {
			if (payeeSearchDebounceRef.current) clearTimeout(payeeSearchDebounceRef.current);
		};
	}, [payeeSearch, fetchPayees]);

	// Handle click outside organization dropdown
	useEffect(() => {
		const handleClickOutside = (event: MouseEvent) => {
			if (organizationDropdownRef.current && !organizationDropdownRef.current.contains(event.target as Node)) {
				setOrganizationDropdownOpen(false);
			}
			// Also close payee dropdown if clicking outside
			if (activePayeeDropdownIndex !== null) {
				const dropdownEl = document.getElementById(`payee-dropdown-${activePayeeDropdownIndex}`);
				const buttonEl = document.getElementById(`payee-button-${activePayeeDropdownIndex}`);
				if (dropdownEl && !dropdownEl.contains(event.target as Node) && buttonEl && !buttonEl.contains(event.target as Node)) {
					setActivePayeeDropdownIndex(null);
				}
			}
		};

		if (organizationDropdownOpen || activePayeeDropdownIndex !== null) {
			document.addEventListener('mousedown', handleClickOutside);
		}
		return () => {
			document.removeEventListener('mousedown', handleClickOutside);
		};
	}, [organizationDropdownOpen, activePayeeDropdownIndex]);

	const filteredOrganizations = organizations;
	const filteredPayees = payees;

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
		</div>

		{/* Tabs */}
		<div className="mb-8 border-b border-zinc-900">
			<div className="flex gap-8">
				<button
					onClick={() => setActiveTab('organizations')}
					className={`pb-4 text-[10px] font-bold uppercase tracking-widest transition-colors relative ${
						activeTab === 'organizations'
							? 'text-white'
							: 'text-zinc-600 hover:text-zinc-400'
					}`}
				>
					Organizations
					{activeTab === 'organizations' && (
						<div className="absolute bottom-0 left-0 right-0 h-0.5 bg-orange-600" />
					)}
				</button>
				<button
					onClick={() => setActiveTab('base-splits')}
					className={`pb-4 text-[10px] font-bold uppercase tracking-widest transition-colors relative ${
						activeTab === 'base-splits'
							? 'text-white'
							: 'text-zinc-600 hover:text-zinc-400'
					}`}
				>
					Base Contracts
					{activeTab === 'base-splits' && (
						<div className="absolute bottom-0 left-0 right-0 h-0.5 bg-orange-600" />
					)}
				</button>
			</div>
		</div>

		{/* Tab Content */}
		{activeTab === 'organizations' && (
			<>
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
					<label className="block text-[10px] font-bold uppercase tracking-widest text-transparent mb-2 select-none">Create</label>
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
									<th className="px-4 py-3 text-left text-[10px] font-bold uppercase tracking-widest text-zinc-400">Created</th>
									<th className="px-4 py-3 text-left text-[10px] font-bold uppercase tracking-widest text-zinc-400">Name</th>
									<th className="px-4 py-3 text-left text-[10px] font-bold uppercase tracking-widest text-zinc-400">Parent</th>
									<th className="px-4 py-3 text-left text-[10px] font-bold uppercase tracking-widest text-zinc-400">Children</th>
									<th className="px-4 py-3 text-left text-[10px] font-bold uppercase tracking-widest text-zinc-400">Base Contract</th>
									<th className="px-4 py-3 text-left text-[10px] font-bold uppercase tracking-widest text-zinc-400">Payee</th>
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
										onCreateBaseContract={handleCreateBaseContract}
										onCreatePayee={handleCreatePayee}
										onEditPayee={handleEditPayee}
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

			{/* Create Payee Modal */}
			{createPayeeDialogOpen && (
				<div
					className="fixed inset-0 z-50 flex items-center justify-center p-4"
					role="dialog"
					aria-modal="true"
					aria-labelledby="create-payee-title"
					onKeyDown={(e) => { if (e.key === 'Escape' && !creatingPayee) setCreatePayeeDialogOpen(false); }}
				>
					<div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={() => !creatingPayee && setCreatePayeeDialogOpen(false)} />
					<div className="relative w-full max-w-md border border-zinc-800 bg-black shadow-xl p-6 flex flex-col gap-5">
						<div className="flex items-center justify-between border-b border-zinc-900 pb-4">
							<h2 id="create-payee-title" className="text-lg font-bold text-white uppercase tracking-wide">Create Payee</h2>
							<button
								onClick={() => !creatingPayee && setCreatePayeeDialogOpen(false)}
								className="text-zinc-500 hover:text-zinc-300 text-2xl leading-none"
								aria-label="Close dialog"
							>&times;</button>
						</div>
						{payeeOrgName && (
							<div className="-mt-2 mb-2">
								<div className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1">Organization</div>
								<div className="text-sm text-zinc-300 font-medium">{payeeOrgName}</div>
							</div>
						)}
						<form onSubmit={handleCreatePayeeSubmit} className="space-y-4">
							<div className="space-y-2">
								<label htmlFor="new-payee-name" className="text-[10px] font-bold uppercase tracking-widest text-orange-600">Payee Name</label>
								<input
									id="new-payee-name"
									type="text"
									value={newPayeeName}
									onChange={e => setNewPayeeName(e.target.value)}
									className="w-full border-b border-zinc-800 bg-transparent px-0 py-2 text-sm text-white placeholder-zinc-700 focus:outline-none focus:border-white transition-colors"
									placeholder="e.g. John Doe"
									required
									autoFocus
								/>
							</div>
							<div className="flex items-center justify-end gap-3 pt-2">
								<button 
									type="button" 
									disabled={creatingPayee} 
									onClick={() => setCreatePayeeDialogOpen(false)} 
									className="text-sm px-3 py-1.5 border border-zinc-800 bg-transparent text-zinc-400 hover:bg-zinc-900 hover:text-white uppercase tracking-wider font-bold"
								>
									Cancel
								</button>
								<button 
									type="submit" 
									disabled={creatingPayee || !newPayeeName.trim()} 
									className="inline-flex items-center gap-2 text-sm px-4 py-2 bg-orange-600 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-orange-700 text-white uppercase tracking-wider font-bold focus:outline-none"
								>
									{creatingPayee && <Loader2 className="h-4 w-4 animate-spin" />}
									Create Payee
								</button>
							</div>
						</form>
					</div>
				</div>
			)}

			{/* Edit Payee Modal */}
			{editPayeeDialogOpen && (
				<div
					className="fixed inset-0 z-50 flex items-center justify-center p-4"
					role="dialog"
					aria-modal="true"
					aria-labelledby="edit-payee-title"
					onKeyDown={(e) => { if (e.key === 'Escape' && !updatingPayee) setEditPayeeDialogOpen(false); }}
				>
					<div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={() => !updatingPayee && setEditPayeeDialogOpen(false)} />
					<div className="relative w-full max-w-md border border-zinc-800 bg-black shadow-xl p-6 flex flex-col gap-5">
						<div className="flex items-center justify-between border-b border-zinc-900 pb-4">
							<h2 id="edit-payee-title" className="text-lg font-bold text-white uppercase tracking-wide">Edit Payee</h2>
							<button
								onClick={() => !updatingPayee && setEditPayeeDialogOpen(false)}
								className="text-zinc-500 hover:text-zinc-300 text-2xl leading-none"
								aria-label="Close dialog"
							>&times;</button>
						</div>
						{editPayeeOrgName && (
							<div className="-mt-2 mb-2">
								<div className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1">Organization</div>
								<div className="text-sm text-zinc-300 font-medium">{editPayeeOrgName}</div>
							</div>
						)}
						<form onSubmit={handleEditPayeeSubmit} className="space-y-4">
							<div className="space-y-2">
								<label htmlFor="edit-payee-name" className="text-[10px] font-bold uppercase tracking-widest text-orange-600">Payee Name</label>
								<input
									id="edit-payee-name"
									type="text"
									value={editPayeeName}
									onChange={e => setEditPayeeName(e.target.value)}
									className="w-full border-b border-zinc-800 bg-transparent px-0 py-2 text-sm text-white placeholder-zinc-700 focus:outline-none focus:border-white transition-colors"
									placeholder="e.g. John Doe"
									required
									autoFocus
								/>
							</div>
							<div className="flex items-center justify-end gap-3 pt-2">
								<button 
									type="button" 
									disabled={updatingPayee} 
									onClick={() => setEditPayeeDialogOpen(false)} 
									className="text-sm px-3 py-1.5 border border-zinc-800 bg-transparent text-zinc-400 hover:bg-zinc-900 hover:text-white uppercase tracking-wider font-bold"
								>
									Cancel
								</button>
								<button 
									type="submit" 
									disabled={updatingPayee || !editPayeeName.trim()} 
									className="inline-flex items-center gap-2 text-sm px-4 py-2 bg-orange-600 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-orange-700 text-white uppercase tracking-wider font-bold focus:outline-none"
								>
									{updatingPayee && <Loader2 className="h-4 w-4 animate-spin" />}
									Update Payee
								</button>
							</div>
						</form>
					</div>
				</div>
			)}
				</>
			)}

			{/* Base Splits Tab Content */}
			{activeTab === 'base-splits' && (
				<>
      {/* Search bar */}
      <div className="mb-8 flex items-end justify-between gap-6">
        <div className="flex-1 max-w-md">
          <label className="block text-[10px] font-bold uppercase tracking-widest text-orange-600 mb-2">SEARCH</label>
          <div className="relative group">
            <svg className="absolute left-0 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500 group-focus-within:text-white transition-colors" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
            <input
              value={contractsSearch}
              onChange={(e) => setContractsSearch(e.target.value)}
              placeholder="SEARCH BASE CONTRACTS..."
              className="w-full bg-transparent border-b border-zinc-800 pl-8 pr-3 py-2 text-sm text-white placeholder-zinc-700 focus:outline-none focus:border-white transition-colors font-medium tracking-wide"
            />
          </div>
        </div>
        <div className="flex flex-col">
          <label className="block text-[10px] font-bold uppercase tracking-widest text-orange-600 mb-2 select-none">ACTIONS</label>
          <button
            type="button"
            onClick={() => setIsDialogOpen(true)}
            className="h-[38px] px-4 rounded-sm bg-white text-black text-xs font-bold uppercase tracking-widest hover:bg-zinc-200 transition-colors focus:outline-none flex items-center justify-center gap-2"
          >
            <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            <span>Create Base Contract</span>
          </button>
        </div>
      </div>

      {/* Base Contracts Table */}
      <div className="min-h-[300px]">
        <div className="px-1 py-4 mb-4 border-b border-zinc-900">
          <div className="flex items-center justify-between text-zinc-500 font-medium text-xs tracking-wide uppercase">
            <div>
              {loadingContracts ? 'Loading...' : baseContracts.length === 0 ? 'No Base Contracts' : `Showing ${baseContracts.length} of ${contractsTotal} base contract${contractsTotal !== 1 ? 's' : ''}`}
            </div>
            {!loadingContracts && baseContracts.length > 0 && contractsTotalPages > 1 && (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    if (contractsCurrentPage > 1) {
                      setContractsCurrentPage(contractsCurrentPage - 1);
                      loadBaseContracts(contractsCurrentPage - 1);
                    }
                  }}
                  disabled={contractsCurrentPage === 1}
                  className="px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-zinc-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                  Previous
                </button>
                <span className="text-zinc-500 text-[10px] font-bold">
                  Page {contractsCurrentPage} of {contractsTotalPages}
                </span>
                <button
                  onClick={() => {
                    if (contractsCurrentPage < contractsTotalPages) {
                      setContractsCurrentPage(contractsCurrentPage + 1);
                      loadBaseContracts(contractsCurrentPage + 1);
                    }
                  }}
                  disabled={contractsCurrentPage === contractsTotalPages}
                  className="px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-zinc-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                  Next
                </button>
              </div>
            )}
          </div>
        </div>

        {loadingContracts ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-orange-600" />
          </div>
        ) : contractsError ? (
          <div className="flex items-center justify-center py-12 text-rose-500 font-bold uppercase tracking-wide">
            {contractsError}
          </div>
        ) : baseContracts.length === 0 ? (
          <div className="p-12 text-center text-zinc-600 font-bold uppercase tracking-wide">
            <ScrollText className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>No Base Contracts Found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-[10px] uppercase tracking-widest text-zinc-600 border-b border-zinc-900">
                <tr>
                  <th className="px-4 py-3 font-bold">ORGANIZATION</th>
                  <th className="px-4 py-3 font-bold">MATTER SPLIT</th>
                  <th className="px-4 py-3 font-bold">PAY PARENT</th>
                  <th className="px-4 py-3 font-bold">PARENT SPLIT</th>
                  <th className="px-4 py-3 font-bold">REFERRALS</th>
                  <th className="px-4 py-3 font-bold"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-900">
                {baseContracts.map((contract) => (
                  <tr key={contract.id} className="group hover:bg-zinc-900/40 transition-colors">
                    <td className="px-4 py-3">
                      <div className="text-white font-bold tracking-wide">
                        {contract.organizations?.name || contract.organization_id}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-sm text-[10px] font-bold uppercase tracking-wider bg-orange-900/30 text-orange-500 border border-orange-900/50">
                          {contract.matter_split}%
                        </span>
                        <span className="text-zinc-500 text-xs">
                          (Org: {(100 - contract.matter_split).toFixed(1)}%)
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center px-2 py-1 rounded-sm text-[10px] font-bold uppercase tracking-wider border ${
                        contract.pay_parent
                          ? 'bg-emerald-900/30 text-emerald-500 border-emerald-900/50'
                          : 'bg-zinc-800 text-zinc-500 border-zinc-700'
                      }`}>
                        {contract.pay_parent ? 'YES' : 'NO'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {contract.pay_parent && contract.parent_split > 0 ? (
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-sm text-[10px] font-bold uppercase tracking-wider bg-blue-900/30 text-blue-400 border border-blue-900/50">
                            {contract.parent_split}%
                          </span>
                          <span className="text-zinc-500 text-xs">
                            (Child: {(100 - contract.parent_split).toFixed(1)}%)
                          </span>
                        </div>
                      ) : (
                        <span className="text-zinc-600">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {contract.contract_referral.length > 0 ? (
                        <div className="flex flex-col gap-1">
                          {contract.contract_referral.map((ref) => (
                            <div key={ref.id} className="flex items-center gap-2 text-xs">
                              <span className="text-zinc-400">
                                {payeeLookup[ref.payee] || ref.payee}
                              </span>
                              <span className="text-zinc-600">•</span>
                              <span className="text-orange-500 font-mono font-bold">
                                {ref.split}%
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <span className="text-zinc-600">No referrals</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleEditContract(contract)}
                          className="p-2 text-zinc-600 hover:text-orange-500 transition-colors"
                          title="Edit Base Contract"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteContract(contract)}
                          disabled={deletingIds.has(contract.id)}
                          className="p-2 text-zinc-600 hover:text-rose-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                          title="Delete Base Contract"
                        >
                          {deletingIds.has(contract.id) ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Trash2 className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Bottom pagination */}
        {!loadingContracts && !contractsError && baseContracts.length > 0 && contractsTotalPages > 1 && (
          <div className="mt-8 pt-4 border-t border-zinc-900">
            <div className="flex items-center justify-between text-zinc-600 font-medium text-xs tracking-wide uppercase">
              <div>
                Showing {baseContracts.length} of {contractsTotal} base contract{contractsTotal !== 1 ? 's' : ''}
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    if (contractsCurrentPage > 1) {
                      setContractsCurrentPage(contractsCurrentPage - 1);
                      loadBaseContracts(contractsCurrentPage - 1);
                    }
                  }}
                  disabled={contractsCurrentPage === 1}
                  className="px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-zinc-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                  Previous
                </button>
                <span className="text-zinc-500 text-[10px] font-bold">
                  Page {contractsCurrentPage} of {contractsTotalPages}
                </span>
                <button
                  onClick={() => {
                    if (contractsCurrentPage < contractsTotalPages) {
                      setContractsCurrentPage(contractsCurrentPage + 1);
                      loadBaseContracts(contractsCurrentPage + 1);
                    }
                  }}
                  disabled={contractsCurrentPage === contractsTotalPages}
                  className="px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-zinc-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
				</>
			)}

			{/* Create Base Contract Dialog */}
			{isDialogOpen && (
				<div style={{ marginTop: "0px" }} className="fixed inset-0 z-[100] flex items-start justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
					<div className="w-full max-w-4xl rounded-none border border-zinc-800 bg-black shadow-2xl my-8">
						{/* Dialog Header */}
						<div className="flex items-center justify-between px-8 py-6 border-b border-zinc-800">
							<div className="flex items-center gap-3">
								<div className="flex h-10 w-10 items-center justify-center rounded-sm bg-orange-900/20 text-orange-600">
									<ScrollText className="h-5 w-5" />
								</div>
								<h2 className="text-xl font-bold uppercase text-white tracking-wide">Create Base Contract</h2>
							</div>
							<button
								onClick={() => setIsDialogOpen(false)}
								className="text-zinc-500 hover:text-white transition-colors p-1"
							>
								<X className="h-6 w-6" />
							</button>
						</div>

						{/* Dialog Body */}
						<div className="px-6 py-5 space-y-6">
							{/* Organization */}
							<div className="relative" ref={organizationDropdownRef}>
								<label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
									Organization <span className="text-red-500">*</span>
								</label>
								<button
									type="button"
									onClick={() => setOrganizationDropdownOpen(!organizationDropdownOpen)}
									className="w-full px-4 py-2 bg-zinc-900 border border-zinc-800 rounded-sm text-white focus:outline-none focus:border-orange-500 transition-colors text-sm appearance-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed text-left flex items-center justify-between min-h-[42px]"
								>
									<div className="flex flex-col">
										<span className={selectedOrganization ? 'text-white' : 'text-zinc-500'}>
											{selectedOrganization ? selectedOrganization.name : 'Select an organization'}
										</span>
										{selectedOrganization?.parent_name && (
											<span className="text-[10px] text-zinc-500 uppercase tracking-wider font-bold mt-0.5">
												Parent: {selectedOrganization.parent_name}
											</span>
										)}
									</div>
									<svg className="h-4 w-4 text-zinc-500 flex-shrink-0 ml-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
										<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
									</svg>
								</button>
								{organizationDropdownOpen && (
									<div className="absolute z-10 mt-1 w-full bg-zinc-900 border border-zinc-800 rounded-sm shadow-lg max-h-64 overflow-hidden">
										{/* Search Input */}
										<div className="p-2 border-b border-zinc-800">
											<input
												type="text"
												value={organizationSearch}
												onChange={(e) => setOrganizationSearch(e.target.value)}
												placeholder="Search organizations..."
												className="w-full px-3 py-2 bg-black border border-zinc-700 rounded-sm text-white placeholder-zinc-600 focus:outline-none focus:border-orange-500 text-sm"
												autoFocus
											/>
										</div>
										{/* Options List */}
										<div className="max-h-48 overflow-y-auto">
											{filteredOrganizations.length === 0 ? (
												<div className="px-4 py-3 text-sm text-zinc-500 text-center">
													{loadingOrganizations ? 'Loading...' : 'No organizations found'}
												</div>
											) : (
												filteredOrganizations.map((org) => (
													<button
														key={org.id}
														type="button"
														onClick={() => {
															setSelectedOrganization(org);
															setOrganizationDropdownOpen(false);
															setOrganizationSearch('');
														}}
														className={`w-full text-left px-4 py-2.5 text-sm transition-colors ${
															selectedOrganization?.id === org.id
																? 'bg-orange-900/20 text-orange-400'
																: 'text-zinc-300 hover:bg-zinc-800'
														}`}
													>
														{org.name}
													</button>
												))
											)}
										</div>
									</div>
								)}
							</div>

							{/* Matter Split, Organization Percentage, and Parent Split */}
							<div className="grid grid-cols-2 gap-8">
								<div className="space-y-4">
									<div>
										<label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
											Matter Split (as a percentage of 100%) <span className="text-red-500">*</span>
										</label>
										<div className="relative w-full">
											<input
												type="number"
												step="0.1"
												min="0"
												max="100"
												value={matterSplit}
												onChange={(e) => {
													const val = e.target.value;
													if (val === '') {
														setMatterSplit('');
														return;
													}
													const num = parseFloat(val);
													if (!isNaN(num) && num >= 0 && num <= 100) {
														setMatterSplit(val);
													}
												}}
												placeholder="e.g. 50.0"
												required
												className="w-full px-4 py-2.5 pr-8 bg-zinc-900 border border-zinc-800 rounded-sm text-white placeholder-zinc-600 focus:outline-none focus:border-orange-500 transition-colors text-sm"
											/>
											<span className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 text-sm font-bold pointer-events-none">%</span>
										</div>
									</div>

									{matterSplit && !isNaN(parseFloat(matterSplit)) && (
										<div>
											<label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
												Organization %
											</label>
											<div className="relative w-full">
												<div className="w-full px-4 py-2.5 pr-8 bg-zinc-900/50 border border-zinc-800 rounded-sm text-zinc-400 text-sm">
													{(100 - parseFloat(matterSplit)).toFixed(1)}
												</div>
												<span className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 text-sm font-bold pointer-events-none">%</span>
											</div>
										</div>
									)}
								</div>

								{selectedOrganization?.parent_id && (
									<div className="space-y-4">
										<div>
											<label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
												Parent Split (as a percentage of 100%)
										</label>
										<div className="relative w-full">
											<input
												type="number"
												step="0.1"
												min="0"
												max="100"
												value={parentSplit}
												onChange={(e) => {
													const val = e.target.value;
													if (val === '') {
														setParentSplit('');
														return;
													}
													const num = parseFloat(val);
													if (!isNaN(num) && num >= 0 && num <= 100) {
														setParentSplit(val);
													}
												}}
												placeholder="e.g. 25.0"
												className="w-full px-4 py-2.5 pr-8 bg-zinc-900 border border-zinc-800 rounded-sm text-white placeholder-zinc-600 focus:outline-none focus:border-orange-500 transition-colors text-sm"
											/>
											<span className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 text-sm font-bold pointer-events-none">%</span>
										</div>
									</div>

									{parentSplit && !isNaN(parseFloat(parentSplit)) && (
										<div>
											<label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
												Child Split
											</label>
											<div className="relative w-full">
												<div className="w-full px-4 py-2.5 pr-8 bg-zinc-900/50 border border-zinc-800 rounded-sm text-zinc-400 text-sm">
													{(100 - parseFloat(parentSplit)).toFixed(1)}
												</div>
												<span className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 text-sm font-bold pointer-events-none">%</span>
											</div>
										</div>
									)}
									</div>
								)}
							</div>

							{/* Pay Parent Toggle */}
							{selectedOrganization?.parent_id && (
								<div>
									<label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-3">
										Pay Parent
									</label>
								<div className="flex items-center gap-3">
									<button
										type="button"
										role="switch"
										aria-checked={payParent}
										onClick={() => setPayParent(v => !v)}
										onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setPayParent(v => !v); } }}
										className={[
											'relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none',
											payParent ? 'bg-orange-600' : 'bg-zinc-700'
										].join(' ')}
										aria-label="Toggle pay parent"
									>
										<span
											className={[
												'inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform',
												payParent ? 'translate-x-5' : 'translate-x-1'
											].join(' ')}
										/>
									</button>
									<span
										className={[
											'inline-flex items-center px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide border',
											payParent
												? 'bg-orange-900/30 text-orange-400 border-orange-900/50'
												: 'bg-zinc-800 text-zinc-400 border-zinc-700'
										].join(' ')}
									>
										{payParent ? 'YES' : 'NO'}
									</span>
								</div>
							</div>
							)}

							{/* Referrals */}
							<div>
								<label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-3">
									Referrals
								</label>
								
								<div className="space-y-3">
									{referrals.map((referral, idx) => (
										<div key={idx} className="flex items-start gap-4 p-4 bg-zinc-900/30 border border-zinc-800 rounded-sm">
											<div className="flex-1 space-y-2">
												<label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500">
													Payee <span className="text-red-500">*</span>
												</label>
												<div className="relative">
														<button
																type="button"
																id={`payee-button-${idx}`}
																onClick={() => {
																		if (activePayeeDropdownIndex === idx) {
																				setActivePayeeDropdownIndex(null);
																		} else {
																				setActivePayeeDropdownIndex(idx);
																				setPayeeSearch('');
																		}
																}}
																className="w-full px-4 py-2.5 bg-zinc-900 border border-zinc-800 rounded-sm text-white focus:outline-none focus:border-orange-500 transition-colors text-sm appearance-none cursor-pointer text-left flex items-center justify-between"
														>
																<span className={referral.payee ? 'text-white' : 'text-zinc-500'}>
																		{referral.payee ? referral.payee.name : 'Select a payee'}
																</span>
																<svg className="h-4 w-4 text-zinc-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
																		<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
																</svg>
														</button>
														{activePayeeDropdownIndex === idx && (
																<div id={`payee-dropdown-${idx}`} className="absolute z-10 mt-1 w-full bg-zinc-900 border border-zinc-800 rounded-sm shadow-lg max-h-64 overflow-hidden">
																		 <div className="p-2 border-b border-zinc-800">
																				<input
																						type="text"
																						value={payeeSearch}
																						onChange={(e) => setPayeeSearch(e.target.value)}
																						placeholder="Search payees..."
																						className="w-full px-3 py-2 bg-black border border-zinc-700 rounded-sm text-white placeholder-zinc-600 focus:outline-none focus:border-orange-500 text-sm"
																						autoFocus
																						onClick={(e) => e.stopPropagation()} 
																				/>
																		</div>
																		<div className="max-h-48 overflow-y-auto">
																				{loadingPayees ? (
																						<div className="px-4 py-3 text-sm text-zinc-500 text-center">Loading...</div>
																				) : filteredPayees.length === 0 ? (
																						<div className="px-4 py-3 text-sm text-zinc-500 text-center">No payees found</div>
																				) : (
																						filteredPayees.map((payee) => (
																								<button
																										key={payee.id}
																										type="button"
																										onClick={() => {
																												const newReferrals = [...referrals];
																												newReferrals[idx].payee = payee;
																												setReferrals(newReferrals);
																												setActivePayeeDropdownIndex(null);
																												setPayeeSearch('');
																										}}
																										className={`w-full text-left px-4 py-2.5 text-sm transition-colors ${
																												referral.payee?.id === payee.id
																														? 'bg-orange-900/20 text-orange-400'
																														: 'text-zinc-300 hover:bg-zinc-800'
																										}`}
																								>
																										{payee.name}
																								</button>
																						))
																				)}
																		</div>
																</div>
														)}
												</div>
											</div>
											
											<div className="w-32 space-y-2">
												 <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500">
													Split % <span className="text-red-500">*</span>
												</label>
												<div className="relative">
													<input
														type="number"
														step="0.1"
														min="0"
														max="100"
														value={referral.split}
														onChange={(e) => {
															const val = e.target.value;
															const num = parseFloat(val);
															if (val === '' || (!isNaN(num) && num >= 0 && num <= 100)) {
																const newReferrals = [...referrals];
																newReferrals[idx].split = val;
																setReferrals(newReferrals);
															}
														}}
														className="w-full px-4 py-2.5 pr-8 bg-zinc-900 border border-zinc-800 rounded-sm text-white placeholder-zinc-600 focus:outline-none focus:border-orange-500 transition-colors text-sm"
														placeholder="0.0"
														required
													/>
													<span className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 text-sm font-bold pointer-events-none">%</span>
												</div>
											</div>

											<button
												type="button"
												onClick={() => setReferrals(referrals.filter((_, i) => i !== idx))}
												className="mt-8 px-4 py-2 text-red-500 hover:bg-red-900/20 rounded-sm text-[10px] font-bold uppercase tracking-widest transition-colors"
											>
												REMOVE
											</button>
										</div>
									))}

									<button
										type="button"
										onClick={() => setReferrals([...referrals, { payee: null, split: '' }])}
										className="text-[10px] font-bold uppercase tracking-widest text-orange-600 hover:text-orange-500 transition-colors py-2"
									>
										+ Add Referral
									</button>
								</div>
							</div>
						</div>

						{/* Dialog Footer */}
						<div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-zinc-800">
							<button
								onClick={() => setIsDialogOpen(false)}
								className="px-4 py-2 text-xs font-bold uppercase tracking-widest text-zinc-400 hover:text-white transition-colors"
							>
								Cancel
							</button>
							<button
								onClick={async () => {
									// Validation
									if (!selectedOrganization) {
										showToast('Please select an organization', 'error');
										return;
									}
									if (!matterSplit || isNaN(parseFloat(matterSplit))) {
										showToast('Please enter a valid matter split', 'error');
										return;
									}

									// Check if any referrals have incomplete data
									for (const ref of referrals) {
										if (!ref.payee || !ref.split || isNaN(parseFloat(ref.split))) {
											showToast('Please complete all referral fields or remove incomplete entries', 'error');
											return;
										}
									}

									setIsSubmitting(true);

									try {
										const csrf = getCookie('csrf');

										// Build payload
										const payload: any = {
											organization_id: selectedOrganization.id,
											matter_split: parseFloat(matterSplit),
											pay_parent: payParent,
											parent_split: payParent && parentSplit ? parseFloat(parentSplit) : null,
										};

										// Add contract_referral only if there are referrals
										if (referrals.length > 0) {
											payload.contract_referral = referrals.map((ref) => ({
												payee: ref.payee!.id,
												split: parseFloat(ref.split),
											}));
										}

										const response = await fetch('/api/admin/base-contracts', {
											method: 'POST',
											credentials: 'include',
											headers: {
												'Content-Type': 'application/json',
												...(csrf ? { 'X-CSRF-Token': csrf } : {}),
											},
											body: JSON.stringify(payload),
										});

										if (response.ok) {
											showToast('Base contract created successfully', 'success');
											setIsDialogOpen(false);
											// Reset form
											setSelectedOrganization(null);
											setMatterSplit('');
											setPayParent(false);
											setParentSplit('0');
											setReferrals([]);
											// Reload the base contracts list
											loadBaseContracts(contractsCurrentPage);
										} else {
											const errorData = await response.json().catch(() => ({}));
											showToast(errorData?.error || 'Failed to create base contract', 'error');
										}
									} catch (error) {
										console.error('Error creating base contract:', error);
										showToast('An error occurred while creating the base contract', 'error');
									} finally {
										setIsSubmitting(false);
									}
								}}
								disabled={isSubmitting}
								className="px-6 py-2.5 bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold uppercase tracking-widest transition-colors rounded-sm disabled:opacity-50 disabled:cursor-not-allowed"
							>
								{isSubmitting ? 'Creating...' : 'Create'}
							</button>
						</div>
					</div>
				</div>
			)}

			{/* Edit Base Contract Dialog */}
			{isEditDialogOpen && editingContract && (
				<div style={{ marginTop: "0px" }} className="fixed inset-0 z-[100] flex items-start justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
					<div className="w-full max-w-4xl rounded-none border border-zinc-800 bg-black shadow-2xl my-8">
						{/* Dialog Header */}
						<div className="flex items-center justify-between px-8 py-6 border-b border-zinc-800">
							<div className="flex items-center gap-3">
								<div className="flex h-10 w-10 items-center justify-center rounded-sm bg-orange-900/20 text-orange-600">
									<Pencil className="h-5 w-5" />
								</div>
								<h2 className="text-xl font-bold uppercase text-white tracking-wide">Edit Base Contract</h2>
							</div>
							<button
								onClick={() => {
									setIsEditDialogOpen(false);
									setEditingContract(null);
									setSelectedOrganization(null);
									setMatterSplit('');
									setPayParent(false);
									setParentSplit('0');
									setReferrals([]);
								}}
								className="text-zinc-500 hover:text-white transition-colors p-1"
							>
								<X className="h-6 w-6" />
							</button>
						</div>

						{/* Dialog Body */}
						<div className="px-6 py-5 space-y-6">
							{/* Organization (Read-only) */}
							<div>
								<label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
									Organization
								</label>
								<div className="w-full px-4 py-2 bg-zinc-900/50 border border-zinc-800 rounded-sm text-zinc-400 text-sm min-h-[42px] flex items-center">
									{selectedOrganization ? selectedOrganization.name : editingContract.organizations?.name || editingContract.organization_id}
								</div>
							</div>

							{/* Matter Split, Organization Percentage, and Parent Split */}
							<div className="grid grid-cols-2 gap-8">
								<div className="space-y-4">
									<div>
										<label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
											Matter Split (as a percentage of 100%) <span className="text-red-500">*</span>
										</label>
										<div className="relative w-full">
											<input
												type="number"
												step="0.1"
												min="0"
												max="100"
												value={matterSplit}
												onChange={(e) => {
													const val = e.target.value;
													if (val === '') {
														setMatterSplit('');
														return;
													}
													const num = parseFloat(val);
													if (!isNaN(num) && num >= 0 && num <= 100) {
														setMatterSplit(val);
													}
												}}
												placeholder="e.g. 50.0"
												required
												className="w-full px-4 py-2.5 pr-8 bg-zinc-900 border border-zinc-800 rounded-sm text-white placeholder-zinc-600 focus:outline-none focus:border-orange-500 transition-colors text-sm"
											/>
											<span className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 text-sm font-bold pointer-events-none">%</span>
										</div>
									</div>

									{matterSplit && !isNaN(parseFloat(matterSplit)) && (
										<div>
											<label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
												Organization %
											</label>
											<div className="relative w-full">
												<div className="w-full px-4 py-2.5 pr-8 bg-zinc-900/50 border border-zinc-800 rounded-sm text-zinc-400 text-sm">
													{(100 - parseFloat(matterSplit)).toFixed(1)}
												</div>
												<span className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 text-sm font-bold pointer-events-none">%</span>
											</div>
										</div>
									)}
								</div>

								{(selectedOrganization?.parent_id || editingContract.pay_parent) && (
									<div className="space-y-4">
										<div>
											<label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
												Parent Split (as a percentage of 100%)
										</label>
										<div className="relative w-full">
											<input
												type="number"
												step="0.1"
												min="0"
												max="100"
												value={parentSplit}
												onChange={(e) => {
													const val = e.target.value;
													if (val === '') {
														setParentSplit('');
														return;
													}
													const num = parseFloat(val);
													if (!isNaN(num) && num >= 0 && num <= 100) {
														setParentSplit(val);
													}
												}}
												placeholder="e.g. 25.0"
												className="w-full px-4 py-2.5 pr-8 bg-zinc-900 border border-zinc-800 rounded-sm text-white placeholder-zinc-600 focus:outline-none focus:border-orange-500 transition-colors text-sm"
											/>
											<span className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 text-sm font-bold pointer-events-none">%</span>
										</div>
									</div>

									{parentSplit && !isNaN(parseFloat(parentSplit)) && (
										<div>
											<label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
												Child Split
											</label>
											<div className="relative w-full">
												<div className="w-full px-4 py-2.5 pr-8 bg-zinc-900/50 border border-zinc-800 rounded-sm text-zinc-400 text-sm">
													{(100 - parseFloat(parentSplit)).toFixed(1)}
												</div>
												<span className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 text-sm font-bold pointer-events-none">%</span>
											</div>
										</div>
									)}
									</div>
								)}
							</div>

							{/* Pay Parent Toggle */}
							{(selectedOrganization?.parent_id || editingContract.pay_parent) && (
								<div>
									<label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-3">
										Pay Parent
									</label>
								<div className="flex items-center gap-3">
									<button
										type="button"
										role="switch"
										aria-checked={payParent}
										onClick={() => setPayParent(v => !v)}
										onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setPayParent(v => !v); } }}
										className={[
											'relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none',
											payParent ? 'bg-orange-600' : 'bg-zinc-700'
										].join(' ')}
										aria-label="Toggle pay parent"
									>
										<span
											className={[
												'inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform',
												payParent ? 'translate-x-5' : 'translate-x-1'
											].join(' ')}
										/>
									</button>
									<span
										className={[
											'inline-flex items-center px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide border',
											payParent
												? 'bg-orange-900/30 text-orange-400 border-orange-900/50'
												: 'bg-zinc-800 text-zinc-400 border-zinc-700'
										].join(' ')}
									>
										{payParent ? 'YES' : 'NO'}
									</span>
								</div>
							</div>
							)}

							{/* Referrals */}
							<div>
								<label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-3">
									Referrals
								</label>
								
								<div className="space-y-3">
									{referrals.map((referral, idx) => (
										<div key={idx} className="flex items-start gap-4 p-4 bg-zinc-900/30 border border-zinc-800 rounded-sm">
											<div className="flex-1 space-y-2">
												<label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500">
													Payee <span className="text-red-500">*</span>
												</label>
												<div className="relative">
														<button
																type="button"
																id={`payee-button-edit-${idx}`}
																onClick={() => {
																		if (activePayeeDropdownIndex === idx) {
																				setActivePayeeDropdownIndex(null);
																		} else {
																				setActivePayeeDropdownIndex(idx);
																				setPayeeSearch('');
																		}
																}}
																className="w-full px-4 py-2.5 bg-zinc-900 border border-zinc-800 rounded-sm text-white focus:outline-none focus:border-orange-500 transition-colors text-sm appearance-none cursor-pointer text-left flex items-center justify-between"
														>
																<span className={referral.payee ? 'text-white' : 'text-zinc-500'}>
																		{referral.payee ? referral.payee.name : 'Select a payee'}
																</span>
																<svg className="h-4 w-4 text-zinc-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
																		<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
																</svg>
														</button>
														{activePayeeDropdownIndex === idx && (
																<div id={`payee-dropdown-edit-${idx}`} className="absolute z-10 mt-1 w-full bg-zinc-900 border border-zinc-800 rounded-sm shadow-lg max-h-64 overflow-hidden">
																		 <div className="p-2 border-b border-zinc-800">
																				<input
																						type="text"
																						value={payeeSearch}
																						onChange={(e) => setPayeeSearch(e.target.value)}
																						placeholder="Search payees..."
																						className="w-full px-3 py-2 bg-black border border-zinc-700 rounded-sm text-white placeholder-zinc-600 focus:outline-none focus:border-orange-500 text-sm"
																						autoFocus
																						onClick={(e) => e.stopPropagation()} 
																				/>
																		</div>
																		<div className="max-h-48 overflow-y-auto">
																				{loadingPayees ? (
																						<div className="px-4 py-3 text-sm text-zinc-500 text-center">Loading...</div>
																				) : filteredPayees.length === 0 ? (
																						<div className="px-4 py-3 text-sm text-zinc-500 text-center">No payees found</div>
																				) : (
																						filteredPayees.map((payee) => (
																								<button
																										key={payee.id}
																										type="button"
																										onClick={() => {
																												const newReferrals = [...referrals];
																												newReferrals[idx].payee = payee;
																												setReferrals(newReferrals);
																												setActivePayeeDropdownIndex(null);
																												setPayeeSearch('');
																										}}
																										className={`w-full text-left px-4 py-2.5 text-sm transition-colors ${
																												referral.payee?.id === payee.id
																														? 'bg-orange-900/20 text-orange-400'
																														: 'text-zinc-300 hover:bg-zinc-800'
																										}`}
																								>
																										{payee.name}
																								</button>
																						))
																				)}
																		</div>
																</div>
														)}
												</div>
											</div>
											
											<div className="w-32 space-y-2">
												 <label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500">
													Split % <span className="text-red-500">*</span>
												</label>
												<div className="relative">
													<input
														type="number"
														step="0.1"
														min="0"
														max="100"
														value={referral.split}
														onChange={(e) => {
															const val = e.target.value;
															const num = parseFloat(val);
															if (val === '' || (!isNaN(num) && num >= 0 && num <= 100)) {
																const newReferrals = [...referrals];
																newReferrals[idx].split = val;
																setReferrals(newReferrals);
															}
														}}
														className="w-full px-4 py-2.5 pr-8 bg-zinc-900 border border-zinc-800 rounded-sm text-white placeholder-zinc-600 focus:outline-none focus:border-orange-500 transition-colors text-sm"
														placeholder="0.0"
														required
													/>
													<span className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 text-sm font-bold pointer-events-none">%</span>
												</div>
											</div>

											<button
												type="button"
												onClick={() => setReferrals(referrals.filter((_, i) => i !== idx))}
												className="mt-8 px-4 py-2 text-red-500 hover:bg-red-900/20 rounded-sm text-[10px] font-bold uppercase tracking-widest transition-colors"
											>
												REMOVE
											</button>
										</div>
									))}

									<button
										type="button"
										onClick={() => setReferrals([...referrals, { payee: null, split: '' }])}
										className="text-[10px] font-bold uppercase tracking-widest text-orange-600 hover:text-orange-500 transition-colors py-2"
									>
										+ Add Referral
									</button>
								</div>
							</div>
						</div>

						{/* Dialog Footer */}
						<div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-zinc-800">
							<button
								onClick={() => {
									setIsEditDialogOpen(false);
									setEditingContract(null);
									setSelectedOrganization(null);
									setMatterSplit('');
									setPayParent(false);
									setParentSplit('0');
									setReferrals([]);
								}}
								className="px-4 py-2 text-xs font-bold uppercase tracking-widest text-zinc-400 hover:text-white transition-colors"
							>
								Cancel
							</button>
							<button
								onClick={async () => {
									// Validation
									if (!matterSplit || isNaN(parseFloat(matterSplit))) {
										showToast('Please enter a valid matter split', 'error');
										return;
									}

									// Check if any referrals have incomplete data
									for (const ref of referrals) {
										if (!ref.payee || !ref.split || isNaN(parseFloat(ref.split))) {
											showToast('Please complete all referral fields or remove incomplete entries', 'error');
											return;
										}
									}

									setIsSubmitting(true);

									try {
										const csrf = getCookie('csrf');

										// Build payload
										const payload: any = {
											matter_split: parseFloat(matterSplit),
											pay_parent: payParent,
											parent_split: payParent && parentSplit ? parseFloat(parentSplit) : null,
										};

										// Add contract_referral (can be empty array)
										payload.contract_referral = referrals.map((ref) => ({
											payee: ref.payee!.id,
											split: parseFloat(ref.split),
										}));

										const response = await fetch(`/api/admin/base-contracts/${editingContract.organization_id}`, {
											method: 'PATCH',
											credentials: 'include',
											headers: {
												'Content-Type': 'application/json',
												...(csrf ? { 'X-CSRF-Token': csrf } : {}),
											},
											body: JSON.stringify(payload),
										});

										if (response.ok) {
											showToast('Base contract updated successfully', 'success');
											setIsEditDialogOpen(false);
											setEditingContract(null);
											// Reset form
											setSelectedOrganization(null);
											setMatterSplit('');
											setPayParent(false);
											setParentSplit('0');
											setReferrals([]);
											// Reload the base contracts list
											loadBaseContracts(contractsCurrentPage);
										} else {
											const errorData = await response.json().catch(() => ({}));
											showToast(errorData?.error || 'Failed to update base contract', 'error');
										}
									} catch (error) {
										console.error('Error updating base contract:', error);
										showToast('An error occurred while updating the base contract', 'error');
									} finally {
										setIsSubmitting(false);
									}
								}}
								disabled={isSubmitting}
								className="px-6 py-2.5 bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold uppercase tracking-widest transition-colors rounded-sm disabled:opacity-50 disabled:cursor-not-allowed"
							>
								{isSubmitting ? 'Updating...' : 'Update'}
							</button>
						</div>
					</div>
				</div>
			)}

			{/* Delete Base Contract Confirmation Dialog */}
			{deleteContractDialogOpen && contractToDelete && (
				<div style={{ marginTop: "0px" }} className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-start justify-center z-50 p-4 overflow-y-auto">
					<div className="bg-black rounded-none border border-zinc-800 shadow-2xl w-full max-w-md my-8">
						{/* Dialog Header */}
						<div className="flex items-center justify-between px-8 py-6 border-b border-zinc-800">
							<div className="flex items-center gap-3">
								<div className="h-10 w-10 flex items-center justify-center rounded-sm bg-red-900/20 text-red-600">
									<Trash2 className="h-5 w-5" />
								</div>
								<h2 className="text-xl font-bold uppercase text-white tracking-wide">Delete Base Contract</h2>
							</div>
							<button
								onClick={handleDeleteContractCancel}
								className="text-zinc-500 hover:text-white transition-colors p-1"
							>
								<X className="h-6 w-6" />
							</button>
						</div>

						{/* Dialog Body */}
						<div className="px-6 py-5">
							<p className="text-sm font-medium text-zinc-400 mb-6 leading-relaxed">
								Are you sure you want to delete this base contract? This action cannot be undone.
							</p>
							<div className="space-y-4">
								<div className="flex flex-col gap-1">
									<span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Organization</span>
									<span className="text-sm font-bold text-white tracking-wide">
										{contractToDelete.organizations?.name || contractToDelete.organization_id}
									</span>
								</div>
								<div className="flex flex-col gap-1">
									<span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Matter Split</span>
									<span className="text-sm font-mono text-zinc-300">{contractToDelete.matter_split}%</span>
								</div>
								{contractToDelete.pay_parent && (
									<div className="flex flex-col gap-1">
										<span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Parent Split</span>
										<span className="text-sm font-mono text-zinc-300">{contractToDelete.parent_split}%</span>
									</div>
								)}
								{contractToDelete.contract_referral && contractToDelete.contract_referral.length > 0 && (
									<div className="flex flex-col gap-1">
										<span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Referrals</span>
										<span className="text-sm text-zinc-300">{contractToDelete.contract_referral.length} referral{contractToDelete.contract_referral.length !== 1 ? 's' : ''}</span>
									</div>
								)}
							</div>
						</div>

						{/* Dialog Footer */}
						<div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-zinc-800">
							<button
								onClick={handleDeleteContractCancel}
								disabled={deletingIds.has(contractToDelete.id)}
								className="px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-zinc-500 hover:text-white transition-colors disabled:opacity-50"
							>
								Cancel
							</button>
							<button
								onClick={handleDeleteContractConfirm}
								disabled={deletingIds.has(contractToDelete.id)}
								className="inline-flex items-center gap-2 px-6 py-2 bg-red-600 hover:bg-red-700 text-white text-[10px] font-bold uppercase tracking-widest rounded-sm shadow-none focus:outline-none transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
							>
								{deletingIds.has(contractToDelete.id) ? (
									<>
										<Loader2 className="h-4 w-4 animate-spin" />
										<span>Deleting...</span>
									</>
								) : (
									<>
										<Trash2 className="h-4 w-4" />
										<span>Delete Contract</span>
									</>
								)}
							</button>
						</div>
					</div>
				</div>
			)}
		</div>
	);
}
