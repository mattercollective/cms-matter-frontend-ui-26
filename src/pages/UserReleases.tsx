import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Info, Package, Pencil, Loader2, X } from 'lucide-react';
import { getVideoReleases, downloadVideoReleases, takedownVideoRelease, resendDeliveryVideoRelease, type VideoRelease } from '@/api/videoReleases';
import { getUserChannels } from '@/api/channels';
import { useToast } from '@/components/Toast';

function formatDeliveryType(deliveryType: string): string {
	if (!deliveryType) return '—';
	
	if (deliveryType === 'ShortFormMusicalWorkVideo' || deliveryType === 'LongFormMusicalWorkVideo') {
		return 'Music Video';
	}
	
	if (deliveryType === 'ShortFormNonMusicalWorkVideo' || deliveryType === 'LongFormNonMusicalWorkVideo') {
		return 'Web Video';
	}

	if (deliveryType === 'tv_episode') {
		return 'TV Episode';
	}
	
	return deliveryType;
}

function formatDeliveryMethod(deliveryMethod: string): string {
	if (!deliveryMethod) return '—';
	
	if (deliveryMethod === 'combined') {
		return 'YouTube + Content ID';
	}
	
	if (deliveryMethod === 'contentid') {
		return 'Content ID Only';
	}
	
	if (deliveryMethod === 'video') {
		return 'YouTube Only';
	}
	
	return deliveryMethod;
}

function formatArtistWithFeatured(artist: string[], featuredArtist: string[]): string {
	const mainArtists = Array.isArray(artist) && artist.length > 0 ? artist.join(', ') : '';
	const featured = Array.isArray(featuredArtist) && featuredArtist.length > 0 
		? ` (feat. ${featuredArtist.join(', ')})` 
		: '';
	
	if (!mainArtists && !featured) return '—';
	return mainArtists + featured;
}

function getStatusColors(statusText: string): string {
	const status = statusText.toLowerCase();
	
	if (status.includes('pending') || status.includes('queued')) {
		return 'bg-yellow-900/30 text-yellow-500 border border-yellow-900/50';
	}
	
	if (status.includes('delivering')) {
		return 'bg-orange-900/30 text-orange-500 border border-orange-900/50';
	}
	
	if (status.includes('delivered')) {
		return 'bg-blue-900/30 text-blue-400 border border-blue-900/50';
	}
	
	if (status.includes('success')) {
		return 'bg-emerald-900/30 text-emerald-400 border border-emerald-900/50';
	}
	
	if (status.includes('failure') || status.includes('error')) {
		return 'bg-rose-900/30 text-rose-500 border border-rose-900/50';
	}
	
	return 'bg-zinc-800 text-zinc-400 border border-zinc-700';
}

function getChannelInfo(channelId: string, channelsMap: Map<string, { title: string; orgName: string; imageUrl: string | null }>) {
	const channelInfo = channelsMap.get(channelId);
	return channelInfo || { title: 'Unknown Channel', orgName: '', imageUrl: null };
}

function getOrganizationName(orgId: string, channelId: string, channelsMap: Map<string, { title: string; orgName: string; imageUrl: string | null }>): string {
	const channelData = channelsMap.get(channelId);
	if (channelData?.orgName) {
		return channelData.orgName;
	}
	return orgId || '—';
}

function formatFileSize(bytes?: number): string {
	if (bytes == null || bytes < 0) return 'N/A';
	if (bytes === 0) return '0 B';
	const units = ['B', 'KB', 'MB', 'GB', 'TB'];
	const k = 1000;
	const i = Math.floor(Math.log(bytes) / Math.log(k));
	const size = bytes / Math.pow(k, i);
	return `${size.toFixed(i === 0 ? 0 : 2)} ${units[i]}`;
}

function calculateEstimatedDeliveryTime(bytes?: number): string {
	if (bytes == null || bytes < 0) return 'N/A';
	const gigabytes = bytes / (1024 * 1024 * 1024);
	const totalMinutes = Math.ceil(gigabytes * (30 / 1.15));
	const roundedMinutes = Math.ceil(totalMinutes / 5) * 5;
	// Add 5 minutes to the final calculated time
	const adjustedMinutes = roundedMinutes + 5;
	const hours = Math.floor(adjustedMinutes / 60);
	const minutes = adjustedMinutes % 60;
	if (hours > 0) {
		return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
	}
	return `${minutes}m`;
}

function generateMonthYearOptions(): { value: string; label: string }[] {
	const options: { value: string; label: string }[] = [{ value: 'all', label: 'All' }];
	const startDate = new Date(2025, 9, 1);
	const currentDate = new Date();
	
	let currentMonth = startDate.getMonth();
	let currentYear = startDate.getFullYear();
	const endMonth = currentDate.getMonth();
	const endYear = currentDate.getFullYear();
	
	while (currentYear < endYear || (currentYear === endYear && currentMonth <= endMonth)) {
		const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 
			'July', 'August', 'September', 'October', 'November', 'December'];
		const monthNum = String(currentMonth + 1).padStart(2, '0');
		options.push({
			value: `${currentYear}-${monthNum}`,
			label: `${monthNames[currentMonth]} ${currentYear}`
		});
		
		currentMonth++;
		if (currentMonth > 11) {
			currentMonth = 0;
			currentYear++;
		}
	}
	
	return options;
}

function getCurrentMonthYear(): string {
	const now = new Date();
	const year = now.getFullYear();
	const month = String(now.getMonth() + 1).padStart(2, '0');
	return `${year}-${month}`;
}

export default function UserReleases() {
	const navigate = useNavigate();
	const { showToast, ToastComponent } = useToast();

	const [releases, setReleases] = useState<VideoRelease[]>([]);
	const [loadingReleases, setLoadingReleases] = useState<boolean>(true);
	const [releasesError, setReleasesError] = useState<string | null>(null);
	const [releasesSearch, setReleasesSearch] = useState<string>('');
	const [hoveredMetadata, setHoveredMetadata] = useState<{ x: number; y: number; release: VideoRelease } | null>(null);
	const [debouncedReleasesSearch, setDebouncedReleasesSearch] = useState<string>('');
	const [selectedMonthYear, setSelectedMonthYear] = useState<string>(getCurrentMonthYear());
	const [downloading, setDownloading] = useState(false);
	const [nextCursor, setNextCursor] = useState<string | null>(null);
	const [prevCursor, setPrevCursor] = useState<string | null>(null);
	const [totalStr, setTotalStr] = useState<string | null>(null);
	const [pageNumber, setPageNumber] = useState(1);
	const [initialTotal, setInitialTotal] = useState<number | null>(null);
	const [channelsMap, setChannelsMap] = useState<Map<string, { title: string; orgName: string; imageUrl: string | null }>>(new Map());
	const [showTakedownDialog, setShowTakedownDialog] = useState(false);
	const [takedownReleaseId, setTakedownReleaseId] = useState<string | number | null>(null);
	const [takingDown, setTakingDown] = useState(false);
	const [redelivering, setRedelivering] = useState<Set<string | number>>(new Set());

	const releasesDebounceRef = useRef<number | null>(null);
	const pollingRef = useRef<number | null>(null);

	useEffect(() => {
		if (releasesDebounceRef.current) window.clearTimeout(releasesDebounceRef.current);
		releasesDebounceRef.current = window.setTimeout(() => setDebouncedReleasesSearch(releasesSearch.trim()), 300) as unknown as number;
		return () => { if (releasesDebounceRef.current) window.clearTimeout(releasesDebounceRef.current); };
	}, [releasesSearch]);

	const loadReleases = useCallback(async (search?: string, cursor?: string, dir?: 'next' | 'prev') => {
		setLoadingReleases(true);
		setReleasesError(null);
		try {
			const res = await getVideoReleases(search, cursor, dir);
			if (res.ok && res.data) {
				setReleases(res.data.data || []);
				setNextCursor(res.data.next || null);
				setPrevCursor(res.data.prev || null);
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
				setReleases([]);
				setReleasesError('Failed to load releases');
				setTotalStr(null);
			}
		} catch (_e) {
			setReleases([]);
			setReleasesError('Failed to load releases');
			setTotalStr(null);
		} finally {
			setLoadingReleases(false);
		}
	}, []);

	// Reload releases when search or month filter changes
	useEffect(() => {
		let searchQuery = debouncedReleasesSearch;
		if (selectedMonthYear && selectedMonthYear !== 'all') {
			const [year, month] = selectedMonthYear.split('-');
			const monthYearFilter = `month:${month} year:${year}`;
			searchQuery = searchQuery ? `${searchQuery} ${monthYearFilter}` : monthYearFilter;
		}
		setPageNumber(1);
		setInitialTotal(null);
		loadReleases(searchQuery);
	}, [debouncedReleasesSearch, selectedMonthYear, loadReleases]);

	useEffect(() => {
		(async () => {
			const res = await getUserChannels();
			if (res.ok && res.data) {
				const map = new Map<string, { title: string; orgName: string; imageUrl: string | null }>();
				for (const c of res.data) {
					const orgName = typeof c.organization === 'object' && c.organization?.name 
						? c.organization.name 
						: c.organization_name || '';
					map.set(c.id, { 
						title: c.title, 
						orgName: orgName, 
						imageUrl: c.image_url || null 
					});
				}
				setChannelsMap(map);
			}
		})();
	}, []);

	useEffect(() => {
		const pollUpdates = async () => {
			if (releases.length === 0) return;

			const currentReleasesMap = new Map(releases.map(r => [r.id, r]));
			const res = await getVideoReleases(debouncedReleasesSearch);
			if (res.ok && res.data?.data) {
				const freshReleases = res.data.data;
				let hasChanges = false;
				for (const freshRelease of freshReleases) {
					const current = currentReleasesMap.get(freshRelease.id);
					if (current) {
						if (
							current.delivery_status_text !== freshRelease.delivery_status_text ||
							current.asset_id !== freshRelease.asset_id ||
							current.video_id !== freshRelease.video_id
						) {
							hasChanges = true;
							break;
						}
					}
				}

				if (hasChanges) {
					setReleases(freshReleases);
				}
			}
		};

		pollingRef.current = window.setInterval(pollUpdates, 30000) as unknown as number;

		return () => {
			if (pollingRef.current) {
				window.clearInterval(pollingRef.current);
			}
		};
	}, [releases, debouncedReleasesSearch]);

	const handleNextPage = () => {
		if (!nextCursor) return;
		let searchQuery = debouncedReleasesSearch;
		if (selectedMonthYear && selectedMonthYear !== 'all') {
			const [year, month] = selectedMonthYear.split('-');
			const monthYearFilter = `month:${month} year:${year}`;
			searchQuery = searchQuery ? `${searchQuery} ${monthYearFilter}` : monthYearFilter;
		}
		loadReleases(searchQuery, nextCursor, 'next');
		setPageNumber(prev => prev + 1);
	};

	const handlePrevPage = () => {
		if (!prevCursor) return;
		let searchQuery = debouncedReleasesSearch;
		if (selectedMonthYear && selectedMonthYear !== 'all') {
			const [year, month] = selectedMonthYear.split('-');
			const monthYearFilter = `month:${month} year:${year}`;
			searchQuery = searchQuery ? `${searchQuery} ${monthYearFilter}` : monthYearFilter;
		}
		loadReleases(searchQuery, prevCursor, 'prev');
		setPageNumber(prev => Math.max(1, prev - 1));
	};

	const handleDownload = async () => {
		setDownloading(true);
		try {
			await downloadVideoReleases(releasesSearch.trim());
			showToast('Download started', 'success');
		} catch (error) {
			console.error('Download error:', error);
			showToast('Download failed', 'error');
		} finally {
			setDownloading(false);
		}
	};

	const handleEdit = (releaseId: string | number) => {
		navigate(`/deliveries/edit/${releaseId}`);
	};

	const handleTakedown = (releaseId: string | number) => {
		setTakedownReleaseId(releaseId);
		setShowTakedownDialog(true);
	};

	const confirmTakedown = async () => {
		if (!takedownReleaseId) return;

		setTakingDown(true);
		try {
			const release = releases.find(r => r.id === takedownReleaseId);
			if (!release) {
				showToast('Release not found', 'error');
				return;
			}

			const res = await takedownVideoRelease(release.id);
			if (res.ok) {
				showToast('Takedown initiated', 'success');
				loadReleases(debouncedReleasesSearch);
			} else {
				showToast('Takedown failed', 'error');
			}
		} catch (error) {
			console.error('Takedown error:', error);
			showToast('Takedown failed', 'error');
		} finally {
			setTakingDown(false);
			setShowTakedownDialog(false);
			setTakedownReleaseId(null);
		}
	};

	const handleRedeliver = async (release: VideoRelease) => {
		const deliveryId = release.latest_delivery_id || release.id;
		
		setRedelivering(prev => new Set(prev).add(release.id));
		try {
			const res = await resendDeliveryVideoRelease(deliveryId);
			if (res.ok) {
				showToast('Redelivery initiated', 'success');
				loadReleases(debouncedReleasesSearch);
			} else {
				showToast('Redelivery failed', 'error');
			}
		} catch (error) {
			console.error('Redeliver error:', error);
			showToast('Redelivery failed', 'error');
		} finally {
			setRedelivering(prev => {
				const next = new Set(prev);
				next.delete(release.id);
				return next;
			});
		}
	};

	const monthYearOptions = generateMonthYearOptions();

	const renderCountText = () => {
		if (loadingReleases) return 'Loading…';
		const rows = Array.isArray(releases) ? releases : [];
		if (initialTotal != null) {
			const PAGE_SIZE = 10;
			const startIdx = (pageNumber - 1) * PAGE_SIZE + 1;
			const endIdx = Math.min(startIdx + Math.max(rows.length, 1) - 1, initialTotal);
			const suffix = initialTotal === 1 ? 'estimated delivery' : 'estimated deliveries';
			return `Showing ${startIdx}-${endIdx} of ${initialTotal} ${suffix}`;
		}
		if (totalStr) {
			const matches = totalStr.match(/\d+/g);
			const lastNum = matches && matches.length > 0 ? parseInt(matches[matches.length - 1], 10) : NaN;
			const suffix = lastNum === 1 ? 'estimated delivery' : 'estimated deliveries';
			return `Showing ${totalStr.replace('/', ' of ')} ${suffix}`;
		}
		return `${rows.length} result${rows.length !== 1 ? 's' : ''}`;
	};

	const Pagination = () => (
		<div className="flex items-center gap-2 text-xs">
			<button 
				onClick={handlePrevPage} 
				disabled={!prevCursor || loadingReleases} 
				className="h-8 w-8 inline-flex items-center justify-center border border-zinc-800 bg-transparent text-zinc-500 hover:bg-white hover:text-black hover:border-white transition-all duration-200 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-zinc-500 disabled:hover:border-zinc-800"
			>
				<span className="sr-only">Previous</span>
				<svg className="h-4 w-4" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5l-5 5 5 5"/></svg>
			</button>
			<button 
				onClick={handleNextPage} 
				disabled={!nextCursor || loadingReleases} 
				className="h-8 w-8 inline-flex items-center justify-center border border-zinc-800 bg-transparent text-zinc-500 hover:bg-white hover:text-black hover:border-white transition-all duration-200 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-zinc-500 disabled:hover:border-zinc-800"
			>
				<span className="sr-only">Next</span>
				<svg className="h-4 w-4" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M8 5l5 5-5 5"/></svg>
			</button>
		</div>
	);

	const truncate = (str: string, maxLen: number = 50) => {
		if (!str || str === '—') return str;
		return str.length > maxLen ? str.substring(0, maxLen) + '...' : str;
	};

	return (
		<div className="w-full mx-auto p-8 bg-black min-h-screen text-zinc-300 font-sans selection:bg-orange-900 selection:text-white">
			{ToastComponent}

			{/* Header */}
			<div className="mb-8 flex items-end justify-between border-b border-zinc-900 pb-6">
				<div>
					<h1 className="text-3xl font-bold text-white tracking-tight uppercase flex items-center gap-2">
						<span className="text-orange-600">YOUTUBE</span> DELIVERIES
					</h1>
					<p className="text-[10px] font-bold text-zinc-500 tracking-[0.2em] mt-2 uppercase">
						{loadingReleases ? 'Loading…' : 'View and manage your video deliveries'}
					</p>
				</div>
			</div>

			{/* New Delivery Button */}
			<div className="mb-8">
				<button
					type="button"
					onClick={() => navigate('/deliveries/new')}
					className="relative w-full inline-flex items-center justify-center gap-3 overflow-hidden rounded-sm bg-white px-6 py-4 text-sm font-bold tracking-widest uppercase text-black shadow-none hover:bg-zinc-200 focus:outline-none transition-colors duration-200"
				>
					<Package className="h-5 w-5" />
					<span className="truncate">New Delivery</span>
				</button>
			</div>

			{/* Search bar and Month/Year Filter */}
			<div className="mb-8 flex items-end gap-6">
				<div className="relative flex-1">
					<label className="block text-[10px] font-bold uppercase tracking-widest text-orange-600 mb-2">SEARCH</label>
					<div className="relative group">
						<svg className="absolute left-0 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500 group-focus-within:text-white transition-colors" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
						<input
							value={releasesSearch}
							onChange={(e) => setReleasesSearch(e.target.value)}
							placeholder="SEARCH DELIVERIES..."
							className="w-full bg-transparent border-b border-zinc-800 pl-8 pr-3 py-2 text-sm text-white placeholder-zinc-700 focus:outline-none focus:border-white transition-colors font-medium tracking-wide"
						/>
					</div>
				</div>
				<div className="flex flex-col">
					<label htmlFor="month-year-filter" className="block text-[10px] font-bold uppercase tracking-widest text-orange-600 mb-2">FILTER BY MONTH</label>
					<select
						id="month-year-filter"
						value={selectedMonthYear}
						onChange={(e) => setSelectedMonthYear(e.target.value)}
						className="min-w-[180px] h-[38px] bg-transparent border-b border-zinc-800 text-white text-sm focus:outline-none focus:border-white transition-colors font-medium cursor-pointer"
					>
						{monthYearOptions.map((option) => (
							<option key={option.value} value={option.value} className="bg-black text-white">
								{option.label}
							</option>
						))}
					</select>
				</div>
			<div className="flex flex-col">
				<label className="block text-[10px] font-bold uppercase tracking-widest text-orange-600 mb-2 select-none">Action</label>
				<button
					type="button"
					className="h-[38px] px-4 rounded-sm border border-zinc-800 bg-zinc-900 text-zinc-400 text-xs font-bold uppercase tracking-widest hover:bg-zinc-800 hover:text-white hover:border-zinc-700 transition-colors focus:outline-none flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
					aria-label={downloading ? 'Downloading CSV' : 'Download CSV'}
					disabled={downloading}
					onClick={handleDownload}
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
			{(releasesSearch || selectedMonthYear !== getCurrentMonthYear()) && (
				<div className="mb-6">
					<button
						onClick={() => {
				// Clear the debounce timer to prevent delayed update
				if (releasesDebounceRef.current) {
					window.clearTimeout(releasesDebounceRef.current);
					releasesDebounceRef.current = null;
				}
				// Set both search values immediately to prevent flash
				setReleasesSearch('');
				setDebouncedReleasesSearch('');
				setSelectedMonthYear(getCurrentMonthYear());
				setPageNumber(1);
				setInitialTotal(null);
			}}
			className="text-[10px] font-bold uppercase tracking-widest text-rose-500 hover:text-rose-400 flex items-center gap-2 transition-colors"
		>
			<X className="h-3 w-3" />
			Clear Filters
		</button>
	</div>
)}
			{/* Releases Table */}
			<div className="min-h-[300px]">
				{/* Top summary + pagination */}
				<div className="px-1 py-4 mb-4">
					<div className="flex items-center justify-between text-zinc-500 font-medium text-xs tracking-wide uppercase">
						<div>{!loadingReleases && releases.length === 0 ? 'No Deliveries' : renderCountText()}</div>
						{!loadingReleases && releases && releases.length > 0 && <Pagination />}
					</div>
				</div>
				
				<div className="overflow-x-auto relative min-h-[300px]">
					{loadingReleases && (
						<div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/50 backdrop-blur-[1px] z-10" aria-busy="true">
							<Loader2 className="h-8 w-8 animate-spin text-orange-600" />
							<span className="text-xs font-bold text-zinc-500 uppercase tracking-widest">Loading…</span>
						</div>
					)}
					{releasesError ? (
						<div className="p-8 text-center text-sm font-bold uppercase tracking-wide text-rose-500 border border-rose-900/30 bg-rose-900/10">
							{releasesError}
						</div>
					) : releases.length === 0 && !loadingReleases ? (
						<div className="p-12 text-center border border-dashed border-zinc-800">
							<p className="text-sm font-bold uppercase tracking-wide text-zinc-600 mb-6">No deliveries found</p>
						<button
							type="button"
							onClick={() => navigate('/deliveries/new')}
							className="inline-flex items-center justify-center gap-2 rounded-sm bg-zinc-900 px-5 py-3 text-xs font-bold uppercase tracking-widest text-white hover:bg-zinc-800 transition-colors"
						>
							<Package className="h-4 w-4" />
							<span>Create A Delivery</span>
						</button>
						</div>
					) : (
						<table className="w-full text-sm text-left border-collapse">
							<thead className="text-[10px] font-bold uppercase tracking-widest text-zinc-600 border-b border-zinc-900">
								<tr>
									<th className="px-4 py-4 font-bold">Sent</th>
									<th className="px-4 py-4 font-bold">Video Info</th>
									<th className="px-4 py-4 font-bold">YouTube Metadata</th>
									<th className="px-4 py-4 font-bold text-right">Actions</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-zinc-900">
								{releases.map((release) => (
								<tr key={release.id} className="group hover:bg-zinc-900/30 transition-colors">
									<td className="px-4 py-4 align-top whitespace-nowrap">
										{(() => {
											const createdAt = release.delivery_created_at;
											return createdAt ? (
													<div className="flex flex-col gap-2">
														<div className="flex flex-col">
															<span className="text-zinc-300 text-sm font-bold">
																{new Date(createdAt).toLocaleDateString()}
															</span>
															<span className="text-zinc-600 text-[10px] uppercase tracking-wider font-mono">
																{new Date(createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
															</span>
													</div>
													<div className="flex flex-col gap-1.5">
														{release.delivery_delivery_type && (
															<div className="flex items-center gap-1.5">
																<span className="text-zinc-600 text-[9px] uppercase tracking-wider font-bold">Type:</span>
																<span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm text-[9px] font-bold uppercase tracking-wider bg-zinc-800 text-zinc-400">
																	{release.delivery_delivery_type === 'Initial' 
																		? 'Initial Delivery' 
																		: release.delivery_delivery_type === 'Update' 
																		? 'Delivery Update' 
																		: release.delivery_delivery_type === 'Takedown'
																		? 'Takedown'
																		: release.delivery_delivery_type}
																</span>
																</div>
															)}
															{release.delivery_status_text ? (
																<div className="flex items-center gap-1.5">
																<span className="text-zinc-600 text-[9px] uppercase tracking-wider font-bold">Status:</span>
																<div className="flex items-center gap-1">
																	<span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm text-[9px] font-bold uppercase tracking-wider ${getStatusColors(release.delivery_status_text)}`}>
																		{release.delivery_status_text
																				.split(' ')
																				.map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
																			.join(' ')}
																	</span>
																	{(release.delivery_status_text.toLowerCase().includes('failure') || release.delivery_status_text.toLowerCase().includes('error')) && release.delivery_error_text && (
																		<div className="relative group/tooltip">
																			<Info className="h-3.5 w-3.5 text-rose-500 cursor-help" />
																			<div className="absolute left-full ml-2 top-1/2 -translate-y-1/2 hidden group-hover/tooltip:block z-50 pointer-events-none">
																				<div className="max-w-xs w-max min-w-[16rem] px-3 py-2 text-xs bg-black border border-zinc-800 text-zinc-300 rounded-sm shadow-xl whitespace-normal">
																					<div className="font-bold mb-1 whitespace-nowrap text-white uppercase tracking-wider">Error Details</div>
																					<div className="text-rose-400">{release.delivery_error_text}</div>
																					</div>
																				</div>
																			</div>
																		)}
																	</div>
																</div>
														) : (
															<span className="text-zinc-600 text-xs">—</span>
														)}
														{release.file?.filesize != null && ['pending', 'queued', 'delivering'].includes(release.delivery_status_text?.toLowerCase() || '') && (
															<div className="flex items-center gap-1.5">
																<span className="text-zinc-600 text-[9px] uppercase tracking-wider font-bold">File Size:</span>
																<span className="text-zinc-400 text-[9px] font-mono">{formatFileSize(release.file.filesize)}</span>
																</div>
															)}
															{release.delivery_status_text?.toLowerCase() === 'delivering' && release.file?.filesize != null && (
															<div className="flex items-center gap-1.5 -mt-1">
																<span className="text-zinc-600 text-[9px] uppercase tracking-wider font-bold">Est. Time:</span>
																<span className="text-zinc-400 text-[9px] font-mono">{calculateEstimatedDeliveryTime(release.file.filesize)}</span>
																	<div className="relative group/tooltip">
																		<Info className="h-3 w-3 text-zinc-600 hover:text-white cursor-help" />
																		<div className="absolute left-full ml-2 top-1/2 -translate-y-1/2 hidden group-hover/tooltip:block z-50 pointer-events-none">
																			<div className="max-w-xs w-max px-3 py-2 text-xs bg-black border border-zinc-800 text-zinc-400 rounded-sm shadow-xl whitespace-normal">
																				This is an estimation of the total time a delivery will take from the time it was sent based on the size of the video file.
																			</div>
																		</div>
																	</div>
																</div>
															)}
														</div>
													</div>
												) : (
													<span className="text-zinc-600 text-sm font-medium">—</span>
												);
											})()}
										</td>
										<td className="px-4 py-4 align-top">
											<div className="flex flex-col gap-2">
												{/* Video Title */}
												<div 
													className="text-left text-white font-bold tracking-tight" 
													title={release.video_title || '—'}
												>
													{truncate(release.video_title || '—')}
												</div>
												
											{/* Channel with image */}
											{(() => {
												const channelInfo = getChannelInfo(release.channel, channelsMap);
												return (
													<div className="flex items-center gap-2" title={channelInfo.title}>
														{channelInfo.imageUrl && (
															<img 
																src={channelInfo.imageUrl} 
																alt=""
																referrerPolicy="no-referrer"
																className="w-5 h-5 rounded-full object-cover ring-1 ring-zinc-800 flex-shrink-0 grayscale opacity-70 group-hover:grayscale-0 group-hover:opacity-100 transition-all"
															/>
														)}
													<a 
														href={`https://www.youtube.com/channel/${release.channel}`}
														target="_blank"
														rel="noopener noreferrer"
														className="text-zinc-500 text-xs hover:text-white hover:underline decoration-orange-600 underline-offset-4 decoration-2"
													>
														{truncate(channelInfo.title)}
													</a>
													</div>
												);
										})()}											{/* Organization */}
											<div className="text-zinc-600 text-[9px] uppercase tracking-widest font-bold" title={getOrganizationName(release.organization, release.channel, channelsMap)}>
												{truncate(getOrganizationName(release.organization, release.channel, channelsMap))}
											</div>
											
										{/* Delivery Type and Method */}
										<div className="flex flex-wrap items-center gap-1.5 mt-1">
											<span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm text-[9px] font-bold uppercase tracking-wider ${
												formatDeliveryType(release.delivery_type) === 'Music Video'
													? 'bg-purple-900/20 text-purple-400 border border-purple-900/30'
													: 'bg-blue-900/20 text-blue-400 border border-blue-900/30'
											}`}>
												{formatDeliveryType(release.delivery_type)}
											</span>
											<span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm text-[9px] font-bold uppercase tracking-wider ${
												formatDeliveryMethod(release.delivery_method) === 'YouTube + Content ID'
													? 'bg-orange-900/20 text-orange-400 border border-orange-900/30'
													: formatDeliveryMethod(release.delivery_method) === 'Content ID Only'
													? 'bg-yellow-900/20 text-yellow-500 border border-yellow-900/30'
													: 'bg-rose-900/20 text-rose-500 border border-rose-900/30'
											}`}>
												{formatDeliveryMethod(release.delivery_method)}
											</span>
										</div>
											</div>
										</td>
										<td className="px-4 py-4 align-top text-zinc-500 font-mono text-[10px]">
									<div className="flex flex-col gap-1.5">
											<div className="flex items-center gap-2">
												<span className="text-[9px] text-zinc-600 uppercase font-bold tracking-wider w-24 text-right">Video ID:</span>
												{release.video_id && release.video_id !== '—' ? (
													<a 
														href={`https://www.youtube.com/watch?v=${release.video_id}`}
														target="_blank"
														rel="noopener noreferrer"
														className="text-zinc-400 hover:text-white transition-colors"
														title={release.video_id}
													>
														{truncate(release.video_id, 30)}
													</a>
												) : (
													<span className="text-zinc-400" title={release.video_id || '—'}>{truncate(release.video_id || '—', 30)}</span>
												)}
											</div>
											<div className="flex items-center gap-2">
												<span className="text-[9px] text-zinc-600 uppercase font-bold tracking-wider w-24 text-right">Asset ID:</span>
												<span className="text-zinc-400" title={release.asset_id || '—'}>{truncate(release.asset_id || '—', 30)}</span>
											</div>
												<div className="flex items-center gap-2">
													<span className="text-[9px] text-zinc-600 uppercase font-bold tracking-wider w-24 text-right">Custom ID:</span>
													<span className="text-zinc-400" title={release.custom_id || '—'}>{truncate(release.custom_id || '—', 30)}</span>
												</div>
												<div className="flex items-center gap-2">
													<div className="w-24 text-right flex-none">
														<span 
															className="text-[9px] text-zinc-600 uppercase font-bold tracking-wider cursor-help border-b border-dashed border-zinc-600 hover:text-white hover:border-white transition-colors"
															onMouseEnter={(e) => {
																const rect = e.currentTarget.getBoundingClientRect();
																setHoveredMetadata({
																	x: rect.right,
																	y: rect.top,
																	release: release
																});
															}}
															onMouseLeave={() => setHoveredMetadata(null)}
														>
															Song Metadata
														</span>
													</div>
												</div>
											</div>
										</td>
								<td className="px-4 py-4 align-top text-right">
									<div className="flex flex-col items-end gap-2 opacity-60 group-hover:opacity-100 transition-opacity">
										{release.delivery_status_text?.toLowerCase() !== 'error' && (
											<button 
												onClick={() => handleEdit(release.id)} 
												className="inline-flex items-center gap-1.5 rounded-sm px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
											>
												<Pencil className="h-3 w-3" />
												Edit
											</button>
										)}
										{release.delivery_status_text?.toLowerCase() === 'error' && (
											<button 
												onClick={() => handleRedeliver(release)} 
												disabled={redelivering.has(release.id)}
												className="inline-flex items-center gap-1.5 rounded-sm px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-orange-600 hover:text-orange-500 hover:bg-orange-900/10 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
											>
												{redelivering.has(release.id) ? (
													<>
														<Loader2 className="h-3 w-3 animate-spin" />
														Resending...
													</>
												) : (
													<>
														<Package className="h-3 w-3" />
														Redeliver
													</>
												)}
											</button>
										)}
										<button 
											onClick={() => handleTakedown(release.id)} 
											className="rounded-sm px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-rose-700 hover:text-rose-500 hover:bg-rose-900/10 transition-colors"
										>
											Takedown
										</button>
									</div>
								</td>
									</tr>
								))}
							</tbody>
						</table>
					)}
				</div>
				{/* Bottom summary + pagination */}
				<div className="flex items-center justify-between gap-4 px-1 py-4 mt-4 border-t border-zinc-900 text-xs text-zinc-600 font-medium tracking-wide uppercase">
					<div>{!loadingReleases && releases.length === 0 ? 'No Deliveries' : renderCountText()}</div>
					{!loadingReleases && releases && releases.length > 0 && <Pagination />}
				</div>
			</div>

			{showTakedownDialog && (
				<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
					<div className="w-full max-w-md rounded-none border border-zinc-800 bg-black p-8 shadow-2xl">
						<div className="mb-6 flex items-center gap-3">
							<div className="flex h-12 w-12 items-center justify-center rounded-sm bg-rose-900/20">
								<Info className="h-6 w-6 text-rose-500" />
							</div>
							<h3 className="text-xl font-bold uppercase text-white">Confirm Takedown</h3>
						</div>
						<p className="mb-8 text-sm font-medium text-zinc-400 leading-relaxed">
							Are you sure you want to initiate a takedown for this delivery? This action cannot be undone.
						</p>
						<div className="flex justify-end gap-3">
							<button onClick={() => { setShowTakedownDialog(false); setTakedownReleaseId(null); }} disabled={takingDown} className="px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-zinc-500 hover:text-white transition-colors">Cancel</button>
							<button onClick={confirmTakedown} disabled={takingDown} className="px-6 py-2 bg-rose-600 text-white text-[10px] font-bold uppercase tracking-widest hover:bg-rose-700 disabled:opacity-50">{takingDown ? 'Processing...' : 'Confirm Takedown'}</button>
						</div>
					</div>
				</div>
			)}

			{hoveredMetadata && (
				<div 
					className="fixed z-[9999] pointer-events-none"
					style={{ 
						top: hoveredMetadata.y, 
						left: hoveredMetadata.x + 10
					}}
				>
					<div className="w-[20rem] -translate-y-1/2 px-4 py-3 bg-black border border-zinc-800 text-zinc-400 rounded-sm shadow-xl whitespace-normal flex flex-col gap-2">
						<div className="font-bold text-white uppercase tracking-wider mb-1 border-b border-zinc-800 pb-1">Music Metadata</div>
						<div className="flex flex-col gap-2">
							<div className="grid grid-cols-[80px_1fr] gap-2 items-start">
								<span className="text-[9px] text-zinc-500 uppercase font-bold tracking-wider text-right">Song:</span>
								<span className="text-zinc-300 font-mono text-[10px]">{hoveredMetadata.release.song_title || '—'}</span>
							</div>
							<div className="grid grid-cols-[80px_1fr] gap-2 items-start">
								<span className="text-[9px] text-zinc-500 uppercase font-bold tracking-wider text-right">Artist:</span>
								<span className="text-zinc-300 font-mono text-[10px]">{formatArtistWithFeatured(hoveredMetadata.release.artist, hoveredMetadata.release.featured_artist)}</span>
							</div>
							<div className="grid grid-cols-[80px_1fr] gap-2 items-start">
								<span className="text-[9px] text-zinc-500 uppercase font-bold tracking-wider text-right">Audio ISRC:</span>
								<span className="text-zinc-300 font-mono text-[10px]">{hoveredMetadata.release.audio_isrc || '—'}</span>
							</div>
							<div className="grid grid-cols-[80px_1fr] gap-2 items-start">
								<span className="text-[9px] text-zinc-500 uppercase font-bold tracking-wider text-right">Video ISRC:</span>
								<span className="text-zinc-300 font-mono text-[10px]">{hoveredMetadata.release.video_isrc || '—'}</span>
							</div>
							<div className="grid grid-cols-[80px_1fr] gap-2 items-start">
								<span className="text-[9px] text-zinc-500 uppercase font-bold tracking-wider text-right">UPC:</span>
								<span className="text-zinc-300 font-mono text-[10px]">{hoveredMetadata.release.upc || '—'}</span>
							</div>
						</div>
					</div>
				</div>
			)}
		</div>
	);
}
