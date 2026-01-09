import { useCallback, useEffect, useRef, useState } from 'react';
import { Info } from 'lucide-react';
import { getAdminVideoReleases, downloadAdminVideoReleases, type VideoRelease } from '@/api/videoReleases';
import { getChannel, type ChannelItem } from '@/api/channels';
import { getOrganization } from '@/api/orgs';

function formatDeliveryType(deliveryType: string): string {
	if (!deliveryType) return '—';
	
	if (deliveryType === 'ShortFormMusicalWorkVideo' || deliveryType === 'LongFormMusicalWorkVideo') {
		return 'Music Video';
	}
	
	if (deliveryType === 'ShortFormNonMusicalWorkVideo' || deliveryType === 'LongFormNonMusicalWorkVideo') {
		return 'Web Video';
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
	
	// Yellow - Pending or Queued
	if (status.includes('pending') || status.includes('queued')) {
		return 'bg-yellow-100 text-yellow-700 dark:bg-yellow-600/20 dark:text-yellow-300';
	}
	
	// Orange - Delivering
	if (status.includes('delivering')) {
		return 'bg-orange-100 text-orange-700 dark:bg-orange-600/20 dark:text-orange-300';
	}
	
	// Blue - Delivered
	if (status.includes('delivered')) {
		return 'bg-blue-100 text-blue-700 dark:bg-blue-600/20 dark:text-blue-300';
	}
	
	// Green - Success
	if (status.includes('success')) {
		return 'bg-emerald-100 text-emerald-700 dark:bg-emerald-600/20 dark:text-emerald-300';
	}
	
	// Red - Failure or Error
	if (status.includes('failure') || status.includes('error')) {
		return 'bg-rose-100 text-rose-700 dark:bg-rose-600/20 dark:text-rose-300';
	}
	
	// Default - Gray
	return 'bg-slate-100 text-slate-700 dark:bg-slate-600/20 dark:text-slate-300';
}

function formatFileSize(bytes?: number): string {
	if (bytes == null || bytes < 0) return 'N/A';
	if (bytes === 0) return '0 B';
	const units = ['B', 'KB', 'MB', 'GB', 'TB'];
	const k = 1024;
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
	const startDate = new Date(2025, 9, 1); // October 2025 (month is 0-indexed)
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

function truncate(str: string, maxLen: number = 50) {
	if (!str || str === '—') return str;
	return str.length > maxLen ? str.substring(0, maxLen) + '...' : str;
}

function ChannelCell({ channelId, initialOrgId }: { channelId: string; initialOrgId: string }) {
	const [channel, setChannel] = useState<ChannelItem | null>(null);
	const [orgName, setOrgName] = useState<string | null>(null);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		let mounted = true;
		
		const fetchData = async () => {
			const promises: Promise<any>[] = [getChannel(channelId)];
			if (initialOrgId) {
				promises.push(getOrganization(initialOrgId));
			}
			
			const results = await Promise.all(promises);
			const channelRes = results[0];
			const orgRes = initialOrgId ? results[1] : null;

			if (mounted) {
				if (channelRes.ok && channelRes.data) {
					setChannel(channelRes.data);
				}
				if (orgRes && orgRes.ok && orgRes.data) {
					setOrgName(orgRes.data.name);
				}
				setLoading(false);
			}
		};
		
		fetchData();
		return () => { mounted = false; };
	}, [channelId, initialOrgId]);

	if (loading) {
		return (
			<div className="flex flex-col gap-1.5 animate-pulse">
				<div className="flex items-center gap-2">
					<div className="w-5 h-5 rounded-full bg-slate-200 dark:bg-slate-700"></div>
					<div className="h-3 w-24 bg-slate-200 dark:bg-slate-700 rounded"></div>
				</div>
				<div className="h-2 w-16 bg-slate-200 dark:bg-slate-700 rounded"></div>
			</div>
		);
	}

	const title = channel?.title || 'Unknown Channel';
	const imageUrl = channel?.image_url;
	const displayOrgName = orgName || channel?.organization_name || initialOrgId || '—';

	return (
		<>
			<div className="flex items-center gap-2" title={title}>
				{imageUrl && (
					<img 
						src={imageUrl} 
						alt=""
						referrerPolicy="no-referrer"
						className="w-5 h-5 rounded-full object-cover ring-1 ring-slate-200 dark:ring-slate-700 flex-shrink-0"
					/>
				)}
				<a 
					href={`https://www.youtube.com/channel/${channelId}`}
					target="_blank"
					rel="noopener noreferrer"
					className="text-slate-600 dark:text-slate-400 text-xs hover:text-indigo-600 dark:hover:text-indigo-400"
				>
					{truncate(title)}
				</a>
			</div>
			<div className="text-slate-500 dark:text-slate-500 text-[10px]" title={displayOrgName}>
				{truncate(displayOrgName)}
			</div>
		</>
	);
}

export default function Releases() {
	// Releases data
	const [releases, setReleases] = useState<VideoRelease[]>([]);
	const [loadingReleases, setLoadingReleases] = useState<boolean>(false);
	const [releasesError, setReleasesError] = useState<string | null>(null);
	const [releasesSearch, setReleasesSearch] = useState<string>('');
	const [debouncedReleasesSearch, setDebouncedReleasesSearch] = useState<string>('');
	const [selectedMonthYear, setSelectedMonthYear] = useState<string>(() => {
		const now = new Date();
		const year = now.getFullYear();
		const month = String(now.getMonth() + 1).padStart(2, '0');
		return `${year}-${month}`;
	});
	const [downloading, setDownloading] = useState(false);
	const [nextCursor, setNextCursor] = useState<string | null>(null);
	const [prevCursor, setPrevCursor] = useState<string | null>(null);
	const [totalStr, setTotalStr] = useState<string | null>(null);
	const [pageNumber, setPageNumber] = useState(1);
	const [initialTotal, setInitialTotal] = useState<number | null>(null);

	const releasesDebounceRef = useRef<number | null>(null);

	// Debounce releases search
	useEffect(() => {
		if (releasesDebounceRef.current) window.clearTimeout(releasesDebounceRef.current);
		releasesDebounceRef.current = window.setTimeout(() => setDebouncedReleasesSearch(releasesSearch.trim()), 300) as unknown as number;
		return () => { if (releasesDebounceRef.current) window.clearTimeout(releasesDebounceRef.current); };
	}, [releasesSearch]);

	const loadReleases = useCallback(async (search?: string, cursor?: string, dir?: 'next' | 'prev') => {
		setLoadingReleases(true);
		setReleasesError(null);
		try {
			const res = await getAdminVideoReleases(search, cursor, dir);
			if (res.ok && res.data) {
				setReleases(res.data.data || []);
				setNextCursor(res.data.next || null);
				setPrevCursor(res.data.prev || null);
				const t = typeof res.data.total === 'string' ? res.data.total : null;
				setTotalStr(t);
				// Persist the first numeric total we can parse (e.g., "0-9/13" -> 13)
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

	const handleNext = () => {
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

	const handlePrev = () => {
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

	const renderCountText = () => {
		if (loadingReleases) return 'Loading…';
		const rows = Array.isArray(releases) ? releases : [];
		if (initialTotal != null) {
			const PAGE_SIZE = 10;
			const startIdx = (pageNumber - 1) * PAGE_SIZE + 1;
			const endIdx = Math.min(startIdx + Math.max(rows.length, 1) - 1, initialTotal);
			const suffix = initialTotal === 1 ? 'estimated row' : 'estimated rows';
			return `Showing ${startIdx}-${endIdx} of ${initialTotal} ${suffix}`;
		}
		if (totalStr) {
			const matches = totalStr.match(/\d+/g);
			const lastNum = matches && matches.length > 0 ? parseInt(matches[matches.length - 1], 10) : NaN;
			const suffix = lastNum === 1 ? 'estimated row' : 'estimated rows';
			return `Showing ${totalStr.replace('/', ' of ')} ${suffix}`;
		}
		return `${rows.length} result${rows.length !== 1 ? 's' : ''}`;
	};

	const Pagination = () => (
		<div className="flex items-center gap-1 text-xs">
			<button onClick={handlePrev} disabled={!prevCursor || loadingReleases} className="h-7 w-7 inline-flex items-center justify-center rounded-md border border-slate-300 bg-white/70 text-slate-600 hover:bg-white disabled:opacity-40 disabled:hover:bg-white dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300 dark:hover:bg-slate-700/60"><span className="sr-only">Previous</span><svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5l-5 5 5 5"/></svg></button>
			<button onClick={handleNext} disabled={!nextCursor || loadingReleases} className="h-7 w-7 inline-flex items-center justify-center rounded-md border border-slate-300 bg-white/70 text-slate-600 hover:bg-white disabled:opacity-40 disabled:hover:bg-white dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300 dark:hover:bg-slate-700/60"><span className="sr-only">Next</span><svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M8 5l5 5-5 5"/></svg></button>
		</div>
	);

	return (
		<div className="space-y-6">
			{/* Header */}
			<div className="flex items-center gap-3">
				<div className="h-10 w-10 rounded-xl bg-indigo-100 text-indigo-600 ring-1 ring-indigo-200 grid place-items-center dark:bg-indigo-600/20 dark:text-indigo-300 dark:ring-indigo-500/30">
					<svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
						<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/>
						<path d="m3.3 7 8.7 5 8.7-5"/>
						<path d="M12 22V12"/>
					</svg>
				</div>
				<div>
					<h1 className="text-xl font-semibold text-slate-800 dark:text-slate-100">Releases</h1>
					<p className="text-xs text-slate-500 dark:text-slate-400">
						{loadingReleases ? 'Loading…' : 'Browse and manage all video releases across organizations'}
					</p>
				</div>
			</div>

			{/* Search bar and Month/Year Filter */}
			<div className="mb-4 flex items-end gap-3">
			<div className="relative flex-1">
				<label className="block text-[10px] font-medium uppercase tracking-wide text-transparent mb-1">SEARCH</label>
				<div className="relative">
					<svg className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
					<input
						value={releasesSearch}
						onChange={(e) => setReleasesSearch(e.target.value)}
						placeholder="Search releases…"
						className="w-full rounded-lg bg-white border border-slate-300 pl-9 pr-3 py-2 text-sm text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200 dark:placeholder-slate-500"
					/>
				</div>
			</div>
			<div className="flex flex-col">
				<label htmlFor="month-year-filter" className="block text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-1">FILTER BY MONTH</label>
				<select
					id="month-year-filter"
					value={selectedMonthYear}
					onChange={(e) => setSelectedMonthYear(e.target.value)}
					className="min-w-[180px] h-[38px] rounded-lg bg-white border border-slate-300 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200"
				>
					{generateMonthYearOptions().map((option) => (
						<option key={option.value} value={option.value}>
							{option.label}
						</option>
					))}
				</select>
			</div>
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
							const start = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
							let searchQuery = debouncedReleasesSearch;
							if (selectedMonthYear && selectedMonthYear !== 'all') {
								const [year, month] = selectedMonthYear.split('-');
								const monthYearFilter = `month:${month} year:${year}`;
								searchQuery = searchQuery ? `${searchQuery} ${monthYearFilter}` : monthYearFilter;
								}
								const res = await downloadAdminVideoReleases(searchQuery || undefined);
								if (!res.ok) {
									console.error(res.error || 'Failed to download CSV');
									if (typeof window !== 'undefined') {
										alert(res.error || 'Failed to download CSV');
									}
								}
								const MIN_SPINNER_MS = 500;
								const elapsed = ((typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now()) - start;
								if (elapsed < MIN_SPINNER_MS) {
									await new Promise(resolve => setTimeout(resolve, MIN_SPINNER_MS - elapsed));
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
			</div>

			{/* Releases Table */}
			<div className="rounded-2xl border bg-white/70 backdrop-blur shadow-xl border-slate-200 dark:border-slate-800 dark:bg-slate-950/70">
				{/* Top summary + pagination */}
				<div className="flex items-center justify-between px-4 py-2 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
					<span>{renderCountText()}</span>
					{!loadingReleases && releases && releases.length > 0 && <Pagination />}
				</div>
				<div className="overflow-x-auto">
					{loadingReleases ? (
						<div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
							Loading releases...
						</div>
					) : releasesError ? (
						<div className="p-8 text-center text-sm text-rose-500">
							{releasesError}
						</div>
					) : releases.length === 0 ? (
						<div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
							No releases found.
						</div>
					) : (
						<table className="w-full text-sm">
							<thead className="bg-slate-50/80 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800">
								<tr>
									<th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300">Sent</th>
									<th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300">Video Info</th>
									<th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300">YouTube IDs</th>
									<th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300">Music Metadata</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-slate-200 dark:divide-slate-800">
								{releases.map((release) => (
									<tr key={release.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/30 transition-colors">
											<td className="px-4 py-3 whitespace-nowrap">
												{(() => {
													const createdAt = release.delivery_created_at;
													return createdAt ? (
													<div className="flex flex-col gap-1.5">
														<div className="flex flex-col">
															<span className="text-slate-700 dark:text-slate-300 text-sm font-medium">
																{new Date(createdAt).toLocaleDateString()}
															</span>
															<span className="text-slate-500 dark:text-slate-400 text-xs">
																{new Date(createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
															</span>
															</div>
															<div className="flex flex-col gap-1">
																{release.delivery_delivery_type && (
																	<div className="flex items-center gap-1.5">
																		<span className="text-slate-500 dark:text-slate-500 text-xs">Type:</span>
																		<span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-700 dark:bg-slate-600/20 dark:text-slate-300">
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
																		<span className="text-slate-500 dark:text-slate-500 text-xs">Status:</span>
																		<div className="flex items-center gap-1">
																			<span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium ${getStatusColors(release.delivery_status_text)}`}>
																				{release.delivery_status_text
																				.split(' ')
																				.map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
																					.join(' ')}
																			</span>
																			{release.delivery_status_text.toLowerCase().includes('failure') && release.delivery_error_text && (
																				<div className="relative group">
																				<Info className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400 cursor-help" />
																				<div className="absolute left-full ml-2 top-1/2 -translate-y-1/2 hidden group-hover:block z-50 pointer-events-none">
																					<div className="max-w-xs w-max min-w-[16rem] px-3 py-2 text-xs bg-slate-900 dark:bg-slate-800 text-white rounded-lg shadow-lg whitespace-normal">
																						<div className="font-semibold mb-1 whitespace-nowrap">Error Details:</div>
																						<div className="text-slate-300">{release.delivery_error_text}</div>
																					</div>
																					<div className="absolute right-full top-1/2 -translate-y-1/2 w-0 h-0 border-t-4 border-b-4 border-r-4 border-t-transparent border-b-transparent border-r-slate-900 dark:border-r-slate-800"></div>
																				</div>
																			</div>
																		)}
																	</div>
																</div>
																) : (
																	<span className="text-slate-500 dark:text-slate-400 text-xs">—</span>
																)}
																{release.file?.filesize != null && ['pending', 'queued', 'delivering'].includes(release.delivery_status_text?.toLowerCase() || '') && (
																<div className="flex items-center gap-1.5">
																	<span className="text-slate-500 dark:text-slate-500 text-[10px]">File Size:</span>
																	<span className="text-slate-600 dark:text-slate-400 text-[10px]">{formatFileSize(release.file.filesize)}</span>
																	</div>
																)}
																{release.delivery_status_text?.toLowerCase() === 'delivering' && release.file?.filesize != null && (
																<div className="flex items-center gap-1.5 -mt-1">
																	<span className="text-slate-500 dark:text-slate-500 text-[10px]">Est. Total Delivery Time:</span>
																	<span className="text-slate-600 dark:text-slate-400 text-[10px]">{calculateEstimatedDeliveryTime(release.file.filesize)}</span>
																	<div className="relative group">
																		<Info className="h-3 w-3 text-slate-400 dark:text-slate-500 cursor-help" />
																		<div className="absolute left-full ml-2 top-1/2 -translate-y-1/2 hidden group-hover:block z-50 pointer-events-none">
																			<div className="max-w-xs w-max px-3 py-2 text-xs bg-slate-900 dark:bg-slate-800 text-white rounded-lg shadow-lg whitespace-normal">
																				This is an estimation of the total time a delivery will take from the time it was sent based on the size of the video file.
																			</div>
																			<div className="absolute right-full top-1/2 -translate-y-1/2 w-0 h-0 border-t-4 border-b-4 border-r-4 border-t-transparent border-b-transparent border-r-slate-900 dark:border-r-slate-800"></div>
																		</div>
																	</div>
																</div>
															)}
														</div>
													</div>
												) : (
													<span className="text-slate-700 dark:text-slate-300 text-sm font-medium">—</span>
												);
											})()}
										</td>
									<td className="px-4 py-3">
										<div className="flex flex-col gap-1.5">
											{/* Video Title */}
											<div className="text-slate-800 dark:text-slate-200 font-medium" title={release.video_title || '—'}>
												{truncate(release.video_title || '—')}
											</div>
											
											{/* Channel with image and Organization */}
											<ChannelCell channelId={release.channel} initialOrgId={release.organization} />
												{/* Delivery Type and Method */}
														<div className="flex flex-wrap items-center gap-1.5">
															<span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-indigo-100 text-indigo-700 dark:bg-indigo-600/20 dark:text-indigo-300">
																{formatDeliveryType(release.delivery_type)}
															</span>
															<span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-purple-100 text-purple-700 dark:bg-purple-600/20 dark:text-purple-300">
																{formatDeliveryMethod(release.delivery_method)}
															</span>
														</div>
											</div>
										</td>
										<td className="px-4 py-3 text-slate-600 dark:text-slate-400 font-mono text-xs">
											<div className="flex flex-col gap-1">
														<div className="flex items-center gap-2">
															<span className="text-[10px] text-slate-500 dark:text-slate-500 uppercase font-semibold">Video ID:</span>
															{release.video_id && release.video_id !== '—' ? (
																<a 
																	href={`https://www.youtube.com/watch?v=${release.video_id}`}
																	target="_blank"
																	rel="noopener noreferrer"
																	className="text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400"
																	title={release.video_id}
																>
																	{truncate(release.video_id, 30)}
																</a>
															) : (
																<span title={release.video_id || '—'}>{truncate(release.video_id || '—', 30)}</span>
															)}
														</div>
													<div className="flex items-center gap-2">
														<span className="text-[10px] text-slate-500 dark:text-slate-500 uppercase font-semibold">Asset ID:</span>
													<span title={release.asset_id || '—'}>{truncate(release.asset_id || '—', 30)}</span>
											</div>
											<div className="flex items-center gap-2">
												<span className="text-[10px] text-slate-500 dark:text-slate-500 uppercase font-semibold">Custom ID:</span>
												<span title={release.custom_id || '—'}>{truncate(release.custom_id || '—', 30)}</span>
											</div>
										</div>
									</td>
									<td className="px-4 py-3 text-slate-600 dark:text-slate-400 font-mono text-xs">
											<div className="flex flex-col gap-1">
														{/* Song and Artist */}
														<div className="flex items-center gap-2">
															<span className="text-[10px] text-slate-500 dark:text-slate-500 uppercase font-semibold">Song:</span>
															<span title={release.song_title || '—'}>{truncate(release.song_title || '—')}</span>
														</div>
														<div className="flex items-center gap-2">
															<span className="text-[10px] text-slate-500 dark:text-slate-500 uppercase font-semibold">Artist:</span>
															<span title={formatArtistWithFeatured(release.artist, release.featured_artist)}>{truncate(formatArtistWithFeatured(release.artist, release.featured_artist))}</span>
														</div>														{/* Codes */}
														<div className="flex items-center gap-2">
															<span className="text-[10px] text-slate-500 dark:text-slate-500 uppercase font-semibold">Audio ISRC:</span>
															<span title={release.audio_isrc || '—'}>{truncate(release.audio_isrc || '—')}</span>
														</div>
														<div className="flex items-center gap-2">
															<span className="text-[10px] text-slate-500 dark:text-slate-500 uppercase font-semibold">Video ISRC:</span>
															<span title={release.video_isrc || '—'}>{truncate(release.video_isrc || '—')}</span>
														</div>
														<div className="flex items-center gap-2">
															<span className="text-[10px] text-slate-500 dark:text-slate-500 uppercase font-semibold">UPC:</span>
															<span title={release.upc || '—'}>{truncate(release.upc || '—')}</span>
														</div>
											</div>
										</td>
									</tr>
								))}
							</tbody>
						</table>
					)}
				</div>
				{/* Bottom summary + pagination */}
				<div className="flex items-center justify-between gap-4 px-4 py-2 border-t border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-slate-900/50 text-xs text-slate-500 dark:text-slate-400">
					<span>{renderCountText()}</span>
					{!loadingReleases && releases && releases.length > 0 && <Pagination />}
				</div>
			</div>
		</div>
	);
}
