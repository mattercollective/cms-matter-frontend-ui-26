import { useEffect, useState, useRef } from 'react';
import { Loader2, Tv2, Search } from 'lucide-react';
import { getUserChannels, type ChannelItem } from '@/api/channels';

export default function UserChannels() {
	const [channels, setChannels] = useState<ChannelItem[] | null>(null);
	const [loading, setLoading] = useState<boolean>(true);
	const [error, setError] = useState<string | null>(null);
	const [search, setSearch] = useState('');
	const [debouncedSearch, setDebouncedSearch] = useState('');
	const debounceRef = useRef<number | null>(null);

	useEffect(() => {
		if (debounceRef.current) window.clearTimeout(debounceRef.current);
		debounceRef.current = window.setTimeout(() => setDebouncedSearch(search.trim()), 350) as unknown as number;
		return () => { if (debounceRef.current) window.clearTimeout(debounceRef.current); };
	}, [search]);

	async function loadChannels(q?: string) {
		setError(null);
		setLoading(true);
		try {
			const res = await getUserChannels(q ?? debouncedSearch);
			if (!res.ok || !res.data) {
				setError('Failed to load channels');
				setChannels([]);
			} else {
				setChannels(Array.isArray(res.data) ? res.data : []);
			}
		} catch (e: any) {
			setError(e?.message || 'Unexpected error');
			setChannels([]);
		} finally {
			setLoading(false);
		}
	}

	useEffect(() => {
		loadChannels();
	}, [debouncedSearch]);

	const renderCountText = () => {
		if (loading) return 'Loading…';
		const rows = Array.isArray(channels) ? channels : [];
		return `${rows.length} item${rows.length !== 1 ? 's' : ''}`;
	};

	return (
		<div className="w-full mx-auto p-6">
			<div className="mb-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
				<div className="flex items-center gap-3">
					<div className="h-10 w-10 rounded-xl bg-indigo-100 text-indigo-600 ring-1 ring-indigo-200 grid place-items-center dark:bg-indigo-600/20 dark:text-indigo-300 dark:ring-indigo-500/30">
						<Tv2 className="h-5 w-5" />
					</div>
					<div>
						<h1 className="text-xl font-semibold text-slate-800 dark:text-slate-100">Channels</h1>
						<p className="text-xs text-slate-500 dark:text-slate-400">Your accessible channels</p>
					</div>
				</div>
				<div className="flex items-center gap-3 w-full md:w-auto">
					<div className="relative flex-1 md:w-80">
						<Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500" />
						<input
							value={search}
							onChange={e => setSearch(e.target.value)}
							placeholder="Search channels…"
							className="w-full rounded-lg bg-white border border-slate-300 pl-9 pr-3 py-2 text-sm text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200 dark:placeholder-slate-500"
						/>
					</div>
				</div>
			</div>

			<div className="rounded-2xl border bg-white/70 backdrop-blur shadow-xl min-h-[300px] border-slate-200 dark:border-slate-800 dark:bg-slate-950/70">
				{/* Top summary */}
				<div className="flex items-center justify-between px-4 py-2 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
					<span>{renderCountText()}</span>
				</div>
				<div className="relative min-h-[240px] px-4 py-5">
					{loading && (
						<div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-white/60 dark:bg-slate-950/40 backdrop-blur-[1px] rounded-xl z-10" aria-busy="true">
							<Loader2 className="h-8 w-8 animate-spin text-indigo-600 dark:text-indigo-400" />
							<span className="text-xs font-medium text-slate-600 dark:text-slate-300 tracking-wide">Loading…</span>
						</div>
					)}

					{!loading && error && (
						<div className="py-10 text-center">
							<p className="text-sm text-red-600 dark:text-red-400 font-medium mb-3">{error}</p>
							<button
								onClick={() => loadChannels()}
								className="inline-flex items-center gap-2 rounded-md bg-red-600/90 hover:bg-red-600 text-white text-xs font-semibold px-3 py-1.5"
							>
								Retry
							</button>
						</div>
					)}

					{!loading && !error && channels && channels.length === 0 && (
						<div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">No channels found.</div>
					)}

					{!loading && !error && channels && channels.length > 0 && (
						<div className="overflow-x-auto overflow-y-visible">
							<table className="min-w-full text-sm">
								<thead>
									<tr className="text-left text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
										<th className="px-3 py-2 font-medium">ID</th>
										<th className="px-3 py-2 font-medium">Title</th>
										<th className="px-3 py-2 font-medium">Organization</th>
									</tr>
								</thead>
								<tbody>
									{channels.map((c) => {
										// Display organization name if available
										let orgDisplay = '—';
										if (c.organization && typeof c.organization === 'object') {
											orgDisplay = c.organization.name || c.organization.id || '—';
										} else if (typeof c.organization === 'string' && c.organization.length > 0) {
											orgDisplay = c.organization;
										} else if (c.organization_name) {
											orgDisplay = c.organization_name;
										}

										return (
											<tr key={c.id} className="border-b last:border-b-0 border-slate-100 dark:border-slate-800/70">
												<td className="px-3 py-2 text-slate-700 dark:text-slate-200 align-middle">
													<a 
														href={`https://www.youtube.com/channel/${c.id}`}
														target="_blank"
														rel="noopener noreferrer"
														className="text-slate-700 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-indigo-400"
													>
														{c.id}
													</a>
												</td>
												<td className="px-3 py-2 text-slate-700 dark:text-slate-200">
													<a 
														href={`https://www.youtube.com/channel/${c.id}`}
														target="_blank"
														rel="noopener noreferrer"
														className="flex items-center gap-3 text-slate-700 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-indigo-400"
													>
														{c.image_url ? (
															<img src={c.image_url} alt="" referrerPolicy="no-referrer" className="h-8 w-8 rounded object-cover bg-slate-200 dark:bg-slate-700" />
														) : (
															<div className="h-8 w-8 rounded bg-slate-200 dark:bg-slate-700" />
														)}
														<span className="truncate max-w-[40ch]" title={c.title}>{c.title}</span>
													</a>
												</td>
												<td className="px-3 py-2 text-slate-700 dark:text-slate-200 align-middle">
													<span className="text-slate-600 dark:text-slate-400" title={orgDisplay}>{orgDisplay}</span>
												</td>
											</tr>
										);
									})}
								</tbody>
							</table>
						</div>
					)}
				</div>
				{/* Bottom summary */}
				<div className="flex items-center justify-between gap-4 px-4 py-2 border-t border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-slate-900/50 text-xs text-slate-500 dark:text-slate-400">
					<span>{renderCountText()}</span>
				</div>
			</div>
		</div>
	);
}
