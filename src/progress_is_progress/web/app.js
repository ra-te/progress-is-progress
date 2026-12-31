/* ==========================================================================
   Progress is Progress — Offline Glassmorphic Desktop App Logic
   Zero external dependencies. Communicates with Python SQLite via pywebview.
   ========================================================================== */

(function () {
  "use strict";

  // ------------------------------------------------------------------------
  // Constants & Palette Definitions (exact hex values from palette/ folder)
  // ------------------------------------------------------------------------

  const PALETTE_SWATCHES = [
    { value: "neutral", label: "Neutral Glass" },
    { value: "#ADFDFF", label: "Ice Cyan" },
    { value: "#66FCFF", label: "Bright Cyan" },
    { value: "#1FFAFF", label: "Vivid Cyan" },
    { value: "#D4FFAD", label: "Soft Lime" },
    { value: "#AFFF66", label: "Lime Green" },
    { value: "#8AFF1F", label: "Vivid Lime" },
    { value: "#D8ADFF", label: "Soft Lavender" },
    { value: "#B666FF", label: "Electric Purple" },
    { value: "#941FFF", label: "Vivid Violet" },
    { value: "#FFAFAD", label: "Soft Coral" },
    { value: "#FF6966", label: "Coral Red" },
    { value: "#FF231F", label: "Vivid Red" },
  ];

  const AUTO_NEW_COLORS = [
    "#66FCFF",
    "#B666FF",
    "#AFFF66",
    "#FF6966",
    "#D8ADFF",
    "#ADFDFF",
    "#D4FFAD",
    "#FFAFAD",
  ];

  const COLUMNS = [
    { key: "name", label: "Task Name", minWidth: 140, icon: "text", manageable: false },
    { key: "status", label: "Status", minWidth: 118, icon: "status", manageable: true, field: "status", taskProp: "status_id" },
    { key: "due_date", label: "Due Date", minWidth: 112, icon: "calendar", manageable: false },
    { key: "priority", label: "Priority", minWidth: 102, icon: "priority", manageable: true, field: "priority", taskProp: "priority_id" },
    { key: "task_type", label: "Task Type", minWidth: 112, icon: "tag", manageable: true, field: "task_type", taskProp: "task_type_id" },
    { key: "location", label: "Location", minWidth: 110, icon: "pin", manageable: false },
    { key: "description", label: "Description", minWidth: 140, icon: "notes", manageable: false },
    { key: "effort_level", label: "Effort Level", minWidth: 112, icon: "effort", manageable: true, field: "effort_level", taskProp: "effort_id" },
  ];

  const FIELD_LABELS = {
    status: "Status",
    priority: "Priority",
    task_type: "Task Type",
    effort_level: "Effort Level",
  };

  const FIELD_TASK_PROP = {
    status: "status_id",
    priority: "priority_id",
    task_type: "task_type_id",
    effort_level: "effort_id",
  };

  const PAGE_ICONS = {
    check: '<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9.5" stroke="currentColor" stroke-width="1.9"/><path d="M8.2 12.4L10.8 15L16.2 9.4" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    sparkle: '<svg viewBox="0 0 24 24" fill="none"><path d="M12 2.5L14.4 9.6L21.5 12L14.4 14.4L12 21.5L9.6 14.4L2.5 12L9.6 9.6L12 2.5Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
    bolt: '<svg viewBox="0 0 24 24" fill="none"><path d="M13.2 2.5L5.5 13.2H11.8L10.8 21.5L18.5 10.8H12.2L13.2 2.5Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
    target: '<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="5" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="1.7" fill="currentColor"/></svg>',
    layers: '<svg viewBox="0 0 24 24" fill="none"><path d="M12 3.5L20.5 8L12 12.5L3.5 8L12 3.5Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M3.5 12.5L12 17L20.5 12.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M3.5 16.5L12 21L20.5 16.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    compass: '<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9.2" stroke="currentColor" stroke-width="1.8"/><polygon points="15.8,8.2 13.7,13.7 8.2,15.8 10.3,10.3" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none"><path d="M4.5 5.5C4.5 4.4 5.4 3.5 6.5 3.5H19.5V19.5H6.5C5.4 19.5 4.5 20.4 4.5 21.5V5.5Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M4.5 18.5C4.5 17.4 5.4 16.5 6.5 16.5H19.5" stroke="currentColor" stroke-width="1.8"/></svg>',
    flame: '<svg viewBox="0 0 24 24" fill="none"><path d="M12.4 2.8C12.4 2.8 17.5 6.7 17.5 12.2C17.5 16.2 14.9 20.5 11.8 20.5C8.3 20.5 6 17.7 6 14C6 11.4 7.5 9.1 8.8 7.8C8.8 9.7 9.9 10.6 9.9 10.6C9.9 10.6 10.4 6.1 12.4 2.8Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
    star: '<svg viewBox="0 0 24 24" fill="none"><path d="M12 3L14.8 8.7L21 9.6L16.5 14L17.6 20.2L12 17.2L6.4 20.2L7.5 14L3 9.6L9.2 8.7L12 3Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
    rocket: '<svg viewBox="0 0 24 24" fill="none"><path d="M14.5 4.5C17.5 3.8 19.8 4.2 19.8 4.2C19.8 4.2 20.2 6.5 19.5 9.5C18.8 12.4 16.5 15.1 13.7 17.3L6.7 10.3C8.9 7.5 11.6 5.2 14.5 4.5Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M7.5 16.5L4.5 19.5M9.5 19.5L8 21M4.5 14.5L3 16" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    diamond: '<svg viewBox="0 0 24 24" fill="none"><path d="M6.5 4.5H17.5L21 9.5L12 20L3 9.5L6.5 4.5Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M3 9.5H21" stroke="currentColor" stroke-width="1.5"/></svg>',
    leaf: '<svg viewBox="0 0 24 24" fill="none"><path d="M19.5 4.5C12 4.5 6 8.2 5.5 17.5C14.8 17 19.5 11.5 19.5 4.5Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M5 19C7.5 15.5 11 12.5 15 10" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  };

  const COL_ICONS = {
    text: '<svg class="th-col-icon" viewBox="0 0 16 16" fill="none"><path d="M2.5 12L5.3 4H6.7L9.5 12M3.4 9.5H8.6M11 8.6C11 7.6 11.8 7 12.8 7C13.7 7 14.3 7.5 14.3 8.5V12M14.3 9.7H12.5C11.4 9.7 10.8 10.2 10.8 10.9C10.8 11.6 11.4 12.1 12.3 12.1C13.2 12.1 13.9 11.6 14.3 10.9" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    status: '<svg class="th-col-icon" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="5.5" stroke="currentColor" stroke-width="1.4" stroke-dasharray="2.4 2.2"/><circle cx="8" cy="8" r="2" fill="currentColor"/></svg>',
    calendar: '<svg class="th-col-icon" viewBox="0 0 16 16" fill="none"><rect x="2.2" y="3.2" width="11.6" height="10.6" rx="2" stroke="currentColor" stroke-width="1.35"/><path d="M2.2 6.5H13.8M5.2 2V4.2M10.8 2V4.2" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/></svg>',
    priority: '<svg class="th-col-icon" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="5.8" stroke="currentColor" stroke-width="1.35"/><path d="M5.6 7.2L8 9.8L10.4 7.2" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    tag: '<svg class="th-col-icon" viewBox="0 0 16 16" fill="none"><path d="M2.6 8.3V3.6C2.6 3 3 2.6 3.6 2.6H8.3L13.5 7.8C13.9 8.2 13.9 8.8 13.5 9.2L9.2 13.5C8.8 13.9 8.2 13.9 7.8 13.5L2.6 8.3Z" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/><circle cx="5.8" cy="5.8" r="1" fill="currentColor"/></svg>',
    pin: '<svg class="th-col-icon" viewBox="0 0 16 16" fill="none"><path d="M8 14C8 14 12.5 10.2 12.5 6.8C12.5 4.3 10.5 2.3 8 2.3C5.5 2.3 3.5 4.3 3.5 6.8C3.5 10.2 8 14 8 14Z" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/><circle cx="8" cy="6.8" r="1.6" stroke="currentColor" stroke-width="1.3"/></svg>',
    notes: '<svg class="th-col-icon" viewBox="0 0 16 16" fill="none"><path d="M2.5 4H13.5M2.5 8H13.5M2.5 12H9.2" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
    effort: '<svg class="th-col-icon" viewBox="0 0 16 16" fill="none"><path d="M4.2 2.4H11.8M4.2 13.6H11.8M5.2 2.4V4.8C5.2 6.3 8 8 8 8C8 8 10.8 6.3 10.8 4.8V2.4M5.2 13.6V11.2C5.2 9.7 8 8 8 8C8 8 10.8 9.7 10.8 11.2V13.6" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  };

  const SVG = {
    gear: '<svg viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="2.2" stroke="currentColor" stroke-width="1.35"/><path d="M8 2.2V3.8M8 12.2V13.8M2.2 8H3.8M12.2 8H13.8M3.9 3.9L5 5M11 11L12.1 12.1M12.1 3.9L11 5M5 11L3.9 12.1" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/></svg>',
    sortArrow: '<svg class="th-sort-indicator" viewBox="0 0 12 12" fill="none"><path d="M6 2.5V9.5M6 2.5L3.3 5.2M6 2.5L8.7 5.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    expand: '<svg viewBox="0 0 16 16" fill="none"><path d="M9.5 2.5H13.5V6.5M6.5 13.5H2.5V9.5M13.5 2.5L9.2 6.8M2.5 13.5L6.8 9.2" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    trash: '<svg viewBox="0 0 16 16" fill="none"><path d="M3 4.5H13M6.2 2.5H9.8M4.5 4.5L5.1 12.6C5.1 13.2 5.6 13.6 6.2 13.6H9.8C10.4 13.6 10.9 13.2 10.9 12.6L11.5 4.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    edit: '<svg viewBox="0 0 16 16" fill="none"><path d="M11.3 2.7L13.3 4.7L5.6 12.4L2.8 13.2L3.6 10.4L11.3 2.7Z" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/></svg>',
    check: '<svg viewBox="0 0 14 14" fill="none"><path d="M2.6 7.3L5.6 10.3L11.5 4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    up: '<svg viewBox="0 0 14 14" fill="none"><path d="M3.5 8.5L7 5L10.5 8.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    down: '<svg viewBox="0 0 14 14" fill="none"><path d="M3.5 5.5L7 9L10.5 5.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    close: '<svg viewBox="0 0 14 14" fill="none"><path d="M3.2 3.2L10.8 10.8M10.8 3.2L3.2 10.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    copy: '<svg viewBox="0 0 16 16" fill="none"><rect x="5.5" y="5.5" width="8" height="8" rx="1.6" stroke="currentColor" stroke-width="1.35"/><path d="M10.5 5.5V3.9C10.5 3.1 9.9 2.5 9.1 2.5H3.9C3.1 2.5 2.5 3.1 2.5 3.9V9.1C2.5 9.9 3.1 10.5 3.9 10.5H5.5" stroke="currentColor" stroke-width="1.35"/></svg>',
    chevLeft: '<svg viewBox="0 0 14 14" fill="none"><path d="M8.5 3.2L4.8 7L8.5 10.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    chevRight: '<svg viewBox="0 0 14 14" fill="none"><path d="M5.5 3.2L9.2 7L5.5 10.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    image: '<svg viewBox="0 0 16 16" fill="none"><rect x="2" y="3" width="12" height="10" rx="2" stroke="currentColor" stroke-width="1.35"/><circle cx="5.6" cy="6.2" r="1.1" fill="currentColor"/><path d="M2.6 11.4L6.2 8.2L8.9 10.6L10.8 8.9L13.4 11.4" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    moveVert: '<svg viewBox="0 0 16 16" fill="none"><path d="M8 2.2V13.8M8 2.2L5.5 4.7M8 2.2L10.5 4.7M8 13.8L5.5 11.3M8 13.8L10.5 11.3" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  };

  // ------------------------------------------------------------------------
  // Application State
  // ------------------------------------------------------------------------

  const state = {
    tasks: [],
    options: {
      status: [],
      priority: [],
      task_type: [],
      effort_level: [],
    },
    locations: [],
    settings: {
      page_title: "To-Do",
      page_icon: "check",
      page_description: "Small steps still move you forward.",
      backdrop_theme: "green",
      cover_image: null,
      cover_position: 50,
      hide_completed: false,
      sort_by: "due_date",
      sort_dir: "asc",
      column_widths: {},
    },
    coverImageDataUrl: null,
    isRepositioningCover: false,
    coverDragPos: 50,
    searchQuery: "",
    filters: {
      status: new Set(),
      priority: new Set(),
      task_type: new Set(),
      location: new Set(),
      effort_level: new Set(),
    },
    activePopover: null,
    activeModal: null,
    undoTimers: new Map(),
  };

  // ------------------------------------------------------------------------
  // Bridge to Python (pywebview.api or local HTTP test harness)
  // ------------------------------------------------------------------------

  function isBridgeReady(method = "get_state") {
    if (window.__PIP_HTTP_BRIDGE__) return true;
    return Boolean(
      window.pywebview &&
      window.pywebview.api &&
      typeof window.pywebview.api[method] === "function"
    );
  }

  function waitForBridge(method = "get_state", timeoutMs = 15000) {
    return new Promise((resolve, reject) => {
      if (isBridgeReady(method)) {
        resolve();
        return;
      }

      let settled = false;
      let timer = null;
      let timeoutId = null;

      const cleanup = () => {
        if (timer !== null) {
          clearInterval(timer);
          timer = null;
        }
        if (timeoutId !== null) {
          clearTimeout(timeoutId);
          timeoutId = null;
        }
        window.removeEventListener("pywebviewready", checkReady);
      };

      const checkReady = () => {
        if (settled) return;
        if (isBridgeReady(method)) {
          settled = true;
          cleanup();
          resolve();
        }
      };

      window.addEventListener("pywebviewready", checkReady);
      timer = setInterval(checkReady, 40);
      timeoutId = setTimeout(() => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new Error("Desktop bridge is not ready."));
      }, timeoutMs);
    });
  }

  async function callApi(method, ...args) {
    if (!isBridgeReady(method)) {
      await waitForBridge(method);
    }
    let response;
    if (window.pywebview && window.pywebview.api && typeof window.pywebview.api[method] === "function") {
      response = await window.pywebview.api[method](...args);
    } else if (window.__PIP_HTTP_BRIDGE__) {
      const res = await fetch(`/__api/${method}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ args }),
      });
      response = await res.json();
    } else {
      throw new Error("Desktop bridge is not ready.");
    }
    if (!response || response.ok !== true) {
      throw new Error((response && response.error) || "Unknown error");
    }
    return response.data;
  }

  // ------------------------------------------------------------------------
  // Color & Formatting Helpers
  // ------------------------------------------------------------------------

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function hexToRgb(hex) {
    const clean = String(hex || "").replace("#", "").trim();
    if (clean.length !== 6) return null;
    const num = parseInt(clean, 16);
    if (Number.isNaN(num)) return null;
    return {
      r: (num >> 16) & 255,
      g: (num >> 8) & 255,
      b: num & 255,
    };
  }

  function computeTagStyles(color) {
    if (!color || color === "neutral") {
      return {
        bg: "rgba(255, 255, 255, 0.085)",
        border: "rgba(255, 255, 255, 0.19)",
        text: "#E4E8F5",
        dot: "#A4AEC8",
        dotGlow: "rgba(164, 174, 200, 0.45)",
      };
    }
    const rgb = hexToRgb(color);
    if (!rgb) {
      return computeTagStyles("neutral");
    }
    // Perceived luminance (0..255)
    const lum = 0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b;
    // Lift darker colors so label text is always crisp and readable on dark glass
    const lift = lum < 110 ? 0.58 : lum < 175 ? 0.34 : 0.12;
    const tr = Math.round(rgb.r + (255 - rgb.r) * lift);
    const tg = Math.round(rgb.g + (255 - rgb.g) * lift);
    const tb = Math.round(rgb.b + (255 - rgb.b) * lift);
    return {
      bg: `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.18)`,
      border: `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.44)`,
      text: `rgb(${tr}, ${tg}, ${tb})`,
      dot: color,
      dotGlow: `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.72)`,
    };
  }

  function renderTagPillHtml(option, isStatus = false) {
    if (!option) return "";
    const effectiveColor = option.field === "task_type" ? "neutral" : option.color;
    const st = computeTagStyles(effectiveColor);
    const dotHtml = isStatus
      ? `<span class="tag-dot" style="background:${st.dot};box-shadow:0 0 8px ${st.dotGlow};"></span>`
      : "";
    return `
      <span class="tag-pill${isStatus ? " is-status" : ""}" style="background:${st.bg};border-color:${st.border};color:${st.text};">
        ${dotHtml}
        <span class="tag-pill-text">${escapeHtml(option.name)}</span>
      </span>
    `;
  }

  function getOptionById(field, id) {
    if (id == null) return null;
    const list = state.options[field] || [];
    return list.find((o) => o.id === id) || null;
  }

  function isTaskCompleted(task) {
    const statusOpt = getOptionById("status", task.status_id);
    return Boolean(statusOpt && statusOpt.is_completed);
  }

  function getTodayIso() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function addDaysIso(offsetDays) {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function formatDisplayDate(iso) {
    if (!iso) return "";
    const parts = iso.split("-");
    if (parts.length !== 3) return iso;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }

  function getNextAutoColor(field) {
    if (field === "task_type") return "neutral";
    const existing = state.options[field] || [];
    return AUTO_NEW_COLORS[existing.length % AUTO_NEW_COLORS.length];
  }

  // ------------------------------------------------------------------------
  // Popover Positioning & Lifecycle
  // ------------------------------------------------------------------------

  const popoverRoot = document.getElementById("popoverRoot");
  const modalBackdrop = document.getElementById("modalBackdrop");
  const modalContainer = document.getElementById("modalContainer");

  function closePopover() {
    if (state.activePopover && typeof state.activePopover.onClose === "function") {
      state.activePopover.onClose();
    }
    state.activePopover = null;
    popoverRoot.innerHTML = "";
  }

  function positionPopover(el, anchorRect, preferredAlign = "left") {
    const margin = 10;
    el.style.left = "0px";
    el.style.top = "0px";
    popoverRoot.appendChild(el);

    const rect = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let left = preferredAlign === "right" ? anchorRect.right - rect.width : anchorRect.left;
    let top = anchorRect.bottom + 6;

    if (left + rect.width > vw - margin) {
      left = Math.max(margin, vw - rect.width - margin);
    }
    if (left < margin) {
      left = margin;
    }

    if (top + rect.height > vh - margin) {
      const aboveTop = anchorRect.top - rect.height - 6;
      if (aboveTop >= margin) {
        top = aboveTop;
      } else {
        top = Math.max(margin, vh - rect.height - margin);
      }
    }

    el.style.left = `${Math.round(left)}px`;
    el.style.top = `${Math.round(top)}px`;
  }

  function openPopover(anchorRect, el, options = {}) {
    closePopover();
    state.activePopover = {
      el,
      anchorRect,
      onClose: options.onClose || null,
      keepOpenSelector: options.keepOpenSelector || null,
    };
    positionPopover(el, anchorRect, options.align || "left");
  }

  // ------------------------------------------------------------------------
  // Header, Cover Image & Colorway Rendering
  // ------------------------------------------------------------------------

  const VALID_THEMES = new Set(["green", "blue", "purple", "red"]);

  function applyTheme(theme) {
    const resolved = VALID_THEMES.has(theme) ? theme : "green";
    document.documentElement.setAttribute("data-theme", resolved);
    document.querySelectorAll(".theme-chip").forEach((chip) => {
      chip.classList.toggle("active", chip.dataset.themeChoice === resolved);
    });
  }

  function renderCoverBanner() {
    const banner = document.getElementById("coverBanner");
    const img = document.getElementById("coverImage");
    const emptyBtn = document.getElementById("coverEmptyUploadBtn");
    const repoControls = document.getElementById("coverRepositionControls");
    const repoHint = document.getElementById("coverRepositionHint");

    const hasImage = Boolean(state.coverImageDataUrl);
    banner.classList.toggle("no-image", !hasImage);
    banner.classList.toggle("repositioning", state.isRepositioningCover);

    if (hasImage) {
      if (img.src !== state.coverImageDataUrl) {
        img.src = state.coverImageDataUrl;
      }
      const pos = state.isRepositioningCover
        ? state.coverDragPos
        : Number(state.settings.cover_position ?? 50);
      img.style.objectPosition = `50% ${pos}%`;
      img.classList.remove("hidden");
      emptyBtn.classList.add("hidden");
      repoControls.classList.toggle("hidden", !state.isRepositioningCover);
      repoHint.classList.toggle("hidden", !state.isRepositioningCover);
    } else {
      img.removeAttribute("src");
      img.classList.add("hidden");
      emptyBtn.classList.remove("hidden");
      repoControls.classList.add("hidden");
      repoHint.classList.add("hidden");
    }
  }

  function renderHeader() {
    applyTheme(state.settings.backdrop_theme || "green");
    renderCoverBanner();

    const iconKey = PAGE_ICONS[state.settings.page_icon] ? state.settings.page_icon : "check";
    document.getElementById("pageIconSvg").innerHTML = PAGE_ICONS[iconKey];

    const titleEl = document.getElementById("pageTitle");
    if (document.activeElement !== titleEl) {
      titleEl.textContent = state.settings.page_title || "To-Do";
    }

    const descEl = document.getElementById("pageDescription");
    if (document.activeElement !== descEl) {
      descEl.textContent = state.settings.page_description || "";
    }
  }

  function handleCoverFileSelected(file) {
    if (!file) return;
    if (!file.type || !file.type.startsWith("image/")) {
      showErrorToast("Please choose an image file (PNG, JPG, WebP, GIF, or BMP).");
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      showErrorToast("Image is larger than 15 MB. Please pick a smaller image.");
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const dataUrl = String(reader.result || "");
        const res = await callApi("upload_cover_image", dataUrl);
        state.settings = res.settings;
        state.coverImageDataUrl = res.cover_image_data_url;
        state.isRepositioningCover = false;
        renderCoverBanner();
      } catch (err) {
        showErrorToast(err.message);
      }
    };
    reader.onerror = () => showErrorToast("Could not read selected image file.");
    reader.readAsDataURL(file);
  }

  function openBannerMenuPopover(anchorRect, openCoverPicker) {
    const menuBtn = document.getElementById("bannerMenuBtn");
    const pop = document.createElement("div");
    pop.className = "glass-popover banner-menu-popover";
    pop.dataset.popoverKind = "banner-menu";

    const THEMES = [
      { id: "green", label: "Green", dot: "dot-green" },
      { id: "blue", label: "Blue", dot: "dot-blue" },
      { id: "purple", label: "Purple", dot: "dot-purple" },
      { id: "red", label: "Red", dot: "dot-red" },
    ];

    const renderMenu = () => {
      const currentTheme = VALID_THEMES.has(state.settings.backdrop_theme)
        ? state.settings.backdrop_theme
        : "green";
      const hasCover = Boolean(state.coverImageDataUrl);

      const themeBtns = THEMES.map(
        (t) => `
          <button type="button" class="theme-chip${t.id === currentTheme ? " active" : ""}" data-theme-choice="${t.id}">
            <span class="theme-dot ${t.dot}"></span>
            <span>${t.label}</span>
          </button>
        `
      ).join("");

      const coverActions = hasCover
        ? `
          <button type="button" class="context-item" id="menuChangeCover">${SVG.image}<span>Change cover image</span></button>
          <button type="button" class="context-item" id="menuRepositionCover">${SVG.moveVert}<span>Reposition image</span></button>
          <button type="button" class="context-item danger" id="menuRemoveCover">${SVG.trash}<span>Remove cover image</span></button>
        `
        : `
          <button type="button" class="context-item" id="menuUploadCover">${SVG.image}<span>Upload cover image</span></button>
        `;

      pop.innerHTML = `
        <div class="banner-menu-section">
          <div class="banner-menu-label">Color Theme</div>
          <div class="theme-grid">${themeBtns}</div>
        </div>
        <div class="banner-menu-section">
          <div class="banner-menu-label">Cover Image</div>
          <div>${coverActions}</div>
        </div>
      `;

      pop.querySelectorAll(".theme-chip").forEach((chip) => {
        chip.addEventListener("click", async () => {
          const theme = chip.dataset.themeChoice;
          state.settings.backdrop_theme = theme;
          applyTheme(theme);
          renderMenu();
          try {
            const res = await callApi("update_settings", { backdrop_theme: theme });
            state.settings = res.settings;
          } catch (err) {
            showErrorToast(err.message);
          }
        });
      });

      const uploadBtn = pop.querySelector("#menuUploadCover");
      if (uploadBtn) {
        uploadBtn.addEventListener("click", () => {
          closePopover();
          openCoverPicker();
        });
      }

      const changeBtn = pop.querySelector("#menuChangeCover");
      if (changeBtn) {
        changeBtn.addEventListener("click", () => {
          closePopover();
          openCoverPicker();
        });
      }

      const repoBtn = pop.querySelector("#menuRepositionCover");
      if (repoBtn) {
        repoBtn.addEventListener("click", () => {
          closePopover();
          state.isRepositioningCover = true;
          state.coverDragPos = Number(state.settings.cover_position ?? 50);
          renderCoverBanner();
        });
      }

      const removeBtn = pop.querySelector("#menuRemoveCover");
      if (removeBtn) {
        removeBtn.addEventListener("click", async () => {
          closePopover();
          try {
            const res = await callApi("remove_cover_image");
            state.settings = res.settings;
            state.coverImageDataUrl = null;
            state.isRepositioningCover = false;
            renderCoverBanner();
          } catch (err) {
            showErrorToast(err.message);
          }
        });
      }
    };

    renderMenu();
    menuBtn.classList.add("active");
    menuBtn.setAttribute("aria-expanded", "true");
    openPopover(anchorRect, pop, {
      align: "right",
      onClose: () => {
        menuBtn.classList.remove("active");
        menuBtn.setAttribute("aria-expanded", "false");
      },
    });
  }

  function bindHeaderEvents() {
    // Cover image upload, drag-and-drop, reposition, and collapsed sandwich menu
    const banner = document.getElementById("coverBanner");
    const fileInput = document.getElementById("coverFileInput");
    const menuBtn = document.getElementById("bannerMenuBtn");
    const openPicker = () => {
      fileInput.value = "";
      fileInput.click();
    };

    menuBtn.addEventListener("mousedown", (e) => {
      e.stopPropagation();
    });
    menuBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (state.activePopover && state.activePopover.el.dataset.popoverKind === "banner-menu") {
        closePopover();
        return;
      }
      openBannerMenuPopover(menuBtn.getBoundingClientRect(), openPicker);
    });

    document.getElementById("coverEmptyUploadBtn").addEventListener("click", openPicker);

    fileInput.addEventListener("change", () => {
      if (fileInput.files && fileInput.files[0]) {
        handleCoverFileSelected(fileInput.files[0]);
      }
    });

    banner.addEventListener("dragover", (e) => {
      e.preventDefault();
      banner.classList.add("drag-over");
    });
    banner.addEventListener("dragleave", () => {
      banner.classList.remove("drag-over");
    });
    banner.addEventListener("drop", (e) => {
      e.preventDefault();
      banner.classList.remove("drag-over");
      const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (file) handleCoverFileSelected(file);
    });

    document.getElementById("cancelRepositionBtn").addEventListener("click", () => {
      state.isRepositioningCover = false;
      renderCoverBanner();
    });

    document.getElementById("saveRepositionBtn").addEventListener("click", async () => {
      const nextPos = Math.round(state.coverDragPos);
      state.settings.cover_position = nextPos;
      state.isRepositioningCover = false;
      renderCoverBanner();
      try {
        const res = await callApi("update_settings", { cover_position: nextPos });
        state.settings = res.settings;
      } catch (err) {
        showErrorToast(err.message);
      }
    });

    banner.addEventListener("mousedown", (e) => {
      if (!state.isRepositioningCover) return;
      if (e.target.closest("button")) return;
      e.preventDefault();
      const startY = e.clientY;
      const startPos = state.coverDragPos;
      const bannerH = Math.max(80, banner.getBoundingClientRect().height);

      const onMove = (moveEvt) => {
        const deltaPct = ((moveEvt.clientY - startY) / bannerH) * 100;
        // Dragging mouse down reveals higher part of image (smaller Y%)
        state.coverDragPos = Math.max(0, Math.min(100, startPos - deltaPct));
        const img = document.getElementById("coverImage");
        img.style.objectPosition = `50% ${state.coverDragPos.toFixed(1)}%`;
      };
      const onUp = () => {
        window.removeEventListener("mousemove", onMove);
        window.removeEventListener("mouseup", onUp);
      };
      window.addEventListener("mousemove", onMove);
      window.addEventListener("mouseup", onUp);
    });

    // Editable page icon picker
    document.getElementById("pageIconBtn").addEventListener("click", (e) => {
      e.stopPropagation();
      const rect = e.currentTarget.getBoundingClientRect();
      openIconPickerPopover(rect);
    });

    // Inline editable title
    const titleEl = document.getElementById("pageTitle");
    let titleBeforeEdit = "";
    titleEl.addEventListener("focus", () => {
      titleBeforeEdit = titleEl.textContent;
    });
    titleEl.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        titleEl.blur();
      } else if (e.key === "Escape") {
        titleEl.textContent = titleBeforeEdit;
        titleEl.blur();
      }
    });
    titleEl.addEventListener("blur", async () => {
      const cleaned = titleEl.textContent.trim() || "To-Do";
      titleEl.textContent = cleaned;
      if (cleaned !== state.settings.page_title) {
        state.settings.page_title = cleaned;
        try {
          const res = await callApi("update_settings", { page_title: cleaned });
          state.settings = res.settings;
        } catch (err) {
          showErrorToast(err.message);
        }
      }
    });

    // Inline editable description
    const descEl = document.getElementById("pageDescription");
    let descBeforeEdit = "";
    descEl.addEventListener("focus", () => {
      descBeforeEdit = descEl.textContent;
    });
    descEl.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        descEl.blur();
      } else if (e.key === "Escape") {
        descEl.textContent = descBeforeEdit;
        descEl.blur();
      }
    });
    descEl.addEventListener("blur", async () => {
      const cleaned = descEl.textContent.trim();
      if (cleaned !== (state.settings.page_description || "")) {
        state.settings.page_description = cleaned;
        try {
          const res = await callApi("update_settings", { page_description: cleaned });
          state.settings = res.settings;
        } catch (err) {
          showErrorToast(err.message);
        }
      }
    });
  }

  function openIconPickerPopover(anchorRect) {
    const pop = document.createElement("div");
    pop.className = "glass-popover";
    pop.style.width = "224px";

    const current = state.settings.page_icon || "check";
    pop.innerHTML = `
      <div class="popover-header">
        <span class="popover-title">Choose Icon</span>
      </div>
      <div class="icon-picker-grid">
        ${Object.entries(PAGE_ICONS)
          .map(
            ([key, svg]) => `
            <button type="button" class="icon-choice-btn${key === current ? " active" : ""}" data-icon-key="${key}" title="${key}">
              ${svg}
            </button>
          `
          )
          .join("")}
      </div>
    `;

    pop.querySelectorAll(".icon-choice-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const iconKey = btn.dataset.iconKey;
        state.settings.page_icon = iconKey;
        renderHeader();
        closePopover();
        try {
          const res = await callApi("update_settings", { page_icon: iconKey });
          state.settings = res.settings;
        } catch (err) {
          showErrorToast(err.message);
        }
      });
    });

    openPopover(anchorRect, pop, { align: "left" });
  }

  // ------------------------------------------------------------------------
  // Toolbar: Search, Multi-Field Filters, Hide Completed
  // ------------------------------------------------------------------------

  function hasActiveFilters() {
    if (state.searchQuery.trim() !== "") return true;
    return Object.values(state.filters).some((set) => set.size > 0);
  }

  function renderToolbarState() {
    const searchInput = document.getElementById("searchInput");
    const clearBtn = document.getElementById("clearSearchBtn");
    const kbdHint = document.getElementById("searchKbdHint");
    const hasSearch = state.searchQuery.trim().length > 0;
    clearBtn.classList.toggle("hidden", !hasSearch);
    kbdHint.classList.toggle("hidden", hasSearch);
    if (searchInput.value !== state.searchQuery) {
      searchInput.value = state.searchQuery;
    }

    for (const key of ["status", "priority", "task_type", "location", "effort_level"]) {
      const btn = document.getElementById(`filterBtn-${key}`);
      const badge = btn.querySelector(".filter-badge");
      const count = state.filters[key].size;
      btn.classList.toggle("has-filter", count > 0);
      badge.classList.toggle("hidden", count === 0);
      badge.textContent = String(count);
    }

    const hideBtn = document.getElementById("hideCompletedBtn");
    hideBtn.setAttribute("aria-pressed", String(Boolean(state.settings.hide_completed)));

    document.getElementById("resetFiltersBtn").classList.toggle("hidden", !hasActiveFilters());
  }

  function bindToolbarEvents() {
    const searchInput = document.getElementById("searchInput");
    searchInput.addEventListener("input", () => {
      state.searchQuery = searchInput.value;
      renderToolbarState();
      renderTableBody();
    });
    searchInput.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (state.searchQuery) {
          state.searchQuery = "";
          renderToolbarState();
          renderTableBody();
        }
        searchInput.blur();
      }
    });

    document.getElementById("clearSearchBtn").addEventListener("click", () => {
      state.searchQuery = "";
      renderToolbarState();
      renderTableBody();
      searchInput.focus();
    });

    document.querySelectorAll(".filter-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        openFilterPopover(btn.dataset.filter, btn.getBoundingClientRect());
      });
    });

    document.getElementById("hideCompletedBtn").addEventListener("click", async () => {
      const next = !state.settings.hide_completed;
      state.settings.hide_completed = next;
      renderToolbarState();
      renderTableBody();
      try {
        const res = await callApi("update_settings", { hide_completed: next });
        state.settings = res.settings;
      } catch (err) {
        showErrorToast(err.message);
      }
    });

    document.getElementById("resetFiltersBtn").addEventListener("click", () => {
      state.searchQuery = "";
      for (const set of Object.values(state.filters)) {
        set.clear();
      }
      renderToolbarState();
      renderTableBody();
    });

    document.getElementById("newTaskBtn").addEventListener("click", () => {
      openNewTaskWizard();
    });

    document.getElementById("emptyActionBtn").addEventListener("click", () => {
      if (state.tasks.length > 0 && (hasActiveFilters() || state.settings.hide_completed)) {
        state.searchQuery = "";
        for (const set of Object.values(state.filters)) set.clear();
        state.settings.hide_completed = false;
        callApi("update_settings", { hide_completed: false }).catch(() => {});
        renderToolbarState();
        renderTableBody();
      } else {
        openNewTaskWizard();
      }
    });
  }

  function openFilterPopover(filterKey, anchorRect) {
    const pop = document.createElement("div");
    pop.className = "glass-popover filter-popover";
    const selectedSet = state.filters[filterKey];

    const renderContent = () => {
      let itemsHtml = "";
      if (filterKey === "location") {
        if (state.locations.length === 0) {
          itemsHtml = `<div style="padding:10px 8px;font-size:12.5px;color:var(--text-muted);">No locations entered yet.</div>`;
        } else {
          itemsHtml = state.locations
            .map((loc) => {
              const active = selectedSet.has(loc);
              return `
                <button type="button" class="filter-item-btn${active ? " active" : ""}" data-val="${escapeHtml(loc)}">
                  <span class="filter-checkbox">${active ? SVG.check : ""}</span>
                  <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(loc)}</span>
                </button>
              `;
            })
            .join("");
        }
      } else {
        const opts = state.options[filterKey] || [];
        if (opts.length === 0) {
          itemsHtml = `<div style="padding:10px 8px;font-size:12.5px;color:var(--text-muted);">No options created yet.</div>`;
        } else {
          itemsHtml = opts
            .map((opt) => {
              const active = selectedSet.has(opt.id);
              return `
                <button type="button" class="filter-item-btn${active ? " active" : ""}" data-opt-id="${opt.id}">
                  <span class="filter-checkbox">${active ? SVG.check : ""}</span>
                  ${renderTagPillHtml(opt, filterKey === "status")}
                </button>
              `;
            })
            .join("");
        }
      }

      const title = filterKey === "location" ? "Filter Location" : `Filter ${FIELD_LABELS[filterKey]}`;
      pop.innerHTML = `
        <div class="popover-header">
          <span class="popover-title">${escapeHtml(title)}</span>
          ${selectedSet.size > 0 ? '<button type="button" class="btn-sm btn-sm-ghost" id="clearThisFilter">Clear</button>' : ""}
        </div>
        <div class="popover-list">${itemsHtml}</div>
      `;

      const clearBtn = pop.querySelector("#clearThisFilter");
      if (clearBtn) {
        clearBtn.addEventListener("click", () => {
          selectedSet.clear();
          renderToolbarState();
          renderTableBody();
          renderContent();
        });
      }

      pop.querySelectorAll(".filter-item-btn").forEach((itemBtn) => {
        itemBtn.addEventListener("click", () => {
          const val = filterKey === "location" ? itemBtn.dataset.val : Number(itemBtn.dataset.optId);
          if (selectedSet.has(val)) {
            selectedSet.delete(val);
          } else {
            selectedSet.add(val);
          }
          renderToolbarState();
          renderTableBody();
          renderContent();
        });
      });
    };

    renderContent();
    openPopover(anchorRect, pop, { align: "left" });
  }

  // ------------------------------------------------------------------------
  // Filtering & Custom-Order Sorting Engine
  // ------------------------------------------------------------------------

  function getFilteredAndSortedTasks() {
    const q = state.searchQuery.trim().toLowerCase();

    const filtered = state.tasks.filter((task) => {
      if (state.settings.hide_completed && isTaskCompleted(task)) {
        return false;
      }
      if (state.filters.status.size > 0 && !state.filters.status.has(task.status_id)) {
        return false;
      }
      if (state.filters.priority.size > 0 && !state.filters.priority.has(task.priority_id)) {
        return false;
      }
      if (state.filters.task_type.size > 0 && !state.filters.task_type.has(task.task_type_id)) {
        return false;
      }
      if (state.filters.effort_level.size > 0 && !state.filters.effort_level.has(task.effort_id)) {
        return false;
      }
      if (state.filters.location.size > 0) {
        const loc = (task.location || "").trim();
        if (!state.filters.location.has(loc)) return false;
      }
      if (q) {
        const statusName = (getOptionById("status", task.status_id)?.name || "").toLowerCase();
        const prioName = (getOptionById("priority", task.priority_id)?.name || "").toLowerCase();
        const typeName = (getOptionById("task_type", task.task_type_id)?.name || "").toLowerCase();
        const effortName = (getOptionById("effort_level", task.effort_id)?.name || "").toLowerCase();
        const hay = [
          task.name,
          task.description,
          task.location,
          statusName,
          prioName,
          typeName,
          effortName,
          formatDisplayDate(task.due_date),
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sortBy = state.settings.sort_by || "due_date";
    const dir = state.settings.sort_dir === "desc" ? -1 : 1;

    // Build custom option sort-order maps
    const orderMaps = {};
    for (const field of ["status", "priority", "task_type", "effort_level"]) {
      const m = new Map();
      (state.options[field] || []).forEach((opt, idx) => {
        m.set(opt.id, idx);
      });
      orderMaps[field] = m;
    }

    const compareByColumn = (a, b) => {
      if (sortBy === "due_date") {
        // Undated tasks always sit below dated tasks within their group (Q26)
        const aHas = Boolean(a.due_date);
        const bHas = Boolean(b.due_date);
        if (aHas && !bHas) return -1;
        if (!aHas && bHas) return 1;
        if (aHas && bHas && a.due_date !== b.due_date) {
          return a.due_date.localeCompare(b.due_date) * dir;
        }
        return 0;
      }

      if (sortBy === "status" || sortBy === "priority" || sortBy === "task_type" || sortBy === "effort_level") {
        const prop = FIELD_TASK_PROP[sortBy];
        const map = orderMaps[sortBy];
        const aOrder = a[prop] != null && map.has(a[prop]) ? map.get(a[prop]) : null;
        const bOrder = b[prop] != null && map.has(b[prop]) ? map.get(b[prop]) : null;
        // Empty cells always sit below populated cells within their group
        if (aOrder !== null && bOrder === null) return -1;
        if (aOrder === null && bOrder !== null) return 1;
        if (aOrder !== null && bOrder !== null && aOrder !== bOrder) {
          return (aOrder - bOrder) * dir;
        }
        return 0;
      }

      // Text columns: name, location, description
      const av = String(a[sortBy] || "").trim().toLowerCase();
      const bv = String(b[sortBy] || "").trim().toLowerCase();
      if (av && !bv) return -1;
      if (!av && bv) return 1;
      if (av !== bv) return av.localeCompare(bv) * dir;
      return 0;
    };

    filtered.sort((a, b) => {
      // Completed tasks always sink softly to the bottom unless explicitly sorting by Status
      if (sortBy !== "status") {
        const aComp = isTaskCompleted(a);
        const bComp = isTaskCompleted(b);
        if (aComp !== bComp) return aComp ? 1 : -1;
      }

      const primary = compareByColumn(a, b);
      if (primary !== 0) return primary;

      // Stable tie-breaker: due_date asc (undated last), then id asc
      const aHas = Boolean(a.due_date);
      const bHas = Boolean(b.due_date);
      if (aHas && !bHas) return -1;
      if (!aHas && bHas) return 1;
      if (aHas && bHas && a.due_date !== b.due_date) {
        return a.due_date.localeCompare(b.due_date);
      }
      return a.id - b.id;
    });

    return filtered;
  }

  // ------------------------------------------------------------------------
  // Table Header, Column Sizing & Drag Resize
  // ------------------------------------------------------------------------

  function getColumnWidth(colKey) {
    const saved = state.settings.column_widths && state.settings.column_widths[colKey];
    const col = COLUMNS.find((c) => c.key === colKey);
    const minW = col ? col.minWidth : 120;
    return Math.max(minW, Number(saved) || minW + 24);
  }

  function renderTableColumnsAndHeader() {
    const colGroup = document.getElementById("tableColGroup");
    const headerRow = document.getElementById("tableHeaderRow");

    colGroup.innerHTML =
      COLUMNS.map((c) => `<col data-col="${c.key}" style="width:${getColumnWidth(c.key)}px;" />`).join("") +
      `<col data-col="_actions" style="width:68px;" />`;

    const sortBy = state.settings.sort_by || "due_date";
    const sortDir = state.settings.sort_dir || "asc";

    headerRow.innerHTML =
      COLUMNS.map((col) => {
        const isSorted = sortBy === col.key;
        const sortClass = isSorted ? (sortDir === "desc" ? "sorted sorted-desc" : "sorted") : "";
        const manageBtn = col.manageable
          ? `<button type="button" class="th-manage-btn" data-manage-field="${col.field}" title="Edit ${escapeHtml(col.label)} options">${SVG.gear}</button>`
          : "";
        return `
          <th data-col="${col.key}">
            <div class="th-inner">
              <button type="button" class="th-sort-btn ${sortClass}" data-sort-col="${col.key}">
                ${COL_ICONS[col.icon]}
                <span class="th-label">${escapeHtml(col.label)}</span>
                ${SVG.sortArrow}
              </button>
              ${manageBtn}
              <div class="col-resize-handle" data-resize-col="${col.key}" title="Drag to resize column"></div>
            </div>
          </th>
        `;
      }).join("") + `<th data-col="_actions" aria-label="Actions"></th>`;

    // Bind header sort clicks
    headerRow.querySelectorAll(".th-sort-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const colKey = btn.dataset.sortCol;
        if (state.settings.sort_by === colKey) {
          state.settings.sort_dir = state.settings.sort_dir === "asc" ? "desc" : "asc";
        } else {
          state.settings.sort_by = colKey;
          state.settings.sort_dir = "asc";
        }
        renderTableColumnsAndHeader();
        renderTableBody();
        try {
          const res = await callApi("update_settings", {
            sort_by: state.settings.sort_by,
            sort_dir: state.settings.sort_dir,
          });
          state.settings = res.settings;
        } catch (err) {
          showErrorToast(err.message);
        }
      });
    });

    // Bind column-header option manager triggers
    headerRow.querySelectorAll(".th-manage-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        openTagPickerPopover({
          field: btn.dataset.manageField,
          anchorRect: btn.getBoundingClientRect(),
          taskId: null, // standalone column option manager mode
        });
      });
    });

    // Bind draggable column resize handles
    headerRow.querySelectorAll(".col-resize-handle").forEach((handle) => {
      handle.addEventListener("mousedown", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const colKey = handle.dataset.resizeCol;
        const colDef = COLUMNS.find((c) => c.key === colKey);
        const colEl = colGroup.querySelector(`col[data-col="${colKey}"]`);
        const startX = e.clientX;
        const startWidth = getColumnWidth(colKey);
        let latestWidth = startWidth;

        handle.classList.add("resizing");
        document.body.style.cursor = "col-resize";

        const onMove = (moveEvt) => {
          const delta = moveEvt.clientX - startX;
          latestWidth = Math.max(colDef.minWidth, Math.min(620, Math.round(startWidth + delta)));
          colEl.style.width = `${latestWidth}px`;
        };

        const onUp = async () => {
          handle.classList.remove("resizing");
          document.body.style.cursor = "";
          window.removeEventListener("mousemove", onMove);
          window.removeEventListener("mouseup", onUp);
          if (latestWidth !== startWidth) {
            if (!state.settings.column_widths) state.settings.column_widths = {};
            state.settings.column_widths[colKey] = latestWidth;
            try {
              const res = await callApi("update_settings", {
                column_widths: { [colKey]: latestWidth },
              });
              state.settings = res.settings;
            } catch (err) {
              showErrorToast(err.message);
            }
          }
        };

        window.addEventListener("mousemove", onMove);
        window.addEventListener("mouseup", onUp);
      });
    });
  }

  // ------------------------------------------------------------------------
  // Table Body Rendering & Inline Cell Interactions
  // ------------------------------------------------------------------------

  function renderTableBody() {
    const tbody = document.getElementById("taskTableBody");
    const emptyState = document.getElementById("emptyState");
    const emptyTitle = document.getElementById("emptyTitle");
    const emptySubtitle = document.getElementById("emptySubtitle");
    const emptyActionBtn = document.getElementById("emptyActionBtn");

    const rows = getFilteredAndSortedTasks();
    const todayIso = getTodayIso();

    if (rows.length === 0) {
      tbody.innerHTML = "";
      emptyState.classList.remove("hidden");
      if (state.tasks.length === 0) {
        emptyTitle.textContent = "Your canvas is clear";
        emptySubtitle.innerHTML = 'Add your first task with <kbd>Ctrl+N</kbd> or click <strong>+ New Task</strong> above.';
        emptyActionBtn.textContent = "+ New Task";
      } else {
        emptyTitle.textContent = "No tasks match your current filters";
        emptySubtitle.textContent = "Try clearing your search, active filters, or showing completed tasks.";
        emptyActionBtn.textContent = "Show All Tasks";
      }
      return;
    }

    emptyState.classList.add("hidden");

    tbody.innerHTML = rows
      .map((task) => {
        const completed = isTaskCompleted(task);
        const statusOpt = getOptionById("status", task.status_id);
        const prioOpt = getOptionById("priority", task.priority_id);
        const typeOpt = getOptionById("task_type", task.task_type_id);
        const effortOpt = getOptionById("effort_level", task.effort_id);

        let dateHtml = `<span class="cell-placeholder">Set date</span>`;
        if (task.due_date) {
          const isOverdue = !completed && task.due_date < todayIso;
          const isToday = !completed && task.due_date === todayIso;
          const cls = isOverdue ? "is-overdue" : isToday ? "is-today" : "";
          dateHtml = `<span class="due-date-display ${cls}">${escapeHtml(formatDisplayDate(task.due_date))}</span>`;
        }

        const locationHtml = task.location
          ? `<span class="cell-plain-text" title="${escapeHtml(task.location)}">${escapeHtml(task.location)}</span>`
          : `<span class="cell-placeholder">Add location</span>`;

        const descHtml = task.description
          ? `<span class="cell-plain-text" title="${escapeHtml(task.description)}">${escapeHtml(task.description.replace(/\s+/g, " "))}</span>`
          : `<span class="cell-placeholder">Add note</span>`;

        return `
          <tr data-task-id="${task.id}" class="${completed ? "is-completed" : ""}">
            <td data-cell="name">
              <div class="cell-text-wrap" data-inline-text="name" title="${escapeHtml(task.name)}">
                <span class="cell-name-text">${escapeHtml(task.name)}</span>
              </div>
            </td>
            <td data-cell="status">
              <button type="button" class="cell-btn" data-inline-tag="status">
                ${statusOpt ? renderTagPillHtml(statusOpt, true) : '<span class="cell-placeholder">Select</span>'}
              </button>
            </td>
            <td data-cell="due_date">
              <button type="button" class="cell-btn" data-inline-date="true">
                ${dateHtml}
              </button>
            </td>
            <td data-cell="priority">
              <button type="button" class="cell-btn" data-inline-tag="priority">
                ${prioOpt ? renderTagPillHtml(prioOpt, false) : '<span class="cell-placeholder">Select</span>'}
              </button>
            </td>
            <td data-cell="task_type">
              <button type="button" class="cell-btn" data-inline-tag="task_type">
                ${typeOpt ? renderTagPillHtml(typeOpt, false) : '<span class="cell-placeholder">Select</span>'}
              </button>
            </td>
            <td data-cell="location">
              <div class="cell-text-wrap" data-inline-text="location">
                ${locationHtml}
              </div>
            </td>
            <td data-cell="description">
              <div class="cell-text-wrap" data-inline-text="description">
                ${descHtml}
              </div>
            </td>
            <td data-cell="effort_level">
              <button type="button" class="cell-btn" data-inline-tag="effort_level">
                ${effortOpt ? renderTagPillHtml(effortOpt, false) : '<span class="cell-placeholder">Select</span>'}
              </button>
            </td>
            <td data-cell="_actions">
              <div class="row-actions-cell">
                <button type="button" class="row-action-btn" data-action="detail" title="Open details">${SVG.expand}</button>
                <button type="button" class="row-action-btn danger" data-action="delete" title="Delete task">${SVG.trash}</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join("");

    bindTableBodyEvents(tbody);
  }

  function bindTableBodyEvents(tbody) {
    tbody.querySelectorAll("tr[data-task-id]").forEach((tr) => {
      const taskId = Number(tr.dataset.taskId);

      // Double-click opens Glass Detail Popover
      tr.addEventListener("dblclick", (e) => {
        if (e.target.closest("input") || e.target.closest("button[data-action]")) return;
        const task = state.tasks.find((t) => t.id === taskId);
        if (task) openTaskDetailModal(task);
      });

      // Right-click context menu
      tr.addEventListener("contextmenu", (e) => {
        e.preventDefault();
        e.stopPropagation();
        openRowContextMenu(taskId, {
          left: e.clientX,
          right: e.clientX,
          top: e.clientY,
          bottom: e.clientY,
        });
      });

      // Inline text cells: name, location (with autocomplete), description
      tr.querySelectorAll("[data-inline-text]").forEach((cellWrap) => {
        cellWrap.addEventListener("click", (e) => {
          e.stopPropagation();
          const field = cellWrap.dataset.inlineText;
          startInlineTextEdit(taskId, field, cellWrap.parentElement);
        });
      });

      // Inline tag cells: status, priority, task_type, effort_level
      tr.querySelectorAll("[data-inline-tag]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          const field = btn.dataset.inlineTag;
          openTagPickerPopover({
            field,
            anchorRect: btn.getBoundingClientRect(),
            taskId,
          });
        });
      });

      // Inline due date calendar picker
      const dateBtn = tr.querySelector("[data-inline-date]");
      if (dateBtn) {
        dateBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          const task = state.tasks.find((t) => t.id === taskId);
          openCalendarPopover({
            anchorRect: dateBtn.getBoundingClientRect(),
            value: task ? task.due_date : null,
            onSelect: async (isoDate) => {
              await patchTask(taskId, { due_date: isoDate });
            },
          });
        });
      }

      // Row actions
      const detailBtn = tr.querySelector('[data-action="detail"]');
      if (detailBtn) {
        detailBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          const task = state.tasks.find((t) => t.id === taskId);
          if (task) openTaskDetailModal(task);
        });
      }

      const deleteBtn = tr.querySelector('[data-action="delete"]');
      if (deleteBtn) {
        deleteBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          handleDeleteTask(taskId);
        });
      }
    });
  }

  function startInlineTextEdit(taskId, field, td) {
    closePopover();
    const task = state.tasks.find((t) => t.id === taskId);
    if (!task) return;

    const initialVal = task[field] || "";
    const input = document.createElement("input");
    input.type = "text";
    input.className = "cell-inline-input";
    input.value = initialVal;
    input.autocomplete = "off";
    input.spellcheck = false;

    td.innerHTML = "";
    td.appendChild(input);
    input.focus();
    input.select();

    let committed = false;
    let autocompleteController = null;

    if (field === "location") {
      autocompleteController = attachLocationAutocomplete(input, (chosen) => {
        input.value = chosen;
        commit();
      });
    }

    const commit = async () => {
      if (committed) return;
      committed = true;
      if (autocompleteController) autocompleteController.destroy();
      const nextVal = field === "description" ? input.value : input.value.trim();

      if (field === "name" && !nextVal) {
        renderTableBody();
        return;
      }

      if (nextVal !== initialVal) {
        await patchTask(taskId, { [field]: nextVal });
      } else {
        renderTableBody();
      }
    };

    const cancel = () => {
      if (committed) return;
      committed = true;
      if (autocompleteController) autocompleteController.destroy();
      renderTableBody();
    };

    input.addEventListener("keydown", (e) => {
      if (autocompleteController && autocompleteController.handleKeydown(e)) {
        return;
      }
      if (e.key === "Enter") {
        e.preventDefault();
        commit();
      } else if (e.key === "Escape") {
        e.preventDefault();
        cancel();
      }
    });

    input.addEventListener("blur", () => {
      setTimeout(() => {
        if (!committed) commit();
      }, 120);
    });
  }

  // ------------------------------------------------------------------------
  // Location Free-Text Autocomplete (Plain Uncolored Suggestions)
  // ------------------------------------------------------------------------

  function attachLocationAutocomplete(input, onPick) {
    let popEl = null;
    let matches = [];
    let activeIdx = -1;

    const closeDropdown = () => {
      if (popEl && popEl.parentElement) {
        popEl.remove();
      }
      popEl = null;
      matches = [];
      activeIdx = -1;
    };

    const renderDropdown = () => {
      const q = input.value.trim().toLowerCase();
      matches = state.locations.filter((loc) => {
        if (!q) return true;
        return loc.toLowerCase().includes(q) && loc.toLowerCase() !== q;
      });
      if (matches.length === 0) {
        closeDropdown();
        return;
      }
      if (activeIdx >= matches.length) activeIdx = -1;

      if (!popEl) {
        popEl = document.createElement("div");
        popEl.className = "glass-popover autocomplete-popover";
      }
      popEl.innerHTML = matches
        .slice(0, 8)
        .map(
          (loc, idx) => `
          <button type="button" class="autocomplete-item${idx === activeIdx ? " highlighted" : ""}" data-loc="${escapeHtml(loc)}">
            ${escapeHtml(loc)}
          </button>
        `
        )
        .join("");

      popEl.querySelectorAll(".autocomplete-item").forEach((item) => {
        item.addEventListener("mousedown", (e) => {
          e.preventDefault();
          const chosen = item.dataset.loc;
          closeDropdown();
          onPick(chosen);
        });
      });

      const rect = input.getBoundingClientRect();
      popEl.style.width = `${Math.max(180, Math.round(rect.width))}px`;
      positionPopover(popEl, rect, "left");
    };

    const onInput = () => {
      activeIdx = -1;
      renderDropdown();
    };
    const onFocus = () => renderDropdown();
    const onBlur = () => {
      setTimeout(closeDropdown, 130);
    };

    input.addEventListener("input", onInput);
    input.addEventListener("focus", onFocus);
    input.addEventListener("blur", onBlur);
    // Show immediately if already focused
    if (document.activeElement === input) renderDropdown();

    return {
      handleKeydown(e) {
        if (!popEl || matches.length === 0) return false;
        const limit = Math.min(matches.length, 8);
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          closeDropdown();
          return true;
        }
        if (e.key === "ArrowDown") {
          e.preventDefault();
          activeIdx = (activeIdx + 1) % limit;
          renderDropdown();
          return true;
        }
        if (e.key === "ArrowUp") {
          e.preventDefault();
          activeIdx = (activeIdx - 1 + limit) % limit;
          renderDropdown();
          return true;
        }
        if (e.key === "Enter" && activeIdx >= 0 && activeIdx < limit) {
          e.preventDefault();
          const chosen = matches[activeIdx];
          closeDropdown();
          onPick(chosen);
          return true;
        }
        return false;
      },
      destroy() {
        input.removeEventListener("input", onInput);
        input.removeEventListener("focus", onFocus);
        input.removeEventListener("blur", onBlur);
        closeDropdown();
      },
    };
  }

  // ------------------------------------------------------------------------
  // Unified Tag Picker & Option Manager Popover
  // ------------------------------------------------------------------------

  function openTagPickerPopover({ field, anchorRect, taskId }) {
    const isManageOnly = taskId === null;
    const isStatus = field === "status";
    const allowColors = field !== "task_type";
    const taskProp = FIELD_TASK_PROP[field];

    const pop = document.createElement("div");
    pop.className = "glass-popover";
    pop.style.width = "304px";

    let searchTerm = "";
    let editingOptionId = null;
    let editDraft = null;
    let pendingDeleteInfo = null; // { optionId, count }
    let errorMsg = "";

    const render = () => {
      const options = state.options[field] || [];
      const currentTask = isManageOnly ? null : state.tasks.find((t) => t.id === taskId);
      const selectedId = currentTask ? currentTask[taskProp] : null;

      const trimmed = searchTerm.trim();
      const filtered = trimmed
        ? options.filter((o) => o.name.toLowerCase().includes(trimmed.toLowerCase()))
        : options;

      const exactExists = trimmed
        ? options.some((o) => o.name.toLowerCase() === trimmed.toLowerCase())
        : true;

      const headerTitle = isManageOnly
        ? `Manage ${FIELD_LABELS[field]}`
        : FIELD_LABELS[field];

      const listHtml = filtered
        .map((opt, idx) => {
          const globalIndex = options.findIndex((o) => o.id === opt.id);
          const isSelected = !isManageOnly && opt.id === selectedId;
          const isEditing = editingOptionId === opt.id;

          let editorHtml = "";
          if (isEditing && editDraft) {
            const swatchHtml = PALETTE_SWATCHES.map((sw) => {
              const active = editDraft.color.toLowerCase() === sw.value.toLowerCase();
              const isNeutral = sw.value === "neutral";
              return `
                <button
                  type="button"
                  class="swatch-btn${isNeutral ? " is-neutral" : ""}${active ? " active" : ""}"
                  data-pick-swatch="${sw.value}"
                  title="${sw.label}"
                  style="${isNeutral ? "" : `background:${sw.value};`}"
                ></button>
              `;
            }).join("");

            const customPickerVal =
              editDraft.color && editDraft.color !== "neutral" ? editDraft.color : "#66FCFF";

            const completedToggleHtml = isStatus
              ? `
                <label class="editor-toggle-row">
                  <span>Marks task as completed</span>
                  <input type="checkbox" class="switch-input" id="editOptCompleted" ${editDraft.is_completed ? "checked" : ""} />
                </label>
              `
              : "";

            const deleteWarningHtml =
              pendingDeleteInfo && pendingDeleteInfo.optionId === opt.id
                ? `
                  <div class="delete-warning-box">
                    <span>Used by <strong>${pendingDeleteInfo.count}</strong> ${pendingDeleteInfo.count === 1 ? "task" : "tasks"} — delete &amp; clear field?</span>
                    <div style="display:flex;gap:6px;justify-content:flex-end;">
                      <button type="button" class="btn-sm btn-sm-ghost" id="cancelDeleteOpt">Cancel</button>
                      <button type="button" class="btn-sm btn-sm-danger" id="confirmDeleteOpt">Delete &amp; Clear</button>
                    </div>
                  </div>
                `
                : "";

            const colorSectionHtml = allowColors
              ? `
                <div>
                  <label class="editor-field-label">Color</label>
                  <div class="swatch-grid">${swatchHtml}</div>
                  <div class="custom-color-wrap">
                    <input type="color" class="custom-color-input" id="editOptCustomColor" value="${customPickerVal}" title="Pick custom color" />
                    <span class="custom-color-hex">${escapeHtml(editDraft.color === "neutral" ? "Neutral Glass" : editDraft.color.toUpperCase())}</span>
                  </div>
                </div>
              `
              : "";

            editorHtml = `
              <div class="option-editor-panel">
                <div>
                  <label class="editor-field-label">Name</label>
                  <input type="text" class="editor-text-input" id="editOptName" value="${escapeHtml(editDraft.name)}" autocomplete="off" spellcheck="false" />
                </div>
                ${colorSectionHtml}
                ${completedToggleHtml}
                ${errorMsg ? `<div class="editor-error">${escapeHtml(errorMsg)}</div>` : ""}
                ${deleteWarningHtml}
                <div class="editor-actions-row">
                  <button type="button" class="btn-sm btn-sm-danger" id="triggerDeleteOpt">Delete</button>
                  <div style="display:flex;gap:6px;">
                    <button type="button" class="btn-sm btn-sm-ghost" id="cancelEditOpt">Cancel</button>
                    <button type="button" class="btn-sm btn-sm-primary" id="saveEditOpt">Save</button>
                  </div>
                </div>
              </div>
            `;
          }

          return `
            <div class="option-row-wrap">
              <div class="option-row${isSelected ? " selected" : ""}">
                <button type="button" class="option-select-btn" data-select-opt="${opt.id}" ${isManageOnly ? 'style="cursor:default;"' : ""}>
                  ${!isManageOnly ? `<span class="option-check">${isSelected ? SVG.check : ""}</span>` : ""}
                  ${renderTagPillHtml(opt, isStatus)}
                </button>
                <div class="option-row-actions">
                  <button type="button" class="mini-icon-btn" data-move-up="${opt.id}" title="Move up" ${globalIndex === 0 || trimmed ? "disabled" : ""}>${SVG.up}</button>
                  <button type="button" class="mini-icon-btn" data-move-down="${opt.id}" title="Move down" ${globalIndex === options.length - 1 || trimmed ? "disabled" : ""}>${SVG.down}</button>
                  <button type="button" class="mini-icon-btn" data-edit-opt="${opt.id}" title="${allowColors ? "Rename, recolor, or delete" : "Rename or delete"}">${SVG.edit}</button>
                </div>
              </div>
              ${editorHtml}
            </div>
          `;
        })
        .join("");

      const emptyNote =
        filtered.length === 0 && !trimmed
          ? `<div style="padding:10px 8px;font-size:12.5px;color:var(--text-muted);">No options yet — type above to create one.</div>`
          : "";

      const createRowHtml =
        trimmed && !exactExists
          ? `
            <button type="button" class="popover-create-row" id="createInlineOptBtn">
              <span style="color:var(--accent-primary);font-weight:700;">+</span>
              <span>Create <strong>${escapeHtml(trimmed)}</strong></span>
            </button>
          `
          : "";

      const clearBtnHtml =
        !isManageOnly && selectedId != null
          ? `<button type="button" class="popover-clear-btn" id="clearCellValueBtn">Clear selection</button>`
          : "";

      pop.innerHTML = `
        <div class="popover-header">
          <span class="popover-title">${escapeHtml(headerTitle)}</span>
          <span style="font-size:11px;color:var(--text-muted);">Order = Sort order</span>
        </div>
        <input
          type="text"
          class="popover-search"
          id="tagPopoverSearch"
          placeholder="${isManageOnly ? "Type a new option name & press Enter..." : "Search or create option..."}"
          value="${escapeHtml(searchTerm)}"
          autocomplete="off"
          spellcheck="false"
        />
        <div class="popover-list">
          ${listHtml}
          ${emptyNote}
        </div>
        ${createRowHtml}
        ${clearBtnHtml}
      `;

      bindPopoverEvents();
      // Keep expanded popover comfortably inside the viewport
      if (pop.isConnected) {
        const margin = 10;
        const rect = pop.getBoundingClientRect();
        if (rect.bottom > window.innerHeight - margin) {
          const newTop = Math.max(margin, window.innerHeight - rect.height - margin);
          pop.style.top = `${Math.round(newTop)}px`;
        }
      }
    };

    const bindPopoverEvents = () => {
      const searchEl = pop.querySelector("#tagPopoverSearch");
      searchEl.addEventListener("input", () => {
        searchTerm = searchEl.value;
        const pos = searchEl.selectionStart;
        render();
        const refreshed = pop.querySelector("#tagPopoverSearch");
        if (refreshed) {
          refreshed.focus();
          refreshed.setSelectionRange(pos, pos);
        }
      });

      searchEl.addEventListener("keydown", async (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          const trimmed = searchTerm.trim();
          if (!trimmed) return;
          const opts = state.options[field] || [];
          const existing = opts.find((o) => o.name.toLowerCase() === trimmed.toLowerCase());
          if (existing) {
            if (!isManageOnly) {
              await patchTask(taskId, { [taskProp]: existing.id });
              closePopover();
            }
          } else {
            await createAndMaybeAssignOption(trimmed);
          }
        } else if (e.key === "Escape") {
          e.preventDefault();
          closePopover();
        }
      });

      const createBtn = pop.querySelector("#createInlineOptBtn");
      if (createBtn) {
        createBtn.addEventListener("click", async () => {
          await createAndMaybeAssignOption(searchTerm.trim());
        });
      }

      const clearCellBtn = pop.querySelector("#clearCellValueBtn");
      if (clearCellBtn) {
        clearCellBtn.addEventListener("click", async () => {
          await patchTask(taskId, { [taskProp]: null });
          closePopover();
        });
      }

      // Select option
      if (!isManageOnly) {
        pop.querySelectorAll("[data-select-opt]").forEach((btn) => {
          btn.addEventListener("click", async () => {
            const optId = Number(btn.dataset.selectOpt);
            await patchTask(taskId, { [taskProp]: optId });
            closePopover();
          });
        });
      }

      // Reorder up / down
      pop.querySelectorAll("[data-move-up]").forEach((btn) => {
        btn.addEventListener("click", async (e) => {
          e.stopPropagation();
          await moveOptionOrder(field, Number(btn.dataset.moveUp), -1);
          render();
        });
      });

      pop.querySelectorAll("[data-move-down]").forEach((btn) => {
        btn.addEventListener("click", async (e) => {
          e.stopPropagation();
          await moveOptionOrder(field, Number(btn.dataset.moveDown), 1);
          render();
        });
      });

      // Toggle option editor
      pop.querySelectorAll("[data-edit-opt]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          const oid = Number(btn.dataset.editOpt);
          if (editingOptionId === oid) {
            editingOptionId = null;
            editDraft = null;
            pendingDeleteInfo = null;
            errorMsg = "";
          } else {
            const opt = getOptionById(field, oid);
            if (!opt) return;
            editingOptionId = oid;
            editDraft = {
              name: opt.name,
              color: opt.color,
              is_completed: Boolean(opt.is_completed),
            };
            pendingDeleteInfo = null;
            errorMsg = "";
          }
          render();
          const nameInput = pop.querySelector("#editOptName");
          if (nameInput) nameInput.focus();
        });
      });

      // Editor internal controls
      if (editingOptionId !== null && editDraft) {
        const nameInput = pop.querySelector("#editOptName");
        if (nameInput) {
          nameInput.addEventListener("input", () => {
            editDraft.name = nameInput.value;
            errorMsg = "";
          });
          nameInput.addEventListener("keydown", (e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              saveCurrentOptionEdit();
            } else if (e.key === "Escape") {
              e.stopPropagation();
              editingOptionId = null;
              editDraft = null;
              pendingDeleteInfo = null;
              render();
            }
          });
        }

        pop.querySelectorAll("[data-pick-swatch]").forEach((sw) => {
          sw.addEventListener("click", () => {
            editDraft.color = sw.dataset.pickSwatch;
            render();
          });
        });

        const customColorInput = pop.querySelector("#editOptCustomColor");
        if (customColorInput) {
          customColorInput.addEventListener("input", () => {
            editDraft.color = customColorInput.value.toUpperCase();
            const hexSpan = pop.querySelector(".custom-color-hex");
            if (hexSpan) hexSpan.textContent = editDraft.color;
          });
          customColorInput.addEventListener("change", () => {
            editDraft.color = customColorInput.value.toUpperCase();
            render();
          });
        }

        const compToggle = pop.querySelector("#editOptCompleted");
        if (compToggle) {
          compToggle.addEventListener("change", () => {
            editDraft.is_completed = compToggle.checked;
          });
        }

        const saveBtn = pop.querySelector("#saveEditOpt");
        if (saveBtn) saveBtn.addEventListener("click", saveCurrentOptionEdit);

        const cancelBtn = pop.querySelector("#cancelEditOpt");
        if (cancelBtn) {
          cancelBtn.addEventListener("click", () => {
            editingOptionId = null;
            editDraft = null;
            pendingDeleteInfo = null;
            errorMsg = "";
            render();
          });
        }

        const triggerDelBtn = pop.querySelector("#triggerDeleteOpt");
        if (triggerDelBtn) {
          triggerDelBtn.addEventListener("click", async () => {
            try {
              const usage = await callApi("get_option_usage", editingOptionId);
              if (usage.count > 0) {
                pendingDeleteInfo = { optionId: editingOptionId, count: usage.count };
                render();
              } else {
                await executeDeleteOption(editingOptionId);
              }
            } catch (err) {
              errorMsg = err.message;
              render();
            }
          });
        }

        const cancelDelBtn = pop.querySelector("#cancelDeleteOpt");
        if (cancelDelBtn) {
          cancelDelBtn.addEventListener("click", () => {
            pendingDeleteInfo = null;
            render();
          });
        }

        const confirmDelBtn = pop.querySelector("#confirmDeleteOpt");
        if (confirmDelBtn) {
          confirmDelBtn.addEventListener("click", async () => {
            await executeDeleteOption(editingOptionId);
          });
        }
      }
    };

    const createAndMaybeAssignOption = async (name) => {
      try {
        const res = await callApi("create_option", field, name, getNextAutoColor(field), false);
        state.options = res.options;
        searchTerm = "";
        if (!isManageOnly) {
          await patchTask(taskId, { [taskProp]: res.option.id });
          closePopover();
        } else {
          renderTableBody();
          render();
          const s = pop.querySelector("#tagPopoverSearch");
          if (s) s.focus();
        }
      } catch (err) {
        showErrorToast(err.message);
      }
    };

    const saveCurrentOptionEdit = async () => {
      if (editingOptionId === null || !editDraft) return;
      const cleanName = editDraft.name.trim();
      if (!cleanName) {
        errorMsg = "Option name cannot be empty.";
        render();
        return;
      }
      try {
        const patch = {
          name: cleanName,
          color: allowColors ? editDraft.color : "neutral",
        };
        if (isStatus) patch.is_completed = editDraft.is_completed;
        const res = await callApi("update_option", editingOptionId, patch);
        state.options = res.options;
        editingOptionId = null;
        editDraft = null;
        pendingDeleteInfo = null;
        errorMsg = "";
        renderTableBody();
        renderToolbarState();
        render();
      } catch (err) {
        errorMsg = err.message;
        render();
      }
    };

    const executeDeleteOption = async (oid) => {
      try {
        const res = await callApi("delete_option", oid);
        state.options = res.options;
        state.tasks = res.tasks;
        state.filters[field].delete(oid);
        editingOptionId = null;
        editDraft = null;
        pendingDeleteInfo = null;
        errorMsg = "";
        renderToolbarState();
        renderTableBody();
        render();
      } catch (err) {
        errorMsg = err.message;
        render();
      }
    };

    render();
    openPopover(anchorRect, pop, { align: "left" });
    const initialSearch = pop.querySelector("#tagPopoverSearch");
    if (initialSearch) initialSearch.focus();
  }

  async function moveOptionOrder(field, optionId, delta) {
    const list = state.options[field] || [];
    const idx = list.findIndex((o) => o.id === optionId);
    const targetIdx = idx + delta;
    if (idx < 0 || targetIdx < 0 || targetIdx >= list.length) return;

    const ids = list.map((o) => o.id);
    const [moved] = ids.splice(idx, 1);
    ids.splice(targetIdx, 0, moved);

    try {
      const res = await callApi("reorder_options", field, ids);
      state.options = res.options;
      renderTableBody();
    } catch (err) {
      showErrorToast(err.message);
    }
  }

  // ------------------------------------------------------------------------
  // Custom Frosted-Glass Calendar Date Picker Popover
  // ------------------------------------------------------------------------

  function openCalendarPopover({ anchorRect, value, onSelect }) {
    const pop = document.createElement("div");
    pop.className = "glass-popover calendar-popover";

    const todayIso = getTodayIso();
    let viewDate;
    if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      const [y, m, d] = value.split("-").map(Number);
      viewDate = new Date(y, m - 1, 1);
    } else {
      const now = new Date();
      viewDate = new Date(now.getFullYear(), now.getMonth(), 1);
    }

    const MONTHS = [
      "January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December",
    ];
    const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

    const renderCal = () => {
      const year = viewDate.getFullYear();
      const month = viewDate.getMonth();
      const firstDay = new Date(year, month, 1);
      // Monday-first weekday index (0..6)
      const startWeekday = (firstDay.getDay() + 6) % 7;
      const daysInMonth = new Date(year, month + 1, 0).getDate();
      const prevMonthDays = new Date(year, month, 0).getDate();

      const cells = [];
      for (let i = startWeekday - 1; i >= 0; i--) {
        const d = prevMonthDays - i;
        const dt = new Date(year, month - 1, d);
        cells.push({ dt, otherMonth: true });
      }
      for (let d = 1; d <= daysInMonth; d++) {
        cells.push({ dt: new Date(year, month, d), otherMonth: false });
      }
      while (cells.length % 7 !== 0) {
        const nextIdx = cells.length - (startWeekday + daysInMonth) + 1;
        cells.push({ dt: new Date(year, month + 1, nextIdx), otherMonth: true });
      }

      const toIso = (dt) =>
        `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;

      pop.innerHTML = `
        <div class="cal-header">
          <button type="button" class="mini-icon-btn" id="calPrev" title="Previous month">${SVG.chevLeft}</button>
          <span class="cal-month-label">${MONTHS[month]} ${year}</span>
          <button type="button" class="mini-icon-btn" id="calNext" title="Next month">${SVG.chevRight}</button>
        </div>
        <div class="cal-weekdays">
          ${WEEKDAYS.map((w) => `<span>${w}</span>`).join("")}
        </div>
        <div class="cal-days">
          ${cells
            .map(({ dt, otherMonth }) => {
              const iso = toIso(dt);
              const cls = [
                "cal-day-btn",
                otherMonth ? "other-month" : "",
                iso === todayIso ? "is-today" : "",
                iso === value ? "is-selected" : "",
              ]
                .filter(Boolean)
                .join(" ");
              return `<button type="button" class="${cls}" data-iso="${iso}">${dt.getDate()}</button>`;
            })
            .join("")}
        </div>
        <div class="cal-shortcuts">
          <button type="button" class="cal-shortcut-btn" data-quick="${todayIso}">Today</button>
          <button type="button" class="cal-shortcut-btn" data-quick="${addDaysIso(1)}">Tomorrow</button>
          <button type="button" class="cal-shortcut-btn" data-quick="${addDaysIso(7)}">+7d</button>
          <button type="button" class="cal-shortcut-btn clear" id="calClear">Clear</button>
        </div>
      `;

      pop.querySelector("#calPrev").addEventListener("click", (e) => {
        e.stopPropagation();
        viewDate = new Date(year, month - 1, 1);
        renderCal();
      });
      pop.querySelector("#calNext").addEventListener("click", (e) => {
        e.stopPropagation();
        viewDate = new Date(year, month + 1, 1);
        renderCal();
      });
      pop.querySelectorAll("[data-iso]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const chosen = btn.dataset.iso;
          closePopover();
          await onSelect(chosen);
        });
      });
      pop.querySelectorAll("[data-quick]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const chosen = btn.dataset.quick;
          closePopover();
          await onSelect(chosen);
        });
      });
      pop.querySelector("#calClear").addEventListener("click", async () => {
        closePopover();
        await onSelect(null);
      });
    };

    renderCal();
    openPopover(anchorRect, pop, { align: "left" });
  }

  // ------------------------------------------------------------------------
  // Right-Click Context Menu
  // ------------------------------------------------------------------------

  function openRowContextMenu(taskId, anchorRect) {
    const task = state.tasks.find((t) => t.id === taskId);
    if (!task) return;

    const menu = document.createElement("div");
    menu.className = "glass-popover context-menu";
    menu.innerHTML = `
      <button type="button" class="context-item" id="ctxDetail">${SVG.expand}<span>Open details</span></button>
      <button type="button" class="context-item" id="ctxDuplicate">${SVG.copy}<span>Duplicate task</span></button>
      <button type="button" class="context-item danger" id="ctxDelete">${SVG.trash}<span>Delete task</span></button>
    `;

    menu.querySelector("#ctxDetail").addEventListener("click", () => {
      closePopover();
      openTaskDetailModal(task);
    });
    menu.querySelector("#ctxDuplicate").addEventListener("click", async () => {
      closePopover();
      try {
        const res = await callApi("duplicate_task", taskId);
        state.tasks.push(res.task);
        state.locations = res.locations;
        renderTableBody();
      } catch (err) {
        showErrorToast(err.message);
      }
    });
    menu.querySelector("#ctxDelete").addEventListener("click", () => {
      closePopover();
      handleDeleteTask(taskId);
    });

    openPopover(anchorRect, menu, { align: "left" });
  }

  // ------------------------------------------------------------------------
  // 3-Step New Task Wizard Modal (Ctrl+N / + New Task)
  // ------------------------------------------------------------------------

  function closeModal() {
    if (state.activeModal && typeof state.activeModal.cleanup === "function") {
      state.activeModal.cleanup();
    }
    state.activeModal = null;
    closePopover();
    modalBackdrop.classList.add("hidden");
    modalBackdrop.setAttribute("aria-hidden", "true");
    modalContainer.innerHTML = "";
    modalContainer.className = "modal-container";
  }

  function openNewTaskWizard() {
    closePopover();

    // Default status = first non-completed status (e.g. "Not Started")
    const statusList = state.options.status || [];
    const defaultStatus = statusList.find((o) => !o.is_completed) || statusList[0] || null;

    const draft = {
      name: "",
      status_id: defaultStatus ? defaultStatus.id : null,
      due_date: null,
      priority_id: null,
      task_type_id: null,
      effort_id: null,
      location: "",
      description: "",
    };

    let currentStep = 1; // 1 = Basics, 2 = Classification, 3 = Context
    let locAutocomplete = null;
    let submitting = false;

    const cleanupAutocomplete = () => {
      if (locAutocomplete) {
        locAutocomplete.destroy();
        locAutocomplete = null;
      }
    };

    const submitTask = async () => {
      if (submitting) return;
      const cleanName = draft.name.trim();
      if (!cleanName) return;
      submitting = true;
      try {
        const res = await callApi("create_task", {
          name: cleanName,
          status_id: draft.status_id,
          due_date: draft.due_date,
          priority_id: draft.priority_id,
          task_type_id: draft.task_type_id,
          effort_id: draft.effort_id,
          location: draft.location.trim(),
          description: draft.description,
        });
        state.tasks.push(res.task);
        state.locations = res.locations;
        closeModal();
        renderToolbarState();
        renderTableBody();
      } catch (err) {
        submitting = false;
        showErrorToast(err.message);
      }
    };

    const renderPillChoices = (field, selectedId, allowDeselect = true) => {
      const opts = state.options[field] || [];
      const isStatus = field === "status";
      if (opts.length === 0) {
        return `<span style="font-size:12.5px;color:var(--text-muted);">No options yet — add one below.</span>`;
      }
      return opts
        .map((opt) => {
          const st = computeTagStyles(field === "task_type" ? "neutral" : opt.color);
          const selected = opt.id === selectedId;
          const dotHtml = isStatus
            ? `<span class="tag-dot" style="background:${st.dot};box-shadow:0 0 8px ${st.dotGlow};"></span>`
            : "";
          return `
            <button
              type="button"
              class="pill-choice-btn${selected ? " selected" : ""}"
              data-wiz-field="${field}"
              data-wiz-opt="${opt.id}"
              data-allow-deselect="${allowDeselect}"
              style="background:${st.bg};border-color:${st.border};color:${st.text};"
            >
              ${dotHtml}
              <span>${escapeHtml(opt.name)}</span>
            </button>
          `;
        })
        .join("");
    };

    const renderWizard = () => {
      cleanupAutocomplete();
      const canCreate = draft.name.trim().length > 0;

      let stepBodyHtml = "";

      if (currentStep === 1) {
        stepBodyHtml = `
          <div class="form-field">
            <label class="form-label" for="wizNameInput">
              <span>Task Name <span class="required-star">*</span></span>
              <span class="optional-hint">Required</span>
            </label>
            <input
              type="text"
              id="wizNameInput"
              class="glass-input"
              placeholder="What needs to get done?"
              value="${escapeHtml(draft.name)}"
              autocomplete="off"
              spellcheck="false"
            />
          </div>

          <div class="form-field">
            <label class="form-label">
              <span>Status</span>
              <span class="optional-hint">Optional</span>
            </label>
            <div class="pill-selector-grid">
              ${renderPillChoices("status", draft.status_id, true)}
            </div>
          </div>

          <div class="form-field">
            <label class="form-label">
              <span>Due Date</span>
              <span class="optional-hint">Optional</span>
            </label>
            <div class="date-field-row">
              <button type="button" class="date-trigger-btn${draft.due_date ? "" : " empty"}" id="wizDateBtn">
                ${COL_ICONS.calendar}
                <span>${draft.due_date ? formatDisplayDate(draft.due_date) : "Pick a date (DD/MM/YYYY)"}</span>
              </button>
              <button type="button" class="quick-date-chip" data-wiz-date="${getTodayIso()}">Today</button>
              <button type="button" class="quick-date-chip" data-wiz-date="${addDaysIso(1)}">Tomorrow</button>
              <button type="button" class="quick-date-chip" data-wiz-date="${addDaysIso(7)}">+7 Days</button>
              ${draft.due_date ? '<button type="button" class="quick-date-chip clear" id="wizClearDate">Clear</button>' : ""}
            </div>
          </div>
        `;
      } else if (currentStep === 2) {
        stepBodyHtml = `
          <div class="form-field">
            <label class="form-label">
              <span>Priority</span>
              <span class="optional-hint">Optional</span>
            </label>
            <div class="pill-selector-grid">
              ${renderPillChoices("priority", draft.priority_id, true)}
            </div>
          </div>

          <div class="form-field">
            <label class="form-label">
              <span>Task Type</span>
              <span class="optional-hint">Optional — create tags on the fly</span>
            </label>
            <div class="pill-selector-grid">
              ${renderPillChoices("task_type", draft.task_type_id, true)}
            </div>
            <div class="inline-add-tag-row">
              <input
                type="text"
                id="wizNewTagInput"
                class="inline-add-tag-input"
                placeholder="+ Add new Task Type..."
                autocomplete="off"
                spellcheck="false"
              />
              <button type="button" class="btn-sm btn-sm-ghost" id="wizAddTagBtn">Add</button>
            </div>
          </div>

          <div class="form-field">
            <label class="form-label">
              <span>Effort Level</span>
              <span class="optional-hint">Optional</span>
            </label>
            <div class="pill-selector-grid">
              ${renderPillChoices("effort_level", draft.effort_id, true)}
            </div>
          </div>
        `;
      } else {
        stepBodyHtml = `
          <div class="form-field">
            <label class="form-label" for="wizLocationInput">
              <span>Location</span>
              <span class="optional-hint">Optional — free text</span>
            </label>
            <input
              type="text"
              id="wizLocationInput"
              class="glass-input"
              placeholder="e.g. Home, Library, Lab, Room 204..."
              value="${escapeHtml(draft.location)}"
              autocomplete="off"
              spellcheck="false"
            />
          </div>

          <div class="form-field">
            <label class="form-label" for="wizDescInput">
              <span>Description</span>
              <span class="optional-hint">Optional</span>
            </label>
            <textarea
              id="wizDescInput"
              class="glass-textarea"
              placeholder="Notes, links, or details..."
            >${escapeHtml(draft.description)}</textarea>
          </div>
        `;
      }

      modalContainer.className = "modal-container";
      modalContainer.innerHTML = `
        <div class="modal-header">
          <h2 class="modal-title">New Task</h2>
          <button type="button" class="modal-close-btn" id="wizCloseBtn" aria-label="Close">${SVG.close}</button>
        </div>

        <div class="wizard-steps" role="tablist">
          <button type="button" class="wizard-step-tab${currentStep === 1 ? " active" : ""}" data-goto-step="1">
            <span class="step-num">1</span>
            <span>Basics</span>
          </button>
          <button type="button" class="wizard-step-tab${currentStep === 2 ? " active" : ""}" data-goto-step="2">
            <span class="step-num">2</span>
            <span>Classification</span>
          </button>
          <button type="button" class="wizard-step-tab${currentStep === 3 ? " active" : ""}" data-goto-step="3">
            <span class="step-num">3</span>
            <span>Context</span>
          </button>
        </div>

        <div class="modal-body">${stepBodyHtml}</div>

        <div class="modal-footer">
          <div class="modal-footer-group">
            ${
              currentStep === 1
                ? '<button type="button" class="btn-modal btn-modal-secondary" id="wizCancelBtn">Cancel</button>'
                : '<button type="button" class="btn-modal btn-modal-secondary" id="wizBackBtn">&larr; Back</button>'
            }
          </div>
          <div class="modal-footer-group">
            ${
              currentStep < 3
                ? '<button type="button" class="btn-modal btn-modal-secondary" id="wizNextBtn">Next &rarr;</button>'
                : ""
            }
            <button type="button" class="btn-modal btn-modal-primary" id="wizCreateBtn" ${canCreate ? "" : "disabled"}>
              Create Task
            </button>
          </div>
        </div>
      `;

      // Bind Wizard Chrome
      modalContainer.querySelector("#wizCloseBtn").addEventListener("click", closeModal);
      const cancelBtn = modalContainer.querySelector("#wizCancelBtn");
      if (cancelBtn) cancelBtn.addEventListener("click", closeModal);
      const backBtn = modalContainer.querySelector("#wizBackBtn");
      if (backBtn) {
        backBtn.addEventListener("click", () => {
          currentStep = Math.max(1, currentStep - 1);
          renderWizard();
        });
      }
      const nextBtn = modalContainer.querySelector("#wizNextBtn");
      if (nextBtn) {
        nextBtn.addEventListener("click", () => {
          currentStep = Math.min(3, currentStep + 1);
          renderWizard();
        });
      }
      const createBtn = modalContainer.querySelector("#wizCreateBtn");
      createBtn.addEventListener("click", submitTask);

      modalContainer.querySelectorAll("[data-goto-step]").forEach((tab) => {
        tab.addEventListener("click", () => {
          currentStep = Number(tab.dataset.gotoStep);
          renderWizard();
        });
      });

      // Step-specific bindings
      if (currentStep === 1) {
        const nameInput = modalContainer.querySelector("#wizNameInput");
        nameInput.focus();
        nameInput.setSelectionRange(nameInput.value.length, nameInput.value.length);
        nameInput.addEventListener("input", () => {
          draft.name = nameInput.value;
          createBtn.disabled = draft.name.trim().length === 0;
        });
        nameInput.addEventListener("keydown", (e) => {
          if (e.key === "Enter" && draft.name.trim()) {
            e.preventDefault();
            submitTask();
          }
        });

        const dateBtn = modalContainer.querySelector("#wizDateBtn");
        dateBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          openCalendarPopover({
            anchorRect: dateBtn.getBoundingClientRect(),
            value: draft.due_date,
            onSelect: (iso) => {
              draft.due_date = iso;
              renderWizard();
            },
          });
        });

        modalContainer.querySelectorAll("[data-wiz-date]").forEach((chip) => {
          chip.addEventListener("click", () => {
            draft.due_date = chip.dataset.wizDate;
            renderWizard();
          });
        });

        const clearDate = modalContainer.querySelector("#wizClearDate");
        if (clearDate) {
          clearDate.addEventListener("click", () => {
            draft.due_date = null;
            renderWizard();
          });
        }
      }

      if (currentStep === 2) {
        const newTagInput = modalContainer.querySelector("#wizNewTagInput");
        const addTagBtn = modalContainer.querySelector("#wizAddTagBtn");
        const addQuickTag = async () => {
          const val = newTagInput.value.trim();
          if (!val) return;
          try {
            const res = await callApi("create_option", "task_type", val, getNextAutoColor("task_type"), false);
            state.options = res.options;
            draft.task_type_id = res.option.id;
            renderWizard();
          } catch (err) {
            showErrorToast(err.message);
          }
        };
        addTagBtn.addEventListener("click", addQuickTag);
        newTagInput.addEventListener("keydown", (e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            addQuickTag();
          }
        });
      }

      if (currentStep === 3) {
        const locInput = modalContainer.querySelector("#wizLocationInput");
        const descInput = modalContainer.querySelector("#wizDescInput");
        locInput.addEventListener("input", () => {
          draft.location = locInput.value;
        });
        descInput.addEventListener("input", () => {
          draft.description = descInput.value;
        });
        locAutocomplete = attachLocationAutocomplete(locInput, (chosen) => {
          draft.location = chosen;
          locInput.value = chosen;
        });
        locInput.addEventListener("keydown", (e) => {
          if (locAutocomplete) locAutocomplete.handleKeydown(e);
        });
        locInput.focus();
      }

      // Pill selectors on Steps 1 & 2
      modalContainer.querySelectorAll("[data-wiz-field]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const field = btn.dataset.wizField;
          const optId = Number(btn.dataset.wizOpt);
          const prop = FIELD_TASK_PROP[field];
          draft[prop] = draft[prop] === optId ? null : optId;
          renderWizard();
        });
      });
    };

    const onKeydown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && draft.name.trim()) {
        e.preventDefault();
        submitTask();
      }
    };
    window.addEventListener("keydown", onKeydown);

    state.activeModal = {
      type: "wizard",
      cleanup: () => {
        cleanupAutocomplete();
        window.removeEventListener("keydown", onKeydown);
      },
    };

    modalBackdrop.classList.remove("hidden");
    modalBackdrop.setAttribute("aria-hidden", "false");
    renderWizard();
  }

  // ------------------------------------------------------------------------
  // Expandable Glass Task Detail Popover (Long Notes & Full Editing)
  // ------------------------------------------------------------------------

  function openTaskDetailModal(task) {
    closePopover();
    const draft = { ...task };
    let locAutocomplete = null;

    const cleanupAutocomplete = () => {
      if (locAutocomplete) {
        locAutocomplete.destroy();
        locAutocomplete = null;
      }
    };

    const saveAndClose = async () => {
      const cleanName = draft.name.trim();
      if (!cleanName) return;
      await patchTask(task.id, {
        name: cleanName,
        status_id: draft.status_id,
        due_date: draft.due_date,
        priority_id: draft.priority_id,
        task_type_id: draft.task_type_id,
        location: draft.location.trim(),
        description: draft.description,
        effort_id: draft.effort_id,
      });
      closeModal();
    };

    const renderPillChoices = (field, selectedId) => {
      const opts = state.options[field] || [];
      const isStatus = field === "status";
      if (opts.length === 0) {
        return `<span style="font-size:12px;color:var(--text-muted);">None defined</span>`;
      }
      return opts
        .map((opt) => {
          const st = computeTagStyles(field === "task_type" ? "neutral" : opt.color);
          const selected = opt.id === selectedId;
          const dotHtml = isStatus
            ? `<span class="tag-dot" style="background:${st.dot};box-shadow:0 0 8px ${st.dotGlow};"></span>`
            : "";
          return `
            <button
              type="button"
              class="pill-choice-btn${selected ? " selected" : ""}"
              data-det-field="${field}"
              data-det-opt="${opt.id}"
              style="background:${st.bg};border-color:${st.border};color:${st.text};"
            >
              ${dotHtml}
              <span>${escapeHtml(opt.name)}</span>
            </button>
          `;
        })
        .join("");
    };

    const renderDetail = () => {
      cleanupAutocomplete();
      modalContainer.className = "modal-container wide";
      modalContainer.innerHTML = `
        <div class="modal-header">
          <h2 class="modal-title">Task Details</h2>
          <button type="button" class="modal-close-btn" id="detCloseBtn" aria-label="Close">${SVG.close}</button>
        </div>

        <div class="modal-body">
          <div class="form-field">
            <label class="form-label" for="detName">Task Name <span class="required-star">*</span></label>
            <input type="text" id="detName" class="glass-input" value="${escapeHtml(draft.name)}" autocomplete="off" spellcheck="false" />
          </div>

          <div class="detail-grid-2">
            <div class="form-field">
              <label class="form-label">Status</label>
              <div class="pill-selector-grid">${renderPillChoices("status", draft.status_id)}</div>
            </div>
            <div class="form-field">
              <label class="form-label">Due Date</label>
              <div class="date-field-row">
                <button type="button" class="date-trigger-btn${draft.due_date ? "" : " empty"}" id="detDateBtn">
                  ${COL_ICONS.calendar}
                  <span>${draft.due_date ? formatDisplayDate(draft.due_date) : "Set date"}</span>
                </button>
                ${draft.due_date ? '<button type="button" class="quick-date-chip clear" id="detClearDate">Clear</button>' : ""}
              </div>
            </div>
          </div>

          <div class="detail-grid-2">
            <div class="form-field">
              <label class="form-label">Priority</label>
              <div class="pill-selector-grid">${renderPillChoices("priority", draft.priority_id)}</div>
            </div>
            <div class="form-field">
              <label class="form-label">Effort Level</label>
              <div class="pill-selector-grid">${renderPillChoices("effort_level", draft.effort_id)}</div>
            </div>
          </div>

          <div class="detail-grid-2">
            <div class="form-field">
              <label class="form-label">Task Type</label>
              <div class="pill-selector-grid">${renderPillChoices("task_type", draft.task_type_id)}</div>
            </div>
            <div class="form-field">
              <label class="form-label" for="detLocation">Location</label>
              <input type="text" id="detLocation" class="glass-input" placeholder="e.g. Home, Library..." value="${escapeHtml(draft.location || "")}" autocomplete="off" spellcheck="false" />
            </div>
          </div>

          <div class="form-field">
            <label class="form-label" for="detDesc">Description</label>
            <textarea id="detDesc" class="glass-textarea" style="min-height:140px;" placeholder="Add detailed notes...">${escapeHtml(draft.description || "")}</textarea>
          </div>
        </div>

        <div class="modal-footer">
          <button type="button" class="btn-modal btn-modal-danger" id="detDeleteBtn">${SVG.trash}<span>Delete</span></button>
          <div class="modal-footer-group">
            <button type="button" class="btn-modal btn-modal-secondary" id="detCancelBtn">Cancel</button>
            <button type="button" class="btn-modal btn-modal-primary" id="detSaveBtn" ${draft.name.trim() ? "" : "disabled"}>Save Changes</button>
          </div>
        </div>
      `;

      const nameEl = modalContainer.querySelector("#detName");
      const locEl = modalContainer.querySelector("#detLocation");
      const descEl = modalContainer.querySelector("#detDesc");
      const saveBtn = modalContainer.querySelector("#detSaveBtn");

      nameEl.addEventListener("input", () => {
        draft.name = nameEl.value;
        saveBtn.disabled = !draft.name.trim();
      });
      locEl.addEventListener("input", () => {
        draft.location = locEl.value;
      });
      descEl.addEventListener("input", () => {
        draft.description = descEl.value;
      });

      locAutocomplete = attachLocationAutocomplete(locEl, (chosen) => {
        draft.location = chosen;
        locEl.value = chosen;
      });
      locEl.addEventListener("keydown", (e) => {
        if (locAutocomplete) locAutocomplete.handleKeydown(e);
      });

      modalContainer.querySelectorAll("[data-det-field]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const field = btn.dataset.detField;
          const optId = Number(btn.dataset.detOpt);
          const prop = FIELD_TASK_PROP[field];
          draft[prop] = draft[prop] === optId ? null : optId;
          renderDetail();
        });
      });

      const dateBtn = modalContainer.querySelector("#detDateBtn");
      dateBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        openCalendarPopover({
          anchorRect: dateBtn.getBoundingClientRect(),
          value: draft.due_date,
          onSelect: (iso) => {
            draft.due_date = iso;
            renderDetail();
          },
        });
      });

      const clearDateBtn = modalContainer.querySelector("#detClearDate");
      if (clearDateBtn) {
        clearDateBtn.addEventListener("click", () => {
          draft.due_date = null;
          renderDetail();
        });
      }

      modalContainer.querySelector("#detCloseBtn").addEventListener("click", closeModal);
      modalContainer.querySelector("#detCancelBtn").addEventListener("click", closeModal);
      saveBtn.addEventListener("click", saveAndClose);
      modalContainer.querySelector("#detDeleteBtn").addEventListener("click", () => {
        closeModal();
        handleDeleteTask(task.id);
      });
    };

    const onKeydown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && draft.name.trim()) {
        e.preventDefault();
        saveAndClose();
      }
    };
    window.addEventListener("keydown", onKeydown);

    state.activeModal = {
      type: "detail",
      cleanup: () => {
        cleanupAutocomplete();
        window.removeEventListener("keydown", onKeydown);
      },
    };

    modalBackdrop.classList.remove("hidden");
    modalBackdrop.setAttribute("aria-hidden", "false");
    renderDetail();
  }

  // ------------------------------------------------------------------------
  // Task Mutations & 5-Second Undo Toast
  // ------------------------------------------------------------------------

  async function patchTask(taskId, patch) {
    try {
      const res = await callApi("update_task", taskId, patch);
      const idx = state.tasks.findIndex((t) => t.id === taskId);
      if (idx >= 0) {
        state.tasks[idx] = res.task;
      }
      state.locations = res.locations;
      renderTableBody();
    } catch (err) {
      showErrorToast(err.message);
      renderTableBody();
    }
  }

  async function handleDeleteTask(taskId) {
    try {
      const res = await callApi("delete_task", taskId);
      state.tasks = state.tasks.filter((t) => t.id !== taskId);
      state.locations = res.locations;
      renderTableBody();
      showUndoToast(res.deleted);
    } catch (err) {
      showErrorToast(err.message);
    }
  }

  function showUndoToast(deletedSnapshot) {
    const toastRoot = document.getElementById("toastRoot");
    const toast = document.createElement("div");
    toast.className = "undo-toast";
    toast.innerHTML = `
      <span class="toast-text">Deleted <strong>${escapeHtml(deletedSnapshot.name)}</strong></span>
      <button type="button" class="toast-undo-btn">Undo</button>
      <button type="button" class="toast-dismiss-btn" aria-label="Dismiss">${SVG.close}</button>
      <div class="toast-timer-bar"></div>
    `;

    let dismissed = false;
    const removeToast = () => {
      if (dismissed) return;
      dismissed = true;
      clearTimeout(timer);
      toast.remove();
    };

    const timer = setTimeout(removeToast, 5000);

    toast.querySelector(".toast-undo-btn").addEventListener("click", async () => {
      removeToast();
      try {
        const res = await callApi("restore_task", deletedSnapshot);
        state.tasks.push(res.task);
        state.locations = res.locations;
        renderTableBody();
      } catch (err) {
        showErrorToast(err.message);
      }
    });

    toast.querySelector(".toast-dismiss-btn").addEventListener("click", removeToast);
    toastRoot.appendChild(toast);
  }

  function showErrorToast(message) {
    const toastRoot = document.getElementById("toastRoot");
    const toast = document.createElement("div");
    toast.className = "undo-toast";
    toast.style.borderColor = "rgba(255, 105, 102, 0.48)";
    toast.innerHTML = `
      <span class="toast-text" style="color:#FFD2D1;">${escapeHtml(message)}</span>
      <button type="button" class="toast-dismiss-btn" aria-label="Dismiss">${SVG.close}</button>
    `;
    const timer = setTimeout(() => toast.remove(), 4000);
    toast.querySelector(".toast-dismiss-btn").addEventListener("click", () => {
      clearTimeout(timer);
      toast.remove();
    });
    toastRoot.appendChild(toast);
  }

  // ------------------------------------------------------------------------
  // Global Dismissal & Keyboard Shortcuts
  // ------------------------------------------------------------------------

  function bindGlobalEvents() {
    // Click outside popover closes popover
    document.addEventListener("mousedown", (e) => {
      if (state.activePopover && !state.activePopover.el.contains(e.target)) {
        closePopover();
      }
    });

    // Click backdrop closes modal
    modalBackdrop.addEventListener("mousedown", (e) => {
      if (e.target === modalBackdrop) {
        closeModal();
      }
    });

    // Close popovers only when viewport dimensions genuinely change
    let lastW = window.innerWidth;
    let lastH = window.innerHeight;
    window.addEventListener("resize", () => {
      if (window.innerWidth !== lastW || window.innerHeight !== lastH) {
        lastW = window.innerWidth;
        lastH = window.innerHeight;
        if (state.activePopover) closePopover();
      }
    });

    // Keyboard shortcuts: Ctrl+N (New Task), Ctrl+F (Search), Escape (close popover/modal)
    document.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "n") {
        e.preventDefault();
        if (!state.activeModal) openNewTaskWizard();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f") {
        e.preventDefault();
        if (state.activeModal) closeModal();
        const search = document.getElementById("searchInput");
        search.focus();
        search.select();
        return;
      }
      if (e.key === "Escape") {
        if (state.activePopover) {
          e.preventDefault();
          closePopover();
        } else if (state.activeModal) {
          e.preventDefault();
          closeModal();
        }
      }
    });
  }

  // ------------------------------------------------------------------------
  // Bootstrap
  // ------------------------------------------------------------------------

  async function init() {
    bindHeaderEvents();
    bindToolbarEvents();
    bindGlobalEvents();

    try {
      await waitForBridge("get_state");
      const data = await callApi("get_state");
      state.tasks = data.tasks || [];
      state.options = data.options || state.options;
      state.settings = data.settings || state.settings;
      state.locations = data.locations || [];
      state.coverImageDataUrl = data.cover_image_data_url || null;
    } catch (err) {
      showErrorToast("Failed to load local database: " + err.message);
    }

    renderHeader();
    renderToolbarState();
    renderTableColumnsAndHeader();
    renderTableBody();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
