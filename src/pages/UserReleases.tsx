import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Info, Truck, Package, Pencil } from 'lucide-react';
import { getVideoReleases, downloadVideoReleases, takedownVideoRelease, type VideoRelease } from '@/api/videoReleases';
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
		return 'bg-yellow-100 text-yellow-700 dark:bg-yellow-600/20 dark:text-yellow-300';
	}
	
	if (status.includes('delivering')) {
		return 'bg-orange-100 text-orange-700 dark:bg-orange-600/20 dark:text-orange-300';
	}
	
	if (status.includes('delivered')) {
		return 'bg-blue-100 text-blue-700 dark:bg-blue-600/20 dark:text-blue-300';
	}
	
	if (status.includes('success')) {
		return 'bg-emerald-100 text-emerald-700 dark:bg-emerald-600/20 dark:text-emerald-300';
	}
	
	if (status.includes('failure') || status.includes('error')) {
		return 'bg-rose-100 text-rose-700 dark:bg-rose-600/20 dark:text-rose-300';
	}
	
	return 'bg-slate-100 text-slate-700 dark:bg-slate-600/20 dark:text-slate-300';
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

export default function UserReleases() {
	const navigate = useNavigate();
	const { showToast, ToastComponent } = useToast();

	const [releases, setReleases] = useState<VideoRelease[]>([]);
	const [loadingReleases, setLoadingReleases] = useState<boolean>(false);
	const [releasesError, setReleasesError] = useState<string | null>(null);
	const [releasesSearch, setReleasesSearch] = useState<string>('');
	const [debouncedReleasesSearch, setDebouncedReleasesSearch] = useState<string>('');
	const [selectedMonthYear, setSelectedMonthYear] = useState<string>('all');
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

	const monthYearOptions = generateMonthYearOptions();

	const renderCountText = () => {
		if (loadingReleases) return 'Loading…';
		const rows = Array.isArray(releases) ? releases : [];
		if (initialTotal != null) {
			const PAGE_SIZE = 10;
			const startIdx = (pageNumber - 1) * PAGE_SIZE + 1;
			const endIdx = Math.min(startIdx + Math.max(rows.length, 1) - 1, initialTotal);
			const suffix = initialTotal === 1 ? 'estimated item' : 'estimated items';
			return `Showing ${startIdx}-${endIdx} of ${initialTotal} ${suffix}`;
		}
		if (totalStr) {
			const matches = totalStr.match(/\d+/g);
			const lastNum = matches && matches.length > 0 ? parseInt(matches[matches.length - 1], 10) : NaN;
			const suffix = lastNum === 1 ? 'estimated item' : 'estimated items';
			return `Showing ${totalStr.replace('/', ' of ')} ${suffix}`;
		}
		return `${rows.length} result${rows.length !== 1 ? 's' : ''}`;
	};

	const Pagination = () => (
		<div className="flex items-center gap-1 text-xs">
			<button onClick={handlePrevPage} disabled={!prevCursor || loadingReleases} className="h-7 w-7 inline-flex items-center justify-center rounded-md border border-slate-300 bg-white/70 text-slate-600 hover:bg-white disabled:opacity-40 disabled:hover:bg-white dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300 dark:hover:bg-slate-700/60"><span className="sr-only">Previous</span><svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5l-5 5 5 5"/></svg></button>
			<button onClick={handleNextPage} disabled={!nextCursor || loadingReleases} className="h-7 w-7 inline-flex items-center justify-center rounded-md border border-slate-300 bg-white/70 text-slate-600 hover:bg-white disabled:opacity-40 disabled:hover:bg-white dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300 dark:hover:bg-slate-700/60"><span className="sr-only">Next</span><svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M8 5l5 5-5 5"/></svg></button>
		</div>
	);

	const truncate = (str: string, maxLen: number = 50) => {
		if (!str || str === '—') return str;
		return str.length > maxLen ? str.substring(0, maxLen) + '...' : str;
	};

	return (
		<div className="w-full mx-auto p-6">
			{ToastComponent}

			{/* Header */}
			<div className="mb-5 flex items-center gap-3">
				<div className="h-10 w-10 rounded-xl bg-indigo-100 text-indigo-600 ring-1 ring-indigo-200 grid place-items-center dark:bg-indigo-600/20 dark:text-indigo-300 dark:ring-indigo-500/30">
					<Truck className="h-5 w-5" />
				</div>
				<div>
					<h1 className="text-xl font-semibold text-slate-800 dark:text-slate-100">YouTube Deliveries</h1>
					<p className="text-xs text-slate-500 dark:text-slate-400">
						{loadingReleases ? 'Loading…' : 'View and manage your video deliveries'}
					</p>
				</div>
			</div>

			{/* New Delivery Button */}
			<div className="mb-6">
				<button
					type="button"
					onClick={() => navigate('/deliveries/new')}
					className="w-full inline-flex items-center justify-center gap-3 rounded-2xl bg-indigo-600 px-6 py-4 text-lg font-semibold text-white shadow-lg shadow-indigo-600/20 ring-1 ring-indigo-500/50 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-400/60 active:bg-indigo-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
				>
					<Package className="h-6 w-6" />
					<span>New Delivery</span>
				</button>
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
							placeholder="Search by video title or song title..."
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
						{monthYearOptions.map((option) => (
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
					className="w-auto px-3 py-2 rounded-lg border border-indigo-300 bg-indigo-600/10 hover:bg-indigo-600/20 text-indigo-700 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-400/40 dark:border-indigo-500/30 dark:bg-indigo-600/20 dark:hover:bg-indigo-600/30 dark:text-indigo-400 whitespace-nowrap flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
					aria-label={downloading ? 'Downloading CSV' : 'Download CSV'}
					disabled={downloading}
					onClick={handleDownload}
				>
					{downloading ? (
						<svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" opacity="0.25"/><path d="M12 2a10 10 0 0 1 10 10" /></svg>
					) : (
						<svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>
					)}
					<span>{downloading ? 'Downloading…' : 'Download CSV'}</span>
				</button>
			</div>
		</div>			{/* Releases Table */}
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
						<div className="p-8 text-center">
							<p className="text-sm text-slate-500 dark:text-slate-400 mb-4">No deliveries found</p>
						<button
							type="button"
							onClick={() => navigate('/deliveries/new')}
							className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 ring-1 ring-indigo-500/50 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-400/60 active:bg-indigo-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
						>
							<Package className="h-5 w-5" />
							<span>Create Your First Delivery</span>
						</button>
						</div>
					) : (
						<table className="w-full text-sm">
							<thead className="bg-slate-50/80 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800">
								<tr>
									<th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300">Sent</th>
									<th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300">Video Info</th>
									<th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300">YouTube IDs</th>
									<th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300">Music Metadata</th>
									<th className="px-4 py-3 text-right text-xs font-semibold text-slate-700 dark:text-slate-300">Actions</th>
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
												<div 
													className="text-left text-slate-800 dark:text-slate-200 font-medium" 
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
																className="w-5 h-5 rounded-full object-cover ring-1 ring-slate-200 dark:ring-slate-700 flex-shrink-0"
															/>
														)}
													<a 
														href={`https://www.youtube.com/channel/${release.channel}`}
														target="_blank"
														rel="noopener noreferrer"
														className="text-slate-600 dark:text-slate-400 text-xs hover:text-indigo-600 dark:hover:text-indigo-400"
													>
														{truncate(channelInfo.title)}
													</a>
													</div>
												);
										})()}											{/* Organization */}
											<div className="text-slate-500 dark:text-slate-500 text-[10px]" title={getOrganizationName(release.organization, release.channel, channelsMap)}>
												{truncate(getOrganizationName(release.organization, release.channel, channelsMap))}
											</div>
											
										{/* Delivery Type and Method */}
										<div className="flex flex-wrap items-center gap-1.5">
											<span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium ${
												formatDeliveryType(release.delivery_type) === 'Music Video'
													? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-600/20 dark:text-indigo-300'
													: 'bg-purple-100 text-purple-700 dark:bg-purple-600/20 dark:text-purple-300'
											}`}>
												{formatDeliveryType(release.delivery_type)}
											</span>
											<span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium ${
												formatDeliveryMethod(release.delivery_method) === 'YouTube + Content ID'
													? 'bg-orange-100 text-orange-700 dark:bg-orange-600/20 dark:text-orange-300'
													: formatDeliveryMethod(release.delivery_method) === 'Content ID Only'
													? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-600/20 dark:text-yellow-300'
													: 'bg-red-100 text-red-700 dark:bg-red-600/20 dark:text-red-300'
											}`}>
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
											</div>
											
										{/* Codes */}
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
								<td className="px-4 py-3 text-right">
									<div className="flex flex-col items-end gap-2">
										<button onClick={() => handleEdit(release.id)} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-sm font-medium text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-900/20">
											<Pencil className="h-3.5 w-3.5" />
											Edit
										</button>
										<button onClick={() => handleTakedown(release.id)} className="rounded-lg px-3 py-1 text-sm font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-900/20">Takedown</button>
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

			{showTakedownDialog && (
				<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
					<div className="w-full max-w-md rounded-lg bg-white p-6 dark:bg-slate-800">
						<div className="mb-4 flex items-center gap-3">
							<div className="flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 dark:bg-rose-900/20">
								<Info className="h-6 w-6 text-rose-600 dark:text-rose-400" />
							</div>
							<h3 className="text-lg font-semibold text-slate-900 dark:text-white">Confirm Takedown</h3>
						</div>
						<p className="mb-6 text-sm text-slate-600 dark:text-slate-400">
							Are you sure you want to initiate a takedown for this delivery? This action cannot be undone.
						</p>
						<div className="flex gap-3">
							<button onClick={() => { setShowTakedownDialog(false); setTakedownReleaseId(null); }} disabled={takingDown} className="flex-1 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700">Cancel</button>
							<button onClick={confirmTakedown} disabled={takingDown} className="flex-1 rounded-lg bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-700 disabled:opacity-50">{takingDown ? 'Processing...' : 'Confirm Takedown'}</button>
						</div>
					</div>
				</div>
			)}
		</div>
	);
}
