import { UploadCloud, Video, Library } from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useBlocker } from 'react-router-dom';
import { getCookie } from '@/api/data';
import { uploadToSignedUrlWithProgress } from '@/api/matterAssets';
import { getContentLibrary, type ContentLibraryItem, getSignedVideoDownload, deleteContentLibraryItem, updateContentLibraryItemName } from '@/api/contentLibrary';

// Simple in-memory cache to avoid re-requesting signed URLs for previews
const videoUrlCache = new Map<string, string>();

const VideoPreview = React.memo(function VideoPreview({ filepath }: { filepath: string }) {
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

export default function ContentLibrary() {
	const getFilenameFromPath = useCallback((fp: string): string => {
		if (!fp) return '';
		try {
			// Remove URL query/fragment if present
			const clean = fp.split('?')[0].split('#')[0];
			// Handle gs://, s3://, or normal paths; split by both / and \\.
			const parts = clean.split(/[\\/]/);
			let name = parts[parts.length - 1] || '';
			try { name = decodeURIComponent(name); } catch {}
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
	const fileInputRef = useRef<HTMLInputElement | null>(null);
	const [uploading, setUploading] = useState(false);
	const [progress, setProgress] = useState(0);
	const [status, setStatus] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [items, setItems] = useState<ContentLibraryItem[]>([]);
	const [loadingItems, setLoadingItems] = useState<boolean>(true);
	const [itemsError, setItemsError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
	const [selectedMonthYear, setSelectedMonthYear] = useState<string>('all');
	const [orderBy, setOrderBy] = useState<string>('updated_at');
  const debounceRef = useRef<number | null>(null);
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

	// Block navigation when upload is in progress
	const blocker = useBlocker(uploading);

	const loadItems = useCallback(async (q?: string, order?: string) => {
		setLoadingItems(true);
		setItemsError(null);
		const method = order === 'name' ? 'asc' : undefined;
		const res = await getContentLibrary(q, order, method);
		if (res.ok && Array.isArray(res.data)) {
			setItems(res.data);
		} else {
			setItems([]);
			setItemsError('Failed to load content');
		}
		setLoadingItems(false);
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
		
		loadItems(searchQuery, orderBy);
	}, [debouncedSearch, selectedMonthYear, orderBy, loadItems]);

	const handleClickUpload = useCallback(() => {
		fileInputRef.current?.click();
	}, []);

	const handleFileSelected = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
		const file = e.target.files?.[0];
		if (!file) return;

		setUploading(true);
		setProgress(0);
		setStatus('Analyzing video…');
		setError(null);

		try {
			// Calculate video duration
			const duration = await new Promise<number>((resolve, reject) => {
				const video = document.createElement('video');
				video.preload = 'metadata';
				
				video.onloadedmetadata = () => {
					window.URL.revokeObjectURL(video.src);
					resolve(video.duration);
				};
				
				video.onerror = () => {
					window.URL.revokeObjectURL(video.src);
					reject(new Error('Failed to load video metadata'));
				};
				
				video.src = window.URL.createObjectURL(file);
			});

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
					duration: Math.round(duration) 
				}),
			});
			if (!finalizeRes.ok) {
				throw new Error('Failed to finalize upload');
			}

			setProgress(100);
			setStatus('Upload complete');
			// refresh list
			await loadItems(debouncedSearch, orderBy);
		} catch (err: any) {
			setError(err?.message || 'Unexpected error');
			setStatus(null);
		} finally {
			setUploading(false);
			// Reset the input so the same file can be selected again if needed
			if (fileInputRef.current) fileInputRef.current.value = '';
		}
	}, [debouncedSearch, orderBy]);

		const handleDelete = useCallback(async (id?: string | number): Promise<boolean> => {
			if (id == null) return false;
		setItemsError(null);
		setDeletingIds(prev => new Set(prev).add(id));
		try {
			const res = await deleteContentLibraryItem(id);
			if (res.ok) {
				setItems(prev => prev.filter(it => it.id !== id));
					return true;
				} else {
					setItemsError('Failed to delete item');
					return false;
				}
		} catch {
				setItemsError('Failed to delete item');
				return false;
		} finally {
			setDeletingIds(prev => {
				const next = new Set(prev);
				next.delete(id);
				return next;
			});
		}
		}, []);

		const openDelete = useCallback((item: ContentLibraryItem) => {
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
			else setDeleteError('Failed to delete item');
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

			{/* Top action: Upload Video */}
			<div className="mb-6">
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

				<input
					ref={fileInputRef}
					type="file"
					accept="video/*"
					className="hidden"
					onChange={handleFileSelected}
				/>

				{/* Screen-reader status updates for accessibility (keeps status/error in use) */}
				{(status || error) && (
					<p className="sr-only" aria-live="polite">{error ? `Error: ${error}` : status}</p>
				)}
			</div>

			{/* Search bar and Month/Year Filter */}
			<div className="mb-4 flex gap-3">
				<div className="relative flex-1">
					<svg className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
					<input
						value={search}
						onChange={(e) => setSearch(e.target.value)}
						placeholder="Search videos…"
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
				<div className="flex items-center gap-2">
					<label htmlFor="order-by-filter" className="text-sm font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
						Ordered by:
					</label>
					<select
						id="order-by-filter"
						value={orderBy}
						onChange={(e) => setOrderBy(e.target.value)}
						className="min-w-[180px] rounded-lg bg-white border border-slate-300 px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200"
					>
						<option value="updated_at">Last Updated Date</option>
						<option value="created_at">Created Date</option>
						<option value="name">Name</option>
					</select>
				</div>
			</div>			{/* Cards container */}
			<div className="rounded-2xl border bg-white/70 backdrop-blur shadow-xl min-h-[300px] border-slate-200 dark:border-slate-800 dark:bg-slate-950/70">
				<div className="px-4 py-2 border-b border-slate-200 dark:border-slate-800">
					<div className="text-xs text-slate-500 dark:text-slate-400">Content Library</div>
				</div>

				<div className="p-4">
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
						<div className="text-sm text-slate-500 dark:text-slate-400">No content yet.</div>
					) : (
						<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
							{items.map((item) => (
								<div key={(item.id ?? item.filepath) as React.Key} className="group rounded-xl border border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-slate-900/60 p-4 shadow-sm hover:shadow-md transition-shadow">
									<div className="flex flex-col gap-2">
										<VideoPreview filepath={item.filepath} />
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
										</div>
										<div className="mt-3 flex items-center gap-2">
											<button
												type="button"
												onClick={() => openRename(item)}
												className="inline-flex items-center rounded-lg border border-slate-300 bg-white/70 px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm hover:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-400/50 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-200 dark:hover:bg-slate-800/70"
											>
												Change Name
											</button>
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
										</div>
									</div>
										</div>
							))}
						</div>
					)}
				</div>

				<div className="px-4 py-2 border-t border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-slate-900/50 text-xs text-slate-500 dark:text-slate-400" />
			</div>

			{/* Rename Modal */}
			{renameOpen && (
				<div className="fixed inset-0 z-40">
					<div className="absolute inset-0 bg-black/40" onClick={closeRename} />
					<div className="absolute inset-0 grid place-items-center p-4">
						<div role="dialog" aria-modal="true" className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-4 shadow-xl dark:border-slate-700 dark:bg-slate-900">
							<h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Change Name</h2>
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
