import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { Shield, X, Tv, Loader2, Info } from 'lucide-react';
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
	const [selectedOrganization, setSelectedOrganization] = useState<OrganizationResult | null>(null);
	const [organizations, setOrganizations] = useState<OrganizationResult[]>([]);
	const [loadingOrganizations, setLoadingOrganizations] = useState(false);
	const [organizationSearch, setOrganizationSearch] = useState<string>('');
	const [organizationDropdownOpen, setOrganizationDropdownOpen] = useState(false);
	const organizationDropdownRef = useRef<HTMLDivElement>(null);

	// Filter organization state for Active Licenses tab
	const [filterOrganization, setFilterOrganization] = useState<OrganizationResult | null>(null);
	const [filterOrganizationDropdownOpen, setFilterOrganizationDropdownOpen] = useState(false);
	const [filterOrganizationSearch, setFilterOrganizationSearch] = useState<string>('');
	const filterOrganizationDropdownRef = useRef<HTMLDivElement>(null);

	// Filter organization state for Released Claims tab
	const [claimsFilterOrganization, setClaimsFilterOrganization] = useState<OrganizationResult | null>(null);
	const [claimsFilterOrganizationDropdownOpen, setClaimsFilterOrganizationDropdownOpen] = useState(false);
	const [claimsFilterOrganizationSearch, setClaimsFilterOrganizationSearch] = useState<string>('');
	const claimsFilterOrganizationDropdownRef = useRef<HTMLDivElement>(null);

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
	const organizationSearchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const filterOrganizationSearchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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
	
	const [totalCount, setTotalCount] = useState<number | null>(null);
	const [rangeStart, setRangeStart] = useState<number>(1);
	const [rangeEnd, setRangeEnd] = useState<number>(0);

	// Refs to track current state for loadLicenses callback
	const rangeStartRef = useRef(rangeStart);
	const rangeEndRef = useRef(rangeEnd);
	const totalCountRef = useRef(totalCount);

	useEffect(() => { rangeStartRef.current = rangeStart; }, [rangeStart]);
	useEffect(() => { rangeEndRef.current = rangeEnd; }, [rangeEnd]);
	useEffect(() => { totalCountRef.current = totalCount; }, [totalCount]);
	
	const [usageReleaseCounts, setUsageReleaseCounts] = useState<Record<string, number>>({});
	const [loadingUsageCounts, setLoadingUsageCounts] = useState(false);
	const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
	const [currentLicensesCursor, setCurrentLicensesCursor] = useState<string | undefined>(undefined);
	const [currentLicensesDirection, setCurrentLicensesDirection] = useState<'next' | 'prev' | undefined>(undefined);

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
			setUsageReleaseCounts(prev => ({ ...prev, ...counts }));
		} catch (error) {
			console.error('Failed to load usage release counts:', error);
		} finally {
			setLoadingUsageCounts(false);
		}
	}, []);

	// Load licenses
	const loadLicenses = useCallback(async (search?: string, cursor?: string, dir?: 'next' | 'prev', method?: 'asc' | 'desc', organization?: string) => {
		setLoadingLicenses(true);
		setLicensesError(null);
		// Track the current cursor and direction
		setCurrentLicensesCursor(cursor);
		setCurrentLicensesDirection(dir);
		try {
			const res = await getLicenses(search, cursor, dir, method, organization);
			if (res.ok && res.data) {
				// Handle paginated response
				const licenseList = Array.isArray(res.data) ? res.data : res.data.data || [];
				setLicenses(licenseList);
				const dataCount = licenseList.length;
				
				// Load usage release counts for the licenses
				loadUsageReleaseCounts(licenseList);
				
				// Set pagination cursors
				if (!Array.isArray(res.data)) {
					setNextLicensesCursor(res.data.next && res.data.next.length > 0 ? res.data.next : null);
					setPrevLicensesCursor(res.data.prev && res.data.prev.length > 0 ? res.data.prev : null);

					// Extract total from API response (format: "0-10/32")
					const t = typeof res.data.total === 'string' ? res.data.total : null;
					if (t) {
						const match = /\/(\d+)/.exec(t);
						if (match) {
							const parsed = parseInt(match[1], 10);
							if (!Number.isNaN(parsed)) {
								// Only set total on first page load or when it changes
								setTotalCount(prev => (prev == null || !cursor) ? parsed : prev);
							}
						}
					}

					// Update range based on direction and actual data count
					if (!cursor) {
						// First page - reset to 1-based indexing
						const newStart = dataCount > 0 ? 1 : 0;
						const newEnd = dataCount;
						setRangeStart(newStart);
						setRangeEnd(newEnd);
					} else if (dir === 'next') {
						// Moving forward - calculate based on current ref values
						const currentEnd = rangeEndRef.current;
						const newStart = currentEnd + 1;
						const newEnd = currentEnd + dataCount;
						
						setRangeStart(newStart);
						setRangeEnd(newEnd);
					} else if (dir === 'prev') {
						// Moving backward
						const currentStart = rangeStartRef.current;
						
						const newStart = Math.max(1, currentStart - dataCount);
						const newEnd = Math.max(dataCount, currentStart - 1);
						
						setRangeStart(newStart);
						setRangeEnd(newEnd);
					}
				}
			} else {
				setLicenses([]);
				setLicensesError('Failed to load licenses');
				setTotalCount(null);
				setRangeStart(0);
				setRangeEnd(0);
			}
		} catch (error) {
			setLicenses([]);
			setLicensesError('Failed to load licenses');
			setTotalCount(null);
			setRangeStart(0);
			setRangeEnd(0);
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

	// Load licenses when switching to active tab or when search/filter changes
	useEffect(() => {
		if (activeTab === 'active') {
			setTotalCount(null);
			loadLicenses(debouncedLicensesSearch || undefined, undefined, undefined, sortOrder, filterOrganization?.id).finally(() => {
				setIsTabTransitioning(false);
			});
		}
	}, [activeTab, debouncedLicensesSearch, sortOrder, filterOrganization, loadLicenses]);

	// Periodic fetch when licenses are in deleting state
	useEffect(() => {
		if (activeTab !== 'active' || !hasLicensesDeleting) {
			return;
		}

		const intervalId = setInterval(() => {
			// Fetch licenses without resetting pagination or showing loading state
			// Use the current cursor and direction to stay on the same page
			getLicenses(debouncedLicensesSearch || undefined, currentLicensesCursor, currentLicensesDirection, sortOrder, filterOrganization?.id).then(res => {
				if (res.ok && res.data) {
					const licenseList = Array.isArray(res.data) ? res.data : res.data.data || [];
					
					// Check for removed licenses that were in 'deleting' state
					const newIds = new Set(licenseList.map(l => l.id));
					const removedCount = licenses.filter(l => (l as any).deleting && !newIds.has(l.id)).length;
					
					if (removedCount > 0) {
						if (totalCount !== null) {
							const newTotal = Math.max(0, totalCount - removedCount);
							setTotalCount(newTotal);

							if (currentLicensesDirection === 'prev') {
								setRangeStart(prev => Math.max(1, prev - removedCount));
								setRangeEnd(prev => Math.max(0, prev - removedCount));
								
								rangeStartRef.current = Math.max(1, rangeStartRef.current - removedCount);
								rangeEndRef.current = Math.max(0, rangeEndRef.current - removedCount);
							} else {
								// Also ensure rangeEnd doesn't exceed total
								setRangeEnd(prev => Math.min(prev, newTotal));
							}
						}
					}
					
					setLicenses(licenseList);
					loadUsageReleaseCounts(licenseList);

					// Update cursors if available (handles cursor updates after license revocation)
					if (!Array.isArray(res.data)) {
						setNextLicensesCursor(res.data.next && res.data.next.length > 0 ? res.data.next : null);
						setPrevLicensesCursor(res.data.prev && res.data.prev.length > 0 ? res.data.prev : null);
					}
				}
			}).catch(error => {
				console.error('Failed to refresh licenses:', error);
			});
		}, 30000); // 30 seconds

		return () => clearInterval(intervalId);
	}, [activeTab, hasLicensesDeleting, debouncedLicensesSearch, sortOrder, filterOrganization, loadUsageReleaseCounts, currentLicensesCursor, currentLicensesDirection, licenses, totalCount]);

	// Fetch organizations with search support
	const fetchOrganizations = useCallback(async (search: string = '') => {
		setLoadingOrganizations(true);
		try {
			const queryParams = new URLSearchParams();
			if (search) queryParams.append('search', search);

			const response = await fetch(`/api/organizations?${queryParams.toString()}`, {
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

	// Load organizations when dialog opens and when search changes
	useEffect(() => {
		if (!isDialogOpen) return;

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
	}, [isDialogOpen, organizationSearch, fetchOrganizations]);

	// Filtered organizations is now just the organizations list as filtering happens server-side
	const filteredOrganizations = organizations;

	// Handle click outside organization dropdown
	useEffect(() => {
		const handleClickOutside = (event: MouseEvent) => {
			if (organizationDropdownRef.current && !organizationDropdownRef.current.contains(event.target as Node)) {
				setOrganizationDropdownOpen(false);
			}
			if (filterOrganizationDropdownRef.current && !filterOrganizationDropdownRef.current.contains(event.target as Node)) {
				setFilterOrganizationDropdownOpen(false);
			}
			if (claimsFilterOrganizationDropdownRef.current && !claimsFilterOrganizationDropdownRef.current.contains(event.target as Node)) {
				setClaimsFilterOrganizationDropdownOpen(false);
			}
		};

		if (organizationDropdownOpen || filterOrganizationDropdownOpen || claimsFilterOrganizationDropdownOpen) {
			document.addEventListener('mousedown', handleClickOutside);
			return () => document.removeEventListener('mousedown', handleClickOutside);
		}
	}, [organizationDropdownOpen, filterOrganizationDropdownOpen, claimsFilterOrganizationDropdownOpen]);

	// Load organizations when active tab is active (for filter dropdown)
	useEffect(() => {
		if (activeTab === 'active' && organizations.length === 0) {
			fetchOrganizations();
		}
	}, [activeTab, organizations.length, fetchOrganizations]);

	// Debounced search for filter organization dropdown
	useEffect(() => {
		if (!filterOrganizationDropdownOpen) return;

		if (filterOrganizationSearchDebounceRef.current) {
			clearTimeout(filterOrganizationSearchDebounceRef.current);
		}

		filterOrganizationSearchDebounceRef.current = setTimeout(() => {
			fetchOrganizations(filterOrganizationSearch);
		}, 300);

		return () => {
			if (filterOrganizationSearchDebounceRef.current) {
				clearTimeout(filterOrganizationSearchDebounceRef.current);
			}
		};
	}, [filterOrganizationDropdownOpen, filterOrganizationSearch, fetchOrganizations]);

	// Debounced search for Released Claims filter organization dropdown
	useEffect(() => {
		if (!claimsFilterOrganizationDropdownOpen) return;

		if (filterOrganizationSearchDebounceRef.current) {
			clearTimeout(filterOrganizationSearchDebounceRef.current);
		}

		filterOrganizationSearchDebounceRef.current = setTimeout(() => {
			fetchOrganizations(claimsFilterOrganizationSearch);
		}, 300);

		return () => {
			if (filterOrganizationSearchDebounceRef.current) {
				clearTimeout(filterOrganizationSearchDebounceRef.current);
			}
		};
	}, [claimsFilterOrganizationDropdownOpen, claimsFilterOrganizationSearch, fetchOrganizations]);

	// Load released claims
	const loadClaims = useCallback(async (cursor?: string, dir?: 'next' | 'prev', date?: string, source?: string, search?: string, license?: string, organization?: string) => {
		setLoadingClaims(true);
		setClaimsError(null);
		try {
			const res = await getReleasedClaims(cursor, dir, date, source, search, license, organization);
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
			setPageNumber(1);
			setInitialTotal(null);
			loadClaims(undefined, undefined, filterDate || undefined, sourceParam, searchQuery || undefined, licenseParam, claimsFilterOrganization?.id).finally(() => {
				setIsTabTransitioning(false);
			});
		}
	}, [activeTab, loadClaims, filterDate, filterSource, filterLicense, searchQuery, claimsFilterOrganization]);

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
		loadClaims(prevCursor, 'prev', filterDate || undefined, sourceParam, searchQuery || undefined, licenseParam, claimsFilterOrganization?.id);
		setPageNumber(prev => Math.max(1, prev - 1));
	};

	const handleNextPage = () => {
		if (!nextCursor) return;
		const sourceParam = filterSource === 'Any' ? undefined : filterSource;
		const licenseParam = (filterSource === 'License' && filterLicense !== 'All') ? filterLicense : undefined;
		loadClaims(nextCursor, 'next', filterDate || undefined, sourceParam, searchQuery || undefined, licenseParam, claimsFilterOrganization?.id);
		setPageNumber(prev => prev + 1);
	};

	// Licenses pagination handlers
	const handlePrevLicensesPage = () => {
		if (!prevLicensesCursor) return;
		loadLicenses(debouncedLicensesSearch || undefined, prevLicensesCursor, 'prev', sortOrder, filterOrganization?.id);
	};

	const handleNextLicensesPage = () => {
		if (!nextLicensesCursor) return;
		loadLicenses(debouncedLicensesSearch || undefined, nextLicensesCursor, 'next', sortOrder, filterOrganization?.id);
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
			loadClaims(undefined, undefined, newDate || undefined, sourceParam, searchQuery || undefined, licenseParam, claimsFilterOrganization?.id);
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
			loadClaims(undefined, undefined, filterDate || undefined, sourceParam, newSearch || undefined, licenseParam, claimsFilterOrganization?.id);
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
			const PAGE_SIZE = 50;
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
		
		if (totalCount != null) {
			const suffix = totalCount === 1 ? 'license' : 'licenses';
			return `Showing ${rangeStart}-${rangeEnd} of ${totalCount} ${suffix}`;
		}
		
		const suffix = rows.length === 1 ? 'license' : 'licenses';
		return `${rows.length} ${suffix}`;
	};

	const Pagination = () => (
		<div className="flex items-center gap-1">
			<button 
				onClick={handlePrevPage} 
				disabled={!prevCursor || loadingClaims} 
				className="h-6 w-6 inline-flex items-center justify-center rounded-sm border border-zinc-800 bg-black text-zinc-400 hover:bg-zinc-900 hover:border-zinc-700 hover:text-white disabled:opacity-30 disabled:hover:bg-black disabled:hover:border-zinc-800 transition-colors"
			>
				<span className="sr-only">Previous</span>
				<svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
					<path d="M15 18l-6-6 6-6"/>
				</svg>
			</button>
			<button 
				onClick={handleNextPage} 
				disabled={!nextCursor || loadingClaims} 
				className="h-6 w-6 inline-flex items-center justify-center rounded-sm border border-zinc-800 bg-black text-zinc-400 hover:bg-zinc-900 hover:border-zinc-700 hover:text-white disabled:opacity-30 disabled:hover:bg-black disabled:hover:border-zinc-800 transition-colors"
			>
				<span className="sr-only">Next</span>
				<svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
					<path d="M9 18l6-6-6-6"/>
				</svg>
			</button>
		</div>
	);

	const LicensesPagination = () => (
		<div className="flex items-center gap-2 text-xs">
			<button 
				onClick={handlePrevLicensesPage} 
				disabled={!prevLicensesCursor || loadingLicenses} 
				className="h-8 w-8 inline-flex items-center justify-center border border-zinc-800 bg-transparent text-zinc-500 hover:bg-white hover:text-black hover:border-white transition-all duration-200 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-zinc-500 disabled:hover:border-zinc-800"
			>
				<span className="sr-only">Previous</span>
				<svg className="h-4 w-4" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5l-5 5 5 5"/></svg>
			</button>
			<button 
				onClick={handleNextLicensesPage} 
				disabled={!nextLicensesCursor || loadingLicenses} 
				className="h-8 w-8 inline-flex items-center justify-center border border-zinc-800 bg-transparent text-zinc-500 hover:bg-white hover:text-black hover:border-white transition-all duration-200 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-zinc-500 disabled:hover:border-zinc-800"
			>
				<span className="sr-only">Next</span>
				<svg className="h-4 w-4" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M8 5l5 5-5 5"/></svg>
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
					className="w-full h-[38px] flex items-center justify-between text-left rounded-sm border border-zinc-800 bg-zinc-900 px-3 pr-7 py-2 text-sm text-white hover:bg-zinc-800 focus:outline-none focus:border-zinc-600 transition-colors"
				>
					<span className="truncate">{currentLabel}</span>
					<svg className={`pointer-events-none absolute right-2 h-3 w-3 transition-transform ${open ? 'rotate-180' : ''}`} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7l6 6 6-6" /></svg>
				</button>
				{open && (
					<div className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-sm border border-zinc-700 bg-zinc-900 shadow-xl ring-1 ring-black/5">
						<div className="p-2 border-b border-zinc-800 bg-zinc-900 sticky top-0">
							<div className="relative">
								<input
									ref={searchInputRef}
									value={filter}
									onChange={(e) => setFilter(e.target.value)}
									placeholder="SEARCH..."
									className="w-full rounded-sm border border-zinc-700 bg-zinc-800 px-2 py-1.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-zinc-500 uppercase tracking-wide"
								/>
								{searching && (
									<div className="absolute right-2 top-1/2 -translate-y-1/2">
										<Loader2 className="h-3 w-3 animate-spin text-orange-600" />
									</div>
								)}
							</div>
						</div>
						<ul className="divide-y divide-zinc-800">
							<li>
								<button
									onClick={() => { onChange('All', null); setOpen(false); }}
									className={`w-full text-left px-3 py-2 hover:bg-zinc-800 text-zinc-400 uppercase text-xs tracking-wide ${valueId === 'All' ? 'bg-zinc-800/50 text-white font-bold' : ''}`}
								>
									All Licenses
								</button>
							</li>
							{searchResults.map(license => (
								<li key={license.id}>
									<button
										onClick={() => { onChange(license.id, license.name); setOpen(false); }}
										className={`w-full text-left px-3 py-2 hover:bg-zinc-800 text-zinc-300 text-xs ${license.id === valueId ? 'bg-zinc-800/50 text-white font-bold' : ''}`}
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

	const formatDateUTC = (dateStr: string) => {
		if (!dateStr) return '—';
		try {
			const date = new Date(dateStr);
			const year = date.getUTCFullYear();
			const month = date.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' });
			const day = date.getUTCDate();
			return `${month} ${day}, ${year}`;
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
				// Reload the current page and reset pagination
				setPageNumber(1);
				setInitialTotal(null);
				const sourceParam = filterSource === 'Any' ? undefined : filterSource;
				const licenseParam = (filterSource === 'License' && filterLicense !== 'All') ? filterLicense : undefined;
				loadClaims(undefined, undefined, filterDate || undefined, sourceParam, searchQuery || undefined, licenseParam, claimsFilterOrganization?.id);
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
				// Reload the current page and reset pagination 
				setPageNumber(1);
				setInitialTotal(null);
				const sourceParam = filterSource === 'Any' ? undefined : filterSource;
				const licenseParam = (filterSource === 'License' && filterLicense !== 'All') ? filterLicense : undefined;
				loadClaims(undefined, undefined, filterDate || undefined, sourceParam, searchQuery || undefined, licenseParam, claimsFilterOrganization?.id);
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
		
		// Immediately update the current license to show "Revoking" state
		setLicenses(prevLicenses => 
			prevLicenses.map(license => 
				license.id === licenseToRevoke.id 
					? { ...license, deleting: true } as any
					: license
			)
		);
		
		// Close dialog immediately
		setRevokeLicenseDialogOpen(false);
		setLicenseToRevoke(null);
		setRevokingLicense(false);
		
		try {
			const response = await deleteLicense(licenseToRevoke.id);
			if (!response.ok) {
				console.error('Failed to revoke license');
				// Revert the deleting state on error
				setLicenses(prevLicenses => 
					prevLicenses.map(license => 
						license.id === licenseToRevoke.id 
							? { ...license, deleting: false } as any
							: license
					)
				);
			}
			// On success, the periodic refresh will handle updating the list
		} catch (error) {
			console.error('Error revoking license:', error);
			// Revert the deleting state on error
			setLicenses(prevLicenses => 
				prevLicenses.map(license => 
					license.id === licenseToRevoke.id 
						? { ...license, deleting: false } as any
						: license
				)
			);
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
				organization: selectedOrganization?.id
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
				setSelectedOrganization(null);
				setOrganizationSearch('');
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
		<div className="w-full mx-auto p-8 bg-black min-h-screen text-zinc-300 font-sans selection:bg-orange-900 selection:text-white">
			{/* Page title with icon (match Organizations/Users style) */}
			<div className="mb-8 flex items-end justify-between border-b border-zinc-900 pb-6">
				<div>
					<h1 className="text-3xl font-bold text-white tracking-tight uppercase flex items-center gap-2">
						<span className="text-orange-600">LICENSING</span> & CLAIMS
					</h1>
					<p className="text-[10px] font-bold text-zinc-500 tracking-[0.2em] mt-2 uppercase">Manage content licenses, claims, and manual releases</p>
				</div>
			</div>

			{/* Tabs */}
			<div className="mb-8 border-b border-zinc-900">
				<div className="flex gap-8">
					{tabs.map(tab => (
						<button
							key={tab.id}
							onClick={() => {
								if (activeTab !== tab.id) {
									setIsTabTransitioning(true);
									setActiveTab(tab.id);
								}
							}}
							className={`pb-4 text-[10px] font-bold uppercase tracking-widest transition-colors relative ${
								activeTab === tab.id
									? 'text-white'
									: 'text-zinc-600 hover:text-zinc-400'
							}`}
						>
							{tab.label}
							{activeTab === tab.id && (
								<div className="absolute bottom-0 left-0 right-0 h-0.5 bg-orange-600" />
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
						<Loader2 className="h-8 w-8 animate-spin text-orange-600" />
					</div>
				) : (
					<>
		<div className="min-h-[600px]">
			{/* Search bar and New License button */}
			<div className="mb-8 flex items-end justify-between gap-6">
				<div className="flex gap-4 flex-1">
					<div className="flex-1 max-w-md">
						<label className="block text-[10px] font-bold uppercase tracking-widest text-orange-600 mb-2">SEARCH</label>
						<div className="relative group">
							<svg className="absolute left-0 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500 group-focus-within:text-white transition-colors" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
							<input
								value={licensesSearch}
								onChange={(e) => setLicensesSearch(e.target.value)}
								placeholder="SEARCH LICENSES..."
								className="w-full bg-transparent border-b border-zinc-800 pl-8 pr-3 py-2 text-sm text-white placeholder-zinc-700 focus:outline-none focus:border-white transition-colors font-medium tracking-wide"
							/>
						</div>
					</div>
					<div className="w-[200px] relative" ref={filterOrganizationDropdownRef}>
						<label className="block text-[10px] font-bold uppercase tracking-widest text-orange-600 mb-2">FILTER BY ORGANIZATION</label>
						<button
							type="button"
							onClick={() => {
								if (!filterOrganizationDropdownOpen) {
									setFilterOrganizationSearch('');
								}
								setFilterOrganizationDropdownOpen(!filterOrganizationDropdownOpen);
							}}
							className="w-full bg-transparent border-b border-zinc-800 px-3 py-2 text-sm text-white focus:outline-none focus:border-white transition-colors font-medium tracking-wide text-left flex items-center justify-between"
						>
							<span className={filterOrganization ? 'text-white' : 'text-zinc-700'}>
								{filterOrganization ? filterOrganization.name : 'ALL ORGANIZATIONS'}
							</span>
							<svg className="h-4 w-4 text-zinc-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
								<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
							</svg>
						</button>
						{filterOrganizationDropdownOpen && (
							<div className="absolute z-10 mt-1 w-full bg-zinc-900 border border-zinc-800 rounded-sm shadow-lg max-h-64 overflow-hidden">
								{/* Search Input */}
								<div className="p-2 border-b border-zinc-800">
									<input
										type="text"
										value={filterOrganizationSearch}
										onChange={(e) => setFilterOrganizationSearch(e.target.value)}
										placeholder="Search organizations..."
										className="w-full px-3 py-2 bg-black border border-zinc-700 rounded-sm text-white placeholder-zinc-600 focus:outline-none focus:border-orange-500 text-sm"
										autoFocus
									/>
								</div>
								{/* Options List */}
								<div className="max-h-48 overflow-y-auto">
									{/* All Organizations Option */}
									<button
										type="button"
										onClick={() => {
											setFilterOrganization(null);
											setFilterOrganizationDropdownOpen(false);
											setFilterOrganizationSearch('');
											fetchOrganizations('');
										}}
										className={`w-full text-left px-4 py-2.5 text-sm transition-colors ${
											!filterOrganization
												? 'bg-orange-900/20 text-orange-400'
												: 'text-zinc-300 hover:bg-zinc-800'
										}`}
									>
										All Organizations
									</button>
									{organizations.length === 0 ? (
										<div className="px-4 py-3 text-sm text-zinc-500 text-center">
											{loadingOrganizations ? 'Loading...' : 'No organizations found'}
										</div>
									) : (
										organizations.map((org) => (
											<button
												key={org.id}
												type="button"
												onClick={() => {
													setFilterOrganization(org);
													setFilterOrganizationDropdownOpen(false);
													setFilterOrganizationSearch('');
													fetchOrganizations('');
												}}
												className={`w-full text-left px-4 py-2.5 text-sm transition-colors ${
													filterOrganization?.id === org.id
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
				</div>
				<div className="flex flex-col">
					<label className="block text-[10px] font-bold uppercase tracking-widest text-orange-600 mb-2 select-none">ACTIONS</label>
					<div className="flex gap-4">
						<button
							onClick={() => {
								const params = new URLSearchParams();
								if (debouncedLicensesSearch) params.append('search', debouncedLicensesSearch);
								if (filterOrganization?.id) params.append('organization', filterOrganization.id);
								params.append('method', sortOrder);
								const url = `/api/download/licenses${params.toString() ? `?${params.toString()}` : ''}`;
								window.location.href = url;
							}}
							className="h-[38px] px-4 rounded-sm border border-zinc-800 bg-zinc-900 text-white text-xs font-bold uppercase tracking-widest hover:bg-zinc-800 hover:border-zinc-700 transition-colors focus:outline-none flex items-center justify-center gap-2"
							title="Download CSV"
						>
							<svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
								<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
								<polyline points="7 10 12 15 17 10"/>
								<line x1="12" y1="15" x2="12" y2="3"/>
							</svg>
							<span>Download CSV</span>
						</button>
						<button
							type="button"
							onClick={() => setIsDialogOpen(true)}
							className="h-[38px] px-4 rounded-sm bg-white text-black text-xs font-bold uppercase tracking-widest hover:bg-zinc-200 transition-colors focus:outline-none flex items-center justify-center gap-2"
						>
							<svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
							<span>New License</span>
						</button>
					</div>
				</div>
			</div>

			{/* Clear Filters */}
			<div className="flex items-center justify-between mb-4">
				{(licensesSearch || filterOrganization) && (
					<button
						onClick={() => {
							if (licensesSearchDebounceRef.current) {
								clearTimeout(licensesSearchDebounceRef.current);
								licensesSearchDebounceRef.current = null;
							}
							setLicensesSearch('');
							setDebouncedLicensesSearch('');
							setFilterOrganization(null);
							setFilterOrganizationSearch('');
							setTotalCount(null);
							loadLicenses(undefined, undefined, undefined, sortOrder, undefined);
						}}
						className="text-[10px] font-bold uppercase tracking-widest text-rose-500 hover:text-rose-400 flex items-center gap-2 transition-colors"
					>
						<X className="h-3 w-3" />
						Clear Filters
					</button>
				)}
			</div>

					{/* Licenses Table */}
					<div className="min-h-[300px]">
						<div className="px-1 py-4 mb-4 border-b border-zinc-900">
							<div className="flex items-center justify-between text-zinc-500 font-medium text-xs tracking-wide uppercase">
								<div>{!loadingLicenses && licenses.length === 0 ? 'No Licenses' : renderLicensesCountText()}</div>
								{!loadingLicenses && licenses && licenses.length > 0 && <LicensesPagination />}
							</div>
						</div>
						{loadingLicenses ? (
							<div className="flex items-center justify-center py-12">
								<Loader2 className="h-6 w-6 animate-spin text-orange-600" />
							</div>
						) : licensesError ? (
							<div className="flex items-center justify-center py-12 text-rose-500 font-bold uppercase tracking-wide">
								{licensesError}
							</div>
						) : licenses.length === 0 ? (
							<div className="p-12 text-center text-zinc-600 font-bold uppercase tracking-wide">
								<Shield className="h-12 w-12 mx-auto mb-4 opacity-50" />
								<p>No Licenses Found</p>
							</div>
						) : (
						<div className="overflow-x-auto">
							<table className="w-full text-sm text-left">
								<thead className="text-[10px] uppercase tracking-widest text-zinc-600 border-b border-zinc-900">
									<tr>
										<th className="px-4 py-3 font-bold">
											<button
												onClick={() => {
													setSortOrder(sortOrder === 'desc' ? 'asc' : 'desc');
													setTotalCount(null);
												}}
												className="flex items-center gap-2 hover:text-white transition-colors"
											>
												CREATED AT
												{sortOrder === 'desc' ? (
													<svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
														<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
													</svg>
												) : (
													<svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
														<path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
													</svg>
												)}
											</button>
										</th>
										<th className="px-4 py-3 font-bold">NAME</th>
										<th className="px-4 py-3 font-bold">TYPE</th>
										<th className="px-4 py-3 font-bold">TERM</th>
										<th className="px-4 py-3 font-bold">SCOPE</th>
										<th className="px-4 py-3 font-bold">USAGE RELEASES</th>
										<th className="px-4 py-3 font-bold"></th>
									</tr>
								</thead>
								<tbody className="divide-y divide-zinc-900">
									{memoizedLicenses.map((license) => (
										<tr key={license.id} className="group hover:bg-zinc-900/40 transition-colors">
											<td className="px-4 py-3">
												<div className="text-zinc-500 font-mono text-xs">
													{license.created_at ? formatDate(license.created_at) : 'N/A'}
												</div>
											</td>
											<td className="px-4 py-3">
												<div className="flex flex-col gap-0.5">
													<button
														onClick={() => handleLicenseNameClick(license.id)}
														className="text-white font-bold tracking-wide hover:text-orange-500 transition-colors text-left"
													>
														{license.name}
													</button>
													{license.organizations?.name && (
														<span className="text-[10px] uppercase tracking-widest text-zinc-600">
															{license.organizations.name}
														</span>
													)}
												</div>
											</td>
											<td className="px-4 py-3">
												<div className="flex flex-col gap-1 items-start">
													<span className={`inline-flex items-center gap-1 px-2 py-1 rounded-sm text-[10px] font-bold uppercase tracking-wider ${
														license.type.toUpperCase() === 'CHANNEL' 
															? 'bg-rose-900/30 text-rose-500 border border-rose-900/50'
															: 'bg-yellow-900/30 text-yellow-500 border border-yellow-900/50'
													}`}>
														{license.type.toUpperCase() === 'CHANNEL' && (
															<Tv className="h-3 w-3" viewBox="0 0 24 24"></Tv>
														)}
														{license.type === 'CREATOR KEY' && (
															<svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
																<path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/>
															</svg>
														)}
														<span>{license.type.toUpperCase() === 'CHANNEL' ? 'Channel' : license.type === 'CREATOR KEY' ? 'Creator Key' : license.type}</span>
													</span>
													<div className="font-mono text-[10px] text-zinc-500">
														{license.type.toUpperCase() === 'CHANNEL' ? (
															<a
																href={`https://www.youtube.com/channel/${license.value}`}
																target="_blank"
																rel="noopener noreferrer"
																className="hover:text-white transition-colors"
															>
																{license.value}
															</a>
														) : (
															<span>{license.value}</span>
														)}
													</div>
												</div>
											</td>
											<td className="px-4 py-3">
												<div className="flex flex-col gap-0.5">
													<div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-zinc-500">
														<span>Start:</span>
														<span className="text-zinc-300 font-mono">{license.start_date}</span>
													</div>
													<div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-zinc-500">
														<span>End:</span>
														<span className={`font-mono ${
															!license.end_date 
																? 'text-emerald-500' 
																: 'text-zinc-300'
														}`}>
															{license.end_date || 'Perpetual'}
														</span>
													</div>
												</div>
											</td>
											<td className="px-4 py-3">
												<span className={`inline-flex items-center gap-1 px-2 py-1 rounded-sm text-[10px] font-bold uppercase tracking-wider ${
													license.scope === 'All'
														? 'bg-blue-900/30 text-blue-400 border border-blue-900/50'
														: 'bg-zinc-800 text-zinc-400 border border-zinc-700'
												}`}>
													{license.scope === 'All' ? 'All Claims' : license.scope === '1' ? 'Single Claim' : `Limited: ${license.scope}`}
												</span>
											</td>
											<td className="px-4 py-3">
												<div className="flex items-center gap-2">
													{loadingUsageCounts && usageReleaseCounts[license.id] === undefined ? (
														<Loader2 className="h-3 w-3 animate-spin text-orange-600" />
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
															className="text-white hover:text-orange-500 font-bold transition-colors"
														>
															{usageReleaseCounts[license.id] ?? 0}
														</button>
													)}
												</div>
											</td>
											<td className="px-4 py-3">
												{(license as any).deleting ? (
													<div className="group/revoking inline-flex items-center gap-2 px-3 py-1.5 rounded-sm bg-zinc-900 text-zinc-500 text-[10px] font-bold uppercase tracking-wider border border-zinc-800">
														<Loader2 className="h-3 w-3 animate-spin text-orange-600" />
														<span>Revoking</span>
														<div className="relative">
															<Info className="h-3 w-3 cursor-help" />
															<div className="absolute bottom-full right-0 mb-2 px-3 py-2 bg-zinc-800 text-white text-[10px] rounded-sm whitespace-nowrap opacity-0 invisible group-hover/revoking:opacity-100 group-hover/revoking:visible transition-opacity pointer-events-none z-50 border border-zinc-700">
																Deleting the license and activating previously released claims.
															</div>
														</div>
													</div>
												) : (
													<button 
														onClick={() => handleRevokeClick(license)}
														className="p-2 text-zinc-600 hover:text-rose-500 transition-colors flex items-center gap-2"
														title="Revoke License"
													>
														<svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
															<path d="M3 6h18"/>
															<path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/>
															<path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>
														</svg>
														<span className="text-[10px] font-bold uppercase tracking-wider">REVOKE</span>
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
							<div className="mt-8 pt-4 border-t border-zinc-900">
								<div className="flex items-center justify-between text-zinc-600 font-medium text-xs tracking-wide uppercase">
									<div>{renderLicensesCountText()}</div>
									<LicensesPagination />
								</div>
							</div>
						)}
					</div>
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
					<Loader2 className="h-8 w-8 animate-spin text-orange-600" />
				</div>
			) : (
				<>
					<div className="min-h-[600px]">
						{/* Filters */}
						<div className="flex flex-col gap-6">
                            <div className="flex items-end gap-6 flex-wrap">
                                {/* Search Filter */}
                                <div className="flex-1 min-w-[300px] max-w-sm">
                                    <label className="block text-[10px] font-bold uppercase tracking-widest text-orange-600 mb-2">
                                        <span className="inline-flex items-center gap-1">
                                            SEARCH
                                            <div className="relative group inline-flex">
                                                <Info className="h-3 w-3 text-zinc-500 cursor-help" />
                                                <div className="absolute left-full top-1/2 -translate-y-1/2 ml-2 px-3 py-2 bg-black border border-zinc-800 text-white text-xs rounded-sm shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 pointer-events-none z-10 normal-case w-96 text-center">
                                                    You can search by claim ID, video ID, asset ID, OR channel ID. These values must be exact.
                                                    <div className="absolute right-full top-1/2 -translate-y-1/2 -mr-1 border-4 border-transparent border-r-zinc-800"></div>
                                                </div>
                                            </div>
                                        </span>
                                    </label>
                                    <div className="relative group">
                                        <svg className="absolute left-0 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500 group-focus-within:text-white transition-colors" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
                                        <input
                                            value={searchQuery}
                                            onChange={(e) => handleSearchChange(e.target.value)}
                                            placeholder="SEARCH CLAIMS..."
                                            className="w-full h-[38px] bg-transparent border-b border-zinc-800 pl-8 pr-3 py-2 text-sm text-white placeholder-zinc-700 focus:outline-none focus:border-white transition-colors font-medium tracking-wide"
                                        />
                                    </div>
                                </div>
                                
                                {/* Date Filter */}
                                <div className="w-auto">
                                    <label className="block text-[10px] font-bold uppercase tracking-widest text-orange-600 mb-2">RELEASED DATE</label>
                                    <input
                                        type="date"
                                        value={filterDate}
                                        onChange={(e) => handleDateChange(e.target.value)}
                                        max={new Date().toISOString().split('T')[0]}
                                        className="h-[38px] bg-transparent border-b border-zinc-800 py-2 text-sm text-white focus:outline-none focus:border-white transition-colors font-medium tracking-wide [&::-webkit-calendar-picker-indicator]:invert [&::-webkit-calendar-picker-indicator]:opacity-50 [&::-webkit-calendar-picker-indicator]:hover:opacity-100"
                                    />
                                </div>

                                {/* Organization Filter */}
                                <div className="w-[200px] relative" ref={claimsFilterOrganizationDropdownRef}>
                                    <label className="block text-[10px] font-bold uppercase tracking-widest text-orange-600 mb-2">ORGANIZATION</label>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (!claimsFilterOrganizationDropdownOpen) {
                                                setClaimsFilterOrganizationSearch('');
                                            }
                                            setClaimsFilterOrganizationDropdownOpen(!claimsFilterOrganizationDropdownOpen);
                                        }}
                                        className="w-full h-[38px] bg-transparent border-b border-zinc-800 px-3 py-2 text-sm text-white focus:outline-none focus:border-white transition-colors font-medium tracking-wide text-left flex items-center justify-between"
                                    >
                                        <span className={claimsFilterOrganization ? 'text-white' : 'text-zinc-700'}>
                                            {claimsFilterOrganization ? claimsFilterOrganization.name : 'ALL ORGANIZATIONS'}
                                        </span>
                                        <svg className="h-4 w-4 text-zinc-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                        </svg>
                                    </button>
                                    {claimsFilterOrganizationDropdownOpen && (
                                        <div className="absolute z-10 mt-1 w-full bg-zinc-900 border border-zinc-800 rounded-sm shadow-lg max-h-64 overflow-hidden">
                                            {/* Search Input */}
                                            <div className="p-2 border-b border-zinc-800">
                                                <input
                                                    type="text"
                                                    value={claimsFilterOrganizationSearch}
                                                    onChange={(e) => setClaimsFilterOrganizationSearch(e.target.value)}
                                                    placeholder="Search organizations..."
                                                    className="w-full px-3 py-2 bg-black border border-zinc-700 rounded-sm text-white placeholder-zinc-600 focus:outline-none focus:border-orange-500 text-sm"
                                                    autoFocus
                                                />
                                            </div>
                                            {/* Options List */}
                                            <div className="max-h-48 overflow-y-auto">
                                                {/* All Organizations Option */}
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setClaimsFilterOrganization(null);
                                                        setClaimsFilterOrganizationDropdownOpen(false);
                                                        setClaimsFilterOrganizationSearch('');
                                                        fetchOrganizations('');
                                                        setPageNumber(1);
                                                        setInitialTotal(null);
                                                    }}
                                                    className={`w-full text-left px-4 py-2.5 text-sm transition-colors ${
                                                        !claimsFilterOrganization
                                                            ? 'bg-orange-900/20 text-orange-400'
                                                            : 'text-zinc-300 hover:bg-zinc-800'
                                                    }`}
                                                >
                                                    All Organizations
                                                </button>
                                                {organizations.length === 0 ? (
                                                    <div className="px-4 py-3 text-sm text-zinc-500 text-center">
                                                        {loadingOrganizations ? 'Loading...' : 'No organizations found'}
                                                    </div>
                                                ) : (
                                                    organizations.map((org) => (
                                                        <button
                                                            key={org.id}
                                                            type="button"
                                                            onClick={() => {
                                                                setClaimsFilterOrganization(org);
                                                                setClaimsFilterOrganizationDropdownOpen(false);
                                                                setClaimsFilterOrganizationSearch('');
                                                                fetchOrganizations('');
                                                                setPageNumber(1);
                                                                setInitialTotal(null);
                                                            }}
                                                            className={`w-full text-left px-4 py-2.5 text-sm transition-colors ${
                                                                claimsFilterOrganization?.id === org.id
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

                                {/* Type Filter */}
                                <div className="w-auto">
                                    <label className="block text-[10px] font-bold uppercase tracking-widest text-orange-600 mb-2">TYPE</label>
                                    <select
                                        value={filterSource}
                                        onChange={(e) => {
                                            const newSource = e.target.value;
                                            setFilterSource(newSource);
                                            setPageNumber(1);
                                            setInitialTotal(null);
                                            if (newSource !== 'License') {
                                                setFilterLicense('All');
                                                setLicenseFilterName(null);
                                            }
                                        }}
                                        className="h-[38px] bg-zinc-900 border border-zinc-800 text-white text-sm rounded-sm px-3 py-2 focus:outline-none focus:border-zinc-600 cursor-pointer min-w-[120px]"
                                    >
                                        <option value="Any">Any</option>
                                        <option value="Manual">Manual</option>
                                        <option value="License">License</option>
                                    </select>
                                </div>
                                
                                {/* License Filter */}
                                {filterSource === 'License' && (
                                    <div className="w-auto">
                                         <label className="block text-[10px] font-bold uppercase tracking-widest text-orange-600 mb-2">LICENSE</label>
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

                                {/* Download CSV */}
                                <div className="ml-auto">
                                    <label className="block text-[10px] font-bold uppercase tracking-widest text-orange-600 mb-2 select-none">ACTION</label>
                                    <button
                                        onClick={() => {
                                            const params = new URLSearchParams();
                                            if (searchQuery) params.append('search', searchQuery);
                                            if (filterSource !== 'Any') params.append('source', filterSource);
                                            if (filterDate) params.append('date', filterDate);
                                            if (filterSource === 'License' && filterLicense !== 'All') params.append('license', filterLicense);
                                            if (claimsFilterOrganization?.id) params.append('organization', claimsFilterOrganization.id);
                                            const url = `/api/download/released-claims${params.toString() ? `?${params.toString()}` : ''}`;
                                            window.location.href = url;
                                        }}
                                        className="h-[38px] px-4 rounded-sm border border-zinc-800 bg-zinc-900 text-white text-xs font-bold uppercase tracking-widest hover:bg-zinc-800 hover:border-zinc-700 transition-colors focus:outline-none flex items-center justify-center gap-2"
                                        title="Download CSV"
                                    >
                                        <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                                            <polyline points="7 10 12 15 17 10"/>
                                            <line x1="12" y1="15" x2="12" y2="3"/>
                                        </svg>
                                        <span>Download CSV</span>
                                    </button>
                                </div>
                            </div>
                            
                            <div className="flex items-center justify-between">
                                {/* Clear Filters */}
                                {(filterDate || searchQuery || filterSource !== 'Any' || claimsFilterOrganization) && (
                                    <button
                                        onClick={() => {
                                            clearingFiltersRef.current = true;
                                            if (debounceTimerRef.current) {
                                                clearTimeout(debounceTimerRef.current);
                                                debounceTimerRef.current = null;
                                            }
                                            if (searchDebounceTimerRef.current) {
                                                clearTimeout(searchDebounceTimerRef.current);
                                                searchDebounceTimerRef.current = null;
                                            }
                                            setFilterDate('');
                                            setFilterSource('Any');
                                            setFilterLicense('All');
                                            setLicenseFilterName(null);
                                            setSearchQuery('');
                                            setClaimsFilterOrganization(null);
                                            setPageNumber(1);
                                            setInitialTotal(null);
                                            setIsDebouncing(false);
                                            loadClaims(undefined, undefined, undefined, undefined, undefined, undefined, undefined).finally(() => {
                                                clearingFiltersRef.current = false;
                                            });
                                        }}
                                        className="text-[10px] font-bold uppercase tracking-widest text-rose-500 hover:text-rose-400 flex items-center gap-2 transition-colors"
                                    >
                                        <X className="h-3 w-3" />
                                        Clear Filters
                                    </button>
                                )}
                            </div>
						</div>
					
                        {/* Claims Content */}
                        <div className="min-h-[300px]">
                            {/* Top Pagination */}
                            <div className="px-1 py-4 mb-4 border-b border-zinc-900">
                                <div className="flex items-center justify-between text-zinc-500 font-medium text-xs tracking-wide uppercase">
                                    <div>{!loadingClaims && !isDebouncing && claims.length === 0 ? 'No Released Claims' : renderCountText()}</div>
                                    {!loadingClaims && !isDebouncing && claims && claims.length > 0 && <Pagination />}
                                </div>
                            </div>

                            {(loadingClaims || isDebouncing) ? (
                                <div className="flex items-center justify-center py-12">
                                    <Loader2 className="h-6 w-6 animate-spin text-orange-600" />
                                </div>
                            ) : claimsError ? (
                                <div className="flex items-center justify-center py-12 text-rose-500 font-bold uppercase tracking-wide">
                                    {claimsError}
                                </div>
                            ) : claims.length === 0 ? (
                                <div className="p-12 text-center text-zinc-600 font-bold uppercase tracking-wide">
                                    <Shield className="h-12 w-12 mx-auto mb-4 opacity-50" />
                                    <p>No Claims Found</p>
                                </div>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-sm text-left">
                                        <thead className="text-[10px] uppercase tracking-widest text-zinc-600 border-b border-zinc-900">
                                            <tr>
                                                <th className="px-4 py-3 font-bold">DATE</th>
                                                <th className="px-4 py-3 font-bold">CLAIM</th>
                                                <th className="px-4 py-3 font-bold">VIDEO</th>
                                                <th className="px-4 py-3 font-bold">CHANNEL</th>
                                                <th className="px-4 py-3 font-bold">SOURCE</th>
                                                <th className="px-4 py-3 font-bold">STATUS</th>
                                                <th className="px-4 py-3 font-bold">ACTIONS</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-zinc-900">
                                            {claims.map((claim) => (
                                                <tr key={claim.claim_id} className="group hover:bg-zinc-900/40 transition-colors">
                                                    <td className="px-4 py-3">
                                                        <div className="flex flex-col gap-0.5">
                                                            <div className="text-zinc-400 font-mono text-xs">
                                                                <span className="text-[10px] text-zinc-600 uppercase mr-1">Released:</span>
                                                                {formatDate(claim.created_at)}
                                                            </div>
                                                            <div className="text-zinc-500 font-mono text-[10px]">
                                                                <span className="text-[10px] text-zinc-600 uppercase mr-1">Origin:</span>
                                                                {formatDateUTC(claim.claim_created_date)}
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <div className="flex flex-col gap-0.5">
                                                            <div className="text-white font-mono text-xs"> 
                                                                {claim.claim_id || '—'}
                                                            </div>
                                                            <div className="text-zinc-500 font-mono text-[10px]">Asset ID: 
                                                                {claim.asset_id || '—'}
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="px-4 py-3 max-w-[200px]">
                                                        <div className="flex flex-col gap-0.5">
                                                            {claim.video_id ? (
                                                                <a
                                                                    href={`https://www.youtube.com/watch?v=${claim.video_id}`}
                                                                    target="_blank"
                                                                    rel="noopener noreferrer"
                                                                    className="text-white font-medium hover:text-orange-500 transition-colors truncate"
                                                                    title={claim.video_title}
                                                                >
                                                                    {claim.video_title || '—'}
                                                                </a>
                                                            ) : (
                                                                <div className="text-white font-medium truncate" title={claim.video_title}>
                                                                    {claim.video_title || '—'}
                                                                </div>
                                                            )}
                                                            <div className="text-zinc-500 font-mono text-[10px]">Video ID: 
                                                                {claim.video_id || '—'}
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="px-4 py-3 max-w-[150px]">
                                                        <div className="flex flex-col gap-0.5">
                                                            <a
                                                                href={`https://www.youtube.com/channel/${claim.channel_id}`}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="text-zinc-300 font-medium hover:text-orange-500 transition-colors truncate"
                                                                title={claim.channel_display_name}
                                                            >
                                                                {claim.channel_display_name || ""}
                                                            </a>                       
															<a
																href={`https://www.youtube.com/channel/${claim.channel_id}`}
																target="_blank"
																rel="noopener noreferrer"
																className="text-zinc-600 font-mono text-[10px] truncate hover:text-white transition-colors"
															>
																{claim.channel_id || '—'}
															</a>
                                                        </div>
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <div className="text-xs">
                                                            {claim.source === 'License' && claim.licenses?.name && claim.license_id 
                                                                ? (
                                                                    <div className="flex flex-col gap-0.5">
                                                                        <div className="text-zinc-400 font-mono text-xs">
                                                                            <span className="text-[10px] text-zinc-600 uppercase mr-1">License:</span>
                                                                            <button
                                                                                onClick={() => {
                                                                                    handleLicenseNameClick(claim.license_id!);
                                                                                }}
                                                                                className="text-blue-500 hover:text-orange-500 transition-colors font-medium"
                                                                                title={claim.licenses.name}
                                                                            >
                                                                                {claim.licenses.name.length > 20 ? `${claim.licenses.name.substring(0, 20)}...` : claim.licenses.name}
                                                                            </button>
                                                                        </div>
                                                                        {claim.licenses.organizations?.name && (
                                                                            <div className="text-zinc-500 font-mono text-[10px]">
                                                                                <span className="text-[10px] text-zinc-600 uppercase mr-1">Org:</span>
                                                                                {claim.licenses.organizations.name}
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                )
                                                                : <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-zinc-800 text-zinc-400 text-[10px] font-bold uppercase tracking-wider">{claim.source || 'Manual'}</span>}
                                                        </div>
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <span className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-sm text-[10px] font-bold uppercase tracking-wider ${
                                                            (claim.claim_status === 'ACTIVE' || (claim.claim_status == null && claim.manually_reclaimed))
                                                                ? 'bg-orange-900/30 text-orange-600 border border-orange-900/50'
                                                                : claim.claim_status === 'Released'
                                                                ? 'bg-emerald-900/30 text-emerald-500 border border-emerald-900/50'
                                                                : claim.claim_status === 'Potential'
                                                                ? 'bg-yellow-900/30 text-yellow-500 border border-yellow-900/50'
                                                                : 'bg-zinc-800 text-zinc-400 border border-zinc-700'
                                                        }`}>
                                                            {claim.claim_status ?? (claim.manually_reclaimed ? 'ACTIVE' : 'INACTIVE')}
                                                        </span>
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <div className="flex items-center gap-2">
                                                            {claim.claim_status === 'ACTIVE' && claim.manually_reclaimed ? (
                                                                <button 
                                                                    onClick={() => handleReleaseClick(claim)}
                                                                    disabled={releasingClaim && claimToReleaseConfirm?.claim_id === claim.claim_id}
                                                                    className="text-[10px] font-bold uppercase tracking-wide bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white px-3 py-1.5 rounded-sm transition-colors border border-zinc-700 disabled:opacity-50"
                                                                >
                                                                    {releasingClaim && claimToReleaseConfirm?.claim_id === claim.claim_id ? (
                                                                        <Loader2 className="h-3 w-3 animate-spin" />
                                                                    ) : "Release"}
                                                                </button>
                                                            ) : (
                                                                <>
                                                                    {claim.claim_status === 'ACTIVE' && (
                                                                        <button 
                                                                            onClick={() => handleReleaseClick(claim)}
                                                                            disabled={releasingClaim && claimToReleaseConfirm?.claim_id === claim.claim_id}
                                                                            className="text-[10px] font-bold uppercase tracking-wide bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white px-3 py-1.5 rounded-sm transition-colors border border-zinc-700 disabled:opacity-50"
                                                                        >
                                                                            {releasingClaim && claimToReleaseConfirm?.claim_id === claim.claim_id ? (
                                                                                <Loader2 className="h-3 w-3 animate-spin" />
                                                                            ) : "Release"}
                                                                        </button>
                                                                    )}
                                                                    {claim.claim_status === 'Potential' && (
                                                                        <>
                                                                            <button className="text-[10px] font-bold uppercase tracking-wide bg-rose-600 hover:bg-rose-500 text-white px-3 py-1.5 rounded-sm transition-colors">
                                                                                Confirm
                                                                            </button>
                                                                            <button className="text-[10px] font-bold uppercase tracking-wide bg-zinc-800 hover:bg-zinc-700 text-zinc-300 px-3 py-1.5 rounded-sm transition-colors border border-zinc-700">
                                                                                Ignore
                                                                            </button>
                                                                        </>
                                                                    )}
                                                                    <button 
                                                                        onClick={() => handleReclaimClick(claim)}
                                                                        disabled={reclaimingIds.has(claim.claim_id)}
                                                                        className="text-[10px] font-bold uppercase tracking-wide bg-orange-900/30 text-orange-600 border border-orange-900/50 hover:bg-orange-800 hover:text-white px-3 py-1.5 rounded-sm transition-colors border border-orange-700 disabled:opacity-50"
                                                                    >
                                                                        {reclaimingIds.has(claim.claim_id) ? (
                                                                            <Loader2 className="h-3 w-3 animate-spin" />
                                                                        ) : "Reclaim"}
                                                                    </button>
                                                                </>
                                                            )}
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}

                             {/* Bottom Pagination */}
                            {!loadingClaims && !isDebouncing && claims && claims.length > 0 && (
                                <div className="mt-8 pt-4 border-t border-zinc-900">
                                    <div className="flex items-center justify-between text-zinc-600 font-medium text-xs tracking-wide uppercase">
                                        <div>{renderCountText()}</div>
                                        <Pagination />
                                    </div>
                                </div>
                            )}
                        </div>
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
					<Loader2 className="h-8 w-8 animate-spin text-orange-600" />
				</div>
			) : (
			<div className="min-h-[600px]">
						<div className="text-center mb-8">
							<Shield className="h-10 w-10 mx-auto mb-3 text-orange-600" />
							<h3 className="text-lg font-bold uppercase tracking-wide text-white">Manual Claim Release</h3>
							<p className="text-xs text-zinc-500 mt-1 uppercase tracking-wider">
								Search for a claim by video ID, claim ID, asset ID, or channel ID to manually release it
							</p>
						</div>

<div className="relative max-w-2xl mx-auto" ref={manualDropdownRef}>
							<div className="relative group">
								<svg className="absolute left-0 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500 group-focus-within:text-white transition-colors" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
								<input
									type="text"
									value={manualSearchQuery}
									onChange={(e) => handleManualSearchChange(e.target.value)}
									placeholder="SEARCH CLAIMS..."
									className="w-full bg-transparent border-b border-zinc-800 pl-8 pr-3 py-2 text-sm text-white placeholder-zinc-700 focus:outline-none focus:border-white transition-colors font-medium tracking-wide"
								/>
								{loadingManualSearch && (
									<div className="absolute inset-y-0 right-0 pr-3 flex items-center">
										<Loader2 className="h-4 w-4 animate-spin text-orange-600" />
									</div>
								)}
							</div>

							{/* Dropdown Results */}
							{showManualDropdown && manualSearchResults.length > 0 && (
								<div className="absolute top-full left-0 right-0 mt-2 rounded-sm border border-zinc-800 bg-zinc-900 shadow-xl z-20 max-h-96 overflow-y-auto">
									{manualSearchResults.map((result) => (
										<div
											key={result.claim_id}
											className="p-4 hover:bg-zinc-800 transition-colors border-b border-zinc-800 last:border-b-0 cursor-pointer"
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
														<div className="text-sm font-bold text-white mb-1 uppercase tracking-wide">
															{truncateText(result.video_title, 75)}
														</div>
														<div className="text-[10px] text-zinc-500 font-mono">
															VIDEO ID: {result.video_id}
														</div>
													</div>
													<Tv className="h-5 w-5 text-red-600 flex-shrink-0" />
												</div>
												
												<div className="flex items-center gap-4 text-[10px] text-zinc-400">
													<div className="flex items-center gap-1.5 uppercase tracking-wider">
														<svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor">
															<path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
														</svg>
														<span>
															{result.channel_display_name || '[CHANNEL UNKNOWN]'}
														</span>
													</div>
													<div className="font-mono text-zinc-600">
														{result.channel_id}
													</div>
												</div>

												<div className="flex items-center flex-wrap gap-2 pt-1">
													<span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm text-[10px] font-bold tracking-wider bg-zinc-800 text-zinc-400 border border-zinc-700">
														<Shield className="h-3 w-3" />
														Claim: {result.claim_id}
													</span>
													{result.asset_id && (
														<span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm text-[10px] font-bold uppercase tracking-wider bg-zinc-800 text-zinc-500 border border-zinc-700">
															Asset: {result.asset_id}
														</span>
													)}
													{result.isrc && result.isrc !== '' && (
														<span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm text-[10px] font-bold uppercase tracking-wider bg-zinc-800 text-zinc-500 border border-zinc-700">
															ISRC: {result.isrc}
														</span>
													)}
													{result.upc && result.upc !== '' && (
														<span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm text-[10px] font-bold uppercase tracking-wider bg-zinc-800 text-zinc-500 border border-zinc-700">
															UPC: {result.upc}
														</span>
													)}
												</div>
												{(result.asset_title || result.artist) && (
													<div className="flex items-center gap-4 pt-1 text-[10px]">
														{result.asset_title && (
															<div className="flex items-center gap-1">
																<span className="text-zinc-600 uppercase tracking-wider">Asset Title:</span>
																<span className="text-zinc-300 font-medium">{result.asset_title}</span>
															</div>
														)}
														{result.artist && (
															<div className="flex items-center gap-1">
																<span className="text-zinc-600 uppercase tracking-wider">Artist:</span>
																<span className="text-zinc-300 font-medium">{result.artist}</span>
															</div>
														)}
													</div>
												)}
											</div>
										</div>
									))}
								</div>
							)}

							{/* No Results Message */}
							{showManualDropdown && !loadingManualSearch && manualSearchResults.length === 0 && manualSearchQuery.trim() && (
								<div className="absolute top-full left-0 right-0 mt-2 rounded-sm border border-zinc-800 bg-zinc-900 shadow-xl z-20 p-4 text-center">
									<p className="text-xs font-bold uppercase tracking-wide text-zinc-500">No claims found</p>
								</div>
							)}
						</div>
			</div>
			)}
			</>
		)}

			{/* Create License Dialog */}
			{isDialogOpen && (
				<div style={{ marginTop: "0px" }} className="fixed inset-0 z-[100] flex items-start justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
					<div className="w-full max-w-md rounded-none border border-zinc-800 bg-black shadow-2xl my-8">
						{/* Dialog Header */}
						<div className="flex items-center justify-between px-8 py-6 border-b border-zinc-800">
							<div className="flex items-center gap-3">
								<div className="flex h-10 w-10 items-center justify-center rounded-sm bg-orange-900/20 text-orange-600">
									<Shield className="h-5 w-5" />
								</div>
								<h2 className="text-xl font-bold uppercase text-white tracking-wide">Create License</h2>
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
							{/* License Name */}
							<div>
								<label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
									License Name <span className="text-red-500">*</span>
								</label>
								<input
									type="text"
									value={licenseName}
									onChange={(e) => setLicenseName(e.target.value)}
									placeholder="e.g. Red Bull Campaign 2024"
									required
									className="w-full px-4 py-2.5 bg-zinc-900 border border-zinc-800 rounded-sm text-white placeholder-zinc-600 focus:outline-none focus:border-orange-500 transition-colors text-sm"
								/>
							</div>

							{/* Organization */}
							<div className="relative" ref={organizationDropdownRef}>
								<label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
									Organization <span className="text-red-500">*</span>
								</label>
								<button
									type="button"
									onClick={() => setOrganizationDropdownOpen(!organizationDropdownOpen)}
									className="w-full px-4 py-2.5 bg-zinc-900 border border-zinc-800 rounded-sm text-white focus:outline-none focus:border-orange-500 transition-colors text-sm appearance-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed text-left flex items-center justify-between"
								>
									<span className={selectedOrganization ? 'text-white' : 'text-zinc-500'}>
										{selectedOrganization ? selectedOrganization.name : 'Select an organization'}
									</span>
									<svg className="h-4 w-4 text-zinc-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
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

							{/* License Type */}
							<div>
								<label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
									License Type
								</label>
								<div className="flex flex-col items-center justify-center gap-2 px-4 py-3 rounded-sm border border-orange-500/30 bg-orange-900/10 text-orange-500">
									<Tv className="h-5 w-5" />
									<span className="text-[10px] font-bold uppercase tracking-wider">Channel</span>
								</div>
							</div>

							{/* Channel ID / URL */}
							<div>
								<label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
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
									className={`w-full px-4 py-2.5 bg-zinc-900 border rounded-sm text-white placeholder-zinc-600 focus:outline-none transition-colors text-sm font-mono ${
										channelIdError 
											? 'border-red-900/50 focus:border-red-500' 
											: 'border-zinc-800 focus:border-orange-500'
									}`}
								/>
								{channelIdError ? (
									<p className="mt-2 text-[10px] font-medium text-red-500 flex items-start gap-1">
										<svg className="h-3 w-3 mt-0.5 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
											<circle cx="12" cy="12" r="10"/>
											<line x1="12" y1="8" x2="12" y2="12"/>
											<line x1="12" y1="16" x2="12.01" y2="16"/>
										</svg>
										<span>{channelIdError}</span>
									</p>
								) : (
									<p className="mt-2 text-[10px] text-zinc-500 flex items-start gap-1 tracking-wide">
										<svg className="h-3 w-3 mt-0.5 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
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
									<label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
										Start Date <span className="text-red-500">*</span>
									</label>
									<input
										type="date"
										value={startDate}
										onChange={(e) => setStartDate(e.target.value)}
										required
										className="w-full px-4 py-2.5 bg-zinc-900 border border-zinc-800 rounded-sm text-white placeholder-zinc-600 focus:outline-none focus:border-orange-500 transition-colors text-sm [&::-webkit-calendar-picker-indicator]:invert [&::-webkit-calendar-picker-indicator]:opacity-70"
									/>
								</div>
								<div>
									<label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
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
										className="w-full px-4 py-2.5 bg-zinc-900 border border-zinc-800 rounded-sm text-white placeholder-zinc-600 focus:outline-none focus:border-orange-500 transition-colors text-sm [&::-webkit-calendar-picker-indicator]:invert [&::-webkit-calendar-picker-indicator]:opacity-70"
									/>
								</div>
							</div>

							{/* License Scope */}
							<div>
								<label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
									License Scope <span className="text-red-500">*</span>
								</label>
								<div className="flex gap-3 items-start">
									<select
										value={licenseScope}
										onChange={(e) => setLicenseScope(e.target.value)}
										required
										className="flex-1 px-4 py-2.5 bg-zinc-900 border border-zinc-800 rounded-sm text-white focus:outline-none focus:border-orange-500 transition-colors text-sm appearance-none cursor-pointer"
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
												className="w-full px-3 py-2.5 bg-zinc-900 border border-zinc-800 rounded-sm text-white placeholder-zinc-600 focus:outline-none focus:border-orange-500 transition-colors text-sm text-center"
											/>
										</div>
									)}
								</div>
							</div>
						</div>

						{/* Dialog Footer */}
						<div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-zinc-800">
							<button
								onClick={() => setIsDialogOpen(false)}
								disabled={creatingLicense}
								className="px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-zinc-500 hover:text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
							>
								Cancel
							</button>
							<button
								onClick={handleCreateLicense}
								disabled={creatingLicense || !licenseName.trim() || !channelId.trim() || !startDate || !selectedOrganization || !!channelIdError}
								className="inline-flex items-center gap-2 px-6 py-2 bg-orange-600 hover:bg-orange-700 text-white text-[10px] font-bold uppercase tracking-widest rounded-sm shadow-none focus:outline-none transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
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
				<div style={{ marginTop: "0px" }} className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
					<div className="w-full max-w-md rounded-none border border-zinc-800 bg-black shadow-2xl">
						{/* Dialog Header */}
						<div className="flex items-center justify-between px-8 py-6 border-b border-zinc-800">
							<div className="flex items-center gap-3">
								<div className="flex h-10 w-10 items-center justify-center rounded-sm bg-orange-900/20 text-orange-600">
									<Shield className="h-5 w-5" />
								</div>
								<h2 className="text-xl font-bold uppercase text-white tracking-wide">Confirm Reclaim</h2>
							</div>
							<button
								onClick={handleReclaimCancel}
								className="text-zinc-500 hover:text-white transition-colors p-1"
							>
								<X className="h-6 w-6" />
							</button>
						</div>

						{/* Dialog Body */}
						<div className="px-6 py-5">
							<p className="text-sm text-zinc-400 mb-6">
								Are you sure you want to reclaim this released claim? This action will restore the claim.
							</p>
							<div className="bg-zinc-900 border border-zinc-800 rounded-sm p-4 space-y-3">
								<div className="flex flex-col gap-1">
									<span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Video</span>
									<span className="text-sm text-white">{claimToReclaim.video_title || '—'}</span>
								</div>
								<div className="flex flex-col gap-1">
									<span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Video ID</span>
									<span className="text-sm font-mono text-white">{claimToReclaim.video_id || '—'}</span>
								</div>
								<div className="flex flex-col gap-1">
									<span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Claim ID</span>
									<span className="text-sm font-mono text-white">{claimToReclaim.claim_id}</span>
								</div>
								{claimToReclaim.asset_id && (
									<div className="flex flex-col gap-1">
										<span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Asset ID</span>
										<span className="text-sm font-mono text-white">{claimToReclaim.asset_id}</span>
									</div>
								)}
							</div>
						</div>

						{/* Dialog Footer */}
						<div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-zinc-800">
							<button
								onClick={handleReclaimCancel}
								className="px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-zinc-500 hover:text-white transition-colors"
							>
								Cancel
							</button>
							<button
								onClick={handleReclaimConfirm}
								className="inline-flex items-center gap-2 px-6 py-2 bg-orange-600 hover:bg-orange-700 text-white text-[10px] font-bold uppercase tracking-widest rounded-sm shadow-none focus:outline-none transition-colors"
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
				<div style={{ marginTop: "0px" }} className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-start justify-center z-50 p-4 overflow-y-auto">
					<div className="bg-black rounded-none border border-zinc-800 shadow-2xl w-full max-w-md my-8">
						{/* Dialog Header */}
						<div className="flex items-center justify-between px-8 py-6 border-b border-zinc-800">
							<div className="flex items-center gap-3">
								<div className="h-10 w-10 flex items-center justify-center rounded-sm bg-orange-900/20 text-orange-600">
									<Shield className="h-5 w-5" />
								</div>
								<h2 className="text-xl font-bold uppercase text-white tracking-wide">Confirm Release</h2>
							</div>
							<button
								onClick={handleReleaseCancel}
								className="text-zinc-500 hover:text-white transition-colors p-1"
							>
								<X className="h-6 w-6" />
							</button>
						</div>

						{/* Dialog Body */}
						<div className="px-6 py-5">
							<p className="text-sm font-medium text-zinc-400 mb-6 leading-relaxed">
								Are you sure you want to release this claim? This action will re-release the claim on the YouTube.
							</p>
							<div className="space-y-6">
								<div className="flex flex-col gap-1">
									<span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Video</span>
									<span className="text-sm font-bold text-white tracking-wide">{claimToReleaseConfirm.video_title || '—'}</span>
								</div>
								<div className="flex flex-col gap-1">
									<span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Video ID</span>
									<span className="text-sm font-mono text-zinc-300">{claimToReleaseConfirm.video_id || '—'}</span>
								</div>
								<div className="flex flex-col gap-1">
									<span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Claim ID</span>
									<span className="text-sm font-mono text-zinc-300">{claimToReleaseConfirm.claim_id}</span>
								</div>
								{claimToReleaseConfirm.asset_id && (
									<div className="flex flex-col gap-1">
										<span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Asset ID</span>
										<span className="text-sm font-mono text-zinc-300">{claimToReleaseConfirm.asset_id}</span>
									</div>
								)}
							</div>
						</div>

						{/* Dialog Footer */}
						<div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-zinc-800">
							<button
								onClick={handleReleaseCancel}
								disabled={releasingClaim}
								className="px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-zinc-500 hover:text-white transition-colors disabled:opacity-50"
							>
								Cancel
							</button>
							<button
								onClick={handleReleaseConfirm}
								disabled={releasingClaim}
								className="inline-flex items-center gap-2 px-6 py-2 bg-orange-600 hover:bg-orange-700 text-white text-[10px] font-bold uppercase tracking-widest rounded-sm shadow-none focus:outline-none transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
							>
								{releasingClaim ? (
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

			{/* Manual Release Confirmation Dialog */}
			{manualReleaseDialogOpen && claimToRelease && (
				<div style={{ marginTop: "0px" }} className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-start justify-center z-50 p-4 overflow-y-auto">
					<div className="bg-black rounded-none border border-zinc-800 shadow-2xl w-full max-w-md my-8">
						{/* Dialog Header */}
						<div className="flex items-center justify-between px-8 py-6 border-b border-zinc-800">
							<div className="flex items-center gap-3">
								<div className="h-10 w-10 flex items-center justify-center rounded-sm bg-orange-900/20 text-orange-600">
									<Shield className="h-5 w-5" />
								</div>
								<h2 className="text-xl font-bold uppercase text-white tracking-wide">Confirm Manual Release</h2>
							</div>
							<button
								onClick={() => {
									setManualReleaseDialogOpen(false);
									setClaimToRelease(null);
								}}
								disabled={releasingManual}
								className="text-zinc-500 hover:text-white transition-colors p-1"
							>
								<X className="h-6 w-6" />
							</button>
						</div>

						{/* Dialog Body */}
						<div className="px-6 py-5">
							<p className="text-sm font-medium text-zinc-400 mb-6 leading-relaxed">
								Are you sure you want to manually release this claim? This will release the claim on this video.
							</p>
							<div className="flex gap-8">
								{/* Left column */}
								<div className="flex-1 space-y-6">
									<div className="flex flex-col gap-1">
										<span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Video</span>
										<span className="text-sm font-bold text-white tracking-wide">{claimToRelease.video_title || '—'}</span>
									</div>
									<div className="flex flex-col gap-1">
										<span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Video ID</span>
										<span className="text-sm font-mono text-zinc-300">{claimToRelease.video_id || '—'}</span>
									</div>
									<div className="flex flex-col gap-1">
										<span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Claim ID</span>
										<span className="text-sm font-mono text-zinc-300">{claimToRelease.claim_id}</span>
									</div>
									{claimToRelease.asset_id && (
										<div className="flex flex-col gap-1">
											<span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Asset ID</span>
											<span className="text-sm font-mono text-zinc-300">{claimToRelease.asset_id}</span>
										</div>
									)}
									{claimToRelease.channel_display_name && (
										<div className="flex flex-col gap-1">
											<span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Channel</span>
											<span className="text-sm text-zinc-300">{claimToRelease.channel_display_name}</span>
										</div>
									)}
								</div>
								{/* Right column — asset metadata */}
								{((claimToRelease as any).asset_title || (claimToRelease as any).artist || (claimToRelease as any).isrc || (claimToRelease as any).upc) && (
									<div className="flex-1 space-y-6">
										{(claimToRelease as any).asset_title && (
											<div className="flex flex-col gap-1">
												<span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Asset Title</span>
												<span className="text-sm text-zinc-300">{(claimToRelease as any).asset_title}</span>
											</div>
										)}
										{(claimToRelease as any).artist && (
											<div className="flex flex-col gap-1">
												<span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Artist</span>
												<span className="text-sm text-zinc-300">{(claimToRelease as any).artist}</span>
											</div>
										)}
										{(claimToRelease as any).isrc && (
											<div className="flex flex-col gap-1">
												<span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">ISRC</span>
												<span className="text-sm font-mono text-zinc-300">{(claimToRelease as any).isrc}</span>
											</div>
										)}
										{(claimToRelease as any).upc && (
											<div className="flex flex-col gap-1">
												<span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">UPC</span>
												<span className="text-sm font-mono text-zinc-300">{(claimToRelease as any).upc}</span>
											</div>
										)}
									</div>
								)}
							</div>
						</div>

						{/* Dialog Footer */}
						<div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-zinc-800">
							<button
								onClick={() => {
									setManualReleaseDialogOpen(false);
									setClaimToRelease(null);
								}}
								disabled={releasingManual}
								className="px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-zinc-500 hover:text-white transition-colors disabled:opacity-50"
							>
								Cancel
							</button>
							<button
								onClick={handleManualReleaseConfirm}
								disabled={releasingManual}
								className="inline-flex items-center gap-2 px-6 py-2 bg-orange-600 hover:bg-orange-700 text-white text-[10px] font-bold uppercase tracking-widest rounded-sm shadow-none focus:outline-none transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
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
				<div style={{ marginTop: "0px" }} className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-start justify-center z-50 p-4 overflow-y-auto">
					<div className="bg-black rounded-none border border-zinc-800 shadow-2xl w-full max-w-md my-8">
						{/* Dialog Header */}
						<div className="flex items-center justify-between px-8 py-6 border-b border-zinc-800">
							<div className="flex items-center gap-3">
								<div className="h-10 w-10 flex items-center justify-center rounded-sm bg-red-900/20 text-red-600">
									<svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
										<path d="M3 6h18"/>
										<path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/>
										<path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>
									</svg>
								</div>
								<h2 className="text-xl font-bold uppercase text-white tracking-wide">Revoke License</h2>
							</div>
							<button
								onClick={handleRevokeCancel}
								className="text-zinc-500 hover:text-white transition-colors p-1"
							>
								<X className="h-6 w-6" />
							</button>
						</div>

						{/* Dialog Body */}
						<div className="px-6 py-5">
							<p className="text-sm font-medium text-zinc-400 mb-6 leading-relaxed">
								Are you sure you want to revoke this license? All their released claims will be reclaimed.
							</p>
							<div className="space-y-6">
								<div className="flex flex-col gap-1">
									<span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">License Name</span>
									<span className="text-sm font-bold text-white tracking-wide">{licenseToRevoke.name}</span>
								</div>
								<div className="flex flex-col gap-1">
									<span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Type</span>
									<span className="text-sm font-mono text-zinc-300">{licenseToRevoke.type}</span>
								</div>
								<div className="flex flex-col gap-1">
									<span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Target / Key</span>
									<span className="text-sm font-mono text-zinc-300">{licenseToRevoke.value}</span>
								</div>
								<div className="flex flex-col gap-1">
									<span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Scope</span>
									<span className="text-sm font-mono text-zinc-300">
										{licenseToRevoke.scope === 'All' ? 'All Claims' : licenseToRevoke.scope === '1' ? 'Single Claim' : `Limited Claims: ${licenseToRevoke.scope}`}
									</span>
								</div>
							</div>
						</div>

						{/* Dialog Footer */}
						<div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-zinc-800">
							<button
								onClick={handleRevokeCancel}
								disabled={revokingLicense}
								className="px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-zinc-500 hover:text-white transition-colors disabled:opacity-50"
							>
								Cancel
							</button>
							<button
								onClick={handleRevokeConfirm}
								disabled={revokingLicense}
								className="inline-flex items-center gap-2 px-6 py-2 bg-red-600 hover:bg-red-700 text-white text-[10px] font-bold uppercase tracking-widest rounded-sm shadow-none focus:outline-none transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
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
				<div style={{ marginTop: "0px" }} className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-start justify-center z-50 p-4 overflow-y-auto">
					<div className="bg-black rounded-none border border-zinc-800 shadow-2xl w-full max-w-lg my-8">
						{/* Dialog Header */}
						<div className="flex items-center justify-between px-8 py-6 border-b border-zinc-800">
							<div className="flex items-center gap-3">
								<div className="h-10 w-10 flex items-center justify-center rounded-sm bg-orange-900/20 text-orange-600">
									<Shield className="h-5 w-5" />
								</div>
								<h2 className="text-xl font-bold uppercase text-white tracking-wide">License Details</h2>
							</div>
							<button
								onClick={handleCloseLicenseDetails}
								className="text-zinc-500 hover:text-white transition-colors p-1"
							>
								<X className="h-6 w-6" />
							</button>
						</div>

						{/* Dialog Body */}
						<div className="px-6 py-5">
							{loadingLicenseDetails ? (
								<div className="flex items-center justify-center py-12">
									<Loader2 className="h-6 w-6 animate-spin text-orange-600" />
								</div>
							) : licenseDetails ? (
								<div className="space-y-6">									
									<div className="flex flex-col gap-1">
										<span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">License Name</span>
										<span className="text-sm font-bold text-white tracking-wide">{licenseDetails.name}</span>
									</div>
									
									<div className="flex flex-col gap-1">
										<span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Type</span>
										<span className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-sm text-[10px] font-bold uppercase tracking-wider w-fit border ${
											licenseDetails.type === 'CHANNEL' 
												? 'bg-orange-900/10 text-orange-500 border-orange-500/30'
												: 'bg-zinc-900 text-zinc-400 border-zinc-800'
										}`}>
											{/* Icons */}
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
										<span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">
											{licenseDetails.type === 'CHANNEL' ? 'Channel ID' : 'Creator Key'}
										</span>
										<span className="text-sm font-mono text-zinc-300 break-all bg-zinc-900/50 p-2 rounded-sm border border-zinc-800">
											{licenseDetails.value}
										</span>
										{licenseDetails.type === 'CHANNEL' && (
											<a
												href={`https://www.youtube.com/channel/${licenseDetails.value}`}
												target="_blank"
												rel="noopener noreferrer"
												className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 hover:text-white mt-2 inline-flex items-center gap-1 transition-colors"
											>
												<Tv className="h-3 w-3" />
												View Channel
											</a>
										)}
									</div>

									<div className="grid grid-cols-2 gap-6">
										<div className="flex flex-col gap-1">
											<span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Start Date</span>
											<span className="text-sm font-mono text-zinc-300">{licenseDetails.start_date}</span>
										</div>
										<div className="flex flex-col gap-1">
											<span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">End Date</span>
											<span className={`text-sm font-mono ${
												!licenseDetails.end_date 
													? 'text-emerald-500' 
													: 'text-zinc-300'
											}`}>
												{licenseDetails.end_date || 'Perpetual'}
											</span>
										</div>
									</div>

									<div className="flex flex-col gap-1">
										<span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Scope</span>
										<span className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-sm text-[10px] font-bold uppercase tracking-wider w-fit border ${
											licenseDetails.scope === 'All'
												? 'bg-blue-900/10 text-blue-400 border-blue-900/30'
												: 'bg-zinc-900 text-zinc-400 border-zinc-800'
										}`}>
											{licenseDetails.scope === 'All' ? 'All Claims' : licenseDetails.scope === '1' ? 'Single Claim' : `Limited Claims: ${licenseDetails.scope}`}
										</span>
									</div>

									<div className="flex flex-col gap-1">
										<span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Organization</span>
										<span className="text-sm text-zinc-300">{licenseDetails.organizations?.name || licenseDetails.organization}</span>
									</div>
								</div>
							) : (
								<div className="text-center py-12 text-zinc-500 text-xs uppercase tracking-widest font-bold">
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
