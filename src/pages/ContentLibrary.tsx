import { UploadCloud, Video, Library, Truck, Music, Info } from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useBlocker, useNavigate } from 'react-router-dom';
import { getCookie } from '@/api/data';
import { uploadToSignedUrlWithProgress } from '@/api/matterAssets';
import { getContentLibrary, type ContentLibraryItem, getSignedVideoDownload, deleteContentLibraryItem, updateContentLibraryItemName } from '@/api/contentLibrary';

// Simple in-memory cache to avoid re-requesting signed URLs for previews
const videoUrlCache = new Map<string, string>();

const VideoPreview = React.memo(function VideoPreview({ filepath }: { filepath: string }) {
	const [url, setUrl] = useState<string | null>(() => videoUrlCache.get(filepath) || null);
	const [loading, setLoading] = useState<boolean>(() => !videoUrlCache.has(filepath));
	const [err, setErr] = useState<string | null>(null);
	const [videoReady, setVideoReady] = useState<boolean>(false);
	const videoRef = useRef<HTMLVideoElement | null>(null);
	const hasErroredRef = useRef<boolean>(false);
	const abortControllerRef = useRef<AbortController | null>(null);

	useEffect(() => {
		let isMounted = true;
		
		const cached = videoUrlCache.get(filepath);
		if (cached) {
			setUrl(cached);
			setLoading(false);
			// Don't set videoReady here - let onLoadedMetadata handle it
			return;
		}
		
		// Reset error state and video ready when filepath changes
		hasErroredRef.current = false;
		setVideoReady(false);
		
		(async () => {
			setLoading(true);
			setErr(null);
			
			// Create new abort controller for this request
			abortControllerRef.current = new AbortController();
			
			try {
				const res = await getSignedVideoDownload(filepath);
				
				if (!isMounted) return;
				
				if (res.ok && res.data?.signedURL) {
					const signedURL = res.data.signedURL;
					// Cache the URL immediately - let the video element handle playability
					videoUrlCache.set(filepath, signedURL);
					setUrl(signedURL);
				} else {
					setErr('Failed to load preview');
				}
			} catch (error) {
				if (!isMounted) return;
				setErr('Failed to load preview');
			} finally {
				if (isMounted) {
					setLoading(false);
				}
			}
		})();
		
		return () => { 
			isMounted = false;
			// Abort any pending requests
			if (abortControllerRef.current) {
				abortControllerRef.current.abort();
			}
		};
	}, [filepath]);

	const handleVideoError = useCallback((e: React.SyntheticEvent<HTMLVideoElement>) => {
		// Only handle error once
		if (hasErroredRef.current) return;
		hasErroredRef.current = true;
		
		const video = e.currentTarget;
		const error = video.error;
		
		// Ignore abort errors (NS_BINDING_ABORTED)
		if (error && error.code === MediaError.MEDIA_ERR_ABORTED) {
			return;
		}
		
		// Prevent default error behavior and stop propagation
		e.preventDefault();
		e.stopPropagation();
		
		// Clear the video source
		if (videoRef.current) {
			videoRef.current.removeAttribute('src');
			videoRef.current.load();
		}
		
		// Show user-friendly message for genuine errors
		setErr('Cannot play video, likely due to Apple ProRes codec not being compatible for playback in this browser. Don\'t worry, you can still delivery this video.');
		
		// Don't remove from cache - it might work on next render
	}, []);

	const handleLoadedMetadata = useCallback(() => {
		setVideoReady(true);
	}, []);

	return (
		<div className="w-full">
			<div className="overflow-hidden rounded-lg ring-1 ring-slate-200 dark:ring-slate-800 bg-slate-100 dark:bg-slate-800" style={{ aspectRatio: '16 / 9' }}>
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
					<>
						{!videoReady && (
							<div className="w-full h-full animate-pulse bg-slate-200/80 dark:bg-slate-700/60" />
						)}
						<video
							ref={videoRef}
							className={`w-full h-full object-cover transition-opacity duration-300 ${
								videoReady ? 'opacity-100' : 'opacity-0 absolute'
							}`}
							controls
							preload="metadata"
							playsInline
							src={`${url}#t=0.001`}
							onError={handleVideoError}
							onLoadedMetadata={handleLoadedMetadata}
						/>
					</>
				) : (
					<div className="w-full h-full grid place-items-center text-slate-400">
						<Video className="h-6 w-6" />
					</div>
				)}
			</div>
		</div>
	);
});

const VideoCreationProgress = React.memo(function VideoCreationProgress({ createdAt }: { createdAt?: string }) {
	const [progress, setProgress] = useState(0);

	useEffect(() => {
		const calculateProgress = () => {
			if (!createdAt) return 0;
			const createdTime = new Date(createdAt).getTime();
			const now = Date.now();
			const elapsed = now - createdTime;
			const twoAndHalfHours = 1.5 * 60 * 60 * 1000; // in milliseconds
			const calculatedProgress = Math.min(99, (elapsed / twoAndHalfHours) * 100);
			return Math.max(0, calculatedProgress);
		};

		// Initial calculation
		setProgress(calculateProgress());

		// Update every second
		const interval = setInterval(() => {
			setProgress(calculateProgress());
		}, 1000);

		return () => clearInterval(interval);
	}, [createdAt]);

	return (
		<div className="w-full">
			<div className="overflow-hidden rounded-lg ring-1 ring-slate-200 dark:ring-slate-800 bg-slate-100 dark:bg-slate-800" style={{ aspectRatio: '16 / 9' }}>
				<div className="w-full h-full flex flex-col items-center justify-center p-4">
					<div className="text-center mb-3">
						<Video className="h-6 w-6 mx-auto mb-1 text-indigo-500 dark:text-indigo-400" />
						<div className="text-xs font-medium text-slate-700 dark:text-slate-300">Creating video...</div>
					</div>
					<div className="w-full max-w-[80%]">
						<div className="h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
							<div 
								className="h-full bg-indigo-500 dark:bg-indigo-400 transition-all duration-1000 ease-linear"
								style={{ width: `${progress}%` }}
							/>
						</div>
						<div className="text-[10px] text-center mt-1 text-slate-500 dark:text-slate-400">
							{Math.round(progress)}%
						</div>
					</div>
				</div>
			</div>
		</div>
	);
});

function generateMonthYearOptions(): { value: string; label: string }[] {
	const options: { value: string; label: string }[] = [{ value: 'all', label: 'All' }];
	const startDate = new Date(2025, 9, 1); // November 2025 (month is 0-indexed)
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

const getMediaDimensions = (file: File): Promise<{ width: number; height: number }> => {
	return new Promise((resolve, reject) => {
		const url = URL.createObjectURL(file);
		const cleanup = () => URL.revokeObjectURL(url);

		if (file.type.startsWith('image/')) {
			const img = new Image();
			img.onload = () => {
				cleanup();
				resolve({ width: img.naturalWidth, height: img.naturalHeight });
			};
			img.onerror = () => {
				cleanup();
				reject(new Error('Failed to load image'));
			};
			img.src = url;
		} else if (file.type.startsWith('video/')) {
			const video = document.createElement('video');
			video.preload = 'metadata';
			video.onloadedmetadata = () => {
				cleanup();
				resolve({ width: video.videoWidth, height: video.videoHeight });
			};
			video.onerror = () => {
				cleanup();
				reject(new Error('Failed to load video'));
			};
			video.src = url;
		} else {
			cleanup();
			reject(new Error('Unsupported file type'));
		}
	});
};

export default function ContentLibrary() {
	const navigate = useNavigate();
	
	const getFilenameFromPath = useCallback((fp: string): string => {
		if (!fp) return '';
		try {
			// Remove URL query/fragment if present
			const clean = fp.split('?')[0].split('#')[0];
			// Handle gs://, s3://, or normal paths; split by both / and \\.
			const parts = clean.split(/[\\/]/);
			let name = parts[parts.length - 1] || '';
			try { name = decodeURIComponent(name); } catch {}
			
			// Remove dash followed by 5 characters before the file extension
			// Pattern: -XXXXX.ext becomes .ext
			const match = name.match(/^(.+)-[^-]{5}(\.[^.]+)$/);
			if (match) {
				name = match[1] + match[2];
			}
			
			return name;
		} catch {
			return fp;
		}
	}, []);
	
	const formatDate = useCallback((dateString?: string): string => {
		if (!dateString) return 'N/A';
		try {
			const date = new Date(dateString);
			if (isNaN(date.getTime())) return 'N/A';
			const month = String(date.getMonth() + 1).padStart(2, '0');
			const day = String(date.getDate()).padStart(2, '0');
			const year = String(date.getFullYear()).slice(-2);
			let hours = date.getHours();
			const minutes = String(date.getMinutes()).padStart(2, '0');
			const ampm = hours >= 12 ? 'PM' : 'AM';
			hours = hours % 12 || 12; // Convert to 12-hour format, 0 becomes 12
			return `${month}/${day}/${year} ${hours}:${minutes} ${ampm}`;
		} catch {
			return 'N/A';
		}
	}, []);

	const formatDuration = useCallback((seconds?: number): string => {
		if (seconds == null || seconds < 0) return 'N/A';
		const hrs = Math.floor(seconds / 3600);
		const mins = Math.floor((seconds % 3600) / 60);
		const secs = Math.floor(seconds % 60);
		return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
	}, []);

	const formatFileSize = useCallback((bytes?: number): string => {
		if (bytes == null || bytes < 0) return 'N/A';
		if (bytes === 0) return '0 B';
		const units = ['B', 'KB', 'MB', 'GB', 'TB'];
		const k = 1024;
		const i = Math.floor(Math.log(bytes) / Math.log(k));
		const size = bytes / Math.pow(k, i);
		return `${size.toFixed(i === 0 ? 0 : 2)} ${units[i]}`;
	}, []);

	const PAGE_SIZE = 10;
	const fileInputRef = useRef<HTMLInputElement | null>(null);
	const activeParamsRef = useRef<{q?: string, order?: string, cursor?: string, dir?: 'next' | 'prev'}>({});
	const [uploading, setUploading] = useState(false);
	const [progress, setProgress] = useState(0);
	const [status, setStatus] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);
	const errorTimeoutRef = useRef<number | null>(null);
	const [items, setItems] = useState<ContentLibraryItem[]>([]);
	const [loadingItems, setLoadingItems] = useState<boolean>(true);
	const [itemsError, setItemsError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
	const [selectedMonthYear, setSelectedMonthYear] = useState<string>('all');
	const [orderBy, setOrderBy] = useState<string>('updated_at');
  const debounceRef = useRef<number | null>(null);
	const [nextCursor, setNextCursor] = useState<string | null>(null);
	const [prevCursor, setPrevCursor] = useState<string | null>(null);
	const [totalStr, setTotalStr] = useState<string | null>(null);
	const [pageNumber, setPageNumber] = useState(1);
	const [initialTotal, setInitialTotal] = useState<number | null>(null);
  const [deletingIds, setDeletingIds] = useState<Set<string | number>>(new Set());
	const [renameOpen, setRenameOpen] = useState(false);
	const [renameTarget, setRenameTarget] = useState<ContentLibraryItem | null>(null);
	const [renameValue, setRenameValue] = useState('');
	const [renaming, setRenaming] = useState(false);
	const [renameError, setRenameError] = useState<string | null>(null);
	const [deleteOpen, setDeleteOpen] = useState(false);
	const [deleteTarget, setDeleteTarget] = useState<ContentLibraryItem | null>(null);
	const [deleteError, setDeleteError] = useState<string | null>(null);
	const [deletingConfirm, setDeletingConfirm] = useState(false);
	const [createAudioVideoOpen, setCreateAudioVideoOpen] = useState(false);

	const [videoName, setVideoName] = useState<string>('');
	const [visualObjectName, setVisualObjectName] = useState<string | null>(null);
	const [audioObjectName, setAudioObjectName] = useState<string | null>(null);
	const [visualFilename, setVisualFilename] = useState<string | null>(null);
	const [audioFilename, setAudioFilename] = useState<string | null>(null);
	const [visualUploading, setVisualUploading] = useState(false);
	const [audioUploading, setAudioUploading] = useState(false);
	const [visualProgress, setVisualProgress] = useState(0);
	const [audioProgress, setAudioProgress] = useState(0);
	const [visualError, setVisualError] = useState<string | null>(null);
	const [audioError, setAudioError] = useState<string | null>(null);
	const [creatingAudioVideo, setCreatingAudioVideo] = useState(false);
	const [createAudioVideoError, setCreateAudioVideoError] = useState<string | null>(null);
	const [createSuccess, setCreateSuccess] = useState(false);

	const visualInputRef = useRef<HTMLInputElement | null>(null);
	const audioInputRef = useRef<HTMLInputElement | null>(null);

	// Suppress media error logs globally
	useEffect(() => {
		const handleMediaError = (e: ErrorEvent) => {
			// Suppress console errors for media decoding issues
			if (e.message && (
				e.message.includes('Media resource') ||
				e.message.includes('could not be decoded') ||
				e.message.includes('NS_ERROR_DOM_MEDIA') ||
				e.message.includes('Invalid URI') ||
				e.message.includes('Load of media resource')
			)) {
				e.preventDefault();
				e.stopPropagation();
				return true; // Prevent default error handling
			}
		};

		window.addEventListener('error', handleMediaError, true);
		return () => window.removeEventListener('error', handleMediaError, true);
	}, []);

	// Block navigation when upload is in progress
	const blocker = useBlocker(uploading);

	const loadItems = useCallback(async (q?: string, order?: string, cursor?: string, dir?: 'next' | 'prev') => {
		activeParamsRef.current = { q, order, cursor, dir };
		setLoadingItems(true);
		setItemsError(null);
		const method = order === 'name' ? 'asc' : undefined;
		const res = await getContentLibrary(q, order, method, cursor, dir);
		if (res.ok && res.data) {
			const data = res.data;
			setItems(prev => {
				const next = data.data || [];
				if (JSON.stringify(prev) === JSON.stringify(next)) return prev;
				return next;
			});
			setNextCursor(prev => data.next === prev ? prev : (data.next || null));
			setPrevCursor(prev => data.prev === prev ? prev : (data.prev || null));
			const t = typeof data.total === 'string' ? data.total : null;
			setTotalStr(prev => prev === t ? prev : t);
			// Persist the first numeric total we can parse (e.g., "0-9/13" -> 13)
			if (t) {
				const match = /\/(\d+)/.exec(t);
				const parsed = match ? parseInt(match[1], 10) : NaN;
				if (!Number.isNaN(parsed)) {
					setInitialTotal(prev => (prev == null ? parsed : prev));
				}
			}
		} else {
			setItems([]);
			setItemsError('Failed to load content');
			setTotalStr(null);
		}
		setLoadingItems(false);
	}, []);

	useEffect(() => {
		const interval = setInterval(async () => {
			const { q, order, cursor, dir } = activeParamsRef.current;
			const method = order === 'name' ? 'asc' : undefined;
			try {
				const res = await getContentLibrary(q, order, method, cursor, dir);
				if (res.ok && res.data) {
					const data = res.data;
					setItems(prev => {
						const next = data.data || [];
						if (JSON.stringify(prev) === JSON.stringify(next)) return prev;
						return next;
					});
					setNextCursor(prev => data.next === prev ? prev : (data.next || null));
					setPrevCursor(prev => data.prev === prev ? prev : (data.prev || null));
					
					const t = typeof data.total === 'string' ? data.total : null;
					setTotalStr(prev => prev === t ? prev : t);
					
					if (t) {
						const match = /\/(\d+)/.exec(t);
						const parsed = match ? parseInt(match[1], 10) : NaN;
						if (!Number.isNaN(parsed)) {
							setInitialTotal(prev => (prev === parsed ? prev : parsed));
						}
					}
				}
			} catch (e) {
				console.error(e);
			}
		}, 120000); // 2 minutes
		return () => clearInterval(interval);
	}, []);

	useEffect(() => {
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    debounceRef.current = window.setTimeout(() => setDebouncedSearch(search.trim()), 350) as unknown as number;
    return () => { if (debounceRef.current) window.clearTimeout(debounceRef.current); };
  }, [search]);

	useEffect(() => {
		// Build search query with month/year filter
		let searchQuery = debouncedSearch;
		
		if (selectedMonthYear && selectedMonthYear !== 'all') {
			const [year, month] = selectedMonthYear.split('-');
			const monthYearFilter = `month:${month} year:${year}`;
			searchQuery = searchQuery 
				? `${searchQuery} ${monthYearFilter}` 
				: monthYearFilter;
		}
		
		// Reset pagination when search or filter changes
		setPageNumber(1);
		setInitialTotal(null);
		loadItems(searchQuery, orderBy);
	}, [debouncedSearch, selectedMonthYear, orderBy, loadItems]);

	// Cleanup error timeout on unmount
	useEffect(() => {
		return () => {
			if (errorTimeoutRef.current) {
				window.clearTimeout(errorTimeoutRef.current);
			}
		};
	}, []);

	const handleClickUpload = useCallback(() => {
		fileInputRef.current?.click();
	}, []);

	const handleFileSelected = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
		const file = e.target.files?.[0];
		if (!file) return;

		setUploading(true);
		setProgress(0);
		setStatus('Preparing upload…');
		setError(null);
		
		// Clear any existing error timeout
		if (errorTimeoutRef.current) {
			window.clearTimeout(errorTimeoutRef.current);
			errorTimeoutRef.current = null;
		}

		try {
			setStatus('Requesting upload URL…');
			const csrf = getCookie('csrf');
			// 1) Get signed URL for this filename
			const signedRes = await fetch('/api/signed-url/videos', {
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

			// 2) Upload file with progress to GCS
			setStatus('Uploading…');
			const putResult = await uploadToSignedUrlWithProgress(signedURL, file, {
				contentType: contentType || file.type || 'application/octet-stream',
				onProgress: (info) => setProgress(info.percent),
			});
			if (!putResult.ok) {
				throw new Error(`Upload failed (${putResult.status} ${putResult.statusText})`);
			}

			// 3) Notify backend the content is available
			setStatus('Finalizing…');
			const finalizeRes = await fetch('/api/content-library', {
				method: 'POST',
				credentials: 'include',
				headers: {
					'Content-Type': 'application/json',
					...(csrf ? { 'X-CSRF-Token': csrf } : {}),
				},
				body: JSON.stringify({ 
					filepath: objectName, 
					name: objectName, 
				}),
			});
			if (!finalizeRes.ok) {
				throw new Error('Failed to finalize upload');
			}

		setProgress(100);
		setStatus('Upload complete');
		// refresh list and reset pagination to show new item
		setPageNumber(1);
		setInitialTotal(null);
		await loadItems(debouncedSearch, orderBy);
	} catch (err: any) {
			const errorMessage = err?.message || 'Unexpected error';
			setError(errorMessage);
			setStatus(null);
			
			// Auto-dismiss error after 10 seconds
			errorTimeoutRef.current = window.setTimeout(() => {
				setError(null);
				errorTimeoutRef.current = null;
			}, 10000) as unknown as number;
		} finally {
			setUploading(false);
			// Reset the input so the same file can be selected again if needed
			if (fileInputRef.current) fileInputRef.current.value = '';
		}
	}, [debouncedSearch, orderBy, loadItems]);

	const handleVisualFileSelected = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
		const file = e.target.files?.[0];
		if (!file) return;

		setVisualError(null);

		if (file.size > 100 * 1024 * 1024) {
			setVisualError('Visual component must be less than 100MB.');
			if (visualInputRef.current) visualInputRef.current.value = '';
			return;
		}

		try {
			const { width, height } = await getMediaDimensions(file);
			if (width < 1280 || height < 720) {
				setVisualError('Visual component must be at least 1280x720 pixels.');
				if (visualInputRef.current) visualInputRef.current.value = '';
				return;
			}
		} catch (err) {
			console.error('Failed to check dimensions:', err);
			setVisualError('Could not verify file dimensions.');
			if (visualInputRef.current) visualInputRef.current.value = '';
			return;
		}

		setVisualUploading(true);
		setVisualProgress(0);
		setVisualFilename(file.name);

		try {
			const csrf = getCookie('csrf');
			const signedRes = await fetch('/api/signed-url/components', {
				method: 'POST',
				credentials: 'include',
				headers: {
					'Content-Type': 'application/json',
					...(csrf ? { 'X-CSRF-Token': csrf } : {}),
				},
				body: JSON.stringify({ filename: file.name }),
			});

			if (!signedRes.ok) throw new Error('Failed to get upload URL');
			const { signedURL, objectName, contentType } = await signedRes.json();

			const res = await uploadToSignedUrlWithProgress(signedURL, file, {
				contentType: contentType || file.type || 'application/octet-stream',
				onProgress: (info) => setVisualProgress(info.percent),
			});

			if (!res.ok) {
				throw new Error(`Upload failed (${res.status} ${res.statusText})`);
			}

			setVisualObjectName(objectName);
		} catch (err: any) {
			setVisualError(err.message || 'Upload failed');
		} finally {
			setVisualUploading(false);
			if (visualInputRef.current) visualInputRef.current.value = '';
		}
	}, []);

	const handleAudioFileSelected = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
		const file = e.target.files?.[0];
		if (!file) return;

		if (file.size > 100 * 1024 * 1024) {
			setAudioError('Audio component must be less than 100MB.');
			if (audioInputRef.current) audioInputRef.current.value = '';
			return;
		}

		setAudioUploading(true);
		setAudioProgress(0);
		setAudioError(null);
		setAudioFilename(file.name);

		try {
			const csrf = getCookie('csrf');
			const signedRes = await fetch('/api/signed-url/audio', {
				method: 'POST',
				credentials: 'include',
				headers: {
					'Content-Type': 'application/json',
					...(csrf ? { 'X-CSRF-Token': csrf } : {}),
				},
				body: JSON.stringify({ filename: file.name }),
			});

			if (!signedRes.ok) throw new Error('Failed to get upload URL');
			const { signedURL, objectName, contentType } = await signedRes.json();

			const res = await uploadToSignedUrlWithProgress(signedURL, file, {
				contentType: contentType || file.type || 'application/octet-stream',
				onProgress: (info) => setAudioProgress(info.percent),
			});

			if (!res.ok) {
				throw new Error(`Upload failed (${res.status} ${res.statusText})`);
			}

			setAudioObjectName(objectName);
		} catch (err: any) {
			setAudioError(err.message || 'Upload failed');
		} finally {
			setAudioUploading(false);
			if (audioInputRef.current) audioInputRef.current.value = '';
		}
	}, []);

	const handleCreateAudioVideo = useCallback(async () => {
		if (!videoName.trim() || !visualObjectName || !audioObjectName) return;

		setCreatingAudioVideo(true);
		setCreateAudioVideoError(null);

		try {
			const csrf = getCookie('csrf');
			const res = await fetch('/api/content-library/audio-video', {
				method: 'POST',
				credentials: 'include',
				headers: {
					'Content-Type': 'application/json',
					...(csrf ? { 'X-CSRF-Token': csrf } : {}),
				},
				body: JSON.stringify({ 
					name: videoName.trim(),
					componentpath: visualObjectName, 
					audiopath: audioObjectName 
				}),
			});

			if (!res.ok) {
				throw new Error('Failed to create audio video');
			}

			// Success - show success message
			setCreateSuccess(true);
		} catch (err: any) {
			setCreateAudioVideoError(err.message || 'Failed to create audio video');
		} finally {
			setCreatingAudioVideo(false);
		}
	}, [videoName, visualObjectName, audioObjectName, debouncedSearch, orderBy, loadItems]);

	const closeCreateAudioVideo = useCallback(() => {
		const wasSuccess = createSuccess;
		setCreateAudioVideoOpen(false);
		// Reset state after a short delay to allow animation to finish if any, or immediately
		setTimeout(() => {
			setVideoName('');
			setVisualObjectName(null);
			setAudioObjectName(null);
			setVisualFilename(null);
			setAudioFilename(null);
			setVisualProgress(0);
			setAudioProgress(0);
			setVisualError(null);
			setAudioError(null);
			setCreateSuccess(false);
			setCreateAudioVideoError(null);
			
			// Reload items if creation was successful
			if (wasSuccess) {
				setPageNumber(1);
				setInitialTotal(null);
				let searchQuery = debouncedSearch;
				if (selectedMonthYear && selectedMonthYear !== 'all') {
					const [year, month] = selectedMonthYear.split('-');
					const monthYearFilter = `month:${month} year:${year}`;
					searchQuery = searchQuery ? `${searchQuery} ${monthYearFilter}` : monthYearFilter;
				}
				loadItems(searchQuery, orderBy);
			}
		}, 300);
	}, [createSuccess, debouncedSearch, selectedMonthYear, orderBy, loadItems]);

	const handleDelete = useCallback(async (id?: string | number): Promise<boolean> => {
		if (id == null) return false;
	setItemsError(null);
	setDeletingIds(prev => new Set(prev).add(id));
	try {
		const res = await deleteContentLibraryItem(id);
		if (res.ok) {
			// Reset pagination and reload to update counts
			setPageNumber(1);
			setInitialTotal(null);
			let searchQuery = debouncedSearch;
			if (selectedMonthYear && selectedMonthYear !== 'all') {
				const [year, month] = selectedMonthYear.split('-');
				const monthYearFilter = `month:${month} year:${year}`;
				searchQuery = searchQuery ? `${searchQuery} ${monthYearFilter}` : monthYearFilter;
			}
			await loadItems(searchQuery, orderBy);
			return true;
		} else {
			setItemsError('Failed to delete item because it is associated with a YouTube delivery.');
			return false;
		}
	} catch {
		setItemsError('Failed to delete item because it is associated with a YouTube delivery.');
		return false;
	} finally {
		setDeletingIds(prev => {
			const next = new Set(prev);
			next.delete(id);
			return next;
		});
	}
	}, [debouncedSearch, selectedMonthYear, orderBy, loadItems]);		const openDelete = useCallback((item: ContentLibraryItem) => {
			setDeleteTarget(item);
			setDeleteError(null);
			setDeletingConfirm(false);
			setDeleteOpen(true);
		}, []);

		const closeDelete = useCallback(() => {
			setDeleteOpen(false);
			setDeleteTarget(null);
			setDeleteError(null);
			setDeletingConfirm(false);
		}, []);

		const confirmDelete = useCallback(async () => {
			if (!deleteTarget?.id) return;
			setDeleteError(null);
			setDeletingConfirm(true);
			const ok = await handleDelete(deleteTarget.id);
			setDeletingConfirm(false);
			if (ok) closeDelete();
			else setDeleteError('Failed to delete item because it is associated with a YouTube delivery.');
		}, [deleteTarget, handleDelete, closeDelete]);

		const openRename = useCallback((item: ContentLibraryItem) => {
			setRenameTarget(item);
			setRenameValue(item.name || '');
			setRenameError(null);
			setRenameOpen(true);
		}, []);

		const closeRename = useCallback(() => {
			setRenameOpen(false);
			setRenameTarget(null);
			setRenameValue('');
			setRenaming(false);
			setRenameError(null);
		}, []);

		const submitRename = useCallback(async () => {
			if (!renameTarget?.id) return;
			const newName = renameValue.trim();
			if (!newName) {
				setRenameError('Name cannot be empty');
				return;
			}
			setRenaming(true);
			setRenameError(null);
			try {
				const res = await updateContentLibraryItemName(renameTarget.id, newName);
				if (res.ok) {
					// Optimistically update local state
					setItems(prev => prev.map(it => it.id === renameTarget.id ? { ...it, name: newName } : it));
					// Also re-fetch the list with the current search to ensure server-side filters/sorting are reflected
					await loadItems(debouncedSearch, orderBy);
					closeRename();
				} else {
					setRenameError('Failed to update name');
				}
			} catch {
				setRenameError('Failed to update name');
			} finally {
				setRenaming(false);
			}
		}, [renameTarget, renameValue, closeRename, loadItems, debouncedSearch, orderBy]);

	const canPrev = Boolean(prevCursor);
	const canNext = Boolean(nextCursor);
	const gotoPrev = () => {
		if (prevCursor) {
			let searchQuery = debouncedSearch;
			if (selectedMonthYear && selectedMonthYear !== 'all') {
				const [year, month] = selectedMonthYear.split('-');
				const monthYearFilter = `month:${month} year:${year}`;
				searchQuery = searchQuery ? `${searchQuery} ${monthYearFilter}` : monthYearFilter;
			}
			setPageNumber(p => Math.max(1, p - 1));
			loadItems(searchQuery, orderBy, prevCursor, 'prev');
		}
	};
	const gotoNext = () => {
		if (nextCursor) {
			let searchQuery = debouncedSearch;
			if (selectedMonthYear && selectedMonthYear !== 'all') {
				const [year, month] = selectedMonthYear.split('-');
				const monthYearFilter = `month:${month} year:${year}`;
				searchQuery = searchQuery ? `${searchQuery} ${monthYearFilter}` : monthYearFilter;
			}
			setPageNumber(p => p + 1);
			loadItems(searchQuery, orderBy, nextCursor, 'next');
		}
	};

	const Pagination = () => (
		<div className="flex items-center gap-1 text-xs">
			<button onClick={gotoPrev} disabled={!canPrev} className="h-7 w-7 inline-flex items-center justify-center rounded-md border border-slate-300 bg-white/70 text-slate-600 hover:bg-white disabled:opacity-40 disabled:hover:bg-white dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300 dark:hover:bg-slate-700/60"><span className="sr-only">Previous</span><svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5l-5 5 5 5"/></svg></button>
			<button onClick={gotoNext} disabled={!canNext} className="h-7 w-7 inline-flex items-center justify-center rounded-md border border-slate-300 bg-white/70 text-slate-600 hover:bg-white disabled:opacity-40 disabled:hover:bg-white dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300 dark:hover:bg-slate-700/60"><span className="sr-only">Next</span><svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M8 5l5 5-5 5"/></svg></button>
		</div>
	);

	const renderCountText = () => {
		if (loadingItems) return 'Loading…';
		const rows = Array.isArray(items) ? items : [];
		if (initialTotal != null) {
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

	return (
		<div className="w-full mx-auto p-6">
					{/* Page title with icon (match Organizations/Users style) */}
					<div className="mb-5 flex items-center gap-3">
						<div className="h-10 w-10 rounded-xl bg-indigo-100 text-indigo-600 ring-1 ring-indigo-200 grid place-items-center dark:bg-indigo-600/20 dark:text-indigo-300 dark:ring-indigo-500/30">
							<Library className="h-5 w-5" />
						</div>
						<div>
							<h1 className="text-xl font-semibold text-slate-800 dark:text-slate-100">Content Library</h1>
									<p className="text-xs text-slate-500 dark:text-slate-400">Manage your content within the Matter ecosystem</p>
						</div>
					</div>

			{/* Top action: Upload Video & Create Audio Video */}
			<div className="mb-6">
				<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
					<button
						type="button"
						onClick={handleClickUpload}
						disabled={uploading}
						className="relative w-full inline-flex items-center justify-center gap-3 overflow-hidden rounded-2xl bg-indigo-600 px-6 py-4 text-lg font-semibold text-white shadow-lg shadow-indigo-600/20 ring-1 ring-indigo-500/50 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-400/60 active:bg-indigo-800 disabled:opacity-70 disabled:cursor-not-allowed dark:bg-indigo-600 dark:hover:bg-indigo-500"
					>
						{/* Determinate progress background inside the button */}
						{uploading && (
							<span
								aria-hidden
								className="absolute left-0 top-0 bottom-0 bg-indigo-500/40 dark:bg-indigo-700/40"
								style={{ width: `${Math.max(0, Math.min(100, progress))}%` }}
							/>
						)}
						<span className="relative z-10 inline-flex items-center gap-2">
							{uploading ? (
								<svg className="h-5 w-5 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" opacity="0.25"/><path d="M12 2a10 10 0 0 1 10 10" /></svg>
							) : (
								<UploadCloud className="h-6 w-6" />
							)}
							<span className="truncate">
								{uploading ? `Uploading ${Math.round(progress)}%` : 'Upload Video'}
							</span>
						</span>
					</button>

					<button
						type="button"
						onClick={() => setCreateAudioVideoOpen(true)}
						className="relative w-full inline-flex items-center justify-center gap-3 overflow-hidden rounded-2xl bg-indigo-600 px-6 py-4 text-lg font-semibold text-white shadow-lg shadow-indigo-600/20 ring-1 ring-indigo-500/50 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-400/60 active:bg-indigo-800 disabled:opacity-70 disabled:cursor-not-allowed dark:bg-indigo-600 dark:hover:bg-indigo-500"
					>
						<span className="relative z-10 inline-flex items-center gap-2">
							<Music className="h-6 w-6" />
							<span className="truncate">Create Audio Video</span>
						</span>
					</button>
				</div>

				<input
					ref={fileInputRef}
					type="file"
					accept="video/*"
					className="hidden"
					onChange={handleFileSelected}
				/>

				{/* Visible error message */}
				{error && (
					<div className="mt-3 rounded-lg bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800 px-4 py-3">
						<p className="text-sm font-medium text-rose-800 dark:text-rose-200">{error}</p>
					</div>
				)}

				{/* Screen-reader status updates for accessibility (keeps status/error in use) */}
				{(status || error) && (
					<p className="sr-only" aria-live="polite">{error ? `Error: ${error}` : status}</p>
				)}
			</div>

		{/* Search bar and Month/Year Filter */}
		<div className="mb-4 flex items-end gap-3">
			<div className="relative flex-1">
				<label className="block text-[10px] font-medium uppercase tracking-wide text-transparent mb-1">SEARCH</label>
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
			<div className="flex flex-col">
				<label htmlFor="order-by-filter" className="block text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-1">ORDER BY</label>
				<select
					id="order-by-filter"
					value={orderBy}
					onChange={(e) => setOrderBy(e.target.value)}
					className="min-w-[180px] h-[38px] rounded-lg bg-white border border-slate-300 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200"
				>
					<option value="updated_at">Last Updated Date</option>
					<option value="created_at">Created Date</option>
					<option value="name">Name</option>
				</select>
			</div>
			</div>			{/* Cards container */}
		<div className="rounded-2xl border bg-white/70 backdrop-blur shadow-xl min-h-[300px] border-slate-200 dark:border-slate-800 dark:bg-slate-950/70">
			<div className="px-4 py-2 border-b border-slate-200 dark:border-slate-800">
				<div className="flex items-center justify-between">
					<div className="text-xs text-slate-500 dark:text-slate-400">{!loadingItems && items.length === 0 ? 'No items' : renderCountText()}</div>
					{!loadingItems && items && items.length > 0 && <Pagination />}
				</div>
			</div>				<div className="p-4">
					{loadingItems ? (
						<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
							{Array.from({ length: 8 }).map((_, i) => (
								<div key={i} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-slate-900/60 p-4 shadow-sm">
									<div className="h-12 w-12 rounded-lg bg-slate-200/80 dark:bg-slate-700/60 mb-3" />
									<div className="h-4 w-3/5 rounded bg-slate-200/80 dark:bg-slate-700/60 mb-2" />
									<div className="h-3 w-4/5 rounded bg-slate-200/70 dark:bg-slate-700/50" />
								</div>
							))}
						</div>
				) : itemsError ? (
					<div className="text-sm text-rose-600 dark:text-rose-400">{itemsError}</div>
				) : items.length === 0 ? (
					<div className="text-sm text-slate-500 dark:text-slate-400">No content</div>
				) : (
						<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
							{items.map((item) => (
								<div key={(item.id ?? item.filepath) as React.Key} className="group rounded-xl border border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-slate-900/60 p-4 shadow-sm hover:shadow-md transition-shadow">
									<div className="flex flex-col gap-2">
										{(item.filepath === 'AV_IN_PROGRESS' || item.filepath === 'AV_IN_PROCESS') && item.duration === 0 && item.filesize === 0 ? (
											<VideoCreationProgress createdAt={item.created_at} />
										) : (
											<VideoPreview filepath={item.filepath} />
										)}
										<div className="min-w-0">
											<div className="text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-0.5">Name</div>
											<div className="text-sm font-semibold text-slate-800 truncate dark:text-slate-100" title={item.name}>{item.name || 'Untitled'}</div>
											<div className="mt-2 text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-0.5">Filename</div>
											<div className="text-xs text-slate-500 truncate dark:text-slate-400" title={getFilenameFromPath(item.filepath)}>{getFilenameFromPath(item.filepath)}</div>
											<div className="mt-2 grid grid-cols-2 gap-2">
												<div>
													<div className="text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-0.5">Updated On</div>
													<div className="text-xs text-slate-500 dark:text-slate-400">{formatDate(item.updated_at)}</div>
												</div>
												<div>
													<div className="text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-0.5">Created On</div>
													<div className="text-xs text-slate-500 dark:text-slate-400">{formatDate(item.created_at)}</div>
												</div>
											</div>
											<div className="mt-2 grid grid-cols-2 gap-2">
												<div>
													<div className="text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-0.5">Duration</div>
													<div className="text-xs text-slate-500 dark:text-slate-400">{formatDuration(item.duration)}</div>
												</div>
												<div>
													<div className="text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-0.5">File Size</div>
													<div className="text-xs text-slate-500 dark:text-slate-400">{formatFileSize(item.filesize)}</div>
												</div>
											</div>
										</div>
										<div className="mt-3 flex items-center gap-2">
											{!(getFilenameFromPath(item.filepath) === 'AV_IN_PROCESS' && item.duration === 0 && item.filesize === 0) && (
												<button
													type="button"
													onClick={() => navigate('/deliveries/new', { state: { preselectedVideo: item } })}
													className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-300 bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-700 shadow-sm hover:bg-indigo-100 focus:outline-none focus:ring-2 focus:ring-indigo-400/50 dark:border-indigo-400/30 dark:bg-indigo-500/10 dark:text-indigo-300 dark:hover:bg-indigo-500/20"
												>
													<Truck className="h-3.5 w-3.5" />
													Deliver
												</button>
											)}
											{!((item.filepath === 'AV_IN_PROGRESS' || item.filepath === 'AV_IN_PROCESS') && item.duration === 0 && item.filesize === 0) && (
												<button
													type="button"
													onClick={() => openRename(item)}
													className="inline-flex items-center rounded-lg border border-slate-300 bg-white/70 px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm hover:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-400/50 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-200 dark:hover:bg-slate-800/70"
												>
													Rename
												</button>
											)}
											{!((item.filepath === 'AV_IN_PROGRESS' || item.filepath === 'AV_IN_PROCESS') && item.duration === 0 && item.filesize === 0) && (
												<button
													type="button"
													onClick={() => openDelete(item)}
													disabled={item.id == null || deletingIds.has(item.id)}
													className="inline-flex items-center rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 shadow-sm hover:bg-rose-100 focus:outline-none focus:ring-2 focus:ring-rose-400/40 disabled:opacity-60 disabled:cursor-not-allowed dark:border-rose-400/30 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20"
												>
													{deletingIds.has(item.id as any) ? (
														<>
															<svg className="mr-1 h-3.5 w-3.5 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" opacity="0.25"/><path d="M12 2a10 10 0 0 1 10 10" /></svg>
															Deleting…
														</>
													) : 'Delete'}
												</button>
											)}
										</div>
									</div>
										</div>
							))}
						</div>
					)}
				</div>

				<div className="px-4 py-2 border-t border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-slate-900/50">
					<div className="flex items-center justify-between">
						<div className="text-xs text-slate-500 dark:text-slate-400">{!loadingItems && items.length === 0 ? 'No items' : renderCountText()}</div>
						{!loadingItems && items && items.length > 0 && <Pagination />}
					</div>
				</div>
			</div>

			{/* Rename Modal */}
			{renameOpen && (
				<div className="fixed inset-0 z-40">
					<div className="absolute inset-0 bg-black/40" onClick={closeRename} />
					<div className="absolute inset-0 grid place-items-center p-4">
						<div role="dialog" aria-modal="true" className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-4 shadow-xl dark:border-slate-700 dark:bg-slate-900">
							<h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Rename</h2>
							<p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Update the display name for this video.</p>
							<div className="mt-3">
								<label className="block text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">New name</label>
								<input
									autoFocus
									value={renameValue}
									onChange={(e) => setRenameValue(e.target.value)}
									onKeyDown={(e) => { if (e.key === 'Enter') submitRename(); if (e.key === 'Escape') closeRename(); }}
									className="w-full rounded-lg border border-slate-300 bg-white/70 px-3 py-2 text-sm text-slate-800 shadow-inner outline-none backdrop-blur placeholder:text-slate-400 focus:border-slate-400 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-slate-500"
									placeholder="Enter a new name"
								/>
								{renameError && <div className="mt-2 text-xs text-rose-600 dark:text-rose-400">{renameError}</div>}
							</div>
							<div className="mt-4 flex justify-end gap-2">
								<button
									type="button"
									onClick={closeRename}
									disabled={renaming}
									className="inline-flex items-center rounded-lg border border-slate-300 bg-white/70 px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm hover:bg-white focus:outline-none focus:ring-2 focus:ring-slate-300/60 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-200 dark:hover:bg-slate-800/70"
								>
									Cancel
								</button>
								<button
									type="button"
									onClick={submitRename}
									disabled={renaming || !renameValue.trim()}
									className="inline-flex items-center rounded-lg border border-indigo-500 bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white shadow-sm hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-400/60 disabled:opacity-60"
								>
									{renaming ? (
										<>
											<svg className="mr-1 h-3.5 w-3.5 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" opacity="0.25"/><path d="M12 2a10 10 0 0 1 10 10" /></svg>
											Saving…
										</>
									) : 'Save'}
								</button>
							</div>
						</div>
					</div>
				</div>
			)}

					{/* Delete Confirm Modal */}
					{deleteOpen && (
						<div className="fixed inset-0 z-40">
							<div className="absolute inset-0 bg-black/40" onClick={closeDelete} />
							<div className="absolute inset-0 grid place-items-center p-4">
								<div role="dialog" aria-modal="true" className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-4 shadow-xl dark:border-slate-700 dark:bg-slate-900">
									<h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Delete Video</h2>
									<p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
										Are you sure you want to delete
										{` "${deleteTarget?.name || getFilenameFromPath(deleteTarget?.filepath || '')}"`}? This action cannot be undone.
									</p>
									{deleteError && <div className="mt-2 text-xs text-rose-600 dark:text-rose-400">{deleteError}</div>}
									<div className="mt-4 flex justify-end gap-2">
										<button
											type="button"
											onClick={closeDelete}
											disabled={deletingConfirm}
											className="inline-flex items-center rounded-lg border border-slate-300 bg-white/70 px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm hover:bg-white focus:outline-none focus:ring-2 focus:ring-slate-300/60 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-200 dark:hover:bg-slate-800/70"
										>
											Cancel
										</button>
										<button
											type="button"
											onClick={confirmDelete}
											disabled={deletingConfirm || (deleteTarget?.id != null && deletingIds.has(deleteTarget.id))}
											className="inline-flex items-center rounded-lg border border-rose-500 bg-rose-600 px-3 py-1.5 text-xs font-medium text-white shadow-sm hover:bg-rose-700 focus:outline-none focus:ring-2 focus:ring-rose-400/60 disabled:opacity-60"
										>
											{deletingConfirm ? (
												<>
													<svg className="mr-1 h-3.5 w-3.5 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" opacity="0.25"/><path d="M12 2a10 10 0 0 1 10 10" /></svg>
													Deleting…
												</>
											) : 'Delete'}
										</button>
									</div>
								</div>
							</div>
						</div>
					)}

			{/* Create Audio Video Modal */}
			{createAudioVideoOpen && (
				<div className="fixed inset-0 z-40">
					<div className="absolute inset-0 bg-black/40" onClick={closeCreateAudioVideo} />
					<div className="absolute inset-0 grid place-items-center p-4">
						<div role="dialog" aria-modal="true" className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-900">
							<h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100 mb-4">Create Audio Video</h2>
							
							{createSuccess ? (
								<div className="space-y-4">
									<div className="rounded-xl bg-green-50 p-4 dark:bg-green-900/20 border border-green-200 dark:border-green-800">
										<p className="text-sm text-green-800 dark:text-green-200">
											Your audio video is being created. This process can take anywhere from 15 minutes to 2 hours depending on the quality level of the visual and audio components. Check back later to review it and deliver it.
										</p>
									</div>
									<div className="flex justify-center">
										<button
											type="button"
											onClick={closeCreateAudioVideo}
											className="inline-flex items-center rounded-lg border border-slate-300 bg-white/70 px-4 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-white focus:outline-none focus:ring-2 focus:ring-slate-300/60 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-200 dark:hover:bg-slate-800/70"
										>
											Close
										</button>
									</div>
								</div>
							) : (
								<>
									<div className="space-y-4">
										{/* Video Name */}
										<div>
											<label htmlFor="video-name" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
												Video Name <span className="text-rose-500">*</span>
											</label>
											<input
												id="video-name"
												type="text"
												value={videoName}
												onChange={(e) => setVideoName(e.target.value)}
												placeholder="Enter video name"
												required
												className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder-slate-500"
											/>
										</div>

										{/* Visual Upload */}
										<div>
											<div className="flex items-center gap-2 mb-1">
												<label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Visual Component</label>
												<div className="group relative flex items-center">
													<Info className="h-4 w-4 text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 cursor-help" />
													<div className="absolute bottom-full left-1/2 mb-2 -translate-x-1/2 w-64 rounded-lg bg-slate-800 p-2 text-xs text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100 pointer-events-none z-50 text-center">
														Upload a still image file or a video clip file that will loop repeatedly for the duration of the song as the visual component to the audio video
														<div className="absolute top-full left-1/2 -mt-1 -translate-x-1/2 border-4 border-transparent border-t-slate-800"></div>
													</div>
												</div>
											</div>
											<button
												type="button"
												onClick={() => visualInputRef.current?.click()}
												disabled={visualUploading}
												className="relative w-full flex items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-sm font-medium text-slate-600 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-400 dark:hover:bg-slate-800"
											>
												{visualUploading ? (
													<>
														<div className="absolute inset-0 bg-indigo-50 dark:bg-indigo-900/20" style={{ width: `${visualProgress}%` }} />
														<span className="relative z-10">Uploading {Math.round(visualProgress)}%</span>
													</>
												) : visualObjectName ? (
													<div className="flex flex-col items-center">
														<span className="text-indigo-600 dark:text-indigo-400">Visual Uploaded</span>
														{visualFilename && <span className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-[200px] truncate">{visualFilename}</span>}
													</div>
												) : (
													<>
														<UploadCloud className="h-5 w-5" />
														Upload Visual
													</>
												)}
											</button>
											{visualError && <p className="mt-1 text-xs text-rose-600">{visualError}</p>}
											<input ref={visualInputRef} type="file" accept="video/*,image/*" className="hidden" onChange={handleVisualFileSelected} />
										</div>

										{/* Audio Upload */}
										<div>
											<label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Audio Component</label>
											<button
												type="button"
												onClick={() => audioInputRef.current?.click()}
												disabled={audioUploading}
												className="relative w-full flex items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-sm font-medium text-slate-600 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-400 dark:hover:bg-slate-800"
											>
												{audioUploading ? (
													<>
														<div className="absolute inset-0 bg-indigo-50 dark:bg-indigo-900/20" style={{ width: `${audioProgress}%` }} />
														<span className="relative z-10">Uploading {Math.round(audioProgress)}%</span>
													</>
												) : audioObjectName ? (
													<div className="flex flex-col items-center">
														<span className="text-indigo-600 dark:text-indigo-400">Audio Uploaded</span>
														{audioFilename && <span className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-[200px] truncate">{audioFilename}</span>}
													</div>
												) : (
													<>
														<UploadCloud className="h-5 w-5" />
														Upload Audio
													</>
												)}
											</button>
											{audioError && <p className="mt-1 text-xs text-rose-600">{audioError}</p>}
											<input ref={audioInputRef} type="file" accept="audio/*" className="hidden" onChange={handleAudioFileSelected} />
										</div>
									</div>

									{createAudioVideoError && (
										<div className="mt-4 rounded-lg bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800 px-4 py-3">
											<p className="text-sm font-medium text-rose-800 dark:text-rose-200">{createAudioVideoError}</p>
										</div>
									)}

									<div className="mt-6 flex justify-center gap-2">
										<button
											type="button"
											onClick={closeCreateAudioVideo}
											disabled={creatingAudioVideo}
											className="inline-flex items-center rounded-lg border border-slate-300 bg-white/70 px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm hover:bg-white focus:outline-none focus:ring-2 focus:ring-slate-300/60 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-200 dark:hover:bg-slate-800/70"
										>
											Cancel
										</button>
										{videoName.trim() && visualObjectName && audioObjectName && !visualUploading && !audioUploading && (
											<button
												type="button"
												onClick={handleCreateAudioVideo}
												disabled={creatingAudioVideo}
												className="inline-flex items-center rounded-lg border border-indigo-500 bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white shadow-sm hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-400/60 disabled:opacity-60"
											>
												{creatingAudioVideo ? (
													<>
														<svg className="mr-1 h-3.5 w-3.5 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" opacity="0.25"/><path d="M12 2a10 10 0 0 1 10 10" /></svg>
														Creating…
													</>
												) : 'Create'}
											</button>
										)}
									</div>
								</>
							)}
						</div>
					</div>
				</div>
			)}

			{/* Upload Navigation Blocker Modal */}
			{blocker?.state === 'blocked' && (
				<div className="fixed inset-0 z-50">
					<div className="absolute inset-0 bg-black/40" />
					<div className="absolute inset-0 grid place-items-center p-4">
						<div role="dialog" aria-modal="true" className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-slate-900">
							<h2 className="text-base font-semibold text-slate-800 dark:text-slate-100">Upload in Progress</h2>
							<p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
								You have a video upload currently in progress ({Math.round(progress)}% complete). If you navigate away now, the upload will be cancelled and you'll need to start over.
							</p>
							<p className="mt-2 text-sm font-medium text-slate-700 dark:text-slate-300">
								Are you sure you want to cancel the upload and leave this page?
							</p>
							<div className="mt-5 flex justify-end gap-3">
								<button
									type="button"
									onClick={() => blocker?.reset?.()}
									className="inline-flex items-center rounded-lg border border-slate-300 bg-white/70 px-4 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-white focus:outline-none focus:ring-2 focus:ring-slate-300/60 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-200 dark:hover:bg-slate-800/70"
								>
									Stay and Continue Upload
								</button>
								<button
									type="button"
									onClick={() => blocker?.proceed?.()}
									className="inline-flex items-center rounded-lg border border-rose-500 bg-rose-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-rose-700 focus:outline-none focus:ring-2 focus:ring-rose-400/60"
								>
									Cancel Upload and Leave
								</button>
							</div>
						</div>
					</div>
				</div>
			)}
		</div>
	);
}
