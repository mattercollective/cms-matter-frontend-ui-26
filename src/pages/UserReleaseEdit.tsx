import { useParams, useNavigate } from 'react-router-dom';
import { Info } from 'lucide-react';
import { useState, useEffect } from 'react';
import { DateTime } from 'luxon';
import { getVideoRelease, updateVideoRelease, type VideoRelease, type VideoReleasePayload } from '@/api/videoReleases';
import { getCookie } from '@/api/data';
import { getSignedVideoDownload } from '@/api/contentLibrary';
import { getGenres } from '@/api/enums';
import { useToast } from '@/components/Toast';

export default function UserReleaseEdit() {
	const { id } = useParams<{ id: string }>();
	const navigate = useNavigate();
	const { showToast, ToastComponent } = useToast();
	
	const [loading, setLoading] = useState(true);
	const [release, setRelease] = useState<VideoRelease | null>(null);
	const [error, setError] = useState<string | null>(null);
	
	// Check if this is a non-musical work video
	const isNonMusicalWork = release?.delivery_type === 'ShortFormNonMusicalWorkVideo' || release?.delivery_type === 'LongFormNonMusicalWorkVideo';
	
	// Check if this is a musical work video
	const isMusicalWork = release?.delivery_type === 'ShortFormMusicalWorkVideo' || release?.delivery_type === 'LongFormMusicalWorkVideo';
	
	// Check if delivery method includes video delivery (show Description, Thumbnail, Visibility)
	const isVideoDelivery = release?.delivery_method === 'video' || release?.delivery_method === 'combined';
	
	// Check if delivery method includes Content ID delivery (show Asset Labels, Custom ID, Match Policy, etc.)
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
	const [assetLabels, setAssetLabels] = useState<string[]>([]);
	const [assetLabelsInput, setAssetLabelsInput] = useState('');
	const [customId, setCustomId] = useState('');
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
				setAssetLabels(data.asset_labels || []);
				setCustomId(data.custom_id || '');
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
				payload.custom_id = customId || undefined;
				payload.territories = territories.length > 0 ? territories : undefined;
				if (assetLabels.length > 0) {
					payload.asset_labels = assetLabels;
				}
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
			<div className="p-6">
				<div className="text-center py-12">
					<p className="text-slate-600 dark:text-slate-400">Loading release data...</p>
				</div>
			</div>
		);
	}

	if (error || !release) {
		return (
			<div className="p-6">
				<div className="text-center py-12">
					<p className="text-red-600 dark:text-red-400">{error || 'Release not found'}</p>
				</div>
			</div>
		);
	}

	return (
		<>
		<div className="p-6">
			<div className="max-w-4xl mx-auto space-y-8 py-12">
				<div className="text-center space-y-4">
					<h2 className="text-xl font-semibold text-slate-800 dark:text-slate-100">
						Edit Delivery
					</h2>
					<div className="max-w-2xl mx-auto">
						<p className="text-sm text-slate-600 dark:text-slate-400">
							Update the metadata for your delivery
						</p>
					</div>
				</div>

				<div className="space-y-6 max-w-4xl mx-auto">
					{/* Video Title */}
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

					{/* Description */}
					{isVideoDelivery && (
					<div>
						<label className="block text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-1">
							Description 
						</label>
						<textarea
							rows={4}
							value={description}
							onChange={(e) => setDescription(e.target.value)}
							className="w-full px-4 py-3 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent resize-none"
						/>
					</div>
					)}

				{/* Thumbnail */}
				{isVideoDelivery && (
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
				</div>
				)}					{/* Visibility */}
					{isVideoDelivery && (
					<div>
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
							<option value="public">Public</option>
							<option value="private">Private</option>
							<option value="unlisted">Unlisted</option>
							<option value="scheduled">Scheduled</option>
						</select>
					</div>
					)}

					{/* Scheduled Date/Time/Timezone (conditional) */}
					{visibility.toLowerCase() === 'scheduled' && (
					<div className="grid grid-cols-1 md:grid-cols-3 gap-4">
						<div>
							<label className="block text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-1">
								Scheduled Date <span className="text-red-500">*</span>
							</label>
						<input
							type="date"
							value={scheduledDate}
							onChange={(e) => setScheduledDate(e.target.value)}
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
							onChange={(e) => setScheduledTime(e.target.value)}
							className="w-full px-4 py-3 bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent"
							required
						/>
					</div>						<div>
							<label className="block text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-1">
								Timezone <span className="text-red-500">*</span>
							</label>
							<select
								value={scheduledTimezone}
								onChange={(e) => setScheduledTimezone(e.target.value)}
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

					{/* Keywords */}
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

					{/* Asset Labels */}
					{isContentIDDelivery && (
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

					{/* Custom ID */}
					{isContentIDDelivery && (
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

					{/* Match Policy and Territories */}
					{isContentIDDelivery && (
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
							</div>
						</div>
					</div>
					)}

					{/* Made for Kids */}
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

					{/* Song Title */}
					{!isNonMusicalWork && (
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
					)}

					{/* Main Artists */}
					{!isNonMusicalWork && (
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
					)}

					{/* Featured Artists */}
					{!isNonMusicalWork && (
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
					)}

					{/* Genre and Subgenre */}
					{!isNonMusicalWork && (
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
						</div>
						<div>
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
					)}

					{/* Record Label and Release Date */}
					{!isNonMusicalWork && (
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
					)}

					{/* Copyright Year and Text */}
					{!isNonMusicalWork && (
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
						</div>
						<div>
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
					)}

					{/* Composers */}
					{!isNonMusicalWork && (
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
					)}

					{/* Producers */}
					{!isNonMusicalWork && (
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
					)}

					{/* Directors */}
					{!isNonMusicalWork && (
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
					)}

					{/* Parental Warning */}
					{!isNonMusicalWork && (
					<div>
						<label className="block text-sm font-medium text-slate-400 dark:text-slate-400 mb-2">
							Parental Warning
						</label>
						<select
							value={parentalWarning}
							onChange={(e) => setParentalWarning(e.target.value)}
							className="w-full px-4 py-3 bg-slate-900 dark:bg-slate-900 border border-slate-700 dark:border-slate-700 text-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
						>
							<option value="NotExplicit">Not Explicit</option>
						</select>
					</div>
					)}

					{/* UPC/EAN */}
				{isMusicalWork && (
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
				)}					{/* Action Buttons */}
					<div className="flex items-center justify-center gap-3 pt-6 mt-8">
						<button
							onClick={() => navigate('/deliveries')}
							className="flex items-center gap-2 px-4 py-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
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
							className="inline-flex items-center justify-center gap-1.5 px-6 py-2.5 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
						>
							{isSubmitting ? 'Submitting...' : 'Deliver'}
						</button>
					</div>
				</div>
			</div>
		</div>
		
		{/* Confirmation Dialog */}
		{showConfirm && (
			<div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
				<div className="bg-white dark:bg-slate-800 rounded-lg p-6 max-w-md w-full">
					<h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
						Confirm Update
					</h3>
					<p className="text-slate-600 dark:text-slate-400 mb-6">
						Are you ready to update this delivery? Please double-check all metadata before confirming.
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
