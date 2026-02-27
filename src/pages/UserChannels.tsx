import { useEffect, useState, useRef } from 'react';
import { Loader2, Tv2, Search, X } from 'lucide-react';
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
		<div className="w-full mx-auto p-8 bg-black min-h-screen text-zinc-300 font-sans selection:bg-orange-900 selection:text-white">
			<div className="mb-8 flex items-end justify-between border-b border-zinc-900 pb-6">
				<div>
					<h1 className="text-3xl font-bold text-white tracking-tight uppercase flex items-center gap-2">
						<span className="text-orange-600">YOUTUBE</span> CHANNELS
					</h1>
					<p className="text-[10px] font-bold text-zinc-500 tracking-[0.2em] mt-2 uppercase">Your accessible channels</p>
				</div>
			</div>

			<div className="mb-8 flex items-end gap-6">
				<div className="relative flex-1">
					<label className="block text-[10px] font-bold uppercase tracking-widest text-orange-600 mb-2">SEARCH</label>
					<div className="relative group">
						<Search className="absolute left-0 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500 group-focus-within:text-white transition-colors" />
						<input
							value={search}
							onChange={e => setSearch(e.target.value)}
							placeholder="SEARCH CHANNELS..."
							className="w-full bg-transparent border-b border-zinc-800 pl-8 pr-3 py-2 text-sm text-white placeholder-zinc-700 focus:outline-none focus:border-white transition-colors font-medium tracking-wide"
						/>
					</div>
				</div>
			</div>

			{search && (
				<div className="mb-4 flex items-center">
					<button
						onClick={() => {
							setSearch('');
							setDebouncedSearch('');
						}}
						className="text-[10px] font-bold uppercase tracking-widest text-rose-500 hover:text-rose-400 flex items-center gap-2 transition-colors"
					>
						<X className="h-3 w-3" />
						Clear Filters
					</button>
				</div>
			)}

			<div className="min-h-[300px]">
				<div className="px-1 py-4 mb-4">
					<div className="flex items-center justify-between text-zinc-500 font-medium text-xs tracking-wide uppercase">
						<span>{renderCountText()}</span>
					</div>
				</div>

				<div className="relative min-h-[240px]">
					{loading && (
						<div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/50 backdrop-blur-[1px] z-10" aria-busy="true">
							<Loader2 className="h-8 w-8 animate-spin text-orange-600" />
							<span className="text-xs font-bold text-zinc-500 uppercase tracking-widest">Loading…</span>
						</div>
					)}

					{!loading && error && (
						<div className="py-10 text-center">
							<p className="text-sm text-rose-500 font-bold uppercase tracking-wide mb-3">{error}</p>
							<button
								onClick={() => loadChannels()}
								className="inline-flex items-center gap-2 bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold uppercase tracking-widest px-4 py-2"
							>
								Retry
							</button>
						</div>
					)}

					{!loading && !error && channels && channels.length === 0 && (
						<div className="py-10 text-center text-sm text-zinc-600 font-bold uppercase tracking-wide">No channels found.</div>
					)}

					{!loading && !error && channels && channels.length > 0 && (
						<div className="overflow-x-auto overflow-y-visible">
							<table className="min-w-full text-sm">
								<thead>
									<tr className="text-left border-b border-zinc-900">
										<th className="px-3 py-4 font-bold text-[10px] uppercase tracking-widest text-orange-600">ID</th>
										<th className="px-3 py-4 font-bold text-[10px] uppercase tracking-widest text-orange-600">Network</th>
										<th className="px-3 py-4 font-bold text-[10px] uppercase tracking-widest text-orange-600">Title</th>
										<th className="px-3 py-4 font-bold text-[10px] uppercase tracking-widest text-orange-600">Organization</th>
									</tr>
								</thead>
								<tbody className="divide-y divide-zinc-900">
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
											<tr key={c.id} className="group hover:bg-zinc-900/50 transition-colors">
												<td className="px-3 py-4 text-zinc-300 align-middle font-mono text-xs">
													<a 
														href={`https://www.youtube.com/channel/${c.id}`}
														target="_blank"
														rel="noopener noreferrer"
														className="text-zinc-400 hover:text-white transition-colors"
													>
														{c.id}
													</a>
												</td>
												<td className="px-3 py-4 text-zinc-400 align-middle text-xs">
													{(() => {
														if (c.network === 'znErcrlfZBTs3Fww25R5Ag') {
															return <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-purple-500/10 text-purple-400 border border-purple-500/20">Music</span>;
														}
														if (c.network === 'J8g7R47ksUHF78DMrbZXYw') {
															return <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">Entertainment</span>;
														}
														if (c.network === '5GENvxr7VzphcktCfUM06Q') {
															return <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-blue-500/10 text-blue-400 border border-blue-500/20">Affiliate</span>;
														}
														if (c.network === 'MjvkwLDytS3jM7M22BkMWg') {
															return <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-pink-500/10 text-pink-400 border border-pink-500/20">Music 2</span>;
														}
														return c.network || <span className="opacity-30">-</span>;
													})()}
												</td>
												<td className="px-3 py-4 text-white">
													<a 
														href={`https://www.youtube.com/channel/${c.id}`}
														target="_blank"
														rel="noopener noreferrer"
														className="flex items-center gap-4 text-white hover:text-orange-500 transition-colors"
													>
														{c.image_url ? (
															<img src={c.image_url} alt="" referrerPolicy="no-referrer" className="h-10 w-10 bg-zinc-800 object-cover" />
														) : (
															<div className="h-10 w-10 bg-zinc-800 flex items-center justify-center">
																<Tv2 className="h-5 w-5 text-zinc-600" />
															</div>
														)}
														<span className="font-bold uppercase tracking-wide truncate max-w-[40ch]" title={c.title}>{c.title}</span>
													</a>
												</td>
												<td className="px-3 py-4 text-zinc-400 align-middle">
													<span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500" title={orgDisplay}>{orgDisplay}</span>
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
				<div className="px-1 py-4">
					<div className="flex items-center justify-between text-zinc-500 font-medium text-xs tracking-wide uppercase">
						<span>{renderCountText()}</span>
					</div>
				</div>
			</div>
		</div>
	);
}
