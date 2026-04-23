import { motion } from "framer-motion";
import { createPortal } from "react-dom";
import React from "react";
import { CheckCircle2, AlertTriangle, HelpCircle, Loader2, Search, X } from 'lucide-react';
import clsx from "clsx";
import { getMatterAssets, getMatter2Assets, getEntertainmentAssets, getAffiliateAssets, type MatterAssetItem, type EntertainmentAssetItem, downloadMatterAssets, downloadMatter2Assets, downloadEntertainmentAssets, downloadAffiliateAssets, getSignedUrlForBulkMatterAssetsUpdate, editMatterAsset, uploadToSignedUrlWithProgress } from "@/api/matterAssets";
import { getOrganizations } from "@/api/orgs";
import type { OrganizationResult } from "@/api/data";

// Utility component for a label/value pair
function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="text-[11px] leading-snug">
      <span className="font-semibold text-zinc-500 mr-1 uppercase tracking-wide">{label}:</span>
      <span className="text-zinc-200 break-words">{value || <span className="text-zinc-600">—</span>}</span>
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
    return <span className="text-[11px] text-zinc-600">—</span>;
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
            className="rounded-full bg-orange-900/30 text-orange-400 px-2 py-0.5 text-[10px] font-medium"
          >
            {tag}
          </span>
        ))}
        {!expanded && hiddenCount > 0 && (
          <button
            type="button"
            onClick={() => setExpanded(true)}
            className="rounded-full bg-zinc-800 text-zinc-400 px-2 py-0.5 text-[10px] font-medium hover:bg-zinc-700"
            aria-label={`Show ${hiddenCount} more tags`}
          >
            +{hiddenCount}
          </button>
        )}
        {expanded && hiddenCount > 0 && (
          <button
            type="button"
            onClick={() => setExpanded(false)}
            className="rounded-full bg-zinc-800 text-zinc-400 px-2 py-0.5 text-[10px] font-medium hover:bg-zinc-700"
            aria-label="Collapse tags"
          >
            −
          </button>
        )}
      </div>
      {!expanded && hiddenCount > 0 && (
        <div className="pointer-events-none absolute right-0 top-0 h-full w-10 bg-gradient-to-l from-black"></div>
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
        className="w-full flex items-center justify-between text-left border-b border-zinc-800 bg-transparent px-0 pr-7 py-2 text-sm text-white hover:border-white focus:outline-none focus:border-white transition-colors font-medium"
      >
        <span className="truncate">{currentLabel}</span>
        <svg className={`pointer-events-none absolute right-2 h-3 w-3 transition-transform ${open ? 'rotate-180' : ''}`} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7l6 6 6-6" /></svg>
      </button>
      {open && (
      <div className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-md border border-zinc-800 bg-black shadow-lg ring-1 ring-black/5">
        <div className="p-2 border-b border-zinc-800 bg-zinc-900/60 sticky top-0">
          <div className="relative">
            <input
              ref={searchInputRef}
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Search organizations..."
              className="w-full rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1 text-xs text-white shadow-inner outline-none placeholder:text-zinc-600 focus:border-zinc-600"
            />
            {searching && (
              <div className="absolute right-2 top-1/2 -translate-y-1/2">
                <Loader2 className="h-3 w-3 animate-spin text-zinc-500" />
              </div>
            )}
          </div>
        </div>
          <ul className="divide-y divide-zinc-800">
            <li>
              <button
                onClick={() => { onChange(null, null); setOpen(false); }}
                className={`w-full text-left px-3 py-1.5 hover:bg-zinc-900/60 italic text-zinc-500 ${valueId == null ? 'bg-zinc-900/40 font-medium' : ''}`}
              >
                All assets
              </button>
            </li>
            <li>
              <button
                onClick={() => { onChange(ANY_ORG_SENTINEL, null); setOpen(false); }}
                className={`w-full text-left px-3 py-1.5 hover:bg-zinc-900/60 italic text-zinc-500 ${valueId === ANY_ORG_SENTINEL ? 'bg-zinc-900/40 font-medium' : ''}`}
              >
                Any organization
              </button>
            </li>
            <li>
              <button
                onClick={() => { onChange(NO_ORG_SENTINEL, null); setOpen(false); }}
                className={`w-full text-left px-3 py-1.5 hover:bg-zinc-900/60 italic text-zinc-500 ${valueId === NO_ORG_SENTINEL ? 'bg-zinc-900/40 font-medium' : ''}`}
              >
              No organization
            </button>
          </li>
        {filtered.filter(opt => opt && opt.id && opt.name).map(opt => (
          <li key={opt.id}>
            <button
              onClick={() => { onChange(opt.id, opt.name); setOpen(false); }}
              className={`w-full text-left px-3 py-1.5 hover:bg-zinc-900/60 text-zinc-300 ${opt.id === valueId ? 'bg-zinc-900/40 font-medium text-orange-400' : ''}`}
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
  const [rows, setRows] = React.useState<(MatterAssetItem | EntertainmentAssetItem)[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [prevCursor, setPrevCursor] = React.useState<string | null>(null);
  const [nextCursor, setNextCursor] = React.useState<string | null>(null);
  const [totalStr, setTotalStr] = React.useState<string | null>(null);
  const [initialTotal, setInitialTotal] = React.useState<number | null>(null);
  const [pageNumber, setPageNumber] = React.useState(1); // 1-based page index
  const [search, setSearch] = React.useState("");
  const [debouncedSearch, setDebouncedSearch] = React.useState("");
  const [activeTab, setActiveTab] = React.useState<'music' | 'music2' | 'entertainment' | 'affiliate'>('music');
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
      // 1) fetch upload URL (before prompting file so we fail fast)
      const resp = await getSignedUrlForBulkMatterAssetsUpdate();
      if (!resp.ok || !resp.data || typeof resp.data.uploadURL !== 'string') {
        throw new Error('Failed to get upload URL');
      }
      const uploadURL = resp.data.uploadURL;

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

      // 3) upload with progress using resumable upload
      setUploading(true);
      setUploadProgress({ loaded: 0, total: file.size, percent: 0, speedBps: 0, etaSeconds: 0 });
      const controller = new AbortController();
      uploadAbortRef.current = controller;

      const res = await uploadToSignedUrlWithProgress(uploadURL, file, {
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
    
    let resp;
    if (activeTab === 'entertainment') {
      resp = await getEntertainmentAssets(dir, cursor, activeSearch, activeOrg);
    } else if (activeTab === 'affiliate') {
      resp = await getAffiliateAssets(dir, cursor, activeSearch, activeOrg);
    } else if (activeTab === 'music2') {
      resp = await getMatter2Assets(dir, cursor, activeSearch, activeOrg);
    } else {
      resp = await getMatterAssets(dir, cursor, activeSearch, activeOrg);
    }
    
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
  }, [debouncedSearch, selectedOrgId, activeTab]);

  // when debouncedSearch changes, reset page and totals, then fetch
  // Skip on initial mount since selectedOrgId/activeTab effect handles initial load
  const isInitialMount = React.useRef(true);
  React.useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }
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

  // when org filter or tab changes, reset pagination and fetch
  React.useEffect(() => {
    setPageNumber(1);
    setInitialTotal(null);
    setPrevCursor(null);
    setNextCursor(null);
    fetchAssets();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedOrgId, activeTab]);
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
          className="w-full flex items-center justify-between text-left rounded-md border border-zinc-800 bg-zinc-900/60 px-2 py-1 text-zinc-300 hover:bg-zinc-800/60 focus:outline-none focus:border-zinc-600"
        >
          <span className={`truncate ${noOrgSelected ? 'text-zinc-600' : ''}`}>{currentLabel}</span>
          <svg className={`pointer-events-none h-3 w-3 transition-transform ${open ? 'rotate-180' : ''}`} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7l6 6 6-6" /></svg>
        </button>
        {open && typeof document !== 'undefined' && createPortal(
          <div
            ref={menuRef}
            className="z-[9999] max-h-56 overflow-auto rounded-md border border-zinc-800 bg-black shadow-lg ring-1 ring-black/5 text-[11px]"
            style={{ position: 'fixed', top: menuPos.top, left: menuPos.left, width: menuPos.width }}
          >
            <div className="p-2 border-b border-zinc-800 bg-zinc-900/60 sticky top-0">
              <div className="relative">
                <input
                  ref={searchInputRef}
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                  placeholder="Search organizations..."
                  className="w-full rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1 text-[11px] text-white shadow-inner outline-none placeholder:text-zinc-600 focus:border-zinc-600"
                />
                {searching && (
                  <div className="absolute right-2 top-1/2 -translate-y-1/2">
                    <Loader2 className="h-3 w-3 animate-spin text-zinc-500" />
                  </div>
                )}
              </div>
            </div>
            <ul>
              <li className={(displayOrgs.length > 0 || (debouncedFilter && displayOrgs.length === 0)) ? "border-b border-zinc-800" : ""}>
                <button
                  onClick={() => { onChange('', undefined); setOpen(false); }}
                  className={`w-full text-left px-2 py-1 italic text-zinc-500 hover:bg-zinc-900/60 ${noOrgSelected ? 'bg-zinc-900/40 font-medium' : ''}`}
                >
                  No organization
                </button>
              </li>
              {debouncedFilter && !searching && displayOrgs.length === 0 && debouncedFilter === lastSearchedQuery ? (
                <li className="px-2 py-1 text-zinc-500 italic text-center">
                  No organizations found
                </li>
              ) : (
                displayOrgs.filter(org => org && org.id && org.name).map((org) => (
                  <li key={org.id} className="border-b last:border-b-0 border-zinc-800">
                    <button
                      onClick={() => { onChange(org.id, org.name); setOpen(false); setFilter(''); }}
                      className={`w-full text-left px-2 py-1 text-zinc-300 hover:bg-zinc-900/60 ${org.id === currentId ? 'bg-zinc-900/40 font-medium text-orange-400' : ''}`}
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

  const Pagination = () => (
    <div className={`flex items-center gap-2 text-xs`}>
      <button onClick={gotoPrev} disabled={!canPrev} className="h-8 w-8 inline-flex items-center justify-center border border-zinc-800 bg-transparent text-zinc-500 hover:bg-white hover:text-black hover:border-white transition-all duration-200 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-zinc-500 disabled:hover:border-zinc-800"><span className="sr-only">Previous</span><svg className="h-4 w-4" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5l-5 5 5 5"/></svg></button>
      <button onClick={gotoNext} disabled={!canNext} className="h-8 w-8 inline-flex items-center justify-center border border-zinc-800 bg-transparent text-zinc-500 hover:bg-white hover:text-black hover:border-white transition-all duration-200 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-zinc-500 disabled:hover:border-zinc-800"><span className="sr-only">Next</span><svg className="h-4 w-4" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M8 5l5 5-5 5"/></svg></button>
    </div>
  );

  return (
    <div className="w-full mx-auto p-8 bg-black min-h-screen text-zinc-300 font-sans selection:bg-orange-900 selection:text-white">
      {/* Header */}
      <div className="mb-8 flex items-end justify-between border-b border-zinc-900 pb-6">
        <div>
          <h1 className="text-3xl font-bold text-white tracking-tight uppercase flex items-center gap-2">
            <span className="text-orange-600">YOUTUBE</span> ASSETS
          </h1>
          <p className="text-[10px] font-bold text-zinc-500 tracking-[0.2em] mt-2 uppercase">
            {loading ? 'Loading…' : 'Browse and manage YouTube asset metadata'}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-8 border-b border-zinc-900">
        <div className="flex gap-8">
          <button
            onClick={() => setActiveTab('music')}
            className={clsx(
              "pb-4 text-[10px] font-bold uppercase tracking-widest transition-colors relative",
              activeTab === 'music' ? "text-white" : "text-zinc-600 hover:text-zinc-400"
            )}
          >
            Music Network
            {activeTab === 'music' && (
              <motion.div
                layoutId="activeTab"
                className="absolute bottom-0 left-0 right-0 h-0.5 bg-orange-600"
              />
            )}
          </button>
          <button
            onClick={() => setActiveTab('entertainment')}
            className={clsx(
              "pb-4 text-[10px] font-bold uppercase tracking-widest transition-colors relative",
              activeTab === 'entertainment' ? "text-white" : "text-zinc-600 hover:text-zinc-400"
            )}
          >
            Entertainment Network
            {activeTab === 'entertainment' && (
              <motion.div
                layoutId="activeTab"
                className="absolute bottom-0 left-0 right-0 h-0.5 bg-orange-600"
              />
            )}
          </button>
          <button
            onClick={() => setActiveTab('music2')}
            className={clsx(
              "pb-4 text-[10px] font-bold uppercase tracking-widest transition-colors relative",
              activeTab === 'music2' ? "text-white" : "text-zinc-600 hover:text-zinc-400"
            )}
          >
            2nd Music Network
            {activeTab === 'music2' && (
              <motion.div
                layoutId="activeTab"
                className="absolute bottom-0 left-0 right-0 h-0.5 bg-orange-600"
              />
            )}
          </button>
          <button
            onClick={() => setActiveTab('affiliate')}
            className={clsx(
              "pb-4 text-[10px] font-bold uppercase tracking-widest transition-colors relative",
              activeTab === 'affiliate' ? "text-white" : "text-zinc-600 hover:text-zinc-400"
            )}
          >
            Affiliate Network
            {activeTab === 'affiliate' && (
              <motion.div
                layoutId="activeTab"
                className="absolute bottom-0 left-0 right-0 h-0.5 bg-orange-600"
              />
            )}
          </button>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="mb-8">
        <div className="grid grid-cols-12 gap-6 items-end min-w-0">
          <div className="col-span-12 min-w-0">
            <label className="block text-[10px] font-bold uppercase tracking-widest text-orange-600 mb-2">SEARCH</label>
            <div className="relative group">
              <Search className="absolute left-0 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500 group-focus-within:text-white transition-colors" />
              <input
                placeholder="SEARCH ASSET IDS, NAMES..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-transparent border-b border-zinc-800 pl-8 pr-3 py-2 text-sm text-white placeholder-zinc-700 focus:outline-none focus:border-white transition-colors font-medium tracking-wide"
              />
            </div>
          </div>
          <div className="col-span-12">
            <div className="flex items-end gap-6">
              <div className="flex-1 min-w-0">
                <label className="block text-[10px] font-bold uppercase tracking-widest text-orange-600 mb-2">ORGANIZATION</label>
                <OrgFilterDropdown
                  valueId={selectedOrgId}
                  valueName={selectedOrgName}
                  onChange={(id, name) => {
                    setSelectedOrgId(id);
                    setSelectedOrgName(name ?? null);
                  }}
                />
              </div>
              <div className="flex flex-col">
                <label className="block text-[10px] font-bold uppercase tracking-widest text-orange-600 mb-2 select-none">ACTIONS</label>
                <div className="flex gap-4">
                  <button
                    type="button"
                    className="h-[38px] px-4 rounded-sm border border-zinc-800 bg-zinc-900 text-white text-xs font-bold uppercase tracking-widest hover:bg-zinc-800 hover:border-zinc-700 transition-colors focus:outline-none flex items-center justify-center gap-2"
                    aria-label={downloadingCSV ? 'Downloading CSV' : 'Download CSV'}
                    disabled={downloadingCSV}
                    title="Download CSV"
                    onClick={async () => {
                      try {
                        setDownloadingCSV(true);
                        const start = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
                        const q = search.trim() || undefined;
                        const orgParam = selectedOrgId === ANY_ORG_SENTINEL
                          ? 'ALL'
                          : (selectedOrgId === NO_ORG_SENTINEL ? 'NULL' : (selectedOrgId || undefined));
                        const res = activeTab === 'entertainment'
                          ? await downloadEntertainmentAssets(q, orgParam)
                          : (activeTab === 'affiliate'
                              ? await downloadAffiliateAssets(q, orgParam)
                              : (activeTab === 'music2'
                                  ? await downloadMatter2Assets(q, orgParam)
                                  : await downloadMatterAssets(q, orgParam)));
                        if (!res.ok) {
                          console.error(res.error || 'Failed to download CSV');
                          if (typeof window !== 'undefined') {
                            alert(res.error || 'Failed to download CSV');
                          }
                        }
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
                      <svg className="h-3 w-3 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" opacity="0.25"/><path d="M12 2a10 10 0 0 1 10 10" /></svg>
                    ) : (
                      <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>
                    )}
                    <span>{downloadingCSV ? 'Downloading…' : 'Download CSV'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleUploadUpdate}
                    title={uploading && uploadProgress ? `Speed ${humanFileSpeed(uploadProgress.speedBps)} · ETA ${humanETA(uploadProgress.etaSeconds)} (Click to cancel)` : 'Upload update file'}
                    aria-label={uploading ? 'Uploading update' : 'Upload update'}
                    className={clsx(
                      'relative overflow-hidden inline-flex items-center justify-between gap-3 h-[38px] px-4 rounded-sm text-xs font-bold uppercase tracking-widest transition-all duration-200 focus:outline-none',
                      'min-w-0 lg:min-w-[12rem]',
                      // Idle state: White background, black text (Primary Action style)
                      !uploading && 'bg-white text-black hover:bg-zinc-200',
                      // Uploading state: Darker background to show progress bar clearly, or keep it distinct
                      uploading && 'bg-zinc-900 border border-orange-900/50 text-orange-400 ring-2 ring-orange-400/40'
                    )}
                  >
                    {/* Determinate progress background - only visible when uploading */}
                    {uploading && uploadProgress && (
                      <span
                        aria-hidden
                        className="absolute left-0 top-0 bottom-0 bg-orange-700/30"
                        style={{ width: `${Math.max(0, Math.min(100, uploadProgress.percent))}%` }}
                      />
                    )}
                    <span className="relative z-10 flex items-center gap-2">
                       {uploading ? (
                          <svg className="h-3 w-3 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" opacity="0.25"/><path d="M12 2a10 10 0 0 1 10 10" /></svg>
                        ) : (
                          <svg className="h-3 w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                            <polyline points="7 9 12 4 17 9" />
                            <line x1="12" y1="4" x2="12" y2="16" />
                          </svg>
                        )}
                        <span className="truncate">
                          {uploading && uploadProgress
                            ? `Uploading ${Math.round(uploadProgress.percent)}%`
                            : 'Upload Update'}
                        </span>
                    </span>
                    <span
                      role="button"
                      aria-label="More info about uploads"
                      title="More info about uploads"
                      className={clsx(
                        "hidden md:inline-flex items-center justify-center h-[18px] w-[18px] rounded-full shadow-sm ring-1 ring-inset ml-2",
                        !uploading ? "text-zinc-500 hover:text-black bg-zinc-200 hover:bg-zinc-300 ring-zinc-300" : "text-orange-400 hover:text-orange-300 bg-zinc-800 hover:bg-zinc-700 ring-orange-900/40"
                      )}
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
                      <HelpCircle className="h-3 w-3" />
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Clear Filters */}
        {(search || selectedOrgId) && (
          <div className="mt-4 flex items-center">
            <button
              onClick={() => {
                setSearch('');
                setSelectedOrgId(null);
                setSelectedOrgName(null);
                setPageNumber(1);
                setInitialTotal(null);
                setPrevCursor(null);
                setNextCursor(null);
              }}
              className="text-[10px] font-bold uppercase tracking-widest text-rose-500 hover:text-rose-400 flex items-center gap-2 transition-colors"
            >
              <X className="h-3 w-3" />
              Clear Filters
            </button>
          </div>
        )}
      </div>

      {/* Assets Table */}
      <div className="border bg-black border-zinc-800">
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-800 bg-zinc-900/30">
          <span className="text-xs font-bold uppercase tracking-widest text-zinc-500">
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

        <div className="relative min-h-[240px] overflow-x-auto">
          {loading && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/60 backdrop-blur-[1px] z-10" aria-busy="true">
              <Loader2 className="h-8 w-8 animate-spin text-orange-600" />
              <span className="text-xs font-medium text-zinc-300 tracking-wide uppercase">Loading assets…</span>
            </div>
          )}
          <div className="divide-y divide-zinc-800">
          {!loading && error && (
            <div className="p-8 text-center text-sm text-red-400">{error}</div>
          )}
          {!loading && !error && rows.length === 0 && (
            <div className="p-8 text-center text-sm text-zinc-400">No assets found.</div>
          )}
          {!loading && !error && rows.map((row, idx) => {
            const allTags = String(row.asset_label || '').split('|').filter(Boolean);
            
            if (activeTab === 'entertainment' || activeTab === 'affiliate') {
              const entRow = row as EntertainmentAssetItem;
              return (
                <motion.div
                  key={row.asset_id + idx}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(idx * 0.004, 0.25), duration: 0.35, ease: 'easeOut' }}
                  className="group px-4 py-3 hover:bg-zinc-900/30 transition-colors"
                >
                  <div className="grid gap-6 md:gap-4 md:grid-cols-5">
                    {/* Column 1 */}
                    <div className="space-y-1">
                      <Field label="Asset ID" value={<span className="font-bold text-slate-800 dark:text-slate-100">{entRow.asset_id}</span>} />
                      {entRow.constituent_asset_id && <Field label="Other Asset IDs" value={<span>{entRow.constituent_asset_id}</span>} />}
                      <Field label="Custom ID" value={<span>{entRow.custom_id}</span>} />
                      <Field label="Asset Type" value={<span>{entRow.asset_type?.replace(/_/g,' ')}</span>} />
                    </div>
                    {/* Column 2 */}
                    <div className="space-y-1 min-w-0">
                      <Field label="Episode Title" value={<span>{entRow.episode_title}</span>} />
                    </div>
                    {/* Column 3 - Tags */}
                    <div className="space-y-1">
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Asset Labels:</div>
                      <TagList tags={allTags} />
                    </div>
                    {/* Column 4 - Empty logic or extra fields if needed */}
                    <div className="space-y-1">
                      {/* Placeholder for future fields */}
                    </div>
                    {/* Column 5 - Org (interactive assignment dropdown) */}
                    <div className="space-y-1">
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Org:</div>
                      <div className="flex items-center gap-2">
                        <div className="flex-1 min-w-0">
                          <RowOrgDropdown
                            currentId={entRow.organization_id || undefined}
                            currentName={entRow.organization_name || undefined}
                            onChange={(orgId, orgName) => handleRowOrgChange(entRow.asset_id, orgId, orgName)}
                          />
                        </div>
                        {savingOrgByAsset[entRow.asset_id] && (
                          <svg className="h-3.5 w-3.5 animate-spin text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" opacity="0.25"/><path d="M12 2a10 10 0 0 1 10 10" /></svg>
                        )}
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            }

            const musicRow = row as MatterAssetItem;
            return (
              <motion.div
                key={row.asset_id + idx}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(idx * 0.004, 0.25), duration: 0.35, ease: 'easeOut' }}
                className="group px-4 py-3 hover:bg-zinc-900/30 transition-colors"
              >
                <div className="grid gap-6 md:gap-4 md:grid-cols-5">
                  {/* Column 1 */}
                  <div className="space-y-1">
                    <Field label="Asset ID" value={<span className="font-bold text-slate-800 dark:text-slate-100">{musicRow.asset_id}</span>} />
                    {musicRow.constituent_asset_id && <Field label="Other Asset IDs" value={<span className="font-bold text-slate-800 dark:text-slate-100">{musicRow.constituent_asset_id}</span>} />}
                    <Field label="ISRC" value={<span>{musicRow.display_isrc}</span>} />
                    <Field label="Custom ID" value={<span>{musicRow.custom_id}</span>} />
                    <Field label="Asset Type" value={<span>{musicRow.asset_type?.replace(/_/g,' ')}</span>} />
                  </div>
                  {/* Column 2 */}
                  <div className="space-y-1 min-w-0">
                    <Field label="Asset Title" value={<span>{musicRow.asset_title}</span>} />
                    <Field label="Artist" value={<span>{musicRow.artist}</span>} />
                    <Field label="Album" value={<span>{musicRow.album}</span>} />
                    <Field label="Label" value={<span>{musicRow.label}</span>} />
                  </div>
                  {/* Column 3 - Tags */}
                  <div className="space-y-1">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Asset Labels:</div>
                    <TagList tags={allTags} />
                  </div>
                  {/* Column 4 - Embedded ID */}
                  <div className="space-y-1">
                    <Field label="Embedded ID" value={musicRow.embedded_asset_id || ''} />
                  </div>
                  {/* Column 5 - Org (interactive assignment dropdown) */}
                  <div className="space-y-1">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Org:</div>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 min-w-0">
                        <RowOrgDropdown
                          currentId={musicRow.organization_id || undefined}
                          currentName={musicRow.organization_name || undefined}
                          onChange={(orgId, orgName) => handleRowOrgChange(musicRow.asset_id, orgId, orgName)}
                        />
                      </div>
                      {savingOrgByAsset[musicRow.asset_id] && (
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
          <div className="flex items-center justify-between gap-4 px-6 py-4 border-t border-zinc-800 bg-zinc-900/30">
            <span className="text-xs font-bold uppercase tracking-widest text-zinc-500">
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
          <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={() => setUploadDialog(d => ({ ...d, open: false }))} />
          <div className="relative w-full max-w-md border border-zinc-800 bg-black shadow-xl p-6 flex flex-col gap-4">
            <div className="flex items-start gap-3">
              <div className={clsx(
                'mt-0.5 inline-flex h-9 w-9 items-center justify-center rounded-full ring-1',
                uploadDialog.tone === 'success' && 'bg-emerald-900/30 text-emerald-400 ring-emerald-700/40',
                uploadDialog.tone === 'error' && 'bg-red-900/30 text-red-400 ring-red-700/40',
                uploadDialog.tone === 'info' && 'bg-orange-900/30 text-orange-400 ring-orange-700/40'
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
                <h2 id="upload-result-title" className="text-base font-bold text-white uppercase tracking-wide">{uploadDialog.title}</h2>
                {uploadDialog.message && (
                  <p
                    className="mt-2 text-sm text-zinc-300"
                    dangerouslySetInnerHTML={{ __html: uploadDialog.message }}
                  />
                )}
              </div>
              <button
                onClick={() => setUploadDialog(d => ({ ...d, open: false }))}
                className="text-zinc-500 hover:text-zinc-300 text-2xl leading-none"
                aria-label="Close dialog"
              >&times;</button>
            </div>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setUploadDialog(d => ({ ...d, open: false }))}
                className="text-sm font-bold uppercase tracking-wider px-3 py-1.5 border border-zinc-800 bg-transparent text-zinc-400 hover:bg-white hover:text-black hover:border-white transition-all duration-200"
              >Close</button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}