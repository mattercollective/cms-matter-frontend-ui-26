import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { Shield, Filter, X, Youtube, Loader2, Calendar, Info } from 'lucide-react';
import { getReleasedClaims, createManualRelease, getUsageReleasesCount, type ReleasedClaim } from '@/api/releasedClaims';
import { createLicense, getLicenses, getLicense, deleteLicense, type License } from '@/api/licenses';
import { getCookie } from '@/api/data';
import type { OrganizationResult } from '@/api/data';

type TabType = 'active' | 'claims' | 'manual';

// Helper function to extract and validate YouTube channel ID
const extractChannelId = (input: string): string | null => {
	if (!input) return null;
	
	let channelId = input.trim();
	
	// Extract channel ID from various YouTube URL formats
	const patterns = [
		/youtube\.com\/channel\/([A-Za-z0-9_-]{24})/,
		/youtube\.com\/c\/[^\/]+\/(featured|videos|about)?\/?$/,
		/youtu\.be\/channel\/([A-Za-z0-9_-]{24})/,
	];
	
	for (const pattern of patterns) {
		const match = channelId.match(pattern);
		if (match && match[1]) {
			channelId = match[1];
			break;
		}
	}
	
	// Validate the channel ID format
	// YouTube channel IDs are exactly 24 characters and start with "UC"
	if (channelId.startsWith('UC') && channelId.length === 24 && /^[A-Za-z0-9_-]+$/.test(channelId)) {
		return channelId;
	}
	
	return null;
};

export default function Licensing() {
	const [activeTab, setActiveTab] = useState<TabType>('active');
	const [isTabTransitioning, setIsTabTransitioning] = useState(false);
	const [licensesSearch, setLicensesSearch] = useState<string>('');
	const [debouncedLicensesSearch, setDebouncedLicensesSearch] = useState<string>('');
	const [isDialogOpen, setIsDialogOpen] = useState(false);
	const [licenseName, setLicenseName] = useState('');
	const [channelId, setChannelId] = useState('');
	const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
	const [endDate, setEndDate] = useState('');
	const [licenseScope, setLicenseScope] = useState('all');
	const [limitedClaimsCount, setLimitedClaimsCount] = useState<string>('2');
	const [selectedOrganization, setSelectedOrganization] = useState<string>('');
	const [organizations, setOrganizations] = useState<OrganizationResult[]>([]);
	const [loadingOrganizations, setLoadingOrganizations] = useState(false);
	const [organizationSearch, setOrganizationSearch] = useState<string>('');
	const [organizationDropdownOpen, setOrganizationDropdownOpen] = useState(false);
	const organizationDropdownRef = useRef<HTMLDivElement>(null);

	// Released Claims state
	const [claims, setClaims] = useState<ReleasedClaim[]>([]);
	const [loadingClaims, setLoadingClaims] = useState(false);
	const [isDebouncing, setIsDebouncing] = useState(false);
	const [claimsError, setClaimsError] = useState<string | null>(null);
	const [nextCursor, setNextCursor] = useState<string | null>(null);
	const [prevCursor, setPrevCursor] = useState<string | null>(null);
	const [totalStr, setTotalStr] = useState<string | null>(null);
	const [pageNumber, setPageNumber] = useState(1);
	const [initialTotal, setInitialTotal] = useState<number | null>(null);
	const [reclaimingIds, setReclaimingIds] = useState<Set<string>>(new Set());
	const [filterDate, setFilterDate] = useState<string>('');
	const [filterSource, setFilterSource] = useState<string>('Any');
	const [filterLicense, setFilterLicense] = useState<string>('All');
	const [searchQuery, setSearchQuery] = useState<string>('');
	const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const searchDebounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const clearingFiltersRef = useRef(false);

	// License filter dropdown state
	const [licenseFilterName, setLicenseFilterName] = useState<string | null>(null);

	// Manual Release search state
	const [manualSearchQuery, setManualSearchQuery] = useState<string>('');
	const [manualSearchResults, setManualSearchResults] = useState<any[]>([]);
	const [loadingManualSearch, setLoadingManualSearch] = useState(false);
	const [showManualDropdown, setShowManualDropdown] = useState(false);
	const manualSearchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const manualDropdownRef = useRef<HTMLDivElement>(null);
	const licensesSearchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

	// Reclaim confirmation dialog state
	const [reclaimDialogOpen, setReclaimDialogOpen] = useState(false);
	const [claimToReclaim, setClaimToReclaim] = useState<ReleasedClaim | null>(null);

	// Release confirmation dialog state
	const [releaseDialogOpen, setReleaseDialogOpen] = useState(false);
	const [claimToReleaseConfirm, setClaimToReleaseConfirm] = useState<ReleasedClaim | null>(null);
	const [releasingClaim, setReleasingClaim] = useState(false);

	// Manual release confirmation dialog state
	const [manualReleaseDialogOpen, setManualReleaseDialogOpen] = useState(false);
	const [claimToRelease, setClaimToRelease] = useState<ReleasedClaim | null>(null);
	const [releasingManual, setReleasingManual] = useState(false);

	// Revoke license confirmation dialog state
	const [revokeLicenseDialogOpen, setRevokeLicenseDialogOpen] = useState(false);
	const [licenseToRevoke, setLicenseToRevoke] = useState<License | null>(null);
	const [revokingLicense, setRevokingLicense] = useState(false);

	// License details dialog state
	const [licenseDetailsDialogOpen, setLicenseDetailsDialogOpen] = useState(false);
	const [licenseDetails, setLicenseDetails] = useState<License | null>(null);
	const [loadingLicenseDetails, setLoadingLicenseDetails] = useState(false);

	// Create license state
	const [creatingLicense, setCreatingLicense] = useState(false);
	const [channelIdError, setChannelIdError] = useState<string>('');

	// Licenses state
	const [licenses, setLicenses] = useState<License[]>([]);
	const [loadingLicenses, setLoadingLicenses] = useState(false);
	const [licensesError, setLicensesError] = useState<string | null>(null);
	const [nextLicensesCursor, setNextLicensesCursor] = useState<string | null>(null);
	const [prevLicensesCursor, setPrevLicensesCursor] = useState<string | null>(null);
	const [licensesTotalStr, setLicensesTotalStr] = useState<string | null>(null);
	const [licensesPageNumber, setLicensesPageNumber] = useState(1);
	const [licensesInitialTotal, setLicensesInitialTotal] = useState<number | null>(null);
	const [usageReleaseCounts, setUsageReleaseCounts] = useState<Record<string, number>>({});
	const [loadingUsageCounts, setLoadingUsageCounts] = useState(false);
	const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

	const tabs: { id: TabType; label: string }[] = [
		{ id: 'active', label: 'Active Licenses' },
		{ id: 'claims', label: 'Released Claims' },
		{ id: 'manual', label: 'Manual Release' }
	];

	// Debounce licenses search
	useEffect(() => {
		if (licensesSearchDebounceRef.current) {
			clearTimeout(licensesSearchDebounceRef.current);
		}
		licensesSearchDebounceRef.current = setTimeout(() => {
			setDebouncedLicensesSearch(licensesSearch.trim());
		}, 300);
		return () => {
			if (licensesSearchDebounceRef.current) {
				clearTimeout(licensesSearchDebounceRef.current);
			}
		};
	}, [licensesSearch]);

	// Load usage release counts for all licenses
	const loadUsageReleaseCounts = useCallback(async (licenseList: License[]) => {
		if (licenseList.length === 0) return;
		
		setLoadingUsageCounts(true);
		const counts: Record<string, number> = {};
		
		try {
			// Fetch counts in parallel
			const countPromises = licenseList.map(async (license) => {
				const res = await getUsageReleasesCount(license.id);
				if (res.ok && res.data) {
					counts[license.id] = res.data.count;
				} else {
					counts[license.id] = 0;
				}
			});
			
			await Promise.all(countPromises);
			setUsageReleaseCounts(counts);
		} catch (error) {
			console.error('Failed to load usage release counts:', error);
		} finally {
			setLoadingUsageCounts(false);
		}
	}, []);

	// Load licenses
	const loadLicenses = useCallback(async (search?: string, cursor?: string, dir?: 'next' | 'prev', method?: 'asc' | 'desc') => {
		setLoadingLicenses(true);
		setLicensesError(null);
		try {
			const res = await getLicenses(search, cursor, dir, method);
			if (res.ok && res.data) {
				// Handle paginated response
				const licenseList = Array.isArray(res.data) ? res.data : res.data.data || [];
				setLicenses(licenseList);
				
				// Load usage release counts for the licenses
				loadUsageReleaseCounts(licenseList);
				
				// Set pagination cursors
				if (!Array.isArray(res.data)) {
					setNextLicensesCursor(res.data.next && res.data.next.length > 0 ? res.data.next : null);
					setPrevLicensesCursor(res.data.prev && res.data.prev.length > 0 ? res.data.prev : null);
					const t = typeof res.data.total === 'string' ? res.data.total : null;
					setLicensesTotalStr(t);
					if (t) {
						const match = /\/(\d+)/.exec(t);
						const parsed = match ? parseInt(match[1], 10) : NaN;
						if (!Number.isNaN(parsed)) {
							setLicensesInitialTotal(prev => (prev == null ? parsed : prev));
						}
					}
				}
			} else {
				setLicenses([]);
				setLicensesError('Failed to load licenses');
				setLicensesTotalStr(null);
			}
		} catch (error) {
			setLicenses([]);
			setLicensesError('Failed to load licenses');
			setLicensesTotalStr(null);
		} finally {
			setLoadingLicenses(false);
		}
	}, [loadUsageReleaseCounts]);

	// Memoize licenses rows
	const memoizedLicenses = useMemo(() => licenses, [licenses]);

	// Check if any license is in deleting state
	const hasLicensesDeleting = useMemo(() => {
		return memoizedLicenses.some(license => (license as any).deleting === true);
	}, [memoizedLicenses]);

	// Load licenses when switching to active tab or when search changes
	useEffect(() => {
		if (activeTab === 'active') {
			setLicensesPageNumber(1);
			setLicensesInitialTotal(null);
			loadLicenses(debouncedLicensesSearch || undefined, undefined, undefined, sortOrder).finally(() => {
				setIsTabTransitioning(false);
			});
		}
	}, [activeTab, debouncedLicensesSearch, sortOrder, loadLicenses]);

	// Periodic fetch when licenses are in deleting state
	useEffect(() => {
		if (activeTab !== 'active' || !hasLicensesDeleting) {
			return;
		}

		const intervalId = setInterval(() => {
			// Fetch licenses without resetting pagination or showing loading state
			getLicenses(debouncedLicensesSearch || undefined, undefined, undefined, sortOrder).then(res => {
				if (res.ok && res.data) {
					const licenseList = Array.isArray(res.data) ? res.data : res.data.data || [];
					setLicenses(licenseList);
					loadUsageReleaseCounts(licenseList);
				}
			}).catch(error => {
				console.error('Failed to refresh licenses:', error);
			});
		}, 30000); // 30 seconds

		return () => clearInterval(intervalId);
	}, [activeTab, hasLicensesDeleting, debouncedLicensesSearch, sortOrder, loadUsageReleaseCounts]);

	// Load organizations when dialog opens
	useEffect(() => {
		if (isDialogOpen && organizations.length === 0) {
			const fetchOrganizations = async () => {
				setLoadingOrganizations(true);
				try {
					const response = await fetch('/api/organizations', {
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
			};
			fetchOrganizations();
		}
	}, [isDialogOpen, organizations.length]);

	// Filter organizations based on search query
	const filteredOrganizations = useMemo(() => {
		if (!organizationSearch.trim()) {
			return organizations;
		}
		const searchLower = organizationSearch.toLowerCase();
		return organizations.filter(org => 
			org.name.toLowerCase().includes(searchLower)
		);
	}, [organizations, organizationSearch]);

	// Handle click outside organization dropdown
	useEffect(() => {
		const handleClickOutside = (event: MouseEvent) => {
			if (organizationDropdownRef.current && !organizationDropdownRef.current.contains(event.target as Node)) {
				setOrganizationDropdownOpen(false);
			}
		};

		if (organizationDropdownOpen) {
			document.addEventListener('mousedown', handleClickOutside);
			return () => document.removeEventListener('mousedown', handleClickOutside);
		}
	}, [organizationDropdownOpen]);

	// Load released claims
	const loadClaims = useCallback(async (cursor?: string, dir?: 'next' | 'prev', date?: string, source?: string, search?: string, license?: string) => {
		setLoadingClaims(true);
		setClaimsError(null);
		try {
			const res = await getReleasedClaims(cursor, dir, date, source, search, license);
			if (res.ok && res.data) {
				setClaims(res.data.data || []);
				setNextCursor(res.data.next && res.data.next.length > 0 ? res.data.next : null);
				setPrevCursor(res.data.prev && res.data.prev.length > 0 ? res.data.prev : null);
				const t = typeof res.data.total === 'string' ? res.data.total : null;
				setTotalStr(t);
				if (t) {
					const match = /\/(\d+)/.exec(t);
					const parsed = match ? parseInt(match[1], 10) : NaN;
					if (!Number.isNaN(parsed)) {
						setInitialTotal(prev => (prev == null ? parsed : prev));
					}
				}
			} else {
				setClaims([]);
				setClaimsError('Failed to load claims');
				setTotalStr(null);
			}
		} catch (error) {
			setClaims([]);
			setClaimsError('Failed to load claims');
			setTotalStr(null);
		} finally {
			setLoadingClaims(false);
		}
	}, []);

	// Load claims when switching to claims tab
	useEffect(() => {
		if (activeTab === 'claims' && !clearingFiltersRef.current) {
			const sourceParam = filterSource === 'Any' ? undefined : filterSource;
			const licenseParam = (filterSource === 'License' && filterLicense !== 'All') ? filterLicense : undefined;
			loadClaims(undefined, undefined, filterDate || undefined, sourceParam, searchQuery || undefined, licenseParam).finally(() => {
				setIsTabTransitioning(false);
			});
		}
	}, [activeTab, loadClaims, filterDate, filterSource, filterLicense, searchQuery]);

	// Clear transition state for manual tab (no async loading on mount)
	useEffect(() => {
		if (activeTab === 'manual') {
			setIsTabTransitioning(false);
		}
	}, [activeTab]);

	const handlePrevPage = () => {
		if (!prevCursor) return;
		const sourceParam = filterSource === 'Any' ? undefined : filterSource;
		const licenseParam = (filterSource === 'License' && filterLicense !== 'All') ? filterLicense : undefined;
		loadClaims(prevCursor, 'prev', filterDate || undefined, sourceParam, searchQuery || undefined, licenseParam);
		setPageNumber(prev => Math.max(1, prev - 1));
	};

	const handleNextPage = () => {
		if (!nextCursor) return;
		const sourceParam = filterSource === 'Any' ? undefined : filterSource;
		const licenseParam = (filterSource === 'License' && filterLicense !== 'All') ? filterLicense : undefined;
		loadClaims(nextCursor, 'next', filterDate || undefined, sourceParam, searchQuery || undefined, licenseParam);
		setPageNumber(prev => prev + 1);
	};

	// Licenses pagination handlers
	const handlePrevLicensesPage = () => {
		if (!prevLicensesCursor) return;
		loadLicenses(debouncedLicensesSearch || undefined, prevLicensesCursor, 'prev', sortOrder);
		setLicensesPageNumber(prev => Math.max(1, prev - 1));
	};

	const handleNextLicensesPage = () => {
		if (!nextLicensesCursor) return;
		loadLicenses(debouncedLicensesSearch || undefined, nextLicensesCursor, 'next', sortOrder);
		setLicensesPageNumber(prev => prev + 1);
	};

	// Debounced date filter handler
	const handleDateChange = (newDate: string) => {
		setFilterDate(newDate);
		setIsDebouncing(true);
		
		// Clear existing timer
		if (debounceTimerRef.current) {
			clearTimeout(debounceTimerRef.current);
		}
		
		// Set new timer
		debounceTimerRef.current = setTimeout(() => {
			setPageNumber(1);
			setInitialTotal(null);
			const sourceParam = filterSource === 'Any' ? undefined : filterSource;
			const licenseParam = (filterSource === 'License' && filterLicense !== 'All') ? filterLicense : undefined;
			loadClaims(undefined, undefined, newDate || undefined, sourceParam, searchQuery || undefined, licenseParam);
			setIsDebouncing(false);
		}, 500);
	};

	// Debounced search handler
	const handleSearchChange = (newSearch: string) => {
		setSearchQuery(newSearch);
		setIsDebouncing(true);
		
		// Clear existing timer
		if (searchDebounceTimerRef.current) {
			clearTimeout(searchDebounceTimerRef.current);
		}
		
		// Set new timer
		searchDebounceTimerRef.current = setTimeout(() => {
			setPageNumber(1);
			setInitialTotal(null);
			const sourceParam = filterSource === 'Any' ? undefined : filterSource;
			const licenseParam = (filterSource === 'License' && filterLicense !== 'All') ? filterLicense : undefined;
			loadClaims(undefined, undefined, filterDate || undefined, sourceParam, newSearch || undefined, licenseParam);
			setIsDebouncing(false);
		}, 500);
	};

	// Cleanup debounce timer on unmount
	useEffect(() => {
		return () => {
			if (debounceTimerRef.current) {
				clearTimeout(debounceTimerRef.current);
			}
			if (searchDebounceTimerRef.current) {
				clearTimeout(searchDebounceTimerRef.current);
			}
			if (manualSearchDebounceRef.current) {
				clearTimeout(manualSearchDebounceRef.current);
			}
			setIsDebouncing(false);
		};
	}, []);

	// Manual Release search handler
	const handleManualSearch = async (query: string) => {
		if (!query.trim()) {
			setManualSearchResults([]);
			setShowManualDropdown(false);
			return;
		}

		setLoadingManualSearch(true);
		try {
			const response = await fetch(`/api/search/claims?search=${encodeURIComponent(query)}`);
			if (response.ok) {
				const data = await response.json();
				setManualSearchResults(data.data || []);
				setShowManualDropdown(true);
			} else {
				setManualSearchResults([]);
			}
		} catch (error) {
			console.error('Manual search error:', error);
			setManualSearchResults([]);
		} finally {
			setLoadingManualSearch(false);
		}
	};

	const handleManualSearchChange = (value: string) => {
		setManualSearchQuery(value);
		
		if (manualSearchDebounceRef.current) {
			clearTimeout(manualSearchDebounceRef.current);
		}

		manualSearchDebounceRef.current = setTimeout(() => {
			handleManualSearch(value);
		}, 300);
	};

	// Close dropdown when clicking outside
	useEffect(() => {
		const handleClickOutside = (event: MouseEvent) => {
			if (manualDropdownRef.current && !manualDropdownRef.current.contains(event.target as Node)) {
				setShowManualDropdown(false);
			}
		};

		document.addEventListener('mousedown', handleClickOutside);
		return () => document.removeEventListener('mousedown', handleClickOutside);
	}, []);

	const truncateText = (text: string, maxLength: number) => {
		if (!text) return '—';
		if (text.length <= maxLength) return text;
		return text.substring(0, maxLength) + '...';
	};

	const renderCountText = () => {
		if (loadingClaims || isDebouncing) return 'Loading…';
		const rows = Array.isArray(claims) ? claims : [];
		if (initialTotal != null) {
			const PAGE_SIZE = 10;
			const startIdx = (pageNumber - 1) * PAGE_SIZE + 1;
			const endIdx = Math.min(startIdx + Math.max(rows.length, 1) - 1, initialTotal);
			const suffix = initialTotal === 1 ? 'released claim' : 'released claims';
			return `Showing ${startIdx}-${endIdx} of ${initialTotal} ${suffix}`;
		}
		if (totalStr) {
			const matches = totalStr.match(/\d+/g);
			const lastNum = matches && matches.length > 0 ? parseInt(matches[matches.length - 1], 10) : NaN;
			const suffix = lastNum === 1 ? 'released claim' : 'released claims';
			return `Showing ${totalStr.replace('/', ' of ')} ${suffix}`;
		}
		return `${rows.length} result${rows.length !== 1 ? 's' : ''}`;
	};

	const renderLicensesCountText = () => {
		if (loadingLicenses) return 'Loading…';
		const rows = Array.isArray(licenses) ? licenses : [];
		if (licensesInitialTotal != null) {
			const PAGE_SIZE = 10;
			const startIdx = (licensesPageNumber - 1) * PAGE_SIZE + 1;
			const endIdx = Math.min(startIdx + Math.max(rows.length, 1) - 1, licensesInitialTotal);
			const suffix = licensesInitialTotal === 1 ? 'license' : 'licenses';
			return `Showing ${startIdx}-${endIdx} of ${licensesInitialTotal} ${suffix}`;
		}
		if (licensesTotalStr) {
			const matches = licensesTotalStr.match(/\d+/g);
			const lastNum = matches && matches.length > 0 ? parseInt(matches[matches.length - 1], 10) : NaN;
			const suffix = lastNum === 1 ? 'license' : 'licenses';
			return `Showing ${licensesTotalStr.replace('/', ' of ')} ${suffix}`;
		}
		const suffix = rows.length === 1 ? 'license' : 'licenses';
		return `${rows.length} ${suffix}`;
	};

	const Pagination = () => (
		<div className="flex items-center gap-1 text-xs">
			<button 
				onClick={handlePrevPage} 
				disabled={!prevCursor || loadingClaims} 
				className="h-7 w-7 inline-flex items-center justify-center rounded-md border border-slate-300 bg-white/70 text-slate-600 hover:bg-white disabled:opacity-40 disabled:hover:bg-white dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300 dark:hover:bg-slate-700/60"
			>
				<span className="sr-only">Previous</span>
				<svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
					<path d="M12 5l-5 5 5 5"/>
				</svg>
			</button>
			<button 
				onClick={handleNextPage} 
				disabled={!nextCursor || loadingClaims} 
				className="h-7 w-7 inline-flex items-center justify-center rounded-md border border-slate-300 bg-white/70 text-slate-600 hover:bg-white disabled:opacity-40 disabled:hover:bg-white dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300 dark:hover:bg-slate-700/60"
			>
				<span className="sr-only">Next</span>
				<svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
					<path d="M8 5l5 5-5 5"/>
				</svg>
			</button>
		</div>
	);

	const LicensesPagination = () => (
		<div className="flex items-center gap-1 text-xs">
			<button 
				onClick={handlePrevLicensesPage} 
				disabled={!prevLicensesCursor || loadingLicenses} 
				className="h-7 w-7 inline-flex items-center justify-center rounded-md border border-slate-300 bg-white/70 text-slate-600 hover:bg-white disabled:opacity-40 disabled:hover:bg-white dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300 dark:hover:bg-slate-700/60"
			>
				<span className="sr-only">Previous</span>
				<svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
					<path d="M12 5l-5 5 5 5"/>
				</svg>
			</button>
			<button 
				onClick={handleNextLicensesPage} 
				disabled={!nextLicensesCursor || loadingLicenses} 
				className="h-7 w-7 inline-flex items-center justify-center rounded-md border border-slate-300 bg-white/70 text-slate-600 hover:bg-white disabled:opacity-40 disabled:hover:bg-white dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300 dark:hover:bg-slate-700/60"
			>
				<span className="sr-only">Next</span>
				<svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
					<path d="M8 5l5 5-5 5"/>
				</svg>
			</button>
		</div>
	);

	// License Filter Dropdown Component
	function LicenseFilterDropdown({ valueId, valueName, onChange }: { valueId: string; valueName: string | null; onChange: (id: string, name: string | null) => void }) {
		const [open, setOpen] = useState(false);
		const [filter, setFilter] = useState('');
		const [debouncedFilter, setDebouncedFilter] = useState('');
		const [searchResults, setSearchResults] = useState<License[]>([]);
		const [searching, setSearching] = useState(false);
		const rootRef = useRef<HTMLDivElement | null>(null);
		const searchInputRef = useRef<HTMLInputElement | null>(null);

		// Debounce filter
		useEffect(() => {
			const handle = setTimeout(() => setDebouncedFilter(filter.trim()), 350);
			return () => clearTimeout(handle);
		}, [filter]);

		// Search for licenses
		useEffect(() => {
			const searchLicenses = async () => {
				setSearching(true);
				try {
					const res = await getLicenses(debouncedFilter || undefined);
					if (res.ok && res.data) {
						const licenseList = Array.isArray(res.data) ? res.data : res.data.data || [];
						setSearchResults(licenseList);
					} else {
						setSearchResults([]);
					}
				} catch (e) {
					console.error('Failed to search licenses:', e);
					setSearchResults([]);
				} finally {
					setSearching(false);
				}
			};

			searchLicenses();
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

		const currentLabel = valueId === 'All' ? 'All Licenses' : (valueName || 'Select License');

		return (
			<div ref={rootRef} className="relative text-sm min-w-[220px]">
				<button
					type="button"
					onClick={() => setOpen(o => !o)}
					className="w-full flex items-center justify-between text-left rounded-lg border border-slate-300 bg-white/70 px-3 pr-7 py-2 text-sm text-slate-700 shadow-inner backdrop-blur hover:bg-white/90 focus:outline-none focus:ring-2 focus:ring-indigo-400/40 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200 dark:hover:bg-slate-800"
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
									placeholder="Search licenses..."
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
									onClick={() => { onChange('All', null); setOpen(false); }}
									className={`w-full text-left px-3 py-1.5 hover:bg-indigo-50 dark:hover:bg-slate-700/60 italic text-slate-500 dark:text-slate-400 ${valueId === 'All' ? 'bg-indigo-100/70 dark:bg-slate-700/40 font-medium' : ''}`}
								>
									All Licenses
								</button>
							</li>
							{searchResults.map(license => (
								<li key={license.id}>
									<button
										onClick={() => { onChange(license.id, license.name); setOpen(false); }}
										className={`w-full text-left px-3 py-1.5 hover:bg-indigo-50 dark:hover:bg-slate-700/60 ${license.id === valueId ? 'bg-indigo-100/70 dark:bg-slate-700/40 font-medium' : ''}`}
										title={license.name}
									>
										{license.name}
									</button>
								</li>
							))}
						</ul>
					</div>
				)}
			</div>
		);
	}

	const formatDate = (dateStr: string) => {
		if (!dateStr) return '—';
		try {
			const date = new Date(dateStr);
			return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
		} catch {
			return dateStr;
		}
	};

	const handleReclaimClick = (claim: ReleasedClaim) => {
		setClaimToReclaim(claim);
		setReclaimDialogOpen(true);
	};

	const handleReclaimConfirm = async () => {
		if (!claimToReclaim) return;
		
		const claimId = claimToReclaim.claim_id;
		setReclaimingIds(prev => new Set(prev).add(claimId));
		setReclaimDialogOpen(false);
		
		try {
			const csrf = getCookie('csrf');
			const res = await fetch(`/api/released-claims/reclaim/${claimId}`, {
				method: 'POST',
				credentials: 'include',
				headers: {
					'Content-Type': 'application/json',
					...(csrf ? { 'X-CSRF-Token': csrf } : {}),
				},
			});
			
			if (res.ok) {
				// Reload the current page
				const sourceParam = filterSource === 'Any' ? undefined : filterSource;
				const licenseParam = (filterSource === 'License' && filterLicense !== 'All') ? filterLicense : undefined;
				loadClaims(undefined, undefined, filterDate || undefined, sourceParam, searchQuery || undefined, licenseParam);
			} else {
				console.error('Failed to reclaim');
			}
		} catch (error) {
			console.error('Reclaim error:', error);
		} finally {
			setReclaimingIds(prev => {
				const next = new Set(prev);
				next.delete(claimId);
				return next;
			});
			setClaimToReclaim(null);
		}
	};

	const handleReclaimCancel = () => {
		setReclaimDialogOpen(false);
		setClaimToReclaim(null);
	};

	const handleReleaseClick = (claim: ReleasedClaim) => {
		setClaimToReleaseConfirm(claim);
		setReleaseDialogOpen(true);
	};

	const handleReleaseConfirm = async () => {
		if (!claimToReleaseConfirm) return;
		
		const claimId = claimToReleaseConfirm.claim_id;
		setReleasingClaim(true);
		setReleaseDialogOpen(false);
		
		try {
			const csrf = getCookie('csrf');
			const res = await fetch(`/api/released-claims/release/${claimId}`, {
				method: 'POST',
				credentials: 'include',
				headers: {
					'Content-Type': 'application/json',
					...(csrf ? { 'X-CSRF-Token': csrf } : {}),
				},
			});
			
			if (res.ok) {
				// Reload the current page
				const sourceParam = filterSource === 'Any' ? undefined : filterSource;
				const licenseParam = (filterSource === 'License' && filterLicense !== 'All') ? filterLicense : undefined;
				loadClaims(undefined, undefined, filterDate || undefined, sourceParam, searchQuery || undefined, licenseParam);
			} else {
				console.error('Failed to release claim');
			}
		} catch (error) {
			console.error('Release error:', error);
		} finally {
			setReleasingClaim(false);
			setClaimToReleaseConfirm(null);
		}
	};

	const handleReleaseCancel = () => {
		setReleaseDialogOpen(false);
		setClaimToReleaseConfirm(null);
	};

	const handleManualReleaseConfirm = async () => {
		if (!claimToRelease) return;
		
		setReleasingManual(true);
		
		try {
			const csrf = getCookie('csrf');
			const res = await createManualRelease(
				claimToRelease.claim_id,
				claimToRelease.organization,
				csrf || undefined
			);
			
			if (res.ok) {
				// Success - close dialog and reset search
				setManualReleaseDialogOpen(false);
				setClaimToRelease(null);
				setManualSearchQuery('');
				setManualSearchResults([]);
				console.log('Manual release successful');
			} else {
				console.error('Failed to create manual release');
			}
		} catch (error) {
			console.error('Manual release error:', error);
		} finally {
			setReleasingManual(false);
		}
	};

	// Handle license revoke
	const handleRevokeClick = (license: License) => {
		setLicenseToRevoke(license);
		setRevokeLicenseDialogOpen(true);
	};

	const handleRevokeCancel = () => {
		setRevokeLicenseDialogOpen(false);
		setLicenseToRevoke(null);
	};

	const handleRevokeConfirm = async () => {
		if (!licenseToRevoke) return;
		
		setRevokingLicense(true);
		try {
			const response = await deleteLicense(licenseToRevoke.id);
			if (response.ok) {
				// Refresh the licenses list
				await loadLicenses();
				setRevokeLicenseDialogOpen(false);
				setLicenseToRevoke(null);
			} else {
				console.error('Failed to revoke license');
				// You might want to show an error toast here
			}
		} catch (error) {
			console.error('Error revoking license:', error);
		} finally {
			setRevokingLicense(false);
		}
	};

	// Handle license details view
	const handleLicenseNameClick = async (licenseId: string) => {
		setLicenseDetailsDialogOpen(true);
		setLoadingLicenseDetails(true);
		setLicenseDetails(null);
		
		try {
			const response = await getLicense(licenseId);
			if (response.ok && response.data) {
				setLicenseDetails(response.data);
			} else {
				console.error('Failed to load license details');
			}
		} catch (error) {
			console.error('Error loading license details:', error);
		} finally {
			setLoadingLicenseDetails(false);
		}
	};

	const handleCloseLicenseDetails = () => {
		setLicenseDetailsDialogOpen(false);
		setLicenseDetails(null);
	};

	const handleCreateLicense = async () => {
		// Validate required fields
		if (!licenseName.trim() || !channelId.trim() || !startDate || !selectedOrganization) {
			console.error('Missing required fields');
			return;
		}

		setCreatingLicense(true);

		try {
			// Determine scope value based on selection
			let scopeValue: string;
			if (licenseScope === 'all') {
				scopeValue = 'All';
			} else if (licenseScope === 'single') {
				scopeValue = '1';
			} else if (licenseScope === 'limited') {
				scopeValue = limitedClaimsCount;
			} else {
				scopeValue = 'All'; // fallback
			}

			// Validate and extract channel ID
			const extractedChannelId = extractChannelId(channelId);
			if (!extractedChannelId) {
				setChannelIdError('Invalid YouTube channel ID. Must start with UC and be 24 characters long.');
				return;
			}

			// Build payload
			const payload: any = {
				name: licenseName,
				type: 'Channel',
				value: extractedChannelId,
				start_date: startDate,
				scope: scopeValue,
				organization: selectedOrganization
			};

			// Only include end_date if it's set
			if (endDate) {
				payload.end_date = endDate;
			}

			const res = await createLicense(payload);

			if (res.ok) {
				// Success - close dialog and reset form
				setIsDialogOpen(false);
				setLicenseName('');
				setChannelId('');
				setChannelIdError('');
				setStartDate(new Date().toISOString().split('T')[0]);
				setEndDate('');
				setLicenseScope('all');
				setLimitedClaimsCount('2');
				setSelectedOrganization('');
				console.log('License created successfully:', res.data);
				// Refresh the licenses list
				await loadLicenses();
			} else {
				console.error('Failed to create license');
				// TODO: Show error message to user
			}
		} catch (error) {
			console.error('Create license error:', error);
			// TODO: Show error message to user
		} finally {
			setCreatingLicense(false);
		}
	};

	return (
		<div className="space-y-6">
			{/* Header */}
			<div className="flex items-center gap-3">
				<div className="h-10 w-10 rounded-xl bg-indigo-100 text-indigo-600 ring-1 ring-indigo-200 grid place-items-center dark:bg-indigo-600/20 dark:text-indigo-300 dark:ring-indigo-500/30">
					<Shield className="h-5 w-5" />
				</div>
				<div>
					<h1 className="text-xl font-semibold text-slate-800 dark:text-slate-100">Licensing & Claims</h1>
					<p className="text-xs text-slate-500 dark:text-slate-400">
						Manage content licenses, claims, and manual releases across your channels
					</p>
				</div>
			</div>

			{/* Tabs */}
			<div className="border-b border-slate-200 dark:border-slate-800">
				<div className="flex gap-1">
					{tabs.map(tab => (
						<button
							key={tab.id}
							onClick={() => {
								if (activeTab !== tab.id) {
									setIsTabTransitioning(true);
									setActiveTab(tab.id);
								}
							}}
							className={`px-6 py-3 text-sm font-medium transition-colors relative ${
								activeTab === tab.id
									? 'text-indigo-600 dark:text-indigo-400'
									: 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
							}`}
						>
							{tab.label}
							{activeTab === tab.id && (
								<div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-600 dark:bg-indigo-400" />
							)}
						</button>
					))}
				</div>
			</div>

			{/* Active Licenses Tab Content */}
			{activeTab === 'active' && (
				<>
				{isTabTransitioning ? (
					<div className="flex items-center justify-center py-24">
						<Loader2 className="h-8 w-8 animate-spin text-indigo-600 dark:text-indigo-400" />
					</div>
				) : (
					<>
			{/* Search bar and New License button */}
			<div className="flex items-center justify-between gap-3">
				<div className="flex items-center gap-2">
					<div className="relative">
						<svg className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
						<input
							value={licensesSearch}
							onChange={(e) => setLicensesSearch(e.target.value)}
							placeholder="Search licenses…"
							className="w-80 rounded-lg bg-white border border-slate-300 pl-9 pr-3 py-2 text-sm text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200 dark:placeholder-slate-500"
						/>
					</div>
					<button
						onClick={() => {
							const params = new URLSearchParams();
							if (debouncedLicensesSearch) params.append('search', debouncedLicensesSearch);
							params.append('method', sortOrder);
							const url = `/api/download/licenses${params.toString() ? `?${params.toString()}` : ''}`;
							window.location.href = url;
						}}
						className="w-auto px-3 py-2 rounded-lg border border-indigo-300 bg-indigo-600/10 hover:bg-indigo-600/20 text-indigo-700 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-400/40 dark:border-indigo-500/30 dark:bg-indigo-600/20 dark:hover:bg-indigo-600/30 dark:text-indigo-400 whitespace-nowrap flex items-center justify-center gap-1.5"
						title="Download CSV"
					>
						<svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
							<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
							<polyline points="7 10 12 15 17 10"/>
							<line x1="12" y1="15" x2="12" y2="3"/>
						</svg>
						<span>Download CSV</span>
					</button>
				</div>
				<button
							type="button"
							onClick={() => setIsDialogOpen(true)}
							className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium px-4 py-2 shadow focus:outline-none focus:ring-2 focus:ring-indigo-400/40 dark:bg-indigo-500 dark:hover:bg-indigo-600"
						>
							<svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
							<span>New License</span>
						</button>
					</div>

					{/* Licenses Table */}
					<div className="rounded-2xl border bg-white/70 backdrop-blur shadow-xl border-slate-200 dark:border-slate-800 dark:bg-slate-950/70">
						<div className="flex items-center justify-between px-4 py-2 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
							<span>{renderLicensesCountText()}</span>
							{!loadingLicenses && licenses && licenses.length > 0 && <LicensesPagination />}
						</div>
						{loadingLicenses ? (
							<div className="flex items-center justify-center py-12">
								<Loader2 className="h-6 w-6 animate-spin text-indigo-600 dark:text-indigo-400" />
							</div>
						) : licensesError ? (
							<div className="flex items-center justify-center py-12 text-red-600 dark:text-red-400">
								{licensesError}
							</div>
						) : licenses.length === 0 ? (
							<div className="p-12 text-center">
								<Shield className="h-12 w-12 mx-auto mb-4 opacity-50 text-slate-400" />
								<p className="text-lg font-medium text-slate-700 dark:text-slate-300">No Licenses Found</p>
								<p className="text-sm mt-2 text-slate-500 dark:text-slate-400">There are no licenses to display</p>
							</div>
						) : (
						<div className="overflow-x-auto">
							<table className="w-full text-sm">
								<thead className="bg-slate-50/80 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800">
									<tr>
										<th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300">
											<button
												onClick={() => {
													setSortOrder(sortOrder === 'desc' ? 'asc' : 'desc');
													setLicensesPageNumber(1);
													setLicensesInitialTotal(null);
												}}
												className="flex items-center gap-1 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
											>
												CREATED AT
												{sortOrder === 'desc' ? (
													<svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
														<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
													</svg>
												) : (
													<svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
														<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
													</svg>
												)}
											</button>
										</th>
										<th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300">NAME</th>
										<th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300">TYPE</th>
										<th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300">TERM</th>
										<th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300">SCOPE</th>
										<th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300">USAGE RELEASES</th>
										<th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300"></th>
									</tr>
								</thead>
								<tbody className="divide-y divide-slate-200 dark:divide-slate-800">
									{memoizedLicenses.map((license) => (
										<tr key={license.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/30 transition-colors">
											<td className="px-4 py-3">
												<div className="text-slate-700 dark:text-slate-300">
													{license.created_at ? formatDate(license.created_at) : 'N/A'}
												</div>
											</td>
											<td className="px-4 py-3">
												<div className="flex flex-col gap-0.5">
													<button
														onClick={() => handleLicenseNameClick(license.id)}
														className="text-slate-800 dark:text-slate-200 font-medium hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors text-left"
													>
														{license.name}
													</button>
													{license.organizations?.name && (
														<span className="text-xs text-slate-500 dark:text-slate-400">
															{license.organizations.name}
														</span>
													)}
												</div>
											</td>
											<td className="px-4 py-3">
												<div className="flex flex-col gap-1 items-start">
													<span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium w-auto ${
														license.type.toUpperCase() === 'CHANNEL' 
															? 'bg-red-100 text-red-700 dark:bg-red-600/20 dark:text-red-300'
															: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-600/20 dark:text-yellow-300'
													}`}>
														{license.type.toUpperCase() === 'CHANNEL' && (
															<svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor">
																<path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
															</svg>
														)}
														{license.type === 'CREATOR KEY' && (
															<svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
																<path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/>
															</svg>
														)}
														<span>{license.type.toUpperCase() === 'CHANNEL' ? 'Channel' : license.type === 'CREATOR KEY' ? 'Creator Key' : license.type}</span>
													</span>
													<div className="font-mono text-xs">
														{license.type.toUpperCase() === 'CHANNEL' ? (
															<a
																href={`https://www.youtube.com/channel/${license.value}`}
																target="_blank"
																rel="noopener noreferrer"
																className="text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
															>
																{license.value}
															</a>
														) : (
															<span className="text-slate-600 dark:text-slate-400">{license.value}</span>
														)}
													</div>
												</div>
											</td>
											<td className="px-4 py-3">
												<div className="flex flex-col gap-0.5">
													<div className="flex items-center gap-1.5 text-xs">
														<span className="text-slate-500 dark:text-slate-500">Start:</span>
														<span className="text-slate-700 dark:text-slate-300">{license.start_date}</span>
													</div>
													<div className="flex items-center gap-1.5 text-xs">
														<span className="text-slate-500 dark:text-slate-500">End:</span>
														<span className={`font-medium ${
															!license.end_date 
																? 'text-emerald-600 dark:text-emerald-400' 
																: 'text-slate-700 dark:text-slate-300'
														}`}>
															{license.end_date || 'Perpetual'}
														</span>
													</div>
												</div>
											</td>
											<td className="px-4 py-3">
												<span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium ${
													license.scope === 'All'
														? 'bg-blue-100 text-blue-700 dark:bg-blue-600/20 dark:text-blue-300'
														: 'bg-slate-100 text-slate-700 dark:bg-slate-600/20 dark:text-slate-300'
												}`}>
													{license.scope === 'All' ? 'All Claims' : license.scope === '1' ? 'Single Claim' : `Limited Claims: ${license.scope}`}
												</span>
											</td>
											<td className="px-4 py-3">
												<div className="flex items-center gap-2">
													{loadingUsageCounts ? (
														<Loader2 className="h-3.5 w-3.5 animate-spin text-slate-400" />
													) : (
														<button
															onClick={() => {
																setActiveTab('claims');
																setFilterSource('License');
																setFilterLicense(license.id);
																setLicenseFilterName(license.name);
																setPageNumber(1);
																setInitialTotal(null);
															}}
															className="text-slate-700 dark:text-slate-300 font-medium hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
														>
															{usageReleaseCounts[license.id] ?? 0}
														</button>
													)}
												</div>
											</td>
											<td className="px-4 py-3">
												{(license as any).deleting ? (
													<div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-900/20 text-slate-600 dark:text-slate-400 text-sm font-medium">
														<Loader2 className="h-3.5 w-3.5 animate-spin" />
														<span>Revoking</span>
														<div className="relative group">
															<Info className="h-3.5 w-3.5 cursor-help" />
															<div className="absolute bottom-full right-0 mb-2 px-3 py-2 bg-slate-900 dark:bg-slate-700 text-white text-xs rounded-lg whitespace-nowrap opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-opacity pointer-events-none z-50">
																Deleting the license and activating previously released claims.
																<div className="absolute top-full right-3 -mt-1 border-4 border-transparent border-t-slate-900 dark:border-t-slate-700"></div>
															</div>
														</div>
													</div>
												) : (
													<button 
														onClick={() => handleRevokeClick(license)}
														className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 dark:bg-red-900/20 dark:hover:bg-red-900/30 text-red-600 dark:text-red-400 text-sm font-medium transition-colors"
													>
														<svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
															<path d="M3 6h18"/>
															<path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/>
															<path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>
														</svg>
														Revoke
													</button>
												)}
											</td>
										</tr>
									))}
								</tbody>
							</table>
						</div>
						)}
						
						{/* Bottom pagination */}
						{!loadingLicenses && !licensesError && licenses && licenses.length > 0 && (
							<div className="flex items-center justify-between px-4 py-2 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
								<span>{renderLicensesCountText()}</span>
								<LicensesPagination />
							</div>
						)}
					</div>
					</>
				)}
				</>
			)}

			{/* Released Claims Tab */}
			{activeTab === 'claims' && (
				<>
				{isTabTransitioning ? (
				<div className="flex items-center justify-center py-24">
					<Loader2 className="h-8 w-8 animate-spin text-indigo-600 dark:text-indigo-400" />
				</div>
			) : (
				<>
				{/* Filters */}
				<div className="flex items-start gap-3">
					<div className="flex-1 max-w-2xl">
						<label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
							<div className="flex items-center gap-1.5">
								<svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
									<circle cx="11" cy="11" r="8"/>
									<path d="m21 21-4.35-4.35"/>
								</svg>
								<span>Search</span>
							</div>
						</label>
						<input
							type="text"
							value={searchQuery}
							onChange={(e) => handleSearchChange(e.target.value)}
							className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white/70 hover:bg-white text-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400/40 dark:border-slate-700 dark:bg-slate-800/60 dark:hover:bg-slate-800 dark:text-slate-200"
							placeholder="Search by claim ID, video ID, channel ID, or asset ID..."
						/>
						{(filterDate || searchQuery || filterSource !== 'Any') && (
							<button
								onClick={() => {
									// Set flag to prevent useEffect from triggering during clear
									clearingFiltersRef.current = true;
									
									// Clear all debounce timers to prevent multiple loads
									if (debounceTimerRef.current) {
										clearTimeout(debounceTimerRef.current);
										debounceTimerRef.current = null;
									}
									if (searchDebounceTimerRef.current) {
										clearTimeout(searchDebounceTimerRef.current);
										searchDebounceTimerRef.current = null;
									}
									
									// Reset all filter states
									setFilterDate('');
									setFilterSource('Any');
									setFilterLicense('All');
									setLicenseFilterName(null);
									setSearchQuery('');
									setPageNumber(1);
									setInitialTotal(null);
									setIsDebouncing(false);
									
									// Load claims with default parameters (no filters)
									loadClaims(undefined, undefined, undefined, undefined, undefined, undefined).finally(() => {
										// Reset flag after load completes
										clearingFiltersRef.current = false;
									});
								}}
								className="mt-2 text-xs text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300 flex items-center gap-1"
							>
								<X className="h-3 w-3" />
								Clear Filters
							</button>
						)}
					</div>
					<div className="w-auto">
						<label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
							<div className="flex items-center gap-1.5">
								<Calendar className="h-3.5 w-3.5" />
								<span>Filter by Date Released</span>
							</div>
						</label>
						<input
							type="date"
							value={filterDate}
							onChange={(e) => handleDateChange(e.target.value)}
							max={new Date().toISOString().split('T')[0]}
							className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white/70 hover:bg-white text-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400/40 dark:border-slate-700 dark:bg-slate-800/60 dark:hover:bg-slate-800 dark:text-slate-200 [&::-webkit-calendar-picker-indicator]:cursor-pointer"
							placeholder="Select date"
						/>
					</div>
					<div className="w-auto">
						<label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
							<div className="flex items-center gap-1.5">
								<Filter className="h-3.5 w-3.5" />
								<span>Filter by Type</span>
							</div>
						</label>
						<select
							value={filterSource}
							onChange={(e) => {
								const newSource = e.target.value;
								setFilterSource(newSource);
								setPageNumber(1);
								setInitialTotal(null);
								// Reset license filter when source changes away from License
								if (newSource !== 'License') {
									setFilterLicense('All');
									setLicenseFilterName(null);
								}
							}}
							className="w-32 h-[38px] px-3 py-2 rounded-lg border border-slate-300 bg-white/70 hover:bg-white text-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400/40 dark:border-slate-700 dark:bg-slate-800/60 dark:hover:bg-slate-800 dark:text-slate-200 cursor-pointer"
						>
							<option value="Any">Any</option>
							<option value="Manual">Manual</option>
							<option value="License">License</option>
						</select>
					</div>
					{filterSource === 'License' && (
						<div className="w-auto">
							<label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
								<div className="flex items-center gap-1.5">
									<Shield className="h-3.5 w-3.5" />
									<span>Filter by License</span>
								</div>
							</label>
							<LicenseFilterDropdown
								valueId={filterLicense}
								valueName={licenseFilterName}
								onChange={(id, name) => {
									setFilterLicense(id);
									setLicenseFilterName(name);
									setPageNumber(1);
									setInitialTotal(null);
								}}
							/>
						</div>
					)}
					<div className="w-auto">
						<label className="block text-xs font-medium text-transparent mb-2">
							<div className="flex items-center gap-1.5">
								<svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
									<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
									<polyline points="7 10 12 15 17 10"/>
									<line x1="12" y1="15" x2="12" y2="3"/>
								</svg>
								<span>Actions</span>
							</div>
						</label>
						<button
							onClick={() => {
								const params = new URLSearchParams();
								if (searchQuery) params.append('search', searchQuery);
								if (filterSource !== 'Any') params.append('source', filterSource);
								if (filterDate) params.append('date', filterDate);
								const url = `/api/download/released-claims${params.toString() ? `?${params.toString()}` : ''}`;
								window.location.href = url;
							}}
							className="w-auto px-3 py-2 rounded-lg border border-indigo-300 bg-indigo-600/10 hover:bg-indigo-600/20 text-indigo-700 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-400/40 dark:border-indigo-500/30 dark:bg-indigo-600/20 dark:hover:bg-indigo-600/30 dark:text-indigo-400 whitespace-nowrap flex items-center justify-center gap-1.5"
							title="Download CSV"
						>
							<svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
								<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
								<polyline points="7 10 12 15 17 10"/>
								<line x1="12" y1="15" x2="12" y2="3"/>
							</svg>
							<span>Download CSV</span>
						</button>
					</div>
				</div>				<div className="rounded-2xl border bg-white/70 backdrop-blur shadow-xl border-slate-200 dark:border-slate-800 dark:bg-slate-950/70">
					{/* Top summary + pagination */}
					<div className="flex items-center justify-between px-4 py-2 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
						<span>{renderCountText()}</span>
						{!loadingClaims && !isDebouncing && claims && claims.length > 0 && <Pagination />}
					</div>
					
					<div className="overflow-x-auto">
						{(loadingClaims || isDebouncing) ? (
							<div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
								<Loader2 className="h-6 w-6 animate-spin mx-auto mb-2 text-indigo-600 dark:text-indigo-400" />
								Loading claims…
							</div>
						) : claimsError ? (
							<div className="p-8 text-center text-red-500 text-sm">{claimsError}</div>
						) : claims.length === 0 ? (
							<div className="p-12 text-center">
								<Shield className="h-12 w-12 mx-auto mb-4 opacity-50 text-slate-400" />
								<p className="text-lg font-medium text-slate-700 dark:text-slate-300">No Claims Found</p>
								<p className="text-sm mt-2 text-slate-500 dark:text-slate-400">There are no released claims to display</p>
							</div>
						) : (
							<table className="w-full text-sm">
								<thead className="bg-slate-50/80 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800">
									<tr>
										<th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300">DATE</th>
										<th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300">CLAIM</th>
										<th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300">VIDEO</th>
										<th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300">CHANNEL</th>
										<th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300">TYPE</th>
										<th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300">STATUS</th>
										<th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300">ACTIONS</th>
									</tr>
								</thead>
								<tbody className="divide-y divide-slate-200 dark:divide-slate-800">
									{claims.map((claim) => (
										<tr key={claim.claim_id} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/30 transition-colors">
											<td className="px-4 py-3">
												<div className="flex flex-col gap-1">
													<div className="text-xs text-slate-500 dark:text-slate-500">
														<span className="font-medium text-slate-600 dark:text-slate-400">Released: </span>
														<span className="text-slate-700 dark:text-slate-300">{formatDate(claim.created_at)}</span>
													</div>
													<div className="text-xs text-slate-500 dark:text-slate-500">
														<span className="font-medium text-slate-600 dark:text-slate-400">Original Claim: </span>
														<span className="text-slate-700 dark:text-slate-300">{formatDate(claim.claim_created_date)}</span>
													</div>
												</div>
											</td>
											<td className="px-4 py-3">
												<div className="flex flex-col gap-1">
													<div className="text-xs text-slate-500 dark:text-slate-500">
														<span className="font-medium text-slate-600 dark:text-slate-400">Claim ID: </span>
														<span className="text-slate-700 dark:text-slate-300 font-mono">{claim.claim_id || '—'}</span>
													</div>
													<div className="text-xs text-slate-500 dark:text-slate-500">
														<span className="font-medium text-slate-600 dark:text-slate-400">Asset ID: </span>
														<span className="text-slate-700 dark:text-slate-300 font-mono">{claim.asset_id || '—'}</span>
													</div>
												</div>
											</td>
										<td className="px-4 py-3">
											<div className="flex flex-col gap-1">
												{claim.video_id ? (
													<a
														href={`https://www.youtube.com/watch?v=${claim.video_id}`}
														target="_blank"
														rel="noopener noreferrer"
														className="text-slate-800 dark:text-slate-200 font-medium hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
													>
														{claim.video_title || '—'}
													</a>
												) : (
													<div className="text-slate-800 dark:text-slate-200 font-medium">
														{claim.video_title || '—'}
													</div>
												)}
												<div className="text-xs text-slate-500 dark:text-slate-500">
													<span className="font-medium text-slate-600 dark:text-slate-400">Video ID: </span>
													<span className="text-slate-700 dark:text-slate-300 font-mono">{claim.video_id || '—'}</span>
												</div>
										</div>
									</td>
									<td className="px-4 py-3">
										<div className="flex flex-col gap-1">
											<a
												href={`https://www.youtube.com/channel/${claim.channel_id}`}
												target="_blank"
												rel="noopener noreferrer"
												className="text-slate-800 dark:text-slate-200 font-medium hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
											>
												{claim.channel_display_name || '[Unknown]'}
											</a>
											<div className="text-xs text-slate-500 dark:text-slate-500 font-mono">
												{claim.channel_id || '—'}
											</div>
										</div>
									</td>
									<td className="px-4 py-3">
											<div className="text-xs">
												{claim.source === 'License' && claim.licenses?.name && claim.license_id 
													? (
														<>
															<span className="text-slate-700 dark:text-slate-300">License: </span>
															<button
																onClick={() => {
																	setActiveTab('active');
																	handleLicenseNameClick(claim.license_id!);
																}}
																className="text-slate-800 dark:text-slate-200 font-medium hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
															>
																{claim.licenses.name}
															</button>
														</>
													)
													: <span className="text-slate-700 dark:text-slate-300">{claim.source || '—'}</span>}
											</div>
										</td>
										<td className="px-4 py-3">
												<span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
													claim.claim_status === 'ACTIVE'
														? 'bg-red-100 text-red-700 dark:bg-red-600/20 dark:text-red-300'
														: claim.claim_status === 'Released'
														? 'bg-green-100 text-green-700 dark:bg-green-600/20 dark:text-green-300'
														: claim.claim_status === 'Potential'
														? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-600/20 dark:text-yellow-300'
														: 'bg-slate-100 text-slate-700 dark:bg-slate-600/20 dark:text-slate-300'
												}`}>
													{claim.claim_status === 'ACTIVE' && (
														<svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
															<circle cx="12" cy="12" r="10"/>
															<line x1="12" y1="8" x2="12" y2="12"/>
															<line x1="12" y1="16" x2="12.01" y2="16"/>
														</svg>
													)}
													{claim.claim_status === 'Released' && (
														<svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
															<polyline points="20 6 9 17 4 12"/>
														</svg>
													)}
													{claim.claim_status === 'Potential' && (
														<svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
															<circle cx="12" cy="12" r="10"/>
															<line x1="12" y1="16" x2="12" y2="12"/>
															<line x1="12" y1="8" x2="12.01" y2="8"/>
														</svg>
													)}
													<span>{claim.claim_status}</span>
												</span>
											</td>
											<td className="px-4 py-3">
												<div className="flex items-center gap-2">
													{claim.claim_status === 'ACTIVE' && claim.manually_reclaimed ? (
														<button 
															onClick={() => handleReleaseClick(claim)}
															disabled={releasingClaim && claimToReleaseConfirm?.claim_id === claim.claim_id}
															className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium shadow focus:outline-none focus:ring-2 focus:ring-indigo-400/40 transition-colors disabled:opacity-50 disabled:cursor-not-allowed dark:bg-indigo-500 dark:hover:bg-indigo-600"
														>
															{releasingClaim && claimToReleaseConfirm?.claim_id === claim.claim_id ? (
																<Loader2 className="h-3 w-3 animate-spin" />
															) : null}
															Release
														</button>
													) : (
														<>
															{claim.claim_status === 'ACTIVE' && (
																<button 
																	onClick={() => handleReleaseClick(claim)}
																	disabled={releasingClaim && claimToReleaseConfirm?.claim_id === claim.claim_id}
																	className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium shadow focus:outline-none focus:ring-2 focus:ring-indigo-400/40 transition-colors disabled:opacity-50 disabled:cursor-not-allowed dark:bg-indigo-500 dark:hover:bg-indigo-600"
																>
																	{releasingClaim && claimToReleaseConfirm?.claim_id === claim.claim_id ? (
																		<Loader2 className="h-3 w-3 animate-spin" />
																	) : null}
																	Release
																</button>
															)}
															{claim.claim_status === 'Potential' && (
																<>
																	<button className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-medium shadow focus:outline-none focus:ring-2 focus:ring-red-400/40 transition-colors dark:bg-red-500 dark:hover:bg-red-600">
																		Confirm
																	</button>
																	<button className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white/70 hover:bg-white text-slate-700 text-xs font-medium shadow-sm focus:outline-none focus:ring-2 focus:ring-slate-400/40 transition-colors dark:border-slate-700 dark:bg-slate-800/60 dark:hover:bg-slate-800 dark:text-slate-200">
																		Ignore
																	</button>
																</>
															)}
															<button 
																onClick={() => handleReclaimClick(claim)}
																disabled={reclaimingIds.has(claim.claim_id)}
																className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-400/40 transition-colors disabled:opacity-50 disabled:cursor-not-allowed dark:bg-indigo-600 dark:hover:bg-indigo-500"
															>
																{reclaimingIds.has(claim.claim_id) ? (
																	<Loader2 className="h-3 w-3 animate-spin" />
																) : null}
																Reclaim
															</button>
														</>
													)}
												</div>
											</td>
										</tr>
									))}
								</tbody>
							</table>
						)}
					</div>

					{/* Bottom pagination */}
					{!loadingClaims && !isDebouncing && claims && claims.length > 0 && (
						<div className="flex items-center justify-between gap-4 px-4 py-2 border-t border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-slate-900/50 text-xs text-slate-500 dark:text-slate-400">
							<span>{renderCountText()}</span>
							<Pagination />
						</div>
					)}
				</div>
				</>
			)}
			</>
		)}

		{/* Manual Release Tab */}
		{activeTab === 'manual' && (
			<>
			{isTabTransitioning ? (
				<div className="flex items-center justify-center py-24">
					<Loader2 className="h-8 w-8 animate-spin text-indigo-600 dark:text-indigo-400" />
				</div>
			) : (
			<div className="space-y-4">
				<div className="rounded-2xl border bg-white/70 backdrop-blur shadow-xl border-slate-200 dark:border-slate-800 dark:bg-slate-950/70 p-12 min-h-[600px]">
					<div className="max-w-2xl mx-auto">
						<div className="text-center mb-8">
							<Shield className="h-10 w-10 mx-auto mb-3 text-indigo-600 dark:text-indigo-400" />
							<h3 className="text-lg font-semibold text-slate-800 dark:text-slate-100">Manual Claim Release</h3>
							<p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
								Search for a claim by video ID, claim ID, asset ID, or channel ID to manually release it
							</p>
						</div>

						<div className="relative" ref={manualDropdownRef}>
							<div className="relative">
								<div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
									<svg className="h-5 w-5 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
										<circle cx="11" cy="11" r="8"/>
										<path d="m21 21-4.35-4.35"/>
									</svg>
								</div>
								<input
									type="text"
									value={manualSearchQuery}
									onChange={(e) => handleManualSearchChange(e.target.value)}
									placeholder="Search by video ID, claim ID, asset ID, or channel ID..."
									className="w-full pl-10 pr-4 py-3 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:placeholder-slate-500"
								/>
								{loadingManualSearch && (
									<div className="absolute inset-y-0 right-0 pr-3 flex items-center">
										<Loader2 className="h-5 w-5 animate-spin text-indigo-600 dark:text-indigo-400" />
									</div>
								)}
							</div>

							{/* Dropdown Results */}
							{showManualDropdown && manualSearchResults.length > 0 && (
								<div className="absolute top-full left-0 right-0 mt-2 rounded-lg border border-slate-300 bg-white shadow-lg z-10 max-h-96 overflow-y-auto dark:border-slate-700 dark:bg-slate-800">
									{manualSearchResults.map((result) => (
										<div
											key={result.claim_id}
											className="p-4 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors border-b border-slate-200 dark:border-slate-700 last:border-b-0 cursor-pointer"
											onClick={() => {
												// Show confirmation dialog
												setClaimToRelease(result);
												setManualReleaseDialogOpen(true);
												setShowManualDropdown(false);
											}}
										>
											<div className="space-y-2">
												<div className="flex items-start justify-between gap-3">
													<div className="flex-1 min-w-0">
														<div className="text-sm font-medium text-slate-800 dark:text-slate-200 mb-1">
															{truncateText(result.video_title, 75)}
														</div>
														<div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
															Video ID: {result.video_id}
														</div>
													</div>
													<Youtube className="h-5 w-5 text-red-600 dark:text-red-400 flex-shrink-0" />
												</div>
												
												<div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
													<div className="flex items-center gap-1.5">
														<svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor">
															<path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
														</svg>
														<span>
															{result.channel_display_name || '[Channel Name Unknown]'}
														</span>
													</div>
													<div className="font-mono text-slate-500 dark:text-slate-500">
														{result.channel_id}
													</div>
												</div>

												<div className="flex items-center gap-2 pt-1">
													<span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-indigo-100 text-indigo-700 dark:bg-indigo-600/20 dark:text-indigo-300">
														<Shield className="h-3 w-3" />
														Claim ID: {result.claim_id}
													</span>
													{result.asset_id && (
														<span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-700 dark:bg-slate-600/20 dark:text-slate-300">
															Asset ID: {result.asset_id}
														</span>
													)}
												</div>
											</div>
										</div>
									))}
								</div>
							)}

							{/* No Results Message */}
							{showManualDropdown && !loadingManualSearch && manualSearchResults.length === 0 && manualSearchQuery.trim() && (
								<div className="absolute top-full left-0 right-0 mt-2 rounded-lg border border-slate-300 bg-white shadow-lg z-10 p-4 text-center dark:border-slate-700 dark:bg-slate-800">
									<p className="text-sm text-slate-500 dark:text-slate-400">No claims found</p>
								</div>
							)}
						</div>
					</div>
				</div>
			</div>
			)}
			</>
		)}

			{/* Create License Dialog */}
			{isDialogOpen && (
				<div style={{ marginTop: "0px" }} className="pt-4 fixed inset-0 bg-black/60 backdrop-blur-sm flex items-start justify-center z-[100] p-4 overflow-y-auto">
			<div className="bg-slate-900 rounded-2xl shadow-2xl border border-slate-700 w-full max-w-md my-4">
				{/* Dialog Header */}
				<div className="flex items-center justify-between px-6 py-4 border-b border-slate-700 bg-slate-900 rounded-t-2xl">
					<div className="flex items-center gap-3">
						<div className="h-8 w-8 rounded-lg bg-indigo-500/20 text-indigo-400 grid place-items-center">
							<Shield className="h-4 w-4" />
						</div>
						<h2 className="text-lg font-semibold text-slate-100">Create License</h2>
					</div>
					<button
						onClick={() => setIsDialogOpen(false)}
						className="text-slate-400 hover:text-slate-200 transition-colors p-1 hover:bg-slate-800 rounded-lg"
					>
						<X className="h-5 w-5" />
					</button>
				</div>						{/* Dialog Body */}
						<div className="px-6 py-5 space-y-5">
					{/* License Name */}
					<div>
				<label className="block text-xs font-medium text-slate-400 mb-2 uppercase tracking-wide">
					License Name <span className="text-red-500">*</span>
				</label>
				<input
					type="text"
					value={licenseName}
					onChange={(e) => setLicenseName(e.target.value)}
					placeholder="e.g. Red Bull Campaign 2024"
					required
					className="w-full px-4 py-2.5 bg-slate-800/50 border border-slate-700 rounded-lg text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 text-sm"
				/>
			</div>					{/* Organization */}
					<div className="relative" ref={organizationDropdownRef}>
						<label className="block text-xs font-medium text-slate-400 mb-2 uppercase tracking-wide">
							Organization <span className="text-red-500">*</span>
						</label>
						<button
							type="button"
							onClick={() => !loadingOrganizations && setOrganizationDropdownOpen(!organizationDropdownOpen)}
							disabled={loadingOrganizations}
							className="w-full px-4 py-2.5 bg-slate-800/50 border border-slate-700 rounded-lg text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 text-sm appearance-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed text-left flex items-center justify-between"
						>
							<span className={selectedOrganization ? 'text-slate-200' : 'text-slate-500'}>
								{loadingOrganizations ? 'Loading...' : selectedOrganization ? organizations.find(org => org.id === selectedOrganization)?.name || 'Select an organization' : 'Select an organization'}
							</span>
							<svg className="h-4 w-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
								<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
							</svg>
						</button>
						{organizationDropdownOpen && (
							<div className="absolute z-10 mt-1 w-full bg-slate-800 border border-slate-700 rounded-lg shadow-lg max-h-64 overflow-hidden">
								{/* Search Input */}
								<div className="p-2 border-b border-slate-700">
									<input
										type="text"
										value={organizationSearch}
										onChange={(e) => setOrganizationSearch(e.target.value)}
										placeholder="Search organizations..."
										className="w-full px-3 py-2 bg-slate-700/50 border border-slate-600 rounded-md text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 text-sm"
										autoFocus
									/>
								</div>
								{/* Options List */}
								<div className="max-h-48 overflow-y-auto">
									{filteredOrganizations.length === 0 ? (
										<div className="px-4 py-3 text-sm text-slate-500 text-center">
											No organizations found
										</div>
									) : (
										filteredOrganizations.map((org) => (
											<button
												key={org.id}
												type="button"
												onClick={() => {
													setSelectedOrganization(org.id);
													setOrganizationDropdownOpen(false);
													setOrganizationSearch('');
												}}
												className={`w-full text-left px-4 py-2.5 text-sm transition-colors ${
													selectedOrganization === org.id
														? 'bg-indigo-500/20 text-indigo-300'
														: 'text-slate-200 hover:bg-slate-700/50'
												}`}
											>
												{org.name}
											</button>
										))
									)}
								</div>
							</div>
						)}
					</div>					{/* License Type */}
					<div>
						<label className="block text-xs font-medium text-slate-400 mb-2 uppercase tracking-wide">
							License Type
						</label>
						<div className="flex flex-col items-center justify-center gap-2 px-4 py-3 rounded-xl border-2 bg-indigo-500/20 border-indigo-500 text-indigo-300">
							<Youtube className="h-5 w-5" />
							<span className="text-xs font-medium">Channel</span>
						</div>
					</div>							{/* Channel ID / URL */}
							<div>
								<label className="block text-xs font-medium text-slate-400 mb-2 uppercase tracking-wide">
									Channel ID / URL <span className="text-red-500">*</span>
								</label>
								<input
									type="text"
									value={channelId}
									onChange={(e) => {
										const value = e.target.value;
										setChannelId(value);
										if (channelIdError) setChannelIdError('');
										
										// If it looks like a URL, try to extract the channel ID immediately
										if (value.includes('youtube.com') || value.includes('youtu.be')) {
											const extracted = extractChannelId(value);
											if (extracted) {
												setChannelId(extracted);
												setChannelIdError('');
											}
										}
									}}
									onBlur={(e) => {
										const value = e.target.value.trim();
										if (value) {
											const extracted = extractChannelId(value);
											if (extracted) {
												setChannelId(extracted);
												setChannelIdError('');
											} else {
												setChannelIdError('Invalid YouTube channel ID. Must start with UC and be 24 characters long.');
											}
										}
									}}
									placeholder="UC... or youtube.com/channel/UC..."
									required
									className={`w-full px-4 py-2.5 bg-slate-800/50 border rounded-lg text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-2 text-sm font-mono ${
										channelIdError 
											? 'border-red-500 focus:ring-red-500/50 focus:border-red-500/50' 
											: 'border-slate-700 focus:ring-indigo-500/50 focus:border-indigo-500/50'
									}`}
								/>
								{channelIdError ? (
									<p className="mt-2 text-xs text-red-400 flex items-start gap-1">
										<svg className="h-3.5 w-3.5 mt-0.5 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
											<circle cx="12" cy="12" r="10"/>
											<line x1="12" y1="8" x2="12" y2="12"/>
											<line x1="12" y1="16" x2="12.01" y2="16"/>
										</svg>
										<span>{channelIdError}</span>
									</p>
								) : (
									<p className="mt-2 text-xs text-slate-500 flex items-start gap-1">
										<svg className="h-3.5 w-3.5 mt-0.5 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
											<circle cx="12" cy="12" r="10"/>
											<path d="M12 16v-4"/>
											<path d="M12 8h.01"/>
										</svg>
										<span>Enter a YouTube Channel ID (starts with UC) or paste the full channel URL. This will whitelist all videos from that channel.</span>
									</p>
								)}
							</div>

					{/* Date Range */}
					<div className="grid grid-cols-2 gap-4">
						<div>
							<label className="block text-xs font-medium text-slate-400 mb-2 uppercase tracking-wide">
								Start Date <span className="text-red-500">*</span>
							</label>
							<input
								type="date"
								value={startDate}
								onChange={(e) => setStartDate(e.target.value)}
								required
								className="w-full px-4 py-2.5 bg-slate-800/50 border border-slate-700 rounded-lg text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 text-sm [&::-webkit-calendar-picker-indicator]:invert [&::-webkit-calendar-picker-indicator]:opacity-70"
							/>
						</div>
						<div>
							<label className="block text-xs font-medium text-slate-400 mb-2 uppercase tracking-wide">
								End Date (Optional)
							</label>
							<input
								type={endDate ? "date" : "text"}
								value={endDate}
								min={startDate || undefined}
								onChange={(e) => setEndDate(e.target.value)}
								onFocus={(e) => {
									if (e.target.type === 'text') {
										e.target.type = 'date';
									}
								}}
								onBlur={(e) => {
									if (!endDate && e.target.type === 'date') {
										e.target.type = 'text';
									}
								}}
								placeholder="Perpetual"
								className="w-full px-4 py-2.5 bg-slate-800/50 border border-slate-700 rounded-lg text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 text-sm [&::-webkit-calendar-picker-indicator]:invert [&::-webkit-calendar-picker-indicator]:opacity-70"
							/>
						</div>
					</div>							{/* License Scope */}
							<div>
								<label className="block text-xs font-medium text-slate-400 mb-2 uppercase tracking-wide">
									License Scope <span className="text-red-500">*</span>
								</label>
								<div className="flex gap-3 items-start">
									<select
										value={licenseScope}
										onChange={(e) => setLicenseScope(e.target.value)}
										required
										className="flex-1 px-4 py-2.5 bg-slate-800/50 border border-slate-700 rounded-lg text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 text-sm appearance-none cursor-pointer"
									>
										<option value="all">All Claims</option>
										<option value="single">Single Claim</option>
										<option value="limited">Limited Claims</option>
									</select>
									{licenseScope === 'limited' && (
										<div className="w-24">
											<input
												type="number"
												min="2"
												max="100"
												value={limitedClaimsCount}
												onChange={(e) => {
													const val = e.target.value;
													if (val === '' || (Number(val) >= 2 && Number(val) <= 100)) {
														setLimitedClaimsCount(val);
													}
												}}
												placeholder="2-100"
												required
												className="w-full px-3 py-2.5 bg-slate-800/50 border border-slate-700 rounded-lg text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 text-sm text-center"
											/>
										</div>
									)}
								</div>
							</div>
						</div>

						{/* Dialog Footer */}
						<div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-700">
							<button
								onClick={() => setIsDialogOpen(false)}
								disabled={creatingLicense}
								className="px-4 py-2 text-sm font-medium text-slate-300 hover:text-slate-100 hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
							>
								Cancel
							</button>
							<button
								onClick={handleCreateLicense}
								disabled={creatingLicense || !licenseName.trim() || !channelId.trim() || !startDate || !selectedOrganization || !!channelIdError}
								className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg shadow focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
							>
								{creatingLicense ? (
									<>
										<Loader2 className="h-4 w-4 animate-spin" />
										<span>Creating...</span>
									</>
								) : (
									<>
										<Shield className="h-4 w-4" />
										<span>Create License</span>
									</>
								)}
							</button>
						</div>
					</div>
				</div>
			)}

			{/* Reclaim Confirmation Dialog */}
			{reclaimDialogOpen && claimToReclaim && (
				<div style={{ marginTop: "0px" }} className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
					<div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 w-full max-w-md">
						{/* Dialog Header */}
						<div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-700">
							<div className="flex items-center gap-3">
								<div className="h-8 w-8 rounded-lg bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 grid place-items-center">
									<Shield className="h-4 w-4" />
								</div>
								<h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">Confirm Reclaim</h2>
							</div>
							<button
								onClick={handleReclaimCancel}
								className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
							>
								<X className="h-5 w-5" />
							</button>
						</div>

						{/* Dialog Body */}
						<div className="px-6 py-5">
							<p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
								Are you sure you want to reclaim this released claim? This action will restore the claim.
							</p>
							<div className="bg-slate-50 dark:bg-slate-800/50 rounded-lg p-4 space-y-2">
								<div className="flex flex-col gap-1">
									<span className="text-xs font-medium text-slate-500 dark:text-slate-400">Video</span>
									<span className="text-sm text-slate-800 dark:text-slate-200">{claimToReclaim.video_title || '—'}</span>
								</div>
								<div className="flex flex-col gap-1">
									<span className="text-xs font-medium text-slate-500 dark:text-slate-400">Video ID</span>
									<span className="text-sm font-mono text-slate-800 dark:text-slate-200">{claimToReclaim.video_id || '—'}</span>
								</div>
								<div className="flex flex-col gap-1">
									<span className="text-xs font-medium text-slate-500 dark:text-slate-400">Claim ID</span>
									<span className="text-sm font-mono text-slate-800 dark:text-slate-200">{claimToReclaim.claim_id}</span>
								</div>
								{claimToReclaim.asset_id && (
									<div className="flex flex-col gap-1">
										<span className="text-xs font-medium text-slate-500 dark:text-slate-400">Asset ID</span>
										<span className="text-sm font-mono text-slate-800 dark:text-slate-200">{claimToReclaim.asset_id}</span>
									</div>
								)}
							</div>
						</div>

						{/* Dialog Footer */}
						<div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-200 dark:border-slate-700">
							<button
								onClick={handleReclaimCancel}
								className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
							>
								Cancel
							</button>
							<button
								onClick={handleReclaimConfirm}
								className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg shadow focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-colors"
							>
								<Shield className="h-4 w-4" />
								<span>Confirm Reclaim</span>
							</button>
						</div>
					</div>
				</div>
			)}

			{/* Release Confirmation Dialog */}
			{releaseDialogOpen && claimToReleaseConfirm && (
				<div style={{ marginTop: "0px" }} className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
					<div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 w-full max-w-md">
						{/* Dialog Header */}
						<div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-700">
							<div className="flex items-center gap-3">
								<div className="h-8 w-8 rounded-lg bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 grid place-items-center">
									<Shield className="h-4 w-4" />
								</div>
								<h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">Confirm Release</h2>
							</div>
							<button
								onClick={handleReleaseCancel}
								className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
							>
								<X className="h-5 w-5" />
							</button>
						</div>

						{/* Dialog Body */}
						<div className="px-6 py-5">
							<p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
								Are you sure you want to release this claim? This action will re-release the claim on the YouTube.
							</p>
							<div className="bg-slate-50 dark:bg-slate-800/50 rounded-lg p-4 space-y-2">
								<div className="flex flex-col gap-1">
									<span className="text-xs font-medium text-slate-500 dark:text-slate-400">Video</span>
									<span className="text-sm text-slate-800 dark:text-slate-200">{claimToReleaseConfirm.video_title || '—'}</span>
								</div>
								<div className="flex flex-col gap-1">
									<span className="text-xs font-medium text-slate-500 dark:text-slate-400">Video ID</span>
									<span className="text-sm font-mono text-slate-800 dark:text-slate-200">{claimToReleaseConfirm.video_id || '—'}</span>
								</div>
								<div className="flex flex-col gap-1">
									<span className="text-xs font-medium text-slate-500 dark:text-slate-400">Claim ID</span>
									<span className="text-sm font-mono text-slate-800 dark:text-slate-200">{claimToReleaseConfirm.claim_id}</span>
								</div>
								{claimToReleaseConfirm.asset_id && (
									<div className="flex flex-col gap-1">
										<span className="text-xs font-medium text-slate-500 dark:text-slate-400">Asset ID</span>
										<span className="text-sm font-mono text-slate-800 dark:text-slate-200">{claimToReleaseConfirm.asset_id}</span>
									</div>
								)}
							</div>
						</div>

						{/* Dialog Footer */}
						<div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-200 dark:border-slate-700">
							<button
								onClick={handleReleaseCancel}
								className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
							>
								Cancel
							</button>
							<button
								onClick={handleReleaseConfirm}
								className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg shadow focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-colors"
							>
								<Shield className="h-4 w-4" />
								<span>Confirm Release</span>
							</button>
						</div>
					</div>
				</div>
			)}

			{/* Manual Release Confirmation Dialog */}
			{manualReleaseDialogOpen && claimToRelease && (
				<div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
					<div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 w-full max-w-md">
						{/* Dialog Header */}
						<div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-700">
							<div className="flex items-center gap-3">
								<div className="h-8 w-8 rounded-lg bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 grid place-items-center">
									<Shield className="h-4 w-4" />
								</div>
								<h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">Confirm Manual Release</h2>
							</div>
							<button
								onClick={() => {
									setManualReleaseDialogOpen(false);
									setClaimToRelease(null);
								}}
								disabled={releasingManual}
								className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg disabled:opacity-50"
							>
								<X className="h-5 w-5" />
							</button>
						</div>

						{/* Dialog Body */}
						<div className="px-6 py-5">
							<p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
								Are you sure you want to manually release this claim? This will release the claim on this video.
							</p>
							<div className="bg-slate-50 dark:bg-slate-800/50 rounded-lg p-4 space-y-2">
								<div className="flex flex-col gap-1">
									<span className="text-xs font-medium text-slate-500 dark:text-slate-400">Video</span>
									<span className="text-sm text-slate-800 dark:text-slate-200">{claimToRelease.video_title || '—'}</span>
								</div>
								<div className="flex flex-col gap-1">
									<span className="text-xs font-medium text-slate-500 dark:text-slate-400">Video ID</span>
									<span className="text-sm font-mono text-slate-800 dark:text-slate-200">{claimToRelease.video_id || '—'}</span>
								</div>
								<div className="flex flex-col gap-1">
									<span className="text-xs font-medium text-slate-500 dark:text-slate-400">Claim ID</span>
									<span className="text-sm font-mono text-slate-800 dark:text-slate-200">{claimToRelease.claim_id}</span>
								</div>
								{claimToRelease.asset_id && (
									<div className="flex flex-col gap-1">
										<span className="text-xs font-medium text-slate-500 dark:text-slate-400">Asset ID</span>
										<span className="text-sm font-mono text-slate-800 dark:text-slate-200">{claimToRelease.asset_id}</span>
									</div>
								)}
								{claimToRelease.channel_display_name && (
									<div className="flex flex-col gap-1">
										<span className="text-xs font-medium text-slate-500 dark:text-slate-400">Channel</span>
										<span className="text-sm text-slate-800 dark:text-slate-200">{claimToRelease.channel_display_name}</span>
									</div>
								)}
							</div>
						</div>

						{/* Dialog Footer */}
						<div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-200 dark:border-slate-700">
							<button
								onClick={() => {
									setManualReleaseDialogOpen(false);
									setClaimToRelease(null);
								}}
								disabled={releasingManual}
								className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-50"
							>
								Cancel
							</button>
							<button
								onClick={handleManualReleaseConfirm}
								disabled={releasingManual}
								className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg shadow focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
							>
								{releasingManual ? (
									<>
										<Loader2 className="h-4 w-4 animate-spin" />
										<span>Releasing...</span>
									</>
								) : (
									<>
										<Shield className="h-4 w-4" />
										<span>Confirm Release</span>
									</>
								)}
							</button>
						</div>
					</div>
				</div>
			)}

			{/* Revoke License Confirmation Dialog */}
			{revokeLicenseDialogOpen && licenseToRevoke && (
				<div style={{ marginTop: "0px" }} className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
					<div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 w-full max-w-md">
						{/* Dialog Header */}
						<div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-700">
							<div className="flex items-center gap-3">
								<div className="h-8 w-8 rounded-lg bg-red-500/20 text-red-600 dark:text-red-400 grid place-items-center">
									<svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
										<path d="M3 6h18"/>
										<path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/>
										<path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>
									</svg>
								</div>
								<h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">Revoke License</h2>
							</div>
							<button
								onClick={handleRevokeCancel}
								className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
							>
								<X className="h-5 w-5" />
							</button>
						</div>

						{/* Dialog Body */}
						<div className="px-6 py-5">
							<p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
								Are you sure you want to revoke this license? All their released claims will be reclaimed.
							</p>
							<div className="bg-slate-50 dark:bg-slate-800/50 rounded-lg p-4 space-y-2">
								<div className="flex flex-col gap-1">
									<span className="text-xs font-medium text-slate-500 dark:text-slate-400">License Name</span>
									<span className="text-sm text-slate-800 dark:text-slate-200">{licenseToRevoke.name}</span>
								</div>
								<div className="flex flex-col gap-1">
									<span className="text-xs font-medium text-slate-500 dark:text-slate-400">Type</span>
									<span className="text-sm text-slate-800 dark:text-slate-200">{licenseToRevoke.type}</span>
								</div>
								<div className="flex flex-col gap-1">
									<span className="text-xs font-medium text-slate-500 dark:text-slate-400">Target / Key</span>
									<span className="text-sm font-mono text-slate-800 dark:text-slate-200">{licenseToRevoke.value}</span>
								</div>
								<div className="flex flex-col gap-1">
									<span className="text-xs font-medium text-slate-500 dark:text-slate-400">Scope</span>
									<span className="text-sm text-slate-800 dark:text-slate-200">
										{licenseToRevoke.scope === 'All' ? 'All Claims' : licenseToRevoke.scope === '1' ? 'Single Claim' : `Limited Claims: ${licenseToRevoke.scope}`}
									</span>
								</div>
							</div>
						</div>

						{/* Dialog Footer */}
						<div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-200 dark:border-slate-700">
							<button
								onClick={handleRevokeCancel}
								disabled={revokingLicense}
								className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-50"
							>
								Cancel
							</button>
							<button
								onClick={handleRevokeConfirm}
								disabled={revokingLicense}
								className="inline-flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-sm font-medium rounded-lg shadow focus:outline-none focus:ring-2 focus:ring-red-500/50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
							>
								{revokingLicense ? (
									<>
										<Loader2 className="h-4 w-4 animate-spin" />
										<span>Revoking...</span>
									</>
								) : (
									<>
										<svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
											<path d="M3 6h18"/>
											<path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/>
											<path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>
										</svg>
										<span>Confirm Revoke</span>
									</>
								)}
							</button>
						</div>
					</div>
				</div>
			)}

			{/* License Details Dialog */}
			{licenseDetailsDialogOpen && (
				<div style={{ marginTop: "0px" }} className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
					<div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 w-full max-w-lg">
						{/* Dialog Header */}
						<div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-700">
							<div className="flex items-center gap-3">
								<div className="h-8 w-8 rounded-lg bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 grid place-items-center">
									<Shield className="h-4 w-4" />
								</div>
								<h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">License Details</h2>
							</div>
							<button
								onClick={handleCloseLicenseDetails}
								className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
							>
								<X className="h-5 w-5" />
							</button>
						</div>

						{/* Dialog Body */}
						<div className="px-6 py-5">
							{loadingLicenseDetails ? (
								<div className="flex items-center justify-center py-12">
									<Loader2 className="h-6 w-6 animate-spin text-indigo-600 dark:text-indigo-400" />
								</div>
							) : licenseDetails ? (
								<div className="space-y-4">
									<div className="bg-slate-50 dark:bg-slate-800/50 rounded-lg p-4 space-y-3">
										<div className="flex flex-col gap-1">
											<span className="text-xs font-medium text-slate-500 dark:text-slate-400">License Name</span>
											<span className="text-sm text-slate-800 dark:text-slate-200 font-medium">{licenseDetails.name}</span>
										</div>
										
										<div className="flex flex-col gap-1">
											<span className="text-xs font-medium text-slate-500 dark:text-slate-400">Type</span>
											<span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium w-fit ${
												licenseDetails.type === 'CHANNEL' 
													? 'bg-red-100 text-red-700 dark:bg-red-600/20 dark:text-red-300'
													: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-600/20 dark:text-yellow-300'
											}`}>
												{licenseDetails.type === 'CHANNEL' && (
													<svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor">
														<path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
													</svg>
												)}
												{licenseDetails.type === 'CREATOR KEY' && (
													<svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
														<path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/>
													</svg>
												)}
												<span>{licenseDetails.type === 'CHANNEL' ? 'Channel' : licenseDetails.type === 'CREATOR KEY' ? 'Creator Key' : licenseDetails.type}</span>
											</span>
										</div>

										<div className="flex flex-col gap-1">
											<span className="text-xs font-medium text-slate-500 dark:text-slate-400">
												{licenseDetails.type === 'CHANNEL' ? 'Channel ID' : 'Creator Key'}
											</span>
											<span className="text-sm font-mono text-slate-800 dark:text-slate-200 break-all">
												{licenseDetails.value}
											</span>
											{licenseDetails.type === 'CHANNEL' && (
												<a
													href={`https://www.youtube.com/channel/${licenseDetails.value}`}
													target="_blank"
													rel="noopener noreferrer"
													className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline mt-1 inline-flex items-center gap-1"												>
													<Youtube className="h-3 w-3" />
													View Channel
												</a>
											)}
										</div>

										<div className="grid grid-cols-2 gap-3">
											<div className="flex flex-col gap-1">
												<span className="text-xs font-medium text-slate-500 dark:text-slate-400">Start Date</span>
												<span className="text-sm text-slate-800 dark:text-slate-200">{licenseDetails.start_date}</span>
											</div>
											<div className="flex flex-col gap-1">
												<span className="text-xs font-medium text-slate-500 dark:text-slate-400">End Date</span>
												<span className={`text-sm font-medium ${
													!licenseDetails.end_date 
														? 'text-emerald-600 dark:text-emerald-400' 
														: 'text-slate-800 dark:text-slate-200'
												}`}>
													{licenseDetails.end_date || 'Perpetual'}
												</span>
											</div>
										</div>

										<div className="flex flex-col gap-1">
											<span className="text-xs font-medium text-slate-500 dark:text-slate-400">Scope</span>
											<span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium w-fit ${
												licenseDetails.scope === 'All'
													? 'bg-blue-100 text-blue-700 dark:bg-blue-600/20 dark:text-blue-300'
													: 'bg-slate-100 text-slate-700 dark:bg-slate-600/20 dark:text-slate-300'
											}`}>
												{licenseDetails.scope === 'All' ? 'All Claims' : licenseDetails.scope === '1' ? 'Single Claim' : `Limited Claims: ${licenseDetails.scope}`}
											</span>
										</div>

										<div className="flex flex-col gap-1">
											<span className="text-xs font-medium text-slate-500 dark:text-slate-400">Organization</span>
											<span className="text-sm text-slate-800 dark:text-slate-200">{licenseDetails.organizations?.name || licenseDetails.organization}</span>
										</div>
									</div>
								</div>
							) : (
								<div className="text-center py-12 text-slate-600 dark:text-slate-400">
									Failed to load license details
								</div>
							)}
						</div>
					</div>
				</div>
			)}
		</div>
	);
}
