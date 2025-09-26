import { motion } from "framer-motion";
import React from "react";
import { Files } from 'lucide-react';
import clsx from "clsx";
import { getMatterAssets, type MatterAssetItem, downloadMatterAssets, getSignedUrlForBulkMatterAssetsUpdate, editMatterAsset } from "@/api/matterAssets";
import { getOrganizations } from "@/api/orgs";
import type { OrganizationResult } from "@/api/data";

// Utility component for a label/value pair
function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="text-[11px] leading-snug">
      <span className="font-semibold text-slate-500 dark:text-slate-400 mr-1 uppercase tracking-wide">{label}:</span>
      <span className="text-slate-800 dark:text-slate-100 break-words">{value || <span className="text-slate-400">—</span>}</span>
    </div>
  );
}

// Tag list with graceful overflow handling (collapsed view shows up to `limit` tags
// and a +N pill; clicking expands to show all). Includes a subtle gradient fade.
function TagList({ tags, limit = 6 }: { tags: string[]; limit?: number }) {
  const [expanded, setExpanded] = React.useState(false);
  const visible = expanded ? tags : tags.slice(0, limit);
  const hiddenCount = tags.length - visible.length;
  if (tags.length === 0) {
    return <span className="text-[11px] text-slate-400">—</span>;
  }
  return (
    <div className="relative max-w-full overflow-hidden">
      <div
        className={clsx(
          "flex flex-wrap gap-1 transition-all",
          !expanded && hiddenCount > 0 && "max-h-10 overflow-hidden pr-10"
        )}
      >
        {visible.map(tag => (
          <span
            key={tag}
            className="rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300 px-2 py-0.5 text-[10px] font-medium"
          >
            {tag}
          </span>
        ))}
        {!expanded && hiddenCount > 0 && (
          <button
            type="button"
            onClick={() => setExpanded(true)}
            className="rounded-full bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300 px-2 py-0.5 text-[10px] font-medium hover:bg-slate-300 dark:hover:bg-slate-600"
            aria-label={`Show ${hiddenCount} more tags`}
          >
            +{hiddenCount}
          </button>
        )}
        {expanded && hiddenCount > 0 && (
          <button
            type="button"
            onClick={() => setExpanded(false)}
            className="rounded-full bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300 px-2 py-0.5 text-[10px] font-medium hover:bg-slate-300 dark:hover:bg-slate-600"
            aria-label="Collapse tags"
          >
            −
          </button>
        )}
      </div>
      {!expanded && hiddenCount > 0 && (
        <div className="pointer-events-none absolute right-0 top-0 h-full w-10 bg-gradient-to-l from-white dark:from-slate-900"></div>
      )}
    </div>
  );
}


// Flatten a hierarchical org tree into a list with depth for indentation.
interface FlattenedOrg { id: string; name: string; depth: number; }
function flattenOrgs(nodes: OrganizationResult[], depth = 0, acc: FlattenedOrg[] = []): FlattenedOrg[] {
  for (const n of nodes) {
    acc.push({ id: n.id, name: n.name, depth });
    if (Array.isArray(n.children) && n.children.length > 0) {
      flattenOrgs(n.children, depth + 1, acc);
    }
  }
  return acc;
}

// Filter-by-org dropdown using hierarchical options
const NO_ORG_SENTINEL = "__NO_ORG__";
const ANY_ORG_SENTINEL = "__ANY_ORG__";
function OrgFilterDropdown({ valueId, options, onChange }: { valueId: string | null; options: FlattenedOrg[]; onChange: (id: string | null) => void; }) {
  const [open, setOpen] = React.useState(false);
  const [filter, setFilter] = React.useState('');
  const rootRef = React.useRef<HTMLDivElement | null>(null);
  React.useEffect(() => {
    if (!open) return;
    const onPointer = (e: MouseEvent | PointerEvent) => {
      if (!rootRef.current) return;
      if (!rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('mousedown', onPointer);
    window.addEventListener('pointerdown', onPointer);
    return () => {
      window.removeEventListener('mousedown', onPointer);
      window.removeEventListener('pointerdown', onPointer);
    };
  }, [open]);
  const current = options.find(o => o.id === valueId) || null;
  const currentLabel = valueId == null
    ? 'All assets'
    : (valueId === ANY_ORG_SENTINEL
        ? 'Any organization'
        : (valueId === NO_ORG_SENTINEL ? 'No organization' : (current?.name || 'Filter by org'))
      );
  const filtered = React.useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return options;
    return options.filter(o => o.name.toLowerCase().includes(q));
  }, [filter, options]);
  return (
    <div ref={rootRef} className="relative text-sm">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between text-left rounded-xl border border-slate-300 bg-white/70 px-3 pr-8 py-2 text-sm text-slate-700 shadow-inner backdrop-blur hover:bg-white/90 focus:outline-none focus:ring-2 focus:ring-indigo-400/50 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-200 dark:hover:bg-slate-800/70"
      >
        <span className="truncate">{currentLabel}</span>
        <svg className={`pointer-events-none absolute right-3 h-3 w-3 transition-transform ${open ? 'rotate-180' : ''}`} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7l6 6 6-6" /></svg>
      </button>
      {open && (
        <div className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-md border border-slate-300 bg-white shadow-lg ring-1 ring-black/5 dark:border-slate-700 dark:bg-slate-800">
          <div className="p-2 border-b border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/60 sticky top-0">
            <input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Search organizations..."
              className="w-full rounded-md border border-slate-300 bg-white/70 px-2 py-1 text-xs text-slate-700 shadow-inner outline-none backdrop-blur placeholder:text-slate-400 focus:border-slate-400 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:placeholder:text-slate-500 dark:focus:border-slate-500"
            />
          </div>
          <ul className="divide-y divide-slate-200 dark:divide-slate-700">
            <li>
              <button
                onClick={() => { onChange(null); setOpen(false); }}
                className={`w-full text-left px-3 py-1.5 hover:bg-indigo-50 dark:hover:bg-slate-700/60 italic text-slate-500 dark:text-slate-400 ${valueId == null ? 'bg-indigo-100/70 dark:bg-slate-700/40 font-medium' : ''}`}
              >
                All assets
              </button>
            </li>
            <li>
              <button
                onClick={() => { onChange(ANY_ORG_SENTINEL); setOpen(false); }}
                className={`w-full text-left px-3 py-1.5 hover:bg-indigo-50 dark:hover:bg-slate-700/60 italic text-slate-500 dark:text-slate-400 ${valueId === ANY_ORG_SENTINEL ? 'bg-indigo-100/70 dark:bg-slate-700/40 font-medium' : ''}`}
              >
                Any organization
              </button>
            </li>
            <li>
              <button
                onClick={() => { onChange(NO_ORG_SENTINEL); setOpen(false); }}
                className={`w-full text-left px-3 py-1.5 hover:bg-indigo-50 dark:hover:bg-slate-700/60 italic text-slate-500 dark:text-slate-400 ${valueId === NO_ORG_SENTINEL ? 'bg-indigo-100/70 dark:bg-slate-700/40 font-medium' : ''}`}
              >
                No organization
              </button>
            </li>
            {filtered.map(opt => (
              <li key={opt.id}>
                <button
                  onClick={() => { onChange(opt.id); setOpen(false); }}
                  className={`w-full text-left px-3 py-1.5 hover:bg-indigo-50 dark:hover:bg-slate-700/60 ${opt.id === valueId ? 'bg-indigo-100/70 dark:bg-slate-700/40 font-medium' : ''}`}
                  style={{ paddingLeft: `${12 + opt.depth * 16}px` }}
                  title={opt.name}
                >
                  {opt.name}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export default function YouTubeAssets() {
  const PAGE_SIZE = 100;
  // data state from API
  const [rows, setRows] = React.useState<MatterAssetItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [prevCursor, setPrevCursor] = React.useState<string | null>(null);
  const [nextCursor, setNextCursor] = React.useState<string | null>(null);
  const [totalStr, setTotalStr] = React.useState<string | null>(null);
  const [initialTotal, setInitialTotal] = React.useState<number | null>(null);
  const [pageNumber, setPageNumber] = React.useState(1); // 1-based page index
  const [search, setSearch] = React.useState("");
  const [debouncedSearch, setDebouncedSearch] = React.useState("");
  const [selectedOrgId, setSelectedOrgId] = React.useState<string | null>(null);
  const [orgOptionsFlat, setOrgOptionsFlat] = React.useState<FlattenedOrg[]>([]);
  const [downloadingCSV, setDownloadingCSV] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);
  const hiddenFileInputRef = React.useRef<HTMLInputElement | null>(null);

  // Create hidden file input once for upload flow
  React.useEffect(() => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'text/csv,.csv';
    input.style.display = 'none';
    document.body.appendChild(input);
    hiddenFileInputRef.current = input as HTMLInputElement;
    return () => {
      try { document.body.removeChild(input); } catch { /* ignore */ }
      hiddenFileInputRef.current = null;
    };
  }, []);

  const handleUploadUpdate = React.useCallback(async () => {
    if (uploading) return;
    setUploading(true);
    try {
      // 1) fetch signed URL
      const resp = await getSignedUrlForBulkMatterAssetsUpdate();
      if (!resp.ok || !resp.data || typeof resp.data.signedURL !== 'string') {
        throw new Error('Failed to get upload URL');
      }
      const signedURL = resp.data.signedURL;

      // 2) prompt for file selection
      const file = await new Promise<File | null>((resolve) => {
        const picker = hiddenFileInputRef.current;
        if (!picker) return resolve(null);
        let resolved = false;
        const cleanup = () => {
          picker.removeEventListener('change', onChange as any);
          window.removeEventListener('focus', onWindowFocus as any);
        };
        const onChange = () => {
          if (resolved) return;
          resolved = true;
          cleanup();
          resolve(picker.files && picker.files[0] ? picker.files[0] : null);
          // Clear the value so selecting the same file again triggers change
          picker.value = '';
        };
        const onWindowFocus = () => {
          // If the dialog was canceled, focus returns to the window without a change event
          setTimeout(() => {
            if (resolved) return;
            resolved = true;
            cleanup();
            resolve(null);
          }, 300);
        };
        picker.addEventListener('change', onChange, { once: true } as any);
        window.addEventListener('focus', onWindowFocus, { once: true } as any);
        picker.click();
      });
      if (!file) return; // user canceled

      // 3) upload file to signed URL
      const putRes = await fetch(signedURL, {
        method: 'PUT',
        body: file,
        headers: {
          // Always use a generic binary content type per requirement
          'Content-Type': 'application/octet-stream',
        },
      });
      if (!putRes.ok) {
        throw new Error('Upload failed');
      }
      // Optional: notify success; could trigger refresh or toast
      if (typeof window !== 'undefined') {
        // eslint-disable-next-line no-alert
        alert('Upload started successfully. Processing may take a moment.');
      }
    } catch (e: any) {
      console.error(e);
      if (typeof window !== 'undefined') {
        // eslint-disable-next-line no-alert
        alert(e?.message || 'Upload failed');
      }
    } finally {
      setUploading(false);
    }
  }, [uploading]);

  // debounce search input
  React.useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 400);
    return () => clearTimeout(t);
  }, [search]);

  const fetchAssets = React.useCallback(async (dir?: 'prev' | 'next', cursor?: string) => {
    setLoading(true);
    setError(null);
    const activeSearch = debouncedSearch || undefined;
    // Map local sentinels to backend-recognized representation
    // - Any organization -> 'ALL'
    // - No organization -> 'NULL'
    // - Specific org id -> that id
    const activeOrg = selectedOrgId === ANY_ORG_SENTINEL
      ? 'ALL'
      : (selectedOrgId === NO_ORG_SENTINEL ? 'NULL' : (selectedOrgId || undefined));
    const resp = await getMatterAssets(dir, cursor, activeSearch, activeOrg);
    if (resp.ok && resp.data) {
      const payload = resp.data as any;
      setRows(Array.isArray(payload?.data) ? payload.data : []);
      const prevVal = typeof payload?.prev === 'string' ? payload.prev.trim() : '';
      const nextVal = typeof payload?.next === 'string' ? payload.next.trim() : '';
      setPrevCursor(prevVal.length > 0 ? prevVal : null);
      setNextCursor(nextVal.length > 0 ? nextVal : null);
      setTotalStr(payload?.total || null);
      // Persist the first total number we ever receive (e.g., "0-100/376532" -> 376532)
      const totalFromServer = typeof payload?.total === 'string' ? payload.total : '';
      const match = /\/(\d+)/.exec(totalFromServer);
      const parsedTotal = match ? parseInt(match[1], 10) : NaN;
      if (!Number.isNaN(parsedTotal)) {
        setInitialTotal(prev => (prev == null ? parsedTotal : prev));
      }
    } else {
      setError('Failed to load assets');
      setRows([]);
      setPrevCursor(null);
      setNextCursor(null);
      setTotalStr(null);
    }
    setLoading(false);
  }, [debouncedSearch, selectedOrgId]);

  React.useEffect(() => {
    (async () => {
      const run = async () => fetchAssets();
      await run();
    })();
    return () => {};
  }, [fetchAssets]);

  // when debouncedSearch changes, reset page and totals, then fetch
  React.useEffect(() => {
    setPageNumber(1);
    setInitialTotal(null);
    setPrevCursor(null);
    setNextCursor(null);
    fetchAssets();
    // fetchAssets is already dependent on debouncedSearch
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  // Load organizations once (all roots) and flatten into options
  React.useEffect(() => {
    (async () => {
      const resp = await getOrganizations("");
      if (resp.ok && resp.data) {
        const data: any = resp.data;
        const roots: OrganizationResult[] = Array.isArray(data) ? data : (data ? [data] : []);
        const flat = flattenOrgs(roots);
        setOrgOptionsFlat(flat);
      } else {
        setOrgOptionsFlat([]);
      }
    })();
  }, []);

  // when org filter changes, reset pagination and fetch
  React.useEffect(() => {
    setPageNumber(1);
    setInitialTotal(null);
    setPrevCursor(null);
    setNextCursor(null);
    fetchAssets();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedOrgId]);
  // server-side pagination via cursors
  // simple local list of selectable org names (placeholder) for per-row dropdowns
  // removed old rowOrgOptions since per-row dropdown now uses full org list
  
  // Track which rows are currently updating their organization
  const [savingOrgByAsset, setSavingOrgByAsset] = React.useState<Record<string, boolean>>({});

  // Row organization selection dropdown (uses full org list with IDs)
  function RowOrgDropdown({ currentId, currentName, onChange }: { currentId: string | undefined; currentName?: string; onChange: (id: string) => void; }) {
    const [open, setOpen] = React.useState(false);
    const [filter, setFilter] = React.useState('');
    const rootRef = React.useRef<HTMLDivElement | null>(null);
    React.useEffect(() => {
      if (!open) return;
      const onPointer = (e: MouseEvent | PointerEvent) => {
        if (!rootRef.current) return;
        if (!rootRef.current.contains(e.target as Node)) setOpen(false);
      };
      window.addEventListener('mousedown', onPointer);
      window.addEventListener('pointerdown', onPointer);
      return () => {
        window.removeEventListener('mousedown', onPointer);
        window.removeEventListener('pointerdown', onPointer);
      };
    }, [open]);
  const current = orgOptionsFlat.find(o => o.id === currentId) || null;
  const currentLabel = current?.name || currentName || 'Select organization';
    const filtered = React.useMemo(() => {
      const q = filter.trim().toLowerCase();
      if (!q) return orgOptionsFlat;
      return orgOptionsFlat.filter(o => o.name.toLowerCase().includes(q));
    }, [filter, orgOptionsFlat]);
    return (
      <div ref={rootRef} className="relative text-[11px]">
        <button
          type="button"
          onClick={() => setOpen(o => !o)}
          className="w-full flex items-center justify-between text-left rounded-md border border-slate-300 bg-white/70 px-2 py-1 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200 dark:hover:bg-slate-700/60 focus:outline-none focus:ring-2 focus:ring-indigo-400/40"
        >
          <span className={`truncate ${!current ? 'text-slate-400 dark:text-slate-500' : ''}`}>{currentLabel}</span>
          <svg className={`pointer-events-none h-3 w-3 transition-transform ${open ? 'rotate-180' : ''}`} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7l6 6 6-6" /></svg>
        </button>
        {open && (
          <div className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-md border border-slate-300 bg-white shadow-lg ring-1 ring-black/5 dark:border-slate-700 dark:bg-slate-800">
            <div className="p-2 border-b border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/60 sticky top-0">
              <input
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="Search organizations..."
                className="w-full rounded-md border border-slate-300 bg-white/70 px-2 py-1 text-[11px] text-slate-700 shadow-inner outline-none backdrop-blur placeholder:text-slate-400 focus:border-slate-400 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:placeholder:text-slate-500 dark:focus:border-slate-500"
              />
            </div>
            <ul className="divide-y divide-slate-200 dark:divide-slate-700">
              {filtered.map(opt => (
                <li key={opt.id}>
                  <button
                    onClick={() => { onChange(opt.id); setOpen(false); }}
                    className={`w-full text-left px-2 py-1 hover:bg-indigo-50 dark:hover:bg-slate-700/60 ${opt.id === currentId ? 'bg-indigo-100/70 dark:bg-slate-700/40 font-medium' : ''}`}
                    style={{ paddingLeft: `${8 + opt.depth * 14}px` }}
                    title={opt.name}
                  >
                    {opt.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  }

  const handleRowOrgChange = React.useCallback(async (assetId: string, newOrgId: string) => {
    // optimistic update UI
    const selected = orgOptionsFlat.find(o => o.id === newOrgId) || null;
    setSavingOrgByAsset(prev => ({ ...prev, [assetId]: true }));
    setRows(prev => prev.map(r => r.asset_id === assetId ? { ...r, org: selected ? { id: selected.id, name: selected.name } : r.org } : r));
    try {
      const res = await editMatterAsset(assetId, { organization: newOrgId });
      if (!res.ok) {
        throw new Error('Failed to update organization');
      }
    } catch (e: any) {
      // revert on failure
      console.error(e);
      if (typeof window !== 'undefined') {
        alert(e?.message || 'Failed to update organization');
      }
      // refetch current page as a simple revert strategy
      fetchAssets();
    } finally {
      setSavingOrgByAsset(prev => ({ ...prev, [assetId]: false }));
    }
  }, [orgOptionsFlat, fetchAssets]);
  const canPrev = Boolean(prevCursor);
  const canNext = Boolean(nextCursor);
  const gotoPrev = () => {
    if (prevCursor) {
      setPageNumber(p => Math.max(1, p - 1));
      fetchAssets('prev', prevCursor);
    }
  };
  const gotoNext = () => {
    if (nextCursor) {
      setPageNumber(p => p + 1);
      fetchAssets('next', nextCursor);
    }
  };

  const Pagination = ({ compact = false }: { compact?: boolean }) => (
    <div className={`flex items-center gap-1 text-[11px] ${compact ? '' : 'text-xs'}`}>
      <button onClick={gotoPrev} disabled={!canPrev} className="h-7 w-7 inline-flex items-center justify-center rounded-md border border-slate-300 bg-white/70 text-slate-600 hover:bg-white disabled:opacity-40 disabled:hover:bg-white dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300 dark:hover:bg-slate-700/60"><span className="sr-only">Previous</span><svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5l-5 5 5 5"/></svg></button>
      <button onClick={gotoNext} disabled={!canNext} className="h-7 w-7 inline-flex items-center justify-center rounded-md border border-slate-300 bg-white/70 text-slate-600 hover:bg-white disabled:opacity-40 disabled:hover:bg-white dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300 dark:hover:bg-slate-700/60"><span className="sr-only">Next</span><svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M8 5l5 5-5 5"/></svg></button>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Header / Search */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-indigo-100 text-indigo-600 ring-1 ring-indigo-200 grid place-items-center dark:bg-indigo-600/20 dark:text-indigo-300 dark:ring-indigo-500/30">
            <Files className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-semibold text-slate-800 dark:text-slate-100">YouTube Assets</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {loading ? 'Loading…' : 'Browse and manage YouTube asset metadata'}
            </p>
          </div>
        </div>
  <div className="w-full max-w-5xl flex flex-col gap-2">
          <div className="flex flex-col md:flex-row gap-3 md:items-end">
            <div className="flex-1 min-w-0">
              <label className="block text-xs font-medium uppercase tracking-wide text-slate-600 dark:text-slate-400 mb-1">Search</label>
              <div className="relative">
                <input
                  placeholder="Search asset IDs, names..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white/70 px-10 py-2 text-sm text-slate-700 shadow-inner outline-none backdrop-blur placeholder:text-slate-400 focus:border-slate-400 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-200 dark:placeholder:text-slate-500 dark:focus:border-slate-500"
                />
                <svg className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="11" cy="11" r="8" />
                  <path d="m21 21-4.35-4.35" />
                </svg>
              </div>
            </div>
            <div className="flex w-full md:w-auto gap-3 md:items-end">
              <div className="w-full md:w-56">
                <label className="block text-xs font-medium uppercase tracking-wide text-slate-600 dark:text-slate-400 mb-1">Organization</label>
                <OrgFilterDropdown
                  valueId={selectedOrgId}
                  options={orgOptionsFlat}
                  onChange={(id) => setSelectedOrgId(id)}
                />
              </div>
              <div className="w-full md:w-auto flex gap-2">
                <div className="flex-1 md:flex-none">
                  <label className="block text-xs font-medium uppercase tracking-wide text-transparent mb-1 select-none">Export</label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium px-4 py-2 shadow focus:outline-none focus:ring-2 focus:ring-indigo-400/40 disabled:opacity-50 disabled:cursor-not-allowed dark:border-slate-700/70 dark:bg-slate-800/40 dark:hover:bg-slate-800/70 dark:text-slate-200"
                      disabled={downloadingCSV}
                      onClick={async () => {
                        try {
                          setDownloadingCSV(true);
                          const start = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
                          const q = search.trim() || undefined;
                          const orgParam = selectedOrgId === ANY_ORG_SENTINEL
                            ? 'ALL'
                            : (selectedOrgId === NO_ORG_SENTINEL ? 'NULL' : (selectedOrgId || undefined));
                          const res = await downloadMatterAssets(q, orgParam);
                          if (!res.ok) {
                            // Optional minimal feedback; replace with a toast if available
                            console.error(res.error || 'Failed to download CSV');
                            if (typeof window !== 'undefined') {
                              alert(res.error || 'Failed to download CSV');
                            }
                          }
                          // Ensure spinner is visible briefly so the user sees feedback
                          const MIN_SPINNER_MS = 500;
                          const elapsed = ((typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now()) - start;
                          if (elapsed < MIN_SPINNER_MS) {
                            await new Promise(resolve => setTimeout(resolve, MIN_SPINNER_MS - elapsed));
                          }
                        } finally {
                          setDownloadingCSV(false);
                        }
                      }}
                    >
                      {downloadingCSV ? (
                        <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" opacity="0.25"/><path d="M12 2a10 10 0 0 1 10 10" /></svg>
                      ) : (
                        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>
                      )}
                      {downloadingCSV ? 'Downloading…' : 'Download CSV'}
                    </button>
                    <button
                      type="button"
                      className="inline-flex items-center gap-2 rounded-lg border border-indigo-300 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-sm font-medium px-4 py-2 shadow focus:outline-none focus:ring-2 focus:ring-indigo-400/40 dark:border-indigo-600/60 dark:bg-indigo-900/40 dark:hover:bg-indigo-900/60 dark:text-indigo-200"
                      disabled={uploading}
                      onClick={handleUploadUpdate}
                    >
                      {/* Upload icon: arrow up into tray */}
                      {uploading ? (
                        <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" opacity="0.25"/><path d="M12 2a10 10 0 0 1 10 10" /></svg>
                      ) : (
                        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                          <polyline points="7 9 12 4 17 9" />
                          <line x1="12" y1="4" x2="12" y2="16" />
                        </svg>
                      )}
                      {uploading ? 'Uploading…' : 'Upload Update'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Cards container */}
      <div className="rounded-2xl border border-slate-200 bg-white/70 backdrop-blur dark:border-slate-800 dark:bg-slate-900/60 shadow-xl">
        <div className="flex items-center justify-between px-4 py-2 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
          <span>
            {loading
              ? 'Loading…'
              : (initialTotal != null
                  ? (() => {
                      const startIdx = (pageNumber - 1) * PAGE_SIZE + 1;
                      const endIdx = Math.min(startIdx + Math.max(rows.length, 1) - 1, initialTotal);
                      const suffix = initialTotal === 1 ? 'estimated row' : 'estimated rows';
                      return `${startIdx}-${endIdx}/${initialTotal} ${suffix}`;
                    })()
                  : (totalStr ? (() => {
                        const matches = totalStr.match(/\d+/g);
                        const lastNum = matches && matches.length > 0 ? parseInt(matches[matches.length - 1], 10) : NaN;
                        const suffix = lastNum === 1 ? 'estimated row' : 'estimated rows';
                        return `${totalStr} ${suffix}`;
                      })() : `${rows.length} result${rows.length !== 1 ? 's' : ''}`)
                )
            }
          </span>
          {!loading && rows.length > 0 && <Pagination />}
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {loading && (
            <div className="px-4 py-6 text-sm text-slate-500 dark:text-slate-400">Loading assets…</div>
          )}
          {!loading && error && (
            <div className="px-4 py-6 text-sm text-red-600 dark:text-red-400">{error}</div>
          )}
          {!loading && !error && rows.length === 0 && (
            <div className="px-4 py-6 text-sm text-slate-500 dark:text-slate-400">No assets found.</div>
          )}
          {!loading && !error && rows.map((row, idx) => {
            const allTags = String(row.asset_label || '').split('|').filter(Boolean);
            return (
              <motion.div
                key={row.asset_id + idx}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(idx * 0.004, 0.25), duration: 0.35, ease: 'easeOut' }}
                className="group px-4 py-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
              >
                <div className="grid gap-6 md:gap-4 md:grid-cols-5">
                  {/* Column 1 */}
                  <div className="space-y-1">
                    <Field label="Asset ID" value={<span className="font-bold text-slate-800 dark:text-slate-100">{row.asset_id}</span>} />
                    {row.constituent_asset_id && <Field label="Other Asset IDs" value={<span className="font-bold text-slate-800 dark:text-slate-100">{row.constituent_asset_id}</span>} />}
                    <Field label="ISRC" value={<span>{row.display_isrc}</span>} />
                    <Field label="Custom ID" value={<span>{row.custom_id}</span>} />
                    <Field label="Asset Type" value={<span>{row.asset_type?.replace(/_/g,' ')}</span>} />
                  </div>
                  {/* Column 2 */}
                  <div className="space-y-1 min-w-0">
                    <Field label="Asset Title" value={<span>{row.asset_title}</span>} />
                    <Field label="Artist" value={<span>{row.artist}</span>} />
                    <Field label="Album" value={<span>{row.album}</span>} />
                    <Field label="Label" value={<span>{row.label}</span>} />
                  </div>
                  {/* Column 3 - Tags */}
                  <div className="space-y-1">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Asset Labels:</div>
                    <TagList tags={allTags} />
                  </div>
                  {/* Column 4 - Embedded ID */}
                  <div className="space-y-1">
                    <Field label="Embedded ID" value={row.embedded_asset_id || ''} />
                  </div>
                  {/* Column 5 - Org (interactive assignment dropdown) */}
                  <div className="space-y-1">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Org:</div>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 min-w-0">
                        <RowOrgDropdown
                          currentId={row.org?.id}
                          currentName={row.org?.name}
                          onChange={(orgId) => handleRowOrgChange(row.asset_id, orgId)}
                        />
                      </div>
                      {savingOrgByAsset[row.asset_id] && (
                        <svg className="h-3.5 w-3.5 animate-spin text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" opacity="0.25"/><path d="M12 2a10 10 0 0 1 10 10" /></svg>
                      )}
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
        {!loading && rows.length > 0 && (
          <div className="flex items-center justify-between gap-4 px-4 py-2 border-t border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-slate-900/50 text-xs text-slate-500 dark:text-slate-400">
            <span>
              {initialTotal != null
                ? (() => {
                    const startIdx = (pageNumber - 1) * PAGE_SIZE + 1;
                    const endIdx = Math.min(startIdx + Math.max(rows.length, 1) - 1, initialTotal);
                    const suffix = initialTotal === 1 ? 'estimated row' : 'estimated rows';
                    return `${startIdx}-${endIdx}/${initialTotal} ${suffix}`;
                  })()
                : (totalStr ? (() => {
                      const matches = totalStr.match(/\d+/g);
                      const lastNum = matches && matches.length > 0 ? parseInt(matches[matches.length - 1], 10) : NaN;
                      const suffix = lastNum === 1 ? 'estimated row' : 'estimated rows';
                      return `${totalStr} ${suffix}`;
                    })() : `${rows.length} result${rows.length !== 1 ? 's' : ''}`)
              }
            </span>
            <Pagination />
          </div>
        )}
      </div>
    </div>
  );
}