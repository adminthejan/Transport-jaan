import React, { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";

/**
 * Keeps long dashboard lists from stretching the layout.
 *
 *   const list = useSeeAll(rows, 5);
 *   list.visible.map(...)
 *   <SeeAllButton {...list} />
 *
 * Collapsed: first `limit` items. Expanded: every item; wrap the list in
 * `list.scrollClass` so a very long list scrolls inside its card instead of
 * pushing the rest of the page down.
 */
export const useSeeAll = (items, limit = 5) => {
    const [open, setOpen] = useState(false);
    const list = Array.isArray(items) ? items : [];
    const hidden = Math.max(0, list.length - limit);
    return {
        visible: open ? list : list.slice(0, limit),
        total: list.length,
        hidden,
        open,
        toggle: () => setOpen((o) => !o),
        scrollClass: open && hidden > 0 ? "max-h-[520px] overflow-y-auto pr-1" : "",
    };
};

export const SeeAllButton = ({ hidden, open, toggle, total, className = "", label = "See all" }) => {
    if (!hidden) return null;
    return (
        <button
            type="button"
            onClick={toggle}
            aria-expanded={open}
            className={`mx-auto mt-3 flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-[12px] font-[700] text-blue-700 transition-colors hover:bg-blue-50 ${className}`}
        >
            {open ? (
                <>Show less <ChevronUp className="h-3.5 w-3.5" /></>
            ) : (
                <>{label} ({total}) <ChevronDown className="h-3.5 w-3.5" /></>
            )}
        </button>
    );
};
