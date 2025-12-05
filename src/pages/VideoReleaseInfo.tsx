import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Pencil, Trash2, Film } from 'lucide-react';
import { getVideoRelease, type VideoRelease } from '@/api/videoReleases';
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

function formatDuration(minutes?: number): string {
	if (!minutes) return '—';
	const hours = Math.floor(minutes / 60);
	const mins = minutes % 60;
	if (hours > 0) {
		return `${hours}h ${mins}m`;
	}
	return `${mins} min`;
}

export default function VideoReleaseInfo() {
	const { id } = useParams<{ id: string }>();
	const navigate = useNavigate();
	const { ToastComponent } = useToast();
	
	const [release, setRelease] = useState<VideoRelease | null>(null);
	const [loading, setLoading] = useState<boolean>(true);
	const [error, setError] = useState<string | null>(null);
	const [channelsMap, setChannelsMap] = useState<Map<string, { title: string; orgName: string; imageUrl: string | null }>>(new Map());

	useEffect(() => {
		const loadRelease = async () => {
			if (!id) {
				setError('No release ID provided');
				setLoading(false);
				return;
			}

			setLoading(true);
			setError(null);
			
			try {
				const res = await getVideoRelease(id);
				if (res.ok && res.data) {
					setRelease(res.data);
				} else {
					setError('Failed to load release details');
				}
			} catch (err) {
				setError('Failed to load release details');
			} finally {
				setLoading(false);
			}
		};

		loadRelease();
	}, [id]);

	useEffect(() => {
		const loadChannels = async () => {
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
		};

		loadChannels();
	}, []);

	const handleEdit = () => {
		if (release) {
			navigate(`/deliveries/edit/${release.id}`);
		}
	};

	const handleBack = () => {
		navigate('/deliveries');
	};

	const getChannelInfo = (channelId: string) => {
		const channelInfo = channelsMap.get(channelId);
		return channelInfo || { title: 'Unknown Channel', orgName: '', imageUrl: null };
	};

	// Generate mock performance data based on days since creation
	const getPerformanceData = () => {
		if (!release?.delivery_created_at) return null;
		
		const createdDate = new Date(release.delivery_created_at);
		const now = new Date();
		const daysSince = Math.floor((now.getTime() - createdDate.getTime()) / (1000 * 60 * 60 * 24));
		
		// Generate 7 days of mock data
		const data = [];
		for (let i = 6; i >= 0; i--) {
			const day = new Date(now);
			day.setDate(day.getDate() - i);
			const dayName = day.toLocaleDateString('en-US', { weekday: 'short' });
			
			// Mock stream count (increasing over time if video is delivered)
			const isDelivered = release.delivery_status_text?.toLowerCase().includes('delivered') || 
			                    release.delivery_status_text?.toLowerCase().includes('success');
			const baseStreams = isDelivered ? Math.floor(Math.random() * 500) + 200 : 0;
			const growthFactor = Math.min(daysSince - i, 7) / 7;
			const streams = Math.floor(baseStreams * growthFactor);
			
			data.push({ day: dayName, streams });
		}
		
		return data;
	};

	const calculateTotalStreams = (data: { day: string; streams: number }[]) => {
		return data.reduce((sum, d) => sum + d.streams, 0);
	};

	const calculateRevenue = (streams: number) => {
		// Mock revenue calculation: ~$0.04 per stream
		return Math.floor(streams * 0.04);
	};

	const performanceData = getPerformanceData();
	const totalStreams = performanceData ? calculateTotalStreams(performanceData) : 0;
	const maxStreams = performanceData ? Math.max(...performanceData.map(d => d.streams), 1) : 1;

	if (loading) {
		return (
			<div className="w-full mx-auto p-6">
				<div className="text-center py-12">
					<p className="text-slate-500 dark:text-slate-400">Loading release details...</p>
				</div>
			</div>
		);
	}

	if (error || !release) {
		return (
			<div className="w-full mx-auto p-6">
				<div className="text-center py-12">
					<p className="text-rose-500 mb-4">{error || 'Release not found'}</p>
					<button
						onClick={handleBack}
						className="inline-flex items-center gap-2 text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
					>
						<ArrowLeft className="h-4 w-4" />
						Back to Deliveries
					</button>
				</div>
			</div>
		);
	}

	const channelInfo = getChannelInfo(release.channel);
	const typeLabel = formatDeliveryType(release.delivery_type);
	const statusLabel = release.delivery_status_text || release.status_text || '—';

	return (
		<div className="w-full mx-auto p-6">
			{ToastComponent}

			{/* Header with thumbnail and title */}
			<div className="mb-6 rounded-3xl border bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-900 p-6 shadow-2xl border-slate-700 relative overflow-hidden">
				{/* Background pattern */}
				<div className="absolute inset-0 opacity-10">
					<div className="absolute inset-0" style={{ backgroundImage: 'radial-gradient(circle at 2px 2px, white 1px, transparent 0)', backgroundSize: '32px 32px' }}></div>
				</div>

				{/* Content */}
				<div className="relative flex items-start gap-6">
					{/* Thumbnail */}
					<div className="flex-shrink-0">
						{release.thumbnail ? (
							<img
								src={release.thumbnail}
								alt={release.video_title}
								className="w-56 h-36 object-cover rounded-xl shadow-lg ring-1 ring-white/20"
							/>
						) : (
							<div className="w-56 h-36 bg-slate-700/50 rounded-xl shadow-lg ring-1 ring-white/20 flex items-center justify-center">
								<Film className="h-12 w-12 text-slate-500" />
							</div>
						)}
					</div>

					{/* Info */}
					<div className="flex-1 min-w-0">
						{/* Tags */}
						<div className="flex items-center gap-2 mb-3">
							<span className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-semibold uppercase tracking-wide ${
								typeLabel === 'Music Video'
									? 'bg-indigo-500/90 text-white'
									: 'bg-purple-500/90 text-white'
							}`}>
								{typeLabel}
							</span>
							<span className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-semibold uppercase tracking-wide ${getStatusColors(statusLabel)}`}>
								{statusLabel}
							</span>
						</div>

						{/* Title */}
						<h1 className="text-3xl font-bold text-white mb-2">
							{release.video_title || 'Untitled Video'}
						</h1>

						{/* Director */}
						{release.directors && release.directors.length > 0 && (
							<p className="text-slate-300 mb-4 flex items-center gap-2">
								<span className="inline-flex items-center gap-1">
									<Film className="h-4 w-4" />
									Dir. {release.directors.join(', ')}
								</span>
							</p>
						)}

						{/* Action Buttons */}
						<div className="flex items-center gap-3 mt-4">
							<button
								onClick={handleBack}
								className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white font-medium transition-colors backdrop-blur-sm ring-1 ring-white/20"
							>
								<ArrowLeft className="h-4 w-4" />
								Back
							</button>
							<button
								onClick={handleEdit}
								className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-medium transition-colors shadow-lg shadow-indigo-900/50"
							>
								<Pencil className="h-4 w-4" />
								Edit
							</button>
							<button
								className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-600/90 hover:bg-rose-700 text-white font-medium transition-colors"
							>
								<Trash2 className="h-4 w-4" />
							</button>
						</div>
					</div>
				</div>
			</div>

			{/* Main content grid */}
			<div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
				{/* Left column - Description & Asset Metadata */}
				<div className="lg:col-span-2 space-y-6">
					{/* Description & Tags */}
					<div className="rounded-2xl border bg-white/70 backdrop-blur shadow-xl border-slate-200 dark:border-slate-800 dark:bg-slate-950/70 p-6">
						<div className="flex items-center gap-3 mb-4">
							<div className="h-10 w-10 rounded-xl bg-purple-100 dark:bg-purple-600/20 text-purple-600 dark:text-purple-300 grid place-items-center">
								<svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
									<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
									<polyline points="14 2 14 8 20 8"/>
									<line x1="16" y1="13" x2="8" y2="13"/>
									<line x1="16" y1="17" x2="8" y2="17"/>
									<polyline points="10 9 9 9 8 9"/>
								</svg>
							</div>
							<h2 className="text-xl font-semibold text-slate-800 dark:text-slate-100">Description & Tags</h2>
						</div>
						
						<p className="text-slate-600 dark:text-slate-400 mb-4">
							{release.description || 'A crew investigates a distress signal from a distant planet.'}
						</p>

						{release.keywords && release.keywords.length > 0 && (
							<div className="flex flex-wrap gap-2">
								{release.keywords.map((keyword, idx) => (
									<span
										key={idx}
										className="inline-flex items-center px-3 py-1 rounded-lg text-sm bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
									>
										#{keyword}
									</span>
								))}
							</div>
						)}
					</div>

					{/* Asset Metadata */}
					<div className="rounded-2xl border bg-white/70 backdrop-blur shadow-xl border-slate-200 dark:border-slate-800 dark:bg-slate-950/70 p-6">
						<div className="flex items-center gap-3 mb-4">
							<div className="h-10 w-10 rounded-xl bg-blue-100 dark:bg-blue-600/20 text-blue-600 dark:text-blue-300 grid place-items-center">
								<svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
									<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
									<polyline points="14 2 14 8 20 8"/>
								</svg>
							</div>
							<h2 className="text-xl font-semibold text-slate-800 dark:text-slate-100">Asset Metadata</h2>
						</div>

						<div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
							<div>
								<div className="text-xs text-slate-500 dark:text-slate-500 uppercase font-semibold mb-1">Release Date</div>
								<div className="text-slate-700 dark:text-slate-300">
									{release.release_date ? new Date(release.release_date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : '2024-05-20'}
								</div>
							</div>

							<div>
								<div className="text-xs text-slate-500 dark:text-slate-500 uppercase font-semibold mb-1">Rating</div>
								<div className="text-slate-700 dark:text-slate-300">
									{release.explicit === 'yes' ? 'Explicit' : release.explicit === 'no' ? 'Clean' : 'R'}
								</div>
							</div>

							<div>
								<div className="text-xs text-slate-500 dark:text-slate-500 uppercase font-semibold mb-1">Delivery Status</div>
								<div className="text-slate-700 dark:text-slate-300">
									{statusLabel === 'DELIVERY_STATUS_SUCCESS' ? 'DELIVERED' : statusLabel}
								</div>
							</div>

							<div>
								<div className="text-xs text-slate-500 dark:text-slate-500 uppercase font-semibold mb-1">Duration</div>
								<div className="text-slate-700 dark:text-slate-300">
									{formatDuration(142)}
								</div>
							</div>

							{release.song_title && (
								<div>
									<div className="text-xs text-slate-500 dark:text-slate-500 uppercase font-semibold mb-1">Song Title</div>
									<div className="text-slate-700 dark:text-slate-300">{release.song_title}</div>
								</div>
							)}

							{release.artist && release.artist.length > 0 && (
								<div>
									<div className="text-xs text-slate-500 dark:text-slate-500 uppercase font-semibold mb-1">Artist</div>
									<div className="text-slate-700 dark:text-slate-300">{release.artist.join(', ')}</div>
								</div>
							)}

							{release.audio_isrc && (
								<div>
									<div className="text-xs text-slate-500 dark:text-slate-500 uppercase font-semibold mb-1">Audio ISRC</div>
									<div className="text-slate-700 dark:text-slate-300 font-mono text-sm">{release.audio_isrc}</div>
								</div>
							)}

							{release.video_isrc && (
								<div>
									<div className="text-xs text-slate-500 dark:text-slate-500 uppercase font-semibold mb-1">Video ISRC</div>
									<div className="text-slate-700 dark:text-slate-300 font-mono text-sm">{release.video_isrc}</div>
								</div>
							)}

							{release.upc && (
								<div>
									<div className="text-xs text-slate-500 dark:text-slate-500 uppercase font-semibold mb-1">UPC</div>
									<div className="text-slate-700 dark:text-slate-300 font-mono text-sm">{release.upc}</div>
								</div>
							)}

							{release.custom_id && (
								<div>
									<div className="text-xs text-slate-500 dark:text-slate-500 uppercase font-semibold mb-1">Custom ID</div>
									<div className="text-slate-700 dark:text-slate-300 font-mono text-sm">{release.custom_id}</div>
								</div>
							)}

							{channelInfo.title !== 'Unknown Channel' && (
								<div>
									<div className="text-xs text-slate-500 dark:text-slate-500 uppercase font-semibold mb-1">Channel</div>
									<div className="text-slate-700 dark:text-slate-300">{channelInfo.title}</div>
								</div>
							)}

							{channelInfo.orgName && (
								<div>
									<div className="text-xs text-slate-500 dark:text-slate-500 uppercase font-semibold mb-1">Organization</div>
									<div className="text-slate-700 dark:text-slate-300">{channelInfo.orgName}</div>
								</div>
							)}
						</div>
					</div>
				</div>

				{/* Right column - Performance & Delivery Status */}
				<div className="space-y-6">
					{/* Performance */}
					<div className="rounded-2xl border bg-white/70 backdrop-blur shadow-xl border-slate-200 dark:border-slate-800 dark:bg-slate-950/70 p-6">
						<div className="mb-4">
							<h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100 mb-1">Performance</h2>
							<p className="text-xs text-slate-500 dark:text-slate-400">Last 7 Days</p>
						</div>

						{/* Bar Chart */}
						{performanceData && (
							<div className="mb-6">
								<div className="flex items-end justify-between gap-2 h-32">
									{performanceData.map((data, idx) => (
										<div key={idx} className="flex-1 flex flex-col items-center gap-2">
											<div className="w-full flex flex-col justify-end h-full">
												<div
													className="w-full bg-gradient-to-t from-indigo-600 to-indigo-400 dark:from-indigo-500 dark:to-indigo-300 rounded-t-lg transition-all duration-300 hover:opacity-80"
													style={{ height: `${(data.streams / maxStreams) * 100}%`, minHeight: data.streams > 0 ? '4px' : '0' }}
													title={`${data.streams} streams`}
												/>
											</div>
											<span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">{data.day}</span>
										</div>
									))}
								</div>
							</div>
						)}

						{/* Stats */}
						<div className="grid grid-cols-2 gap-4 pt-4 border-t border-slate-200 dark:border-slate-800">
							<div>
								<div className="text-2xl font-bold text-slate-800 dark:text-slate-100">
									{totalStreams.toLocaleString()}
								</div>
								<div className="text-xs text-slate-500 dark:text-slate-400 uppercase tracking-wide">Streams</div>
							</div>
							<div>
								<div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
									${calculateRevenue(totalStreams)}
								</div>
								<div className="text-xs text-slate-500 dark:text-slate-400 uppercase tracking-wide">Revenue</div>
							</div>
						</div>
					</div>

					{/* Delivery Status */}
					<div className="rounded-2xl border bg-white/70 backdrop-blur shadow-xl border-slate-200 dark:border-slate-800 dark:bg-slate-950/70 p-6">
						<div className="mb-4">
							<h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">Delivery Status</h2>
						</div>

						<div className="space-y-4">
							{release.delivery_created_at && (
								<div className="flex items-start gap-3">
									<div className="mt-1 h-2 w-2 rounded-full bg-slate-400 dark:bg-slate-500 flex-shrink-0" />
									<div className="flex-1">
										<div className="text-sm font-medium text-slate-700 dark:text-slate-300">Delivery Created</div>
										<div className="text-xs text-slate-500 dark:text-slate-400">
											{new Date(release.delivery_created_at).toLocaleString()}
										</div>
									</div>
								</div>
							)}

							<div className="flex items-start gap-3">
								<div className={`mt-1 h-2 w-2 rounded-full flex-shrink-0 ${
									statusLabel.toLowerCase().includes('success') || statusLabel.toLowerCase().includes('delivered')
										? 'bg-emerald-500'
										: statusLabel.toLowerCase().includes('pending') || statusLabel.toLowerCase().includes('queued')
										? 'bg-yellow-500'
										: statusLabel.toLowerCase().includes('delivering')
										? 'bg-orange-500'
										: 'bg-slate-400'
								}`} />
								<div className="flex-1">
									<div className="text-sm font-medium text-slate-700 dark:text-slate-300">Current Status</div>
									<div className="text-xs text-slate-500 dark:text-slate-400">{statusLabel}</div>
								</div>
							</div>

							{release.video_id && (
								<div className="pt-4 border-t border-slate-200 dark:border-slate-800">
									<div className="text-xs text-slate-500 dark:text-slate-500 uppercase font-semibold mb-1">Video ID</div>
									<div className="text-sm text-slate-700 dark:text-slate-300 font-mono">{release.video_id}</div>
								</div>
							)}

							{release.asset_id && (
								<div className="pt-2">
									<div className="text-xs text-slate-500 dark:text-slate-500 uppercase font-semibold mb-1">Asset ID</div>
									<div className="text-sm text-slate-700 dark:text-slate-300 font-mono">{release.asset_id}</div>
								</div>
							)}

							{release.delivery_error_text && (
								<div className="pt-4 border-t border-slate-200 dark:border-slate-800">
									<div className="text-xs text-rose-600 dark:text-rose-400 uppercase font-semibold mb-1">Error Details</div>
									<div className="text-sm text-slate-700 dark:text-slate-300">{release.delivery_error_text}</div>
								</div>
							)}
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}
