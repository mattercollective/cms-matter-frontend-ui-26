import { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { Building2, ChevronRight, ChevronDown, FolderTree, Plus, Search, RotateCw, Loader2 } from 'lucide-react';
import { getOrganizations, downloadOrganizations, createOrganization, editOrganization, deleteOrganization } from '@/api/orgs';

// NOTE: We previously had a static sample array. This component now fetches
// organizations from the API using getOrganizations(search). The API returns
// an object: { ok: boolean, data?: any }. We normalize the nested tree into
// the same OrgNode shape previously used.

// --- Types ---
interface OrgNode {
	id: string;
	name: string;
	created_at: string; // keep as string for formatting
	updated_at: string;
	parent: string; // parent id or '' for root
	children: OrgNode[];
}

// Normalization: Accept either a single object or an array (defensive because
// type implies single but API may evolve). Parent in API may be an object or null.
function normalize(raw: any, parentId: string = ''): OrgNode {
	return {
		id: raw.id,
		name: raw.name,
		created_at: raw.created_at,
		updated_at: raw.updated_at,
		parent: parentId,
		children: Array.isArray(raw.children) ? raw.children.map((c: any) => normalize(c, raw.id)) : []
	};
}

// Row component
function OrgRow({ org, depth, collapsed, toggle, onEdit, onDelete }: { org: OrgNode; depth: number; collapsed: Record<string, boolean>; toggle: (id: string) => void; onEdit: (org: OrgNode) => void; onDelete: (org: OrgNode) => void; }) {
	const hasChildren = org.children && org.children.length > 0;
	const isCollapsed = collapsed[org.id];
	const iconClasses = depth === 0
		? 'h-9 w-9 shrink-0 grid place-items-center rounded-lg bg-indigo-600/90 ring-1 ring-indigo-400/30 text-white'
		: depth === 1
			? 'h-9 w-9 shrink-0 grid place-items-center rounded-lg bg-indigo-500/80 ring-1 ring-indigo-400/30 text-white'
			: 'h-9 w-9 shrink-0 grid place-items-center rounded-lg bg-indigo-400/70 ring-1 ring-indigo-300/30 text-white';

	// Use left padding for indentation so row width stays within container
	const paddingLeft = 12 + depth * 24; // base 12px + depth * 24px

	return (
		<div className="group relative">
			<div
				className={[
					'flex items-center w-full rounded-lg border transition-colors',
					'bg-white/70 border-slate-200 hover:bg-slate-50',
					'dark:border-slate-800/70 dark:bg-slate-900/60 dark:hover:bg-slate-800/60',
					'py-2 gap-3 text-sm pr-3'
				].join(' ')}
				style={{ paddingLeft }}
			>
				<button
					onClick={() => hasChildren && toggle(org.id)}
					aria-label={hasChildren ? (isCollapsed ? 'Expand' : 'Collapse') : 'No children'}
					className={[
						'h-6 w-6 flex items-center justify-center rounded-md',
						hasChildren ? 'text-slate-500 hover:text-slate-800 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-700/60' : 'text-slate-400 dark:text-slate-600'
					].join(' ')}
				>
					{hasChildren && (isCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />)}
				</button>
				<div className={iconClasses}><Building2 className="h-5 w-5" /></div>
				<div className="flex flex-col min-w-0">
					<span className="font-medium text-slate-800 dark:text-slate-100 truncate">{org.name}</span>
					<span className="text-xs flex flex-wrap items-center gap-2 text-slate-500 dark:text-slate-400">
						<span>Created {new Date(org.created_at).toLocaleDateString()}</span>
						<span className="opacity-40">•</span>
						<span>Updated {new Date(org.updated_at).toLocaleDateString()}</span>
						<span className="opacity-40">•</span>
						<span>{org.children.length} {org.children.length === 1 ? 'child' : 'children'}</span>
					</span>
				</div>
				<div className="ml-auto flex items-center gap-2 opacity-0 group-hover:opacity-100 transition">
					<button
						onClick={() => onEdit(org)}
						className={[
							'inline-flex items-center gap-1 rounded-md border text-xs font-medium px-2.5 py-1 transition',
							'border-slate-300 bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900 dark:border-slate-700/70 dark:bg-slate-800/40 dark:hover:bg-slate-800/70 dark:text-slate-300 dark:hover:text-white'
						].join(' ')}
					>
						Edit
					</button>
					<button
						onClick={() => onDelete(org)}
						className={[
							'inline-flex items-center gap-1 rounded-md border text-xs font-medium px-2.5 py-1 transition',
							'border-red-200 bg-red-50 text-red-600 hover:bg-red-100 hover:text-red-700 dark:border-red-500/40 dark:bg-red-900/30 dark:text-red-300 dark:hover:bg-red-900/50'
						].join(' ')}
					>
						Delete
					</button>
				</div>
			</div>
		</div>
	);
}

// Main component
export default function Orgs() {
	const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
	const [search, setSearch] = useState('');
	const [debouncedSearch, setDebouncedSearch] = useState('');
	const [orgRoots, setOrgRoots] = useState<OrgNode[] | null>(null);
	const [loading, setLoading] = useState(false); // background loading (keep data when true if data exists)
	const [initialLoading, setInitialLoading] = useState(true); // only true for very first load
	const [error, setError] = useState<string | null>(null);
	const [downloading, setDownloading] = useState(false);
	// Create Organization modal state
	const [showCreate, setShowCreate] = useState(false);
	const [newName, setNewName] = useState('');
	const [newParent, setNewParent] = useState<string>('');
	const [creating, setCreating] = useState(false);
	const [createError, setCreateError] = useState<string | null>(null);
	// Edit Organization modal state
	const [showEdit, setShowEdit] = useState(false);
	const [editTarget, setEditTarget] = useState<OrgNode | null>(null);
	const [editName, setEditName] = useState('');
	const [editParent, setEditParent] = useState<string>('');
	const [savingEdit, setSavingEdit] = useState(false);
	const [editError, setEditError] = useState<string | null>(null);
	// Delete modal state
	const [showDelete, setShowDelete] = useState(false);
	const [deleteTarget, setDeleteTarget] = useState<OrgNode | null>(null);
	const [deleting, setDeleting] = useState(false);
	const [deleteError, setDeleteError] = useState<string | null>(null);
	const activeRequest = useRef(0); // incrementing id to ignore stale responses
	const hasLoadedRef = useRef(false);

	// Debounce search input
	useEffect(() => {
		const handle = setTimeout(() => setDebouncedSearch(search.trim()), 350); // 350ms debounce
		return () => clearTimeout(handle);
	}, [search]);

	const toggle = (id: string) => setCollapsed(c => ({ ...c, [id]: !c[id] }));

	const load = useCallback(async (override?: string) => {
		const q = (override ?? debouncedSearch).trim();
		const requestId = ++activeRequest.current;
		setError(null);
		if (!hasLoadedRef.current) {
			setInitialLoading(true);
		} else {
			setLoading(true);
		}
		try {
			const res = await getOrganizations(q);
			if (requestId !== activeRequest.current) return; // stale response ignored
			if (!res.ok || !res.data) {
				setError('Failed to load organizations');
				if (!hasLoadedRef.current) setOrgRoots([]);
				return;
			}
			const raw = res.data;
			let roots: OrgNode[] = Array.isArray(raw) ? raw.map((r: any) => normalize(r)) : [normalize(raw)];
			setOrgRoots(roots);
			hasLoadedRef.current = true;
		} catch (e: any) {
			if (requestId !== activeRequest.current) return;
			setError(e?.message || 'Unexpected error');
		} finally {
			if (requestId === activeRequest.current) {
				setLoading(false);
				setInitialLoading(false);
			}
		}
	}, [debouncedSearch]);

	// Trigger load on debounced search changes
	useEffect(() => { load(); }, [load]);

  // Roots list
  const roots = useMemo(() => orgRoots || [], [orgRoots]);

	const flatTree = useMemo(() => {
		const rows: { org: OrgNode; depth: number }[] = [];
		const walk = (node: OrgNode, depth: number) => {
			rows.push({ org: node, depth });
			if (collapsed[node.id]) return;
			node.children?.forEach(child => walk(child, depth + 1));
		};
		roots.forEach(r => walk(r, 0));
		return rows;
	}, [collapsed, roots]);

	// Flattened rows already include depth; use for hierarchical dropdown display
	const parentOptions = flatTree; // each item: { org, depth }

	// Custom hierarchical select component (inline for now). Could be extracted.
	function HierarchySelect({
		value,
		onChange,
		options,
		placeholder
	}: {
		value: string;
		onChange: (val: string) => void;
		options: { org: OrgNode; depth: number }[];
		placeholder: string;
	}) {
		const [open, setOpen] = useState(false);
		const buttonRef = useRef<HTMLButtonElement | null>(null);
		const listRef = useRef<HTMLDivElement | null>(null);
		const activeIndexRef = useRef<number>(-1);

		const selected = options.find(o => o.org.id === value) || null;

		const close = () => { setOpen(false); activeIndexRef.current = -1; buttonRef.current?.focus(); };

		useEffect(() => {
			function handleClickOutside(e: MouseEvent) {
				if (!open) return;
				if (listRef.current && !listRef.current.contains(e.target as Node) && !buttonRef.current?.contains(e.target as Node)) {
					close();
				}
			}
			document.addEventListener('mousedown', handleClickOutside);
			return () => document.removeEventListener('mousedown', handleClickOutside);
		}, [open]);

		useEffect(() => {
			if (open && listRef.current) {
				// Focus container for key handling
				listRef.current.focus();
				// Set active index to selected item else first
				const idx = value ? options.findIndex(o => o.org.id === value) : -1;
				activeIndexRef.current = idx;
			}
		}, [open, value, options]);

		function handleKey(e: React.KeyboardEvent) {
			if (!open) return;
			if (e.key === 'Escape') { e.preventDefault(); close(); }
			else if (e.key === 'ArrowDown') {
				e.preventDefault();
				const next = Math.min(options.length - 1, (activeIndexRef.current < 0 ? 0 : activeIndexRef.current + 1));
				activeIndexRef.current = next;
				const el = listRef.current?.querySelector(`[data-index="${next}"]`) as HTMLElement | null;
				el?.scrollIntoView({ block: 'nearest' });
			}
			else if (e.key === 'ArrowUp') {
				e.preventDefault();
				const prev = Math.max(0, (activeIndexRef.current < 0 ? 0 : activeIndexRef.current - 1));
				activeIndexRef.current = prev;
				const el = listRef.current?.querySelector(`[data-index="${prev}"]`) as HTMLElement | null;
				el?.scrollIntoView({ block: 'nearest' });
			}
			else if (e.key === 'Enter' || e.key === ' ') {
				e.preventDefault();
				if (activeIndexRef.current >= 0) {
					const picked = options[activeIndexRef.current];
					onChange(picked.org.id);
					close();
				}
			}
		}

		return (
			<div className="relative">
				<button
					ref={buttonRef}
					type="button"
					className="w-full flex items-center justify-between rounded-lg border border-slate-300 dark:border-slate-600/70 bg-white dark:bg-slate-800/60 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/60"
					aria-haspopup="listbox"
					aria-expanded={open}
					onClick={() => setOpen(o => !o)}
				>
					<span className={!selected ? 'italic text-slate-500 dark:text-slate-400' : 'text-slate-700 dark:text-slate-200 truncate'}>
						{selected ? selected.org.name : placeholder}
					</span>
					<ChevronDown className={`h-4 w-4 ml-2 transition-transform ${open ? 'rotate-180' : ''}`} />
				</button>
				{open && (
					<div
						ref={listRef}
						tabIndex={-1}
						onKeyDown={handleKey}
						role="listbox"
						aria-activedescendant={activeIndexRef.current >= 0 ? `org-opt-${options[activeIndexRef.current].org.id}` : undefined}
						className="absolute z-50 mt-1 max-h-64 w-full overflow-auto rounded-lg border border-slate-300 dark:border-slate-600/70 bg-white dark:bg-slate-800 shadow-lg py-1 text-sm"
					>
						<div
							data-index={-1}
							id="org-opt-root-none"
							role="option"
							aria-selected={value === ''}
							onClick={() => { onChange(''); close(); }}
							className={`cursor-pointer px-3 py-1.5 italic text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700/60 ${value === '' ? 'bg-slate-100 dark:bg-slate-700/50' : ''}`}
						>-- no parent (root organization) --</div>
						{options.map((row, idx) => {
							const { org, depth } = row;
							const indent = depth > 0 ? depth * 14 : 0; // px indent
							const selectedMatch = value === org.id;
							return (
								<div
									key={org.id}
									id={`org-opt-${org.id}`}
									role="option"
									data-index={idx}
									aria-selected={selectedMatch}
									onClick={() => { onChange(org.id); close(); }}
									className={`cursor-pointer flex items-center gap-1 px-3 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-700/60 ${selectedMatch ? 'bg-indigo-50 dark:bg-indigo-600/30 text-indigo-700 dark:text-white' : 'text-slate-700 dark:text-slate-200'}`}
									style={{ paddingLeft: 12 + indent }}
								>
									{depth > 0 && <span className="text-slate-400 dark:text-slate-500 mr-1">↳</span>}
									<span className="truncate">{org.name}</span>
								</div>
							);
							})}
						</div>
					)}
			</div>
		);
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
			// Refresh list (could optimistically insert, but simpler to reload)
			await load();
			setShowCreate(false);
			setNewName('');
			setNewParent('');
		} catch (err: any) {
			setCreateError(err?.message || 'Unexpected error');
		} finally {
			setCreating(false);
		}
	}

	function updateOrgNameInTree(list: OrgNode[], id: string, newName: string): OrgNode[] {
		return list.map(node => {
			if (node.id === id) {
				return { ...node, name: newName };
			}
			if (node.children && node.children.length) {
				return { ...node, children: updateOrgNameInTree(node.children, id, newName) };
			}
			return node;
		});
	}

	function collectDescendantIds(node: OrgNode, set: Set<string>) {
		set.add(node.id);
		node.children?.forEach(c => collectDescendantIds(c, set));
	}

	function filterEditParentOptions(options: { org: OrgNode; depth: number }[], target: OrgNode | null): { org: OrgNode; depth: number }[] {
		if (!target) return options;
		const exclude = new Set<string>();
		collectDescendantIds(target, exclude);
		return options.filter(o => !exclude.has(o.org.id));
	}

	function handleEdit(org: OrgNode) {
		// open modal with prefilled values
		setEditTarget(org);
		setEditName(org.name);
		setEditParent(org.parent || '');
		setEditError(null);
		setShowEdit(true);
		setTimeout(() => {
			const el = document.getElementById('edit-org-name');
			el?.focus();
		}, 30);
	}

	function handleDelete(org: OrgNode) {
		setDeleteTarget(org);
		setDeleteError(null);
		setShowDelete(true);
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
			// Close modal first for snappier UX
			setShowDelete(false);
			setDeleteTarget(null);
			// Refetch to ensure hierarchy (children reattachment etc.) reflects server rules
			await load();
		} catch (e: any) {
			setDeleteError(e?.message || 'Unexpected error');
		} finally {
			setDeleting(false);
		}
	}

	async function handleEditSubmit(e: React.FormEvent) {
		e.preventDefault();
		if (!editTarget) return;
		if (!editName.trim()) { setEditError('Name is required'); return; }
		// Prevent setting parent to itself or descendant (already filtered), double-check.
		// Prevent self-parent (descendants already filtered out)
		if (editParent && editParent === editTarget.id) { setEditError('Invalid parent selection'); return; }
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
			// If parent changed, simplest is full reload; if only name changed, optimistic.
			const parentChanged = (editTarget.parent || '') !== (editParent || '');
			if (parentChanged) {
				await load();
			} else {
				setOrgRoots(prev => prev ? updateOrgNameInTree(prev, editTarget.id, editName.trim()) : prev);
			}
			setShowEdit(false);
			setEditTarget(null);
			setEditName('');
			setEditParent('');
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
						<FolderTree className="h-5 w-5" />
					</div>
					<div>
						<h1 className="text-xl font-semibold text-slate-800 dark:text-slate-100">Organization Tree</h1>
						<p className="text-xs text-slate-500 dark:text-slate-400">Explore hierarchical relationships between organizations</p>
					</div>
				</div>
				<div className="flex items-center justify-end">
					<button
						type="button"
						onClick={() => { setShowCreate(true); setTimeout(() => {
							const el = document.getElementById('create-org-name');
							el?.focus();
						}, 20); }}
						className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium px-4 py-2 shadow focus:outline-none focus:ring-2 focus:ring-indigo-400/70 dark:bg-indigo-600/80 dark:hover:bg-indigo-600"
					>
						<Plus className="h-4 w-4" />
						Create Organization
					</button>
				</div>
			</div>
			<div className="w-full rounded-2xl border bg-white/70 backdrop-blur px-4 py-5 shadow-xl min-h-[300px] border-slate-200 dark:border-slate-800 dark:bg-slate-950/70">
				{/* Toolbar */}
				<div className="mb-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
					<div className="flex items-center gap-3 flex-1 w-full">
						<div className="relative flex-1">
							<Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500" />
							<input
								value={search}
								onChange={e => setSearch(e.target.value)}
								placeholder="Search organizations..."
								className="w-full rounded-lg bg-white border border-slate-300 pl-9 pr-3 py-2 text-sm text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200 dark:placeholder-slate-500"
							/>
						</div>
						<button
							type="button"
							disabled={downloading}
							className={[
								'inline-flex items-center gap-2 rounded-lg border text-sm font-medium px-4 py-2 shadow focus:outline-none focus:ring-2',
								'dark:text-slate-200',
								downloading
									? 'border-slate-300 bg-slate-200 text-slate-500 focus:ring-indigo-300/40 dark:border-slate-700/60 dark:bg-slate-800/60 dark:text-slate-500 cursor-wait'
									: 'border-slate-300 bg-slate-100 hover:bg-slate-200 text-slate-700 focus:ring-indigo-400/40 dark:border-slate-700/70 dark:bg-slate-800/40 dark:hover:bg-slate-800/70'
							].join(' ')}
							onClick={async () => {
								setDownloading(true);
								try {
									const res = await downloadOrganizations(debouncedSearch);
									if (!res.ok) {
										console.error(res.error || 'Download failed');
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
							{downloading ? 'Downloading…' : 'Download CSV'}
						</button>
					</div>
					<div className="flex items-center gap-2 self-start md:self-auto">
						<button
							onClick={() => setCollapsed({})}
							className="text-xs text-indigo-600 hover:text-indigo-800 transition px-2 py-1 rounded-md hover:bg-indigo-100 dark:text-indigo-300 dark:hover:text-white dark:hover:bg-indigo-600/30"
						>Reset Collapse</button>
						<button
							onClick={() => load()}
							disabled={loading}
							className={[
								'text-xs inline-flex items-center gap-1 px-2 py-1 rounded-md transition',
								loading ? 'bg-slate-200 text-slate-400 dark:bg-slate-700/60 dark:text-slate-500 cursor-not-allowed' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200 dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-700/60'
							].join(' ')}
						>
							<RotateCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
						</button>
					</div>
				</div>
				{/* Content / Loading states */}
				<div className="relative min-h-[240px]">
					{(initialLoading || loading) && (
						<div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-white/60 dark:bg-slate-950/40 backdrop-blur-[1px] rounded-xl z-10" aria-busy="true">
							<Loader2 className="h-8 w-8 animate-spin text-indigo-600 dark:text-indigo-400" />
							<span className="text-xs font-medium text-slate-600 dark:text-slate-300 tracking-wide">{initialLoading ? 'Loading organizations…' : 'Updating…'}</span>
						</div>
					)}
					{/* Error state */}
					{!initialLoading && !loading && error && (
						<div className="flex flex-col items-center justify-center text-center gap-3 py-10">
							<p className="text-sm text-red-600 dark:text-red-400 font-medium">{error}</p>
							<button
								onClick={() => load()}
								className="inline-flex items-center gap-2 rounded-md bg-red-600/90 hover:bg-red-600 text-white text-xs font-semibold px-3 py-1.5"
							>Retry</button>
						</div>
					)}
					{/* Empty state */}
					{!initialLoading && !loading && !error && orgRoots && orgRoots.length === 0 && (
						<div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">No organizations found.</div>
					)}
					{/* Data rows */}
					{!initialLoading && orgRoots && orgRoots.length > 0 && (
						<div className="space-y-2">
							{flatTree.map(r => (
								<OrgRow
									key={r.org.id}
									org={r.org}
									depth={r.depth}
									collapsed={collapsed}
									toggle={toggle}
									onEdit={handleEdit}
									onDelete={handleDelete}
								/>
							))}
						</div>
					)}
				</div>
			</div>
			{showCreate && (
				<div
					className="fixed inset-0 z-50 flex items-center justify-center p-4"
					role="dialog" aria-modal="true" aria-labelledby="create-org-title"
					onKeyDown={(e) => { if (e.key === 'Escape') setShowCreate(false); }}
				>
					<div className="absolute inset-0 bg-slate-950/40 backdrop-blur-sm" onClick={() => !creating && setShowCreate(false)} />
					<div className="relative w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700/70 bg-white dark:bg-slate-900 shadow-xl p-6 flex flex-col gap-5">
						<div className="flex items-center justify-between">
							<h2 id="create-org-title" className="text-base font-semibold text-slate-800 dark:text-slate-100">Create Organization</h2>
							<button
								onClick={() => !creating && setShowCreate(false)}
								className="text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300"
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
							<div className="space-y-2">
								<label className="text-xs font-medium uppercase tracking-wide text-slate-600 dark:text-slate-300">Parent (optional)</label>
								<HierarchySelect
									value={newParent}
									onChange={val => setNewParent(val)}
									options={parentOptions}
									placeholder="-- no parent (root organization) --"
								/>
							</div>
							{createError && <p className="text-xs text-red-600 dark:text-red-400">{createError}</p>}
							<div className="flex items-center justify-end gap-3 pt-2">
								<button type="button" disabled={creating} onClick={() => setShowCreate(false)} className="text-sm px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-600/70 bg-white dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/60">Cancel</button>
								<button type="submit" disabled={creating || !newName.trim()} className="inline-flex items-center gap-2 text-sm px-4 py-2 rounded-md bg-indigo-600 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-indigo-700 text-white focus:outline-none focus:ring-2 focus:ring-indigo-400/60">
									{creating && <Loader2 className="h-4 w-4 animate-spin" />}
									Create
								</button>
							</div>
						</form>
					</div>
				</div>
			)}
			{showEdit && (
				<div
					className="fixed inset-0 z-50 flex items-center justify-center p-4"
					role="dialog" aria-modal="true" aria-labelledby="edit-org-title"
					onKeyDown={(e) => { if (e.key === 'Escape' && !savingEdit) setShowEdit(false); }}
				>
					<div className="absolute inset-0 bg-slate-950/40 backdrop-blur-sm" onClick={() => !savingEdit && setShowEdit(false)} />
					<div className="relative w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700/70 bg-white dark:bg-slate-900 shadow-xl p-6 flex flex-col gap-5">
						<div className="flex items-center justify-between">
							<h2 id="edit-org-title" className="text-base font-semibold text-slate-800 dark:text-slate-100">Edit Organization</h2>
							<button
								onClick={() => !savingEdit && setShowEdit(false)}
								className="text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300"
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
							<div className="space-y-2">
								<label className="text-xs font-medium uppercase tracking-wide text-slate-600 dark:text-slate-300">Parent (optional)</label>
								<HierarchySelect
									value={editParent}
									onChange={val => setEditParent(val)}
									options={filterEditParentOptions(parentOptions, editTarget)}
									placeholder="-- no parent (root organization) --"
								/>
							</div>
							{editError && <p className="text-xs text-red-600 dark:text-red-400">{editError}</p>}
							<div className="flex items-center justify-end gap-3 pt-2">
								<button type="button" disabled={savingEdit} onClick={() => setShowEdit(false)} className="text-sm px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-600/70 bg-white dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/60">Cancel</button>
								<button type="submit" disabled={savingEdit || !editName.trim()} className="inline-flex items-center gap-2 text-sm px-4 py-2 rounded-md bg-indigo-600 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-indigo-700 text-white focus:outline-none focus:ring-2 focus:ring-indigo-400/60">
									{savingEdit && <Loader2 className="h-4 w-4 animate-spin" />}
									Save Changes
								</button>
							</div>
						</form>
					</div>
				</div>
			)}
			{showDelete && (
				<div
					className="fixed inset-0 z-50 flex items-center justify-center p-4"
					role="dialog" aria-modal="true" aria-labelledby="delete-org-title"
					onKeyDown={(e) => { if (e.key === 'Escape' && !deleting) setShowDelete(false); }}
				>
					<div className="absolute inset-0 bg-slate-950/40 backdrop-blur-sm" onClick={() => !deleting && setShowDelete(false)} />
					<div className="relative w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700/70 bg-white dark:bg-slate-900 shadow-xl p-6 flex flex-col gap-5">
						<div className="flex items-center justify-between">
							<h2 id="delete-org-title" className="text-base font-semibold text-slate-800 dark:text-slate-100">Delete Organization</h2>
							<button
								onClick={() => !deleting && setShowDelete(false)}
								className="text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300"
								aria-label="Close dialog"
							>&times;</button>
						</div>
						<div className="space-y-4 text-sm">
							<p className="text-slate-600 dark:text-slate-300">Are you sure you want to permanently delete <span className="font-semibold">{deleteTarget?.name}</span>?</p>
							<p className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-500/30 rounded-md px-3 py-2">This action is permanent. The tree will refresh after deletion to reflect any changes to child organizations and any YouTube assets assigned to this organization will have no owner.</p>
							{deleteError && <p className="text-xs text-red-600 dark:text-red-400">{deleteError}</p>}
							<div className="flex items-center justify-end gap-3 pt-2">
								<button type="button" disabled={deleting} onClick={() => setShowDelete(false)} className="text-sm px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-600/70 bg-white dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/60">Cancel</button>
								<button type="button" disabled={deleting} onClick={confirmDelete} className="inline-flex items-center gap-2 text-sm px-4 py-2 rounded-md bg-red-600 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-red-700 text-white focus:outline-none focus:ring-2 focus:ring-red-400/60">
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