import { Video, Youtube, Fingerprint, Music2, Tv2, Info, Package, Truck, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { getContentLibrary, type ContentLibraryItem, getSignedVideoDownload } from '@/api/contentLibrary';
import { getUserChannels, type ChannelItem } from '@/api/channels';
import { getTerritories, type Territory, getGenres, type Genre, getParentalWarnings, type ParentalWarning } from '@/api/enums';
import { createVideoRelease, updateVideoRelease, getVideoReleases, type VideoRelease } from '@/api/videoReleases';
import { uploadToSignedUrlWithProgress } from '@/api/matterAssets';
import { getCookie } from '@/api/data';
import { useToast } from '@/components/Toast';

// Simple in-memory cache to avoid re-requesting signed URLs for previews
const videoUrlCache = new Map<string, string>();

function VideoPreview({ filepath, onDurationLoad }: { filepath: string; onDurationLoad?: (duration: number) => void }) {
	const [url, setUrl] = useState<string | null>(() => videoUrlCache.get(filepath) || null);
	const [loading, setLoading] = useState<boolean>(() => !videoUrlCache.has(filepath));
	const [err, setErr] = useState<string | null>(null);

	useEffect(() => {
		let isMounted = true;
		const cached = videoUrlCache.get(filepath);
		if (cached) {
			setUrl(cached);
			setLoading(false);
			return () => { isMounted = false; };
		}
		(async () => {
			setLoading(true);
			setErr(null);
			const res = await getSignedVideoDownload(filepath);
			if (!isMounted) return;
			if (res.ok && res.data?.signedURL) {
				videoUrlCache.set(filepath, res.data.signedURL);
				setUrl(res.data.signedURL);
			} else {
				setErr('Failed to load preview');
			}
			setLoading(false);
		})();
		return () => { isMounted = false; };
	}, [filepath]);

	return (
		<div className="w-full">
			<div className="overflow-hidden rounded-lg ring-1 ring-slate-200 dark:ring-slate-800 bg-slate-100 dark:bg-slate-800" style={{ aspectRatio: '16 / 9' }}>
				{loading ? (
					<div className="w-full h-full animate-pulse bg-slate-200/80 dark:bg-slate-700/60" />
				) : url ? (
					<video 
						className="w-full h-full object-cover" 
						controls 
						preload="metadata" 
						src={url}
						onLoadedMetadata={(e) => {
							const video = e.currentTarget;
							if (onDurationLoad && !isNaN(video.duration)) {
								onDurationLoad(video.duration);
							}
						}}
					/>
				) : (
					<div className="w-full h-full grid place-items-center text-slate-400">
						<Video className="h-6 w-6" />
					</div>
				)}
			</div>
			{err && <div className="mt-1 text-[10px] text-rose-500">Preview unavailable</div>}
		</div>
	);
}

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

function getChannelInfo(channelId: string, channelsMap: Map<string, { title: string; orgName: string; imageUrl: string | null }>): { title: string; imageUrl: string | null } {
	const channelData = channelsMap.get(channelId);
	return {
		title: channelData?.title || channelId || '—',
		imageUrl: channelData?.imageUrl || null
	};
}

function getOrganizationName(orgId: string, channelId: string, channelsMap: Map<string, { title: string; orgName: string; imageUrl: string | null }>): string {
	// First try to get org name from the channels map using the channel ID
	const channelData = channelsMap.get(channelId);
	if (channelData?.orgName) {
		return channelData.orgName;
	}
	// Fallback to the org ID if no match found
	return orgId || '—';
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

export default function Releases() {
	const navigate = useNavigate();
	const params = useParams<{ id?: string }>();
	
	// Toast notifications
	const { showToast, ToastComponent } = useToast();

	// Detect if we're on /deliveries/new or /deliveries/edit/:id
	const isNewRoute = window.location.pathname === '/deliveries/new';
	const isEditRoute = window.location.pathname.startsWith('/deliveries/edit/');
	const wizardOpen = isNewRoute || isEditRoute;

	// Scroll to top when route changes
	useEffect(() => {
		window.scrollTo(0, 0);
	}, [isNewRoute, isEditRoute, params.id]);

	// Clear thumbnail state when wizard closes (navigating away from wizard)
	useEffect(() => {
		if (!wizardOpen) {
			setThumbnailFile(null);
			setThumbnailObjectName('');
			setThumbnailPreviewUrl('');
			setThumbnailUploading(false);
			setThumbnailError(null);
		}
	}, [wizardOpen]);

	// Releases data (for the table outside wizard)
	const [releases, setReleases] = useState<VideoRelease[]>([]);
	const [loadingReleases, setLoadingReleases] = useState<boolean>(false);
	const [releasesError, setReleasesError] = useState<string | null>(null);
	const [releasesSearch, setReleasesSearch] = useState<string>('');
	const [debouncedReleasesSearch, setDebouncedReleasesSearch] = useState<string>('');
	const [selectedMonthYear, setSelectedMonthYear] = useState<string>('all');

	// Channels lookup for mapping IDs to names
	const [channelsMap, setChannelsMap] = useState<Map<string, { title: string; orgName: string; imageUrl: string | null }>>(new Map());

	// Wizard state (removed wizardOpen - now derived from route)
	const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
	const [selectedVideoId, setSelectedVideoId] = useState<string | number | null>(null);

	const [releaseType, setReleaseType] = useState<null | 'web' | 'music'>(null);
	const [delivery, setDelivery] = useState<null | 'combined' | 'video' | 'contentid'>(null);
	const [processingDelivery, setProcessingDelivery] = useState(false);
	const [selectedChannelId, setSelectedChannelId] = useState<string | null>(null);
  const [selectedChannelOrg, setSelectedChannelOrg] = useState<string | null>(null);

	// Edit mode state
	const [isEditMode, setIsEditMode] = useState(false);
	const [editingReleaseId, setEditingReleaseId] = useState<string | number | null>(null);

	// Step 5 (Web Video details) state
	const [webVideoTitle, setWebVideoTitle] = useState<string>('');
	const [webVideoDescription, setWebVideoDescription] = useState<string>('');
	const [webVideoVisibility, setWebVideoVisibility] = useState<'Unlisted' | 'Public' | 'Scheduled'>('Unlisted');
	const [webVideoKeywordsList, setWebVideoKeywordsList] = useState<string[]>([]);
	const [webVideoKeywordsInput, setWebVideoKeywordsInput] = useState<string>('');
	const [webVideoMadeForKids, setWebVideoMadeForKids] = useState<boolean>(false);
	const [webVideoMatchPolicy, setWebVideoMatchPolicy] = useState<'Monetize' | 'Track' | 'Block'>('Monetize');
	// Optional Custom ID (for Content ID related deliveries)
	const [customId, setCustomId] = useState<string>('');
	// Optional Asset Labels (for Content ID related deliveries)
	const [assetLabelsList, setAssetLabelsList] = useState<string[]>([]);
	const [assetLabelsInput, setAssetLabelsInput] = useState<string>('');
	// Thumbnail upload state (for YouTube + Content ID and YouTube Only deliveries)
	const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
	const [thumbnailObjectName, setThumbnailObjectName] = useState<string>('');
	const [thumbnailPreviewUrl, setThumbnailPreviewUrl] = useState<string>('');
	const [thumbnailUploading, setThumbnailUploading] = useState<boolean>(false);
	const [thumbnailError, setThumbnailError] = useState<string | null>(null);

	// Step 5 (Music Video details) state
	const [musicSongTitle, setMusicSongTitle] = useState<string>('');
	const [musicMainArtists, setMusicMainArtists] = useState<string[]>(['']);
	const [musicFeaturedArtists, setMusicFeaturedArtists] = useState<string[]>([]); // optional
	const [musicRecordLabel, setMusicRecordLabel] = useState<string>(''); // optional
	const [musicGenre, setMusicGenre] = useState<string>('');
	const [musicSubgenre, setMusicSubgenre] = useState<string>(''); // optional
	const [showMusicSubgenre, setShowMusicSubgenre] = useState<boolean>(false);
	const [musicCopyrightYear, setMusicCopyrightYear] = useState<string>('');
	const [musicCopyrightText, setMusicCopyrightText] = useState<string>('');
	const [musicReleaseDate, setMusicReleaseDate] = useState<string>(''); // YYYY-MM-DD
	const [musicComposersList, setMusicComposersList] = useState<string[]>([]);
	const [musicComposersInput, setMusicComposersInput] = useState<string>('');
	const [musicProducersList, setMusicProducersList] = useState<string[]>([]);
	const [musicProducersInput, setMusicProducersInput] = useState<string>('');
	const [musicDirectorsList, setMusicDirectorsList] = useState<string[]>([]);
	const [musicDirectorsInput, setMusicDirectorsInput] = useState<string>('');
	const [musicExplicit, setMusicExplicit] = useState<string>('NotExplicit');
	const [musicAudioISRC, setMusicAudioISRC] = useState<string>('');
	const [musicVideoISRC, setMusicVideoISRC] = useState<string>('');
	const [musicUPCEAN, setMusicUPCEAN] = useState<string>('');
	// ISRC generation state
	const [isAudioISRCGenerated, setIsAudioISRCGenerated] = useState<boolean>(false);
	const [isVideoISRCGenerated, setIsVideoISRCGenerated] = useState<boolean>(false);
	const [isGeneratingAudioISRC, setIsGeneratingAudioISRC] = useState<boolean>(false);
	const [isGeneratingVideoISRC, setIsGeneratingVideoISRC] = useState<boolean>(false);
	const [showAudioISRCConfirm, setShowAudioISRCConfirm] = useState<boolean>(false);
	const [showVideoISRCConfirm, setShowVideoISRCConfirm] = useState<boolean>(false);
	
	// Scheduled publish fields (only used when Visibility is Scheduled)
	const defaultTz = ((): string => {
		try {
			const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
			return tz || 'UTC';
		} catch {
			return 'UTC';
		}
	})();
	const [scheduledDate, setScheduledDate] = useState<string>(''); // YYYY-MM-DD
	const [scheduledTime, setScheduledTime] = useState<string>(''); // HH:MM
	const [scheduledTimezone, setScheduledTimezone] = useState<string>(defaultTz);
	const timezoneOptions: string[] = ((): string[] => {
		try {
			const anyIntl: any = Intl as any;
			if (typeof anyIntl.supportedValuesOf === 'function') {
				const vals = anyIntl.supportedValuesOf('timeZone');
				if (Array.isArray(vals) && vals.length > 0) return vals as string[];
			}
		} catch {}
		return [
			'UTC',
			'America/Los_Angeles',
			'America/Denver',
			'America/Chicago',
			'America/New_York',
			'Europe/London',
			'Europe/Paris',
			'Europe/Berlin',
			'Asia/Kolkata',
			'Asia/Tokyo',
			'Australia/Sydney'
		];
	})();

	// Territories list for Step 5
	const [territories, setTerritories] = useState<Territory[]>([]);
	const [loadingTerritories, setLoadingTerritories] = useState<boolean>(false);
	const [territoriesError, setTerritoriesError] = useState<string | null>(null);
	const [selectedTerritories, setSelectedTerritories] = useState<string[]>([]);
	const [territoriesOpen, setTerritoriesOpen] = useState<boolean>(false);
	const [territoryQuery, setTerritoryQuery] = useState<string>('');
	const territoriesFetchedRef = useRef(false);
	const territoriesDropdownRef = useRef<HTMLDivElement | null>(null);
	const territoriesAutoSelectedRef = useRef(false);

	// Genres list for Step 5
	const [genres, setGenres] = useState<Genre[]>([]);
	const [loadingGenres, setLoadingGenres] = useState<boolean>(false);
	const [genresError, setGenresError] = useState<string | null>(null);
	const genresFetchedRef = useRef(false);

	// Parental Warnings list for Step 5
	const [parentalWarnings, setParentalWarnings] = useState<ParentalWarning[]>([]);
	const [loadingParentalWarnings, setLoadingParentalWarnings] = useState<boolean>(false);
	const [parentalWarningsError, setParentalWarningsError] = useState<string | null>(null);
	const parentalWarningsFetchedRef = useRef(false);

	// Content Library data for Step 1
	const [items, setItems] = useState<ContentLibraryItem[]>([]);
	const [loadingItems, setLoadingItems] = useState<boolean>(true);
	const [itemsError, setItemsError] = useState<string | null>(null);
	const [search, setSearch] = useState('');
	const [debouncedSearch, setDebouncedSearch] = useState('');
	const debounceRef = useRef<number | null>(null);
	const releasesDebounceRef = useRef<number | null>(null);
	const routeInitializedRef = useRef<string | null>(null);

	// Channels data for Step 4 (client-side search only)
	const [channels, setChannels] = useState<ChannelItem[]>([]);
	const [loadingChannels, setLoadingChannels] = useState<boolean>(false);
	const [channelsError, setChannelsError] = useState<string | null>(null);
	const [channelSearch, setChannelSearch] = useState('');

	// Confirmation dialog state
	const [showConfirmDialog, setShowConfirmDialog] = useState<boolean>(false);
	const [pendingDeliveryAction, setPendingDeliveryAction] = useState<(() => void) | null>(null);
	const [isDelivering, setIsDelivering] = useState<boolean>(false);

	const loadItems = useCallback(async (q?: string) => {
		setLoadingItems(true);
		setItemsError(null);
		const res = await getContentLibrary(q);
		if (res.ok && Array.isArray(res.data)) {
			setItems(res.data);
		} else {
			setItems([]);
			setItemsError('Failed to load content');
		}
		setLoadingItems(false);
	}, []);

	useEffect(() => {
		if (!wizardOpen) return;
		// Debounce search updates
		if (debounceRef.current) window.clearTimeout(debounceRef.current);
		debounceRef.current = window.setTimeout(() => setDebouncedSearch(search.trim()), 300) as unknown as number;
		return () => { if (debounceRef.current) window.clearTimeout(debounceRef.current); };
	}, [search, wizardOpen]);

	useEffect(() => {
		if (!wizardOpen) return;
		loadItems(debouncedSearch);
	}, [debouncedSearch, loadItems, wizardOpen]);

	// Debounce releases search
	useEffect(() => {
		if (releasesDebounceRef.current) window.clearTimeout(releasesDebounceRef.current);
		releasesDebounceRef.current = window.setTimeout(() => setDebouncedReleasesSearch(releasesSearch.trim()), 300) as unknown as number;
		return () => { if (releasesDebounceRef.current) window.clearTimeout(releasesDebounceRef.current); };
	}, [releasesSearch]);

	const loadTopChannels = useCallback(async () => {
		setLoadingChannels(true);
		setChannelsError(null);
		try {
			// Load once from server without search; filter happens client-side
			const res = await getUserChannels();
			if (!res.ok || !Array.isArray(res.data)) {
				setChannels([]);
				setChannelsError('Failed to load channels');
			} else {
				setChannels(res.data);
			}
		} catch (_e) {
			setChannels([]);
			setChannelsError('Failed to load channels');
		} finally {
			setLoadingChannels(false);
		}
	}, []);

	const loadReleases = useCallback(async (search?: string) => {
		setLoadingReleases(true);
		setReleasesError(null);
		try {
			const res = await getVideoReleases(search);
			if (res.ok && Array.isArray(res.data)) {
				setReleases(res.data);
			} else {
				setReleases([]);
				setReleasesError('Failed to load releases');
			}
		} catch (_e) {
			setReleases([]);
			setReleasesError('Failed to load releases');
		} finally {
			setLoadingReleases(false);
		}
	}, []);

	const loadChannelsForReleases = useCallback(async () => {
		try {
			const res = await getUserChannels();
			if (res.ok && Array.isArray(res.data)) {
				// Build a map of channel ID -> { title, orgName, imageUrl }
				const map = new Map<string, { title: string; orgName: string; imageUrl: string | null }>();
				res.data.forEach((channel) => {
					const orgName = channel.organization_name || 
						(typeof channel.organization === 'object' && channel.organization?.name) || 
						'';
					const imageUrl = channel.image_url || null;
					map.set(channel.id, { title: channel.title, orgName, imageUrl });
				});
				setChannelsMap(map);
			}
		} catch (_e) {
			// Silent fail - just won't have channel names
		}
	}, []);

	useEffect(() => {
		if (!wizardOpen) return;
		if (step !== 4) return;
		// Only fetch once when entering step 4 if list is empty
		if (channels.length === 0) {
			loadTopChannels();
		}
	}, [wizardOpen, step, channels.length, loadTopChannels]);

	// Initialize wizard state based on route
	useEffect(() => {
		const currentPath = window.location.pathname;
		
		if (isNewRoute) {
			// Check if we've already initialized this route to prevent HMR resets
			if (routeInitializedRef.current === currentPath) {
				return;
			}
			
			// Reset everything for new delivery
			routeInitializedRef.current = currentPath;
			setStep(1);
			setIsEditMode(false);
			setEditingReleaseId(null);
			setSelectedVideoId(null);

			setReleaseType(null);
			setDelivery(null);
			setSelectedChannelId(null);
			setSelectedChannelOrg(null);
			setScheduledDate('');
			setScheduledTime('');
			setScheduledTimezone(defaultTz);
			setWebVideoTitle('');
			setWebVideoDescription('');
			setWebVideoVisibility('Unlisted');
			setWebVideoMadeForKids(false);
			setWebVideoMatchPolicy('Monetize');
			setCustomId('');
			setAssetLabelsList([]);
			setAssetLabelsInput('');
			setWebVideoKeywordsList([]);
			setWebVideoKeywordsInput('');
			setSelectedTerritories([]);
			territoriesFetchedRef.current = false;
			territoriesAutoSelectedRef.current = false;
			setMusicSongTitle('');
			setMusicMainArtists(['']);
			setMusicFeaturedArtists([]);
			setMusicRecordLabel('');
			setMusicGenre('');
			setMusicSubgenre('');
			setShowMusicSubgenre(false);
			setMusicCopyrightYear('');
			setMusicCopyrightText('');
			setMusicReleaseDate('');
			setMusicComposersList([]);
			setMusicComposersInput('');
			setMusicProducersList([]);
			setMusicProducersInput('');
			setMusicDirectorsList([]);
			setMusicDirectorsInput('');
			setMusicExplicit('NotExplicit');
			setMusicAudioISRC('');
			setMusicVideoISRC('');
			setMusicUPCEAN('');
			setIsAudioISRCGenerated(false);
			setIsVideoISRCGenerated(false);
		} else if (isEditRoute && params.id) {
			// Load release data for editing
			setIsEditMode(true);
			setEditingReleaseId(params.id);
			setStep(5);
			
			// Load channels if not already loaded (needed to display channel name)
			if (channels.length === 0) {
				loadTopChannels();
			}
			
			// Find the release from the loaded releases
			const release = releases.find(r => String(r.id) === String(params.id));
			if (release) {
				const isMusicVideo = release.delivery_type === 'ShortFormMusicalWorkVideo' || release.delivery_type === 'LongFormMusicalWorkVideo';
				const releaseTypeValue: 'web' | 'music' = isMusicVideo ? 'music' : 'web';
				const deliveryValue = release.delivery_method as 'combined' | 'video' | 'contentid';
				
				setSelectedVideoId(release.video_file);
				setReleaseType(releaseTypeValue);
				setDelivery(deliveryValue);
				setSelectedChannelId(release.channel);
				setSelectedChannelOrg(release.organization);
				
				const releaseData = release as any;
				
				if (isMusicVideo) {
					setMusicSongTitle(release.song_title || '');
					setMusicMainArtists(Array.isArray(release.artist) && release.artist.length > 0 ? release.artist : ['']);
					setMusicFeaturedArtists(Array.isArray(release.featured_artist) ? release.featured_artist : []);
					setMusicRecordLabel(releaseData.label || '');
					setMusicAudioISRC(release.audio_isrc || '');
					setMusicVideoISRC(release.video_isrc || '');
					setMusicUPCEAN(release.upc || '');
					
					setMusicGenre(releaseData.genre || '');
					setMusicSubgenre(releaseData.subgenre || '');
					setShowMusicSubgenre(Boolean(releaseData.subgenre));
					setMusicCopyrightYear(releaseData.copyright_year || '');
					setMusicCopyrightText(releaseData.copyright_text || '');
					setMusicReleaseDate(releaseData.release_date || '');
					setMusicComposersList(Array.isArray(releaseData.composers) ? releaseData.composers : []);
					setMusicProducersList(Array.isArray(releaseData.producers) ? releaseData.producers : []);
					setMusicDirectorsList(Array.isArray(releaseData.directors) ? releaseData.directors : []);
					setMusicExplicit(releaseData.explicit || '');
					
					// Also populate web video fields for Music Videos (used in the form)
					setWebVideoTitle(release.video_title || '');
					setWebVideoDescription(releaseData.description || '');
					setWebVideoKeywordsList(Array.isArray(releaseData.keywords) ? releaseData.keywords : []);
					setWebVideoMadeForKids(Boolean(releaseData.made_for_kids));
					setWebVideoMatchPolicy(releaseData.match_policy || 'Monetize');
					setCustomId(releaseData.custom_id || '');
					setAssetLabelsList(Array.isArray(releaseData.asset_labels) ? releaseData.asset_labels : []);
					
					const visibilityValue = releaseData.visibility ? (releaseData.visibility.charAt(0).toUpperCase() + releaseData.visibility.slice(1)) : 'Unlisted';
					setWebVideoVisibility(visibilityValue as any);
					
					// Parse scheduled time if present
					if (releaseData.schedule_time) {
						try {
							// Parse the UTC datetime from database
							const utcDate = new Date(releaseData.schedule_time);
							
							// Convert to user's default timezone
							const formatter = new Intl.DateTimeFormat('en-CA', {
								timeZone: defaultTz,
								year: 'numeric',
								month: '2-digit',
								day: '2-digit',
								hour: '2-digit',
								minute: '2-digit',
								hour12: false
							});
							
							const parts = formatter.formatToParts(utcDate);
							const year = parts.find(p => p.type === 'year')?.value;
							const month = parts.find(p => p.type === 'month')?.value;
							const day = parts.find(p => p.type === 'day')?.value;
							const hour = parts.find(p => p.type === 'hour')?.value;
							const minute = parts.find(p => p.type === 'minute')?.value;
							
							if (year && month && day) {
								setScheduledDate(`${year}-${month}-${day}`);
							}
							if (hour && minute) {
								setScheduledTime(`${hour}:${minute}`);
							}
							setScheduledTimezone(defaultTz);
						} catch (e) {
							console.error('Error parsing schedule_time:', e);
						}
					}
				} else {
					setWebVideoTitle(release.video_title || '');
					setWebVideoDescription(releaseData.description || '');
					
					const visibilityValue = releaseData.visibility ? (releaseData.visibility.charAt(0).toUpperCase() + releaseData.visibility.slice(1)) : 'Unlisted';
					setWebVideoVisibility(visibilityValue as any);
					
					setWebVideoKeywordsList(Array.isArray(releaseData.keywords) ? releaseData.keywords : []);
					setWebVideoMadeForKids(Boolean(releaseData.made_for_kids));
					setWebVideoMatchPolicy(releaseData.match_policy || 'Monetize');
					setCustomId(releaseData.custom_id || '');
					setAssetLabelsList(Array.isArray(releaseData.asset_labels) ? releaseData.asset_labels : []);
					
					if (releaseData.schedule_time) {
						try {
							// Parse the UTC datetime from database
							const utcDate = new Date(releaseData.schedule_time);
							
							// Convert to user's default timezone
							const formatter = new Intl.DateTimeFormat('en-CA', {
								timeZone: defaultTz,
								year: 'numeric',
								month: '2-digit',
								day: '2-digit',
								hour: '2-digit',
								minute: '2-digit',
								hour12: false
							});
							
							const parts = formatter.formatToParts(utcDate);
							const year = parts.find(p => p.type === 'year')?.value;
							const month = parts.find(p => p.type === 'month')?.value;
							const day = parts.find(p => p.type === 'day')?.value;
							const hour = parts.find(p => p.type === 'hour')?.value;
							const minute = parts.find(p => p.type === 'minute')?.value;
							
							if (year && month && day) {
								setScheduledDate(`${year}-${month}-${day}`);
							}
							if (hour && minute) {
								setScheduledTime(`${hour}:${minute}`);
							}
							setScheduledTimezone(defaultTz);
						} catch (e) {
							console.error('Error parsing schedule_time:', e);
						}
					}
				}
				
				// Parse territories if present
				setSelectedTerritories(Array.isArray(releaseData.territories) ? releaseData.territories : []);
				
				// Load existing thumbnail if present
				if (release.thumbnail) {
					setThumbnailObjectName(release.thumbnail);
					// Get preview URL for existing thumbnail
					getSignedVideoDownload(release.thumbnail).then((previewRes) => {
						if (previewRes.ok && previewRes.data?.signedURL) {
							setThumbnailPreviewUrl(previewRes.data.signedURL);
						}
					});
				}
			}
		}
		
		// Clear the initialization ref when the route actually changes
		return () => {
			if (window.location.pathname !== currentPath) {
				routeInitializedRef.current = null;
			}
		};
	}, [isNewRoute, isEditRoute, params.id, releases, defaultTz, channels.length, loadTopChannels]);

	// Load releases and channels when component mounts and when wizard closes
	useEffect(() => {
		if (!wizardOpen) {
			// Build search query with month/year filter
			let searchQuery = debouncedReleasesSearch;
			
			if (selectedMonthYear && selectedMonthYear !== 'all') {
				const [year, month] = selectedMonthYear.split('-');
				const monthYearFilter = `month:${month} year:${year}`;
				searchQuery = searchQuery 
					? `${searchQuery} ${monthYearFilter}` 
					: monthYearFilter;
			}
			
			loadReleases(searchQuery);
			loadChannelsForReleases();
		}
	}, [wizardOpen, debouncedReleasesSearch, selectedMonthYear, loadReleases, loadChannelsForReleases]);

	const startWizard = () => {
		// Clear thumbnail state when starting a new delivery
		navigate('/deliveries/new');
	};

	const cancelWizard = () => {
		navigate('/deliveries');
		setReleaseType(null);
		setDelivery(null);
    	setSelectedChannelId(null);
    	setSelectedChannelOrg(null);
		setScheduledDate('');
		setScheduledTime('');
		setScheduledTimezone(defaultTz);

		// Reset Step 5 state
		setWebVideoTitle('');
		setWebVideoDescription('');
		setWebVideoVisibility('Unlisted');
		setWebVideoMadeForKids(false);
		setWebVideoMatchPolicy('Monetize');
		setCustomId('');
			setWebVideoKeywordsList([]);
			setWebVideoKeywordsInput('');
		setSelectedTerritories([]);
		territoriesFetchedRef.current = false;
		territoriesAutoSelectedRef.current = false;
		// Reset thumbnail state
		setThumbnailFile(null);
		setThumbnailObjectName('');
		setThumbnailPreviewUrl('');
		setThumbnailUploading(false);
		setThumbnailError(null);

		// Reset Step 5 (Music) state
		setMusicSongTitle('');
		setMusicMainArtists(['']);
		setMusicFeaturedArtists([]);
		setMusicGenre('');
		setMusicSubgenre('');
		setShowMusicSubgenre(false);
		setMusicCopyrightYear('');
		setMusicCopyrightText('');
		setMusicReleaseDate('');
		setMusicComposersList([]);
		setMusicComposersInput('');
		setMusicProducersList([]);
		setMusicProducersInput('');
		setMusicDirectorsList([]);
		setMusicDirectorsInput('');
		setMusicExplicit('NotExplicit');
		setMusicAudioISRC('');
		setMusicVideoISRC('');
		setMusicUPCEAN('');
		setIsAudioISRCGenerated(false);
		setIsVideoISRCGenerated(false);

		// Reset thumbnail state
		setThumbnailFile(null);
		setThumbnailObjectName('');
		setThumbnailPreviewUrl('');
		setThumbnailUploading(false);
		setThumbnailError(null);

		// Reset edit mode state
		setIsEditMode(false);
		setEditingReleaseId(null);
	};

	const handleThumbnailUpload = useCallback(async (file: File) => {
		setThumbnailError(null);
		setThumbnailUploading(true);
		try {
			// Validate file type
			if (!file.type.match(/image\/(jpeg|jpg|png)/i)) {
				throw new Error('Please select a JPG or PNG file');
			}

			// Validate file size (max 2MB)
			const maxSize = 2 * 1024 * 1024; // 2MB in bytes
			if (file.size > maxSize) {
				throw new Error('Thumbnail file size must be 2MB or less');
			}

			// Get signed URL from backend
			const csrf = getCookie('csrf');
			const signedRes = await fetch('/api/signed-url/thumbnails', {
				method: 'POST',
				credentials: 'include',
				headers: {
					'Content-Type': 'application/json',
					...(csrf ? { 'X-CSRF-Token': csrf } : {}),
				},
				body: JSON.stringify({ filename: file.name }),
			});

			if (!signedRes.ok) {
				throw new Error('Failed to get signed upload URL');
			}

			const { signedURL, objectName, contentType } = await signedRes.json();
			if (!signedURL || !objectName) {
				throw new Error('Signed URL response missing required fields');
			}

			// Upload to GCS
			const putResult = await uploadToSignedUrlWithProgress(signedURL, file, {
				contentType: contentType || file.type || 'image/jpeg',
			});

			if (!putResult.ok) {
				throw new Error(`Upload failed (${putResult.status} ${putResult.statusText})`);
			}

			// Save the objectName to submit with the delivery
			setThumbnailObjectName(objectName);
			setThumbnailFile(file);

			// Get a preview URL for the uploaded thumbnail
			const previewRes = await getSignedVideoDownload(objectName);
			if (previewRes.ok && previewRes.data?.signedURL) {
				setThumbnailPreviewUrl(previewRes.data.signedURL);
			}
		} catch (err: any) {
			setThumbnailError(err?.message || 'Thumbnail upload failed');
			setThumbnailFile(null);
			setThumbnailObjectName('');
			setThumbnailPreviewUrl('');
		} finally {
			setThumbnailUploading(false);
		}
	}, []);

	const generateAudioISRC = useCallback(async () => {
		setIsGeneratingAudioISRC(true);
		setShowAudioISRCConfirm(false);
		try {
			const csrf = getCookie('csrf');
			const res = await fetch('/api/isrcs', {
				method: 'POST',
				credentials: 'include',
				headers: {
					'Content-Type': 'application/json',
					...(csrf ? { 'X-CSRF-Token': csrf } : {}),
				},
			});

			if (!res.ok) {
				throw new Error('Failed to generate ISRC');
			}

			const data = await res.json();
			if (data.isrc) {
				setMusicAudioISRC(data.isrc);
				setIsAudioISRCGenerated(true);
				showToast('Audio ISRC generated successfully', 'success');
			} else {
				throw new Error('Invalid response from server');
			}
		} catch (err: any) {
			showToast(err?.message || 'Failed to generate Audio ISRC', 'error');
		} finally {
			setIsGeneratingAudioISRC(false);
		}
	}, [showToast]);

	const generateVideoISRC = useCallback(async () => {
		setIsGeneratingVideoISRC(true);
		setShowVideoISRCConfirm(false);
		try {
			const csrf = getCookie('csrf');
			const res = await fetch('/api/isrcs', {
				method: 'POST',
				credentials: 'include',
				headers: {
					'Content-Type': 'application/json',
					...(csrf ? { 'X-CSRF-Token': csrf } : {}),
				},
			});

			if (!res.ok) {
				throw new Error('Failed to generate ISRC');
			}

			const data = await res.json();
			if (data.isrc) {
				setMusicVideoISRC(data.isrc);
				setIsVideoISRCGenerated(true);
				showToast('Video ISRC generated successfully', 'success');
			} else {
				throw new Error('Invalid response from server');
			}
		} catch (err: any) {
			showToast(err?.message || 'Failed to generate Video ISRC', 'error');
		} finally {
			setIsGeneratingVideoISRC(false);
		}
	}, [showToast]);

	const handleEditClick = (release: VideoRelease) => {
		// Navigate to edit route with release ID
		navigate(`/deliveries/edit/${release.id}`);
	};

	const goBack = () => {
		setStep((prev) => {
			const newStep = prev > 1 ? ((prev - 1) as 1 | 2 | 3 | 4) : prev;
			// Clear selections for all future steps relative to the new step
			if (newStep === 3) {
				// Cleared: Step 4, and reset Step 3 selection highlight
				setSelectedChannelId(null);
				setSelectedChannelOrg(null);
				setDelivery(null);
			} else if (newStep === 2) {
				// Cleared: Steps 3-4 and reset Step 2 selection for breadcrumb
				setReleaseType(null);
				setDelivery(null);
				setSelectedChannelId(null);
				setSelectedChannelOrg(null);
			} else if (newStep === 1) {
				// Cleared: Steps 2-4
				setReleaseType(null);
				setDelivery(null);
				setSelectedChannelId(null);
				setSelectedChannelOrg(null);
			}
			return newStep;
		});
	};

	const selectReleaseType = (type: 'web' | 'music') => {
		// Prevent multiple calls or calls when not in step 2
		if (step !== 2 || releaseType === type) return;
		
		// Ensure we have a selected video before proceeding
		if (!selectedVideoId) {
			console.warn('Cannot select release type without a selected video');
			return;
		}
		
		// Use functional updates to avoid race conditions
		setReleaseType((prev) => prev === type ? prev : type);
		setStep((prev) => prev === 2 ? 3 : prev);
	};

	// Add ref to prevent double-clicks
	const deliverySelectionRef = useRef<string | null>(null);
	
	const selectDelivery = (option: 'combined' | 'video' | 'contentid') => {
		// Prevent double-clicks with debounce
		if (deliverySelectionRef.current === option) {
			return;
		}
		deliverySelectionRef.current = option;
		
		// Clear the ref after a short delay to allow legitimate re-selection
		setTimeout(() => {
			deliverySelectionRef.current = null;
		}, 1000);
		
		// Prevent multiple calls or calls when not in step 3
		if (step !== 3) {
			return;
		}
		
		if (delivery === option || processingDelivery) {
			return;
		}
		
		setProcessingDelivery(true);
		
		// Ensure we have the required prerequisites
		if (!selectedVideoId || !releaseType) {
			console.warn('Cannot select delivery without video and release type', { selectedVideoId, releaseType });
			return;
		}
		
		// Use functional updates with timeout to avoid race conditions
		setDelivery((prev) => {
			return prev === option ? prev : option;
		});
		
		// Use setTimeout to ensure delivery is set before advancing step
		setTimeout(() => {
			setStep((prev) => {
				return prev === 3 ? 4 : prev;
			});
			setProcessingDelivery(false);
		}, 0);
	};

	// Client-side filtered channels for Step 4
	const filteredChannels = ((): ChannelItem[] => {
		const q = channelSearch.trim().toLowerCase();
		if (!q) return channels;
		return channels.filter(ch => (ch.title || '').toLowerCase().includes(q));
	})();

	// Resolve selected channel object when we have an id
	const selectedChannelObj: ChannelItem | undefined = selectedChannelId
		? channels.find((c) => c.id === selectedChannelId)
		: undefined;

	// Resolve selected video object when we have an id (for display only)
	const selectedVideoObj: ContentLibraryItem | undefined = selectedVideoId != null
		? items.find((it) => String(it.id ?? '') === String(selectedVideoId))
		: undefined;

	// Function to load territories manually
	const loadTerritories = async () => {
		let isMounted = true;
		setLoadingTerritories(true);
		setTerritoriesError(null);
		try {
			const res = await getTerritories();
			if (!isMounted) return;
			if (res.ok && Array.isArray(res.data)) {
				setTerritories(res.data);
				territoriesFetchedRef.current = true; // Only set to true on success
				// Default-select Worldwide (select-all) if available and nothing selected yet
				try {
					const territoryValues = res.data.map((t: any, idx: number) => {
						const label = typeof t === 'string' ? t : t?.code ?? t?.name ?? t?.value ?? String(idx);
						return String(label);
					});
					const worldwideValue = territoryValues.find((v: string) => v.toLowerCase() === 'worldwide');
					if (worldwideValue && selectedTerritories.length === 0) {
						const nonWW = territoryValues.filter((v: string) => v !== worldwideValue);
						setSelectedTerritories([...nonWW, worldwideValue]);
					}
				} catch {}
			} else {
				console.error('Failed to load territories: Invalid response', res);
				setTerritories([]);
				setTerritoriesError('Failed to load territories - invalid response');
			}
		} catch (error) {
			if (!isMounted) return;
			console.error('Failed to load territories:', error);
			setTerritories([]);
			setTerritoriesError(`Failed to load territories: ${error instanceof Error ? error.message : 'Network error'}`);
		} finally {
			if (!isMounted) return;
			setLoadingTerritories(false);
		}
	};

	// Load territories when entering Step 5 (for Web Video and Music Video)
	useEffect(() => {
		if (!wizardOpen) return;
		if (step !== 5) return;
		if (releaseType !== 'web' && releaseType !== 'music') return;
		if (territoriesFetchedRef.current) return;
		loadTerritories();
	}, [wizardOpen, step, releaseType]);

	// Auto-select Worldwide territories for New Delivery when reaching Step 5
	useEffect(() => {
		if (!wizardOpen) return;
		if (step !== 5) return;
		if (isEditMode) return; // Only for New Delivery, not editing existing releases
		if (releaseType !== 'web' && releaseType !== 'music') return;
		if (territories.length === 0) return; // Wait for territories to be loaded
		if (territoriesAutoSelectedRef.current) return; // Only auto-select once per wizard session

		// Auto-select Worldwide if available
		try {
			const territoryValues = territories.map((t: any, idx: number) => {
				const label = typeof t === 'string' ? t : t?.code ?? t?.name ?? t?.value ?? String(idx);
				return String(label);
			});
			const worldwideValue = territoryValues.find((v: string) => v.toLowerCase() === 'worldwide');
			if (worldwideValue) {
				const nonWW = territoryValues.filter((v: string) => v !== worldwideValue);
				setSelectedTerritories([...nonWW, worldwideValue]);
				territoriesAutoSelectedRef.current = true; // Mark as auto-selected
			}
		} catch (error) {
			// Silent error handling for auto-selection
		}
	}, [wizardOpen, step, isEditMode, releaseType, territories]);

	// Load genres when entering Step 5 (for Music Video)
	useEffect(() => {
		if (!wizardOpen) return;
		if (step !== 5) return;
		if (releaseType !== 'music') return;
		if (genresFetchedRef.current) return;
		let isMounted = true;
		(async () => {
			setLoadingGenres(true);
			setGenresError(null);
			try {
				const res = await getGenres();
				if (!isMounted) return;
				if (res.ok && Array.isArray(res.data)) {
					// Filter out empty strings from the genres list
					const filteredGenres = res.data.filter((genre) => {
						if (typeof genre === 'string') {
							return genre.trim() !== '';
						}
						const label = (genre as any)?.name ?? (genre as any)?.value ?? '';
						return String(label).trim() !== '';
					});
					setGenres(filteredGenres);
				} else {
					setGenres([]);
					setGenresError('Failed to load genres');
				}
			} catch (_e) {
				if (!isMounted) return;
				setGenres([]);
				setGenresError('Failed to load genres');
			} finally {
				genresFetchedRef.current = true;
				if (!isMounted) return;
				setLoadingGenres(false);
			}
		})();
		return () => { isMounted = false; };
	}, [wizardOpen, step, releaseType]);

	// Load parental warnings when entering Step 5 (for Music Video)
	useEffect(() => {
		if (!wizardOpen) return;
		if (step !== 5) return;
		if (releaseType !== 'music') return;
		if (parentalWarningsFetchedRef.current) return;
		let isMounted = true;
		(async () => {
			setLoadingParentalWarnings(true);
			setParentalWarningsError(null);
			try {
				const res = await getParentalWarnings();
				if (!isMounted) return;
				if (res.ok && Array.isArray(res.data)) {
					// Filter out empty strings from the parental warnings list
					const filteredWarnings = res.data.filter((warning) => {
						if (typeof warning === 'string') {
							return warning.trim() !== '';
						}
						const label = (warning as any)?.name ?? (warning as any)?.value ?? '';
						return String(label).trim() !== '';
					});
					setParentalWarnings(filteredWarnings);
					
					// Auto-select "Not Explicit" if available and nothing is selected yet
					if (musicExplicit === '' || musicExplicit === 'NotExplicit') {
						const notExplicitValue = filteredWarnings.find((warning) => {
							const value = typeof warning === 'string' ? warning : (warning as any)?.name ?? (warning as any)?.value ?? '';
							return String(value).toLowerCase().includes('notexplicit') || String(value).toLowerCase().includes('not explicit');
						});
						if (notExplicitValue) {
							const finalValue = typeof notExplicitValue === 'string' ? notExplicitValue : (notExplicitValue as any)?.name ?? (notExplicitValue as any)?.value ?? '';
							setMusicExplicit(String(finalValue));
						}
					}
				} else {
					setParentalWarnings([]);
					setParentalWarningsError('Failed to load parental warnings');
				}
			} catch (_e) {
				if (!isMounted) return;
				setParentalWarnings([]);
				setParentalWarningsError('Failed to load parental warnings');
			} finally {
				parentalWarningsFetchedRef.current = true;
				if (!isMounted) return;
				setLoadingParentalWarnings(false);
			}
		})();
		return () => { isMounted = false; };
	}, [wizardOpen, step, releaseType]);

	// Close territories dropdown on outside click
	useEffect(() => {
		if (!territoriesOpen) return;
		function handleClickOutside(ev: MouseEvent) {
			const el = territoriesDropdownRef.current;
			if (!el) return;
			if (ev.target instanceof Node && !el.contains(ev.target)) {
				setTerritoriesOpen(false);
			}
		}
		document.addEventListener('mousedown', handleClickOutside);
		return () => document.removeEventListener('mousedown', handleClickOutside);
	}, [territoriesOpen]);

	const totalSteps = 5;

	return (
		<div className="w-full mx-auto p-6">
			{ToastComponent}
			{/* Render only the wizard when active */}
			{wizardOpen ? (
				<div className="min-h-[75vh] flex flex-col">

					{/* Body */}
					<div className="flex-1 px-6 py-10 flex items-center justify-center">
							<div className="w-full max-w-3xl text-center">
								{/* Show step indicator only when not in edit mode */}
								{!isEditMode && (
									<div className="text-[10px] uppercase tracking-wide text-slate-400 mb-4">Step {step} of {totalSteps}</div>
								)}
								{/* Show edit mode indicator */}
								{isEditMode && (
									<div className="text-[10px] uppercase tracking-wide text-slate-400 mb-4">Edit Release</div>
								)}
							{!isEditMode && step === 1 && (
								<div>
									<h2 className="text-xl font-semibold text-slate-800 dark:text-slate-100 mb-2">Choose a video</h2>
									<p className="text-sm text-slate-500 dark:text-slate-400 mb-6">Search and select a video from your Content Library to continue.<br></br>The most recent 3 videos you've touched are shown for convenience.</p>

									{/* Search input */}
									<div className="max-w-md mx-auto mb-6">
										<div className="relative">
											<svg className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
											<input
												value={search}
												onChange={(e) => setSearch(e.target.value)}
												placeholder="Search videos…"
												className="w-full rounded-lg bg-white border border-slate-300 pl-9 pr-3 py-2 text-sm text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200 dark:placeholder-slate-500"
											/>
										</div>
									</div>

									{/* First three items as cards (match Content Library style) */}
									<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
										{loadingItems ? (
											<>
												{Array.from({ length: 3 }).map((_, i) => (
													<div key={i} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-slate-900/60 p-4 shadow-sm">
														<div className="h-36 rounded-lg bg-slate-200/80 dark:bg-slate-700/60 mb-3" />
														<div className="h-4 w-3/5 rounded bg-slate-200/80 dark:bg-slate-700/60 mb-2" />
														<div className="h-3 w-4/5 rounded bg-slate-200/70 dark:bg-slate-700/50" />
													</div>
												))}
											</>
										) : itemsError ? (
											<div className="text-sm text-rose-600 dark:text-rose-400">{itemsError}</div>
										) : (items.slice(0, 3).length === 0 ? (
											<div className="text-sm text-slate-500 dark:text-slate-400">No videos found.</div>
										) : (
											items.slice(0, 3).map((item) => (
												<button
													key={(item.id ?? item.filepath) as any}
													onClick={() => { 
														setSelectedVideoId(item.id ?? null); 
														setStep(2); 
													}}
													className="group text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-slate-900/60 p-4 shadow-sm hover:shadow-md transition-shadow focus:outline-none focus:ring-2 focus:ring-indigo-400/50"
												>
													<div className="flex flex-col gap-2">
														<VideoPreview filepath={item.filepath} />
														<div className="min-w-0">
															<div className="text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-0.5">Name</div>
															<div className="text-sm font-semibold text-slate-800 truncate dark:text-slate-100" title={item.name}>{item.name || 'Untitled'}</div>
															<div className="mt-2 text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-0.5">Filename</div>
															<div
																className="text-xs text-slate-500 truncate dark:text-slate-400"
																title={item.filepath.split(/[\\/]/).pop() ?? ''}
															>
																{item.filepath.split(/[\\/]/).pop()}
															</div>
														</div>
													</div>
												</button>
											))
										))}
									</div>
								</div>
							)}

							{!isEditMode && step === 2 && (
								<div>
									<h2 className="text-xl font-semibold text-slate-800 dark:text-slate-100 mb-2">What type of delivery is this?</h2>
									<p className="text-sm text-slate-500 dark:text-slate-400 mb-8">Choose the release category to continue</p>

									<div className="grid grid-cols-1 sm:grid-cols-2 gap-6 place-items-stretch">
										<button
											onClick={(e) => {
												e.preventDefault();
												e.stopPropagation();
												selectReleaseType('web');
											}}
											disabled={step !== 2}
											className="group relative rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/50 p-6 text-left hover:border-indigo-300 hover:shadow-lg hover:shadow-indigo-500/10 focus:outline-none focus:ring-2 focus:ring-indigo-400/50 transition disabled:opacity-50 disabled:cursor-not-allowed"
										>
											<div className="flex items-center gap-4">
												<div className="h-12 w-12 rounded-xl bg-indigo-100 text-indigo-600 ring-1 ring-indigo-200 grid place-items-center dark:bg-indigo-600/20 dark:text-indigo-300 dark:ring-indigo-500/30">
													<Video className="h-6 w-6" />
												</div>
												<div>
													<div className="text-base font-semibold text-slate-800 dark:text-slate-100">Web Video</div>
													<div className="text-xs text-slate-500 dark:text-slate-400">Shorts, long-form, promos, livestream clips</div>
												</div>
											</div>
										</button>

										<button
											onClick={(e) => {
												e.preventDefault();
												e.stopPropagation();
												selectReleaseType('music');
											}}
											disabled={step !== 2}
											className="group relative rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/50 p-6 text-left hover:border-indigo-300 hover:shadow-lg hover:shadow-indigo-500/10 focus:outline-none focus:ring-2 focus:ring-indigo-400/50 transition disabled:opacity-50 disabled:cursor-not-allowed"
										>
											<div className="flex items-center gap-4">
												<div className="h-12 w-12 rounded-xl bg-pink-100 text-pink-600 ring-1 ring-pink-200 grid place-items-center dark:bg-pink-600/20 dark:text-pink-300 dark:ring-pink-500/30">
													<Music2 className="h-6 w-6" />
												</div>
												<div>
													<div className="text-base font-semibold text-slate-800 dark:text-slate-100">Music Video</div>
													<div className="text-xs text-slate-500 dark:text-slate-400">Official music videos, visualizers, lyrics</div>
												</div>
											</div>
										</button>
									</div>

									{/* Selected summary (optional) */}
									{(selectedVideoId != null || releaseType || delivery) && (
										<div className="mt-6 text-xs text-slate-500 dark:text-slate-400">
											Selected: {selectedVideoObj?.name || selectedVideoObj?.filepath?.split(/[\\/]/).pop() || '—'}
											{' '}•{' '}
											{releaseType === 'web' ? 'Web Video' : releaseType === 'music' ? 'Music Video' : '—'}
											{' '}•{' '}
											{delivery === 'combined' ? 'YouTube + Content ID' : delivery === 'video' ? 'YouTube Only' : delivery === 'contentid' ? 'Content ID Only' : '—'}
										</div>
									)}
								</div>
							)}

							{!isEditMode && step === 3 && (
								<div>
									<h2 className="text-xl font-semibold text-slate-800 dark:text-slate-100 mb-2">How do you want to deliver it?</h2>
									<p className="text-sm text-slate-500 dark:text-slate-400 mb-8">Choose your delivery configuration</p>

									<div className="grid grid-cols-1 md:grid-cols-3 gap-5">
										<button
											onClick={(e) => {
												e.preventDefault();
												e.stopPropagation();
												selectDelivery('combined');
											}}
											disabled={step !== 3 || processingDelivery}
											className={`rounded-2xl border p-5 text-left transition focus:outline-none focus:ring-2 disabled:opacity-50 disabled:cursor-not-allowed ${
												delivery === 'combined'
													? 'border-indigo-400 ring-indigo-300/60 bg-indigo-50/50 dark:bg-indigo-950/20'
													: 'border-slate-200 hover:border-indigo-300 dark:border-slate-800 hover:shadow-lg hover:shadow-indigo-500/10 bg-white/70 dark:bg-slate-900/50'
											}`}
										>
											<div className="flex items-center gap-3 mb-3">
												<div className="h-10 w-10 rounded-lg bg-red-100 text-red-600 ring-1 ring-red-200 grid place-items-center dark:bg-red-600/20 dark:text-red-300 dark:ring-red-500/30">
													<Youtube className="h-5 w-5" />
												</div>
												<div className="h-10 w-10 rounded-lg bg-emerald-100 text-emerald-600 ring-1 ring-emerald-200 grid place-items-center dark:bg-emerald-600/20 dark:text-emerald-300 dark:ring-emerald-500/30">
													<Fingerprint className="h-5 w-5" />
												</div>
											</div>
											<div className="text-sm font-medium text-slate-800 dark:text-slate-100">YouTube + Content ID</div>
											<div className="text-xs text-slate-500 dark:text-slate-400">Deliver to YouTube and enable fingerprinting</div>
										</button>

										<button
											onClick={(e) => {
												e.preventDefault();
												e.stopPropagation();
												selectDelivery('video');
											}}
											disabled={step !== 3 || processingDelivery}
											className={`rounded-2xl border p-5 text-left transition focus:outline-none focus:ring-2 disabled:opacity-50 disabled:cursor-not-allowed ${
												delivery === 'video'
													? 'border-indigo-400 ring-indigo-300/60 bg-indigo-50/50 dark:bg-indigo-950/20'
													: 'border-slate-200 hover:border-indigo-300 dark:border-slate-800 hover:shadow-lg hover:shadow-indigo-500/10 bg-white/70 dark:bg-slate-900/50'
											}`}
										>
											<div className="flex items-center gap-3 mb-3">
												<div className="h-10 w-10 rounded-lg bg-red-100 text-red-600 ring-1 ring-red-200 grid place-items-center dark:bg-red-600/20 dark:text-red-300 dark:ring-red-500/30">
													<Youtube className="h-5 w-5" />
												</div>
											</div>
											<div className="text-sm font-medium text-slate-800 dark:text-slate-100">YouTube Only</div>
											<div className="text-xs text-slate-500 dark:text-slate-400">Deliver to YouTube without Content ID</div>
										</button>

										<button
											onClick={(e) => {
												e.preventDefault();
												e.stopPropagation();
												selectDelivery('contentid');
											}}
											disabled={step !== 3 || processingDelivery}
											className={`rounded-2xl border p-5 text-left transition focus:outline-none focus:ring-2 disabled:opacity-50 disabled:cursor-not-allowed ${
												delivery === 'contentid'
													? 'border-indigo-400 ring-indigo-300/60 bg-indigo-50/50 dark:bg-indigo-950/20'
													: 'border-slate-200 hover:border-indigo-300 dark:border-slate-800 hover:shadow-lg hover:shadow-indigo-500/10 bg-white/70 dark:bg-slate-900/50'
											}`}
										>
											<div className="flex items-center gap-3 mb-3">
												<div className="h-10 w-10 rounded-lg bg-emerald-100 text-emerald-600 ring-1 ring-emerald-200 grid place-items-center dark:bg-emerald-600/20 dark:text-emerald-300 dark:ring-emerald-500/30">
													<Fingerprint className="h-5 w-5" />
												</div>
											</div>
											<div className="text-sm font-medium text-slate-800 dark:text-slate-100">Content ID Only</div>
											<div className="text-xs text-slate-500 dark:text-slate-400">Enable fingerprinting without delivery</div>
										</button>
									</div>

									{/* Selected summary (optional) */}
									{(selectedVideoId != null || releaseType || delivery) && (
										<div className="mt-6 text-xs text-slate-500 dark:text-slate-400">
											Selected: {selectedVideoObj?.name || selectedVideoObj?.filepath?.split(/[\\/]/).pop() || '—'}
											{' '}•{' '}
											{releaseType === 'web' ? 'Web Video' : releaseType === 'music' ? 'Music Video' : '—'}
											{' '}•{' '}
											{delivery === 'combined' ? 'YouTube + Content ID' : delivery === 'video' ? 'YouTube Only' : delivery === 'contentid' ? 'Content ID Only' : '—'}
										</div>
									)}
								</div>
							)}

							{!isEditMode && step === 4 && (
								<div>
									<h2 className="text-xl font-semibold text-slate-800 dark:text-slate-100 mb-2">{delivery === 'contentid' ? 'What channel do you want to associate with this release?' : 'What channel do you want this release to be on?'}</h2>
									<p className="text-sm text-slate-500 dark:text-slate-400 mb-6">{delivery === 'contentid' ? "Don't worry. Since this is a Content ID only release, it won't appear on the channel you select." : 'Pick a channel. You can search to narrow it down.'}</p>

									{/* Search input for channels */}
									<div className="max-w-md mx-auto mb-6">
										<div className="relative">
											<svg className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
											<input
												value={channelSearch}
												onChange={(e) => setChannelSearch(e.target.value)}
												placeholder="Search channels…"
												className="w-full rounded-lg bg-white border border-slate-300 pl-9 pr-3 py-2 text-sm text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200 dark:placeholder-slate-500"
											/>
										</div>
									</div>

									{/* Top three channels (filtered client-side) */}
									<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
										{loadingChannels ? (
											<>
												{Array.from({ length: 3 }).map((_, i) => (
													<div key={i} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-slate-900/60 p-4 shadow-sm">
														<div className="h-14 w-14 rounded-full bg-slate-200/80 dark:bg-slate-700/60 mb-3" />
														<div className="h-4 w-4/5 rounded bg-slate-200/80 dark:bg-slate-700/60 mb-2" />
														<div className="h-3 w-2/3 rounded bg-slate-200/70 dark:bg-slate-700/50" />
													</div>
												))}
											</>
										) : channelsError ? (
											<div className="text-sm text-rose-600 dark:text-rose-400">{channelsError}</div>
										) : (filteredChannels.length === 0 ? (
											<div className="text-sm text-slate-500 dark:text-slate-400">No channels found.</div>
										) : (
											filteredChannels.map((ch) => (
												<button
													key={ch.id}
													onClick={(e) => { 
														e.preventDefault();
														e.stopPropagation();
														// Prevent multiple calls or calls when not in step 4
														if (step !== 4) return;
														// Ensure prerequisites
														if (!selectedVideoId || !releaseType || !delivery) return;
														
														setSelectedChannelId(ch.id); 
														setSelectedChannelOrg(ch.organization_id || null); 
														setStep((prev) => prev === 4 ? 5 : prev); 
													}}
													disabled={step !== 4}
													className="group text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-slate-900/60 p-4 shadow-sm hover:shadow-md transition-shadow focus:outline-none focus:ring-2 focus:ring-indigo-400/50 disabled:opacity-50 disabled:cursor-not-allowed"
												>
													<div className="flex items-center gap-4">
														<div className="h-14 w-14 rounded-full overflow-hidden ring-1 ring-slate-200 dark:ring-slate-700 bg-slate-100 dark:bg-slate-800">
															{ch.image_url ? (
																<img src={ch.image_url} alt={ch.title} referrerPolicy="no-referrer" className="h-full w-full object-cover" />
															) : (
																<div className="h-full w-full grid place-items-center text-slate-400"><Tv2 className="h-6 w-6" /></div>
															)}
														</div>
														<div className="min-w-0">
															<div className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate" title={ch.title}>{ch.title}</div>
															<div className="text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400">Channel</div>
														</div>
													</div>
												</button>
											))
										))}
									</div>

									{/* Selection summary */}
									{(selectedVideoId != null || releaseType || delivery || selectedChannelId) && (
										<div className="mt-6 text-xs text-slate-500 dark:text-slate-400">
											Selected: {selectedVideoObj?.name || selectedVideoObj?.filepath?.split(/[\\/]/).pop() || '—'}
											{' '}•{' '}
											{releaseType === 'web' ? 'Web Video' : releaseType === 'music' ? 'Music Video' : '—'}
											{' '}•{' '}
											{delivery === 'combined' ? 'YouTube + Content ID' : delivery === 'video' ? 'YouTube Only' : delivery === 'contentid' ? 'Content ID Only' : '—'}
											{' '}•{' '}
											{selectedChannelObj?.title || '—'}
										</div>
									)}
								</div>
							)}

							{/* Step 5: Web Video details */}
							{step === 5 && releaseType === 'web' && (
								<div>
									<h2 className="text-xl font-semibold text-slate-800 dark:text-slate-100 mb-2">Web video details</h2>
									<p className="text-sm text-slate-500 dark:text-slate-400">Provide metadata and policy for your web video</p>

									{/* Breadcrumb of previous selections */}
									<div className="mt-3 mb-6 flex flex-wrap items-center justify-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
										{/* Video */}
										<span className="truncate max-w-[14rem]" title={selectedVideoObj?.name || selectedVideoObj?.filepath?.split(/[\\/]/).pop() || ''}>
											{selectedVideoObj?.name || selectedVideoObj?.filepath?.split(/[\\/]/).pop() || '—'}
										</span>
										<span className="text-slate-400">›</span>
										{/* Release Type */}
										<span>Music Video</span>
										<span className="text-slate-400">›</span>
										{/* Delivery */}
										<span>{delivery === 'combined' ? 'YouTube + Content ID' : delivery === 'video' ? 'YouTube Only' : delivery === 'contentid' ? 'Content ID Only' : '—'}</span>
										<span className="text-slate-400">›</span>
										{/* Channel */}
										<span className="truncate max-w-[14rem]" title={selectedChannelObj?.title || ''}>
											{selectedChannelObj?.title || '—'}
										</span>
									</div>

									<div className="grid grid-cols-1 gap-5 text-left">
										{/* Video Title */}
										<div>
											<label className="block text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">Video Title <span className="text-rose-500">*</span></label>
											<input
												type="text"
												value={webVideoTitle}
												onChange={(e) => setWebVideoTitle(e.target.value)}
												className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-sm text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200"
											/>
										</div>

										{/* Description */}
										<div>
											<label className="block text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">Video Description</label>
											<textarea
												value={webVideoDescription}
												onChange={(e) => setWebVideoDescription(e.target.value)}
												rows={4}
												className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-sm text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200"
											/>
										</div>

										{/* Custom ID (shown for Content ID-related deliveries) */}
										{(delivery === 'combined' || delivery === 'contentid') && (
											<div>
												<div className="mb-1 flex items-center gap-2">
													<label className="block text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400">Custom ID</label>
													<span className="relative inline-flex items-center">
														<span className="group inline-flex">
															<Info aria-hidden className="h-3.5 w-3.5 text-slate-400 group-hover:text-slate-600 dark:text-slate-500 dark:group-hover:text-slate-300" />
															<span role="tooltip" className="pointer-events-none absolute left-1/2 top-full z-50 hidden -translate-x-1/2 translate-y-2 whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-[11px] text-white shadow group-hover:block dark:bg-slate-700">
																A unique custom ID within YouTube Content ID set by you for internal use and asset identification.
															</span>
														</span>
													</span>
												</div>
												<input
													type="text"
													value={customId}
													onChange={(e) => setCustomId(e.target.value)}
													placeholder=""
													className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-sm text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200"
												/>
											</div>
										)}

										{/* Asset Labels (shown for Content ID-related deliveries) */}
										{(delivery === 'combined' || delivery === 'contentid') && (
											<div>
												<div className="mb-1 flex items-center gap-2">
													<label className="block text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400">Asset Labels</label>
													<span className="relative inline-flex items-center">
														<span className="group inline-flex">
															<Info aria-hidden className="h-3.5 w-3.5 text-slate-400 group-hover:text-slate-600 dark:text-slate-500 dark:group-hover:text-slate-300" />
															<span role="tooltip" className="pointer-events-none absolute left-1/2 top-full z-50 hidden -translate-x-1/2 translate-y-2 whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-[11px] text-white shadow group-hover:block dark:bg-slate-700">
																Add tags to your asset within YouTube Content ID for easier organization and management
															</span>
														</span>
													</span>
												</div>
												<div className="w-full rounded-lg bg-white border border-slate-300 px-2 py-1 text-sm text-slate-700 focus-within:ring-2 focus-within:ring-indigo-500/60 focus-within:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200">
													<div className="flex flex-wrap items-center gap-1">
														{assetLabelsList.map((label, idx) => (
															<span key={`${label}-${idx}`} className="inline-flex items-center gap-1 rounded-full bg-indigo-50 text-indigo-700 px-2 py-0.5 text-[11px] ring-1 ring-indigo-200 dark:bg-indigo-950/30 dark:text-indigo-300 dark:ring-indigo-800">
																<span className="truncate max-w-[10rem]" title={label}>{label}</span>
																<button type="button" aria-label={`Remove ${label}`} onClick={() => setAssetLabelsList(prev => prev.filter((_, i) => i !== idx))} className="ml-0.5 rounded hover:bg-indigo-100/70 dark:hover:bg-indigo-900/60 p-0.5">
																	<svg className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M6.28 6.22a.75.75 0 011.06 0L10 8.88l2.66-2.66a.75.75 0 111.06 1.06L11.06 10l2.66 2.66a.75.75 0 11-1.06 1.06L10 11.06l-2.66 2.66a.75.75 0 11-1.06-1.06L8.94 10 6.28 7.34a.75.75 0 010-1.12z" clipRule="evenodd"/></svg>
																</button>
															</span>
														))}
														<input
															value={assetLabelsInput}
															onChange={(e) => setAssetLabelsInput(e.target.value)}
															onKeyDown={(e) => {
																if (e.key === 'Enter' || e.key === ',') {
																	e.preventDefault();
																	const txt = assetLabelsInput.trim();
																	if (txt) {
																		const parts = txt.split(',').map(t => t.trim()).filter(Boolean);
																		setAssetLabelsList(prev => Array.from(new Set([...prev, ...parts])));
																		setAssetLabelsInput('');
																	}
																} else if (e.key === 'Backspace' && assetLabelsInput === '') {
																	setAssetLabelsList(prev => prev.slice(0, -1));
																}
															}}
															onPaste={(e) => {
																const data = e.clipboardData.getData('text');
																if (data && data.includes(',')) {
																	e.preventDefault();
																	const parts = data.split(',').map(t => t.trim()).filter(Boolean);
																	if (parts.length) setAssetLabelsList(prev => Array.from(new Set([...prev, ...parts])));
																	setAssetLabelsInput('');
																}
															}}
															onBlur={() => {
																const txt = assetLabelsInput.trim();
																if (txt) {
																	const parts = txt.split(',').map(t => t.trim()).filter(Boolean);
																	if (parts.length) setAssetLabelsList(prev => Array.from(new Set([...prev, ...parts])));
																	setAssetLabelsInput('');
																}
															}}
															placeholder="Type a label, then comma"
															className="min-w-[8rem] flex-1 bg-transparent px-2 py-1 outline-none placeholder-slate-400 dark:placeholder-slate-500"
														/>
													</div>
												</div>
											</div>
										)}

										{/* Thumbnail Upload (shown for YouTube deliveries) */}
										{(delivery === 'combined' || delivery === 'video') && (
											<div>
												<label className="block text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">
													Thumbnail (JPG or PNG)
												</label>
												<div className="flex items-start gap-3">
													<div className="flex-shrink-0">
														<label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 bg-white dark:bg-slate-900/70 border border-slate-300 dark:border-slate-700/60 rounded-lg text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition">
															<Package className="h-4 w-4" />
															{thumbnailFile ? 'Change Thumbnail' : 'Select Thumbnail'}
															<input
																type="file"
																accept="image/jpeg,image/jpg,image/png"
																onChange={(e) => {
																	const file = e.target.files?.[0];
																	if (file) handleThumbnailUpload(file);
																}}
																className="hidden"
															/>
														</label>
													</div>
													{thumbnailPreviewUrl && (
														<div className="flex items-center gap-3 flex-1">
															<div className="w-32 h-18 rounded-lg overflow-hidden ring-1 ring-slate-200 dark:ring-slate-700 bg-slate-100 dark:bg-slate-800">
																<img 
																	src={thumbnailPreviewUrl} 
																	alt="Thumbnail preview" 
																	className="w-full h-full object-cover"
																/>
															</div>
															<div className="flex-1 flex flex-col gap-1">
																<span className="text-sm text-slate-600 dark:text-slate-300 truncate">
																	{thumbnailFile?.name}
																</span>
																<button
																	onClick={() => {
																		setThumbnailFile(null);
																		setThumbnailObjectName('');
																		setThumbnailPreviewUrl('');
																		setThumbnailError(null);
																	}}
																	className="text-xs text-rose-600 hover:text-rose-700 dark:text-rose-400 dark:hover:text-rose-300 text-left"
																>
																	Remove
																</button>
															</div>
														</div>
													)}
												</div>
												{thumbnailUploading && (
													<div className="mt-2 text-xs text-slate-500 dark:text-slate-400">
														Uploading thumbnail...
													</div>
												)}
												{thumbnailError && (
													<div className="mt-2 text-xs text-rose-600 dark:text-rose-400">
														{thumbnailError}
													</div>
												)}
											</div>
										)}



										{/* Visibility (only for YouTube deliveries) */}
										{(delivery === 'combined' || delivery === 'video') && (
											<div>
												<div className="mb-1 flex items-center gap-2">
													<label className="block text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400">Visibility <span className="text-rose-500">*</span></label>
													<span className="relative inline-flex items-center">
														<span className="group inline-flex">
															<Info aria-hidden className="h-3.5 w-3.5 text-slate-400 group-hover:text-slate-600 dark:text-slate-500 dark:group-hover:text-slate-300" />
															<span role="tooltip" className="pointer-events-none absolute left-1/2 top-full z-50 hidden -translate-x-1/2 translate-y-2 whitespace-normal rounded-md bg-slate-900 px-2 py-1 text-[11px] text-white shadow group-hover:block dark:bg-slate-700 max-w-xs w-max text-center">
																Impacts the actual release of the video on YouTube. You can either keep the video unlisted, make it public for it to go live immediately, or schedule it for some time in the future, .
															</span>
														</span>
													</span>
												</div>
												<select
													value={webVideoVisibility}
													onChange={(e) => setWebVideoVisibility(e.target.value as any)}
													className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200"
												>
													<option value="Unlisted">Unlisted</option>
													<option value="Public">Public</option>
													<option value="Scheduled">Scheduled</option>
												</select>
											</div>
										)}

										{/* Scheduled Time (shown when Scheduled) */}
										{(delivery === 'combined' || delivery === 'video') && webVideoVisibility === 'Scheduled' && (
											<div className="grid grid-cols-1 md:grid-cols-3 gap-4">
												<div>
													<label className="block text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">Scheduled Date <span className="text-rose-500">*</span></label>
													<input
														type="date"
														value={scheduledDate}
														onChange={(e) => setScheduledDate(e.target.value)}
														required
														className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200"
													/>
												</div>
												<div>
													<label className="block text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">Scheduled Time <span className="text-rose-500">*</span></label>
													<input
														type="time"
														value={scheduledTime}
														onChange={(e) => setScheduledTime(e.target.value)}
														required
														className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200"
													/>
												</div>
												<div>
													<label className="block text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">Timezone <span className="text-rose-500">*</span></label>
													<select
														value={scheduledTimezone}
														onChange={(e) => setScheduledTimezone(e.target.value)}
														required
														className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200"
													>
														{timezoneOptions.map((tz) => (
															<option key={tz} value={tz}>{tz}</option>
														))}
													</select>
												</div>
											</div>
										)}

											{/* Keywords (chip input) */}
											<div>
												<label className="block text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">Keywords</label>
												<div className="w-full rounded-lg bg-white border border-slate-300 px-2 py-1 text-sm text-slate-700 focus-within:ring-2 focus-within:ring-indigo-500/60 focus-within:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200">
													<div className="flex flex-wrap items-center gap-1">
														{webVideoKeywordsList.map((kw, idx) => (
															<span key={`${kw}-${idx}`} className="inline-flex items-center gap-1 rounded-full bg-indigo-50 text-indigo-700 px-2 py-0.5 text-[11px] ring-1 ring-indigo-200 dark:bg-indigo-950/30 dark:text-indigo-300 dark:ring-indigo-800">
																<span className="truncate max-w-[10rem]" title={kw}>{kw}</span>
																<button type="button" aria-label={`Remove ${kw}`} onClick={() => setWebVideoKeywordsList(prev => prev.filter((_, i) => i !== idx))} className="ml-0.5 rounded hover:bg-indigo-100/70 dark:hover:bg-indigo-900/60 p-0.5">
																	<svg className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M6.28 6.22a.75.75 0 011.06 0L10 8.88l2.66-2.66a.75.75 0 111.06 1.06L11.06 10l2.66 2.66a.75.75 0 11-1.06 1.06L10 11.06l-2.66 2.66a.75.75 0 11-1.06-1.06L8.94 10 6.28 7.34a.75.75 0 010-1.12z" clipRule="evenodd"/></svg>
																</button>
															</span>
														))}
														<input
															value={webVideoKeywordsInput}
															onChange={(e) => setWebVideoKeywordsInput(e.target.value)}
															onKeyDown={(e) => {
																if (e.key === 'Enter' || e.key === ',') {
																	e.preventDefault();
																	const txt = webVideoKeywordsInput.trim();
																	if (txt) {
																		const parts = txt.split(',').map(t => t.trim()).filter(Boolean);
																		setWebVideoKeywordsList(prev => Array.from(new Set([...prev, ...parts])));
																		setWebVideoKeywordsInput('');
																	}
																} else if (e.key === 'Backspace' && webVideoKeywordsInput === '') {
																	setWebVideoKeywordsList(prev => prev.slice(0, -1));
																}
															}}
															onPaste={(e) => {
																const data = e.clipboardData.getData('text');
																if (data && data.includes(',')) {
																	e.preventDefault();
																	const parts = data.split(',').map(t => t.trim()).filter(Boolean);
																	if (parts.length) setWebVideoKeywordsList(prev => Array.from(new Set([...prev, ...parts])));
																	setWebVideoKeywordsInput('');
																}
															}}
															onBlur={() => {
																const txt = webVideoKeywordsInput.trim();
																if (txt) {
																	const parts = txt.split(',').map(t => t.trim()).filter(Boolean);
																	if (parts.length) setWebVideoKeywordsList(prev => Array.from(new Set([...prev, ...parts])));
																	setWebVideoKeywordsInput('');
																}
															}}
															placeholder="Type a keyword, then comma"
															className="min-w-[8rem] flex-1 bg-transparent px-2 py-1 outline-none placeholder-slate-400 dark:placeholder-slate-500"
														/>
													</div>
												</div>
											</div>

										{/* Made For Kids? */}
										<div className="flex flex-col items-start gap-1">
											<div className="flex items-center gap-2">
												<label className="block text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400">Made For Kids?</label>
												<span className="relative inline-flex items-center">
													<span className="group inline-flex">
														<Info aria-hidden className="h-3.5 w-3.5 text-slate-400 group-hover:text-slate-600 dark:text-slate-500 dark:group-hover:text-slate-300" />
														<span role="tooltip" className="pointer-events-none absolute left-1/2 top-full z-50 hidden -translate-x-1/2 translate-y-2 whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-[11px] text-white shadow group-hover:block dark:bg-slate-700">
															Mark if the video is directed at children
														</span>
													</span>
												</span>
											</div>
											<button
												type="button"
												role="switch"
												aria-checked={webVideoMadeForKids}
												onClick={() => setWebVideoMadeForKids(v => !v)}
												className={`mt-1 relative inline-flex h-6 w-11 items-center rounded-full transition ${webVideoMadeForKids ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'}`}
											>
												<span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${webVideoMadeForKids ? 'translate-x-5' : 'translate-x-1'}`} />
											</button>
										</div>

										{/* Match Policy + Territories side-by-side - Only show for Content ID deliveries */}
										{delivery !== 'video' && (
											<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
												{/* Match Policy */}
												<div>
												<label className="block text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">Match Policy <span className="text-rose-500">*</span></label>
												<select
													value={webVideoMatchPolicy}
													onChange={(e) => setWebVideoMatchPolicy(e.target.value as any)}
													className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200"
												>
													<option value="Monetize">Monetize</option>
													<option value="Track">Track</option>
													<option value="Block">Block</option>
												</select>
											</div>

											{/* Territories */}
											<div>
												<label className="block text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">Ownership Territories <span className="text-rose-500">*</span></label>
												{loadingTerritories ? (
													<div className="h-9 rounded-lg bg-slate-200/80 dark:bg-slate-700/60 animate-pulse" />
												) : territoriesError ? (
													<div className="flex items-center gap-2">
														<div className="text-sm text-rose-600 dark:text-rose-400">{territoriesError}</div>
														<button 
															onClick={() => {
																territoriesFetchedRef.current = false;
																loadTerritories();
															}}
															className="text-xs px-2 py-1 bg-slate-500 text-white rounded hover:bg-slate-600"
														>
															Retry
														</button>
													</div>
												) : (
													<div className="relative" ref={territoriesDropdownRef}>
														{(() => {
															// Compute values and helpful deriveds
															const territoryValues = territories.map((t, idx) => {
																const label = typeof t === 'string' ? t : (t as any)?.code ?? (t as any)?.name ?? (t as any)?.value ?? String(idx);
																return String(label);
															});
															const worldwideValue = territoryValues.find(v => v.toLowerCase() === 'worldwide');
															const selectedCount = selectedTerritories.length;
															const worldwideSelected = !!(worldwideValue && selectedTerritories.includes(worldwideValue));
															const summaryLabel = worldwideSelected
																? 'Worldwide'
																: (selectedCount === 0 ? 'Select territories' : `${selectedCount} selected`);

															const toggleTerritory = (val: string) => {
																setSelectedTerritories((prev) => {
																	let next: string[] = prev.includes(val) ? prev.filter(v => v !== val) : [...prev, val];

																	if (worldwideValue) {
																		const nonWWValues = territoryValues.filter(v => v !== worldwideValue);
																		const prevHasWorldwide = prev.includes(worldwideValue);

																		if (val === worldwideValue) {
																			// Toggle all via Worldwide
																			return prevHasWorldwide ? [] : [...nonWWValues, worldwideValue];
																		}

																		// Remove Worldwide if partial selection
																		if (next.includes(worldwideValue) && next.filter(v => v !== worldwideValue).length !== nonWWValues.length) {
																			next = next.filter(v => v !== worldwideValue);
																		}

																		// Auto-add Worldwide if all selected
																		const nextNonWWLen = next.filter(v => v !== worldwideValue).length;
																		if (nextNonWWLen === nonWWValues.length) {
																			if (!next.includes(worldwideValue)) next = [...next, worldwideValue];
																		}
																	}

																	return next;
																});
															};

															// Filtering
															const q = territoryQuery.trim().toLowerCase();
															const filtered = q ? territoryValues.filter(v => v.toLowerCase().includes(q)) : territoryValues;

															return (
																<>
																	<button
																		type="button"
																		onClick={() => setTerritoriesOpen(o => !o)}
																		aria-haspopup="listbox"
																		aria-expanded={territoriesOpen}
																		className="w-full flex items-center justify-between rounded-lg bg-white border border-slate-300 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200"
																	>
																		<span className="truncate text-left">{summaryLabel}</span>
																		<svg className="ml-2 h-4 w-4 text-slate-400" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 10.94l3.71-3.71a.75.75 0 111.06 1.06l-4.24 4.24a.75.75 0 01-1.06 0L5.21 8.29a.75.75 0 01.02-1.08z" clipRule="evenodd"/></svg>
																	</button>

																	{territoriesOpen && (
																		<div className="absolute z-50 mt-2 w-full sm:w-[28rem] rounded-xl border border-slate-200 bg-white p-2 shadow-xl ring-1 ring-slate-200 dark:border-slate-700 dark:bg-slate-900 dark:ring-slate-700">
																			<div className="p-2">
																				<input
																					value={territoryQuery}
																					onChange={(e) => setTerritoryQuery(e.target.value)}
																					placeholder="Search territories..."
																					className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-sm text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500/60 dark:bg-slate-950/70 dark:border-slate-700/60 dark:text-slate-200 dark:placeholder-slate-500"
																				/>
																			</div>
																			<div role="listbox" aria-multiselectable className="max-h-64 overflow-auto px-1 pt-2 pb-2 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
																				{filtered.map((val) => {
																					const isSelected = selectedTerritories.includes(val);
																					return (
																						<button
																							key={val}
																							type="button"
																							role="option"
																							aria-selected={isSelected}
																							onClick={() => toggleTerritory(val)}
																							className={
																								`group w-full text-left rounded-lg border p-2 text-sm transition focus:outline-none focus:ring-2 ` +
																								(isSelected
																									? 'border-indigo-400 bg-indigo-50/70 ring-indigo-300/40 dark:bg-indigo-950/20 dark:border-indigo-500/40'
																									: 'border-slate-200 hover:border-indigo-300 hover:bg-slate-50/60 dark:border-slate-700/60 dark:hover:bg-slate-800/50')
																							}
																						>
																							<div className="flex items-center justify-between gap-2">
																								<span className={isSelected ? 'font-medium text-slate-800 dark:text-slate-100' : 'text-slate-700 dark:text-slate-200'}>{val}</span>
																								{isSelected && (
																									<svg className="h-4 w-4 text-indigo-500" viewBox="0 0 20 20" fill="currentColor">
																										<path fillRule="evenodd" d="M16.704 5.29a1 1 0 010 1.42l-7.2 7.2a1 1 0 01-1.414 0l-3.2-3.2a1 1 0 111.414-1.42l2.493 2.492 6.493-6.492a1 1 0 011.414 0z" clipRule="evenodd" />
																									</svg>
																								)}
																							</div>
																						</button>
																					);
																				})}
																			</div>
																		</div>
																	)}
																</>
															);
														})()}
													</div>
												)}
											</div>
										</div>
										)}
									</div>
								</div>
							)}
						</div>
					</div>

					{/* Step 5: Music Video details */}
					{step === 5 && releaseType === 'music' && (
						<div className="px-6 -mt-10">
							<div className="w-full max-w-3xl mx-auto text-center">
								<h2 className="text-xl font-semibold text-slate-800 dark:text-slate-100 mb-2">Music video details</h2>
								<p className="text-sm text-slate-500 dark:text-slate-400">Provide metadata for your music video</p>

								{/* Breadcrumb of previous selections */}
								<div className="mt-3 mb-6 flex flex-wrap items-center justify-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
									{/* Video */}
									<span className="truncate max-w-[14rem]" title={selectedVideoObj?.name || selectedVideoObj?.filepath?.split(/[\\/]/).pop() || ''}>
										{selectedVideoObj?.name || selectedVideoObj?.filepath?.split(/[\\/]/).pop() || '—'}
									</span>
									<span className="text-slate-400">›</span>
									{/* Release Type */}
									<span>Music Video</span>
									<span className="text-slate-400">›</span>
									{/* Delivery */}
									<span>{delivery === 'combined' ? 'YouTube + Content ID' : delivery === 'video' ? 'YouTube Only' : delivery === 'contentid' ? 'Content ID Only' : '—'}</span>
									<span className="text-slate-400">›</span>
									{/* Channel */}
									<span className="truncate max-w-[14rem]" title={selectedChannelObj?.title || ''}>
										{selectedChannelObj?.title || '—'}
									</span>
								</div>

								<div className="grid grid-cols-1 gap-5 text-left">
									{/* Video Title */}
									<div>
										<label className="block text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">Video Title <span className="text-rose-500">*</span></label>
										<input
											type="text"
											value={webVideoTitle}
											onChange={(e) => setWebVideoTitle(e.target.value)}
											className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-sm text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200"
										/>
									</div>

									{/* Description */}
									<div>
										<label className="block text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">Video Description</label>
										<textarea
											value={webVideoDescription}
											onChange={(e) => setWebVideoDescription(e.target.value)}
											rows={4}
											className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-sm text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200"
										/>
									</div>

									{/* Custom ID (shown for Content ID-related deliveries) */}
									{(delivery === 'combined' || delivery === 'contentid') && (
										<div>
											<div className="mb-1 flex items-center gap-2">
												<label className="block text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400">Custom ID</label>
												<span className="relative inline-flex items-center">
													<span className="group inline-flex">
														<Info aria-hidden className="h-3.5 w-3.5 text-slate-400 group-hover:text-slate-600 dark:text-slate-500 dark:group-hover:text-slate-300" />
														<span role="tooltip" className="pointer-events-none absolute left-1/2 top-full z-50 hidden -translate-x-1/2 translate-y-2 whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-[11px] text-white shadow group-hover:block dark:bg-slate-700">
															A unique custom ID within YouTube Content ID set by you for internal use and asset identification.
														</span>
													</span>
												</span>
											</div>
											<input
												type="text"
												value={customId}
												onChange={(e) => setCustomId(e.target.value)}
												placeholder=""
												className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-sm text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200"
											/>
										</div>
									)}

									{/* Asset Labels (shown for Content ID-related deliveries) */}
									{(delivery === 'combined' || delivery === 'contentid') && (
										<div>
											<div className="mb-1 flex items-center gap-2">
												<label className="block text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400">Asset Labels</label>
												<span className="relative inline-flex items-center">
													<span className="group inline-flex">
														<Info aria-hidden className="h-3.5 w-3.5 text-slate-400 group-hover:text-slate-600 dark:text-slate-500 dark:group-hover:text-slate-300" />
														<span role="tooltip" className="pointer-events-none absolute left-1/2 top-full z-50 hidden -translate-x-1/2 translate-y-2 whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-[11px] text-white shadow group-hover:block dark:bg-slate-700">
															Add tags to your asset within YouTube Content ID for easier organization and management
														</span>
													</span>
												</span>
											</div>
											<div className="w-full rounded-lg bg-white border border-slate-300 px-2 py-1 text-sm text-slate-700 focus-within:ring-2 focus-within:ring-indigo-500/60 focus-within:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200">
												<div className="flex flex-wrap items-center gap-1">
													{assetLabelsList.map((label, idx) => (
														<span key={`${label}-${idx}`} className="inline-flex items-center gap-1 rounded-full bg-indigo-50 text-indigo-700 px-2 py-0.5 text-[11px] ring-1 ring-indigo-200 dark:bg-indigo-950/30 dark:text-indigo-300 dark:ring-indigo-800">
															<span className="truncate max-w-[10rem]" title={label}>{label}</span>
															<button type="button" aria-label={`Remove ${label}`} onClick={() => setAssetLabelsList(prev => prev.filter((_, i) => i !== idx))} className="ml-0.5 rounded hover:bg-indigo-100/70 dark:hover:bg-indigo-900/60 p-0.5">
																<svg className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M6.28 6.22a.75.75 0 011.06 0L10 8.88l2.66-2.66a.75.75 0 111.06 1.06L11.06 10l2.66 2.66a.75.75 0 11-1.06 1.06L10 11.06l-2.66 2.66a.75.75 0 11-1.06-1.06L8.94 10 6.28 7.34a.75.75 0 010-1.12z" clipRule="evenodd"/></svg>
															</button>
														</span>
													))}
													<input
														value={assetLabelsInput}
														onChange={(e) => setAssetLabelsInput(e.target.value)}
														onKeyDown={(e) => {
															if (e.key === 'Enter' || e.key === ',') {
																e.preventDefault();
																const txt = assetLabelsInput.trim();
																if (txt) {
																	const parts = txt.split(',').map(t => t.trim()).filter(Boolean);
																	setAssetLabelsList(prev => Array.from(new Set([...prev, ...parts])));
																	setAssetLabelsInput('');
																}
															} else if (e.key === 'Backspace' && assetLabelsInput === '') {
																setAssetLabelsList(prev => prev.slice(0, -1));
															}
														}}
														onPaste={(e) => {
															const data = e.clipboardData.getData('text');
															if (data && data.includes(',')) {
																e.preventDefault();
																const parts = data.split(',').map(t => t.trim()).filter(Boolean);
																if (parts.length) setAssetLabelsList(prev => Array.from(new Set([...prev, ...parts])));
																setAssetLabelsInput('');
															}
														}}
														onBlur={() => {
															const txt = assetLabelsInput.trim();
															if (txt) {
																const parts = txt.split(',').map(t => t.trim()).filter(Boolean);
																if (parts.length) setAssetLabelsList(prev => Array.from(new Set([...prev, ...parts])));
																setAssetLabelsInput('');
															}
														}}
														placeholder="Type a label, then comma"
														className="min-w-[8rem] flex-1 bg-transparent px-2 py-1 outline-none placeholder-slate-400 dark:placeholder-slate-500"
													/>
												</div>
											</div>
										</div>
									)}

									{/* Thumbnail Upload (shown for YouTube deliveries) */}
									{(delivery === 'combined' || delivery === 'video') && (
										<div>
											<label className="block text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">
												Thumbnail (JPG or PNG)
											</label>
											<div className="flex items-start gap-3">
												<div className="flex-shrink-0">
													<label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 bg-white dark:bg-slate-900/70 border border-slate-300 dark:border-slate-700/60 rounded-lg text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition">
														<Package className="h-4 w-4" />
														{thumbnailFile ? 'Change Thumbnail' : 'Select Thumbnail'}
														<input
															type="file"
															accept="image/jpeg,image/jpg,image/png"
															onChange={(e) => {
																const file = e.target.files?.[0];
																if (file) handleThumbnailUpload(file);
															}}
															className="hidden"
														/>
													</label>
												</div>
												{thumbnailPreviewUrl && (
													<div className="flex items-center gap-3 flex-1">
														<div className="w-32 h-18 rounded-lg overflow-hidden ring-1 ring-slate-200 dark:ring-slate-700 bg-slate-100 dark:bg-slate-800">
															<img 
																src={thumbnailPreviewUrl} 
																alt="Thumbnail preview" 
																className="w-full h-full object-cover"
															/>
														</div>
														<div className="flex-1 flex flex-col gap-1">
															<span className="text-sm text-slate-600 dark:text-slate-300 truncate">
																{thumbnailFile?.name}
															</span>
															<button
																onClick={() => {
																	setThumbnailFile(null);
																	setThumbnailObjectName('');
																	setThumbnailPreviewUrl('');
																	setThumbnailError(null);
																}}
																className="text-xs text-rose-600 hover:text-rose-700 dark:text-rose-400 dark:hover:text-rose-300 text-left"
															>
																Remove
															</button>
														</div>
													</div>
												)}
											</div>
											{thumbnailUploading && (
												<div className="mt-2 text-xs text-slate-500 dark:text-slate-400">
													Uploading thumbnail...
												</div>
											)}
											{thumbnailError && (
												<div className="mt-2 text-xs text-rose-600 dark:text-rose-400">
													{thumbnailError}
												</div>
											)}
										</div>
									)}

									{/* Visibility (only for YouTube deliveries) */}
									{(delivery === 'combined' || delivery === 'video') && (
										<div>
											<div className="mb-1 flex items-center gap-2">
												<label className="block text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400">Visibility <span className="text-rose-500">*</span></label>
												<span className="relative inline-flex items-center">
													<span className="group inline-flex">
														<Info aria-hidden className="h-3.5 w-3.5 text-slate-400 group-hover:text-slate-600 dark:text-slate-500 dark:group-hover:text-slate-300" />
														<span role="tooltip" className="pointer-events-none absolute left-1/2 top-full z-50 hidden -translate-x-1/2 translate-y-2 whitespace-normal rounded-md bg-slate-900 px-2 py-1 text-[11px] text-white shadow group-hover:block dark:bg-slate-700 max-w-xs w-max text-center">
															Impacts the actual release of the video on YouTube. You can either keep the video unlisted, schedule it at some time in the future, or make it public for it to go live immediately.
														</span>
													</span>
												</span>
											</div>
											<select
												value={webVideoVisibility}
												onChange={(e) => setWebVideoVisibility(e.target.value as any)}
												className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200"
											>
												<option value="Unlisted">Unlisted</option>
												<option value="Public">Public</option>
												<option value="Scheduled">Scheduled</option>
											</select>
										</div>
									)}

									{/* Scheduled Time (shown when Scheduled) */}
									{(delivery === 'combined' || delivery === 'video') && webVideoVisibility === 'Scheduled' && (
										<div className="grid grid-cols-1 md:grid-cols-3 gap-4">
											<div>
												<label className="block text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">Scheduled Date <span className="text-rose-500">*</span></label>
												<input
													type="date"
													value={scheduledDate}
													onChange={(e) => setScheduledDate(e.target.value)}
													required
													className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200"
												/>
											</div>
											<div>
												<label className="block text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">Scheduled Time <span className="text-rose-500">*</span></label>
												<input
													type="time"
													value={scheduledTime}
													onChange={(e) => setScheduledTime(e.target.value)}
													required
													className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200"
												/>
											</div>
											<div>
												<label className="block text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">Timezone <span className="text-rose-500">*</span></label>
												<select
													value={scheduledTimezone}
													onChange={(e) => setScheduledTimezone(e.target.value)}
													required
													className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200"
												>
													{timezoneOptions.map((tz) => (
														<option key={tz} value={tz}>{tz}</option>
													))}
												</select>
											</div>
										</div>
									)}

									{/* Keywords (chip input) */}
									<div>
										<label className="block text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">Keywords</label>
										<div className="w-full rounded-lg bg-white border border-slate-300 px-2 py-1 text-sm text-slate-700 focus-within:ring-2 focus-within:ring-indigo-500/60 focus-within:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200">
											<div className="flex flex-wrap items-center gap-1">
												{webVideoKeywordsList.map((kw, idx) => (
													<span key={`${kw}-${idx}`} className="inline-flex items-center gap-1 rounded-full bg-indigo-50 text-indigo-700 px-2 py-0.5 text-[11px] ring-1 ring-indigo-200 dark:bg-indigo-950/30 dark:text-indigo-300 dark:ring-indigo-800">
														<span className="truncate max-w-[10rem]" title={kw}>{kw}</span>
														<button type="button" aria-label={`Remove ${kw}`} onClick={() => setWebVideoKeywordsList(prev => prev.filter((_, i) => i !== idx))} className="ml-0.5 rounded hover:bg-indigo-100/70 dark:hover:bg-indigo-900/60 p-0.5">
															<svg className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M6.28 6.22a.75.75 0 011.06 0L10 8.88l2.66-2.66a.75.75 0 111.06 1.06L11.06 10l2.66 2.66a.75.75 0 11-1.06 1.06L10 11.06l-2.66 2.66a.75.75 0 11-1.06-1.06L8.94 10 6.28 7.34a.75.75 0 010-1.12z" clipRule="evenodd"/></svg>
														</button>
													</span>
												))}
												<input
													value={webVideoKeywordsInput}
													onChange={(e) => setWebVideoKeywordsInput(e.target.value)}
													onKeyDown={(e) => {
														if (e.key === 'Enter' || e.key === ',') {
															e.preventDefault();
															const txt = webVideoKeywordsInput.trim();
															if (txt) {
																const parts = txt.split(',').map(t => t.trim()).filter(Boolean);
																setWebVideoKeywordsList(prev => Array.from(new Set([...prev, ...parts])));
																setWebVideoKeywordsInput('');
															}
														} else if (e.key === 'Backspace' && webVideoKeywordsInput === '') {
															setWebVideoKeywordsList(prev => prev.slice(0, -1));
														}
													}}
													onPaste={(e) => {
														const data = e.clipboardData.getData('text');
														if (data && data.includes(',')) {
															e.preventDefault();
															const parts = data.split(',').map(t => t.trim()).filter(Boolean);
															if (parts.length) setWebVideoKeywordsList(prev => Array.from(new Set([...prev, ...parts])));
															setWebVideoKeywordsInput('');
														}
													}}
													onBlur={() => {
														const txt = webVideoKeywordsInput.trim();
														if (txt) {
															const parts = txt.split(',').map(t => t.trim()).filter(Boolean);
															if (parts.length) setWebVideoKeywordsList(prev => Array.from(new Set([...prev, ...parts])));
															setWebVideoKeywordsInput('');
														}
													}}
													placeholder="Type a keyword, then comma"
													className="min-w-[8rem] flex-1 bg-transparent px-2 py-1 outline-none placeholder-slate-400 dark:placeholder-slate-500"
												/>
											</div>
										</div>
									</div>

									{/* Made For Kids? */}
									<div className="flex flex-col items-start gap-1">
										<div className="flex items-center gap-2">
											<label className="block text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400">Made For Kids?</label>
											<span className="relative inline-flex items-center">
												<span className="group inline-flex">
													<Info aria-hidden className="h-3.5 w-3.5 text-slate-400 group-hover:text-slate-600 dark:text-slate-500 dark:group-hover:text-slate-300" />
													<span role="tooltip" className="pointer-events-none absolute left-1/2 top-full z-50 hidden -translate-x-1/2 translate-y-2 whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-[11px] text-white shadow group-hover:block dark:bg-slate-700">
														Mark if the video is directed at children
													</span>
												</span>
											</span>
										</div>
										<button
											type="button"
											role="switch"
											aria-checked={webVideoMadeForKids}
											onClick={() => setWebVideoMadeForKids(v => !v)}
											className={`mt-1 relative inline-flex h-6 w-11 items-center rounded-full transition ${webVideoMadeForKids ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'}`}
										>
											<span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${webVideoMadeForKids ? 'translate-x-5' : 'translate-x-1'}`} />
										</button>
									</div>

									{/* Match Policy + Territories side-by-side - Only show for Content ID deliveries */}
									{delivery !== 'video' && (
										<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
											{/* Match Policy */}
											<div>
											<label className="block text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">Match Policy <span className="text-rose-500">*</span></label>
											<select
												value={webVideoMatchPolicy}
												onChange={(e) => setWebVideoMatchPolicy(e.target.value as any)}
												className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200"
											>
												<option value="Monetize">Monetize</option>
												<option value="Track">Track</option>
												<option value="Block">Block</option>
											</select>
										</div>

										{/* Territories */}
										<div>
											<label className="block text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">Ownership Territories <span className="text-rose-500">*</span></label>
											{loadingTerritories ? (
												<div className="h-9 rounded-lg bg-slate-200/80 dark:bg-slate-700/60 animate-pulse" />
											) : territoriesError ? (
												<div className="flex items-center gap-2">
													<div className="text-sm text-rose-600 dark:text-rose-400">{territoriesError}</div>
													<button 
														onClick={() => {
															territoriesFetchedRef.current = false;
															loadTerritories();
														}}
														className="text-xs px-2 py-1 bg-slate-500 text-white rounded hover:bg-slate-600"
													>
														Retry
													</button>
												</div>
											) : (
												<div className="relative" ref={territoriesDropdownRef}>
													{(() => {
														// Compute values and helpful deriveds
														const territoryValues = territories.map((t, idx) => {
															const label = typeof t === 'string' ? t : (t as any)?.code ?? (t as any)?.name ?? (t as any)?.value ?? String(idx);
															return String(label);
														});
														const worldwideValue = territoryValues.find(v => v.toLowerCase() === 'worldwide');
														const selectedCount = selectedTerritories.length;
														const worldwideSelected = !!(worldwideValue && selectedTerritories.includes(worldwideValue));
														const summaryLabel = worldwideSelected
															? 'Worldwide'
															: (selectedCount === 0 ? 'Select territories' : `${selectedCount} selected`);

														const toggleTerritory = (val: string) => {
															setSelectedTerritories((prev) => {
																let next: string[] = prev.includes(val) ? prev.filter(v => v !== val) : [...prev, val];

																if (worldwideValue) {
																	const nonWWValues = territoryValues.filter(v => v !== worldwideValue);
																	const prevHasWorldwide = prev.includes(worldwideValue);

																	if (val === worldwideValue) {
																		// Toggle all via Worldwide
																		return prevHasWorldwide ? [] : [...nonWWValues, worldwideValue];
																	}

																	// Remove Worldwide if partial selection
																	if (next.includes(worldwideValue) && next.filter(v => v !== worldwideValue).length !== nonWWValues.length) {
																		next = next.filter(v => v !== worldwideValue);
																	}

																	// Auto-add Worldwide if all selected
																	const nextNonWWLen = next.filter(v => v !== worldwideValue).length;
																	if (nextNonWWLen === nonWWValues.length) {
																		if (!next.includes(worldwideValue)) next = [...next, worldwideValue];
																	}
																}

																return next;
															});
														};

														// Filtering
														const q = territoryQuery.trim().toLowerCase();
														const filtered = q ? territoryValues.filter(v => v.toLowerCase().includes(q)) : territoryValues;

														return (
															<>
																<button
																	type="button"
																	onClick={() => setTerritoriesOpen(o => !o)}
																	aria-haspopup="listbox"
																	aria-expanded={territoriesOpen}
																	className="w-full flex items-center justify-between rounded-lg bg-white border border-slate-300 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200"
																>
																	<span className="truncate text-left">{summaryLabel}</span>
																	<svg className="ml-2 h-4 w-4 text-slate-400" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 10.94l3.71-3.71a.75.75 0 111.06 1.06l-4.24 4.24a.75.75 0 01-1.06 0L5.21 8.29a.75.75 0 01.02-1.08z" clipRule="evenodd"/></svg>
																</button>

																{territoriesOpen && (
																	<div className="absolute z-50 mt-2 w-full sm:w-[28rem] rounded-xl border border-slate-200 bg-white p-2 shadow-xl ring-1 ring-slate-200 dark:border-slate-700 dark:bg-slate-900 dark:ring-slate-700">
																		<div className="p-2">
																			<input
																				value={territoryQuery}
																				onChange={(e) => setTerritoryQuery(e.target.value)}
																				placeholder="Search territories..."
																				className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-sm text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500/60 dark:bg-slate-950/70 dark:border-slate-700/60 dark:text-slate-200 dark:placeholder-slate-500"
																			/>
																		</div>
																		<div role="listbox" aria-multiselectable className="max-h-64 overflow-auto px-1 pt-2 pb-2 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
																			{filtered.map((val) => {
																				const isSelected = selectedTerritories.includes(val);
																				return (
																					<button
																						key={val}
																						type="button"
																						role="option"
																						aria-selected={isSelected}
																						onClick={() => toggleTerritory(val)}
																						className={
																							`group w-full text-left rounded-lg border p-2 text-sm transition focus:outline-none focus:ring-2 ` +
																							(isSelected
																								? 'border-indigo-400 bg-indigo-50/70 ring-indigo-300/40 dark:bg-indigo-950/20 dark:border-indigo-500/40'
																								: 'border-slate-200 hover:border-indigo-300 hover:bg-slate-50/60 dark:border-slate-700/60 dark:hover:bg-slate-800/50')
																						}
																					>
																						<div className="flex items-center justify-between gap-2">
																							<span className={isSelected ? 'font-medium text-slate-800 dark:text-slate-100' : 'text-slate-700 dark:text-slate-200'}>{val}</span>
																							{isSelected && (
																								<svg className="h-4 w-4 text-indigo-500" viewBox="0 0 20 20" fill="currentColor">
																									<path fillRule="evenodd" d="M16.704 5.29a1 1 0 010 1.42l-7.2 7.2a1 1 0 01-1.414 0l-3.2-3.2a1 1 0 111.414-1.42l2.493 2.492 6.493-6.492a1 1 0 011.414 0z" clipRule="evenodd" />
																								</svg>
																							)}
																						</div>
																					</button>
																				);
																			})}
																		</div>
																	</div>
																)}
															</>
														);
													})()}
												</div>
											)}
										</div>
									</div>
								)}

								{/* Divider */}
								<div className="my-4 border-t border-slate-200 dark:border-slate-700"></div>

								{/* Song Title */}
								<div>
									<label className="block text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">Song Title <span className="text-rose-500">*</span></label>
									<input
										type="text"
										value={musicSongTitle}
										onChange={(e) => setMusicSongTitle(e.target.value)}
										className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-sm text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200"
									/>
								</div>

									{/* Main Artist */}
									<div>
										<label className="block text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">Main Artist <span className="text-rose-500">*</span></label>
										{musicMainArtists.map((artist, index) => (
											<div key={index} className="mb-2 flex items-center gap-2">
												<input
													type="text"
													value={artist}
													onChange={(e) => {
														const newArtists = [...musicMainArtists];
														newArtists[index] = e.target.value;
														setMusicMainArtists(newArtists);
													}}
													className="flex-1 rounded-lg bg-white border border-slate-300 px-3 py-2 text-sm text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200"
												/>
												{musicMainArtists.length > 1 && (
													<button
														type="button"
														onClick={() => setMusicMainArtists(musicMainArtists.filter((_, i) => i !== index))}
														className="rounded-lg p-2 text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30"
														aria-label="Remove artist"
													>
														<svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
															<path fillRule="evenodd" d="M6.28 6.22a.75.75 0 011.06 0L10 8.88l2.66-2.66a.75.75 0 111.06 1.06L11.06 10l2.66 2.66a.75.75 0 11-1.06 1.06L10 11.06l-2.66 2.66a.75.75 0 11-1.06-1.06L8.94 10 6.28 7.34a.75.75 0 010-1.12z" clipRule="evenodd"/>
														</svg>
													</button>
												)}
											</div>
										))}
										<button
											type="button"
											onClick={() => setMusicMainArtists([...musicMainArtists, ''])}
											className="mt-1 inline-flex items-center gap-2 text-sm text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300"
										>
											<svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
												<path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd"/>
											</svg>
											Add another Main Artist
										</button>
									</div>

									{/* Featured Artist (optional) */}
									<div>
										<label className="block text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">Featured Artist</label>
										{musicFeaturedArtists.length > 0 ? (
											<>
												{musicFeaturedArtists.map((artist, index) => (
													<div key={index} className="mb-2 flex items-center gap-2">
														<input
															type="text"
															value={artist}
															onChange={(e) => {
																const newArtists = [...musicFeaturedArtists];
																newArtists[index] = e.target.value;
																setMusicFeaturedArtists(newArtists);
															}}
															className="flex-1 rounded-lg bg-white border border-slate-300 px-3 py-2 text-sm text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200"
														/>
														<button
															type="button"
															onClick={() => setMusicFeaturedArtists(musicFeaturedArtists.filter((_, i) => i !== index))}
															className="rounded-lg p-2 text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30"
															aria-label="Remove featured artist"
														>
															<svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
																<path fillRule="evenodd" d="M6.28 6.22a.75.75 0 011.06 0L10 8.88l2.66-2.66a.75.75 0 111.06 1.06L11.06 10l2.66 2.66a.75.75 0 11-1.06 1.06L10 11.06l-2.66 2.66a.75.75 0 11-1.06-1.06L8.94 10 6.28 7.34a.75.75 0 010-1.12z" clipRule="evenodd"/>
															</svg>
														</button>
													</div>
												))}
												<button
													type="button"
													onClick={() => setMusicFeaturedArtists([...musicFeaturedArtists, ''])}
													className="mt-1 inline-flex items-center gap-2 text-sm text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300"
												>
													<svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
														<path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd"/>
													</svg>
													Add another Featured Artist
												</button>
											</>
										) : (
											<button
												type="button"
												onClick={() => setMusicFeaturedArtists([''])}
												className="inline-flex items-center gap-2 text-sm text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300"
											>
												<svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
													<path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd"/>
												</svg>
												Add Featured Artist
											</button>
										)}
									</div>

									{/* Record Label (optional) */}
									<div>
										<label className="block text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">Record Label</label>
										<input
											type="text"
											value={musicRecordLabel}
											onChange={(e) => setMusicRecordLabel(e.target.value)}
											className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-sm text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200"
										/>
									</div>

									{/* Genre and Subgenre side-by-side */}
									<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
										{/* Genre */}
										<div>
											<label className="block text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">Genre</label>
											<select
												value={musicGenre}
												onChange={(e) => setMusicGenre(e.target.value)}
												disabled={loadingGenres}
												className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-sm text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200 disabled:opacity-50 disabled:cursor-not-allowed"
											>
												{loadingGenres ? (
													<option value="">Loading genres...</option>
												) : genresError ? (
													<option value="">Failed to load genres</option>
												) : (
													<>
														<option value="">Select a genre</option>
														{genres.map((genre, idx) => {
															const label = typeof genre === 'string' ? genre : (genre as any)?.name ?? (genre as any)?.value ?? String(idx);
															return (
																<option key={idx} value={String(label)}>
																	{String(label)}
																</option>
															);
														})}
													</>
												)}
											</select>
										</div>

										{/* Subgenre (optional) */}
										<div>
											<label className="block text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">Subgenre</label>
											{showMusicSubgenre ? (
												<div className="flex items-center gap-2">
													<input
														type="text"
														value={musicSubgenre}
														onChange={(e) => setMusicSubgenre(e.target.value)}
														className="flex-1 rounded-lg bg-white border border-slate-300 px-3 py-2 text-sm text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200"
													/>
													<button
														type="button"
														onClick={() => {
															setMusicSubgenre('');
															setShowMusicSubgenre(false);
														}}
														className="rounded-lg p-2 text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30"
														aria-label="Remove subgenre"
													>
														<svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
															<path fillRule="evenodd" d="M6.28 6.22a.75.75 0 011.06 0L10 8.88l2.66-2.66a.75.75 0 111.06 1.06L11.06 10l2.66 2.66a.75.75 0 11-1.06 1.06L10 11.06l-2.66 2.66a.75.75 0 11-1.06-1.06L8.94 10 6.28 7.34a.75.75 0 010-1.12z" clipRule="evenodd"/>
														</svg>
													</button>
												</div>
											) : (
												<button
													type="button"
													onClick={() => setShowMusicSubgenre(true)}
													className="inline-flex items-center gap-2 text-sm text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300"
												>
													<svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
														<path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd"/>
													</svg>
													Add Subgenre
												</button>
											)}
										</div>
									</div>

									{/* Copyright Year and Copyright Text side-by-side */}
									<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
										{/* Copyright Year */}
										<div>
											<label className="block text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">Copyright Year</label>
											<input
												type="text"
												inputMode="numeric"
												value={musicCopyrightYear}
												onChange={(e) => {
													const value = e.target.value.replace(/\D/g, ''); // Remove non-digits
													if (value.length <= 4) { // Limit to 4 digits
														setMusicCopyrightYear(value);
													}
												}}
												maxLength={4}
												className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-sm text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200"
											/>
											{musicCopyrightYear && musicCopyrightYear.length !== 4 && (
												<div className="mt-1 text-xs text-rose-600 dark:text-rose-400">
													Copyright year must be exactly 4 digits (e.g., 2024)
												</div>
											)}
										</div>

										{/* Copyright Text */}
										<div>
											<label className="block text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">Copyright Text</label>
											<input
												type="text"
												value={musicCopyrightText}
												onChange={(e) => setMusicCopyrightText(e.target.value)}
												className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-sm text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200"
											/>
										</div>
									</div>

								{/* Release Date */}
								<div>
									<div className="mb-1 flex items-center gap-2">
										<label className="block text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400">Release Date <span className="text-rose-500">*</span></label>
										<span className="relative inline-flex items-center">
											<span className="group inline-flex">
												<Info aria-hidden className="h-3.5 w-3.5 text-slate-400 group-hover:text-slate-600 dark:text-slate-500 dark:group-hover:text-slate-300" />
												<span role="tooltip" className="pointer-events-none absolute left-1/2 top-full z-50 hidden -translate-x-1/2 translate-y-2 rounded-md bg-slate-900 px-2 py-1 text-[11px] text-white shadow group-hover:block dark:bg-slate-700 w-80 whitespace-normal">
													This is purely metadata for the song and *does not* impact the visible release of the video going live on YouTube. For that, change the <code>Visibility</code> input.
												</span>
											</span>
										</span>
									</div>
									<input
										type="date"
										value={musicReleaseDate}
										onChange={(e) => setMusicReleaseDate(e.target.value)}
										className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200"
									/>
								</div>									{/* Composers */}
									<div>
										<label className="block text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">Composers</label>
										<div className="w-full rounded-lg bg-white border border-slate-300 px-2 py-1 text-sm text-slate-700 focus-within:ring-2 focus-within:ring-indigo-500/60 focus-within:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200">
											<div className="flex flex-wrap items-center gap-1">
												{musicComposersList.map((composer, idx) => (
													<span key={`${composer}-${idx}`} className="inline-flex items-center gap-1 rounded-full bg-indigo-50 text-indigo-700 px-2 py-0.5 text-[11px] ring-1 ring-indigo-200 dark:bg-indigo-950/30 dark:text-indigo-300 dark:ring-indigo-800">
														<span className="truncate max-w-[10rem]" title={composer}>{composer}</span>
														<button type="button" aria-label={`Remove ${composer}`} onClick={() => setMusicComposersList(prev => prev.filter((_, i) => i !== idx))} className="ml-0.5 rounded hover:bg-indigo-100/70 dark:hover:bg-indigo-900/60 p-0.5">
															<svg className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M6.28 6.22a.75.75 0 011.06 0L10 8.88l2.66-2.66a.75.75 0 111.06 1.06L11.06 10l2.66 2.66a.75.75 0 11-1.06 1.06L10 11.06l-2.66 2.66a.75.75 0 11-1.06-1.06L8.94 10 6.28 7.34a.75.75 0 010-1.12z" clipRule="evenodd"/></svg>
														</button>
													</span>
												))}
												<input
													value={musicComposersInput}
													onChange={(e) => setMusicComposersInput(e.target.value)}
													onKeyDown={(e) => {
														if (e.key === 'Enter' || e.key === ',') {
															e.preventDefault();
															const txt = musicComposersInput.trim();
															if (txt) {
																const parts = txt.split(',').map(t => t.trim()).filter(Boolean);
																setMusicComposersList(prev => Array.from(new Set([...prev, ...parts])));
																setMusicComposersInput('');
															}
														} else if (e.key === 'Backspace' && musicComposersInput === '') {
															setMusicComposersList(prev => prev.slice(0, -1));
														}
													}}
													onPaste={(e) => {
														const data = e.clipboardData.getData('text');
														if (data && data.includes(',')) {
															e.preventDefault();
															const parts = data.split(',').map(t => t.trim()).filter(Boolean);
															if (parts.length) setMusicComposersList(prev => Array.from(new Set([...prev, ...parts])));
															setMusicComposersInput('');
														}
													}}
													onBlur={() => {
														const txt = musicComposersInput.trim();
														if (txt) {
															const parts = txt.split(',').map(t => t.trim()).filter(Boolean);
															if (parts.length) setMusicComposersList(prev => Array.from(new Set([...prev, ...parts])));
															setMusicComposersInput('');
														}
													}}
													placeholder="Type a name, then comma"
													className="min-w-[8rem] flex-1 bg-transparent px-2 py-1 outline-none placeholder-slate-400 dark:placeholder-slate-500"
												/>
											</div>
										</div>
									</div>

									{/* Producers */}
									<div>
										<label className="block text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">Producers</label>
										<div className="w-full rounded-lg bg-white border border-slate-300 px-2 py-1 text-sm text-slate-700 focus-within:ring-2 focus-within:ring-indigo-500/60 focus-within:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200">
											<div className="flex flex-wrap items-center gap-1">
												{musicProducersList.map((producer, idx) => (
													<span key={`${producer}-${idx}`} className="inline-flex items-center gap-1 rounded-full bg-indigo-50 text-indigo-700 px-2 py-0.5 text-[11px] ring-1 ring-indigo-200 dark:bg-indigo-950/30 dark:text-indigo-300 dark:ring-indigo-800">
														<span className="truncate max-w-[10rem]" title={producer}>{producer}</span>
														<button type="button" aria-label={`Remove ${producer}`} onClick={() => setMusicProducersList(prev => prev.filter((_, i) => i !== idx))} className="ml-0.5 rounded hover:bg-indigo-100/70 dark:hover:bg-indigo-900/60 p-0.5">
															<svg className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M6.28 6.22a.75.75 0 011.06 0L10 8.88l2.66-2.66a.75.75 0 111.06 1.06L11.06 10l2.66 2.66a.75.75 0 11-1.06 1.06L10 11.06l-2.66 2.66a.75.75 0 11-1.06-1.06L8.94 10 6.28 7.34a.75.75 0 010-1.12z" clipRule="evenodd"/></svg>
														</button>
													</span>
												))}
												<input
													value={musicProducersInput}
													onChange={(e) => setMusicProducersInput(e.target.value)}
													onKeyDown={(e) => {
														if (e.key === 'Enter' || e.key === ',') {
															e.preventDefault();
															const txt = musicProducersInput.trim();
															if (txt) {
																const parts = txt.split(',').map(t => t.trim()).filter(Boolean);
																setMusicProducersList(prev => Array.from(new Set([...prev, ...parts])));
																setMusicProducersInput('');
															}
														} else if (e.key === 'Backspace' && musicProducersInput === '') {
															setMusicProducersList(prev => prev.slice(0, -1));
														}
													}}
													onPaste={(e) => {
														const data = e.clipboardData.getData('text');
														if (data && data.includes(',')) {
															e.preventDefault();
															const parts = data.split(',').map(t => t.trim()).filter(Boolean);
															if (parts.length) setMusicProducersList(prev => Array.from(new Set([...prev, ...parts])));
															setMusicProducersInput('');
														}
													}}
													onBlur={() => {
														const txt = musicProducersInput.trim();
														if (txt) {
															const parts = txt.split(',').map(t => t.trim()).filter(Boolean);
															if (parts.length) setMusicProducersList(prev => Array.from(new Set([...prev, ...parts])));
															setMusicProducersInput('');
														}
													}}
													placeholder="Type a name, then comma"
													className="min-w-[8rem] flex-1 bg-transparent px-2 py-1 outline-none placeholder-slate-400 dark:placeholder-slate-500"
												/>
											</div>
										</div>
									</div>

									{/* Directors */}
									<div>
										<label className="block text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">Directors</label>
										<div className="w-full rounded-lg bg-white border border-slate-300 px-2 py-1 text-sm text-slate-700 focus-within:ring-2 focus-within:ring-indigo-500/60 focus-within:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200">
											<div className="flex flex-wrap items-center gap-1">
												{musicDirectorsList.map((director, idx) => (
													<span key={`${director}-${idx}`} className="inline-flex items-center gap-1 rounded-full bg-indigo-50 text-indigo-700 px-2 py-0.5 text-[11px] ring-1 ring-indigo-200 dark:bg-indigo-950/30 dark:text-indigo-300 dark:ring-indigo-800">
														<span className="truncate max-w-[10rem]" title={director}>{director}</span>
														<button type="button" aria-label={`Remove ${director}`} onClick={() => setMusicDirectorsList(prev => prev.filter((_, i) => i !== idx))} className="ml-0.5 rounded hover:bg-indigo-100/70 dark:hover:bg-indigo-900/60 p-0.5">
															<svg className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M6.28 6.22a.75.75 0 011.06 0L10 8.88l2.66-2.66a.75.75 0 111.06 1.06L11.06 10l2.66 2.66a.75.75 0 11-1.06 1.06L10 11.06l-2.66 2.66a.75.75 0 11-1.06-1.06L8.94 10 6.28 7.34a.75.75 0 010-1.12z" clipRule="evenodd"/></svg>
														</button>
													</span>
												))}
												<input
													value={musicDirectorsInput}
													onChange={(e) => setMusicDirectorsInput(e.target.value)}
													onKeyDown={(e) => {
														if (e.key === 'Enter' || e.key === ',') {
															e.preventDefault();
															const txt = musicDirectorsInput.trim();
															if (txt) {
																const parts = txt.split(',').map(t => t.trim()).filter(Boolean);
																setMusicDirectorsList(prev => Array.from(new Set([...prev, ...parts])));
																setMusicDirectorsInput('');
															}
														} else if (e.key === 'Backspace' && musicDirectorsInput === '') {
															setMusicDirectorsList(prev => prev.slice(0, -1));
														}
													}}
													onPaste={(e) => {
														const data = e.clipboardData.getData('text');
														if (data && data.includes(',')) {
															e.preventDefault();
															const parts = data.split(',').map(t => t.trim()).filter(Boolean);
															if (parts.length) setMusicDirectorsList(prev => Array.from(new Set([...prev, ...parts])));
															setMusicDirectorsInput('');
														}
													}}
													onBlur={() => {
														const txt = musicDirectorsInput.trim();
														if (txt) {
															const parts = txt.split(',').map(t => t.trim()).filter(Boolean);
															if (parts.length) setMusicDirectorsList(prev => Array.from(new Set([...prev, ...parts])));
															setMusicDirectorsInput('');
														}
													}}
													placeholder="Type a name, then comma"
													className="min-w-[8rem] flex-1 bg-transparent px-2 py-1 outline-none placeholder-slate-400 dark:placeholder-slate-500"
												/>
											</div>
										</div>
									</div>

									{/* Explicit dropdown */}
									<div>
										<label className="block text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">Explicit</label>
										<select
											value={musicExplicit}
											onChange={(e) => setMusicExplicit(e.target.value)}
											disabled={loadingParentalWarnings}
											className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-sm text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200 disabled:opacity-50 disabled:cursor-not-allowed"
										>
											{loadingParentalWarnings ? (
												<option value="">Loading...</option>
											) : parentalWarningsError ? (
												<option value="">Failed to load</option>
											) : (
												<>
													{parentalWarnings.map((warning, idx) => {
														const value = typeof warning === 'string' ? warning : (warning as any)?.name ?? (warning as any)?.value ?? String(idx);
														// Convert camelCase/PascalCase to human-readable format
														const displayLabel = String(value).replace(/([A-Z])/g, ' $1').trim();
														return (
															<option key={idx} value={String(value)}>
																{displayLabel}
															</option>
														);
													})}
												</>
											)}
										</select>
									</div>

										{/* Audio ISRC, Video ISRC, and UPC/EAN - only shown when creating new, not when editing */}
										{!isEditMode && (
											<>
												{/* Audio ISRC and Video ISRC side-by-side */}
												<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
													{/* Video ISRC */}
													<div>
														<div className="mb-1 flex items-center gap-2">
															<label className="block text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400">
																Video ISRC <span className="text-rose-500">*</span>
																{musicVideoISRC && musicVideoISRC.length !== 12 && (
																	<span className="ml-1 text-rose-500 normal-case">({musicVideoISRC.length}/12 chars)</span>
																)}
															</label>
															<span className="relative inline-flex items-center">
																<span className="group inline-flex">
																	<Info aria-hidden className="h-3.5 w-3.5 text-slate-400 group-hover:text-slate-600 dark:text-slate-500 dark:group-hover:text-slate-300" />
																	<span role="tooltip" className="pointer-events-none absolute left-1/2 top-full z-50 hidden -translate-x-1/2 translate-y-2 whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-[11px] text-white shadow group-hover:block dark:bg-slate-700">
																		This is a music video specific ISRC code that is different from the song ISRC code.
																	</span>
																</span>
															</span>
														</div>
														<div className="relative flex items-stretch">
															<input
																type="text"
																value={musicVideoISRC}
																onChange={(e) => {
																	const value = e.target.value.replace(/-/g, '');
																	if (value.length <= 12 && !isVideoISRCGenerated) {
																		setMusicVideoISRC(value);
																	}
																}}
																maxLength={12}
																placeholder=""
																readOnly={isVideoISRCGenerated}
																className={`flex-1 bg-white border px-3 py-2 text-sm text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200 ${
																	isVideoISRCGenerated 
																		? 'cursor-not-allowed opacity-70 rounded-lg' 
																		: musicVideoISRC && musicVideoISRC.length !== 12 
																			? 'border-rose-300 dark:border-rose-700 rounded-l-lg' 
																			: 'border-slate-300 rounded-l-lg'
																}`}
															/>
															{!isVideoISRCGenerated && (
																<button
																	type="button"
																	onClick={() => setShowVideoISRCConfirm(true)}
																	disabled={isGeneratingVideoISRC}
																	className="inline-flex items-center justify-center gap-1.5 rounded-r-lg border border-l-0 border-slate-300 dark:border-slate-700/60 px-3 py-2 text-xs font-medium text-indigo-600 bg-indigo-50 hover:bg-indigo-100 active:bg-indigo-200 disabled:opacity-50 disabled:cursor-not-allowed dark:text-indigo-300 dark:bg-indigo-900/30 dark:hover:bg-indigo-900/50 whitespace-nowrap"
																>
																	{isGeneratingVideoISRC ? (
																		<>
																			<div className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />
																			Generating...
																		</>
																	) : (
																		<>
																			<Sparkles className="h-3.5 w-3.5" />
																			Generate
																		</>
																	)}
																</button>
															)}
														</div>
													</div>
													
													{/* Audio ISRC */}
													<div>
														<div className="mb-1 flex items-center gap-2">
															<label className="block text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400">
																Audio ISRC <span className="text-rose-500">*</span>
																{musicAudioISRC && musicAudioISRC.length !== 12 && (
																	<span className="ml-1 text-rose-500 normal-case">({musicAudioISRC.length}/12 chars)</span>
																)}
															</label>
															<span className="relative inline-flex items-center">
																<span className="group inline-flex">
																	<Info aria-hidden className="h-3.5 w-3.5 text-slate-400 group-hover:text-slate-600 dark:text-slate-500 dark:group-hover:text-slate-300" />
																	<span role="tooltip" className="pointer-events-none absolute left-1/2 top-full z-50 hidden -translate-x-1/2 translate-y-2 whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-[11px] text-white shadow group-hover:block dark:bg-slate-700">
																		This is the same ISRC you used to deliver the song itself through your distributor to the platforms.
																	</span>
																</span>
															</span>
														</div>
														<div className="relative flex items-stretch">
															<input
																type="text"
																value={musicAudioISRC}
																onChange={(e) => {
																	const value = e.target.value.replace(/-/g, '');
																	if (value.length <= 12 && !isAudioISRCGenerated) {
																		setMusicAudioISRC(value);
																	}
																}}
																maxLength={12}
																placeholder=""
																readOnly={isAudioISRCGenerated}
																className={`flex-1 bg-white border px-3 py-2 text-sm text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200 ${
																	isAudioISRCGenerated 
																		? 'cursor-not-allowed opacity-70 rounded-lg' 
																		: musicAudioISRC && musicAudioISRC.length !== 12 
																			? 'border-rose-300 dark:border-rose-700 rounded-l-lg' 
																			: 'border-slate-300 rounded-l-lg'
																}`}
															/>
															{!isAudioISRCGenerated && (
																<button
																	type="button"
																	onClick={() => setShowAudioISRCConfirm(true)}
																	disabled={isGeneratingAudioISRC}
																	className="inline-flex items-center justify-center gap-1.5 rounded-r-lg border border-l-0 border-slate-300 dark:border-slate-700/60 px-3 py-2 text-xs font-medium text-indigo-600 bg-indigo-50 hover:bg-indigo-100 active:bg-indigo-200 disabled:opacity-50 disabled:cursor-not-allowed dark:text-indigo-300 dark:bg-indigo-900/30 dark:hover:bg-indigo-900/50 whitespace-nowrap"
																>
																	{isGeneratingAudioISRC ? (
																		<>
																			<div className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />
																			Generating...
																		</>
																	) : (
																		<>
																			<Sparkles className="h-3.5 w-3.5" />
																			Generate
																		</>
																	)}
																</button>
															)}
														</div>
													</div>
												</div>											{/* UPC/EAN */}
											<div>
												<label className="block text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">
													UPC/EAN
													{musicUPCEAN && (musicUPCEAN.length !== 12 && musicUPCEAN.length !== 13) && (
														<span className="ml-1 text-rose-500 normal-case">({musicUPCEAN.length}/12-13 digits)</span>
													)}
													{musicUPCEAN && !/^\d+$/.test(musicUPCEAN) && (
														<span className="ml-1 text-rose-500 normal-case">(numbers only)</span>
													)}
												</label>
												<input
													type="text"
													value={musicUPCEAN}
													onChange={(e) => {
														const value = e.target.value;
														// Only allow digits and max length of 13
														if (value === '' || (/^\d+$/.test(value) && value.length <= 13)) {
															setMusicUPCEAN(value);
														}
													}}
													maxLength={13}
													placeholder=""
													className={`w-full rounded-lg bg-white border px-3 py-2 text-sm text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200 ${
														musicUPCEAN && (musicUPCEAN.length !== 12 && musicUPCEAN.length !== 13)
															? 'border-rose-300 dark:border-rose-700' 
															: 'border-slate-300'
													}`}
												/>
											</div>
										</>
									)}
							</div>
							</div>
						</div>
					)}

					{/* Footer (no frame, near bottom) */}
					<div className="mt-10 px-6 py-4 flex items-center justify-center">
						<div className="flex items-center gap-2">
							{!isEditMode && step > 1 && (
								<button
									onClick={goBack}
									className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-medium text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 active:bg-slate-100 dark:text-slate-300 dark:ring-slate-800 dark:hover:bg-slate-800"
								>
									Back
								</button>
							)}
							<button
								onClick={cancelWizard}
								className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-medium text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 active:bg-slate-100 dark:text-slate-300 dark:ring-slate-800 dark:hover:bg-slate-800"
							>
								Cancel
							</button>
							{step === 5 && releaseType === 'web' && (
								<button
									onClick={() => {
										// Validation for Web Video - check BEFORE showing dialog
										if (thumbnailUploading) {
											showToast('Please wait for the thumbnail to finish uploading', 'error');
											return;
										}
										
										if (!webVideoTitle.trim()) {
											showToast('Video Title is required for Web Videos', 'error');
											return;
										}

										// Validate scheduled fields if visibility is Scheduled
										if (webVideoVisibility === 'Scheduled') {
											if (!scheduledDate.trim()) {
												showToast('Scheduled Date is required when visibility is Scheduled', 'error');
												return;
											}
											if (!scheduledTime.trim()) {
												showToast('Scheduled Time is required when visibility is Scheduled', 'error');
												return;
											}
											if (!scheduledTimezone.trim()) {
												showToast('Timezone is required when visibility is Scheduled', 'error');
												return;
											}
										}

										// Store the delivery action and show confirmation dialog
										setPendingDeliveryAction(() => () => {
											setIsDelivering(true);

											// Create RFC3339 timestamp from schedule date, time, and timezone
										let schedule_time = undefined;
										if (scheduledDate && scheduledTime && scheduledTimezone) {
											// Combine date and time (add seconds if not present)
											const timeWithSeconds = scheduledTime.includes(':') && scheduledTime.split(':').length === 2 
												? `${scheduledTime}:00` 
												: scheduledTime;
											
											// Get the timezone offset for the selected timezone
											// Use a reference date to determine the offset at the scheduled time (handles DST)
											const referenceDate = new Date(`${scheduledDate}T12:00:00`);
											const utcFormatter = new Intl.DateTimeFormat('en-US', {
												timeZone: 'UTC',
												year: 'numeric',
												month: '2-digit',
												day: '2-digit',
												hour: '2-digit',
												minute: '2-digit',
												hour12: false
											});
											const tzFormatter = new Intl.DateTimeFormat('en-US', {
												timeZone: scheduledTimezone,
												year: 'numeric',
												month: '2-digit',
												day: '2-digit',
												hour: '2-digit',
												minute: '2-digit',
												hour12: false
											});
											
											const utcStr = utcFormatter.format(referenceDate);
											const tzStr = tzFormatter.format(referenceDate);
											
											// Parse both strings to calculate offset
											const parseDateTime = (str: string) => {
												const [datePart, timePart] = str.split(', ');
												const [month, day, year] = datePart.split('/');
												const [hour, minute] = timePart.split(':');
												return new Date(Date.UTC(parseInt(year), parseInt(month) - 1, parseInt(day), parseInt(hour), parseInt(minute)));
											};
											
											const utcTime = parseDateTime(utcStr).getTime();
											const tzTime = parseDateTime(tzStr).getTime();
											const offsetMinutes = (tzTime - utcTime) / 60000;
											
											const offsetHours = Math.floor(Math.abs(offsetMinutes) / 60);
											const offsetMins = Math.abs(offsetMinutes) % 60;
											const sign = offsetMinutes >= 0 ? '+' : '-';
											const offsetString = `${sign}${String(offsetHours).padStart(2, '0')}:${String(offsetMins).padStart(2, '0')}`;
											
											// Construct the final RFC3339 timestamp (keep user's input time, just append offset)
											schedule_time = `${scheduledDate}T${timeWithSeconds}${offsetString}`;
										}

										// Determine territories: if Worldwide is selected, only submit ["Worldwide"], otherwise submit the list
										const territoryValues = territories.map((t: any, idx: number) => {
											const label = typeof t === 'string' ? t : t?.code ?? t?.name ?? t?.value ?? String(idx);
											return String(label);
										});
										const worldwideValue = territoryValues.find(v => v.toLowerCase() === 'worldwide');
										const isWorldwideSelected = !!(worldwideValue && selectedTerritories.includes(worldwideValue));
										const territoriesToSubmit = isWorldwideSelected ? [worldwideValue] : selectedTerritories;

										// Determine delivery_type based on video duration and release type
										const videoDuration = selectedVideoObj?.duration ?? null;
										const isLongForm = videoDuration !== null && videoDuration >= 600; // 10 minutes = 600 seconds
										const deliveryType = isLongForm ? 'LongFormNonMusicalWorkVideo' : 'ShortFormNonMusicalWorkVideo';

										const finalData = {
											video_file: selectedVideoId,
											delivery_type: deliveryType,
										delivery_method: delivery,
										channel: selectedChannelId,
										organization: selectedChannelOrg,
										video_title: webVideoTitle,
										description: webVideoDescription,
										visibility: webVideoVisibility.toLowerCase(),
										keywords: webVideoKeywordsList,
										made_for_kids: webVideoMadeForKids,
										match_policy: webVideoMatchPolicy,
										custom_id: (delivery === 'combined' || delivery === 'contentid') ? customId : undefined,
										asset_labels: (delivery === 'combined' || delivery === 'contentid') ? assetLabelsList : undefined,
										thumbnail: (delivery === 'combined' || delivery === 'video') ? (thumbnailObjectName || '') : undefined,
										territories: territoriesToSubmit,
										schedule_time,
									};										// POST or PATCH to API based on edit mode
										if (isEditMode && editingReleaseId) {
											updateVideoRelease(editingReleaseId, finalData).then((res) => {
												if (res.ok) {
													showToast('Delivery updated successfully', 'success');
													setShowConfirmDialog(false);
													setIsDelivering(false);
													navigate("/deliveries");
												} else {
													console.error('Failed to update video delivery');
													showToast('Failed to update delivery', 'error');
													setIsDelivering(false);
												}
											}).catch(() => {
												showToast('Failed to update delivery', 'error');
												setIsDelivering(false);
											});
										} else {
											createVideoRelease(finalData).then((res) => {
												if (res.ok) {
													showToast('Delivery queued successfully', 'success');
													setShowConfirmDialog(false);
													setIsDelivering(false);
													navigate("/deliveries");
												} else {
													console.error('Failed to queue video delivery');
													showToast('Failed to queue delivery', 'error');
													setIsDelivering(false);
												}
											}).catch(() => {
												showToast('Failed to queue delivery', 'error');
												setIsDelivering(false);
											});
										}
										});
										setShowConfirmDialog(true);
									}}
									className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-400/60"
								>
									Deliver
								</button>
							)}
							{step === 5 && releaseType === 'music' && (
								<button
									onClick={() => {
										// Validation for Music Video - check BEFORE showing dialog
										if (thumbnailUploading) {
											showToast('Please wait for the thumbnail to finish uploading', 'error');
											return;
										}
										
										const missingFields: string[] = [];
										
										if (!musicSongTitle.trim()) {
											missingFields.push('Song Title');
										}
										
										const hasMainArtist = musicMainArtists.some(artist => artist.trim());
										if (!hasMainArtist) {
											missingFields.push('at least one Main Artist');
										}
										
										if (!musicReleaseDate.trim()) {
											missingFields.push('Release Date');
										}
										
										// Only validate ISRC/UPC fields when creating new (not editing)
										if (!isEditMode) {
											if (!musicAudioISRC.trim()) {
												missingFields.push('Audio ISRC');
											}
											
											if (!musicVideoISRC.trim()) {
												missingFields.push('Video ISRC');
											}
										}
										
										if (missingFields.length > 0) {
											const fieldList = missingFields.join(', ');
											showToast(`Missing required fields for Music Video: ${fieldList}`, 'error');
											return;
										}

										// Validate scheduled fields if visibility is Scheduled
										if (webVideoVisibility === 'Scheduled') {
											if (!scheduledDate.trim()) {
												showToast('Scheduled Date is required when visibility is Scheduled', 'error');
												return;
											}
											if (!scheduledTime.trim()) {
												showToast('Scheduled Time is required when visibility is Scheduled', 'error');
												return;
											}
											if (!scheduledTimezone.trim()) {
												showToast('Timezone is required when visibility is Scheduled', 'error');
												return;
											}
										}

										// Store the delivery action and show confirmation dialog
										setPendingDeliveryAction(() => () => {
											setIsDelivering(true);

											// Create RFC3339 timestamp from schedule date, time, and timezone
											let schedule_time = undefined;
										if (scheduledDate && scheduledTime && scheduledTimezone) {
											// Combine date and time (add seconds if not present)
											const timeWithSeconds = scheduledTime.includes(':') && scheduledTime.split(':').length === 2 
												? `${scheduledTime}:00` 
												: scheduledTime;
											
											// Get the timezone offset for the selected timezone
											// Use a reference date to determine the offset at the scheduled time (handles DST)
											const referenceDate = new Date(`${scheduledDate}T12:00:00`);
											const utcFormatter = new Intl.DateTimeFormat('en-US', {
												timeZone: 'UTC',
												year: 'numeric',
												month: '2-digit',
												day: '2-digit',
												hour: '2-digit',
												minute: '2-digit',
												hour12: false
											});
											const tzFormatter = new Intl.DateTimeFormat('en-US', {
												timeZone: scheduledTimezone,
												year: 'numeric',
												month: '2-digit',
												day: '2-digit',
												hour: '2-digit',
												minute: '2-digit',
												hour12: false
											});
											
											const utcStr = utcFormatter.format(referenceDate);
											const tzStr = tzFormatter.format(referenceDate);
											
											// Parse both strings to calculate offset
											const parseDateTime = (str: string) => {
												const [datePart, timePart] = str.split(', ');
												const [month, day, year] = datePart.split('/');
												const [hour, minute] = timePart.split(':');
												return new Date(Date.UTC(parseInt(year), parseInt(month) - 1, parseInt(day), parseInt(hour), parseInt(minute)));
											};
											
											const utcTime = parseDateTime(utcStr).getTime();
											const tzTime = parseDateTime(tzStr).getTime();
											const offsetMinutes = (tzTime - utcTime) / 60000;
											
											const offsetHours = Math.floor(Math.abs(offsetMinutes) / 60);
											const offsetMins = Math.abs(offsetMinutes) % 60;
											const sign = offsetMinutes >= 0 ? '+' : '-';
											const offsetString = `${sign}${String(offsetHours).padStart(2, '0')}:${String(offsetMins).padStart(2, '0')}`;
											
											// Construct the final RFC3339 timestamp (keep user's input time, just append offset)
											schedule_time = `${scheduledDate}T${timeWithSeconds}${offsetString}`;
										}

										// Determine territories: if Worldwide is selected, only submit ["Worldwide"], otherwise submit the list
										const territoryValues = territories.map((t: any, idx: number) => {
											const label = typeof t === 'string' ? t : t?.code ?? t?.name ?? t?.value ?? String(idx);
											return String(label);
										});
										const worldwideValue = territoryValues.find(v => v.toLowerCase() === 'worldwide');
										const isWorldwideSelected = !!(worldwideValue && selectedTerritories.includes(worldwideValue));
										const territoriesToSubmit = isWorldwideSelected ? [worldwideValue] : selectedTerritories;

										// Determine delivery_type based on video duration and release type
										const videoDuration = selectedVideoObj?.duration ?? null;
										const isLongForm = videoDuration !== null && videoDuration >= 600; // 10 minutes = 600 seconds
										const deliveryType = isLongForm ? 'LongFormMusicalWorkVideo' : 'ShortFormMusicalWorkVideo';

										const finalData = {
											video_file: selectedVideoId,
											delivery_type: deliveryType,
											delivery_method: delivery,
											channel: selectedChannelId,
											organization: selectedChannelOrg,
											video_title: webVideoTitle,
											description: webVideoDescription,
											visibility: webVideoVisibility.toLowerCase(),
											keywords: webVideoKeywordsList,
											made_for_kids: webVideoMadeForKids,
											match_policy: webVideoMatchPolicy,
											custom_id: (delivery === 'combined' || delivery === 'contentid') ? customId : undefined,
											asset_labels: (delivery === 'combined' || delivery === 'contentid') ? assetLabelsList : undefined,
											thumbnail: (delivery === 'combined' || delivery === 'video') ? (thumbnailObjectName || '') : undefined,
											territories: territoriesToSubmit,
											schedule_time,
											song_title: musicSongTitle,
											artist: musicMainArtists.filter(a => a.trim()),
											featured_artist: musicFeaturedArtists.filter(a => a.trim()),
											label: musicRecordLabel || undefined,
											genre: musicGenre,
											subgenre: musicSubgenre || undefined,
											copyright_year: musicCopyrightYear,
											copyright_text: musicCopyrightText,
											release_date: musicReleaseDate,
											composers: musicComposersList,
											producers: musicProducersList,
											directors: musicDirectorsList,
											explicit: musicExplicit,
											audio_isrc: musicAudioISRC,
											video_isrc: musicVideoISRC,
											upc: musicUPCEAN,
										};
										
										// POST or PATCH to API based on edit mode
										if (isEditMode && editingReleaseId) {
											updateVideoRelease(editingReleaseId, finalData).then((res) => {
												if (res.ok) {
													showToast('Delivery updated successfully', 'success');
													setShowConfirmDialog(false);
													setIsDelivering(false);
													navigate("/deliveries");
												} else {
													console.error('Failed to update video delivery');
													showToast('Failed to update delivery', 'error');
													setIsDelivering(false);
												}
											}).catch(() => {
												showToast('Failed to update delivery', 'error');
												setIsDelivering(false);
											});
										} else {
											createVideoRelease(finalData).then((res) => {
												if (res.ok) {
													showToast('Delivery created successfully', 'success');
													setShowConfirmDialog(false);
													setIsDelivering(false);
													navigate("/deliveries");
												} else {
													console.error('Failed to create video delivery');
													showToast('Failed to create delivery', 'error');
													setIsDelivering(false);
												}
											}).catch(() => {
												showToast('Failed to create delivery', 'error');
												setIsDelivering(false);
											});
										}
										});
										setShowConfirmDialog(true);
									}}
									className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-400/60"
								>
									Deliver
								</button>
							)}
						</div>
					</div>
				</div>
			) : (
				<>
					{/* Page title with icon (match Content Library style) */}
					<div className="mb-5 flex items-center gap-3">
						<div className="h-10 w-10 rounded-xl bg-indigo-100 text-indigo-600 ring-1 ring-indigo-200 grid place-items-center dark:bg-indigo-600/20 dark:text-indigo-300 dark:ring-indigo-500/30">
							<Truck className="h-5 w-5" />
						</div>
						<div>
							<h1 className="text-xl font-semibold text-slate-800 dark:text-slate-100">Deliveries</h1>
							<p className="text-xs text-slate-500 dark:text-slate-400">Manage your video deliveries and releases</p>
						</div>
					</div>

					{/* Top action button */}
					<div className="mb-6">
						<button
							type="button"
							onClick={startWizard}
							className="relative w-full inline-flex items-center justify-center gap-3 overflow-hidden rounded-2xl bg-indigo-600 px-6 py-4 text-lg font-semibold text-white shadow-lg shadow-indigo-600/20 ring-1 ring-indigo-500/50 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-400/60 active:bg-indigo-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
						>
							<span className="relative z-10 inline-flex items-center gap-2">
								<Package className="h-6 w-6" />
								<span>New Delivery</span>
							</span>
						</button>
					</div>

					{/* Search bar and Month/Year Filter */}
					<div className="mb-4 flex gap-3">
						<div className="relative flex-1">
							<svg className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
							<input
								value={releasesSearch}
								onChange={(e) => setReleasesSearch(e.target.value)}
								placeholder="Search deliveries…"
								className="w-full rounded-lg bg-white border border-slate-300 pl-9 pr-3 py-2 text-sm text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200 dark:placeholder-slate-500"
							/>
						</div>
						<div className="flex items-center gap-2">
							<label htmlFor="month-year-filter" className="text-sm font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
								 Filter by month:
							</label>
							<select
								id="month-year-filter"
								value={selectedMonthYear}
								onChange={(e) => setSelectedMonthYear(e.target.value)}
								className="min-w-[180px] rounded-lg bg-white border border-slate-300 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200"
							>
								{generateMonthYearOptions().map((option) => (
									<option key={option.value} value={option.value}>
										{option.label}
									</option>
								))}
							</select>
						</div>
					</div>

					{/* Releases Table */}
					<div className="rounded-2xl border bg-white/70 backdrop-blur shadow-xl border-slate-200 dark:border-slate-800 dark:bg-slate-950/70">
						<div className="px-4 py-2 border-b border-slate-200 dark:border-slate-800">
							<div className="text-xs font-medium text-slate-600 dark:text-slate-400">Video Deliveries</div>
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
									No releases found. Create your first release to get started.
								</div>
							) : (
								<table className="w-full text-sm">
									<thead className="bg-slate-50/80 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800">
										<tr>
											<th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300">Sent</th>
											<th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300">Status</th>
											<th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300">Video Info</th>
											<th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300">Music Metadata</th>
											<th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-300">Actions</th>
										</tr>
									</thead>
									<tbody className="divide-y divide-slate-200 dark:divide-slate-800">
										{releases.map((release, idx) => {
											const truncate = (str: string, maxLen: number = 50) => {
												if (!str || str === '—') return str;
												return str.length > maxLen ? str.substring(0, maxLen) + '...' : str;
											};
											
											return (
											<tr key={release.id || idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/30 transition-colors">
												<td className="px-4 py-3 whitespace-nowrap">
													{release.updated_at ? (
														<div className="flex flex-col">
															<span className="text-slate-700 dark:text-slate-300 text-sm font-medium">
																{new Date(release.updated_at).toLocaleDateString()}
															</span>
															<span className="text-slate-500 dark:text-slate-400 text-xs">
																{new Date(release.updated_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
															</span>
														</div>
													) : (
														<span className="text-slate-700 dark:text-slate-300 text-sm font-medium">—</span>
													)}
												</td>
												<td className="px-4 py-3 whitespace-nowrap">
													<span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-emerald-100 text-emerald-700 dark:bg-emerald-600/20 dark:text-emerald-300">
														Delivered
													</span>
												</td>
												<td className="px-4 py-3">
													<div className="flex flex-col gap-1.5">
														{/* Video Title */}
														<div className="text-slate-800 dark:text-slate-200 font-medium" title={release.video_title || '—'}>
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
																	<span className="text-slate-600 dark:text-slate-400 text-xs">
																		{truncate(channelInfo.title)}
																	</span>
																</div>
															);
														})()}
														
														{/* Organization */}
														<div className="text-slate-500 dark:text-slate-500 text-[10px]" title={getOrganizationName(release.organization, release.channel, channelsMap)}>
															{truncate(getOrganizationName(release.organization, release.channel, channelsMap))}
														</div>
														
														{/* Delivery Type and Method */}
														<div className="flex gap-1.5">
															<span 
																className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium ${
																	release.delivery_type === 'ShortFormMusicalWorkVideo' || release.delivery_type === 'LongFormMusicalWorkVideo'
																		? 'bg-purple-100 text-purple-700 dark:bg-purple-600/20 dark:text-purple-300'
																		: 'bg-blue-100 text-blue-700 dark:bg-blue-600/20 dark:text-blue-300'
																}`}
															>
																{formatDeliveryType(release.delivery_type)}
															</span>
															<span 
																className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium ${
																	release.delivery_method === 'combined'
																		? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-600/20 dark:text-emerald-300'
																		: release.delivery_method === 'contentid'
																		? 'bg-amber-100 text-amber-700 dark:bg-amber-600/20 dark:text-amber-300'
																		: 'bg-rose-100 text-rose-700 dark:bg-rose-600/20 dark:text-rose-300'
																}`}
															>
																{formatDeliveryMethod(release.delivery_method)}
															</span>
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
												<td className="px-4 py-3">
													<div className="flex gap-2">
														<button
															type="button"
															onClick={() => handleEditClick(release)}
															className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 dark:text-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-lg transition-colors"
														>
															Edit
														</button>
														<button
															type="button"
															className="px-3 py-1.5 text-xs font-medium text-rose-700 bg-rose-100 hover:bg-rose-200 dark:text-rose-300 dark:bg-rose-900/30 dark:hover:bg-rose-900/50 rounded-lg transition-colors"
														>
															Takedown
														</button>
													</div>
												</td>
											</tr>
											);
										})}
									</tbody>
								</table>
							)}
						</div>
						<div className="px-4 py-2 border-t border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-slate-900/50">
							<div className="text-xs text-slate-500 dark:text-slate-400">
								{releases.length} {releases.length === 1 ? 'delivery' : 'deliveries'}
							</div>
						</div>
					</div>
				</>
			)}

			{/* Confirmation Dialog */}
			{showConfirmDialog && (
				<div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
					<div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl max-w-md w-full p-6 ring-1 ring-slate-200 dark:ring-slate-800">
						<h3 className="text-lg font-semibold text-slate-800 dark:text-slate-100 mb-2">Confirm Delivery</h3>
						<p className="text-sm text-slate-600 dark:text-slate-400 mb-6">
							Are you sure you want to deliver this video? Make sure you've double-checked all the metadata.
						</p>
						
						{isDelivering ? (
							<div className="flex items-center justify-center gap-3 py-4">
								<svg className="h-6 w-6 animate-spin text-emerald-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
									<circle cx="12" cy="12" r="10" opacity="0.25"/>
									<path d="M12 2a10 10 0 0 1 10 10" />
								</svg>
								<span className="text-sm font-medium text-slate-700 dark:text-slate-300">Delivering...</span>
							</div>
						) : (
							<div className="flex items-center gap-3 justify-end">
								<button
									onClick={() => {
										setShowConfirmDialog(false);
										setPendingDeliveryAction(null);
									}}
									className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-medium text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 active:bg-slate-100 dark:text-slate-300 dark:ring-slate-800 dark:hover:bg-slate-800"
								>
									Go Back
								</button>
								<button
									onClick={() => {
										if (pendingDeliveryAction) {
											pendingDeliveryAction();
										}
										setPendingDeliveryAction(null);
									}}
									className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-400/60"
								>
									Confirm
								</button>
							</div>
						)}
					</div>
				</div>
			)}

			{/* Audio ISRC Confirmation Dialog */}
			{showAudioISRCConfirm && (
				<div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
					<div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl max-w-md w-full p-6 ring-1 ring-slate-200 dark:ring-slate-800">
						<h3 className="text-lg font-semibold text-slate-800 dark:text-slate-100 mb-2">Generate Audio ISRC</h3>
						<p className="text-sm text-slate-600 dark:text-slate-400 mb-6">
							Are you sure you want to generate a new Audio ISRC code? This code will be permanent and cannot be changed once generated.
						</p>
						
						{isGeneratingAudioISRC ? (
							<div className="flex items-center justify-center gap-3 py-4">
								<svg className="h-6 w-6 animate-spin text-indigo-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
									<circle cx="12" cy="12" r="10" opacity="0.25"/>
									<path d="M12 2a10 10 0 0 1 10 10" />
								</svg>
								<span className="text-sm font-medium text-slate-700 dark:text-slate-300">Generating...</span>
							</div>
						) : (
							<div className="flex items-center gap-3 justify-end">
								<button
									onClick={() => setShowAudioISRCConfirm(false)}
									className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-medium text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 active:bg-slate-100 dark:text-slate-300 dark:ring-slate-800 dark:hover:bg-slate-800"
								>
									Cancel
								</button>
								<button
									onClick={generateAudioISRC}
									className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-400/60"
								>
									Generate
								</button>
							</div>
						)}
					</div>
				</div>
			)}

			{/* Video ISRC Confirmation Dialog */}
			{showVideoISRCConfirm && (
				<div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
					<div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl max-w-md w-full p-6 ring-1 ring-slate-200 dark:ring-slate-800">
						<h3 className="text-lg font-semibold text-slate-800 dark:text-slate-100 mb-2">Generate Video ISRC</h3>
						<p className="text-sm text-slate-600 dark:text-slate-400 mb-6">
							Are you sure you want to generate a new Video ISRC code? This code will be permanent and cannot be changed once generated.
						</p>
						
						{isGeneratingVideoISRC ? (
							<div className="flex items-center justify-center gap-3 py-4">
								<svg className="h-6 w-6 animate-spin text-indigo-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
									<circle cx="12" cy="12" r="10" opacity="0.25"/>
									<path d="M12 2a10 10 0 0 1 10 10" />
								</svg>
								<span className="text-sm font-medium text-slate-700 dark:text-slate-300">Generating...</span>
							</div>
						) : (
							<div className="flex items-center gap-3 justify-end">
								<button
									onClick={() => setShowVideoISRCConfirm(false)}
									className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-medium text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 active:bg-slate-100 dark:text-slate-300 dark:ring-slate-800 dark:hover:bg-slate-800"
								>
									Cancel
								</button>
								<button
									onClick={generateVideoISRC}
									className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-400/60"
								>
									Generate
								</button>
							</div>
						)}
					</div>
				</div>
			)}
		</div>
	);
}
