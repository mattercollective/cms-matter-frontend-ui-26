import { motion } from "framer-motion";
import { createPortal } from "react-dom";
import React from "react";
import { Files, CheckCircle2, AlertTriangle, HelpCircle, Loader2 } from 'lucide-react';
import clsx from "clsx";
import { getMatterAssets, type MatterAssetItem, downloadMatterAssets, getSignedUrlForBulkMatterAssetsUpdate, editMatterAsset, uploadToSignedUrlWithProgress } from "@/api/matterAssets";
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
interface FlattenedOrg { id: string; name: string; depth: number; parentId?: string | null; }
function flattenOrgs(nodes: OrganizationResult[], depth = 0, acc: FlattenedOrg[] = [], parentId?: string | null): FlattenedOrg[] {
  for (const n of nodes) {
    acc.push({ id: n.id, name: n.name, depth, parentId: parentId ?? null });
    if (Array.isArray(n.children) && n.children.length > 0) {
      flattenOrgs(n.children, depth + 1, acc, n.id);
    }
  }
  return acc;
}

// Filter-by-org dropdown using hierarchical options
const NO_ORG_SENTINEL = "__NO_ORG__";
const ANY_ORG_SENTINEL = "__ANY_ORG__";
function OrgFilterDropdown({ valueId, valueName, onChange }: { valueId: string | null; valueName: string | null; onChange: (id: string | null, name?: string | null) => void; }) {
  const [open, setOpen] = React.useState(false);
  const [filter, setFilter] = React.useState('');
  const [debouncedFilter, setDebouncedFilter] = React.useState('');
  const [searchResults, setSearchResults] = React.useState<OrganizationResult[]>([]);
  const [searching, setSearching] = React.useState(false);
  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const searchInputRef = React.useRef<HTMLInputElement | null>(null);
  
  // Debounce filter
  React.useEffect(() => {
    const handle = setTimeout(() => setDebouncedFilter(filter.trim()), 350);
    return () => clearTimeout(handle);
  }, [filter]);
  
  // Search for organizations
  React.useEffect(() => {
    if (!debouncedFilter) {
      setSearchResults([]);
      return;
    }
    
    const searchOrgs = async () => {
      setSearching(true);
      try {
        const url = new URL('/api/admin/search/organizations', window.location.origin);
        url.searchParams.set('search', debouncedFilter);
        
        const res = await fetch(url.toString(), {
          method: 'GET',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' }
        });
        
        if (res.ok) {
          const data = await res.json();
          setSearchResults(data || []);
        }
      } catch (e) {
        console.error('Failed to search organizations:', e);
      } finally {
        setSearching(false);
      }
    };
    
    searchOrgs();
  }, [debouncedFilter]);
  
  React.useEffect(() => {
    if (!open) return;
    // Focus search input when dropdown opens
    setTimeout(() => searchInputRef.current?.focus(), 50);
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
  
  // Flatten search results for display
  const filtered = flattenOrgs(searchResults);
  
  // Try to find current org name from filtered results
  let current = (valueId && filtered.length > 0) ? filtered.find(o => o.id === valueId) : null;
  
  const currentLabel = valueId == null
    ? 'All assets'
    : (valueId === ANY_ORG_SENTINEL
        ? 'Any organization'
        : (valueId === NO_ORG_SENTINEL ? 'No organization' : (valueName ? `Filtered by org: ${valueName}` : (current?.name ? `Filtered by org: ${current.name}` : 'Filter by org')))
      );
  return (
    <div ref={rootRef} className="relative text-sm min-w-[220px]">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between text-left rounded-lg border border-slate-300 bg-white/70 px-3 pr-7 py-2 text-sm text-slate-700 shadow-inner backdrop-blur hover:bg-white/90 focus:outline-none focus:ring-2 focus:ring-indigo-400/40 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-200 dark:hover:bg-slate-800/70"
      >
        <span className="truncate">{currentLabel}</span>
        <svg className={`pointer-events-none absolute right-2 h-3 w-3 transition-transform ${open ? 'rotate-180' : ''}`} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7l6 6 6-6" /></svg>
      </button>
      {open && (
      <div className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-md border border-slate-300 bg-white shadow-lg ring-1 ring-black/5 dark:border-slate-700 dark:bg-slate-800">
        <div className="p-2 border-b border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/60 sticky top-0">
          <div className="relative">
            <input
              ref={searchInputRef}
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Search organizations..."
              className="w-full rounded-md border border-slate-300 bg-white/70 px-2 py-1 text-xs text-slate-700 shadow-inner outline-none backdrop-blur placeholder:text-slate-400 focus:border-slate-400 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:placeholder:text-slate-500 dark:focus:border-slate-500"
            />
            {searching && (
              <div className="absolute right-2 top-1/2 -translate-y-1/2">
                <Loader2 className="h-3 w-3 animate-spin text-slate-400" />
              </div>
            )}
          </div>
        </div>
          <ul className="divide-y divide-slate-200 dark:divide-slate-700">
            <li>
              <button
                onClick={() => { onChange(null, null); setOpen(false); }}
                className={`w-full text-left px-3 py-1.5 hover:bg-indigo-50 dark:hover:bg-slate-700/60 italic text-slate-500 dark:text-slate-400 ${valueId == null ? 'bg-indigo-100/70 dark:bg-slate-700/40 font-medium' : ''}`}
              >
                All assets
              </button>
            </li>
            <li>
              <button
                onClick={() => { onChange(ANY_ORG_SENTINEL, null); setOpen(false); }}
                className={`w-full text-left px-3 py-1.5 hover:bg-indigo-50 dark:hover:bg-slate-700/60 italic text-slate-500 dark:text-slate-400 ${valueId === ANY_ORG_SENTINEL ? 'bg-indigo-100/70 dark:bg-slate-700/40 font-medium' : ''}`}
              >
                Any organization
              </button>
            </li>
            <li>
              <button
                onClick={() => { onChange(NO_ORG_SENTINEL, null); setOpen(false); }}
                className={`w-full text-left px-3 py-1.5 hover:bg-indigo-50 dark:hover:bg-slate-700/60 italic text-slate-500 dark:text-slate-400 ${valueId === NO_ORG_SENTINEL ? 'bg-indigo-100/70 dark:bg-slate-700/40 font-medium' : ''}`}
              >
              No organization
            </button>
          </li>
        {filtered.filter(opt => opt && opt.id && opt.name).map(opt => (
          <li key={opt.id}>
            <button
              onClick={() => { onChange(opt.id, opt.name); setOpen(false); }}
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
  const [selectedOrgName, setSelectedOrgName] = React.useState<string | null>(null);
  const [orgOptionsFlat, setOrgOptionsFlat] = React.useState<FlattenedOrg[]>([]);
  const [downloadingCSV, setDownloadingCSV] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);
  const [uploadProgress, setUploadProgress] = React.useState<{
    loaded: number;
    total: number;
    percent: number;
    speedBps: number;
    etaSeconds: number;
  } | null>(null);
  const uploadAbortRef = React.useRef<AbortController | null>(null);
  // Upload result dialog state
  const [uploadDialog, setUploadDialog] = React.useState<{
    open: boolean;
    tone: 'success' | 'error' | 'info';
    title: string;
    message?: string;
  }>({ open: false, tone: 'info', title: '' });
  const hiddenFileInputRef = React.useRef<HTMLInputElement | null>(null);
  // Track in-flight request to avoid stale responses overwriting newer results
  const activeRequestRef = React.useRef(0);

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
    // If currently uploading, treat click as a cancel action
    if (uploading) {
      const confirmCancel = typeof window !== 'undefined' ? window.confirm('Cancel the current upload?') : true;
      if (confirmCancel) {
        try { uploadAbortRef.current?.abort(); } catch {}
      }
      return;
    }
    try {
      // 1) fetch signed URL (before prompting file so we fail fast)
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

      // 3) upload with progress (single PUT with granular progress)
      setUploading(true);
      setUploadProgress({ loaded: 0, total: file.size, percent: 0, speedBps: 0, etaSeconds: 0 });
      const controller = new AbortController();
      uploadAbortRef.current = controller;

      const res = await uploadToSignedUrlWithProgress(signedURL, file, {
        signal: controller.signal,
        contentType: 'application/octet-stream',
        onProgress: (info) => {
          setUploadProgress(info);
        },
      });

      if (!res.ok) {
        throw new Error('Upload failed');
      }
      setUploadDialog({
        open: true,
        tone: 'success',
        title: 'Upload successful',
        message: 'Your file was uploaded. Processing may take several minutes. Check back in a while to see changes reflected.'
      });
    } catch (e: any) {
      const isAbort = e?.name === 'AbortError';
      console.error(e);
      setUploadDialog({
        open: true,
        tone: isAbort ? 'info' : 'error',
        title: isAbort ? 'Upload canceled' : 'Upload failed',
        message: isAbort ? 'You canceled the upload.' : (e?.message || 'Something went wrong while uploading.')
      });
    } finally {
      setUploading(false);
      setUploadProgress(null);
      uploadAbortRef.current = null;
    }
  }, [uploading]);

  const humanFileSpeed = (bps: number) => {
    if (!bps || bps <= 0) return '—';
    const units = ['B/s', 'KB/s', 'MB/s', 'GB/s'];
    let u = 0;
    let v = bps;
    while (v >= 1024 && u < units.length - 1) { v /= 1024; u++; }
    return `${v.toFixed(v >= 100 ? 0 : v >= 10 ? 1 : 2)} ${units[u]}`;
  };
  const humanETA = (s: number) => {
    if (!isFinite(s) || s <= 0) return '—';
    const sec = Math.round(s);
    const m = Math.floor(sec / 60);
    const r = sec % 60;
    if (m <= 0) return `${r}s`;
    return `${m}m ${r}s`;
  };

  // debounce search input
  React.useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 400);
    return () => clearTimeout(t);
  }, [search]);

  const fetchAssets = React.useCallback(async (dir?: 'prev' | 'next', cursor?: string) => {
    const reqId = ++activeRequestRef.current;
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
    // Ignore if a newer request started after this one
    if (reqId !== activeRequestRef.current) return;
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
      // Only set error state if this is still the latest request
      setError('Failed to load assets');
      setRows([]);
      setPrevCursor(null);
      setNextCursor(null);
      setTotalStr(null);
    }
    // Only clear loading if this is the latest request
    if (reqId === activeRequestRef.current) setLoading(false);
  }, [debouncedSearch, selectedOrgId]);

  React.useEffect(() => {
    (async () => {
      await fetchAssets();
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
  function RowOrgDropdown({ currentId, currentName, onChange }: { currentId: string | undefined; currentName?: string; onChange: (id: string, name?: string) => void; }) {
    const [open, setOpen] = React.useState(false);
    const [filter, setFilter] = React.useState('');
    const [debouncedFilter, setDebouncedFilter] = React.useState('');
    const [searchResults, setSearchResults] = React.useState<OrganizationResult[]>([]);
    const [searching, setSearching] = React.useState(false);
    const [lastSearchedQuery, setLastSearchedQuery] = React.useState('');
    const rootRef = React.useRef<HTMLDivElement | null>(null);
    const anchorBtnRef = React.useRef<HTMLButtonElement | null>(null);
    const menuRef = React.useRef<HTMLDivElement | null>(null);
    const searchInputRef = React.useRef<HTMLInputElement | null>(null);
    const [menuPos, setMenuPos] = React.useState<{ top: number; left: number; width: number }>({ top: 0, left: 0, width: 0 });
    
    // Debounce filter
    React.useEffect(() => {
      const handle = setTimeout(() => setDebouncedFilter(filter.trim()), 350);
      return () => clearTimeout(handle);
    }, [filter]);
    
    // Search for organizations
    React.useEffect(() => {
      if (!debouncedFilter) {
        setSearchResults([]);
        setLastSearchedQuery('');
        return;
      }
      
      const searchOrgs = async () => {
        setSearching(true);
        try {
          const url = new URL('/api/admin/search/organizations', window.location.origin);
          url.searchParams.set('search', debouncedFilter);
          
          const res = await fetch(url.toString(), {
            method: 'GET',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' }
          });
          
          if (res.ok) {
            const data = await res.json();
            setSearchResults(data || []);
            setLastSearchedQuery(debouncedFilter);
          }
        } catch (e) {
          console.error('Failed to search organizations:', e);
          setLastSearchedQuery(debouncedFilter);
        } finally {
          setSearching(false);
        }
      };
      
      searchOrgs();
    }, [debouncedFilter]);
    
    // Recalculate menu position relative to viewport (fixed)
    const recalc = () => {
      const el = anchorBtnRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      setMenuPos({ top: Math.round(r.bottom + 4), left: Math.round(r.left), width: Math.round(r.width) });
    };
    React.useEffect(() => {
      if (!open) return;
      recalc();
      // Focus search input when dropdown opens
      setTimeout(() => searchInputRef.current?.focus(), 50);
      const onPointer = (e: MouseEvent | PointerEvent) => {
        const t = e.target as Node;
        if (rootRef.current?.contains(t)) return; // clicks inside root (including button) allowed
        if (menuRef.current?.contains(t)) return; // clicks inside menu allowed
        setOpen(false);
      };
      const onScroll = () => recalc();
      const onResize = () => recalc();
      window.addEventListener('mousedown', onPointer);
      window.addEventListener('pointerdown', onPointer);
      window.addEventListener('scroll', onScroll, true);
      window.addEventListener('resize', onResize);
      return () => {
        window.removeEventListener('mousedown', onPointer);
        window.removeEventListener('pointerdown', onPointer);
        window.removeEventListener('scroll', onScroll, true);
        window.removeEventListener('resize', onResize);
      };
    }, [open]);
  const current = orgOptionsFlat.find(o => o.id === currentId) || null;
  const noOrgSelected = (!currentId || currentId === '') && !currentName;
  // If we have a currentName (from row data) but no match in orgOptionsFlat, use the name
  const currentLabel = noOrgSelected ? 'No organization' : (current?.name || currentName || 'Select organization');
    
    // Show search results if we have a search query, otherwise show the flat list
    // Flatten search results to match orgOptionsFlat structure
    const displayOrgs = debouncedFilter 
      ? flattenOrgs(searchResults)
      : orgOptionsFlat;
    return (
      <div ref={rootRef} className="relative text-[11px]">
        <button
          type="button"
          ref={anchorBtnRef}
          onClick={() => setOpen(o => !o)}
          className="w-full flex items-center justify-between text-left rounded-md border border-slate-300 bg-white/70 px-2 py-1 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200 dark:hover:bg-slate-700/60 focus:outline-none focus:ring-2 focus:ring-indigo-400/40"
        >
          <span className={`truncate ${noOrgSelected ? 'text-slate-400 dark:text-slate-500' : ''}`}>{currentLabel}</span>
          <svg className={`pointer-events-none h-3 w-3 transition-transform ${open ? 'rotate-180' : ''}`} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7l6 6 6-6" /></svg>
        </button>
        {open && typeof document !== 'undefined' && createPortal(
          <div
            ref={menuRef}
            className="z-[9999] max-h-56 overflow-auto rounded-md border border-slate-300 bg-white shadow-lg ring-1 ring-black/5 dark:border-slate-700 dark:bg-slate-800 text-[11px]"
            style={{ position: 'fixed', top: menuPos.top, left: menuPos.left, width: menuPos.width }}
          >
            <div className="p-2 border-b border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/60 sticky top-0">
              <div className="relative">
                <input
                  ref={searchInputRef}
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                  placeholder="Search organizations..."
                  className="w-full rounded-md border border-slate-300 bg-white/70 px-2 py-1 text-[11px] text-slate-700 shadow-inner outline-none backdrop-blur placeholder:text-slate-400 focus:border-slate-400 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:placeholder:text-slate-500 dark:focus:border-slate-500"
                />
                {searching && (
                  <div className="absolute right-2 top-1/2 -translate-y-1/2">
                    <Loader2 className="h-3 w-3 animate-spin text-slate-400" />
                  </div>
                )}
              </div>
            </div>
            <ul>
              <li className={(displayOrgs.length > 0 || (debouncedFilter && displayOrgs.length === 0)) ? "border-b border-slate-200 dark:border-slate-700" : ""}>
                <button
                  onClick={() => { onChange('', undefined); setOpen(false); }}
                  className={`w-full text-left px-2 py-1 italic text-slate-500 dark:text-slate-400 hover:bg-indigo-50 dark:hover:bg-slate-700/60 ${noOrgSelected ? 'bg-indigo-100/70 dark:bg-slate-700/40 font-medium' : ''}`}
                >
                  No organization
                </button>
              </li>
              {debouncedFilter && !searching && displayOrgs.length === 0 && debouncedFilter === lastSearchedQuery ? (
                <li className="px-2 py-1 text-slate-500 dark:text-slate-400 italic text-center">
                  No organizations found
                </li>
              ) : (
                displayOrgs.filter(org => org && org.id && org.name).map((org) => (
                  <li key={org.id} className="border-b last:border-b-0 border-slate-200 dark:border-slate-700">
                    <button
                      onClick={() => { onChange(org.id, org.name); setOpen(false); setFilter(''); }}
                      className={`w-full text-left px-2 py-1 hover:bg-indigo-50 dark:hover:bg-slate-700/60 ${org.id === currentId ? 'bg-indigo-100/70 dark:bg-slate-700/40 font-medium' : ''}`}
                      title={org.name}
                    >
                      {org.name}
                    </button>
                  </li>
                ))
              )}
            </ul>
          </div>,
          document.body
        )}
      </div>
    );
  }

  const handleRowOrgChange = React.useCallback(async (assetId: string, newOrgId: string, orgName?: string) => {
    // optimistic update UI - use provided orgName if available
    let selected: { id: string; name: string } | null = null;
    if (newOrgId) {
      const fromFlat = orgOptionsFlat.find(o => o.id === newOrgId);
      if (fromFlat) {
        selected = { id: fromFlat.id, name: fromFlat.name };
      } else if (orgName) {
        // Use the name from the dropdown selection
        selected = { id: newOrgId, name: orgName };
      }
    }
    
    setSavingOrgByAsset(prev => ({ ...prev, [assetId]: true }));
    setRows(prev => prev.map(r => {
      if (r.asset_id !== assetId) return r;
      if (!selected) {
        // No organization selected; remove org assignment
        return { ...r, organization: null, organization_id: null, organization_name: null };
      }
      return { ...r, organization: selected.id, organization_id: selected.id, organization_name: selected.name };
    }));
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
  <div className="flex flex-col gap-4">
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
  <div className="w-full max-w-5xl">
          <div className="grid grid-cols-12 gap-3 items-end min-w-0">
            <div className="col-span-12 min-w-0">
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
            <div className="col-span-12">
              <div className="flex items-end gap-3">
                <div className="flex-1 min-w-0">
                  <label className="block text-xs font-medium uppercase tracking-wide text-slate-600 dark:text-slate-400 mb-1">Organization</label>
                  <OrgFilterDropdown
                    valueId={selectedOrgId}
                    valueName={selectedOrgName}
                    onChange={(id, name) => {
                      setSelectedOrgId(id);
                      setSelectedOrgName(name ?? null);
                    }}
                  />
                </div>
                <div className="flex-none">
                  <label className="block text-xs font-medium uppercase tracking-wide text-transparent mb-1 select-none">Download</label>
                  <button
                      type="button"
                      className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium px-4 py-2 shadow focus:outline-none focus:ring-2 focus:ring-indigo-400/40 disabled:opacity-50 disabled:cursor-not-allowed dark:border-slate-700/70 dark:bg-slate-800/40 dark:hover:bg-slate-800/70 dark:text-slate-200"
                      aria-label={downloadingCSV ? 'Downloading CSV' : 'Download CSV'}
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
                      <span>{downloadingCSV ? 'Downloading…' : 'Download CSV'}</span>
                    </button>
                </div>
                <div className="flex-none">
                  <label className="block text-xs font-medium uppercase tracking-wide text-transparent mb-1 select-none">Upload</label>
                  <button
                      type="button"
                      onClick={handleUploadUpdate}
                      title={uploading && uploadProgress ? `Speed ${humanFileSpeed(uploadProgress.speedBps)} · ETA ${humanETA(uploadProgress.etaSeconds)} (Click to cancel)` : 'Upload update file'}
                      aria-label={uploading ? 'Uploading update' : 'Upload update'}
                      className={clsx(
                        'relative overflow-hidden inline-flex h-10 items-center gap-2 rounded-lg border border-indigo-300 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-sm font-medium px-4 shadow focus:outline-none focus:ring-2 focus:ring-indigo-400/40 dark:border-indigo-600/60 dark:bg-indigo-900/40 dark:hover:bg-indigo-900/60 dark:text-indigo-200',
                        'min-w-0 lg:min-w-[12rem]',
                        uploading && 'ring-2 ring-indigo-400/40'
                      )}
                    >
                      {/* Determinate progress background */}
                      {uploading && uploadProgress && (
                        <span
                          aria-hidden
                          className="absolute left-0 top-0 bottom-0 bg-indigo-200/50 dark:bg-indigo-700/30"
                          style={{ width: `${Math.max(0, Math.min(100, uploadProgress.percent))}%` }}
                        />
                      )}
                      <span className="relative z-10 flex items-center justify-between gap-3 w-full">
                        <span className="inline-flex items-center gap-2">
                          {uploading ? (
                            <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" opacity="0.25"/><path d="M12 2a10 10 0 0 1 10 10" /></svg>
                          ) : (
                            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                              <polyline points="7 9 12 4 17 9" />
                              <line x1="12" y1="4" x2="12" y2="16" />
                            </svg>
                          )}
                          <span className="truncate">
                            {uploading && uploadProgress
                              ? `Uploading ${Math.round(uploadProgress.percent)}% · ${humanETA(uploadProgress.etaSeconds)}`
                              : 'Upload Update'}
                          </span>
                        </span>
                        <span
                          role="button"
                          aria-label="More info about uploads"
                          title="More info about uploads"
                          className="hidden md:inline-flex items-center justify-center h-[22px] w-[22px] rounded-full text-indigo-600 hover:text-indigo-800 bg-white/70 hover:bg-white shadow-sm ring-1 ring-inset ring-indigo-200 dark:bg-white/10 dark:text-indigo-300 dark:hover:text-indigo-200 dark:ring-indigo-700/40"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setUploadDialog({
                              open: true,
                              tone: 'info',
                              title: 'About Upload Updates',
                              message: 'Use this option to upload a CSV to bulk update the assigned organizations of YouTube assets.<br><br>First, create the CSV file with the target Asset IDs in a column entitled <code>asset_id</code> and their corresponding organization IDs in a column entitled <code>organization_id</code>.<br><br>Downloading CSV files of YouTube Assets and of Organizations help immensely with this process.<br><br>After upload completes, processing happens on the server and may take several minutes before changes appear.'
                            });
                          }}
                        >
                          <HelpCircle className="h-4 w-4" />
                        </span>
                      </span>
        </button>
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

        <div className="relative min-h-[240px]">
          {loading && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-white/60 dark:bg-slate-950/40 backdrop-blur-[1px] rounded-none z-10" aria-busy="true">
              <Loader2 className="h-8 w-8 animate-spin text-indigo-600 dark:text-indigo-400" />
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300 tracking-wide">Loading assets…</span>
            </div>
          )}
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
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
                          currentId={row.organization_id || undefined}
                          currentName={row.organization_name || undefined}
                          onChange={(orgId, orgName) => handleRowOrgChange(row.asset_id, orgId, orgName)}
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
      {uploadDialog.open && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4"
          role="dialog" aria-modal="true" aria-labelledby="upload-result-title"
          onKeyDown={(e) => { if (e.key === 'Escape') setUploadDialog(d => ({ ...d, open: false })); }}
        >
          <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-md" onClick={() => setUploadDialog(d => ({ ...d, open: false }))} />
          <div className="relative w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700/70 bg-white dark:bg-slate-900 shadow-xl p-6 flex flex-col gap-4">
            <div className="flex items-start gap-3">
              <div className={clsx(
                'mt-0.5 inline-flex h-9 w-9 items-center justify-center rounded-full ring-1',
                uploadDialog.tone === 'success' && 'bg-emerald-100 text-emerald-700 ring-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:ring-emerald-700/40',
                uploadDialog.tone === 'error' && 'bg-red-100 text-red-700 ring-red-200 dark:bg-red-900/30 dark:text-red-300 dark:ring-red-700/40',
                uploadDialog.tone === 'info' && 'bg-indigo-100 text-indigo-700 ring-indigo-200 dark:bg-indigo-900/30 dark:text-indigo-300 dark:ring-indigo-700/40'
              )}>
                {uploadDialog.tone === 'success' ? (
                  <CheckCircle2 className="h-5 w-5" />
                ) : uploadDialog.tone === 'error' ? (
                  <AlertTriangle className="h-5 w-5" />
                ) : (
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 8v4"/><path d="M12 16h.01"/></svg>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <h2 id="upload-result-title" className="text-base font-semibold text-slate-800 dark:text-slate-100">{uploadDialog.title}</h2>
                {uploadDialog.message && (
                  <p
                    className="mt-1 text-sm text-slate-600 dark:text-slate-300"
                    dangerouslySetInnerHTML={{ __html: uploadDialog.message }}
                  />
                )}
              </div>
              <button
                onClick={() => setUploadDialog(d => ({ ...d, open: false }))}
                className="text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300"
                aria-label="Close dialog"
              >&times;</button>
            </div>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setUploadDialog(d => ({ ...d, open: false }))}
                className="text-sm px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-600/70 bg-white dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/60"
              >Close</button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}