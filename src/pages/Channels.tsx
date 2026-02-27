import { useEffect, useState, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { Loader2, Search, X } from 'lucide-react';
import { getChannels, downloadChannels, type ChannelItem, editChannel } from '@/api/channels';
import type { OrganizationResult } from '@/api/data';

// Top-level organization filter sentinels (match YouTubeAssets semantics)
const NO_ORG_SENTINEL = "__NO_ORG__";
const ANY_ORG_SENTINEL = "__ANY_ORG__";

export default function Channels() {
  const location = useLocation();
  const PAGE_SIZE = 100;
	const [channels, setChannels] = useState<ChannelItem[] | null>(null);
	const [loading, setLoading] = useState<boolean>(true);
	const [error, setError] = useState<string | null>(null);
	const [search, setSearch] = useState('');
	const [debouncedSearch, setDebouncedSearch] = useState('');
	const debounceRef = useRef<number | null>(null);
		const [downloading, setDownloading] = useState(false);
		const [prevCursor, setPrevCursor] = useState<string | null>(null);
		const [nextCursor, setNextCursor] = useState<string | null>(null);
		const [pageNumber, setPageNumber] = useState(1);
	const [totalStr, setTotalStr] = useState<string | null>(null);
	const [initialTotal, setInitialTotal] = useState<number | null>(null);
	const [savingOrgByChannel, setSavingOrgByChannel] = useState<Record<string, boolean>>({});
  // Selected org for top-of-page filter; null = All channels; ANY_ORG_SENTINEL = any org present; NO_ORG_SENTINEL = no org
  const [selectedOrgId, setSelectedOrgId] = useState<string | null>(() => {
    // Check if we have a preselected org from navigation state
    const preselectedOrgId = (location.state as any)?.preselectedOrgId;
    return preselectedOrgId || null;
  });
  const [selectedOrgName, setSelectedOrgName] = useState<string | null>(null);

	useEffect(() => {
		if (debounceRef.current) window.clearTimeout(debounceRef.current);
		debounceRef.current = window.setTimeout(() => setDebouncedSearch(search.trim()), 350) as unknown as number;
		return () => { if (debounceRef.current) window.clearTimeout(debounceRef.current); };
	}, [search]);

	    async function loadWithCursor(dir?: 'prev' | 'next', cursor?: string, q?: string) {
		setError(null);
		setLoading(true);
		try {
					// Map local sentinels to backend org filter
					const activeOrg = selectedOrgId === ANY_ORG_SENTINEL
						? 'ALL'
						: (selectedOrgId === NO_ORG_SENTINEL ? 'NULL' : (selectedOrgId || undefined));
					const res = await getChannels(dir, cursor, (q ?? debouncedSearch), activeOrg);
				if (!res.ok || !res.data) {
				setError('Failed to load channels');
				setChannels([]);
			} else {
					const payload: any = res.data as any;
					setChannels(Array.isArray(payload?.data) ? payload.data : []);
					const prev = typeof payload?.prev === 'string' ? payload.prev.trim() : '';
					const next = typeof payload?.next === 'string' ? payload.next.trim() : '';
					setPrevCursor(prev.length > 0 ? prev : null);
					setNextCursor(next.length > 0 ? next : null);
	            const t = typeof payload?.total === 'string' ? payload.total : null;
	            setTotalStr(t);
	            // Persist the first numeric total we can parse (e.g., "0-100/376532" -> 376532)
	            if (t) {
	              const match = /\/(\d+)/.exec(t);
	              const parsed = match ? parseInt(match[1], 10) : NaN;
	              if (!Number.isNaN(parsed)) {
	                setInitialTotal(prev => (prev == null ? parsed : prev));
	              }
	            }
			}
		} catch (e: any) {
			setError(e?.message || 'Unexpected error');
			setChannels([]);
				setPrevCursor(null);
				setNextCursor(null);
	            setTotalStr(null);
		} finally {
			setLoading(false);
		}
	}

		useEffect(() => {
			// reset pagination when search changes
			setPageNumber(1);
            setInitialTotal(null);
			setPrevCursor(null);
			setNextCursor(null);
			loadWithCursor(undefined, undefined);
		}, [debouncedSearch]);

		// Reset pagination and reload when org filter changes
		useEffect(() => {
			setPageNumber(1);
			setInitialTotal(null);
			setPrevCursor(null);
			setNextCursor(null);
			loadWithCursor(undefined, undefined);
		}, [selectedOrgId]);



		const canPrev = Boolean(prevCursor);
		const canNext = Boolean(nextCursor);
		const gotoPrev = () => {
			if (prevCursor) {
				setPageNumber(p => Math.max(1, p - 1));
				loadWithCursor('prev', prevCursor);
			}
		};
		const gotoNext = () => {
			if (nextCursor) {
				setPageNumber(p => p + 1);
				loadWithCursor('next', nextCursor);
			}
		};

		const Pagination = () => (
			<div className="flex items-center gap-2 text-xs">
				<button 
					onClick={gotoPrev} 
					disabled={!canPrev} 
					className="h-8 w-8 inline-flex items-center justify-center border border-zinc-800 bg-transparent text-zinc-500 hover:bg-white hover:text-black hover:border-white transition-all duration-200 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-zinc-500 disabled:hover:border-zinc-800"
				>
					<span className="sr-only">Previous</span>
					<svg className="h-4 w-4" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5l-5 5 5 5"/></svg>
				</button>
				<button 
					onClick={gotoNext} 
					disabled={!canNext} 
					className="h-8 w-8 inline-flex items-center justify-center border border-zinc-800 bg-transparent text-zinc-500 hover:bg-white hover:text-black hover:border-white transition-all duration-200 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-zinc-500 disabled:hover:border-zinc-800"
				>
					<span className="sr-only">Next</span>
					<svg className="h-4 w-4" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M8 5l5 5-5 5"/></svg>
				</button>
			</div>
		);

		// Top-of-page organization filter dropdown (compact variant)
		function OrgFilterDropdown({ valueId, valueName, onChange }: { valueId: string | null; valueName: string | null; onChange: (id: string | null, name?: string | null) => void; }) {
			const [open, setOpen] = useState(false);
			const [filter, setFilter] = useState('');
			const [debouncedFilter, setDebouncedFilter] = useState('');
			const [searchResults, setSearchResults] = useState<OrganizationResult[]>([]);
			const [searching, setSearching] = useState(false);
			const rootRef = useRef<HTMLDivElement | null>(null);
			const searchInputRef = useRef<HTMLInputElement | null>(null);
			
			// Debounce filter
			useEffect(() => {
				const handle = setTimeout(() => setDebouncedFilter(filter.trim()), 350);
				return () => clearTimeout(handle);
			}, [filter]);
			
			// Search for organizations
			useEffect(() => {
				if (!debouncedFilter) {
					setSearchResults([]);
					return;
				}
				
				const searchOrgs = async () => {
					setSearching(true);
					try {
						const url = new URL('/api/admin/search/organizations', window.location.origin);
						url.searchParams.set('search', debouncedFilter);
						
						const res = await fetch(url.toString(), {
							method: 'GET',
							credentials: 'include',
							headers: { 'Content-Type': 'application/json' }
						});
						
						if (res.ok) {
							const data = await res.json();
							setSearchResults(data || []);
						}
					} catch (e) {
						console.error('Failed to search organizations:', e);
					} finally {
						setSearching(false);
					}
				};
				
				searchOrgs();
			}, [debouncedFilter]);
			
			useEffect(() => {
				if (!open) return;
				// Focus search input when dropdown opens
				setTimeout(() => searchInputRef.current?.focus(), 50);
				const onPointer = (e: MouseEvent | PointerEvent) => {
					if (!rootRef.current) return;
					if (!rootRef.current.contains(e.target as Node)) setOpen(false);
				};
				window.addEventListener('mousedown', onPointer);
				window.addEventListener('pointerdown', onPointer);
				return () => {
					window.removeEventListener('mousedown', onPointer);
					window.removeEventListener('pointerdown', onPointer);
				};
			}, [open]);
			
			// Flatten search results for display
			const filtered = flattenOrgs(searchResults);
			
			// Try to find current org name from filtered results
			let current = (valueId && filtered.length > 0) ? filtered.find(o => o.id === valueId) : null;
			
			const currentLabel = valueId == null
				? 'All channels'
				: (valueId === ANY_ORG_SENTINEL
						? 'Any organization'
						: (valueId === NO_ORG_SENTINEL ? 'No organization' : (valueName ? `Filtered by org: ${valueName}` : (current?.name ? `Filtered by org: ${current.name}` : 'Filter by org')))
				);
			return (
				<div ref={rootRef} className="relative text-sm min-w-[220px]">
					<button
						type="button"
						onClick={() => setOpen(o => !o)}
						className="w-full flex items-center justify-between text-left border-b border-zinc-800 bg-transparent px-0 pr-5 py-2 text-sm text-white transition-colors hover:border-white focus:outline-none focus:border-white relative"
					>
						<span className="truncate">{currentLabel}</span>
						<svg className={`pointer-events-none absolute right-0 h-3 w-3 transition-transform text-zinc-500 ${open ? 'rotate-180' : ''}`} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7l6 6 6-6" /></svg>
					</button>
					{open && (
					<div className="absolute z-20 mt-1 max-h-64 w-full overflow-auto border border-zinc-800 bg-zinc-900 shadow-lg">
						<div className="p-2 border-b border-zinc-800 bg-zinc-950/60 sticky top-0">
							<div className="relative">
								<input
									ref={searchInputRef}
									value={filter}
									onChange={(e) => setFilter(e.target.value)}
									placeholder="Search organizations..."
									className="w-full border-b border-zinc-800 bg-transparent px-0 py-1 text-xs text-white placeholder-zinc-700 focus:outline-none focus:border-white transition-colors"
								/>
								{searching && (
									<div className="absolute right-0 top-1/2 -translate-y-1/2">
										<Loader2 className="h-3 w-3 animate-spin text-zinc-400" />
									</div>
								)}
							</div>
						</div>
							<ul className="divide-y divide-zinc-800">
								<li>
									<button
										onClick={() => { onChange(null, null); setOpen(false); }}
										className={`w-full text-left px-3 py-1.5 hover:bg-zinc-800 italic text-zinc-500 ${valueId == null ? 'bg-zinc-800/70 font-medium' : ''}`}
									>
										All channels
									</button>
								</li>
								<li>
									<button
										onClick={() => { onChange(ANY_ORG_SENTINEL, null); setOpen(false); }}
										className={`w-full text-left px-3 py-1.5 hover:bg-zinc-800 italic text-zinc-500 ${valueId === ANY_ORG_SENTINEL ? 'bg-zinc-800/70 font-medium' : ''}`}
									>
										Any organization
									</button>
								</li>
								<li>
									<button
										onClick={() => { onChange(NO_ORG_SENTINEL, null); setOpen(false); }}
										className={`w-full text-left px-3 py-1.5 hover:bg-zinc-800 italic text-zinc-500 ${valueId === NO_ORG_SENTINEL ? 'bg-zinc-800/70 font-medium' : ''}`}
									>
									No organization
								</button>
							</li>
						{filtered.filter(opt => opt && opt.id && opt.name).map(opt => (
							<li key={opt.id}>
								<button
									onClick={() => { onChange(opt.id, opt.name); setOpen(false); }}
									className={`w-full text-left px-3 py-1.5 text-zinc-200 hover:bg-zinc-800 ${opt.id === valueId ? 'bg-zinc-800/70 font-medium' : ''}`}
									style={{ paddingLeft: `${12 + opt.depth * 16}px` }}
									title={opt.name}
								>
										{opt.name}
									</button>
								</li>
							))}
							</ul>
						</div>
					)}
				</div>
			);
		}

			const renderCountText = () => {
			if (loading) return 'Loading…';
			const rows = Array.isArray(channels) ? channels : [];
			if (initialTotal != null) {
				const startIdx = (pageNumber - 1) * PAGE_SIZE + 1;
				const endIdx = Math.min(startIdx + Math.max(rows.length, 1) - 1, initialTotal);
				const suffix = initialTotal === 1 ? 'estimated row' : 'estimated rows';
				return `${startIdx}-${endIdx}/${initialTotal} ${suffix}`;
			}
			if (totalStr) {
				const matches = totalStr.match(/\d+/g);
				const lastNum = matches && matches.length > 0 ? parseInt(matches[matches.length - 1], 10) : NaN;
				const suffix = lastNum === 1 ? 'estimated row' : 'estimated rows';
				return `${totalStr} ${suffix}`;
			}
			return `${rows.length} result${rows.length !== 1 ? 's' : ''}`;
		};

				// Helper function to flatten organization search results
				function flattenOrgs(nodes: OrganizationResult[], depth = 0, acc: { id: string; name: string; depth: number; parentId?: string | null; }[] = [], parentId?: string | null) {
					for (const n of nodes) {
						acc.push({ id: n.id, name: n.name, depth, parentId: parentId ?? null });
						if (Array.isArray(n.children) && n.children.length > 0) {
							flattenOrgs(n.children, depth + 1, acc, n.id);
						}
					}
					return acc;
				}

				// Row-level organization dropdown (copied style from YouTubeAssets RowOrgDropdown)
					function RowOrgDropdown({ currentId, currentName, onChange }: { currentId?: string; currentName?: string; onChange: (id: string, name?: string) => void; }) {
						const [open, setOpen] = useState(false);
						const [filter, setFilter] = useState('');
						const [debouncedFilter, setDebouncedFilter] = useState('');
						const [searchResults, setSearchResults] = useState<OrganizationResult[]>([]);
						const [searching, setSearching] = useState(false);
						const [lastSearchedQuery, setLastSearchedQuery] = useState('');
						const rootRef = useRef<HTMLDivElement | null>(null);
						const anchorBtnRef = useRef<HTMLButtonElement | null>(null);
						const menuRef = useRef<HTMLDivElement | null>(null);
						const searchInputRef = useRef<HTMLInputElement | null>(null);
						const [menuPos, setMenuPos] = useState<{ top: number; left: number; width: number }>({ top: 0, left: 0, width: 0 });
						
						// Debounce filter
						useEffect(() => {
							const handle = setTimeout(() => setDebouncedFilter(filter.trim()), 350);
							return () => clearTimeout(handle);
						}, [filter]);
						
						// Search for organizations
						useEffect(() => {
							if (!debouncedFilter) {
								setSearchResults([]);
								setLastSearchedQuery('');
								return;
							}
							
							const searchOrgs = async () => {
								setSearching(true);
								try {
									const url = new URL('/api/admin/search/organizations', window.location.origin);
									url.searchParams.set('search', debouncedFilter);
									
									const res = await fetch(url.toString(), {
										method: 'GET',
										credentials: 'include',
										headers: { 'Content-Type': 'application/json' }
									});
									
									if (res.ok) {
										const data = await res.json();
										setSearchResults(data || []);
										setLastSearchedQuery(debouncedFilter);
									}
								} catch (e) {
									console.error('Failed to search organizations:', e);
									setLastSearchedQuery(debouncedFilter);
								} finally {
									setSearching(false);
								}
							};
							
							searchOrgs();
						}, [debouncedFilter]);
						
						// Recalculate menu position relative to viewport (fixed)
						const recalc = () => {
							const el = anchorBtnRef.current;
							if (!el) return;
							const r = el.getBoundingClientRect();
							setMenuPos({ top: Math.round(r.bottom + 4), left: Math.round(r.left), width: Math.round(r.width) });
						};
						useEffect(() => {
							if (!open) return;
							recalc();
							// Focus search input when dropdown opens
							setTimeout(() => searchInputRef.current?.focus(), 50);
							const onPointer = (e: MouseEvent | PointerEvent) => {
								const t = e.target as Node;
								if (rootRef.current?.contains(t)) return; // clicks inside root (including button) allowed
								if (menuRef.current?.contains(t)) return; // clicks inside menu allowed
								setOpen(false);
							};
							const onScroll = () => recalc();
							const onResize = () => recalc();
							window.addEventListener('mousedown', onPointer);
							window.addEventListener('pointerdown', onPointer);
							window.addEventListener('scroll', onScroll, true);
							window.addEventListener('resize', onResize);
							return () => {
								window.removeEventListener('mousedown', onPointer);
								window.removeEventListener('pointerdown', onPointer);
								window.removeEventListener('scroll', onScroll, true);
								window.removeEventListener('resize', onResize);
							};
						}, [open]);
			const noOrgSelected = (!currentId || currentId === '') && !currentName;
			const currentLabel = noOrgSelected ? 'No organization' : (currentName || 'Select organization');
				
				// Show search results from API
				const displayOrgs = flattenOrgs(searchResults);
					return (
						<div ref={rootRef} className="relative text-[11px]">
							<button
								type="button"
									ref={anchorBtnRef}
									onClick={() => setOpen(o => !o)}
									className="w-full flex items-center justify-between text-left border border-zinc-800 bg-zinc-900/30 px-2 py-1 text-zinc-200 hover:bg-zinc-800/60 transition-colors focus:outline-none"
							>
								<span className={`truncate ${noOrgSelected ? 'text-zinc-500' : ''}`}>{currentLabel}</span>
								<svg className={`pointer-events-none h-3 w-3 transition-transform ${open ? 'rotate-180' : ''}`} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7l6 6 6-6" /></svg>
							</button>
											{open && typeof document !== 'undefined' && createPortal(
									<div
										ref={menuRef}
													className="z-[9999] max-h-56 overflow-auto border border-zinc-800 bg-zinc-900 shadow-lg text-[11px]"
										style={{ position: 'fixed', top: menuPos.top, left: menuPos.left, width: menuPos.width }}
									>
										<div className="p-2 border-b border-zinc-800 bg-zinc-950/60 sticky top-0">
											<div className="relative">
												<input
													ref={searchInputRef}
													value={filter}
													onChange={(e) => setFilter(e.target.value)}
													placeholder="Search organizations..."
													className="w-full border-b border-zinc-800 bg-transparent px-0 py-1 text-[11px] text-white placeholder-zinc-700 focus:outline-none focus:border-white transition-colors"
												/>
												{searching && (
													<div className="absolute right-0 top-1/2 -translate-y-1/2">
														<Loader2 className="h-3 w-3 animate-spin text-zinc-400" />
													</div>
												)}
											</div>
										</div>
										<ul>
											<li className={(displayOrgs.length > 0 || (debouncedFilter && displayOrgs.length === 0)) ? "border-b border-zinc-800" : ""}>
												<button
													onClick={() => { onChange('', undefined); setOpen(false); }}
													className={`w-full text-left px-2 py-1 italic text-zinc-500 hover:bg-zinc-800 ${noOrgSelected ? 'bg-zinc-800/70 font-medium' : ''}`}
												>
													No organization
												</button>
											</li>
											{debouncedFilter && !searching && displayOrgs.length === 0 && debouncedFilter === lastSearchedQuery ? (
												<li className="px-2 py-1 text-zinc-500 italic text-center">
													No organizations found
												</li>
											) : (
												displayOrgs.filter(org => org && org.id && org.name).map((org) => (
													<li key={org.id} className="border-b last:border-b-0 border-zinc-800">
														<button
															onClick={() => { onChange(org.id, org.name); setOpen(false); setFilter(''); }}
															className={`w-full text-left px-2 py-1 text-zinc-200 hover:bg-zinc-800 ${org.id === currentId ? 'bg-zinc-800/70 font-medium' : ''}`}
															title={org.name}
														>
															{org.name}
														</button>
													</li>
												))
											)}
										</ul>
									</div>,
									document.body
								)}
						</div>
					);
				}

				const handleRowOrgChange = async (channelId: string, newOrgId: string, orgName?: string) => {
				// optimistic update UI - use provided orgName
				let selected: { id: string; name: string } | null = null;
				if (newOrgId && orgName) {
					selected = { id: newOrgId, name: orgName };
			}
			
			setSavingOrgByChannel(prev => ({ ...prev, [channelId]: true }));
			setChannels(prev => {
				const arr = Array.isArray(prev) ? prev.slice() : [];
				return arr.map(ch => {
					if (ch.id !== channelId) return ch;
					if (!selected) {
						return { ...ch, organization: undefined } as any;
					}
					return { ...ch, organization: { id: selected.id, name: selected.name } } as any;
				});
			});
			try {
				const res = await editChannel(channelId, { organization: newOrgId });
				if (!res.ok) {
					throw new Error('Failed to update organization');
				}
			} catch (e: any) {
				console.error(e);
				if (typeof window !== 'undefined') {
					alert(e?.message || 'Failed to update organization');
				}
				// refetch current page as a simple revert strategy
				loadWithCursor();
			} finally {
				setSavingOrgByChannel(prev => ({ ...prev, [channelId]: false }));
			}
		};

	return (
		<div className="w-full mx-auto p-8 bg-black min-h-screen text-zinc-300 font-sans selection:bg-orange-900 selection:text-white">
			{/* Header */}
			<div className="mb-8 flex items-end justify-between border-b border-zinc-900 pb-6">
				<div>
					<h1 className="text-3xl font-bold text-white tracking-tight uppercase flex items-center gap-2">
						<span className="text-orange-600">YOUTUBE</span> CHANNELS
					</h1>
					<p className="text-[10px] font-bold text-zinc-500 tracking-[0.2em] mt-2 uppercase">
						{loading ? 'Loading…' : 'Browse and manage all YouTube channels'}
					</p>
				</div>
			</div>

			{/* Search, Filters and Download */}
			<div className="mb-4 flex items-end gap-6">
				<div className="relative flex-1">
					<label className="block text-[10px] font-bold uppercase tracking-widest text-orange-600 mb-2">SEARCH</label>
					<div className="relative group">
						<Search className="absolute left-0 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500 group-focus-within:text-white transition-colors" />
						<input
							value={search}
							onChange={e => setSearch(e.target.value)}
							placeholder="SEARCH CHANNELS..."
							className="w-full bg-transparent border-b border-zinc-800 pl-8 pr-3 py-2 text-sm text-white placeholder-zinc-700 focus:outline-none focus:border-white transition-colors font-medium tracking-wide"
						/>
					</div>
				</div>
				{/* Organization filter */}
				<div className="flex flex-col">
					<label className="block text-[10px] font-bold uppercase tracking-widest text-orange-600 mb-2">ORGANIZATION</label>
					<div className="min-w-[220px]">
						<OrgFilterDropdown
							valueId={selectedOrgId}
							valueName={selectedOrgName}
							onChange={(id, name) => { setSelectedOrgId(id); setSelectedOrgName(name || null); }}
						/>
					</div>
				</div>
				<div className="flex flex-col">
					<label className="block text-[10px] font-bold uppercase tracking-widest text-orange-600 mb-2 select-none">Action</label>
					<button
						type="button"
						disabled={downloading}
						className="h-[38px] px-4 rounded-sm border border-zinc-800 bg-zinc-900 text-zinc-400 text-xs font-bold uppercase tracking-widest hover:bg-zinc-800 hover:text-white hover:border-zinc-700 transition-colors focus:outline-none flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
						onClick={async () => {
							setDownloading(true);
							try {
								const orgParam = selectedOrgId === ANY_ORG_SENTINEL
									? 'ALL'
									: (selectedOrgId === NO_ORG_SENTINEL ? 'NULL' : (selectedOrgId || undefined));
								const res = await downloadChannels(debouncedSearch, orgParam);
								if (!res.ok) {
									console.error(res.error || 'Download failed');
								}
							} finally {
								setDownloading(false);
							}
						}}
					>
						{downloading ? (
							<svg className="h-3 w-3 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" opacity="0.25"/><path d="M12 2a10 10 0 0 1 10 10" /></svg>
						) : (
							<svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>
						)}
						<span>{downloading ? 'CSV' : 'Download CSV'}</span>
					</button>
				</div>
			</div>

			{/* Clear Filters */}
			{(search || selectedOrgId !== null) && (
				<div className="mb-8">
					<button
						onClick={() => {
							if (debounceRef.current) {
								window.clearTimeout(debounceRef.current);
								debounceRef.current = null;
							}
							setSearch('');
							setDebouncedSearch('');
							setSelectedOrgId(null);
							setSelectedOrgName(null);
							setPageNumber(1);
							setInitialTotal(null);
							setPrevCursor(null);
							setNextCursor(null);
							loadWithCursor(undefined, undefined, '');
						}}
						className="text-[10px] font-bold uppercase tracking-widest text-rose-500 hover:text-rose-400 flex items-center gap-2 transition-colors"
					>
						<X className="h-3 w-3" />
						Clear Filters
					</button>
				</div>
			)}

			{/* Main Table Container */}
			<div className="border border-zinc-800 bg-zinc-950">
				{/* Top summary + pagination */}
				<div className="flex items-center justify-between px-6 py-4 border-b border-zinc-800 bg-zinc-900/30">
					<span className="text-xs font-bold uppercase tracking-widest text-zinc-500">{renderCountText()}</span>
					{!loading && channels && channels.length > 0 && <Pagination />}
				</div>
				
				<div className="overflow-x-auto">
					{loading && (
						<div className="p-8 text-center text-sm text-zinc-400">
							<Loader2 className="h-6 w-6 animate-spin mx-auto mb-2 text-orange-600" />
							Loading channels…
						</div>
					)}

					{!loading && error && (
						<div className="p-8 text-center">
							<p className="text-sm text-red-400 mb-3">{error}</p>
							<button
								onClick={() => loadWithCursor(undefined, undefined)}
								className="inline-flex items-center gap-2 bg-red-900/30 hover:bg-red-900/50 border border-red-900/50 text-red-400 text-xs font-bold uppercase tracking-wider px-3 py-1.5"
							>
								Retry
							</button>
						</div>
					)}

					{!loading && !error && channels && channels.length === 0 && (
						<div className="p-8 text-center text-sm text-zinc-400">
							No channels found.
						</div>
					)}

					{!loading && !error && channels && channels.length > 0 && (
						<table className="w-full">
							<thead className="bg-zinc-900/50 border-b border-zinc-800">
								<tr>
									<th className="px-4 py-3 text-left text-[10px] font-bold uppercase tracking-widest text-zinc-400">ID</th>
									<th className="px-4 py-3 text-left text-[10px] font-bold uppercase tracking-widest text-zinc-400">Network</th>
									<th className="px-4 py-3 text-left text-[10px] font-bold uppercase tracking-widest text-zinc-400">Title</th>
									<th className="px-4 py-3 text-left text-[10px] font-bold uppercase tracking-widest text-zinc-400">Organization</th>
								</tr>
							</thead>
							<tbody>
								{channels.map((c) => {
																											// Prefer showing the organization name; if the server provided only an ID string
																										// Get organization ID and name from the channel data
																										let currentId: string | undefined;
																										let currentName: string | undefined;
																										if (c.organization && typeof c.organization === 'object') {
																											currentId = c.organization.id || undefined;
																											currentName = c.organization.name || undefined;
																										} else if (typeof c.organization === 'string' && c.organization.length > 0) {
																											// If it's a string, treat it as the name
																											currentName = c.organization;
																											}
									const saving = Boolean(savingOrgByChannel[c.id]);
									return (
										<tr key={c.id} className="group border-b border-zinc-800 hover:bg-zinc-900/30 transition-colors">
											<td className="px-4 py-3.5 text-sm text-zinc-400">
												<a 
													href={`https://www.youtube.com/channel/${c.id}`}
													target="_blank"
													rel="noopener noreferrer"
													className="text-zinc-400 hover:text-orange-500 transition-colors"
												>
													{c.id}
												</a>
											</td>
											<td className="px-4 py-3.5 text-sm text-zinc-400">
												{(() => {
													if (c.network === 'znErcrlfZBTs3Fww25R5Ag') {
														return <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-purple-500/10 text-purple-400 border border-purple-500/20">Music</span>;
													}
													if (c.network === 'J8g7R47ksUHF78DMrbZXYw') {
														return <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">Entertainment</span>;
													}
													if (c.network === '5GENvxr7VzphcktCfUM06Q') {
														return <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-blue-500/10 text-blue-400 border border-blue-500/20">Affiliate</span>;
													}
													if (c.network === 'MjvkwLDytS3jM7M22BkMWg') {
														return <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-pink-500/10 text-pink-400 border border-pink-500/20">Music 2</span>;
													}
													return c.network || <span className="opacity-30">-</span>;
												})()}
											</td>
											<td className="px-4 py-3.5 text-sm text-zinc-200">
												<a 
													href={`https://www.youtube.com/channel/${c.id}`}
													target="_blank"
													rel="noopener noreferrer"
													className="flex items-center gap-3 text-zinc-200 hover:text-orange-500 transition-colors"
												>
													{c.image_url ? (
														<img src={c.image_url} alt="" referrerPolicy="no-referrer" className="h-8 w-8 object-cover bg-zinc-800 border border-zinc-700" />
													) : (
														<div className="h-8 w-8 bg-zinc-800 border border-zinc-700" />
													)}
													<span className="truncate max-w-[40ch] font-medium" title={c.title}>{c.title}</span>
												</a>
											</td>
											<td className="px-4 py-3.5">
												<div className="flex items-center gap-2">
													<div className="min-w-[220px] max-w-[320px]">
														<RowOrgDropdown
															currentId={currentId}
															currentName={currentName}
															onChange={(orgId, orgName) => handleRowOrgChange(c.id, orgId, orgName)}
														/>
													</div>
													{saving && (
														<Loader2 className="h-3.5 w-3.5 animate-spin text-zinc-400" />
													)}
												</div>
											</td>
										</tr>
									);
								})}
							</tbody>
						</table>
					)}
				</div>
				
				{/* Bottom pagination */}
				{!loading && channels && channels.length > 0 && (
					<div className="flex items-center justify-between px-6 py-4 border-t border-zinc-800 bg-zinc-900/30">
						<span className="text-xs font-bold uppercase tracking-widest text-zinc-500">{renderCountText()}</span>
						<Pagination />
					</div>
				)}
			</div>
		</div>
	);
}

