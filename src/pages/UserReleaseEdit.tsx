import { useParams, useNavigate } from 'react-router-dom';
import { Info, Loader2 } from 'lucide-react';
import { useState, useEffect } from 'react';
import { DateTime } from 'luxon';
import { getVideoRelease, updateVideoRelease, type VideoRelease, type VideoReleasePayload } from '@/api/videoReleases';
import { getCookie } from '@/api/data';
import { getSignedVideoDownload } from '@/api/contentLibrary';
import { getGenres, getTerritories } from '@/api/enums';
import { useToast } from '@/components/Toast';

export default function UserReleaseEdit() {
	const { id } = useParams<{ id: string }>();
	const navigate = useNavigate();
	const { showToast, ToastComponent } = useToast();

	// Scroll to top on mount
	useEffect(() => {
		window.scrollTo(0, 0);
	}, []);
	
	const [loading, setLoading] = useState(true);
	const [release, setRelease] = useState<VideoRelease | null>(null);
	const [error, setError] = useState<string | null>(null);
	
	// Check if this is a non-musical work video
	const isNonMusicalWork = release?.delivery_type === 'ShortFormNonMusicalWorkVideo' || release?.delivery_type === 'LongFormNonMusicalWorkVideo';
	
	// Check if this is a musical work video
	const isMusicalWork = release?.delivery_type === 'ShortFormMusicalWorkVideo' || release?.delivery_type === 'LongFormMusicalWorkVideo';
	
	// Check if delivery method includes video delivery (show Description, Thumbnail, Visibility)
	const isVideoDelivery = release?.delivery_method === 'video' || release?.delivery_method === 'combined';
	
	// Check if delivery method includes Content ID delivery (show Custom ID, Match Policy, etc.)
	const isContentIDDelivery = release?.delivery_method === 'contentid' || release?.delivery_method === 'combined';

	// Form state
	const [videoTitle, setVideoTitle] = useState('');
	const [description, setDescription] = useState('');
	const [visibility, setVisibility] = useState('unlisted');
	const [scheduledDate, setScheduledDate] = useState('');
	const [scheduledTime, setScheduledTime] = useState('');
	const [scheduledTimezone, setScheduledTimezone] = useState(DateTime.local().zoneName);
	const [keywords, setKeywords] = useState<string[]>([]);
	const [keywordsInput, setKeywordsInput] = useState('');
	const [customId, setCustomId] = useState('');
	const [showCustomId, setShowCustomId] = useState(false);
	const [matchPolicy, setMatchPolicy] = useState('Monetize');
	const [territories, setTerritories] = useState<string[]>([]);
	const [madeForKids, setMadeForKids] = useState(false);
	const [songTitle, setSongTitle] = useState('');
	const [mainArtists, setMainArtists] = useState<string[]>(['']);
	const [featuredArtists, setFeaturedArtists] = useState<string[]>([]);
	const [genre, setGenre] = useState('');
	const [subgenre, setSubgenre] = useState('');
	const [recordLabel, setRecordLabel] = useState('');
	const [releaseDate, setReleaseDate] = useState('');
	const [copyrightYear, setCopyrightYear] = useState('');
	const [copyrightText, setCopyrightText] = useState('');
	const [composers, setComposers] = useState<string[]>([]);
	const [composersInput, setComposersInput] = useState('');
	const [producers, setProducers] = useState<string[]>([]);
	const [producersInput, setProducersInput] = useState('');
	const [directors, setDirectors] = useState<string[]>([]);
	const [directorsInput, setDirectorsInput] = useState('');
	const [parentalWarning, setParentalWarning] = useState('NotExplicit');
	const [upc, setUpc] = useState('');
	const [upcError, setUpcError] = useState('');
	const [copyrightYearError, setCopyrightYearError] = useState('');
	const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
	const [thumbnailObjectName, setThumbnailObjectName] = useState<string>('');
	const [thumbnailPreviewUrl, setThumbnailPreviewUrl] = useState<string>('');
	const [thumbnailUploading, setThumbnailUploading] = useState(false);
	const [thumbnailError, setThumbnailError] = useState('');
	const [genresList, setGenresList] = useState<any[]>([]);
	const [territoriesList, setTerritoriesList] = useState<string[]>([]);
	const [territoriesDropdownOpen, setTerritoriesDropdownOpen] = useState(false);
	const [territorySearch, setTerritorySearch] = useState('');
	const [showConfirm, setShowConfirm] = useState(false);
	const [isSubmitting, setIsSubmitting] = useState(false);

	// ISRC Generation functions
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
	};

	// Fetch release data on mount
	useEffect(() => {
		if (!id) return;
		
		const fetchRelease = async () => {
			setLoading(true);
			setError(null);
			
			const result = await getVideoRelease(id);
			
			if (result.ok && result.data) {
				const data = result.data;
				setRelease(data);
				
				// Prefill form fields
				setVideoTitle(data.video_title || '');
				setDescription(data.description || '');
				setVisibility(data.visibility || 'unlisted');
				setKeywords(data.keywords || []);
				setCustomId(data.custom_id || '');
				setShowCustomId(!!data.custom_id);
				setMatchPolicy(data.match_policy || 'Monetize');
				setTerritories(data.territories || []);
				setMadeForKids(data.made_for_kids || false);
				setSongTitle(data.song_title || '');
				setMainArtists(data.artist && data.artist.length > 0 ? data.artist : ['']);
				setFeaturedArtists(data.featured_artist || []);
				setGenre(data.genre || '');
				setSubgenre(data.subgenre || '');
				setRecordLabel(data.label || '');
				setReleaseDate(data.release_date || '');
				setCopyrightYear(data.copyright_year || '');
				setCopyrightText(data.copyright_text || '');
				setComposers(data.composers || []);
				setProducers(data.producers || []);
				setDirectors(data.directors || []);
				setParentalWarning(data.explicit || 'NotExplicit');
				setUpc(data.upc || '');
				
				// Load existing thumbnail if it exists
				if (data.thumbnail) {
					setThumbnailObjectName(data.thumbnail);
					// Get signed preview URL for existing thumbnail
					try {
						const previewRes = await getSignedVideoDownload(data.thumbnail);
						if (previewRes.ok && previewRes.data?.signedURL) {
							setThumbnailPreviewUrl(previewRes.data.signedURL);
						}
					} catch (e) {
						console.error('Error loading thumbnail preview:', e);
					}
				}
				
				// Parse schedule_time if it exists
				if (data.schedule_time) {
					try {
						const scheduleDate = new Date(data.schedule_time);
						const date = scheduleDate.toISOString().split('T')[0];
						const time = scheduleDate.toTimeString().slice(0, 5);
						setScheduledDate(date);
						setScheduledTime(time);
						// Note: timezone extraction would need additional logic based on API response
					} catch (e) {
						console.error('Error parsing schedule_time:', e);
					}
				}
			} else {
				setError('Failed to load release data');
			}
			
			setLoading(false);
		};
		
		fetchRelease();
	}, [id]);

	// Load genres on mount
	useEffect(() => {
		if (genresList.length === 0 && !isNonMusicalWork) {
			getGenres().then(res => {
				if (res.ok && res.data) {
					setGenresList(res.data);
				}
			});
		}
	}, [genresList.length, isNonMusicalWork]);

	// Load territories if needed
	useEffect(() => {
		if (isContentIDDelivery && territoriesList.length === 0) {
			getTerritories().then(res => {
				if (res.ok && res.data) {
					setTerritoriesList(res.data);
				}
			});
		}
	}, [isContentIDDelivery, territoriesList.length]);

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

	// Ensure all territories are selected if "Worldwide" is present
	useEffect(() => {
		if (territories.includes('Worldwide') && territoriesList.length > 0 && territories.length !== territoriesList.length) {
			setTerritories([...territoriesList]);
		}
	}, [territories, territoriesList]);

	// Handle form submission
	const handleSubmit = async () => {
		if (!id) return;
		
		setShowConfirm(false);
		setIsSubmitting(true);

		try {
			const payload: VideoReleasePayload = {
				video_file: release?.video_file || null,
				delivery_type: release?.delivery_type || null,
				delivery_method: release?.delivery_method || null,
				channel: release?.channel || null,
				organization: release?.organization || null,
				video_title: videoTitle,
				description: description || undefined,
				thumbnail: thumbnailObjectName || undefined,
				visibility: visibility.toLowerCase(),
			};

			// Add schedule_time if scheduled
			if (visibility.toLowerCase() === 'scheduled' && scheduledDate && scheduledTime && scheduledTimezone) {
				const dateTimeString = `${scheduledDate}T${scheduledTime}:00`;
				const dt = DateTime.fromISO(dateTimeString, { zone: scheduledTimezone });
				if (dt.isValid) {
					payload.schedule_time = dt.toISO();
				}
			}

			// Add keywords if present
			if (keywords.length > 0) {
				payload.keywords = keywords;
			}

			// Add Content ID specific fields
			if (isContentIDDelivery) {
				payload.match_policy = matchPolicy;
				payload.custom_id = customId;
				payload.territories = territories.length > 0 ? (territories.includes('Worldwide') ? ['Worldwide'] : territories) : undefined;
				payload.made_for_kids = madeForKids;
			}

			// Add musical work specific fields
			if (isMusicalWork) {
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
				if (upc && upc.trim() && !upcError) {
					payload.upc = upc;
				}
			}

			const res = await updateVideoRelease(id, payload);
			if (res.ok) {
				showToast('Delivery updated successfully', 'success');
				navigate('/deliveries');
			} else {
				showToast('Failed to update delivery', 'error');
			}
		} catch (error) {
			console.error('Error updating delivery:', error);
			showToast('An error occurred', 'error');
		} finally {
			setIsSubmitting(false);
		}
	};

	if (loading) {
		return (
			<div className="w-full mx-auto p-8 bg-black min-h-screen text-zinc-300 font-sans">
				<div className="flex flex-col items-center justify-center py-12">
					<Loader2 className="h-8 w-8 animate-spin text-orange-600 mb-4" />
					<p className="text-zinc-600 dark:text-zinc-400">Loading release data...</p>
				</div>
			</div>
		);
	}

	if (error || !release) {
		return (
			<div className="w-full mx-auto p-8 bg-black min-h-screen text-zinc-300 font-sans">
				<div className="text-center py-12">
					<p className="text-red-600 dark:text-red-400">{error || 'Release not found'}</p>
				</div>
			</div>
		);
	}

	return (
		<>
		<div className="w-full mx-auto p-8 bg-black min-h-screen text-zinc-300 font-sans selection:bg-orange-900 selection:text-white">
			{/* Header - Styled like Wizard Step 5 */}
			<div className="flex flex-col gap-8 items-start">
				<div className="w-full">
					<div className="mb-4">
						<p className="text-[10px] font-bold text-orange-600 uppercase tracking-widest mb-4">
							EDIT RELEASE
						</p>
						<h2 className="text-3xl font-bold text-white uppercase tracking-tight mb-4">
							{isMusicalWork ? 'Music Video Details' : 'Video Details'}
						</h2>
						<div className="max-w-2xl space-y-1">
							<p className="text-sm font-medium text-zinc-400">
								Update the metadata for your delivery
							</p>
						</div>
					</div>
				</div>

				<div className="w-full max-w-4xl space-y-6">
					{/* Video Title */}
					<div>
						<label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
							Video Title <span className="text-red-500">*</span>
						</label>
						<input
							type="text"
							value={videoTitle}
							onChange={(e) => setVideoTitle(e.target.value)}
							maxLength={100}
							className="w-full bg-transparent border-b border-zinc-800 py-2 text-sm text-white placeholder-zinc-700 focus:outline-none focus:border-white transition-colors font-medium tracking-wide"
							required
						/>
					</div>

					{/* Description */}
					<div>
						<label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
							Description 
						</label>
						<textarea
							rows={4}
							value={description}
							onChange={(e) => setDescription(e.target.value)}
							className="w-full bg-transparent border-b border-zinc-800 py-2 text-sm text-white placeholder-zinc-700 focus:outline-none focus:border-white transition-colors font-medium tracking-wide resize-none"
						/>
					</div>

					{/* Thumbnail */}
					{isVideoDelivery && (
					<div>
						<label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
							Thumbnail
							{thumbnailError && (
								<span className="ml-2 text-red-400 text-xs normal-case">{thumbnailError}</span>
							)}
						</label>
						<div className="flex items-start gap-4">
							<div className="flex-1">
								<div className="flex items-center gap-2">
									<label className="inline-block px-4 py-2 bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-sm text-[10px] font-bold uppercase tracking-widest cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors">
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
											className="px-4 py-2 bg-red-900/40 text-red-400 hover:bg-red-900/60 border border-red-900/50 text-[10px] font-bold uppercase tracking-widest rounded-sm transition-colors"
										>
											Remove
										</button>
									)}
								</div>
								{thumbnailUploading && (
									<span className="text-xs uppercase tracking-wide font-bold text-blue-400 mt-2 block">Uploading...</span>
								)}
								{thumbnailFile && !thumbnailUploading && (
									<span className="text-xs uppercase tracking-wide font-bold text-green-400 mt-2 block">✓ {thumbnailFile.name}</span>
								)}
							</div>
							{thumbnailPreviewUrl && (
								<div className="flex-shrink-0">
									<img
										src={thumbnailPreviewUrl}
										alt="Thumbnail preview"
										className="w-32 h-18 object-cover rounded-sm border border-zinc-800"
									/>
								</div>
							)}
						</div>
					</div>
					)}

					{/* Visibility */}
					{isVideoDelivery && (
					<div>
						<label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
							<span className="inline-flex items-center gap-1">
								Visibility <span className="text-red-500">*</span>
								<div className="relative group inline-flex">
									<Info className="h-3 w-3 text-zinc-500 cursor-help" />
									<div className="absolute left-full top-1/2 -translate-y-1/2 ml-2 px-3 py-2 bg-black border border-zinc-800 text-white text-xs rounded-sm shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 pointer-events-none z-10 normal-case w-96 text-center">
										Impacts the actual release of the video on YouTube. You can either keep the video unlisted, make it public for it to go live immediately, or schedule it for some time in the future.
										<div className="absolute right-full top-1/2 -translate-y-1/2 -mr-1 border-4 border-transparent border-r-zinc-800"></div>
									</div>
								</div>
							</span>
						</label>
						<select
							value={visibility}
							onChange={(e) => setVisibility(e.target.value)}
							className="w-full bg-transparent border-b border-zinc-800 py-2 text-sm text-white placeholder-zinc-700 focus:outline-none focus:border-white transition-colors font-medium tracking-wide"
							required
						>
							<option value="unlisted">Unlisted</option>
							<option value="public">Public</option>
							<option value="scheduled">Scheduled</option>
						</select>
					</div>
					)}

					{/* Scheduled Date/Time/Timezone */}
					{visibility.toLowerCase() === 'scheduled' && (
					<div className="grid grid-cols-1 md:grid-cols-3 gap-4">
						<div>
							<label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
								Scheduled Date <span className="text-red-500">*</span>
							</label>
							<input
								type="date"
								value={scheduledDate}
								onChange={(e) => setScheduledDate(e.target.value)}
								className="w-full bg-transparent border-b border-zinc-800 py-2 text-sm text-white placeholder-zinc-700 focus:outline-none focus:border-white transition-colors font-medium tracking-wide"
								required
							/>
						</div>

						<div>
							<label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
								Scheduled Time <span className="text-red-500">*</span>
							</label>
							<input
								type="time"
								value={scheduledTime}
								onChange={(e) => setScheduledTime(e.target.value)}
								className="w-full bg-transparent border-b border-zinc-800 py-2 text-sm text-white placeholder-zinc-700 focus:outline-none focus:border-white transition-colors font-medium tracking-wide"
								required
							/>
						</div>

						<div>
							<label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
								Timezone <span className="text-red-500">*</span>
							</label>
							<select
								value={scheduledTimezone}
								onChange={(e) => setScheduledTimezone(e.target.value)}
								className="w-full bg-transparent border-b border-zinc-800 py-2 text-sm text-white placeholder-zinc-700 focus:outline-none focus:border-white transition-colors font-medium tracking-wide"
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

					{/* Keywords */}
					{isVideoDelivery && (
					<div>
						<label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
							Keywords 
						</label>
						<div className="w-full bg-transparent border-b border-zinc-800 py-2 min-h-[48px] focus-within:border-white transition-colors">
							<div className="flex flex-wrap gap-2 items-center">
								{keywords.map((keyword, idx) => (
									<span
										key={idx}
										className="inline-flex items-center gap-1 px-2 py-0.5 bg-zinc-800 text-zinc-300 text-xs font-bold tracking-wider rounded-sm"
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
									disabled={keywords.length >= 20}
									onKeyDown={(e) => {
										if (e.key === 'Enter' || e.key === ',') {
											e.preventDefault();
											const kws = keywordsInput.split(',').map(k => k.trim()).filter(Boolean);
											if (kws.length) {
												if (keywords.length + kws.length > 20) {
													showToast('Maximum 20 keywords allowed', 'error');
													return;
												}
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
											if (keywords.length + kws.length > 20) {
												showToast('Maximum 20 keywords allowed', 'error');
												return;
											}
											setKeywords([...keywords, ...kws]);
											setKeywordsInput('');
										}
									}}
									placeholder={keywords.length >= 20 ? "Maximum keywords reached" : (keywords.length === 0 ? "Type and enter a comma to add" : "")}
									className={`flex-1 min-w-[200px] bg-transparent text-sm text-white placeholder-zinc-700 outline-none font-medium tracking-wide ${keywords.length >= 20 ? 'cursor-not-allowed opacity-50' : ''}`}
								/>
							</div>
						</div>
					</div>
					)}

					{/* Custom ID */}
					{isContentIDDelivery && (
					<div>
						{!showCustomId ? (
							<div className="flex items-center gap-2">
								<button
									type="button"
									onClick={() => setShowCustomId(true)}
									className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 hover:text-white transition-colors py-2"
								>
									+ Add Custom ID
								</button>
								<div className="relative group inline-flex block text-[10px] font-bold uppercase tracking-widest text-zinc-500">
									<Info className="h-3 w-3 text-zinc-500 cursor-help" />
									<div className="absolute left-full top-1/2 -translate-y-1/2 ml-2 px-3 py-2 bg-black border border-zinc-800 text-white text-xs rounded-sm shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 pointer-events-none z-10 normal-case w-96 text-center">
										A unique custom ID applied to the YouTube asset within Content ID set by you for internal use and asset identification. In the vast majority of cases, you won't need to set this.
										<div className="absolute right-full top-1/2 -translate-y-1/2 -mr-1 border-4 border-transparent border-r-zinc-800"></div>
									</div>
								</div>
							</div>
						) : (
							<>
								<div className="flex justify-between items-center mb-2">
									<label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500">
										<span className="inline-flex items-center gap-1">
											Custom ID
											<div className="relative group inline-flex">
												<Info className="h-3 w-3 text-zinc-500 cursor-help" />
												<div className="absolute left-full top-1/2 -translate-y-1/2 ml-2 px-3 py-2 bg-black border border-zinc-800 text-white text-xs rounded-sm shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 pointer-events-none z-10 normal-case w-96 text-center">
													A unique custom ID applied to the YouTube asset within Content ID set by you for internal use and asset identification. In the vast majority of cases, you won't need to set this.
													<div className="absolute right-full top-1/2 -translate-y-1/2 -mr-1 border-4 border-transparent border-r-zinc-800"></div>
												</div>
											</div>
										</span>
									</label>
									<button
										type="button"
										onClick={() => {
											setCustomId('');
											setShowCustomId(false);
										}}
										className="text-[10px] font-bold uppercase tracking-widest text-red-500 hover:text-red-400 transition-colors"
									>
										Remove
									</button>
								</div>
								<input
									type="text"
									value={customId}
									onChange={(e) => setCustomId(e.target.value)}
									maxLength={30}
									className="w-full bg-transparent border-b border-zinc-800 py-2 text-sm text-white placeholder-zinc-700 focus:outline-none focus:border-white transition-colors font-medium tracking-wide"
								/>
							</>
						)}
					</div>
					)}

					{/* Match Policy and Territories */}
					{isContentIDDelivery && (
					<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
						<div>
							<label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
								Match Policy <span className="text-red-500">*</span>
							</label>
							<select
								value={matchPolicy}
								onChange={(e) => setMatchPolicy(e.target.value)}
								className="w-full bg-transparent border-b border-zinc-800 py-2 text-sm text-white placeholder-zinc-700 focus:outline-none focus:border-white transition-colors font-medium tracking-wide appearance-none"
								required
							>
								<option value="Monetize">Monetize</option>
								<option value="Track">Track</option>
								<option value="Block">Block</option>
							</select>
						</div>

						<div>
							<label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
								Territories <span className="text-red-500">*</span>
							</label>
							<div className="relative territories-dropdown">
								<div
									onClick={() => setTerritoriesDropdownOpen(!territoriesDropdownOpen)}
									className="w-full bg-transparent border-b border-zinc-800 py-2 text-sm text-white placeholder-zinc-700 focus:outline-none focus:border-white transition-colors font-medium tracking-wide cursor-pointer flex items-center"
								>
									{territories.length === 0 ? (
										<span className="text-zinc-700">Select territories...</span>
									) : territories.includes('Worldwide') ? (
										<span className="text-white">Worldwide</span>
									) : (
										<span className="text-white">{territories.length} {territories.length === 1 ? 'territory' : 'territories'} selected</span>
									)}
								</div>
								{territoriesDropdownOpen && (
									<div className="absolute z-10 w-full mt-1 max-h-64 bg-black border border-zinc-800 rounded-sm shadow-lg">
										{territoriesList.length === 0 ? (
											<div className="px-4 py-2 text-zinc-500">Loading territories...</div>
										) : (
											<>
												<div className="p-2 border-b border-zinc-800">
													<input
														type="text"
														value={territorySearch}
														onChange={(e) => setTerritorySearch(e.target.value)}
														placeholder="Search territories..."
														className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-orange-600 text-sm"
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
																	className={`px-3 py-2 rounded-sm cursor-pointer transition-all text-sm font-medium ${
																		isSelected
																			? 'bg-orange-600 text-white shadow-md'
																			: 'bg-zinc-900 text-zinc-400 hover:bg-zinc-800 hover:text-white'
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

					{/* Made for Kids */}
					{isVideoDelivery && (
					<div>
						<label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
							<span className="inline-flex items-center gap-1">
								Made for Kids?
								<div className="relative group inline-flex">
									<Info className="h-3 w-3 text-zinc-500 cursor-help" />
									<div className="absolute left-full top-1/2 -translate-y-1/2 ml-2 px-3 py-2 bg-black border border-zinc-800 text-white text-xs rounded-sm shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 pointer-events-none z-10 normal-case w-96 text-center">
										Indicate whether or not the video is intentionally directed at a children audience. Videos marked as "Made for Kids" use contextual ads rather than personalized ones to protect children's privacy, which often results in significantly lower revenue. Choosing "Not Made for Kids" simply means your primary audience is not children—it doesn't imply your content is inappropriate, but rather that it is intended for a general or mature audience.
										<div className="absolute right-full top-1/2 -translate-y-1/2 -mr-1 border-4 border-transparent border-r-zinc-800"></div>
									</div>
								</div>
							</span>
						</label>
						<button
							type="button"
							onClick={() => setMadeForKids(!madeForKids)}
							className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-1 focus:ring-orange-600 focus:ring-offset-2 focus:ring-offset-black ${
								madeForKids ? 'bg-orange-600' : 'bg-zinc-800'
							}`}
						>
							<span
								className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
									madeForKids ? 'translate-x-6' : 'translate-x-1'
								}`}
							/>
						</button>
					</div>
					)}

					{/* Song Title */}
					{isMusicalWork && (
					<div>
						<label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
							Song Title <span className="text-red-500">*</span>
						</label>
						<input
							type="text"
							value={songTitle}
							onChange={(e) => setSongTitle(e.target.value)}
							maxLength={100}
							className="w-full bg-transparent border-b border-zinc-800 py-2 text-sm text-white placeholder-zinc-700 focus:outline-none focus:border-white transition-colors font-medium tracking-wide"
							required
						/>
					</div>
					)}

					{/* Main Artists */}
					{isMusicalWork && (
					<div>
						<label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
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
									maxLength={100}
									className="flex-1 bg-transparent border-b border-zinc-800 py-2 text-sm text-white placeholder-zinc-700 focus:outline-none focus:border-white transition-colors font-medium tracking-wide"
									required
								/>
								{mainArtists.length > 1 && (
									<button
										type="button"
										onClick={() => setMainArtists(mainArtists.filter((_, i) => i !== idx))}
										className="px-4 py-2 text-red-400 hover:bg-red-900/20 rounded-sm text-[10px] font-bold uppercase tracking-widest transition-colors"
									>
										Remove
									</button>
								)}
							</div>
						))}
						<button
							type="button"
							onClick={() => setMainArtists([...mainArtists, ''])}
							className="text-[10px] font-bold uppercase tracking-widest text-zinc-400 hover:text-white transition-colors py-2"
						>
							+ Add Artist
						</button>
					</div>
					)}

					{/* Featured Artists */}
					{isMusicalWork && (
					<div>
						<label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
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
									maxLength={100}
									className="flex-1 bg-transparent border-b border-zinc-800 py-2 text-sm text-white placeholder-zinc-700 focus:outline-none focus:border-white transition-colors font-medium tracking-wide"
								/>
								<button
									type="button"
									onClick={() => setFeaturedArtists(featuredArtists.filter((_, i) => i !== idx))}
									className="px-4 py-2 text-red-400 hover:bg-red-900/20 rounded-sm text-[10px] font-bold uppercase tracking-widest transition-colors"
								>
									Remove
								</button>
							</div>
						))}
						<button
							type="button"
							onClick={() => setFeaturedArtists([...featuredArtists, ''])}
							className="text-[10px] font-bold uppercase tracking-widest text-zinc-400 hover:text-white transition-colors py-2"
						>
							+ Add Featured Artist
						</button>
					</div>
					)}

					{/* Genre and Subgenre */}
					{isMusicalWork && (
					<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
						<div>
							<label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
								Genre
							</label>
							<select
								value={genre}
								onChange={(e) => setGenre(e.target.value)}
								className="w-full bg-transparent border-b border-zinc-800 py-2 text-sm text-white placeholder-zinc-700 focus:outline-none focus:border-white transition-colors font-medium tracking-wide"
							>
								{genresList.map((genreItem) => (
									<option key={genreItem} value={genreItem}>
										{genreItem === '' ? 'Select a genre...' : genreItem}
									</option>
								))}
							</select>
						</div>
						<div>
							<label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
								Subgenre 
							</label>
							<input
								type="text"
								value={subgenre}
								onChange={(e) => setSubgenre(e.target.value)}
								maxLength={50}
								className="w-full bg-transparent border-b border-zinc-800 py-2 text-sm text-white placeholder-zinc-700 focus:outline-none focus:border-white transition-colors font-medium tracking-wide"
							/>
						</div>
					</div>
					)}

					{/* Record Label and Release Date */}
					{isMusicalWork && (
					<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
						<div>
							<label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
								Record Label
							</label>
							<input
								type="text"
								value={recordLabel}
								onChange={(e) => setRecordLabel(e.target.value)}
								maxLength={100}
								className="w-full bg-transparent border-b border-zinc-800 py-2 text-sm text-white placeholder-zinc-700 focus:outline-none focus:border-white transition-colors font-medium tracking-wide"
							/>
						</div>

						<div>
							<label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
								<span className="inline-flex items-center gap-1">
									Release Date <span className="text-red-500">*</span>
									<div className="relative group inline-flex">
										<Info className="h-3 w-3 text-zinc-500 cursor-help" />
										<div className="absolute left-full top-1/2 -translate-y-1/2 ml-2 px-3 py-2 bg-black border border-zinc-800 text-white text-xs rounded-sm shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 pointer-events-none z-10 normal-case w-96 text-center">
											This is purely a metadata point for the music video. This date *does not* impact when the song goes live on YouTube. For that, change the <code>Visibility</code> input..
											<div className="absolute right-full top-1/2 -translate-y-1/2 -mr-1 border-4 border-transparent border-r-zinc-800"></div>
										</div>
									</div>
								</span>
							</label>
							<input
								type="date"
								value={releaseDate}
								onChange={(e) => setReleaseDate(e.target.value)}
								className="w-full bg-transparent border-b border-zinc-800 py-2 text-sm text-white placeholder-zinc-700 focus:outline-none focus:border-white transition-colors font-medium tracking-wide"
								required
							/>
						</div>
					</div>
					)}

					{/* Copyright Year and Text */}
					{isMusicalWork && (
					<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
						<div>
							<label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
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
								className="w-full bg-transparent border-b border-zinc-800 py-2 text-sm text-white placeholder-zinc-700 focus:outline-none focus:border-white transition-colors font-medium tracking-wide"
							/>
						</div>
						<div>
							<label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
								Copyright Text
							</label>
							<input
								type="text"
								value={copyrightText}
								onChange={(e) => setCopyrightText(e.target.value)}
								maxLength={200}
								className="w-full bg-transparent border-b border-zinc-800 py-2 text-sm text-white placeholder-zinc-700 focus:outline-none focus:border-white transition-colors font-medium tracking-wide"
							/>
						</div>
					</div>
					)}

					{/* Composers */}
					{isMusicalWork && (
					<div>
						<label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
							Composers 
						</label>
						<div className="w-full bg-transparent border-b border-zinc-800 py-2 min-h-[48px] focus-within:border-white transition-colors">
							<div className="flex flex-wrap gap-2 items-center">
								{composers.map((composer, idx) => (
									<span
										key={idx}
										className="inline-flex items-center gap-1 px-2 py-0.5 bg-zinc-800 text-zinc-300 text-xs font-bold tracking-wider rounded-sm"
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
									maxLength={100}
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
									className="flex-1 min-w-[200px] bg-transparent text-sm text-white placeholder-zinc-700 outline-none font-medium tracking-wide"
								/>
							</div>
						</div>
					</div>
					)}

					{/* Producers */}
					{isMusicalWork && (
					<div>
						<label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
							Producers 
						</label>
						<div className="w-full bg-transparent border-b border-zinc-800 py-2 min-h-[48px] focus-within:border-white transition-colors">
							<div className="flex flex-wrap gap-2 items-center">
								{producers.map((producer, idx) => (
									<span
										key={idx}
										className="inline-flex items-center gap-1 px-2 py-0.5 bg-zinc-800 text-zinc-300 text-xs font-bold tracking-wider rounded-sm"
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
									maxLength={100}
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
									className="flex-1 min-w-[200px] bg-transparent text-sm text-white placeholder-zinc-700 outline-none font-medium tracking-wide"
								/>
							</div>
						</div>
					</div>
					)}

					{/* Directors */}
					{isMusicalWork && (
					<div>
						<label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
							Directors 
						</label>
						<div className="w-full bg-transparent border-b border-zinc-800 py-2 min-h-[48px] focus-within:border-white transition-colors">
							<div className="flex flex-wrap gap-2 items-center">
								{directors.map((director, idx) => (
									<span
										key={idx}
										className="inline-flex items-center gap-1 px-2 py-0.5 bg-zinc-800 text-zinc-300 text-xs font-bold tracking-wider rounded-sm"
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
									maxLength={100}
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
									className="flex-1 min-w-[200px] bg-transparent text-sm text-white placeholder-zinc-700 outline-none font-medium tracking-wide"
								/>
							</div>
						</div>
					</div>
					)}

					{/* Parental Warning */}
					{isMusicalWork && (
					<div>
						<label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
							Parental Warning
						</label>
						<select
							value={parentalWarning}
							onChange={(e) => setParentalWarning(e.target.value)}
							className="w-full bg-transparent border-b border-zinc-800 py-2 text-sm text-white placeholder-zinc-700 focus:outline-none focus:border-white transition-colors font-medium tracking-wide"
						>
							<option value="NotExplicit">Not Explicit</option>
						</select>
					</div>
					)}

					{/* UPC/EAN */}
					{isMusicalWork && (
					<div>
						<label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">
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
							className="w-full bg-transparent border-b border-zinc-800 py-2 text-sm text-white placeholder-zinc-700 focus:outline-none focus:border-white transition-colors font-medium tracking-wide"
							required
						/>
					</div>
					)}

				</div>
			</div>
					{/* Action Buttons */}
					<div className="flex items-center justify-center gap-3 pt-6 mt-8">
						<button
							onClick={() => navigate('/deliveries')}
							className="flex items-center gap-2 px-6 py-3 border border-zinc-800 bg-black hover:bg-zinc-900 text-zinc-400 hover:text-white text-[10px] font-bold uppercase tracking-widest rounded-sm transition-colors"
						>
							Cancel
						</button>

						<button
							onClick={() => {
								// Check for missing required fields
								const missingFields: string[] = [];
								
								// Video Title is always required
								if (!videoTitle.trim()) missingFields.push('Video Title');
								
								// Visibility is required for video delivery
								if (isVideoDelivery && !visibility) missingFields.push('Visibility');
								
								// Check scheduled visibility fields
								if (isVideoDelivery && visibility.toLowerCase() === 'scheduled') {
									if (!scheduledDate) missingFields.push('Scheduled Date');
									if (!scheduledTime) missingFields.push('Scheduled Time');
									if (!scheduledTimezone) missingFields.push('Timezone');
								}
								
								// Match Policy and Territories required for Content ID delivery
								if (isContentIDDelivery) {
									if (!matchPolicy) missingFields.push('Match Policy');
									if (territories.length === 0) missingFields.push('Territories');
								}
								
							// Musical work specific required fields
							if (isMusicalWork) {
								if (!songTitle.trim()) missingFields.push('Song Title');
								if (!mainArtists.some(a => a.trim())) missingFields.push('Main Artist(s)');
								if (!releaseDate) missingFields.push('Release Date');
							}								if (missingFields.length > 0) {
									const fieldList = missingFields.join(', ');
									showToast(`Please fill in the following required fields: ${fieldList}`, 'error', 6000);
									return;
								}
								
								// Show confirmation dialog
								setShowConfirm(true);
							}}
							disabled={isSubmitting}
							className="inline-flex items-center justify-center gap-1.5 px-8 py-3 bg-orange-600 hover:bg-orange-500 text-black text-[10px] font-bold uppercase tracking-widest rounded-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
						>
							{isSubmitting ? 'Submitting...' : 'Update'}
						</button>
					</div>
		</div>
		
		{/* Confirmation Dialog */}
		{showConfirm && (
			<div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
				<div className="bg-black border border-zinc-800 rounded-sm p-8 max-w-md w-full shadow-2xl">
					<h3 className="text-xl font-bold uppercase text-white mb-4">
						Confirm Update
					</h3>
					<p className="text-sm font-medium text-zinc-400 mb-8 leading-relaxed">
						Are you ready to update this delivery? Please double-check all metadata before confirming.
					</p>
					<div className="flex gap-3">
						<button
							onClick={() => setShowConfirm(false)}
							disabled={isSubmitting}
							className="flex-1 px-4 py-3 border border-zinc-800 bg-black hover:bg-zinc-900 text-zinc-400 hover:text-white text-[10px] font-bold uppercase tracking-widest rounded-sm transition-colors disabled:opacity-50"
						>
							Cancel
						</button>
						<button
							onClick={handleSubmit}
							disabled={isSubmitting}
							className="flex-1 px-4 py-3 bg-orange-600 hover:bg-orange-500 text-black text-[10px] font-bold uppercase tracking-widest rounded-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
						>
							{isSubmitting ? 'Updating...' : 'Confirm'}
						</button>
					</div>
				</div>
			</div>
		)}
		
		{ToastComponent}
		</>
	);
}
