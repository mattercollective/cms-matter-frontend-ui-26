import { useEffect, useState, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { Loader2, Tv2, Search } from 'lucide-react';
import { getChannels, downloadChannels, type ChannelItem, editChannel } from '@/api/channels';
import { getOrganizations } from '@/api/orgs';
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
	const [orgOptionsFlat, setOrgOptionsFlat] = useState<{ id: string; name: string; depth: number; parentId?: string | null; }[]>([]);
	const [orgsLoaded, setOrgsLoaded] = useState(false);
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
			<div className="flex items-center gap-1 text-xs">
				<button onClick={gotoPrev} disabled={!canPrev} className="h-7 w-7 inline-flex items-center justify-center rounded-md border border-slate-300 bg-white/70 text-slate-600 hover:bg-white disabled:opacity-40 disabled:hover:bg-white dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300 dark:hover:bg-slate-700/60"><span className="sr-only">Previous</span><svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5l-5 5 5 5"/></svg></button>
				<button onClick={gotoNext} disabled={!canNext} className="h-7 w-7 inline-flex items-center justify-center rounded-md border border-slate-300 bg-white/70 text-slate-600 hover:bg-white disabled:opacity-40 disabled:hover:bg-white dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300 dark:hover:bg-slate-700/60"><span className="sr-only">Next</span><svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M8 5l5 5-5 5"/></svg></button>
			</div>
		);

		// Top-of-page organization filter dropdown (compact variant)
		function OrgFilterDropdown({ valueId, valueName, options, onChange }: { valueId: string | null; valueName: string | null; options: { id: string; name: string; depth: number; parentId?: string | null; }[]; onChange: (id: string | null, name?: string | null) => void; }) {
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
			const byId = new Map(options.map(o => [o.id, o] as const));
			
			// Use search results when searching, otherwise use local filtering
			const filtered = (() => {
				if (debouncedFilter && searchResults.length > 0) {
					// Flatten search results to match options structure
					const flattened: { id: string; name: string; depth: number; parentId?: string | null }[] = [];
					const flatten = (orgs: OrganizationResult[], depth = 0, parentId: string | null = null) => {
						for (const org of orgs) {
							flattened.push({ id: org.id, name: org.name, depth, parentId });
							if (org.children) {
								flatten(org.children, depth + 1, org.id);
							}
						}
					};
					flatten(searchResults);
					return flattened;
				}
				
				const q = filter.trim().toLowerCase();
				if (!q) return options;
				const matches = new Set<string>();
				for (const o of options) {
					if (o && o.name && o.name.toLowerCase().includes(q)) {
						// include the match and its ancestors for context
						let cur: { id: string; name: string; depth: number; parentId?: string | null } | undefined = o;
						while (cur) {
							if (!matches.has(cur.id)) matches.add(cur.id);
							cur = cur.parentId ? byId.get(cur.parentId) as any : undefined;
						}
					}
				}
				return options.filter(o => matches.has(o.id));
			})();
			
			// Try to find current org name from options or filtered results
			let current = (valueId && byId.get(valueId)) || null;
			if (!current && valueId && filtered.length > 0) {
				current = filtered.find(o => o.id === valueId) || null;
			}
			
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
						className="w-full flex items-center justify-between text-left rounded-lg border border-slate-300 bg-white/70 px-3 pr-7 py-2 text-sm text-slate-700 shadow-inner backdrop-blur hover:bg-white/90 focus:outline-none focus:ring-2 focus:ring-indigo-400/40 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-200 dark:hover:bg-slate-800/70"
					>
						<span className="truncate">{currentLabel}</span>
						<svg className={`pointer-events-none absolute right-2 h-3 w-3 transition-transform ${open ? 'rotate-180' : ''}`} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7l6 6 6-6" /></svg>
					</button>
					{open && (
					<div className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-md border border-slate-300 bg-white shadow-lg ring-1 ring-black/5 dark:border-slate-700 dark:bg-slate-800">
						<div className="p-2 border-b border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/60 sticky top-0">
							<div className="relative">
								<input
									ref={searchInputRef}
									value={filter}
									onChange={(e) => setFilter(e.target.value)}
									placeholder="Search organizations..."
									className="w-full rounded-md border border-slate-300 bg-white/70 px-2 py-1 text-xs text-slate-700 shadow-inner outline-none backdrop-blur placeholder:text-slate-400 focus:border-slate-400 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:placeholder:text-slate-500 dark:focus:border-slate-500"
								/>
								{searching && (
									<div className="absolute right-2 top-1/2 -translate-y-1/2">
										<Loader2 className="h-3 w-3 animate-spin text-slate-400" />
									</div>
								)}
							</div>
						</div>
							<ul className="divide-y divide-slate-200 dark:divide-slate-700">
								<li>
									<button
										onClick={() => { onChange(null, null); setOpen(false); }}
										className={`w-full text-left px-3 py-1.5 hover:bg-indigo-50 dark:hover:bg-slate-700/60 italic text-slate-500 dark:text-slate-400 ${valueId == null ? 'bg-indigo-100/70 dark:bg-slate-700/40 font-medium' : ''}`}
									>
										All channels
									</button>
								</li>
								<li>
									<button
										onClick={() => { onChange(ANY_ORG_SENTINEL, null); setOpen(false); }}
										className={`w-full text-left px-3 py-1.5 hover:bg-indigo-50 dark:hover:bg-slate-700/60 italic text-slate-500 dark:text-slate-400 ${valueId === ANY_ORG_SENTINEL ? 'bg-indigo-100/70 dark:bg-slate-700/40 font-medium' : ''}`}
									>
										Any organization
									</button>
								</li>
								<li>
									<button
										onClick={() => { onChange(NO_ORG_SENTINEL, null); setOpen(false); }}
										className={`w-full text-left px-3 py-1.5 hover:bg-indigo-50 dark:hover:bg-slate-700/60 italic text-slate-500 dark:text-slate-400 ${valueId === NO_ORG_SENTINEL ? 'bg-indigo-100/70 dark:bg-slate-700/40 font-medium' : ''}`}
									>
									No organization
								</button>
							</li>
						{filtered.filter(opt => opt && opt.id && opt.name).map(opt => (
							<li key={opt.id}>
								<button
									onClick={() => { onChange(opt.id, opt.name); setOpen(false); }}
									className={`w-full text-left px-3 py-1.5 hover:bg-indigo-50 dark:hover:bg-slate-700/60 ${opt.id === valueId ? 'bg-indigo-100/70 dark:bg-slate-700/40 font-medium' : ''}`}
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
				const globalLoading = loading || !orgsLoaded;
				if (globalLoading) return 'Loading…';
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

				// Fetch organization tree and flatten like YouTubeAssets
				function flattenOrgs(nodes: OrganizationResult[], depth = 0, acc: { id: string; name: string; depth: number; parentId?: string | null; }[] = [], parentId?: string | null) {
					for (const n of nodes) {
						acc.push({ id: n.id, name: n.name, depth, parentId: parentId ?? null });
						if (Array.isArray(n.children) && n.children.length > 0) {
							flattenOrgs(n.children, depth + 1, acc, n.id);
						}
					}
					return acc;
				}

				useEffect(() => {
							(async () => {
								try {
									const resp = await getOrganizations("");
									if (resp.ok && resp.data) {
										const raw: any = resp.data;
										const roots: OrganizationResult[] = Array.isArray(raw) ? raw : (raw ? [raw] : []);
										const flat = flattenOrgs(roots);
										setOrgOptionsFlat(flat);
									} else {
										setOrgOptionsFlat([]);
									}
								} finally {
									setOrgsLoaded(true);
								}
							})();
				}, []);

	// Set selectedOrgName when orgs are loaded and selectedOrgId exists (from navigation state)
	useEffect(() => {
		if (orgsLoaded && selectedOrgId && !selectedOrgName) {
			if (selectedOrgId !== ANY_ORG_SENTINEL && selectedOrgId !== NO_ORG_SENTINEL) {
				const org = orgOptionsFlat.find(o => o.id === selectedOrgId);
				if (org) {
					setSelectedOrgName(org.name);
				}
			}
		}
	}, [orgsLoaded, selectedOrgId, selectedOrgName, orgOptionsFlat]);

				// Row-level organization dropdown (copied style from YouTubeAssets RowOrgDropdown)
					function RowOrgDropdown({ currentId, currentName, onChange }: { currentId?: string; currentName?: string; onChange: (id: string, name?: string) => void; }) {
						const [open, setOpen] = useState(false);
						const [filter, setFilter] = useState('');
						const [debouncedFilter, setDebouncedFilter] = useState('');
						const [searchResults, setSearchResults] = useState<OrganizationResult[]>([]);
						const [searching, setSearching] = useState(false);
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
				const current = orgOptionsFlat.find(o => o.id === currentId) || null;
				const noOrgSelected = (!currentId || currentId === '') && !currentName;
				// If we have a currentName (from row data) but no match in orgOptionsFlat, use the name
				const currentLabel = noOrgSelected ? 'No organization' : (current?.name || currentName || 'Select organization');
					
					// Show search results if we have a search query, otherwise show the flat list
					// Flatten search results to match orgOptionsFlat structure
					const displayOrgs = debouncedFilter 
						? flattenOrgs(searchResults)
						: orgOptionsFlat;
					return (
						<div ref={rootRef} className="relative text-[11px]">
							<button
								type="button"
									ref={anchorBtnRef}
									onClick={() => setOpen(o => !o)}
								className="w-full flex items-center justify-between text-left rounded-md border border-slate-300 bg-white/70 px-2 py-1 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200 dark:hover:bg-slate-700/60 focus:outline-none focus:ring-2 focus:ring-indigo-400/40"
							>
								<span className={`truncate ${noOrgSelected ? 'text-slate-400 dark:text-slate-500' : ''}`}>{currentLabel}</span>
								<svg className={`pointer-events-none h-3 w-3 transition-transform ${open ? 'rotate-180' : ''}`} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7l6 6 6-6" /></svg>
							</button>
											{open && typeof document !== 'undefined' && createPortal(
									<div
										ref={menuRef}
													className="z-[9999] max-h-56 overflow-auto rounded-md border border-slate-300 bg-white shadow-lg ring-1 ring-black/5 dark:border-slate-700 dark:bg-slate-800 text-[11px]"
										style={{ position: 'fixed', top: menuPos.top, left: menuPos.left, width: menuPos.width }}
									>
										<div className="p-2 border-b border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/60 sticky top-0">
											<div className="relative">
												<input
													ref={searchInputRef}
													value={filter}
													onChange={(e) => setFilter(e.target.value)}
													placeholder="Search organizations..."
													className="w-full rounded-md border border-slate-300 bg-white/70 px-2 py-1 text-[11px] text-slate-700 shadow-inner outline-none backdrop-blur placeholder:text-slate-400 focus:border-slate-400 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:placeholder:text-slate-500 dark:focus:border-slate-500"
												/>
												{searching && (
													<div className="absolute right-2 top-1/2 -translate-y-1/2">
														<Loader2 className="h-3 w-3 animate-spin text-slate-400" />
													</div>
												)}
											</div>
										</div>
										<ul>
											<li className={(displayOrgs.length > 0 || (debouncedFilter && displayOrgs.length === 0)) ? "border-b border-slate-200 dark:border-slate-700" : ""}>
												<button
													onClick={() => { onChange('', undefined); setOpen(false); }}
													className={`w-full text-left px-2 py-1 italic text-slate-500 dark:text-slate-400 hover:bg-indigo-50 dark:hover:bg-slate-700/60 ${noOrgSelected ? 'bg-indigo-100/70 dark:bg-slate-700/40 font-medium' : ''}`}
												>
													No organization
												</button>
											</li>
											{debouncedFilter && !searching && displayOrgs.length === 0 ? (
												<li className="px-2 py-1 text-slate-500 dark:text-slate-400 italic text-center">
													No organizations found
												</li>
											) : (
												displayOrgs.filter(org => org && org.id && org.name).map((org) => (
													<li key={org.id} className="border-b last:border-b-0 border-slate-200 dark:border-slate-700">
														<button
															onClick={() => { onChange(org.id, org.name); setOpen(false); setFilter(''); }}
															className={`w-full text-left px-2 py-1 hover:bg-indigo-50 dark:hover:bg-slate-700/60 ${org.id === currentId ? 'bg-indigo-100/70 dark:bg-slate-700/40 font-medium' : ''}`}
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
					// optimistic update UI - use provided orgName if available
					let selected: { id: string; name: string } | null = null;
					if (newOrgId) {
						const fromFlat = orgOptionsFlat.find(o => o.id === newOrgId);
						if (fromFlat) {
							selected = { id: fromFlat.id, name: fromFlat.name };
						} else if (orgName) {
							// Use the name from the dropdown selection
							selected = { id: newOrgId, name: orgName };
						}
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
		<div className="w-full mx-auto p-6">
					<div className="mb-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
				<div className="flex items-center gap-3">
					<div className="h-10 w-10 rounded-xl bg-indigo-100 text-indigo-600 ring-1 ring-indigo-200 grid place-items-center dark:bg-indigo-600/20 dark:text-indigo-300 dark:ring-indigo-500/30">
						<Tv2 className="h-5 w-5" />
					</div>
					<div>
						<h1 className="text-xl font-semibold text-slate-800 dark:text-slate-100">YouTube Channels</h1>
						<p className="text-xs text-slate-500 dark:text-slate-400">List of content channels</p>
					</div>
				</div>
										<div className="flex items-center gap-3 w-full md:w-auto">
											<div className="relative flex-1 md:w-80">
										<Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500" />
										<input
											value={search}
											onChange={e => setSearch(e.target.value)}
											placeholder="Search channels…"
											className="w-full rounded-lg bg-white border border-slate-300 pl-9 pr-3 py-2 text-sm text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200 dark:placeholder-slate-500"
										/>
									</div>
											{/* Organization filter */}
											<div className="min-w-[220px]">
												<OrgFilterDropdown
														valueId={selectedOrgId}
														valueName={selectedOrgName}
														options={orgOptionsFlat}
														onChange={(id, name) => { setSelectedOrgId(id); setSelectedOrgName(name || null); }}
													/>
											</div>
											<button
												type="button"
												disabled={downloading}
												className={[
													'inline-flex items-center gap-2 rounded-lg border text-sm font-medium px-4 py-2 shadow focus:outline-none focus:ring-2',
													downloading
														? 'border-slate-300 bg-slate-200 text-slate-500 focus:ring-indigo-300/40 dark:border-slate-700/60 dark:bg-slate-800/60 dark:text-slate-500 cursor-wait'
														: 'border-slate-300 bg-slate-100 hover:bg-slate-200 text-slate-700 focus:ring-indigo-400/40 dark:border-slate-700/70 dark:bg-slate-800/40 dark:hover:bg-slate-800/70 dark:text-slate-200'
												].join(' ')}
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
													<Loader2 className="h-4 w-4 animate-spin" />
												) : (
													// Download icon similar to Orgs page inline
													<svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>
												)}
												{downloading ? 'Downloading…' : 'Download CSV'}
											</button>
								</div>
			</div>

						<div className="rounded-2xl border bg-white/70 backdrop-blur shadow-xl min-h-[300px] border-slate-200 dark:border-slate-800 dark:bg-slate-950/70">
							{/* Top summary + pagination (match YouTubeAssets) */}
							<div className="flex items-center justify-between px-4 py-2 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <span>{renderCountText()}</span>
                {!(loading || !orgsLoaded) && channels && channels.length > 0 && <Pagination />}
              </div>
						<div className="relative min-h-[240px] px-4 py-5">
						{(loading || !orgsLoaded) && (
						<div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-white/60 dark:bg-slate-950/40 backdrop-blur-[1px] rounded-xl z-10" aria-busy="true">
							<Loader2 className="h-8 w-8 animate-spin text-indigo-600 dark:text-indigo-400" />
								<span className="text-xs font-medium text-slate-600 dark:text-slate-300 tracking-wide">Loading…</span>
						</div>
					)}

						{!(loading || !orgsLoaded) && error && (
						<div className="py-10 text-center">
							<p className="text-sm text-red-600 dark:text-red-400 font-medium mb-3">{error}</p>
							<button
								onClick={() => loadWithCursor(undefined, undefined)}
								className="inline-flex items-center gap-2 rounded-md bg-red-600/90 hover:bg-red-600 text-white text-xs font-semibold px-3 py-1.5"
							>Retry</button>
						</div>
					)}

						{!(loading || !orgsLoaded) && !error && channels && channels.length === 0 && (
						<div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">No channels found.</div>
					)}

										{!(loading || !orgsLoaded) && !error && channels && channels.length > 0 && (
											<div className="overflow-x-auto overflow-y-visible">
													<table className="min-w-full text-sm">
								<thead>
									<tr className="text-left text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
										<th className="px-3 py-2 font-medium">ID</th>
										<th className="px-3 py-2 font-medium">Title</th>
										<th className="px-3 py-2 font-medium">Organization</th>
									</tr>
								</thead>
																								<tbody>
																										{channels.map((c) => {
																											// Prefer showing the organization name; if the server provided only an ID string
																											// attempt to resolve it against the loaded org options.
																											let currentId: string | undefined;
																											let currentName: string | undefined;
																											if (c.organization && typeof c.organization === 'object') {
																												currentId = c.organization.id || undefined;
																												currentName = c.organization.name || undefined;
																											} else if (typeof c.organization === 'string' && c.organization.length > 0) {
																												const byId = orgOptionsFlat.find(o => o.id === c.organization);
																												if (byId) {
																													currentId = byId.id;
																													currentName = byId.name;
																												} else {
																													const byName = orgOptionsFlat.find(o => o.name === c.organization);
																													if (byName) {
																														currentId = byName.id;
																														currentName = byName.name;
																													} else {
																														// Fallback: treat the string as a display name
																														currentName = c.organization;
																													}
																												}
																											}
																											const saving = Boolean(savingOrgByChannel[c.id]);
																			return (
																				<tr key={c.id} className="border-b last:border-b-0 border-slate-100 dark:border-slate-800/70">
																					<td className="px-3 py-2 text-slate-700 dark:text-slate-200 align-middle">{c.id}</td>
																					<td className="px-3 py-2 text-slate-700 dark:text-slate-200">
																						<div className="flex items-center gap-3">
																							{c.image_url ? (
																								<img src={c.image_url} alt="" referrerPolicy="no-referrer" className="h-8 w-8 rounded object-cover bg-slate-200 dark:bg-slate-700" />
																							) : (
																								<div className="h-8 w-8 rounded bg-slate-200 dark:bg-slate-700" />
																							)}
																							<span className="truncate max-w-[40ch]" title={c.title}>{c.title}</span>
																						</div>
																					</td>
																																											<td className="px-3 py-2 text-slate-700 dark:text-slate-200 align-middle">
																																												<div className="flex items-center gap-2">
																																													<div className="min-w-[220px] max-w-[320px]">
																																														<RowOrgDropdown
																																															currentId={currentId}
																																															currentName={currentName}
																																															onChange={(orgId, orgName) => handleRowOrgChange(c.id, orgId, orgName)}
																																														/>
																																													</div>
																																													{saving && (
																																			<svg className="h-3.5 w-3.5 animate-spin text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" opacity="0.25"/><path d="M12 2a10 10 0 0 1 10 10" /></svg>
																																		)}
																																	</div>
																																</td>
																				</tr>
																			);
																		})}
																</tbody>
							</table>
						</div>
					)}
				</div>
										{/* Bottom summary + pagination (match YouTubeAssets) */}
										<div className="flex items-center justify-between gap-4 px-4 py-2 border-t border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-slate-900/50 text-xs text-slate-500 dark:text-slate-400">
			                <span>{renderCountText()}</span>
			                {!(loading || !orgsLoaded) && channels && channels.length > 0 && <Pagination />}
			              </div>
									</div>
		</div>
	);
}

