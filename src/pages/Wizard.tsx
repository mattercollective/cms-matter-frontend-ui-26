import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ChevronLeft, Video, Youtube, Music2, Check, Fingerprint, Sparkles, Info } from 'lucide-react';
import { DateTime } from 'luxon';
import { getContentLibrary, type ContentLibraryItem, getSignedVideoDownload } from '@/api/contentLibrary';
import { getUserChannels, type ChannelItem } from '@/api/channels';
import { getTerritories, getVisibilityModes, getGenres, getParentalWarnings } from '@/api/enums';
import { createVideoRelease, type VideoReleasePayload } from '@/api/videoReleases';
import { useToast } from '@/components/Toast';
import { getCookie } from '@/api/data';

/* eslint-disable @typescript-eslint/no-unused-vars */

// Simple in-memory cache to avoid re-requesting signed URLs for previews
const videoUrlCache = new Map<string, string>();

const VideoPreview = React.memo(function VideoPreview({ filepath }: { filepath: string }) {
	const [url, setUrl] = useState<string | null>(() => videoUrlCache.get(filepath) || null);
	const [loading, setLoading] = useState<boolean>(() => !videoUrlCache.has(filepath));
	const [err, setErr] = useState<string | null>(null);
	const videoRef = useRef<HTMLVideoElement | null>(null);
	const hasErroredRef = useRef<boolean>(false);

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
				const signedURL = res.data.signedURL;
				
				// Test if video is playable before caching and displaying
				const testVideo = document.createElement('video');
				testVideo.muted = true;
				testVideo.preload = 'metadata';
				testVideo.style.display = 'none';
				
				const playabilityTest = new Promise<boolean>((resolve) => {
					const timeout = setTimeout(() => {
						resolve(false); // Assume not playable if timeout
					}, 3000);
					
					testVideo.onloadedmetadata = () => {
						clearTimeout(timeout);
						resolve(true); // Video loaded successfully
					};
					
					testVideo.onerror = () => {
						clearTimeout(timeout);
						resolve(false); // Video failed to load
					};
					
					document.body.appendChild(testVideo);
					testVideo.src = signedURL;
				});
				
				const isPlayable = await playabilityTest;
				testVideo.remove();
				
				if (!isMounted) return;
				
				if (isPlayable) {
					videoUrlCache.set(filepath, signedURL);
					setUrl(signedURL);
				} else {
					setErr('Cannot play video, likely due to Apple ProRes codec not being compatible for playback in this browser. Don\'t worry, you can still delivery this video.');
				}
			} else {
				setErr('Failed to load preview');
			}
			setLoading(false);
		})();
		return () => { isMounted = false; };
	}, [filepath]);

	const handleVideoError = useCallback((e: React.SyntheticEvent<HTMLVideoElement>) => {
		// Only handle error once
		if (hasErroredRef.current) return;
		hasErroredRef.current = true;
		
		// Prevent default error behavior and stop propagation
		e.preventDefault();
		e.stopPropagation();
		
		// Immediately remove the video element from the DOM
		if (videoRef.current) {
			videoRef.current.removeAttribute('src');
			videoRef.current.load(); // Force the video to stop loading
		}
		
		// Suppress console errors and show user-friendly message
		setErr('Cannot play video');
		setUrl(null); // Clear URL to prevent re-render with same source
		// Remove from cache so it doesn't keep retrying
		videoUrlCache.delete(filepath);
	}, [filepath]);

	return (
		<div className="w-full aspect-video rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-800">
			{loading ? (
				<div className="w-full h-full animate-pulse bg-slate-200/80 dark:bg-slate-700/60" />
			) : err ? (
				<div className="w-full h-full grid place-items-center text-slate-400">
					<div className="text-center">
						<Video className="h-6 w-6 mx-auto mb-1 opacity-50" />
						<div className="text-[10px] text-slate-500">{err}</div>
					</div>
				</div>
			) : url ? (
				<video
					ref={videoRef}
					className="w-full h-full object-cover"
					controls
					preload="metadata"
					src={url}
					onError={handleVideoError}
				/>
			) : (
				<div className="w-full h-full grid place-items-center text-slate-400">
					<Video className="h-6 w-6" />
				</div>
			)}
		</div>
	);
});

type DeliveryType = 'web' | 'music';
type DeliveryMethod = 'combined' | 'video' | 'contentid';

export default function Wizard() {
	const navigate = useNavigate();
	const location = useLocation();
	const { showToast, ToastComponent } = useToast();

	// Wizard step control
	const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);

	// Step 1: Select Video
	const [selectedVideoId, setSelectedVideoId] = useState<string | number | null>(null);
	const [videoDuration, setVideoDuration] = useState<number | null>(null);
	const [items, setItems] = useState<ContentLibraryItem[]>([]);
	const [loadingItems, setLoadingItems] = useState(true);
	const [search, setSearch] = useState('');
	const [debouncedSearch, setDebouncedSearch] = useState('');
	const debounceRef = useRef<number | null>(null);

	// Handle preselected video from Content Library
	useEffect(() => {
		const state = location.state as { preselectedVideo?: ContentLibraryItem } | null;
		if (state?.preselectedVideo) {
			const video = state.preselectedVideo;
			if (video.id != null) {
				setSelectedVideoId(video.id);
				setVideoDuration(video.duration || null);
				setStep(2);
				// Clear the state to prevent re-triggering on navigation
				window.history.replaceState({}, document.title);
			}
		}
	}, [location.state]);

	// Step 2: Choose Type
	const [deliveryType, setDeliveryType] = useState<DeliveryType | null>(null);

	// Step 3: Choose Method
	const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod | null>(null);

	// Step 4: Select Channel
	const [selectedChannelId, setSelectedChannelId] = useState<string | null>(null);
	const [selectedChannelOrg, setSelectedChannelOrg] = useState<string | null>(null);
	const [channels, setChannels] = useState<ChannelItem[]>([]);
	const [loadingChannels, setLoadingChannels] = useState(false);
	const [channelSearch, setChannelSearch] = useState('');

	// Step 5: Video Details (Web Video)
	const [videoTitle, setVideoTitle] = useState('');
	const [description, setDescription] = useState('');
	const [visibility, setVisibility] = useState('unlisted');
	const [scheduledDate, setScheduledDate] = useState('');
	const [scheduledTime, setScheduledTime] = useState('');
	const [scheduledTimezone, setScheduledTimezone] = useState(DateTime.local().zoneName);
	const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
	const [thumbnailObjectName, setThumbnailObjectName] = useState<string>('');
	const [thumbnailPreviewUrl, setThumbnailPreviewUrl] = useState<string>('');
	const [thumbnailUploading, setThumbnailUploading] = useState(false);
	const [thumbnailError, setThumbnailError] = useState('');
	
	// Helper function to validate RFC 3339 timestamp using Luxon
	const logScheduleTimeRFC3339 = useCallback((date: string, time: string, timezone: string) => {
		if (!date || !time || !timezone) return;
		
		const dateTimeString = `${date}T${time}:00`;
		const dt = DateTime.fromISO(dateTimeString, { zone: timezone });
		
		if (!dt.isValid) {
			console.error('Invalid date/time:', dt.invalidReason);
			return;
		}
	}, []);
	
	// Clear scheduled time fields when visibility changes away from "scheduled"
	useEffect(() => {
		if (visibility.toLowerCase() !== 'scheduled' && (scheduledDate || scheduledTime)) {
			setScheduledDate('');
			setScheduledTime('');
		}
	}, [visibility, scheduledDate, scheduledTime]);
	const [keywords, setKeywords] = useState<string[]>([]);
	const [keywordsInput, setKeywordsInput] = useState('');
	const [matchPolicy, setMatchPolicy] = useState('Monetize');
	const [madeForKids, setMadeForKids] = useState(false);
	const [customId, setCustomId] = useState('');
	const [assetLabels, setAssetLabels] = useState<string[]>([]);
	const [assetLabelsInput, setAssetLabelsInput] = useState('');

	// Step 5: Music Video Details
	const [songTitle, setSongTitle] = useState('');
	const [mainArtists, setMainArtists] = useState<string[]>(['']);
	const [featuredArtists, setFeaturedArtists] = useState<string[]>([]);
	const [genre, setGenre] = useState('');
	const [subgenre, setSubgenre] = useState('');
	const [recordLabel, setRecordLabel] = useState('');
	const [copyrightYear, setCopyrightYear] = useState('');
	const [copyrightYearError, setCopyrightYearError] = useState('');
	const [copyrightText, setCopyrightText] = useState('');
	const [releaseDate, setReleaseDate] = useState('');
	const [composers, setComposers] = useState<string[]>([]);
	const [composersInput, setComposersInput] = useState('');
	const [producers, setProducers] = useState<string[]>([]);
	const [producersInput, setProducersInput] = useState('');
	const [directors, setDirectors] = useState<string[]>([]);
	const [directorsInput, setDirectorsInput] = useState('');
	const [parentalWarning, setParentalWarning] = useState('NotExplicit');
	const [audioISRC, setAudioISRC] = useState('');
	const [audioISRCError, setAudioISRCError] = useState('');
	const [audioISRCDisabled, setAudioISRCDisabled] = useState(false);
	const [videoISRC, setVideoISRC] = useState('');
	const [videoISRCError, setVideoISRCError] = useState('');
	const [videoISRCDisabled, setVideoISRCDisabled] = useState(false);
	const [upc, setUpc] = useState('');
	const [upcError, setUpcError] = useState('');
	const [showISRCConfirm, setShowISRCConfirm] = useState(false);
	const [pendingISRCType, setPendingISRCType] = useState<'audio' | 'video' | null>(null);

	// Territories
	const [territoriesList, setTerritoriesList] = useState<any[]>([]);
	const [territories, setTerritories] = useState<string[]>([]);
	const [territoriesDropdownOpen, setTerritoriesDropdownOpen] = useState(false);
	const [territorySearch, setTerritorySearch] = useState('');
	
	// Visibility modes
	const [visibilityModes, setVisibilityModes] = useState<string[]>([]);
	
	// Genres
	const [genresList, setGenresList] = useState<any[]>([]);
	
	// Parental Warnings
	const [parentalWarningsList, setParentalWarningsList] = useState<any[]>([]);

	// Submission state
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [showConfirm, setShowConfirm] = useState(false);

	// Load content library items
	const loadItems = useCallback(async (query?: string) => {
		setLoadingItems(true);
		const res = await getContentLibrary(query);
		if (res.ok && res.data) {
			setItems(res.data.data || []);
		} else {
			setItems([]);
		}
		setLoadingItems(false);
	}, []);

	// Debounce search
	useEffect(() => {
		if (debounceRef.current) clearTimeout(debounceRef.current);
		debounceRef.current = window.setTimeout(() => setDebouncedSearch(search.trim()), 300) as unknown as number;
		return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
	}, [search]);

	useEffect(() => {
		loadItems(debouncedSearch);
	}, [debouncedSearch, loadItems]);

	// Load channels
	const loadChannels = useCallback(async () => {
		setLoadingChannels(true);
		const res = await getUserChannels();
		if (res.ok && res.data) {
			setChannels(res.data);
		}
		setLoadingChannels(false);
	}, []);

	useEffect(() => {
		if (step === 4 && channels.length === 0) {
			loadChannels();
		}
	}, [step, channels.length, loadChannels]);

	// Upload thumbnail
	const handleThumbnailUpload = async (file: File) => {
		setThumbnailError('');
		
		// Check file size (max 2MB)
		const maxSize = 2 * 1024 * 1024; // 2MB in bytes
		if (file.size > maxSize) {
			setThumbnailError('File size must be less than 2MB');
			return;
		}
		
		setThumbnailFile(file);
		setThumbnailUploading(true);

		try {
			// Get signed URL
			const csrf = getCookie('csrf');
			const signedUrlRes = await fetch('/api/signed-url/thumbnails', {
				method: 'POST',
				credentials: 'include',
				headers: {
					'Content-Type': 'application/json',
					...(csrf ? { 'X-CSRF-Token': csrf } : {}),
				},
				body: JSON.stringify({ filename: file.name }),
			});

			if (!signedUrlRes.ok) {
				setThumbnailError('Failed to get upload URL');
				setThumbnailUploading(false);
				return;
			}

			const signedUrlData = await signedUrlRes.json();
			const signedURL = signedUrlData?.signedURL || signedUrlData?.data?.signedURL;
			const objectName = signedUrlData?.objectName || signedUrlData?.data?.objectName;
			const contentType = signedUrlData?.contentType || signedUrlData?.data?.contentType;

			if (!signedURL) {
				setThumbnailError('Invalid upload URL received');
				setThumbnailUploading(false);
				return;
			}

			// Upload file to signed URL
			const uploadRes = await fetch(signedURL, {
				method: 'PUT',
				headers: {
					'Content-Type': contentType || file.type || 'image/jpeg',
				},
				body: file,
			});

			if (!uploadRes.ok) {
				setThumbnailError('Failed to upload thumbnail');
				setThumbnailUploading(false);
				return;
			}

			// Save objectName and get preview URL
			if (objectName) {
				setThumbnailObjectName(objectName);
				
				// Get signed download URL for preview
				const previewRes = await getSignedVideoDownload(objectName);
				if (previewRes.ok && previewRes.data?.signedURL) {
					setThumbnailPreviewUrl(previewRes.data.signedURL);
				}
			}

			showToast('Thumbnail uploaded successfully', 'success');
		} catch (error) {
			console.error('Thumbnail upload error:', error);
			setThumbnailError('An error occurred during upload');
		} finally {
			setThumbnailUploading(false);
		}
	};

	// Remove thumbnail
	const handleRemoveThumbnail = () => {
		setThumbnailFile(null);
		setThumbnailObjectName('');
		setThumbnailPreviewUrl('');
		setThumbnailError('');
		showToast('Thumbnail removed', 'success');
	};

	// Generate ISRC code
	const generateISRC = async (type: 'audio' | 'video') => {
		setPendingISRCType(type);
		setShowISRCConfirm(true);
	};

	const confirmGenerateISRC = async () => {
		const type = pendingISRCType;
		setShowISRCConfirm(false);
		setPendingISRCType(null);
		if (!type) return;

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
				return;
			}
			let data: any = null;
			try { data = await res.json(); } catch (_e) {}
			const code = data?.isrc || data?.data?.isrc;
			if (code) {
				if (type === 'audio') {
					setAudioISRC(code);
					setAudioISRCError('');
					setAudioISRCDisabled(true);
				} else {
					setVideoISRC(code);
				setVideoISRCError('');
				setVideoISRCDisabled(true);
			}
		}
	} catch (e) {
		// Silently fail
	}
};	const cancelGenerateISRC = () => {
		setShowISRCConfirm(false);
		setPendingISRCType(null);
	};

	// Load territories, visibility modes, and genres
	useEffect(() => {
		if (step === 5) {
			if (territoriesList.length === 0) {
				getTerritories().then(res => {
					if (res.ok && res.data) {
						setTerritoriesList(res.data);
						// Auto-select all territories (Worldwide is default)
						if (res.data.includes('Worldwide')) {
							setTerritories([...res.data]);
						}
					}
				});
			} else if (territories.length === 0 && territoriesList.includes('Worldwide')) {
				// If territories list is already loaded but territories not selected, set default
				setTerritories([...territoriesList]);
			}
			if (visibilityModes.length === 0 && (deliveryType === 'web' || deliveryType === 'music')) {
				getVisibilityModes().then(res => {
					if (res.ok && res.data) {
						// Filter out "premiere" option
						const filteredModes = res.data.filter(mode => mode.toLowerCase() !== 'premiere');
						setVisibilityModes(filteredModes);
						// Set default to unlisted if not already set or if current not in list
						if (!visibility || !filteredModes.includes(visibility)) {
							setVisibility('unlisted');
						}
					}
				});
			}
			if (genresList.length === 0 && deliveryType === 'music') {
				getGenres().then(res => {
					if (res.ok && res.data) {
						setGenresList(res.data);
					}
				});
			}
			if (parentalWarningsList.length === 0 && deliveryType === 'music') {
				getParentalWarnings().then(res => {
					if (res.ok && res.data) {
						setParentalWarningsList(res.data);
					}
				});
			}
		}
	}, [step, territoriesList.length, visibilityModes.length, genresList.length, parentalWarningsList.length, deliveryType, visibility]);

	// Close territories dropdown when clicking outside
	useEffect(() => {
		const handleClickOutside = (event: MouseEvent) => {
			const target = event.target as HTMLElement;
			if (territoriesDropdownOpen && !target.closest('.territories-dropdown')) {
				setTerritoriesDropdownOpen(false);
			}
		};

		document.addEventListener('mousedown', handleClickOutside);
		return () => document.removeEventListener('mousedown', handleClickOutside);
	}, [territoriesDropdownOpen]);

	// Navigation handlers
	const goToStep = (newStep: 1 | 2 | 3 | 4 | 5) => {
		setStep(newStep);
		window.scrollTo(0, 0);
	};

	const canProceed = () => {
		if (step === 1) return selectedVideoId != null;
		if (step === 2) return deliveryType != null;
		if (step === 3) return deliveryMethod != null;
		if (step === 4) return selectedChannelId != null;
		if (step === 5) {
			if (deliveryType === 'music') {
				// Require ISRC fields for all music video delivery methods
				return songTitle.trim() && mainArtists.some(a => a.trim()) && releaseDate && audioISRC && videoISRC && videoTitle.trim();
			}
			return videoTitle.trim();
		}
		return false;
	};

	const handleNext = () => {
		if (canProceed() && step < 5) {
			goToStep((step + 1) as any);
		} else if (step === 5) {
			// Check for missing required fields
			const missingFields: string[] = [];
			
			if (deliveryType === 'music') {
				if (!songTitle.trim()) missingFields.push('Song Title');
				if (!mainArtists.some(a => a.trim())) missingFields.push('Main Artist(s)');
				if (!releaseDate) missingFields.push('Release Date');
				// Require ISRC fields for all music video delivery methods
				if (!audioISRC) missingFields.push('Audio ISRC');
				if (!videoISRC) missingFields.push('Video ISRC');
				if (!videoTitle.trim()) missingFields.push('Video Title');
			} else {
				if (!videoTitle.trim()) missingFields.push('Video Title');
			}
			
			// Check scheduled visibility fields
			if (visibility.toLowerCase() === 'scheduled') {
				if (!scheduledDate) missingFields.push('Scheduled Date');
				if (!scheduledTime) missingFields.push('Scheduled Time');
				if (!scheduledTimezone) missingFields.push('Timezone');
			}
			
			if (missingFields.length > 0) {
				const fieldList = missingFields.join(', ');
				showToast(`Please fill in the following required fields: ${fieldList}`, 'error', 6000);
				return;
			}
			
			// Build and log the payload to console instead of submitting
			const isLongForm = videoDuration != null && videoDuration >= 600; // 10 minutes = 600 seconds
			let computedDeliveryType: string;
			if (deliveryType === 'web') {
				computedDeliveryType = isLongForm ? 'LongFormNonMusicalWorkVideo' : 'ShortFormNonMusicalWorkVideo';
			} else {
				computedDeliveryType = isLongForm ? 'LongFormMusicalWorkVideo' : 'ShortFormMusicalWorkVideo';
			}
			
			const payload: VideoReleasePayload = {
				video_file: selectedVideoId,
				delivery_type: computedDeliveryType,
				delivery_method: deliveryMethod,
				channel: selectedChannelId,
				organization: selectedChannelOrg,
				video_title: deliveryType === 'music' ? songTitle : videoTitle,
				description: description || undefined,
				thumbnail: thumbnailObjectName || undefined,
				visibility: visibility.toLowerCase(),
				schedule_time: visibility.toLowerCase() === 'scheduled' && scheduledDate && scheduledTime && scheduledTimezone
					? (() => {
							const dateTimeString = `${scheduledDate}T${scheduledTime}:00`;
							const dt = DateTime.fromISO(dateTimeString, { zone: scheduledTimezone });
							return dt.isValid ? dt.toISO() : undefined;
						})()
					: undefined,
				made_for_kids: madeForKids,
				keywords: keywords.length > 0 ? keywords : undefined,
		match_policy: matchPolicy,
		custom_id: customId || undefined,
		asset_labels: assetLabels.length > 0 ? assetLabels : undefined,
		territories: deliveryMethod === 'video' 
			? ['Worldwide'] 
			: (territories.length > 0 ? (territories.includes('Worldwide') ? ['Worldwide'] : territories) : undefined),
	};			// Add music-specific fields
			if (deliveryType === 'music') {
				payload.song_title = songTitle;
				payload.artist = mainArtists.filter(a => a.trim());
				const filteredFeaturedArtists = featuredArtists.filter(a => a.trim());
				if (filteredFeaturedArtists.length > 0) {
					payload.featured_artist = filteredFeaturedArtists;
				}
				payload.genre = genre || undefined;
				payload.subgenre = subgenre || undefined;
				payload.release_date = releaseDate || undefined;
				payload.label = recordLabel || undefined;
				payload.copyright_year = copyrightYear || undefined;
				payload.copyright_text = copyrightText || undefined;
				payload.explicit = parentalWarning || undefined;
				payload.composers = composers.length > 0 ? composers : undefined;
				payload.producers = producers.length > 0 ? producers : undefined;
				payload.directors = directors.length > 0 ? directors : undefined;
				if (audioISRC && audioISRC.trim()) {
					payload.audio_isrc = audioISRC;
				}
				if (videoISRC && videoISRC.trim()) {
					payload.video_isrc = videoISRC;
				}
				if (upc && upc.trim() && !upcError) {
					payload.upc = upc;
				}
			}
			
			// Show confirmation dialog
			setShowConfirm(true);
		}
	};	const handleBack = () => {
		if (step > 1) {
			// Clear state for the current step before going back
			if (step === 2) {
				// Clear Step 2: Type selection
				setDeliveryType(null);
				// Also clear Step 1 selection when backing out of Step 2
				setSelectedVideoId(null);
				setVideoDuration(null);
			} else if (step === 3) {
				// Clear Step 3: Method selection
				setDeliveryMethod(null);
				// Also clear Step 2 selection when backing out of Step 3
				setDeliveryType(null);
			} else if (step === 4) {
				// Clear Step 4: Channel selection
				setSelectedChannelId(null);
				setSelectedChannelOrg(null);
				// Also clear Step 3 selection when backing out of Step 4
				setDeliveryMethod(null);
			} else if (step === 5) {
				// Clear Step 5: All details
				// Web Video fields
				setVideoTitle('');
				setDescription('');
				setVisibility('unlisted');
				setScheduledDate('');
				setScheduledTime('');
				setScheduledTimezone(DateTime.local().zoneName);
				setThumbnailFile(null);
				setThumbnailObjectName('');
				setThumbnailPreviewUrl('');
				setThumbnailUploading(false);
				setThumbnailError('');
				setKeywords([]);
				setKeywordsInput('');
				setMatchPolicy('Monetize');
				setMadeForKids(false);
				setCustomId('');
				setAssetLabels([]);
				setAssetLabelsInput('');
				
				// Music Video fields
				setSongTitle('');
				setMainArtists(['']);
				setFeaturedArtists([]);
				setGenre('');
				setSubgenre('');
				setRecordLabel('');
				setCopyrightYear('');
				setCopyrightYearError('');
				setCopyrightText('');
				setReleaseDate('');
				setComposers([]);
				setComposersInput('');
				setProducers([]);
				setProducersInput('');
				setDirectors([]);
				setDirectorsInput('');
				setParentalWarning('NotExplicit');
				setAudioISRC('');
				setAudioISRCError('');
				setAudioISRCDisabled(false);
				setVideoISRC('');
				setVideoISRCError('');
				setVideoISRCDisabled(false);
				setUpc('');
				setUpcError('');
				
				// Common fields
				setTerritories([]);
				
				// Also clear Step 4 selection when backing out of Step 5
				setSelectedChannelId(null);
				setSelectedChannelOrg(null);
			}
			
			goToStep((step - 1) as any);
		}
	};

	// Submit delivery
	const handleSubmit = async () => {
		if (!selectedVideoId || !deliveryType || !deliveryMethod || !selectedChannelId || !selectedChannelOrg) {
			showToast('Missing required fields', 'error');
			return;
		}

		setIsSubmitting(true);

		try {
			// Build payload
			const isLongForm = videoDuration != null && videoDuration >= 600; // 10 minutes = 600 seconds
			let computedDeliveryType: string;
			if (deliveryType === 'web') {
				computedDeliveryType = isLongForm ? 'LongFormNonMusicalWorkVideo' : 'ShortFormNonMusicalWorkVideo';
			} else {
				computedDeliveryType = isLongForm ? 'LongFormMusicalWorkVideo' : 'ShortFormMusicalWorkVideo';
			}
			
			const payload: VideoReleasePayload = {
				video_file: selectedVideoId,
				delivery_type: computedDeliveryType,
				delivery_method: deliveryMethod,
				channel: selectedChannelId,
			organization: selectedChannelOrg,
			video_title: videoTitle,
			description: description || undefined,
			thumbnail: thumbnailObjectName || undefined,
			visibility: visibility.toLowerCase(),
			schedule_time: visibility.toLowerCase() === 'scheduled' && scheduledDate && scheduledTime && scheduledTimezone
				? (() => {
						const dateTimeString = `${scheduledDate}T${scheduledTime}:00`;
						const dt = DateTime.fromISO(dateTimeString, { zone: scheduledTimezone });
						return dt.isValid ? dt.toISO() : undefined;
					})()
				: undefined,
			made_for_kids: madeForKids,
			keywords: keywords.length > 0 ? keywords : undefined,
			match_policy: matchPolicy,
			custom_id: customId || undefined,
			asset_labels: assetLabels.length > 0 ? assetLabels : undefined,
			territories: territories.length > 0 ? (territories.includes('Worldwide') ? ['Worldwide'] : territories) : undefined,
		};			// Add music-specific fields
			if (deliveryType === 'music') {
				payload.song_title = songTitle;
				payload.artist = mainArtists.filter(a => a.trim());
				const filteredFeaturedArtists = featuredArtists.filter(a => a.trim());
				if (filteredFeaturedArtists.length > 0) {
					payload.featured_artist = filteredFeaturedArtists;
				}
				payload.genre = genre || undefined;
				payload.subgenre = subgenre || undefined;
				payload.release_date = releaseDate || undefined;
				payload.label = recordLabel || undefined;
				payload.copyright_year = copyrightYear || undefined;
				payload.copyright_text = copyrightText || undefined;
				payload.explicit = parentalWarning || undefined;
				payload.composers = composers.length > 0 ? composers : undefined;
				payload.producers = producers.length > 0 ? producers : undefined;
			payload.directors = directors.length > 0 ? directors : undefined;
			if (audioISRC && audioISRC.trim()) {
				payload.audio_isrc = audioISRC;
			}
			if (videoISRC && videoISRC.trim()) {
				payload.video_isrc = videoISRC;
			}
			if (upc && upc.trim() && !upcError) {
				payload.upc = upc;
			}
		}

		const res = await createVideoRelease(payload);			if (res.ok) {
				showToast('Delivery created successfully', 'success');
				navigate('/deliveries');
			} else {
				showToast('Failed to create delivery', 'error');
			}
		} catch (error) {
			console.error('Error creating delivery:', error);
			showToast('An error occurred', 'error');
		} finally {
			setIsSubmitting(false);
			setShowConfirm(false);
		}
	};

	// Filtered channels for search
	const filteredChannels = channels.filter(c =>
		c.title.toLowerCase().includes(channelSearch.toLowerCase())
	);

	return (
		<div className="w-full mx-auto p-6">
			{ToastComponent}

			{/* ISRC Confirmation Dialog */}
			{showISRCConfirm && (
				<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
					<div className="bg-white dark:bg-slate-800 rounded-lg shadow-xl max-w-md w-full mx-4 p-6 space-y-4">
						<h3 className="text-lg font-semibold text-slate-900 dark:text-white">
							Generate {pendingISRCType === 'audio' ? 'Audio' : 'Video'} ISRC Code?
						</h3>
						<p className="text-sm text-slate-600 dark:text-slate-300">
							Once generated, this field will be locked and cannot be edited. Are you sure you want to continue?
						</p>
						<div className="flex gap-3 justify-end">
							<button
								onClick={cancelGenerateISRC}
								className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 rounded-lg transition-colors"
							>
								Cancel
							</button>
							<button
								onClick={confirmGenerateISRC}
								className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
							>
								Generate
							</button>
						</div>
					</div>
				</div>
			)}

			{/* Header */}
			<div className="mb-8">
				{/* Progress Steps */}
				<div className="max-w-3xl mx-auto">
					<div className="flex items-center justify-between gap-2">
						{[1, 2, 3, 4, 5].map((s) => {
							// Get the selected value for this step
							let selectedValue = '';
							if (s === 1 && selectedVideoId) {
								const selectedItem = items.find(item => item.id === selectedVideoId);
								selectedValue = selectedItem?.name || '';
							} else if (s === 2 && deliveryType) {
								selectedValue = deliveryType === 'web' ? 'Web Video' : 'Music Video';
							} else if (s === 3 && deliveryMethod) {
								selectedValue = deliveryMethod === 'combined' ? 'YouTube + Content ID' : deliveryMethod === 'video' ? 'YouTube Only' : 'Content ID Only';
							} else if (s === 4 && selectedChannelId) {
								const selectedChannel = channels.find(ch => ch.id === selectedChannelId);
								selectedValue = selectedChannel?.title || '';
							}

							return (
								<React.Fragment key={s}>
									<div className="flex flex-col items-center gap-1.5 min-w-0">
										<div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium transition-all duration-200 ${
											s < step ? 'bg-green-500/90 text-white shadow-sm' :
											s === step ? 'bg-indigo-500 text-white shadow-sm ring-2 ring-indigo-200 dark:ring-indigo-800' :
											'bg-slate-200/80 dark:bg-slate-700/60 text-slate-400 dark:text-slate-500'
										}`}>
											{s < step ? <Check className="w-4 h-4" /> : s}
										</div>
										<div className="text-center min-w-0">
											<div className={`text-[10px] font-medium uppercase tracking-wide ${
												s === step ? 'text-slate-700 dark:text-slate-200' : 'text-slate-400 dark:text-slate-500'
											}`}>
												{s === 1 && 'Video'}
												{s === 2 && 'Type'}
												{s === 3 && 'Method'}
												{s === 4 && 'Channel'}
												{s === 5 && 'Details'}
											</div>
											{selectedValue && s < step && (
												<div className="text-[9px] text-slate-500 dark:text-slate-400 mt-0.5 truncate max-w-[100px]">
													{selectedValue}
												</div>
											)}
										</div>
									</div>
									{s < 5 && <div className="flex-1 h-px bg-slate-200 dark:bg-slate-700/60 min-w-[20px] max-w-[60px]" />}
								</React.Fragment>
							);
						})}
					</div>
				</div>
			</div>

			{/* Content */}
			<div className="space-y-6">
				{/* Step 1: Select Video */}
				{step === 1 && (
					<div className="max-w-4xl mx-auto space-y-8 py-12">
						<div className="text-center space-y-4">
							<p className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
								STEP 1 OF 5
							</p>
							<h2 className="text-xl font-semibold text-slate-800 dark:text-slate-100">
								Choose a video
							</h2>
							<div className="max-w-2xl mx-auto space-y-1">
								<p className="text-sm text-slate-600 dark:text-slate-400">
									Search and select a video from your Content Library to continue.
								</p>
								<p className="text-sm text-slate-600 dark:text-slate-400">
									The most recent 3 videos you've updated are shown for convenience.
								</p>
					</div>
				</div>

				<div className="max-w-md mx-auto">
					<div className="relative">
						<svg className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
						<input
							type="text"
							placeholder="Search videos…"
							value={search}
							onChange={(e) => setSearch(e.target.value)}
							className="w-full rounded-lg bg-white border border-slate-300 pl-9 pr-3 py-2 text-sm text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200 dark:placeholder-slate-500"
						/>
					</div>
				</div>

				<div className="flex flex-wrap gap-4 justify-center">
					{loadingItems ? (
						<>
							{Array.from({ length: 3 }).map((_, i) => (
								<div key={i} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-slate-900/60 p-4 shadow-sm w-full sm:w-[calc(50%-0.5rem)] lg:w-[calc(33.333%-0.667rem)]">
									<div className="h-36 rounded-lg bg-slate-200/80 dark:bg-slate-700/60 mb-3" />
									<div className="h-4 w-3/5 rounded bg-slate-200/80 dark:bg-slate-700/60 mb-2" />
									<div className="h-3 w-4/5 rounded bg-slate-200/70 dark:bg-slate-700/50" />
								</div>
							))}
						</>
					) : items.length === 0 ? (
						<div className="text-sm text-slate-500 dark:text-slate-400">No videos found.</div>
					) : (
						items.slice(0, 3).map((item) => (
							<button
								key={item.id}
								onClick={() => {
									if (item.id != null) {
										setSelectedVideoId(item.id);
										setVideoDuration(item.duration || null);
										setTimeout(() => goToStep(2), 300);
									}
								}}
								className="group text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-slate-900/60 p-4 shadow-sm hover:shadow-md transition-shadow focus:outline-none focus:ring-2 focus:ring-indigo-400/50 w-full sm:w-[calc(50%-0.5rem)] lg:w-[calc(33.333%-0.667rem)]"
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
					)}
				</div>
			</div>
				)}

				{/* Step 2: Choose Type */}
				{step === 2 && (
					<div className="max-w-4xl mx-auto space-y-8 py-12">
						<div className="text-center space-y-4">
							<p className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
								STEP 2 OF 5
							</p>
							<h2 className="text-xl font-semibold text-slate-800 dark:text-slate-100">
								What type of delivery is this?
							</h2>
							<div className="max-w-2xl mx-auto">
								<p className="text-sm text-slate-600 dark:text-slate-400">
									Choose the release category to continue
								</p>
							</div>
						</div>

						<div className="grid grid-cols-1 sm:grid-cols-2 gap-6 place-items-stretch max-w-2xl mx-auto">
							<button
								onClick={() => {
									setDeliveryType('web');
									setTimeout(() => goToStep(3), 300);
								}}
								className="group relative rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/50 p-6 text-left hover:border-indigo-300 hover:shadow-lg hover:shadow-indigo-500/10 focus:outline-none focus:ring-2 focus:ring-indigo-400/50 transition"
							>
								<div className="flex items-center gap-4">
									<div className="h-12 w-12 rounded-xl bg-indigo-100 text-indigo-600 ring-1 ring-indigo-200 grid place-items-center dark:bg-indigo-600/20 dark:text-indigo-300 dark:ring-indigo-500/30">
										<Youtube className="h-6 w-6" />
									</div>
									<div>
										<div className="text-base font-semibold text-slate-800 dark:text-slate-100">Web Video</div>
										<div className="text-xs text-slate-500 dark:text-slate-400">Shorts, long-form, promos, livestream clips</div>
									</div>
								</div>
							</button>

							<button
								onClick={() => {
									setDeliveryType('music');
									setTimeout(() => goToStep(3), 300);
								}}
								className="group relative rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/50 p-6 text-left hover:border-indigo-300 hover:shadow-lg hover:shadow-indigo-500/10 focus:outline-none focus:ring-2 focus:ring-indigo-400/50 transition"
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
					</div>
				)}

				{/* Step 3: Choose Method */}
				{step === 3 && (
					<div className="max-w-4xl mx-auto space-y-8 py-12">
					<div className="text-center space-y-4">
						<p className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
							STEP 3 OF 5
						</p>
						<h2 className="text-xl font-semibold text-slate-800 dark:text-slate-100">
							How do you want to deliver it?
						</h2>
						<div className="max-w-2xl mx-auto">
							<p className="text-sm text-slate-600 dark:text-slate-400">
								Choose your delivery configuration
							</p>
						</div>
					</div>

					<div className="grid grid-cols-1 md:grid-cols-3 gap-5 max-w-4xl mx-auto">
						<button
							onClick={() => {
								setDeliveryMethod('combined');
								setTimeout(() => goToStep(4), 300);
							}}
							className={`flex flex-col rounded-2xl border p-5 text-left transition focus:outline-none focus:ring-2 ${
								deliveryMethod === 'combined'
									? 'border-indigo-400 ring-indigo-300/60 bg-indigo-50/50 dark:bg-indigo-950/20'
									: 'border-slate-200 hover:border-indigo-300 dark:border-slate-800 hover:shadow-lg hover:shadow-indigo-500/10 bg-white/70 dark:bg-slate-900/50'
							}`}
						>
							<div className="flex gap-3 mb-3 align-top">
								<div className="h-10 w-10 flex-shrink-0 rounded-lg bg-red-100 text-red-600 ring-1 ring-red-200 grid place-items-center dark:bg-red-600/20 dark:text-red-300 dark:ring-red-500/30">
									<Youtube className="h-5 w-5" />
								</div>
								<div className="h-10 w-10 flex-shrink-0 rounded-lg bg-emerald-100 text-emerald-600 ring-1 ring-emerald-200 grid place-items-center dark:bg-emerald-600/20 dark:text-emerald-300 dark:ring-emerald-500/30">
									<Fingerprint className="h-5 w-5" />
								</div>
							</div>
							<div className="text-sm font-medium text-slate-800 dark:text-slate-100">YouTube + Content ID</div>
							<div className="text-xs text-slate-500 dark:text-slate-400">Deliver to YouTube and enable fingerprinting</div>
						</button>

						<button
							onClick={() => {
								setDeliveryMethod('video');
								setTimeout(() => goToStep(4), 300);
							}}
							className={`flex flex-col rounded-2xl border p-5 text-left transition focus:outline-none focus:ring-2 ${
								deliveryMethod === 'video'
									? 'border-indigo-400 ring-indigo-300/60 bg-indigo-50/50 dark:bg-indigo-950/20'
								: 'border-slate-200 hover:border-indigo-300 dark:border-slate-800 hover:shadow-lg hover:shadow-indigo-500/10 bg-white/70 dark:bg-slate-900/50'
						}`}
					>
						<div className=" gap-3 mb-3 align-top">
							<div className="h-10 w-10 flex-shrink-0 rounded-lg bg-red-100 text-red-600 ring-1 ring-red-200 grid place-items-center dark:bg-red-600/20 dark:text-red-300 dark:ring-red-500/30">
								<Youtube className="h-5 w-5" />
							</div>
						</div>
						<div className="text-sm font-medium text-slate-800 dark:text-slate-100">YouTube Only</div>
						<div className="text-xs text-slate-500 dark:text-slate-400">Deliver to YouTube without Content ID</div>
					</button>						<button
							onClick={() => {
								setDeliveryMethod('contentid');
								setTimeout(() => goToStep(4), 300);
							}}
							className={`flex flex-col rounded-2xl border p-5 text-left transition focus:outline-none focus:ring-2 ${
								deliveryMethod === 'contentid'
									? 'border-indigo-400 ring-indigo-300/60 bg-indigo-50/50 dark:bg-indigo-950/20'
									: 'border-slate-200 hover:border-indigo-300 dark:border-slate-800 hover:shadow-lg hover:shadow-indigo-500/10 bg-white/70 dark:bg-slate-900/50'
							}`}
						>
							<div className="flex gap-3 mb-3">
								<div className="h-10 w-10 flex-shrink-0 rounded-lg bg-emerald-100 text-emerald-600 ring-1 ring-emerald-200 grid place-items-center dark:bg-emerald-600/20 dark:text-emerald-300 dark:ring-emerald-500/30">
									<Fingerprint className="h-5 w-5" />
								</div>
							</div>
							<div className="text-sm font-medium text-slate-800 dark:text-slate-100">Content ID Only</div>
							<div className="text-xs text-slate-500 dark:text-slate-400">Enable fingerprinting without delivery</div>
						</button>
					</div>
				</div>
				)}

			{/* Step 4: Select Channel */}
			{step === 4 && (
				<div className="max-w-4xl mx-auto space-y-8 py-12">
				<div className="text-center space-y-4">
					<p className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
						STEP 4 OF 5
					</p>
					<h2 className="text-xl font-semibold text-slate-800 dark:text-slate-100">
						What channel do you want this release to be on?
					</h2>
					<div className="max-w-2xl mx-auto">
						<p className="text-sm text-slate-600 dark:text-slate-400">
							Pick a channel. You can search to narrow it down.
						</p>
					</div>
				</div>					<div className="max-w-md mx-auto">
						<input
							type="text"
							placeholder="Search channels..."
							value={channelSearch}
							onChange={(e) => setChannelSearch(e.target.value)}
							className="w-full px-4 py-3 bg-slate-900 dark:bg-slate-900 border border-slate-700 dark:border-slate-700 text-slate-300 placeholder-slate-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
						/>
					</div>

					<div className="flex flex-wrap gap-5 max-w-6xl mx-auto justify-center">
						{loadingChannels ? (
							<div className="w-full text-center py-12 text-slate-500">
								Loading channels...
							</div>
						) : filteredChannels.length === 0 ? (
							<div className="w-full text-center py-12 text-slate-500">
								No channels found
							</div>
						) : (
							filteredChannels.map((channel) => (
							<button
								key={channel.id}
								onClick={() => {
									setSelectedChannelId(channel.id);
									const orgId = typeof channel.organization === 'string' ? channel.organization : channel.organization?.id || channel.organization_id || '';
									setSelectedChannelOrg(orgId);
									setTimeout(() => goToStep(5), 300);
								}}
								className={`rounded-2xl border p-5 text-left transition focus:outline-none focus:ring-2 w-full md:w-[calc(50%-0.625rem)] lg:w-[calc(33.333%-0.833rem)] ${
									selectedChannelId === channel.id
										? 'border-indigo-400 ring-indigo-300/60 bg-indigo-50/50 dark:bg-indigo-950/20'
										: 'border-slate-200 hover:border-indigo-300 dark:border-slate-800 hover:shadow-lg hover:shadow-indigo-500/10 bg-white/70 dark:bg-slate-900/50'
								}`}
							>
								<div className="flex items-center gap-3">
									{channel.image_url ? (
										<img
											src={channel.image_url}
											alt={channel.title}
											referrerPolicy="no-referrer"
											className="w-10 h-10 rounded-lg object-cover flex-shrink-0"
										/>
									) : (
										<div className="w-10 h-10 rounded-lg bg-red-100 text-red-600 ring-1 ring-red-200 grid place-items-center flex-shrink-0 dark:bg-red-600/20 dark:text-red-300 dark:ring-red-500/30">
											<Youtube className="w-5 h-5" />
										</div>
									)}
									<div className="flex-1 min-w-0">
										<div className="text-sm font-medium text-slate-800 dark:text-slate-100 mb-1 truncate">
											{channel.title}
										</div>
										<div className="text-xs text-slate-500 dark:text-slate-400 truncate">
											{typeof channel.organization === 'object' && channel.organization?.name
												? channel.organization.name
												: channel.organization_name || 'No organization'}
										</div>
									</div>
								</div>
							</button>
							))
						)}
					</div>
				</div>
			)}				{/* Step 5: Details */}
			{step === 5 && (
				<div className="max-w-4xl mx-auto space-y-8 py-12">
				<div className="text-center space-y-4">
					<p className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
						STEP 5 OF 5
					</p>
					<h2 className="text-xl font-semibold text-slate-800 dark:text-slate-100">
						{deliveryType === 'music' ? 'Music Video Details' : 'Video Details'}
					</h2>
					<div className="max-w-2xl mx-auto">
						<p className="text-sm text-slate-600 dark:text-slate-400">
							Provide the required information for your delivery
						</p>
					</div>
				</div>					<div className="space-y-6 max-w-4xl mx-auto">
						{/* Web Video fields - shown for both 'web' type AND 'music' type */}
						{(deliveryType === 'web' || deliveryType === 'music') && (
							<>
								<div>
									<label className="block text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-1">
										Video Title <span className="text-red-500">*</span>
									</label>
									<input
										type="text"
										value={videoTitle}
										onChange={(e) => setVideoTitle(e.target.value)}
										className="w-full px-4 py-3 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent"
										required
									/>
								</div>

				{deliveryMethod !== 'contentid' && (
					<>
								<div>
									<label className="block text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-1">
										Description 
									</label>
									<textarea
										value={description}
										onChange={(e) => setDescription(e.target.value)}
										rows={4}
										className="w-full px-4 py-3 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent resize-none"
									/>
								</div>

						<div>
							<label className="block text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-1">
								Thumbnail 
								{thumbnailError && (
									<span className="ml-2 text-red-400 text-xs normal-case">{thumbnailError}</span>
								)}
							</label>
							<div className="flex items-start gap-4">
								<div className="flex-1">
									<div className="flex items-center gap-2">
										<label className="inline-block px-4 py-2 bg-slate-800 text-slate-300 rounded-lg text-sm font-medium hover:bg-slate-700 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed">
											{thumbnailPreviewUrl ? 'Change' : 'Upload'}
											<input
												type="file"
												accept="image/*"
												onChange={(e) => {
													const file = e.target.files?.[0];
													if (file) {
														handleThumbnailUpload(file);
													}
													// Reset input to allow re-selecting the same file
													e.target.value = '';
												}}
												disabled={thumbnailUploading}
												className="hidden"
											/>
										</label>
										{thumbnailPreviewUrl && (
											<button
												type="button"
												onClick={handleRemoveThumbnail}
												className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-sm font-medium rounded-lg transition-colors"
											>
												Remove
											</button>
										)}
									</div>
									{thumbnailUploading && (
										<span className="text-sm text-blue-400 mt-2 block">Uploading...</span>
									)}
									{thumbnailFile && !thumbnailUploading && (
										<span className="text-sm text-green-400 mt-2 block">✓ {thumbnailFile.name}</span>
									)}
								</div>
								{thumbnailPreviewUrl && (
									<div className="flex-shrink-0">
										<img
											src={thumbnailPreviewUrl}
											alt="Thumbnail preview"
											className="w-32 h-18 object-cover rounded-lg border border-slate-700"
										/>
									</div>
								)}
							</div>
						</div>								<div>
									<label className="block text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-1">
										<span className="inline-flex items-center gap-1">
											Visibility <span className="text-red-500">*</span>
											<div className="relative group inline-flex">
												<Info className="h-3 w-3 text-slate-400 dark:text-slate-500 cursor-help" />
												<div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-2 bg-slate-900 dark:bg-slate-700 text-white text-xs rounded-lg shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 pointer-events-none z-10 normal-case w-96 text-center">
													Impacts the actual release of the video on YouTube. You can either keep the video unlisted, make it public for it to go live immediately, or schedule it for some time in the future.
													<div className="absolute top-full left-1/2 -translate-x-1/2 -mt-1 border-4 border-transparent border-t-slate-900 dark:border-t-slate-700"></div>
												</div>
											</div>
										</span>
									</label>
									<select
										value={visibility}
										onChange={(e) => setVisibility(e.target.value)}
										className="w-full px-4 py-3 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent"
										required
									>
										{visibilityModes.length > 0 ? (
											visibilityModes.map((mode) => (
												<option key={mode} value={mode}>
													{mode.charAt(0).toUpperCase() + mode.slice(1).toLowerCase()}
												</option>
											))
										) : (
											<>
												<option value="unlisted">Unlisted</option>
												<option value="public">Public</option>
												<option value="scheduled">Scheduled</option>
											</>
										)}
									</select>
								</div>

								{visibility.toLowerCase() === 'scheduled' && (
									<div className="grid grid-cols-1 md:grid-cols-3 gap-4">
										<div>
											<label className="block text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-1">
												Scheduled Date <span className="text-red-500">*</span>
											</label>
											<input
												type="date"
												value={scheduledDate}
												onChange={(e) => {
													setScheduledDate(e.target.value);
													logScheduleTimeRFC3339(e.target.value, scheduledTime, scheduledTimezone);
												}}
												className="w-full px-4 py-3 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent"
												required
											/>
										</div>

										<div>
											<label className="block text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-1">
												Scheduled Time <span className="text-red-500">*</span>
											</label>
											<input
												type="time"
												value={scheduledTime}
												onChange={(e) => {
													setScheduledTime(e.target.value);
													logScheduleTimeRFC3339(scheduledDate, e.target.value, scheduledTimezone);
												}}
												className="w-full px-4 py-3 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent"
												required
											/>
										</div>

										<div>
											<label className="block text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-1">
												Timezone <span className="text-red-500">*</span>
											</label>
											<select
												value={scheduledTimezone}
												onChange={(e) => {
													setScheduledTimezone(e.target.value);
													logScheduleTimeRFC3339(scheduledDate, scheduledTime, e.target.value);
												}}
												className="w-full px-4 py-3 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent"
												required
											>
												<option value="America/New_York">America/New York</option>
												<option value="America/Chicago">America/Chicago</option>
												<option value="America/Denver">America/Denver</option>
												<option value="America/Los_Angeles">America/Los Angeles</option>
												<option value="America/Anchorage">America/Anchorage</option>
												<option value="America/Phoenix">America/Phoenix</option>
												<option value="America/Toronto">America/Toronto</option>
												<option value="America/Vancouver">America/Vancouver</option>
												<option value="America/Mexico_City">America/Mexico City</option>
												<option value="America/Sao_Paulo">America/Sao Paulo</option>
												<option value="America/Buenos_Aires">America/Buenos Aires</option>
												<option value="America/Lima">America/Lima</option>
												<option value="America/Bogota">America/Bogota</option>
												<option value="America/Caracas">America/Caracas</option>
												<option value="America/Santiago">America/Santiago</option>
												<option value="Pacific/Honolulu">Pacific/Honolulu</option>
												<option value="Pacific/Auckland">Pacific/Auckland</option>
												<option value="Pacific/Fiji">Pacific/Fiji</option>
												<option value="Europe/London">Europe/London</option>
												<option value="Europe/Paris">Europe/Paris</option>
												<option value="Europe/Berlin">Europe/Berlin</option>
												<option value="Europe/Rome">Europe/Rome</option>
												<option value="Europe/Madrid">Europe/Madrid</option>
												<option value="Europe/Amsterdam">Europe/Amsterdam</option>
												<option value="Europe/Brussels">Europe/Brussels</option>
												<option value="Europe/Vienna">Europe/Vienna</option>
												<option value="Europe/Stockholm">Europe/Stockholm</option>
												<option value="Europe/Copenhagen">Europe/Copenhagen</option>
												<option value="Europe/Oslo">Europe/Oslo</option>
												<option value="Europe/Helsinki">Europe/Helsinki</option>
												<option value="Europe/Warsaw">Europe/Warsaw</option>
												<option value="Europe/Prague">Europe/Prague</option>
												<option value="Europe/Budapest">Europe/Budapest</option>
												<option value="Europe/Athens">Europe/Athens</option>
												<option value="Europe/Istanbul">Europe/Istanbul</option>
												<option value="Europe/Moscow">Europe/Moscow</option>
												<option value="Europe/Lisbon">Europe/Lisbon</option>
												<option value="Europe/Dublin">Europe/Dublin</option>
												<option value="Europe/Zurich">Europe/Zurich</option>
												<option value="Asia/Dubai">Asia/Dubai</option>
												<option value="Asia/Kolkata">Asia/Kolkata</option>
												<option value="Asia/Mumbai">Asia/Mumbai</option>
												<option value="Asia/Shanghai">Asia/Shanghai</option>
												<option value="Asia/Hong_Kong">Asia/Hong Kong</option>
												<option value="Asia/Tokyo">Asia/Tokyo</option>
												<option value="Asia/Seoul">Asia/Seoul</option>
												<option value="Asia/Singapore">Asia/Singapore</option>
												<option value="Asia/Bangkok">Asia/Bangkok</option>
												<option value="Asia/Jakarta">Asia/Jakarta</option>
												<option value="Asia/Manila">Asia/Manila</option>
												<option value="Asia/Kuala_Lumpur">Asia/Kuala Lumpur</option>
												<option value="Asia/Taipei">Asia/Taipei</option>
												<option value="Asia/Jerusalem">Asia/Jerusalem</option>
												<option value="Asia/Riyadh">Asia/Riyadh</option>
												<option value="Asia/Baghdad">Asia/Baghdad</option>
												<option value="Asia/Tehran">Asia/Tehran</option>
												<option value="Asia/Karachi">Asia/Karachi</option>
												<option value="Asia/Dhaka">Asia/Dhaka</option>
												<option value="Africa/Cairo">Africa/Cairo</option>
												<option value="Africa/Lagos">Africa/Lagos</option>
												<option value="Africa/Johannesburg">Africa/Johannesburg</option>
												<option value="Africa/Nairobi">Africa/Nairobi</option>
												<option value="Africa/Casablanca">Africa/Casablanca</option>
												<option value="Australia/Sydney">Australia/Sydney</option>
												<option value="Australia/Melbourne">Australia/Melbourne</option>
												<option value="Australia/Brisbane">Australia/Brisbane</option>
												<option value="Australia/Perth">Australia/Perth</option>
												<option value="Australia/Adelaide">Australia/Adelaide</option>
												<option value="UTC">UTC</option>
											</select>
										</div>
									</div>
								)}

					</>
				)}
								<div>
									<label className="block text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-1">
										Keywords 
									</label>
									<div className="w-full px-4 py-3 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-lg focus-within:ring-2 focus-within:ring-indigo-400 focus-within:border-transparent min-h-[48px]">
										<div className="flex flex-wrap gap-2 items-center">
											{keywords.map((keyword, idx) => (
												<span
													key={idx}
													className="inline-flex items-center gap-1 px-3 py-1 bg-blue-900/30 text-blue-300 rounded-full text-sm"
												>
													{keyword}
													<button
														type="button"
														onClick={() => setKeywords(keywords.filter((_, i) => i !== idx))}
														className="hover:text-blue-200 transition-colors"
													>
														×
													</button>
												</span>
											))}
											<input
												type="text"
												value={keywordsInput}
												onChange={(e) => setKeywordsInput(e.target.value)}
												onKeyDown={(e) => {
													if (e.key === 'Enter' || e.key === ',') {
														e.preventDefault();
														const kws = keywordsInput.split(',').map(k => k.trim()).filter(Boolean);
														if (kws.length) {
															setKeywords([...keywords, ...kws]);
															setKeywordsInput('');
														}
													} else if ((e.key === 'Backspace' || e.key === 'Delete') && keywordsInput === '' && keywords.length > 0) {
														e.preventDefault();
														setKeywords(keywords.slice(0, -1));
													}
												}}
												onBlur={() => {
													const kws = keywordsInput.split(',').map(k => k.trim()).filter(Boolean);
													if (kws.length) {
														setKeywords([...keywords, ...kws]);
														setKeywordsInput('');
													}
												}}
												placeholder={keywords.length === 0 ? "Type and enter a comma to add" : ""}
												className="flex-1 min-w-[200px] bg-transparent text-slate-800 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 outline-none"
											/>
										</div>
									</div>
								</div>

				{deliveryMethod !== 'video' && (
								<div>
									<label className="block text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-1">
										<span className="inline-flex items-center gap-1">
											Asset Labels
											<div className="relative group inline-flex">
												<Info className="h-3 w-3 text-slate-400 dark:text-slate-500 cursor-help" />
												<div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-2 bg-slate-900 dark:bg-slate-700 text-white text-xs rounded-lg shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 pointer-events-none z-10 normal-case w-96 text-center">
													Add tags to your asset within YouTube Content ID for easier organization and management
													<div className="absolute top-full left-1/2 -translate-x-1/2 -mt-1 border-4 border-transparent border-t-slate-900 dark:border-t-slate-700"></div>
												</div>
											</div>
										</span>
									</label>
									<div className="w-full px-4 py-3 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-lg focus-within:ring-2 focus-within:ring-indigo-400 focus-within:border-transparent min-h-[48px]">
										<div className="flex flex-wrap gap-2 items-center">
											{assetLabels.map((label, idx) => (
												<span
													key={idx}
													className="inline-flex items-center gap-1 px-3 py-1 bg-blue-900/30 text-blue-300 rounded-full text-sm"
												>
													{label}
													<button
														type="button"
														onClick={() => setAssetLabels(assetLabels.filter((_, i) => i !== idx))}
														className="hover:text-blue-200 transition-colors"
													>
														×
													</button>
												</span>
											))}
											<input
												type="text"
												value={assetLabelsInput}
												onChange={(e) => setAssetLabelsInput(e.target.value)}
												onKeyDown={(e) => {
													if (e.key === 'Enter' || e.key === ',') {
														e.preventDefault();
														const labels = assetLabelsInput.split(',').map(l => l.trim()).filter(Boolean);
														if (labels.length) {
															setAssetLabels([...assetLabels, ...labels]);
															setAssetLabelsInput('');
														}
													} else if ((e.key === 'Backspace' || e.key === 'Delete') && assetLabelsInput === '' && assetLabels.length > 0) {
														e.preventDefault();
														setAssetLabels(assetLabels.slice(0, -1));
													}
												}}
												onBlur={() => {
													const labels = assetLabelsInput.split(',').map(l => l.trim()).filter(Boolean);
													if (labels.length) {
														setAssetLabels([...assetLabels, ...labels]);
														setAssetLabelsInput('');
													}
												}}
												placeholder={assetLabels.length === 0 ? "Type and enter a comma to add" : ""}
												className="flex-1 min-w-[200px] bg-transparent text-slate-800 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 outline-none"
											/>
										</div>
									</div>
								</div>

				)}
				{deliveryMethod !== 'video' && (
								<div>
									<label className="block text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-1">
										<span className="inline-flex items-center gap-1">
											Custom ID
											<div className="relative group inline-flex">
												<Info className="h-3 w-3 text-slate-400 dark:text-slate-500 cursor-help" />
												<div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-2 bg-slate-900 dark:bg-slate-700 text-white text-xs rounded-lg shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 pointer-events-none z-10 normal-case w-96 text-center">
													A unique custom ID applied to the YouTube asset within Content ID set by you for internal use and asset identification.
													<div className="absolute top-full left-1/2 -translate-x-1/2 -mt-1 border-4 border-transparent border-t-slate-900 dark:border-t-slate-700"></div>
												</div>
											</div>
										</span>
									</label>
									<input
										type="text"
										value={customId}
										onChange={(e) => setCustomId(e.target.value)}
										className="w-full px-4 py-3 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent"
									/>
								</div>

				)}
				{deliveryMethod !== 'video' && (
				<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
									<div>
										<label className="block text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-1">
											Match Policy <span className="text-red-500">*</span>
										</label>
										<select
											value={matchPolicy}
											onChange={(e) => setMatchPolicy(e.target.value)}
											className="w-full px-4 py-3 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent"
											required
										>
											<option value="Monetize">Monetize</option>
											<option value="Track">Track</option>
											<option value="Block">Block</option>
										</select>
									</div>

									<div>
										<label className="block text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-1">
											Territories <span className="text-red-500">*</span>
										</label>
										<div className="relative territories-dropdown">
											<div
												onClick={() => setTerritoriesDropdownOpen(!territoriesDropdownOpen)}
												className="w-full px-4 py-3 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 rounded-lg cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent min-h-[48px] flex items-center"
											>
												{territories.length === 0 ? (
													<span className="text-slate-400 dark:text-slate-500">Select territories...</span>
												) : territories.includes('Worldwide') ? (
													<span className="text-slate-800 dark:text-slate-200">Worldwide</span>
												) : (
													<span className="text-slate-800 dark:text-slate-200">{territories.length} {territories.length === 1 ? 'territory' : 'territories'} selected</span>
												)}
											</div>
											{territoriesDropdownOpen && (
												<div className="absolute z-10 w-full mt-1 max-h-64 bg-slate-900 border border-slate-700 rounded-lg shadow-lg">
													{territoriesList.length === 0 ? (
														<div className="px-4 py-2 text-slate-500">Loading territories...</div>
													) : (
														<>
															<div className="p-2 border-b border-slate-700">
																<input
																	type="text"
																	value={territorySearch}
																	onChange={(e) => setTerritorySearch(e.target.value)}
																	placeholder="Search territories..."
																	className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
																/>
															</div>
															<div className="max-h-52 overflow-auto p-2">
																<div className="grid grid-cols-2 gap-2">
																	{territoriesList
																		.filter((territory) => 
																			territory.toLowerCase().includes(territorySearch.toLowerCase())
																		)
																		.map((territory) => {
																		const isSelected = territories.includes(territory);
																		return (
																			<div
																				key={territory}
																				onClick={() => {
																					if (territory === 'Worldwide') {
																						// If Worldwide is clicked
																						if (isSelected) {
																							// Deselect all territories
																							setTerritories([]);
																						} else {
																							// Select all territories
																							setTerritories([...territoriesList]);
																						}
																					} else {
																						// Regular territory clicked
																						let newTerritories: string[];
																						if (isSelected) {
																							// Deselecting a territory - remove it and Worldwide
																							newTerritories = territories.filter(code => code !== territory && code !== 'Worldwide');
																						} else {
																							// Selecting a territory
																							newTerritories = [...territories, territory];
																							// Check if all non-Worldwide territories are now selected
																							const nonWorldwideTerritories = territoriesList.filter(t => t !== 'Worldwide');
																							const allSelected = nonWorldwideTerritories.every(t => newTerritories.includes(t));
																							if (allSelected && !newTerritories.includes('Worldwide')) {
																								newTerritories.push('Worldwide');
																							}
																						}
																						setTerritories(newTerritories);
																					}
																				}}
																				className={`px-3 py-2 rounded-lg cursor-pointer transition-all text-sm font-medium ${
																					isSelected
																						? 'bg-blue-600 text-white shadow-md'
																						: 'bg-slate-800 text-slate-300 hover:bg-slate-700'
																				}`}
																			>
																				{territory}
																			</div>
																		);
																	})}
																</div>
															</div>
														</>
													)}
												</div>
											)}
										</div>
									</div>
								</div>
				)}

								<div>
									<label className="block text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-1">
										<span className="inline-flex items-center gap-1">
											Made for Kids?
											<div className="relative group inline-flex">
												<Info className="h-3 w-3 text-slate-400 dark:text-slate-500 cursor-help" />
												<div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-2 bg-slate-900 dark:bg-slate-700 text-white text-xs rounded-lg shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 pointer-events-none z-10 normal-case w-96 text-center">
													Indicate whether or not the video is intentionally directed at a children audience
													<div className="absolute top-full left-1/2 -translate-x-1/2 -mt-1 border-4 border-transparent border-t-slate-900 dark:border-t-slate-700"></div>
												</div>
											</div>
										</span>
									</label>
									<button
										type="button"
										onClick={() => setMadeForKids(!madeForKids)}
										className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-slate-900 ${
											madeForKids ? 'bg-blue-600' : 'bg-slate-700'
										}`}
									>
										<span
											className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
												madeForKids ? 'translate-x-6' : 'translate-x-1'
											}`}
										/>
									</button>
								</div>
							</>
						)}
						
						{/* Music Video specific fields */}
						{deliveryType === 'music' && (
							<>
								<div>
									<label className="block text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-1">
										Song Title <span className="text-red-500">*</span>
									</label>
									<input
										type="text"
										value={songTitle}
										onChange={(e) => setSongTitle(e.target.value)}
										className="w-full px-4 py-3 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent"
										required
									/>
								</div>

								<div>
									<label className="block text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-1">
										Main Artist(s) <span className="text-red-500">*</span>
									</label>
									{mainArtists.map((artist, idx) => (
										<div key={idx} className="flex gap-2 mb-2">
											<input
												type="text"
												value={artist}
												onChange={(e) => {
													const newArtists = [...mainArtists];
													newArtists[idx] = e.target.value;
													setMainArtists(newArtists);
												}}
												className="flex-1 px-4 py-3 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent"
												required
											/>
											{mainArtists.length > 1 && (
												<button
													type="button"
													onClick={() => setMainArtists(mainArtists.filter((_, i) => i !== idx))}
													className="px-4 py-2 text-red-400 hover:bg-red-900/20 rounded-lg transition-colors"
												>
													Remove
												</button>
											)}
										</div>
									))}
									<button
										type="button"
										onClick={() => setMainArtists([...mainArtists, ''])}
										className="text-sm text-blue-400 hover:text-blue-300 transition-colors"
									>
										+ Add Artist
									</button>
								</div>

								<div>
									<label className="block text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-1">
										Featured Artist(s) 
									</label>
									{featuredArtists.map((artist, idx) => (
										<div key={idx} className="flex gap-2 mb-2">
											<input
												type="text"
												value={artist}
												onChange={(e) => {
													const newArtists = [...featuredArtists];
													newArtists[idx] = e.target.value;
													setFeaturedArtists(newArtists);
												}}
												className="flex-1 px-4 py-3 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent"
											/>
											<button
												type="button"
												onClick={() => setFeaturedArtists(featuredArtists.filter((_, i) => i !== idx))}
												className="px-4 py-2 text-red-400 hover:bg-red-900/20 rounded-lg transition-colors"
											>
												Remove
											</button>
										</div>
									))}
									<button
										type="button"
										onClick={() => setFeaturedArtists([...featuredArtists, ''])}
										className="text-sm text-blue-400 hover:text-blue-300 transition-colors"
									>
										+ Add Featured Artist
									</button>
								</div>

				<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
								<div>
									<label className="block text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-1">
										Genre
									</label>
									<select
										value={genre}
										onChange={(e) => setGenre(e.target.value)}
										className="w-full px-4 py-3 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent"
										
									>
										{genresList.map((genreItem) => (
											<option key={genreItem} value={genreItem}>
												{genreItem === '' ? 'Select a genre...' : genreItem}
											</option>
										))}
									</select>
								</div>									<div>
										<label className="block text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-1">
											Subgenre 
										</label>
										<input
											type="text"
											value={subgenre}
											onChange={(e) => setSubgenre(e.target.value)}
											className="w-full px-4 py-3 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent"
										/>
									</div>
								</div>

				<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
									<div>
										<label className="block text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-1">
											Record Label
										</label>
										<input
											type="text"
											value={recordLabel}
											onChange={(e) => setRecordLabel(e.target.value)}
											className="w-full px-4 py-3 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent"
											
										/>
									</div>

									<div>
										<label className="block text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-1">
											<span className="inline-flex items-center gap-1">
												Release Date <span className="text-red-500">*</span>
												<div className="relative group inline-flex">
													<Info className="h-3 w-3 text-slate-400 dark:text-slate-500 cursor-help" />
													<div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-2 bg-slate-900 dark:bg-slate-700 text-white text-xs rounded-lg shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 pointer-events-none z-10 normal-case w-96 text-center">
														This is purely a metadata point for the music video. This date *does not* impact when the song goes live on YouTube. For that, change the <code>Visibility</code> input..
														<div className="absolute top-full left-1/2 -translate-x-1/2 -mt-1 border-4 border-transparent border-t-slate-900 dark:border-t-slate-700"></div>
													</div>
												</div>
											</span>
										</label>
										<input
											type="date"
											value={releaseDate}
											onChange={(e) => setReleaseDate(e.target.value)}
											className="w-full px-4 py-3 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent"
											required
										/>
									</div>
								</div>

				<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
								<div>
									<label className="block text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-1">
										Copyright Year
										{copyrightYearError && (
											<span className="ml-2 text-red-400 text-xs normal-case">{copyrightYearError}</span>
										)}
									</label>
									<input
										type="text"
										value={copyrightYear}
										onChange={(e) => {
											const value = e.target.value;
											if (/^\d{0,4}$/.test(value)) {
												setCopyrightYear(value);
												if (value.length > 0 && value.length < 4) {
													setCopyrightYearError('Must be exactly 4 digits');
												} else if (value.length === 4) {
													setCopyrightYearError('');
												}
											}
										}}
										onBlur={(e) => {
											if (e.target.value.length > 0 && e.target.value.length !== 4) {
												const errorMsg = 'Must be exactly 4 digits';
												e.target.setCustomValidity(errorMsg);
												setCopyrightYearError(errorMsg);
											} else {
												e.target.setCustomValidity('');
												setCopyrightYearError('');
											}
										}}
										onInput={(e) => {
											const input = e.target as HTMLInputElement;
											if (input.value.length === 4) {
												input.setCustomValidity('');
												setCopyrightYearError('');
											}
										}}
										maxLength={4}
										minLength={4}
										pattern="\d{4}"
										className="w-full px-4 py-3 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent"
										
									/>
								</div>									<div>
										<label className="block text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-1">
											Copyright Text
										</label>
										<input
											type="text"
											value={copyrightText}
											onChange={(e) => setCopyrightText(e.target.value)}
											className="w-full px-4 py-3 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent"
											
										/>
									</div>
								</div>

								<div>
									<label className="block text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-1">
										Composers 
									</label>
									<div className="w-full px-4 py-3 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-lg focus-within:ring-2 focus-within:ring-indigo-400 focus-within:border-transparent min-h-[48px]">
										<div className="flex flex-wrap gap-2 items-center">
											{composers.map((composer, idx) => (
												<span
													key={idx}
													className="inline-flex items-center gap-1 px-3 py-1 bg-blue-900/30 text-blue-300 rounded-full text-sm"
												>
													{composer}
													<button
														type="button"
														onClick={() => setComposers(composers.filter((_, i) => i !== idx))}
														className="hover:text-blue-200 transition-colors"
													>
														×
													</button>
												</span>
											))}
											<input
												type="text"
												value={composersInput}
												onChange={(e) => setComposersInput(e.target.value)}
												onKeyDown={(e) => {
													if (e.key === 'Enter' || e.key === ',') {
														e.preventDefault();
														const names = composersInput.split(',').map(n => n.trim()).filter(Boolean);
														if (names.length) {
															setComposers([...composers, ...names]);
															setComposersInput('');
														}
													} else if ((e.key === 'Backspace' || e.key === 'Delete') && composersInput === '' && composers.length > 0) {
														e.preventDefault();
														setComposers(composers.slice(0, -1));
													}
												}}
												onBlur={() => {
													const names = composersInput.split(',').map(n => n.trim()).filter(Boolean);
													if (names.length) {
														setComposers([...composers, ...names]);
														setComposersInput('');
													}
												}}
												placeholder={composers.length === 0 ? "Type and enter a comma to add" : ""}
												className="flex-1 min-w-[200px] bg-transparent text-slate-800 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 outline-none"
											/>
										</div>
									</div>
								</div>

								<div>
									<label className="block text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-1">
										Producers 
									</label>
									<div className="w-full px-4 py-3 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-lg focus-within:ring-2 focus-within:ring-indigo-400 focus-within:border-transparent min-h-[48px]">
										<div className="flex flex-wrap gap-2 items-center">
											{producers.map((producer, idx) => (
												<span
													key={idx}
													className="inline-flex items-center gap-1 px-3 py-1 bg-blue-900/30 text-blue-300 rounded-full text-sm"
												>
													{producer}
													<button
														type="button"
														onClick={() => setProducers(producers.filter((_, i) => i !== idx))}
														className="hover:text-blue-200 transition-colors"
													>
														×
													</button>
												</span>
											))}
											<input
												type="text"
												value={producersInput}
												onChange={(e) => setProducersInput(e.target.value)}
												onKeyDown={(e) => {
													if (e.key === 'Enter' || e.key === ',') {
														e.preventDefault();
														const names = producersInput.split(',').map(n => n.trim()).filter(Boolean);
														if (names.length) {
															setProducers([...producers, ...names]);
															setProducersInput('');
														}
													} else if ((e.key === 'Backspace' || e.key === 'Delete') && producersInput === '' && producers.length > 0) {
														e.preventDefault();
														setProducers(producers.slice(0, -1));
													}
												}}
												onBlur={() => {
													const names = producersInput.split(',').map(n => n.trim()).filter(Boolean);
													if (names.length) {
														setProducers([...producers, ...names]);
														setProducersInput('');
													}
												}}
												placeholder={producers.length === 0 ? "Type and enter a comma to add" : ""}
												className="flex-1 min-w-[200px] bg-transparent text-slate-800 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 outline-none"
											/>
										</div>
									</div>
								</div>

								<div>
									<label className="block text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-1">
										Directors 
									</label>
									<div className="w-full px-4 py-3 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-lg focus-within:ring-2 focus-within:ring-indigo-400 focus-within:border-transparent min-h-[48px]">
										<div className="flex flex-wrap gap-2 items-center">
											{directors.map((director, idx) => (
												<span
													key={idx}
													className="inline-flex items-center gap-1 px-3 py-1 bg-blue-900/30 text-blue-300 rounded-full text-sm"
												>
													{director}
													<button
														type="button"
														onClick={() => setDirectors(directors.filter((_, i) => i !== idx))}
														className="hover:text-blue-200 transition-colors"
													>
														×
													</button>
												</span>
											))}
											<input
												type="text"
												value={directorsInput}
												onChange={(e) => setDirectorsInput(e.target.value)}
												onKeyDown={(e) => {
													if (e.key === 'Enter' || e.key === ',') {
														e.preventDefault();
														const names = directorsInput.split(',').map(n => n.trim()).filter(Boolean);
														if (names.length) {
															setDirectors([...directors, ...names]);
															setDirectorsInput('');
														}
													} else if ((e.key === 'Backspace' || e.key === 'Delete') && directorsInput === '' && directors.length > 0) {
														e.preventDefault();
														setDirectors(directors.slice(0, -1));
													}
												}}
												onBlur={() => {
													const names = directorsInput.split(',').map(n => n.trim()).filter(Boolean);
													if (names.length) {
														setDirectors([...directors, ...names]);
														setDirectorsInput('');
													}
												}}
												placeholder={directors.length === 0 ? "Type and enter a comma to add" : ""}
												className="flex-1 min-w-[200px] bg-transparent text-slate-800 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 outline-none"
											/>
										</div>
									</div>
								</div>

							<div>
								<label className="block text-sm font-medium text-slate-400 dark:text-slate-400 mb-2">
									Parental Warning
								</label>
								<select
									value={parentalWarning}
									onChange={(e) => setParentalWarning(e.target.value)}
									className="w-full px-4 py-3 bg-slate-900 dark:bg-slate-900 border border-slate-700 dark:border-slate-700 text-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
								>
									{parentalWarningsList
										.filter((warning) => warning !== '')
										.sort((a, b) => {
											if (a === 'NotExplicit') return -1;
											if (b === 'NotExplicit') return 1;
											return 0;
										})
										.map((warning) => (
											<option key={warning} value={warning}>
												{warning.replace(/([A-Z])/g, ' $1').trim()}
											</option>
										))}
								</select>
							</div>


					<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
						<div>
										<label className="block text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-1">
											<span className="inline-flex items-center gap-1">
												Video ISRC <span className="text-red-500">*</span>
												<div className="relative group inline-flex">
													<Info className="h-3 w-3 text-slate-400 dark:text-slate-500 cursor-help" />
													<div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-2 bg-slate-900 dark:bg-slate-700 text-white text-xs rounded-lg shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 pointer-events-none z-10 normal-case w-96 text-center">
														This is a music video specific ISRC code that is different from the song ISRC code. Make sure this code is unique to the music video.
														<div className="absolute top-full left-1/2 -translate-x-1/2 -mt-1 border-4 border-transparent border-t-slate-900 dark:border-t-slate-700"></div>
													</div>
												</div>
											</span>
											{videoISRCError && (
												<span className="ml-2 text-red-400 text-xs normal-case">{videoISRCError}</span>
											)}
										</label>
										<div className="flex">
											<input
												type="text"
												value={videoISRC}
												onChange={(e) => {
													const value = e.target.value.toUpperCase();
													if (/^[A-Z0-9]{0,12}$/.test(value)) {
														setVideoISRC(value);
														if (value.length > 0 && value.length < 12) {
															setVideoISRCError('Must be exactly 12 characters');
														} else if (value.length === 12) {
															setVideoISRCError('');
														}
													}
												}}
												onBlur={(e) => {
													if (e.target.value.length > 0 && e.target.value.length !== 12) {
														const errorMsg = 'Must be exactly 12 characters';
														e.target.setCustomValidity(errorMsg);
														setVideoISRCError(errorMsg);
													} else {
														e.target.setCustomValidity('');
														setVideoISRCError('');
													}
												}}
												onInput={(e) => {
													const input = e.target as HTMLInputElement;
													if (input.value.length === 12) {
														input.setCustomValidity('');
														setVideoISRCError('');
													}
												}}
												maxLength={12}
												minLength={12}
												pattern="[A-Z0-9]{12}"
												disabled={videoISRCDisabled}
												className="w-full pl-4 pr-2 py-3 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 rounded-l-lg focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent disabled:opacity-50 disabled:cursor-not-allowed"
												required
											/>
										<button
											type="button"
											onClick={() => generateISRC('video')}
											disabled={videoISRCDisabled}
											className="inline-flex items-center justify-center gap-1.5 px-4 py-3 text-sm font-medium text-indigo-600 bg-indigo-50 hover:bg-indigo-100 active:bg-indigo-200 border border-l-0 border-slate-200 dark:border-slate-800 rounded-r-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed dark:text-indigo-300 dark:bg-indigo-900/30 dark:hover:bg-indigo-900/50"
										>
											<Sparkles className="h-3.5 w-3.5" />
											Generate
										</button>
									</div>
								</div>
						<div>
									<label className="block text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-1">
										<span className="inline-flex items-center gap-1">
											Audio ISRC <span className="text-red-500">*</span>
											<div className="relative group inline-flex">
												<Info className="h-3 w-3 text-slate-400 dark:text-slate-500 cursor-help" />
												<div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-2 bg-slate-900 dark:bg-slate-700 text-white text-xs rounded-lg shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 pointer-events-none z-10 normal-case w-96 text-center">
													This is the same ISRC you used to deliver the song that is in the music video. It is the same one you used to deliver the song through your distributor to the platforms.
													<div className="absolute top-full left-1/2 -translate-x-1/2 -mt-1 border-4 border-transparent border-t-slate-900 dark:border-t-slate-700"></div>
												</div>
											</div>
										</span>
										{audioISRCError && (
											<span className="ml-2 text-red-400 text-xs normal-case">{audioISRCError}</span>
										)}
									</label>
									<div className="flex">
										<input
											type="text"
											value={audioISRC}
											onChange={(e) => {
												const value = e.target.value.toUpperCase();
												if (/^[A-Z0-9]{0,12}$/.test(value)) {
													setAudioISRC(value);
													if (value.length > 0 && value.length < 12) {
														setAudioISRCError('Must be exactly 12 characters');
													} else if (value.length === 12) {
														setAudioISRCError('');
													}
												}
											}}
											onBlur={(e) => {
												if (e.target.value.length > 0 && e.target.value.length !== 12) {
													const errorMsg = 'Must be exactly 12 characters';
													e.target.setCustomValidity(errorMsg);
													setAudioISRCError(errorMsg);
												} else {
													e.target.setCustomValidity('');
													setAudioISRCError('');
												}
											}}
											onInput={(e) => {
												const input = e.target as HTMLInputElement;
												if (input.value.length === 12) {
													input.setCustomValidity('');
													setAudioISRCError('');
												}
											}}
											maxLength={12}
											minLength={12}
											pattern="[A-Z0-9]{12}"
											disabled={audioISRCDisabled}
											className="w-full pl-4 pr-2 py-3 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 rounded-l-lg focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent disabled:opacity-50 disabled:cursor-not-allowed"
									required
								/>
								<button
									type="button"
									onClick={() => generateISRC('audio')}
									disabled={audioISRCDisabled}
									className="inline-flex items-center justify-center gap-1.5 px-4 py-3 text-sm font-medium text-indigo-600 bg-indigo-50 hover:bg-indigo-100 active:bg-indigo-200 border border-l-0 border-slate-200 dark:border-slate-800 rounded-r-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed dark:text-indigo-300 dark:bg-indigo-900/30 dark:hover:bg-indigo-900/50"
								>
									<Sparkles className="h-3.5 w-3.5" />
									Generate
								</button>
							</div>
						</div>
							</div>
				<div>
							<label className="block text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-1">
								UPC/EAN
								{upcError && (
									<span className="ml-2 text-red-400 text-xs normal-case">{upcError}</span>
								)}
							</label>
							<input
								type="text"
								value={upc}
								onChange={(e) => {
									const value = e.target.value;
									if (/^\d{0,13}$/.test(value)) {
										setUpc(value);
										if (value.length > 0 && value.length !== 12 && value.length !== 13) {
											setUpcError('Must be exactly 12 or 13 digits');
										} else if (value.length === 12 || value.length === 13) {
											setUpcError('');
										}
									}
								}}
								onBlur={(e) => {
									if (e.target.value.length > 0 && e.target.value.length !== 12 && e.target.value.length !== 13) {
										const errorMsg = 'Must be exactly 12 or 13 digits';
										e.target.setCustomValidity(errorMsg);
										setUpcError(errorMsg);
									} else {
										e.target.setCustomValidity('');
										setUpcError('');
									}
								}}
								onInput={(e) => {
									const input = e.target as HTMLInputElement;
									if (input.value.length === 12 || input.value.length === 13) {
										input.setCustomValidity('');
										setUpcError('');
									}
								}}
								maxLength={13}
								
								className="w-full px-4 py-3 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent"
								required
							/>
						</div>
					</>
			)}
			</div>
		</div>

		)}

				{/* Navigation Buttons */}
				<div className="flex items-center justify-center gap-3 pt-6 mt-8">
					{step > 1 && (
						<button
							onClick={handleBack}
							className="flex items-center gap-2 px-4 py-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
						>
							<ChevronLeft className="w-4 h-4" />
							Back
						</button>
					)}

					<button
						onClick={() => navigate('/deliveries')}
						className="flex items-center gap-2 px-4 py-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
					>
						Cancel
					</button>

					{step === 5 && (
						<button
							onClick={handleNext}
							className="inline-flex items-center justify-center gap-1.5 px-6 py-2.5 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
						>
							Deliver
						</button>
					)}
				</div>
			</div>

			{/* Confirmation Dialog */}
			{showConfirm && (
				<div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
					<div className="bg-white dark:bg-slate-800 rounded-lg p-6 max-w-md w-full">
						<h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
							Confirm Delivery
						</h3>
						<p className="text-slate-600 dark:text-slate-400 mb-6">
							Are you ready to submit this delivery? Please double-check all metadata since this will begin the upload and processing.
						</p>
						<div className="flex gap-3">
							<button
								onClick={() => setShowConfirm(false)}
								disabled={isSubmitting}
								className="flex-1 px-4 py-2 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors disabled:opacity-50"
							>
								Cancel
							</button>
							<button
								onClick={handleSubmit}
								disabled={isSubmitting}
								className="flex-1 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
							>
								{isSubmitting ? 'Submitting...' : 'Confirm'}
							</button>
						</div>
					</div>
				</div>
			)}
		</div>
	);
}
