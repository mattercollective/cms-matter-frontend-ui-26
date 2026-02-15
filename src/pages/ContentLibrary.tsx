import { UploadCloud, Video, Truck, Music, Info, X } from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useBlocker, useNavigate } from 'react-router-dom';
import { getCookie } from '@/api/data';
import { uploadToSignedUrlWithProgress } from '@/api/matterAssets';
import { getContentLibrary, type ContentLibraryItem, getSignedVideoDownload, deleteContentLibraryItem, updateContentLibraryItemName } from '@/api/contentLibrary';

// Simple in-memory cache to avoid re-requesting signed URLs for previews
const videoUrlCache = new Map<string, { url: string; timestamp: number }>();
const pendingRequests = new Map<string, Promise<any>>();
const CACHE_DURATION = 50 * 60 * 1000; // 50 minutes (GCS URLs valid for 1 hour, use with buffer)

const VideoPreview = React.memo(function VideoPreview({ filepath }: { filepath: string }) {
	const getCachedUrl = (fp: string) => {
		const cached = videoUrlCache.get(fp);
		if (!cached) return null;
		// Check if cache is still valid (within 50 minutes)
		if (Date.now() - cached.timestamp > CACHE_DURATION) {
			videoUrlCache.delete(fp);
			return null;
		}
		return cached.url;
	};

	const [url, setUrl] = useState<string | null>(() => getCachedUrl(filepath));
	const [loading, setLoading] = useState<boolean>(() => !getCachedUrl(filepath));
	const [err, setErr] = useState<string | null>(null);
	const [videoReady, setVideoReady] = useState<boolean>(false);
	const videoRef = useRef<HTMLVideoElement | null>(null);
	const hasErroredRef = useRef<boolean>(false);
	const abortControllerRef = useRef<AbortController | null>(null);

	useEffect(() => {
		let isMounted = true;
		
		const cached = getCachedUrl(filepath);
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
				// Check if there's already a pending request for this filepath
				let requestPromise = pendingRequests.get(filepath);
				
				if (!requestPromise) {
					// Create new request with retry logic
					requestPromise = (async () => {
						let lastError;
						for (let attempt = 0; attempt < 3; attempt++) {
							if (attempt > 0) {
								// Wait before retry: 1s, then 2s
								await new Promise(resolve => setTimeout(resolve, attempt * 1000));
							}
							try {
								const res = await getSignedVideoDownload(filepath);
								if (res.ok && res.data?.signedURL) {
									return res;
								}
								lastError = res;
							} catch (err) {
								lastError = err;
							}
						}
						return lastError;
					})();
					pendingRequests.set(filepath, requestPromise);
					
					// Clean up pending request after it completes
					requestPromise.finally(() => {
						pendingRequests.delete(filepath);
					});
				}
				
				const res = await requestPromise;
				
				if (!isMounted) return;
				
				if (res?.ok && res?.data?.signedURL) {
					const signedURL = res.data.signedURL;
					// Cache the URL with timestamp
					videoUrlCache.set(filepath, { url: signedURL, timestamp: Date.now() });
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
		setErr('Unable to preview video at this time. Don\'t worry, you can still deliver this video.');
		
		// Don't remove from cache - it might work on next render
	}, []);

	const handleLoadedMetadata = useCallback(() => {
		setVideoReady(true);
	}, []);

	return (
		<div className="w-full h-full">
			<div className="overflow-hidden bg-zinc-950 aspect-video relative group-hover:opacity-90 transition-opacity">
				{loading ? (
					<div className="w-full h-full animate-pulse bg-zinc-800" />
				) : err ? (
					<div className="w-full h-full grid place-items-center text-zinc-600 bg-zinc-900">
						<div className="text-center">
							<Video className="h-6 w-6 mx-auto mb-1 opacity-20" />
							<div className="text-[10px] uppercase font-bold tracking-widest">{err}</div>
						</div>
					</div>
				) : url ? (
					<>
						{!videoReady && (
							<div className="w-full h-full animate-pulse bg-zinc-800" />
						)}
						<video
							ref={videoRef}
							className={`w-full h-full object-cover transition-opacity duration-300 ${
								videoReady ? 'opacity-100' : 'opacity-0 absolute'
							}`}
							controls
							preload="auto"
							playsInline
							src={url}
							onError={handleVideoError}
							onLoadedMetadata={handleLoadedMetadata}
						/>
					</>
				) : (
					<div className="w-full h-full grid place-items-center text-zinc-700 bg-zinc-900">
						<Video className="h-6 w-6 opacity-20" />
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
		<div className="w-full h-full">
			<div className="overflow-hidden bg-zinc-900/50 aspect-video ring-0 rounded-none border border-zinc-800 text-white">
				<div className="w-full h-full flex flex-col items-center justify-center p-4">
					<div className="text-center mb-3">
						<Video className="h-6 w-6 mx-auto mb-1 text-orange-600 animate-pulse" />
						<div className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">Creating video...</div>
					</div>
					<div className="w-full max-w-[80%]">
						<div className="h-1 bg-zinc-800 rounded-none overflow-hidden">
							<div 
								className="h-full bg-orange-600 transition-all duration-1000 ease-linear"
								style={{ width: `${progress}%` }}
							/>
						</div>
						<div className="text-[8px] font-bold text-center mt-1 text-zinc-500">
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
		const k = 1000; // Use decimal (SI) units for MB/GB/TB
		const i = Math.floor(Math.log(bytes) / Math.log(k));
		const size = bytes / Math.pow(k, i);
		return `${size.toFixed(i === 0 ? 0 : 2)} ${units[i]}`;
	}, []);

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
	const [totalCount, setTotalCount] = useState<number | null>(null);
	const [rangeStart, setRangeStart] = useState<number>(1);
	const [rangeEnd, setRangeEnd] = useState<number>(0);

	// Refs to track current state for loadItems callback
	const rangeStartRef = useRef(rangeStart);
	const rangeEndRef = useRef(rangeEnd);
	const totalCountRef = useRef(totalCount);

	useEffect(() => { rangeStartRef.current = rangeStart; }, [rangeStart]);
	useEffect(() => { rangeEndRef.current = rangeEnd; }, [rangeEnd]);
	useEffect(() => { totalCountRef.current = totalCount; }, [totalCount]);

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

	// Block navigation when any upload is in progress
	const blocker = useBlocker(uploading || visualUploading || audioUploading);

	// Block browser navigation (back button, refresh, close tab) when upload is in progress
	useEffect(() => {
		const isUploading = uploading || visualUploading || audioUploading;
		
		if (isUploading) {
			const handleBeforeUnload = (e: BeforeUnloadEvent) => {
				e.preventDefault();
				// Modern browsers ignore custom messages, but setting returnValue triggers the dialog
				e.returnValue = '';
				return '';
			};

			window.addEventListener('beforeunload', handleBeforeUnload);
			return () => window.removeEventListener('beforeunload', handleBeforeUnload);
		}
	}, [uploading, visualUploading, audioUploading]);

	const loadItems = useCallback(async (q?: string, order?: string, cursor?: string, dir?: 'next' | 'prev', reload: boolean = false) => {
		activeParamsRef.current = { q, order, cursor, dir };
		setLoadingItems(true);
		setItemsError(null);
		const method = order === 'name' ? 'asc' : undefined;
		const res = await getContentLibrary(q, order, method, cursor, dir);
		if (res.ok && res.data) {
			const data = res.data;
			const newItems = data.data || [];
			const dataCount = newItems.length;
			
			setItems(prev => {
				if (JSON.stringify(prev) === JSON.stringify(newItems)) return prev;
				return newItems;
			});
			
			setNextCursor(prev => data.next === prev ? prev : (data.next || null));
			setPrevCursor(prev => data.prev === prev ? prev : (data.prev || null));
			
			// Extract total from API response (format: "0-10/32")
			const totalStr = typeof data.total === 'string' ? data.total : null;
			let parsedTotal: number | null = null;
			if (totalStr) {
				const match = /\/(\d+)/.exec(totalStr);
				if (match) {
					const parsed = parseInt(match[1], 10);
					if (!Number.isNaN(parsed)) {
						parsedTotal = parsed;
						// Only set total on first page load or when it changes
						setTotalCount(prev => (prev == null || !cursor) ? parsed : prev);
					}
				}
			}

			// Update range based on direction and actual data count
			if (!reload) {
				if (!cursor) {
					// First page - reset to 1-based indexing
					const newStart = dataCount > 0 ? 1 : 0;
					const newEnd = dataCount;
					setRangeStart(newStart);
					setRangeEnd(newEnd);
					console.log('[Pagination] Page loaded:', { dir: 'initial', rangeStart: newStart, rangeEnd: newEnd, totalCount: parsedTotal });
				} else if (dir === 'next') {
					// Moving forward - calculate based on current ref values
					const currentEnd = rangeEndRef.current;
					const newStart = currentEnd + 1;
					const newEnd = currentEnd + dataCount;
					
					setRangeStart(newStart);
					setRangeEnd(newEnd);
					
					// Use parsedTotal if available, otherwise fall back to ref
					const currentTotal = totalCountRef.current;
					console.log('[Pagination] Page loaded:', { dir: 'next', rangeStart: newStart, rangeEnd: newEnd, totalCount: currentTotal });
				} else if (dir === 'prev') {
					// Moving backward
					const currentStart = rangeStartRef.current;
					
					const newStart = Math.max(1, currentStart - dataCount);
					const newEnd = Math.max(dataCount, currentStart - 1);
					
					setRangeStart(newStart);
					setRangeEnd(newEnd);
					
					const currentTotal = totalCountRef.current;
					console.log('[Pagination] Page loaded:', { dir: 'prev', rangeStart: newStart, rangeEnd: newEnd, totalCount: currentTotal });
				}
			}
		} else {
			setItems([]);
			setItemsError('Failed to load content');
			setTotalCount(null);
			setRangeStart(0);
			setRangeEnd(0);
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
					
					// Update total if available
					const totalStr = typeof data.total === 'string' ? data.total : null;
					if (totalStr) {
						const match = /\/(\d+)/.exec(totalStr);
						if (match) {
							const parsed = parseInt(match[1], 10);
							if (!Number.isNaN(parsed)) {
								setTotalCount(prev => (prev === parsed ? prev : parsed));
							}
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
		
		// Reset pagination tracking when search or filter changes
		setTotalCount(null);
		setRangeStart(1);
		setRangeEnd(0);
		setNextCursor(null);
		setPrevCursor(null);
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
			const { uploadURL, objectName, contentType: _contentType } = await signedRes.json();
			if (!uploadURL || !objectName) {
				throw new Error('Upload URL response missing required fields');
			}

			// 2) Upload file with progress to GCS (resumable)
			setStatus('Uploading…');
			const putResult = await uploadToSignedUrlWithProgress(uploadURL, file, {
				contentType: _contentType || file.type || 'application/octet-stream',
				onProgress: (info) => setProgress(info.percent),
			});
			if (!putResult.ok) {
				throw new Error(`Upload failed (${putResult.status} ${putResult.statusText})`);
			}

			// 3) Refresh CSRF token before finalizing (in case upload took a long time)
			setStatus('Finalizing…');
			await fetch('/api/auth/me', {
				method: 'GET',
				credentials: 'include',
			});
			const freshCsrf = getCookie('csrf');

			// 4) Notify backend the content is available
			const finalizeRes = await fetch('/api/content-library', {
				method: 'POST',
				credentials: 'include',
				headers: {
					'Content-Type': 'application/json',
					...(freshCsrf ? { 'X-CSRF-Token': freshCsrf } : {}),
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
		// Small delay to allow backend processing, especially for large videos
		await new Promise(resolve => setTimeout(resolve, 1500));
		// Clear video URL cache to force fresh signed URLs
		videoUrlCache.clear();
		// refresh list and reset pagination to show new item
		setTotalCount(null);
		setRangeStart(1);
		setRangeEnd(0);
		setNextCursor(null);
		setPrevCursor(null);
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
			if (width > 3500 || height > 3500) {
				setVisualError('Visual component must not exceed 3500 x 3500 pixels.');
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
			const { uploadURL, objectName, contentType: _contentType } = await signedRes.json();

			const res = await uploadToSignedUrlWithProgress(uploadURL, file, {
					contentType: _contentType || file.type || 'application/octet-stream',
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
			const { uploadURL, objectName, contentType } = await signedRes.json();

		const res = await uploadToSignedUrlWithProgress(uploadURL, file, {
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
				setTotalCount(null);
				setRangeStart(1);
				setRangeEnd(0);
				setNextCursor(null);
				setPrevCursor(null);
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
			// Clear video URL cache to force fresh signed URLs
			videoUrlCache.clear();
			// Reload current page (maintain pagination state)
			const { cursor, dir } = activeParamsRef.current;
			let searchQuery = debouncedSearch;
			if (selectedMonthYear && selectedMonthYear !== 'all') {
				const [year, month] = selectedMonthYear.split('-');
				const monthYearFilter = `month:${month} year:${year}`;
				searchQuery = searchQuery ? `${searchQuery} ${monthYearFilter}` : monthYearFilter;
			}
			
			// Subtract from totalCount
			if (dir === 'next') {
				setTotalCount(prev => {
					const newTotal = prev != null ? Math.max(0, prev - 1) : null;
					totalCountRef.current = newTotal;
					return newTotal;
				});
			} else if (dir === 'prev') {
				setTotalCount(prev => {
					const newTotal = prev != null ? Math.max(0, prev - 1) : null;
					totalCountRef.current = newTotal;
					return newTotal;
				});
				setRangeStart(prev => Math.max(1, prev - 1));
				setRangeEnd(prev => Math.max(0, prev - 1));

				// Update refs immediately to keep sync
				rangeStartRef.current = Math.max(1, rangeStartRef.current - 1);
				rangeEndRef.current = Math.max(0, rangeEndRef.current - 1);
			}

			// If we just deleted the last item on the page and we came via "next",
			// we should go back to the previous page instead of showing an empty page
			const shouldGoBack = items.length === 1 && dir === 'next';
			const shouldReset = items.length === 1 && dir === 'prev';
			let loadCursor = cursor;
			let loadDir = dir;
			let doReload = true;

			if (shouldGoBack && prevCursor) {
				loadCursor = prevCursor;
				loadDir = 'prev';
				doReload = false; // Allow range update for the previous page
			} else if (shouldReset) {
				loadCursor = undefined;
				loadDir = undefined;
				doReload = false; // Allow range update for the new page (first page)
			}
			
			await loadItems(searchQuery, orderBy, loadCursor, loadDir, doReload);
			
			// After loading, check if current page is now empty/invalid or if range exceeds total
			setTimeout(() => {
				// If we're on an empty page that's not the first page, go back to first page
				if (items.length === 0 && rangeStart > 1) {
					setTotalCount(null);
					setRangeStart(1);
					setRangeEnd(0);
					setNextCursor(null);
					setPrevCursor(null);
					loadItems(searchQuery, orderBy);
				} else {
					// If on last page and rangeEnd exceeds total after deletion, adjust rangeEnd
					setTotalCount(prevTotal => {
						if (prevTotal != null && dir === 'next') {
							setRangeEnd(prevEnd => {
								if (prevEnd > prevTotal) {
									return prevTotal;
								}
								return prevEnd;
							});
						}
						return prevTotal;
					});
				}
			}, 100);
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
	}, [debouncedSearch, selectedMonthYear, orderBy, loadItems, rangeStart, items.length, prevCursor]);		const openDelete = useCallback((item: ContentLibraryItem) => {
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
			loadItems(searchQuery, orderBy, nextCursor, 'next');
		}
	};

	const Pagination = () => (
		<div className="flex items-center gap-2 text-xs">
			<button 
				onClick={gotoPrev} 
				disabled={!canPrev} 
				className="h-8 w-8 inline-flex items-center justify-center border border-zinc-800 bg-transparent text-zinc-500 hover:bg-white hover:text-black hover:border-white transition-all duration-200 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-zinc-500 disabled:hover:border-zinc-800"
			>
				<span className="sr-only">Previous</span>
				<svg className="h-4 w-4" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5l-5 5 5 5"/></svg>
			</button>
			<button 
				onClick={gotoNext} 
				disabled={!canNext} 
				className="h-8 w-8 inline-flex items-center justify-center border border-zinc-800 bg-transparent text-zinc-500 hover:bg-white hover:text-black hover:border-white transition-all duration-200 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-zinc-500 disabled:hover:border-zinc-800"
			>
				<span className="sr-only">Next</span>
				<svg className="h-4 w-4" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M8 5l5 5-5 5"/></svg>
			</button>
		</div>
	);

	const renderCountText = () => {
		if (loadingItems) return 'Loading…';
		const rows = Array.isArray(items) ? items : [];
		
		// If we have both range and total, show the full range display
		if (totalCount != null && rangeEnd > 0) {
			if (rows.length === 0) {
				if (totalCount === 0) {
					return '0 estimated items';
				}
				// We're on a page with no items but items exist elsewhere
				const suffix = totalCount === 1 ? 'estimated item' : 'estimated items';
				return `0 of ${totalCount} ${suffix}`;
			}
			
			// Display current range based on tracked positions
			const displayStart = rangeStart;
			const displayEnd = rangeEnd;
			const suffix = totalCount === 1 ? 'estimated item' : 'estimated items';
			return `Showing ${displayStart}-${displayEnd} of ${totalCount} ${suffix}`;
		}
		
		// Fallback: just show count of current results
		return `${rows.length} result${rows.length !== 1 ? 's' : ''}`;
	};

	return (
		<div className="w-full mx-auto p-8 bg-black min-h-screen text-zinc-300 font-sans selection:bg-orange-900 selection:text-white">
					{/* Page title with icon (match Organizations/Users style) */}
					<div className="mb-8 flex items-end justify-between border-b border-zinc-900 pb-6">
						<div>
							<h1 className="text-3xl font-bold text-white tracking-tight uppercase flex items-center gap-2">
								<span className="text-orange-600">CONTENT</span> LIBRARY
							</h1>
							<p className="text-[10px] font-bold text-zinc-500 tracking-[0.2em] mt-2 uppercase">Manage your assets</p>
						</div>
					</div>

			{/* Top action: Upload Video & Create Audio Video */}
			<div className="mb-8">
				<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
					<button
						type="button"
						onClick={handleClickUpload}
						disabled={uploading}
						className="relative w-full inline-flex items-center justify-center gap-3 overflow-hidden rounded-sm bg-white px-6 py-4 text-sm font-bold tracking-widest uppercase text-black shadow-none hover:bg-zinc-200 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200"
					>
						{/* Determinate progress background inside the button */}
						{uploading && (
							<span
								aria-hidden
								className="absolute left-0 top-0 bottom-0 bg-orange-500/20"
								style={{ width: `${Math.max(0, Math.min(100, progress))}%` }}
							/>
						)}
						<span className="relative z-10 inline-flex items-center gap-2">
							{uploading ? (
								<svg className="h-5 w-5 animate-spin text-orange-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" opacity="0.25"/><path d="M12 2a10 10 0 0 1 10 10" /></svg>
							) : (
								<UploadCloud className="h-5 w-5" />
							)}
							<span className="truncate">
								{uploading ? `Uploading ${Math.round(progress)}%` : 'Upload Video'}
							</span>
						</span>
					</button>

					<button
						type="button"
						onClick={() => setCreateAudioVideoOpen(true)}
						className="relative w-full inline-flex items-center justify-center gap-3 overflow-hidden rounded-sm bg-zinc-900 px-6 py-4 text-sm font-bold tracking-widest uppercase text-white border border-zinc-800 hover:bg-zinc-800 hover:border-zinc-700 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200"
					>
						<span className="relative z-10 inline-flex items-center gap-2">
							<Music className="h-5 w-5" />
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
		<div className="mb-8 flex items-end gap-6">
			<div className="relative flex-1">
				<label className="block text-[10px] font-bold uppercase tracking-widest text-orange-600 mb-2">SEARCH</label>
				<div className="relative group">
					<svg className="absolute left-0 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500 group-focus-within:text-white transition-colors" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
					<input
						value={search}
						onChange={(e) => setSearch(e.target.value)}
						placeholder="SEARCH CONTENT..."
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
					{generateMonthYearOptions().map((option) => (
						<option key={option.value} value={option.value} className="bg-black text-white">
							{option.label}
						</option>
					))}
				</select>
			</div>
			<div className="flex flex-col">
				<label htmlFor="order-by-filter" className="block text-[10px] font-bold uppercase tracking-widest text-orange-600 mb-2">ORDER BY</label>
				<select
					id="order-by-filter"
					value={orderBy}
					onChange={(e) => setOrderBy(e.target.value)}
					className="min-w-[180px] h-[38px] bg-transparent border-b border-zinc-800 text-white text-sm focus:outline-none focus:border-white transition-colors font-medium cursor-pointer"
				>
					<option value="updated_at" className="bg-black text-white">Last Updated Date</option>
					<option value="created_at" className="bg-black text-white">Created Date</option>
					<option value="name" className="bg-black text-white">Name</option>
				</select>
			</div>
			</div>

			{/* Clear Filters */}
			{(search || selectedMonthYear !== 'all' || orderBy !== 'updated_at') && (
				<div className="mb-6">
					<button
						onClick={() => {
							// Clear debounce timer if active
							if (debounceRef.current) {
								window.clearTimeout(debounceRef.current);
								debounceRef.current = null;
							}
							// Reset all filters to default values
							setSearch('');
							setDebouncedSearch('');
							setSelectedMonthYear('all');
							setOrderBy('updated_at');
							setTotalCount(null);
							setRangeStart(1);
							setRangeEnd(0);
							// Reload with default parameters
							loadItems('', 'updated_at');
						}}
						className="text-[10px] font-bold uppercase tracking-widest text-rose-500 hover:text-rose-400 flex items-center gap-2 transition-colors"
					>
						<X className="h-3 w-3" />
						Clear Filters
					</button>
				</div>
			)}

		{/* Cards container */}
		<div className="min-h-[300px]">
			<div className="px-1 py-4 mb-4">
				<div className="flex items-center justify-between text-zinc-500 font-medium text-xs tracking-wide uppercase">
					<div>{!loadingItems && items.length === 0 ? 'No items' : renderCountText()}</div>
					{!loadingItems && items && items.length > 0 && <Pagination />}
				</div>
			</div>				<div className="">
					{loadingItems ? (
						<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
							{Array.from({ length: 8 }).map((_, i) => (
								<div key={i} className="animate-pulse">
									<div className="aspect-video w-full bg-zinc-900 mb-4" />
									<div className="h-4 w-3/5 bg-zinc-900 mb-2" />
									<div className="h-3 w-4/5 bg-zinc-900" />
								</div>
							))}
						</div>
				) : itemsError ? (
					<div className="text-sm text-rose-500 font-bold uppercase tracking-wide">{itemsError}</div>
				) : items.length === 0 ? (
					<div className="text-sm text-zinc-600 font-bold uppercase tracking-wide">No content</div>
				) : (
						<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-y-12 gap-x-8">
							{items.map((item) => (
								<div key={(item.id ?? item.filepath) as React.Key} className="group relative">
									<div className="mb-4 transition-transform duration-300 group-hover:scale-[1.02]">
										{(item.filepath === 'AV_IN_PROGRESS' || item.filepath === 'AV_IN_PROCESS') && item.duration === 0 && item.filesize === 0 ? (
											<VideoCreationProgress createdAt={item.created_at} />
										) : (
											<VideoPreview filepath={item.filepath} />
										)}
									</div>
									<div className="min-w-0 flex flex-col gap-1">
										<div className="flex justify-between items-baseline">
											<div className="text-[10px] font-bold uppercase tracking-widest text-orange-600">Video</div>
											<div className="text-[10px] font-bold uppercase tracking-widest text-zinc-600">{new Date(item.created_at || '').getFullYear() || '---'}</div>
										</div>
										<div className="text-xl font-bold text-white truncate leading-normal" title={item.name}>{item.name || 'Untitled'}</div>
										<div className="text-[10px] font-bold tracking-widest text-zinc-500 truncate" title={getFilenameFromPath(item.filepath)}>
											{getFilenameFromPath(item.filepath) === 'AV_IN_PROCESS' ? 'PROCESSING...' : getFilenameFromPath(item.filepath)}
										</div>
										
										{/* Detailed metadata - keep strictly functionally available but styled subtly */}
										<div className="mt-4 grid grid-cols-4 gap-2 border-t border-zinc-900 pt-3 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
											<div>
												<div className="text-[9px] uppercase tracking-widest text-zinc-600 mb-0.5">Updated</div>
												<div className="text-[10px] text-zinc-400 font-mono">{formatDate(item.updated_at).split(' ')[0]}</div>
											</div>
											<div>
												<div className="text-[9px] uppercase tracking-widest text-zinc-600 mb-0.5">Created</div>
												<div className="text-[10px] text-zinc-400 font-mono">{formatDate(item.created_at).split(' ')[0]}</div>
											</div>
											<div>
												<div className="text-[9px] uppercase tracking-widest text-zinc-600 mb-0.5">Duration</div>
												<div className="text-[10px] text-zinc-400 font-mono">{formatDuration(item.duration)}</div>
											</div>
											<div>
												<div className="text-[9px] uppercase tracking-widest text-zinc-600 mb-0.5">Filesize</div>
												<div className="text-[10px] text-zinc-400 font-mono">{formatFileSize(item.filesize)}</div>
											</div>
										</div>
										
										<div className="mt-4 flex items-center gap-3">
											{!(getFilenameFromPath(item.filepath) === 'AV_IN_PROCESS' && item.duration === 0 && item.filesize === 0) && (
												<button
													type="button"
													onClick={() => navigate('/deliveries/new', { state: { preselectedVideo: item } })}
													className="inline-flex justify-center items-center gap-2 border border-zinc-800 bg-transparent px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-zinc-400 hover:bg-white hover:text-black hover:border-white transition-all duration-200"
												>
													<Truck className="h-3 w-3" />
													Deliver
												</button>
											)}
											<div className="flex gap-2">
												{!((item.filepath === 'AV_IN_PROGRESS' || item.filepath === 'AV_IN_PROCESS') && item.duration === 0 && item.filesize === 0) && (
													<button
														type="button"
														onClick={() => openRename(item)}
														className="inline-flex justify-center items-center gap-2 border border-zinc-800 bg-transparent px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-zinc-400 hover:bg-white hover:text-black hover:border-white transition-all duration-200"
														title="Rename"
													>
														<svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
														Rename
													</button>
												)}
												{!((item.filepath === 'AV_IN_PROGRESS' || item.filepath === 'AV_IN_PROCESS') && item.duration === 0 && item.filesize === 0) && (
													<button
														type="button"
														onClick={() => openDelete(item)}
														disabled={item.id == null || deletingIds.has(item.id)}
														className="p-2 border border-zinc-800 text-zinc-500 hover:text-rose-500 hover:border-rose-500 transition-colors disabled:opacity-30"
														title="Delete"
													>
														{deletingIds.has(item.id as any) ? (
															<svg className="h-3 w-3 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2a10 10 0 0 1 10 10" /></svg>
														) : (
															<svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
														)}
													</button>
												)}
											</div>
										</div>
									</div>
								</div>
							))}
						</div>
					)}
				</div>

				<div className="mt-8 pt-4 border-t border-zinc-900">
					<div className="flex items-center justify-between text-zinc-600 font-medium text-xs tracking-wide uppercase">
						<div>{!loadingItems && items.length === 0 ? 'No items' : renderCountText()}</div>
						{!loadingItems && items && items.length > 0 && <Pagination />}
					</div>
				</div>
			</div>

			{/* Rename Modal */}
			{renameOpen && (
				<div className="fixed inset-0 z-40">
					<div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={closeRename} />
					<div className="absolute inset-0 grid place-items-center p-4">
						<div role="dialog" aria-modal="true" className="w-full max-w-sm rounded-none border border-zinc-800 bg-black p-6 shadow-2xl">
							<h2 className="text-xl font-bold uppercase text-white mb-1">Rename</h2>
							<p className="text-[10px] uppercase tracking-widest text-zinc-500 mb-6">Update the display name for this video.</p>
							<div className="mt-3">
								<label className="block text-[10px] font-bold uppercase tracking-widest text-orange-600 mb-2">New name</label>
								<input
									autoFocus
									value={renameValue}
									onChange={(e) => setRenameValue(e.target.value)}
									onKeyDown={(e) => { if (e.key === 'Enter') submitRename(); if (e.key === 'Escape') closeRename(); }}
									className="w-full bg-zinc-900 border-none px-4 py-3 text-sm text-white font-bold outline-none placeholder:text-zinc-700 focus:ring-1 focus:ring-orange-600 rounded-none"
									placeholder="ENTER A NEW NAME"
								/>
								{renameError && <div className="mt-2 text-xs text-rose-500 font-bold uppercase">{renameError}</div>}
							</div>
							<div className="mt-8 flex justify-end gap-3">
								<button
									type="button"
									onClick={closeRename}
									disabled={renaming}
									className="px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-zinc-500 hover:text-white transition-colors"
								>
									Cancel
								</button>
								<button
									type="button"
									onClick={submitRename}
									disabled={renaming || !renameValue.trim()}
									className="px-6 py-2 bg-white text-black text-[10px] font-bold uppercase tracking-widest hover:bg-zinc-200 disabled:opacity-50"
								>
									{renaming ? 'Saving…' : 'Save'}
								</button>
							</div>
						</div>
					</div>
				</div>
			)}

					{/* Delete Confirm Modal */}
					{deleteOpen && (
						<div className="fixed inset-0 z-40">
							<div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={closeDelete} />
							<div className="absolute inset-0 grid place-items-center p-4">
								<div role="dialog" aria-modal="true" className="w-full max-w-sm rounded-none border border-zinc-800 bg-black p-6 shadow-2xl">
									<h2 className="text-xl font-bold uppercase text-white mb-4">Delete Video</h2>
									<p className="text-sm font-medium text-zinc-400 mb-6 leading-relaxed">
										Are you sure you want to delete
										<span className="text-white font-bold ml-1">{`"${deleteTarget?.name || getFilenameFromPath(deleteTarget?.filepath || '')}"`}</span>? This action cannot be undone.
									</p>
									{deleteError && <div className="mt-2 text-xs text-rose-500 font-bold uppercase mb-4">{deleteError}</div>}
									<div className="flex justify-end gap-3">
										<button
											type="button"
											onClick={closeDelete}
											disabled={deletingConfirm}
											className="px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-zinc-500 hover:text-white transition-colors"
										>
											Cancel
										</button>
										<button
											type="button"
											onClick={confirmDelete}
											disabled={deletingConfirm || (deleteTarget?.id != null && deletingIds.has(deleteTarget.id))}
											className="px-6 py-2 bg-rose-600 text-white text-[10px] font-bold uppercase tracking-widest hover:bg-rose-700 disabled:opacity-50"
										>
											{deletingConfirm ? 'Deleting…' : 'Delete'}
										</button>
									</div>
								</div>
							</div>
						</div>
					)}

			{/* Create Audio Video Modal */}
			{createAudioVideoOpen && (
				<div className="fixed inset-0 z-40">
					<div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={closeCreateAudioVideo} />
					<div className="absolute inset-0 grid place-items-center p-4">
						<div role="dialog" aria-modal="true" className="w-full max-w-md rounded-none border border-zinc-800 bg-black p-8 shadow-2xl">
							<h2 className="text-xl font-bold uppercase text-white mb-6">Create Audio Video</h2>
							
							{createSuccess ? (
								<div className="space-y-6">
									<div className="bg-zinc-900 p-4 border border-zinc-800">
										<p className="text-sm font-medium text-zinc-300">
											Your audio video is being created. This process can take anywhere from 15 minutes to 2 hours depending on the quality level of the visual and audio components. Check back later to review it and deliver it.
										</p>
									</div>
									<div className="flex justify-center">
										<button
											type="button"
											onClick={closeCreateAudioVideo}
											className="px-6 py-2 bg-white text-black text-[10px] font-bold uppercase tracking-widest hover:bg-zinc-200"
										>
											Close
										</button>
									</div>
								</div>
							) : (
								<>
									<div className="space-y-6">
										{/* Video Name */}
										<div>
											<label htmlFor="video-name" className="block text-[10px] font-bold uppercase tracking-widest text-orange-600 mb-2">
												Video Name
											</label>
											<input
												id="video-name"
												type="text"
												value={videoName}
												onChange={(e) => setVideoName(e.target.value)}
												placeholder="ENTER VIDEO NAME"
												required
												className="w-full bg-zinc-900 border-none px-4 py-3 text-sm text-white font-medium outline-none placeholder:text-zinc-600 focus:ring-1 focus:ring-orange-600"
											/>
										</div>

										{/* Visual Upload */}
										<div>
											<div className="flex items-center gap-2 mb-2">
												<label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500">Visual Component</label>
												<div className="group relative flex items-center">
													<Info className="h-3 w-3 text-zinc-600 hover:text-white cursor-help" />
													<div className="absolute bottom-full left-1/2 mb-2 -translate-x-1/2 w-64 bg-zinc-800 p-3 text-xs text-zinc-300 shadow-xl pointer-events-none z-50 text-center border border-zinc-700 opacity-0 group-hover:opacity-100 transition-opacity">
														Upload a still image file or a video clip file that will loop repeatedly for the duration of the song as the visual component to the audio video
													</div>
												</div>
											</div>
											<p className="text-[10px] text-zinc-600 mb-2">If your visual component is not 16:9 (i.e. 1920 x 1080), it will be cropped to fit this aspect ratio.</p>
											<button
												type="button"
												onClick={() => visualInputRef.current?.click()}
												disabled={visualUploading}
												className="relative w-full flex items-center justify-center gap-2 border border-dashed border-zinc-700 bg-zinc-900/50 px-4 py-8 text-sm font-bold text-zinc-500 hover:bg-zinc-900 hover:text-white hover:border-zinc-500 transition-all focus:outline-none"
											>
												{visualUploading ? (
													<>
														<div className="absolute inset-0 bg-zinc-800" style={{ width: `${visualProgress}%` }} />
														<span className="relative z-10 text-white uppercase tracking-wider text-xs">Uploading {Math.round(visualProgress)}%</span>
													</>
												) : visualObjectName ? (
													<div className="flex flex-col items-center">
														<span className="text-orange-500 uppercase tracking-widest text-xs font-bold mb-1">Visual Uploaded</span>
														{visualFilename && <span className="text-[10px] text-zinc-500 max-w-[200px] truncate font-mono">{visualFilename}</span>}
													</div>
												) : (
													<>
														<UploadCloud className="h-4 w-4" />
														<span className="uppercase tracking-widest text-xs">Upload Visual</span>
													</>
												)}
											</button>
											{visualError && <p className="mt-1 text-xs text-rose-500 font-bold uppercase">{visualError}</p>}
											<input ref={visualInputRef} type="file" accept="video/*,image/*" className="hidden" onChange={handleVisualFileSelected} />
										</div>

										{/* Audio Upload */}
										<div>
											<label className="block text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">Audio Component</label>
											<button
												type="button"
												onClick={() => audioInputRef.current?.click()}
												disabled={audioUploading}
												className="relative w-full flex items-center justify-center gap-2 border border-dashed border-zinc-700 bg-zinc-900/50 px-4 py-8 text-sm font-bold text-zinc-500 hover:bg-zinc-900 hover:text-white hover:border-zinc-500 transition-all focus:outline-none"
											>
												{audioUploading ? (
													<>
														<div className="absolute inset-0 bg-zinc-800" style={{ width: `${audioProgress}%` }} />
														<span className="relative z-10 text-white uppercase tracking-wider text-xs">Uploading {Math.round(audioProgress)}%</span>
													</>
												) : audioObjectName ? (
													<div className="flex flex-col items-center">
														<span className="text-orange-500 uppercase tracking-widest text-xs font-bold mb-1">Audio Uploaded</span>
														{audioFilename && <span className="text-[10px] text-zinc-500 max-w-[200px] truncate font-mono">{audioFilename}</span>}
													</div>
												) : (
													<>
														<UploadCloud className="h-4 w-4" />
														<span className="uppercase tracking-widest text-xs">Upload Audio</span>
													</>
												)}
											</button>
											{audioError && <p className="mt-1 text-xs text-rose-500 font-bold uppercase">{audioError}</p>}
											<input ref={audioInputRef} type="file" accept="audio/*" className="hidden" onChange={handleAudioFileSelected} />
										</div>
									</div>

									{createAudioVideoError && (
										<div className="mt-4 bg-rose-900/10 border border-rose-900/30 px-4 py-3">
											<p className="text-xs font-bold uppercase text-rose-500">{createAudioVideoError}</p>
										</div>
									)}

									<div className="mt-8 flex justify-end gap-3">
										<button
											type="button"
											onClick={closeCreateAudioVideo}
											disabled={creatingAudioVideo}
											className="px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-zinc-500 hover:text-white transition-colors"
										>
											Cancel
										</button>
										{videoName.trim() && visualObjectName && audioObjectName && !visualUploading && !audioUploading && (
											<button
												type="button"
												onClick={handleCreateAudioVideo}
												disabled={creatingAudioVideo}
												className="px-6 py-2 bg-white text-black text-[10px] font-bold uppercase tracking-widest hover:bg-zinc-200 disabled:opacity-50"
											>
												{creatingAudioVideo ? 'Creating…' : 'Create'}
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
					<div className="absolute inset-0 bg-black/80 backdrop-blur-sm" />
					<div className="absolute inset-0 grid place-items-center p-4">
						<div role="dialog" aria-modal="true" className="w-full max-w-md rounded-none border border-zinc-800 bg-black p-8 shadow-2xl">
							<h2 className="text-xl font-bold uppercase text-white mb-4">Upload in Progress</h2>
							<p className="text-sm font-medium text-zinc-400 mb-6 leading-relaxed">
								{uploading && `You have a video upload currently in progress (${Math.round(progress)}% complete).`}
								{visualUploading && !uploading && `You have a visual component upload in progress (${Math.round(visualProgress)}% complete).`}
								{audioUploading && !uploading && !visualUploading && `You have an audio component upload in progress (${Math.round(audioProgress)}% complete).`}
								{(visualUploading && audioUploading && !uploading) && `You have uploads in progress (Visual: ${Math.round(visualProgress)}%, Audio: ${Math.round(audioProgress)}%).`}
								{' '}If you navigate away now, the upload will be cancelled and you'll need to start over.
							</p>
							<p className="text-sm font-bold text-white mb-8">
								Are you sure you want to cancel the upload and leave this page?
							</p>
							<div className="flex justify-end gap-3">
								<button
									type="button"
									onClick={() => blocker?.reset?.()}
									className="px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-zinc-500 hover:text-white transition-colors"
								>
									Stay and Continue Upload
								</button>
								<button
									type="button"
									onClick={() => blocker?.proceed?.()}
									className="px-6 py-2 bg-rose-600 text-white text-[10px] font-bold uppercase tracking-widest hover:bg-rose-700"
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
