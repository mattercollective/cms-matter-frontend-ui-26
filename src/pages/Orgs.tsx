import { useState, useMemo } from 'react';
import { Building2, ChevronRight, ChevronDown, FolderTree, Plus, Search } from 'lucide-react';

// Sample org data (existing)
const orgs = [
	{
		"id": "36375816-2f36-4f0e-b590-d2886da425bd",
		"name": "Country Road",
		"created_at": "2025-08-18T00:52:55.484556+00:00",
		"updated_at": "2025-08-18T00:52:55.484556+00:00",
		"parent": "",
		"children": []
	},
	{
		"id": "aa56d66b-f814-44b2-954b-27e5f05b86b0",
		"name": "Disruptor Comedy",
		"created_at": "2025-09-07T20:53:44.226735+00:00",
		"updated_at": "2025-09-07T20:53:44.226735+00:00",
		"parent": "",
		"children": []
	},
	{
		"id": "e4a00388-99cd-4fb8-9a7b-b7bab74ae6e0",
		"name": "Matter Collective",
		"created_at": "2025-08-16T04:42:04.876247+00:00",
		"updated_at": "2025-08-16T04:42:04.876247+00:00",
		"parent": "",
		"children": []
	},
	{
		"id": "6af53c61-c304-4a90-90fb-99f0951dd56d",
		"name": "Rebel Creator Services",
		"created_at": "2025-08-17T22:07:41.02645+00:00",
		"updated_at": "2025-08-17T22:07:41.02645+00:00",
		"parent": "",
		"children": [
			{
				"id": "990af321-c689-4248-919c-0faa412669c4",
				"name": "Another One",
				"created_at": "2025-08-22T01:32:22.66927+00:00",
				"updated_at": "2025-08-22T01:32:22.66927+00:00",
				"parent": "6af53c61-c304-4a90-90fb-99f0951dd56d",
				"children": [
                    {
                        "id": "6af53c61-c304-4a90-90fb-99f0951dd563",
		                "name": "Final time",
		                "created_at": "2025-08-17T22:07:41.02645+00:00",
		                "updated_at": "2025-08-17T22:07:41.02645+00:00",
		                "parent": "",
		                "children": []
                    }
                ]
			},
			{
				"id": "d996151a-21b8-4484-9b24-66bc373da9a8",
				"name": "REN",
				"created_at": "2025-08-18T01:07:07.670473+00:00",
				"updated_at": "2025-08-18T01:07:07.670473+00:00",
				"parent": "6af53c61-c304-4a90-90fb-99f0951dd56d",
				"children": []
			}
		]
	},
	{
		"id": "1ba3cee8-e9c3-429a-96be-1f4bf80ff958",
		"name": "TBN",
		"created_at": "2025-08-18T00:55:15.937304+00:00",
		"updated_at": "2025-08-18T00:55:15.937304+00:00",
		"parent": "",
		"children": []
	},
	{
		"id": "c35c489b-0710-4eed-8dc5-734759b56b56",
		"name": "Ten2",
		"created_at": "2025-08-18T00:53:53.140948+00:00",
		"updated_at": "2025-08-18T00:53:53.140948+00:00",
		"parent": "",
		"children": []
	}
];

// --- Types ---
interface OrgNode {
	id: string; name: string; created_at: string; updated_at: string; parent: string; children: OrgNode[];
}

// --- Helpers ---
const idToOrg: Record<string, OrgNode> = Object.create(null);
(orgs as OrgNode[]).forEach(o => { idToOrg[o.id] = o as OrgNode; });
const roots: OrgNode[] = (orgs as OrgNode[]).filter(o => !o.parent);

// Row component
function OrgRow({ org, depth, collapsed, toggle }: { org: OrgNode; depth: number; collapsed: Record<string, boolean>; toggle: (id: string) => void; }) {
	const hasChildren = org.children && org.children.length > 0;
	const isCollapsed = collapsed[org.id];
	const iconClasses = depth === 0
		? 'h-9 w-9 shrink-0 grid place-items-center rounded-lg bg-indigo-600/90 ring-1 ring-indigo-400/30 text-white'
		: depth === 1
			? 'h-9 w-9 shrink-0 grid place-items-center rounded-lg bg-indigo-500/80 ring-1 ring-indigo-400/30 text-white'
			: 'h-9 w-9 shrink-0 grid place-items-center rounded-lg bg-indigo-400/70 ring-1 ring-indigo-300/30 text-white';

	// Use left padding for indentation so row width stays within container
	const paddingLeft = 12 + depth * 24; // base 12px + depth * 24px

	return (
		<div className="group relative">
			<div
				className={[
					// Base row styles with light & dark theme
					'flex items-center w-full rounded-lg border transition-colors',
					'bg-white/70 border-slate-200 hover:bg-slate-50', // light
					'dark:border-slate-800/70 dark:bg-slate-900/60 dark:hover:bg-slate-800/60', // dark
					'py-2 gap-3 text-sm pr-3'
				].join(' ')}
				style={{ paddingLeft }}
			>
				<button
					onClick={() => hasChildren && toggle(org.id)}
					aria-label={hasChildren ? (isCollapsed ? 'Expand' : 'Collapse') : 'No children'}
					className={[
						'h-6 w-6 flex items-center justify-center rounded-md',
						hasChildren ? 'text-slate-500 hover:text-slate-800 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-700/60' : 'text-slate-400 dark:text-slate-600'
					].join(' ')}
				>
					{hasChildren && (isCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />)}
				</button>
				<div className={iconClasses}><Building2 className="h-5 w-5" /></div>
				<div className="flex flex-col min-w-0">
					<span className="font-medium text-slate-800 dark:text-slate-100 truncate">{org.name}</span>
					<span className="text-xs flex items-center gap-2 text-slate-500 dark:text-slate-400">
						<span>Created {new Date(org.created_at).toLocaleDateString()}</span>
						<span className="opacity-40">•</span>
						<span>Updated {new Date(org.updated_at).toLocaleDateString()}</span>
						{org.parent && <><span className="opacity-40">•</span><span className="truncate">Child of {idToOrg[org.parent]?.name || org.parent}</span></>}
					</span>
				</div>
				{hasChildren && (
					<span className="ml-auto text-[10px] uppercase tracking-wide rounded-full bg-slate-200 text-slate-600 dark:bg-slate-700/60 dark:text-slate-300 px-2 py-1">{org.children.length} child{org.children.length !== 1 && 'ren'}</span>
				)}
			</div>
		</div>
	);
}

// Main component
export default function Orgs() {
	const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
	const [search, setSearch] = useState(''); // placeholder state (no filtering yet)
	const toggle = (id: string) => setCollapsed(c => ({ ...c, [id]: !c[id] }));

	const flatTree = useMemo(() => {
		const rows: { org: OrgNode; depth: number }[] = [];
		const walk = (node: OrgNode, depth: number) => {
			rows.push({ org: node, depth });
			if (collapsed[node.id]) return;
			node.children?.forEach(child => walk(child, depth + 1));
		};
		roots.forEach(r => walk(r, 0));
		return rows;
	}, [collapsed]);

	return (
		<div className="w-full mx-auto p-6">
			<div className="mb-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
				<div className="flex items-center gap-3">
					<div className="h-10 w-10 rounded-xl bg-indigo-100 text-indigo-600 ring-1 ring-indigo-200 grid place-items-center dark:bg-indigo-600/20 dark:text-indigo-300 dark:ring-indigo-500/30">
						<FolderTree className="h-5 w-5" />
					</div>
					<div>
						<h1 className="text-xl font-semibold text-slate-800 dark:text-slate-100">Organization Tree</h1>
						<p className="text-xs text-slate-500 dark:text-slate-400">Explore hierarchical relationships between organizations</p>
					</div>
				</div>
				<div className="flex items-center justify-end">
					<button
						type="button"
						className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium px-4 py-2 shadow focus:outline-none focus:ring-2 focus:ring-indigo-400/70 dark:bg-indigo-600/80 dark:hover:bg-indigo-600"
					>
						<Plus className="h-4 w-4" />
						Create Organization
					</button>
				</div>
			</div>
			<div className="w-full rounded-2xl border bg-white/70 backdrop-blur px-4 py-5 shadow-xl min-h-[300px] border-slate-200 dark:border-slate-800 dark:bg-slate-950/70">
				{/* Toolbar */}
				<div className="mb-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
					<div className="flex items-center gap-3 flex-1 w-full">
						<div className="relative flex-1">
							<Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-slate-500" />
							<input
								value={search}
								onChange={e => setSearch(e.target.value)}
								placeholder="Search organizations... (UI only)"
								className="w-full rounded-lg bg-white border border-slate-300 pl-9 pr-3 py-2 text-sm text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500/60 dark:bg-slate-900/70 dark:border-slate-700/60 dark:text-slate-200 dark:placeholder-slate-500"
							/>
						</div>
						<button
							type="button"
							className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium px-4 py-2 shadow focus:outline-none focus:ring-2 focus:ring-indigo-400/40 dark:border-slate-700/70 dark:bg-slate-800/40 dark:hover:bg-slate-800/70 dark:text-slate-200"
						>
							{/* simple download icon */}
							<svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>
							Download CSV
						</button>
					</div>
					<div className="flex items-center gap-2 self-start md:self-auto">
						<button
							onClick={() => setCollapsed({})}
							className="text-xs text-indigo-600 hover:text-indigo-800 transition px-2 py-1 rounded-md hover:bg-indigo-100 dark:text-indigo-300 dark:hover:text-white dark:hover:bg-indigo-600/30"
						>Reset Collapse</button>
					</div>
				</div>
				{/* Tree rows */}
				<div className="space-y-2">
					{flatTree.map(r => (
						<OrgRow key={r.org.id} org={r.org} depth={r.depth} collapsed={collapsed} toggle={toggle} />
					))}
				</div>
			</div>
		</div>
	);
}