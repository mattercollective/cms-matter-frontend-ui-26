import { motion } from "framer-motion";
import React from "react";
import { Files } from 'lucide-react';
import clsx from "clsx";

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

// Lightweight dropdown (no external logic yet)
function OrgDropdown({ current, options, variant = 'default' }: { current: string; options: string[]; variant?: 'default' | 'filter' }) {
  const [open, setOpen] = React.useState(false);
  const [value, setValue] = React.useState(current);
  const toggle = () => setOpen(o => !o);
  const handleSelect = (v: string) => { setValue(v); setOpen(false); };
  React.useEffect(() => { setValue(current); }, [current]);
  // close on outside click
  const rootRef = React.useRef<HTMLDivElement | null>(null);
  React.useEffect(() => {
    if (!open) return;
    const onPointer = (e: MouseEvent | PointerEvent) => {
      if (!rootRef.current) return;
      if (!rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('mousedown', onPointer);
    window.addEventListener('pointerdown', onPointer);
    return () => {
      window.removeEventListener('mousedown', onPointer);
      window.removeEventListener('pointerdown', onPointer);
    };
  }, [open]);
  const baseBtn = 'w-full flex items-center justify-between text-left focus:outline-none focus:ring-2 focus:ring-indigo-400/50 transition';
  const variantClasses = variant === 'filter'
    ? 'rounded-xl border border-slate-300 bg-white/70 px-10 py-2 text-sm text-slate-700 shadow-inner backdrop-blur hover:bg-white/90 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-200 dark:hover:bg-slate-800/70'
    : 'rounded-md border border-slate-300 bg-white/70 px-2 py-1 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200 dark:hover:bg-slate-700/60';
  return (
    <div ref={rootRef} className={`relative text-[11px] ${variant === 'filter' ? 'text-sm' : ''}`}>
      <button
        type="button"
        onClick={toggle}
        className={`${baseBtn} ${variantClasses} ${variant === 'filter' ? 'pl-3 pr-8 relative' : ''}`}
      >
        <span className={`truncate ${!value ? 'text-slate-400 dark:text-slate-500' : ''}`}>{value || 'Filter by org'}</span>
        <svg className={`pointer-events-none absolute ${variant === 'filter' ? 'right-3' : 'right-2'} h-3 w-3 transition-transform ${open ? 'rotate-180' : ''}`} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7l6 6 6-6" /></svg>
      </button>
      {open && (
        <div className="absolute z-20 mt-1 max-h-40 w-full overflow-auto rounded-md border border-slate-300 bg-white shadow-lg ring-1 ring-black/5 dark:border-slate-700 dark:bg-slate-800">
          <ul className="divide-y divide-slate-200 dark:divide-slate-700">
            {options.length === 0 && (
              <li className="px-2 py-1 text-slate-400">No Orgs</li>
            )}
            {options.map(opt => (
              <li key={opt}>
                <button
                  onClick={() => handleSelect(opt)}
                  className={`w-full text-left px-2 py-1 hover:bg-indigo-50 dark:hover:bg-slate-700/60 ${opt === value ? 'bg-indigo-100/70 dark:bg-slate-700/40 font-medium' : ''}`}
                >
                  {opt}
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
  const rows = assets.data;
  // pagination state
  const [page, setPage] = React.useState(1); // 1-based
  const pageSize = 25;
  // simple local list of selectable org names (placeholder)
  const orgOptions = React.useMemo(() => {
    const set = new Set<string>();
    rows.forEach(r => { if (r.org?.name) set.add(r.org.name); });
    return Array.from(set).sort();
  }, [rows]);
  // Pagination uses all rows (search disabled for now)
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  React.useEffect(() => { if (page > totalPages) setPage(totalPages); }, [totalPages, page]);
  const start = (page - 1) * pageSize;
  const pageRows = rows.slice(start, start + pageSize);
  const canPrev = page > 1;
  const canNext = page < totalPages;
  const gotoPrev = () => canPrev && setPage(p => p - 1);
  const gotoNext = () => canNext && setPage(p => p + 1);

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
            <p className="text-xs text-slate-500 dark:text-slate-400">Browse and manage YouTube asset metadata</p>
          </div>
        </div>
  <div className="w-full max-w-5xl flex flex-col gap-2">
          <div className="flex flex-col md:flex-row gap-3 md:items-end">
            <div className="flex-1 min-w-0">
              <label className="block text-xs font-medium uppercase tracking-wide text-slate-600 dark:text-slate-400 mb-1">Search</label>
              <div className="relative">
                <input
                  placeholder="Search asset IDs, names..."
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
                <OrgDropdown current={''} options={orgOptions} variant="filter" />
              </div>
              <div className="w-full md:w-auto flex gap-2">
                <div className="flex-1 md:flex-none">
                  <label className="block text-xs font-medium uppercase tracking-wide text-transparent mb-1 select-none">Export</label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium px-4 py-2 shadow focus:outline-none focus:ring-2 focus:ring-indigo-400/40 dark:border-slate-700/70 dark:bg-slate-800/40 dark:hover:bg-slate-800/70 dark:text-slate-200"
                      onClick={() => {/* TODO: implement CSV download */}}
                    >
                      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>
                      Download CSV
                    </button>
                    <button
                      type="button"
                      className="inline-flex items-center gap-2 rounded-lg border border-indigo-300 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-sm font-medium px-4 py-2 shadow focus:outline-none focus:ring-2 focus:ring-indigo-400/40 dark:border-indigo-600/60 dark:bg-indigo-900/40 dark:hover:bg-indigo-900/60 dark:text-indigo-200"
                      onClick={() => {/* TODO: implement upload logic */}}
                    >
                      {/* Upload icon: arrow up into tray */}
                      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                        <polyline points="7 9 12 4 17 9" />
                        <line x1="12" y1="4" x2="12" y2="16" />
                      </svg>
                      Upload Update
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
          <span>{rows.length} result{rows.length !== 1 && 's'}</span>
          <Pagination />
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {pageRows.map((row, idx) => {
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
                  {/* Column 5 - Org (interactive dropdown placeholder) */}
                  <div className="space-y-1">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Org:</div>
                    <OrgDropdown current={row.org?.name || ''} options={orgOptions} />
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
        <div className="flex items-center justify-between gap-4 px-4 py-2 border-t border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-slate-900/50 text-xs text-slate-500 dark:text-slate-400">
          <span>{rows.length} result{rows.length !== 1 && 's'}</span>
          <Pagination />
        </div>
      </div>
    </div>
  );
}

// Sample data
const assets = {
  "data": [
    {
      "asset_id": "__nC_Do_e4g",
      "asset_type": "SOUND_RECORDING",
      "custom_id": "",
      "display_isrc": "USS1N0911115",
      "artist": "Potluck",
      "asset_title": "Computer Love",
      "album": "Pipe Dreams",
      "label": "Suburban Noize Records",
      "constituent_asset_id": "",
      "embedded_asset_id": "A742241411233242",
      "asset_label": "CC_EXCLUSION_DISTRIBUTOR_ONLY|Sub Noize|RebelIndustries",
      "org": {
        "id": "",
        "name": ""
      }
    },
    {
      "asset_id": "_-GutsBvYbY",
      "asset_type": "SOUND_RECORDING",
      "custom_id": "",
      "display_isrc": "US3U80501161",
      "artist": "Lewis Family Band",
      "asset_title": "Joshua Fit The Battle Of Jerico",
      "album": "Handmade Hymns",
      "label": "Daywind Records",
      "constituent_asset_id": "",
      "embedded_asset_id": "A227838839448942",
      "asset_label": "Matter|Daywind Records|Matter Music",
      "org": {
        "id": "",
        "name": ""
      }
    },
    {
      "asset_id": "_2PA0wTWyhw",
      "asset_type": "SOUND_RECORDING",
      "custom_id": "",
      "display_isrc": "USS1N0410209",
      "artist": "OPM, Big B",
      "asset_title": "Luffly",
      "album": "Forthemasses",
      "label": "Suburban Noize Records",
      "constituent_asset_id": "",
      "embedded_asset_id": "A527433557154051",
      "asset_label": "Sub Noize|RebelIndustries|CC_EXCLUSION_DISTRIBUTOR_ONLY",
      "org": {
        "id": "aa56d66b-f814-44b2-954b-27e5f05b86b0",
        "name": "Disruptor Comedy"
      }
    },
    {
      "asset_id": "_2xQGP3fm-4",
      "asset_type": "SOUND_RECORDING",
      "custom_id": "",
      "display_isrc": "US3U80503083",
      "artist": "Justin Dugger",
      "asset_title": "I Need You",
      "album": "Exalting Him 2005:National Talent Search - The Finalists",
      "label": "Daywind Records",
      "constituent_asset_id": "",
      "embedded_asset_id": "A611416134938384",
      "asset_label": "Daywind Records|Matter Music|Matter",
      "org": {
        "id": "aa56d66b-f814-44b2-954b-27e5f05b86b0",
        "name": "Disruptor Comedy"
      }
    },
    {
      "asset_id": "_2Y2kFFLz9Q",
      "asset_type": "SOUND_RECORDING",
      "custom_id": "",
      "display_isrc": "USS1N0610232",
      "artist": "Potluck",
      "asset_title": "The Interview (Skit)",
      "album": "Straight Outta Humboldt",
      "label": "Suburban Noize Records",
      "constituent_asset_id": "",
      "embedded_asset_id": "A756233950540021",
      "asset_label": "CC_EXCLUSION_DISTRIBUTOR_ONLY|Sub Noize|RebelIndustries",
      "org": {
        "id": "aa56d66b-f814-44b2-954b-27e5f05b86b0",
        "name": "Disruptor Comedy"
      }
    },
    {
      "asset_id": "_3gQ30yqBn4",
      "asset_type": "SOUND_RECORDING",
      "custom_id": "",
      "display_isrc": "SEWDL0363512",
      "artist": "Jeanette MacDonald",
      "asset_title": "Smilin Through: Smilin Through",
      "album": "Legendary Ladies: Songs of Classic Cinema",
      "label": "Good Time Records",
      "constituent_asset_id": "",
      "embedded_asset_id": "A755872752422600",
      "asset_label": "Matter|Good Time Records|CC_EXCLUSION_DISTRIBUTOR_ONLY",
      "org": {
        "id": "",
        "name": ""
      }
    },
    {
      "asset_id": "_4_n9WwO4EQ",
      "asset_type": "SOUND_RECORDING",
      "custom_id": "",
      "display_isrc": "USS1N1019311",
      "artist": "Eyes Set To Kill",
      "asset_title": "Escape",
      "album": "Broken Frames",
      "label": "BreakSilence Recordings",
      "constituent_asset_id": "",
      "embedded_asset_id": "A818033233367637",
      "asset_label": "RebelIndustries|Sub Noize|CC_EXCLUSION_DISTRIBUTOR_ONLY",
      "org": {
        "id": "",
        "name": ""
      }
    },
    {
      "asset_id": "_7Iu5zJTSyc",
      "asset_type": "SOUND_RECORDING",
      "custom_id": "",
      "display_isrc": "SEWDL0388711",
      "artist": "#N/A",
      "asset_title": "#N/A",
      "album": "George Gershwin plays Gershwin",
      "label": "Good Time Records",
      "constituent_asset_id": "",
      "embedded_asset_id": "A312438020699769",
      "asset_label": "CC_EXCLUSION_DISTRIBUTOR_ONLY|Matter|Good Time Records",
      "org": {
        "id": "",
        "name": ""
      }
    },
    {
      "asset_id": "_7zFCUeX4i0",
      "asset_type": "SOUND_RECORDING",
      "custom_id": "",
      "display_isrc": "USS1N0916210",
      "artist": "Paulie Nugent",
      "asset_title": "Perfect Kind of Interlude",
      "album": "Late Night Stereo!",
      "label": "Skunk Records",
      "constituent_asset_id": "",
      "embedded_asset_id": "A526464307994947",
      "asset_label": "CC_EXCLUSION_DISTRIBUTOR_ONLY|RebelIndustries|Sub Noize",
      "org": {
        "id": "",
        "name": ""
      }
    },
    {
      "asset_id": "_B_V9yq0NU0",
      "asset_type": "SOUND_RECORDING",
      "custom_id": "6218076",
      "display_isrc": "US2Y30624805",
      "artist": "Sonny Blake",
      "asset_title": "One Room Country Shack",
      "album": "The Devil's Music: Vol. 1 - Mississippi and Memphis Bluesv",
      "label": "Good Time Records",
      "constituent_asset_id": "",
      "embedded_asset_id": "A846592165002857",
      "asset_label": "Matter Collective Music|Good Time Records",
      "org": {
        "id": "",
        "name": ""
      }
    },
    {
      "asset_id": "_bDFZx-YIKM",
      "asset_type": "SOUND_RECORDING",
      "custom_id": "",
      "display_isrc": "USS1N0410097",
      "artist": "Mower",
      "asset_title": "Shut Up And Skate",
      "album": "Mower",
      "label": "Suburban Noize Records",
      "constituent_asset_id": "",
      "embedded_asset_id": "A140372804044916",
      "asset_label": "RebelIndustries|Sub Noize|CC_EXCLUSION_DISTRIBUTOR_ONLY",
      "org": {
        "id": "",
        "name": ""
      }
    },
    {
      "asset_id": "_bkkjLUCLb4",
      "asset_type": "SOUND_RECORDING",
      "custom_id": "",
      "display_isrc": "US3U80502558",
      "artist": "Daywind",
      "asset_title": "Hallelujah (Your Love Is Amazing)",
      "album": "16 Great Praise \u0026 Worship Classics Volume 7",
      "label": "Daywind Records",
      "constituent_asset_id": "",
      "embedded_asset_id": "A370876204430523",
      "asset_label": "Daywind Records|Matter Music|Worship|Matter",
      "org": {
        "id": "",
        "name": ""
      }
    },
    {
      "asset_id": "_bl4lSLJfkE",
      "asset_type": "SOUND_RECORDING",
      "custom_id": "",
      "display_isrc": "SEWDL0303231",
      "artist": "Dave Willetts",
      "asset_title": "Come Rain Or Come Shine",
      "album": "Show Time Vol. 3",
      "label": "Good Time Records",
      "constituent_asset_id": "",
      "embedded_asset_id": "A117927525217155",
      "asset_label": "Matter|Good Time Records|CC_EXCLUSION_DISTRIBUTOR_ONLY",
      "org": {
        "id": "",
        "name": ""
      }
    },
    {
      "asset_id": "_FtcwBLmyp4",
      "asset_type": "SOUND_RECORDING",
      "custom_id": "",
      "display_isrc": "USDMG0842607",
      "artist": "Drew Holcomb \u0026 the Neighbors",
      "asset_title": "Heartache Heartbreak",
      "album": "Passenger Seat",
      "label": "Dualtone",
      "constituent_asset_id": "",
      "embedded_asset_id": "A720522782654826",
      "asset_label": "MTTR_DREWHOLC0081",
      "org": {
        "id": "",
        "name": ""
      }
    },
    {
      "asset_id": "0CxFPXUpyRM",
      "asset_type": "SOUND_RECORDING",
      "custom_id": "",
      "display_isrc": "USS1N0913615",
      "artist": "Swollen Members, Krondon, Talib Kweli, Phil Da Agony, Madchild",
      "asset_title": "Crossfire",
      "album": "Armed to the Teeth",
      "label": "Suburban Noize Records",
      "constituent_asset_id": "",
      "embedded_asset_id": "A954959667152620",
      "asset_label": "RebelIndustries|CC_EXCLUSION_DISTRIBUTOR_ONLY|Sub Noize",
      "org": {
        "id": "",
        "name": ""
      }
    },
    {
      "asset_id": "0dL5rRDmOYc",
      "asset_type": "SOUND_RECORDING",
      "custom_id": "",
      "display_isrc": "US3U80501999",
      "artist": "Daywind",
      "asset_title": "Christmas Guest",
      "album": "16 Great Christmas Classics Volume 1",
      "label": "Daywind Records",
      "constituent_asset_id": "",
      "embedded_asset_id": "A469261002820124",
      "asset_label": "Matter Music|Matter|Daywind Records|CC_EXCLUSION_DISTRIBUTOR_ONLY",
      "org": {
        "id": "",
        "name": ""
      }
    },
    {
      "asset_id": "0egJKb0QnW0",
      "asset_type": "SOUND_RECORDING",
      "custom_id": "",
      "display_isrc": "SEWDL0326004",
      "artist": "Paul Horn",
      "asset_title": "Here's That Rainy Day",
      "album": "Chillin' in the Name Of...Jazz",
      "label": "Good Time Records",
      "constituent_asset_id": "A645073031680422 A856608644809041",
      "embedded_asset_id": "A675860743047041",
      "asset_label": "Matter|CC_EXCLUSION_DISTRIBUTOR_ONLY|Good Time Records",
      "org": {
        "id": "",
        "name": ""
      }
    },
    {
      "asset_id": "0eZRWAlrrCs",
      "asset_type": "SOUND_RECORDING",
      "custom_id": "",
      "display_isrc": "US3U80500003",
      "artist": "Amber Nelon Thompson",
      "asset_title": "Angels",
      "album": "Show \u0026 Tell",
      "label": "Daywind Records",
      "constituent_asset_id": "",
      "embedded_asset_id": "A742953597161037",
      "asset_label": "Matter|Daywind Records|Matter Music",
      "org": {
        "id": "",
        "name": ""
      }
    }
  ],
  "prev": "",
  "next": "eyJhc3NldF9pZCI6IjBlWlJXQWxyckNzIn0",
  "total": "0-100/376926"
};