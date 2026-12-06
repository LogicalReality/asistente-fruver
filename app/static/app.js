// Fruver Picking Assistant - Enhanced with Station Modes & Matrix View

// Multi-Route State Management (On The Fly)
const routes = new Map(); // key: export_filename, value: routeState
let activeRouteId = null;

let state = {
  id: "",
  title: "",
  original_filename: "",
  export_filename: "",
  schools: [],
  items: [],
  raw_matrix: [],
  active_school_id: 0,
  active_station: "all", // "all", "1", "2", "3"
  view_mode: "school",   // "school" | "matrix"
  filter_attention: false
};

// Station definitions
const STATIONS = {
  "1": {
    name: "Aliños, Hortalizas y Tubérculos",
    categories: ["ALIÑOS", "HORTALIZAS", "TUBERCULOS"]
  },
  "2": {
    name: "Frutas",
    categories: ["FRUTAS"]
  },
  "3": {
    name: "Verduras",
    categories: ["VERDURAS"]
  }
};

// Calibrated Anomaly & Threshold Parameters
const ANOMALY_THRESHOLDS = {
  CAT_NET_EXCESS_PCT: 12.0,    // Category net excess over order to consider it an uncompensated overage
  ITEM_REL_EXCESS_PCT: 40.0,   // Item relative excess %
  ITEM_MIN_ABS_EXCESS_KG: 1.8, // Minimum kg difference to avoid false positives on small bundles
  ITEM_MAX_ABS_CEILING_KG: 10.0 // Absolute kg ceiling for bulk weights
};

// DOM Elements
const dropZone = document.getElementById("drop-zone");
const uploadSection = document.getElementById("upload-section");
const workspace = document.getElementById("workspace");
const actionDock = document.getElementById("action-dock");

const routesBar = document.getElementById("routes-bar");
const routesTabs = document.getElementById("routes-tabs");
const globalDropOverlay = document.getElementById("global-drop-overlay");

const schoolsBar = document.getElementById("schools-bar");
const activeSchoolName = document.getElementById("active-school-name");
const btnPrevSchool = document.getElementById("btn-prev-school");
const btnNextSchool = document.getElementById("btn-next-school");
const schoolNavButtons = document.getElementById("school-nav-buttons");
const categorySummaryBar = document.getElementById("category-summary-bar");

const singleTableContainer = document.getElementById("single-table-container");
const matrixTableContainer = document.getElementById("matrix-table-container");
const tableBody = document.getElementById("table-body");
const matrixHead = document.getElementById("matrix-head");
const matrixBody = document.getElementById("matrix-body");

const btnModeSchool = document.getElementById("btn-mode-school");
const btnModeMatrix = document.getElementById("btn-mode-matrix");
const stationPills = document.querySelectorAll(".station-pill");

const statFilename = document.getElementById("stat-filename");
const statProgress = document.getElementById("stat-progress");
const statOrderWeight = document.getElementById("stat-order-weight");
const statPickWeight = document.getElementById("stat-pick-weight");

const btnSaveDraft = document.getElementById("btn-save-draft");
const btnOpenExcel = document.getElementById("btn-open-excel");
const btnExportCsv = document.getElementById("btn-export-csv");
const btnOpenSendModal = document.getElementById("btn-open-send-modal");

const cntbModal = document.getElementById("cntb-modal");
const modalFilepath = document.getElementById("modal-filepath");
const btnCloseCntbModal = document.getElementById("btn-close-cntb-modal");
const btnConfirmSendCntb = document.getElementById("btn-confirm-send-cntb");

const draftsModal = document.getElementById("drafts-modal");
const draftsList = document.getElementById("drafts-list");
const btnOpenDrafts = document.getElementById("btn-open-drafts");
const btnCloseDraftsModal = document.getElementById("btn-close-drafts-modal");

const btnOpenShortcuts = document.getElementById("btn-open-shortcuts");
const shortcutsModal = document.getElementById("shortcuts-modal");
const btnCloseShortcutsModal = document.getElementById("btn-close-shortcuts-modal");

const btnOpenHelp = document.getElementById("btn-open-help");
const helpModal = document.getElementById("help-modal");
const btnCloseHelpModal = document.getElementById("btn-close-help-modal");

const editorToolbar = document.querySelector(".editor-toolbar");
const btnOpenClearModal = document.getElementById("btn-open-clear-modal");
const clearConfirmModal = document.getElementById("clear-confirm-modal");
const btnCancelClear = document.getElementById("btn-cancel-clear");
const btnClearOptStation = document.getElementById("btn-clear-opt-station");
const clearOptStationTitle = document.getElementById("clear-opt-station-title");
const clearOptStationDesc = document.getElementById("clear-opt-station-desc");
const btnClearOptSchool = document.getElementById("btn-clear-opt-school");
const clearOptSchoolTitle = document.getElementById("clear-opt-school-title");
const clearOptSchoolDesc = document.getElementById("clear-opt-school-desc");
const btnClearOptAll = document.getElementById("btn-clear-opt-all");
const clearOptAllTitle = document.getElementById("clear-opt-all-title");
const clearOptAllDesc = document.getElementById("clear-opt-all-desc");

const cntbStatusIndicator = document.getElementById("cntb-status-indicator");
const cntbStatusDot = document.getElementById("cntb-status-dot");
const cntbStatusText = document.getElementById("cntb-status-text");
const cntbRefreshIcon = document.getElementById("cntb-refresh-icon");
const btnModalRetryCntb = document.getElementById("btn-modal-retry-cntb");
const modalRetryIcon = document.getElementById("modal-retry-icon");

// Attention Filter & Validation Elements
const btnToggleAttentionFilter = document.getElementById("btn-toggle-attention-filter");
const attentionBadgeCount = document.getElementById("attention-badge-count");
const filterActiveBanner = document.getElementById("filter-active-banner");
const filterBannerScopeTitle = document.getElementById("filter-banner-scope-title");
const filterBannerSubtitle = document.getElementById("filter-banner-subtitle");
const filterBannerCount = document.getElementById("filter-banner-count");
const btnClearFilterBanner = document.getElementById("btn-clear-filter-banner");

const routeValidationModal = document.getElementById("route-validation-modal");
const valModalRouteName = document.getElementById("val-modal-route-name");
const valModalEmptyCount = document.getElementById("val-modal-empty-count");
const valModalDeficitCount = document.getElementById("val-modal-deficit-count");
const valModalExcessCount = document.getElementById("val-modal-excess-count");
const valModalSchoolsCount = document.getElementById("val-modal-schools-count");
const valModalSchoolsList = document.getElementById("val-modal-schools-list");
const btnValOverrideSend = document.getElementById("btn-val-override-send");
const btnCloseValModal = document.getElementById("btn-close-val-modal");
const modalCntbReadyBox = document.getElementById("modal-cntb-ready-box");

// Initialize
document.addEventListener("DOMContentLoaded", () => {
  checkCntbStatus(false);
  setupEventListeners();
});

// Toast notification helper
function showToast(message, type = "success") {
  const container = document.getElementById("toast-container");
  const toast = document.createElement("div");
  toast.className = `toast ${type === "error" ? "toast-error" : type === "warning" ? "toast-warning" : ""}`;
  const icon = type === "error" ? "❌" : type === "warning" ? "⚠️" : "✅";
  toast.innerHTML = `<span>${icon}</span> <span>${message}</span>`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateX(100%)";
    toast.style.transition = "all 0.3s ease";
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

// Check ERP export directory status
async function checkCntbStatus(isManual = false) {
  const modalWarning = document.getElementById("modal-cntb-warning");
  const refreshIcon = document.getElementById("cntb-refresh-icon");
  const retryIcon = document.getElementById("modal-retry-icon");

  if (refreshIcon) refreshIcon.classList.add("spinning");
  if (retryIcon) retryIcon.classList.add("spinning");
  if (cntbStatusIndicator) cntbStatusIndicator.classList.add("checking");

  try {
    const res = await fetch("/api/cntb-status");
    const data = await res.json();
    if (data.is_connected) {
      cntbStatusDot.classList.add("connected");
      cntbStatusText.textContent = "Carpeta ERP Lista";
      cntbStatusText.style.color = "#34d399";
      if (modalWarning) modalWarning.style.display = "none";
      if (btnConfirmSendCntb) {
        btnConfirmSendCntb.disabled = false;
        btnConfirmSendCntb.style.opacity = "1";
        btnConfirmSendCntb.title = "Confirmar y copiar a carpeta ERP";
      }
      if (isManual) {
        showToast("Conexión con carpeta ERP verificada y lista.", "success");
      }
      return true;
    } else {
      cntbStatusDot.classList.remove("connected");
      cntbStatusText.textContent = "Carpeta ERP No disponible";
      cntbStatusText.style.color = "#f59e0b";
      if (modalWarning) modalWarning.style.display = "block";
      if (btnConfirmSendCntb) {
        btnConfirmSendCntb.disabled = true;
        btnConfirmSendCntb.style.opacity = "0.5";
        btnConfirmSendCntb.title = "Carpeta destino no disponible. Verifica la ruta o variable ERP_EXPORT_DIR.";
      }
      if (isManual) {
        showToast("Carpeta ERP aún no está accesible. Verifica la ruta o variable ERP_EXPORT_DIR.", "warning");
      }
      return false;
    }
  } catch (err) {
    cntbStatusDot.classList.remove("connected");
    cntbStatusText.textContent = "Sin verificar";
    if (modalWarning) modalWarning.style.display = "block";
    if (isManual) {
      showToast("Error de conexión al consultar servicio ERP", "error");
    }
    return false;
  } finally {
    if (refreshIcon) refreshIcon.classList.remove("spinning");
    if (retryIcon) retryIcon.classList.remove("spinning");
    if (cntbStatusIndicator) cntbStatusIndicator.classList.remove("checking");
  }
}

// Event Listeners
function setupEventListeners() {
  // Sistema exclusivo de Arrastre (Drag & Drop) sin diálogos lentos del Explorador de Windows
  let dragCounter = 0;

  window.addEventListener("dragenter", (e) => {
    e.preventDefault();
    dragCounter++;
    if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes("Files")) {
      if (workspace && workspace.style.display !== "none") {
        globalDropOverlay?.classList.add("active");
      } else {
        dropZone?.classList.add("drag-over");
      }
    }
  });

  window.addEventListener("dragleave", (e) => {
    e.preventDefault();
    dragCounter--;
    if (dragCounter <= 0) {
      dragCounter = 0;
      globalDropOverlay?.classList.remove("active");
      dropZone?.classList.remove("drag-over");
    }
  });

  window.addEventListener("dragover", (e) => {
    e.preventDefault();
    if (e.dataTransfer) {
      e.dataTransfer.dropEffect = "copy";
    }
  });

  window.addEventListener("drop", (e) => {
    e.preventDefault();
    dragCounter = 0;
    globalDropOverlay?.classList.remove("active");
    dropZone?.classList.remove("drag-over");

    if (e.dataTransfer?.files?.length > 0) {
      uploadFiles(e.dataTransfer.files);
    }
  });

  // Station Pill buttons
  stationPills.forEach(pill => {
    pill.addEventListener("click", () => {
      stationPills.forEach(p => p.classList.remove("active"));
      pill.classList.add("active");
      state.active_station = pill.dataset.station;
      renderSchoolTabs();
      renderCurrentView();
      updateStats();
      updateTabBadges();
    });
  });

  // View Mode buttons
  btnModeSchool.addEventListener("click", () => {
    state.view_mode = "school";
    btnModeSchool.classList.add("active");
    btnModeMatrix.classList.remove("active");
    schoolsBar.style.display = "flex";
    if (schoolNavButtons) schoolNavButtons.style.display = "flex";
    if (editorToolbar) editorToolbar.style.display = "flex";
    singleTableContainer.style.display = "block";
    matrixTableContainer.style.display = "none";
    if (categorySummaryBar) categorySummaryBar.style.display = "flex";
    renderSchoolTabs();
    renderCurrentView();
    updateStats();
    updateTabBadges();
  });

  btnModeMatrix.addEventListener("click", () => {
    state.view_mode = "matrix";
    btnModeMatrix.classList.add("active");
    btnModeSchool.classList.remove("active");
    schoolsBar.style.display = "none";
    if (schoolNavButtons) schoolNavButtons.style.display = "none";
    if (editorToolbar) editorToolbar.style.display = "none";
    singleTableContainer.style.display = "none";
    matrixTableContainer.style.display = "block";
    if (categorySummaryBar) categorySummaryBar.style.display = "none";
    renderCurrentView();
    updateStats();
    updateTabBadges();
  });

  // School navigation buttons
  if (btnPrevSchool) btnPrevSchool.addEventListener("click", () => navigateSchool(-1));
  if (btnNextSchool) btnNextSchool.addEventListener("click", () => navigateSchool(1));

  // Global Keyboard shortcuts
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      document.querySelectorAll(".modal-overlay.active").forEach(m => m.classList.remove("active"));
    }
    if (e.key === "F1" && !["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName)) {
      e.preventDefault();
      if (shortcutsModal) shortcutsModal.classList.toggle("active");
    }
    if (e.key === "?" && !["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName)) {
      e.preventDefault();
      if (helpModal) helpModal.classList.toggle("active");
    }
    if ((e.ctrlKey || e.metaKey) && (e.key === "s" || e.key === "S")) {
      e.preventDefault();
      saveDraft();
      return;
    }
    if (state.schools.length === 0) return;
    if ((e.ctrlKey || e.metaKey) && (e.key === "m" || e.key === "M")) {
      e.preventDefault();
      if (state.view_mode === "school") {
        if (btnModeMatrix) btnModeMatrix.click();
      } else {
        if (btnModeSchool) btnModeSchool.click();
      }
      return;
    }
    if (e.ctrlKey && e.key === "ArrowRight") {
      e.preventDefault();
      navigateSchool(1);
    } else if (e.ctrlKey && e.key === "ArrowLeft") {
      e.preventDefault();
      navigateSchool(-1);
    }
  });

  // Actions
  btnSaveDraft.addEventListener("click", saveDraft);
  btnOpenExcel.addEventListener("click", openInExcel);
  btnExportCsv.addEventListener("click", exportCsv);
  btnOpenSendModal.addEventListener("click", handleOpenSendModal);
  btnCloseCntbModal.addEventListener("click", () => cntbModal.classList.remove("active"));
  btnConfirmSendCntb.addEventListener("click", sendToCntb);

  if (cntbStatusIndicator) {
    cntbStatusIndicator.addEventListener("click", () => checkCntbStatus(true));
  }
  if (btnModalRetryCntb) {
    btnModalRetryCntb.addEventListener("click", () => checkCntbStatus(true));
  }

  // Attention Filter & Banner
  if (btnToggleAttentionFilter) {
    btnToggleAttentionFilter.addEventListener("click", () => toggleAttentionFilter());
  }
  if (btnClearFilterBanner) {
    btnClearFilterBanner.addEventListener("click", () => toggleAttentionFilter(false));
  }
  if (btnCloseValModal) {
    btnCloseValModal.addEventListener("click", () => {
      routeValidationModal.classList.remove("active");
      setTimeout(() => {
        const firstInput = document.querySelector("#single-table-container .input-picking:not(:disabled)");
        if (firstInput) {
          firstInput.focus();
          firstInput.select();
        }
      }, 50);
    });
  }
  if (btnValOverrideSend) {
    btnValOverrideSend.addEventListener("click", () => {
      routeValidationModal.classList.remove("active");
      modalFilepath.textContent = state.export_filename;
      if (modalCntbReadyBox) modalCntbReadyBox.style.display = "none";
      cntbModal.classList.add("active");
      checkCntbStatus(false);
    });
  }

  // Drafts Modal
  btnOpenDrafts.addEventListener("click", openDraftsModal);
  btnCloseDraftsModal.addEventListener("click", () => draftsModal.classList.remove("active"));

  // Clear Actions
  if (btnOpenClearModal) {
    btnOpenClearModal.addEventListener("click", openClearModal);
  }
  if (btnCancelClear) {
    btnCancelClear.addEventListener("click", () => clearConfirmModal.classList.remove("active"));
  }
  if (btnClearOptStation) {
    btnClearOptStation.addEventListener("click", () => {
      if (state.view_mode === "school") {
        clearPickingData("station", [state.active_school_id]);
      } else {
        clearPickingData("station", state.schools.map(s => s.id));
      }
      clearConfirmModal.classList.remove("active");
    });
  }
  if (btnClearOptSchool) {
    btnClearOptSchool.addEventListener("click", () => {
      clearPickingData("all", [state.active_school_id]);
      clearConfirmModal.classList.remove("active");
    });
  }
  if (btnClearOptAll) {
    btnClearOptAll.addEventListener("click", () => {
      clearPickingData("all", state.schools.map(s => s.id));
      clearConfirmModal.classList.remove("active");
    });
  }

  // Shortcuts Modal
  if (btnOpenShortcuts) {
    btnOpenShortcuts.addEventListener("click", () => shortcutsModal.classList.add("active"));
  }
  if (btnCloseShortcutsModal) {
    btnCloseShortcutsModal.addEventListener("click", () => shortcutsModal.classList.remove("active"));
  }

  // Help Modal
  if (btnOpenHelp) {
    btnOpenHelp.addEventListener("click", () => helpModal.classList.add("active"));
  }
  if (btnCloseHelpModal) {
    btnCloseHelpModal.addEventListener("click", () => helpModal.classList.remove("active"));
  }
}

function getActiveStationShortName() {
  if (state.active_station === "all") return "Todas las categorías";
  if (state.active_station === "1") return "Aliños / Tubérculos";
  if (state.active_station === "2") return "Frutas";
  if (state.active_station === "3") return "Verduras";
  return "Estación activa";
}

function openClearModal() {
  if (state.schools.length === 0) {
    showToast("No hay ninguna plantilla cargada.", "warning");
    return;
  }
  const stName = getActiveStationShortName();
  const currentSchool = state.schools.find(s => s.id === state.active_school_id);
  const schoolName = currentSchool ? currentSchool.name : "Escuela actual";

  if (state.view_mode === "school") {
    // 1. Vaciar estación actual en esta escuela
    if (clearOptStationTitle) {
      clearOptStationTitle.textContent = `Vaciar ${stName} en esta escuela`;
    }
    if (clearOptStationDesc) {
      clearOptStationDesc.textContent = `Solo vacía las casillas de ${stName} en "${schoolName}". Las demás categorías quedan intactas.`;
    }
    if (btnClearOptStation) btnClearOptStation.style.display = "flex";

    // 2. Vaciar toda la escuela actual
    if (clearOptSchoolTitle) {
      clearOptSchoolTitle.textContent = `Vaciar toda esta escuela (${schoolName})`;
    }
    if (clearOptSchoolDesc) {
      clearOptSchoolDesc.textContent = `Vacía todas las categorías y rubros registrados en este colegio.`;
    }
    if (btnClearOptSchool) btnClearOptSchool.style.display = "flex";

    // 3. Reiniciar toda la ruta
    if (clearOptAllTitle) {
      clearOptAllTitle.textContent = `Reiniciar toda la ruta (${state.schools.length} escuelas)`;
    }
    if (clearOptAllDesc) {
      clearOptAllDesc.textContent = `Acción destructiva: restablece en cero todas las casillas de todas las escuelas.`;
    }
    if (btnClearOptAll) btnClearOptAll.style.display = "flex";
  } else {
    // Modo Matriz
    if (clearOptStationTitle) {
      clearOptStationTitle.textContent = `Vaciar ${stName} en toda la matriz`;
    }
    if (clearOptStationDesc) {
      clearOptStationDesc.textContent = `Vacía únicamente los rubros de ${stName} en todas las escuelas de la ruta.`;
    }
    if (btnClearOptStation) btnClearOptStation.style.display = "flex";

    // En matriz no hay una sola escuela seleccionada
    if (btnClearOptSchool) btnClearOptSchool.style.display = "none";

    if (clearOptAllTitle) {
      clearOptAllTitle.textContent = `Reiniciar toda la matriz (${state.schools.length} escuelas)`;
    }
    if (clearOptAllDesc) {
      clearOptAllDesc.textContent = `Acción destructiva: restablece en cero absolutamente todas las casillas de la matriz.`;
    }
    if (btnClearOptAll) btnClearOptAll.style.display = "flex";
  }

  clearConfirmModal.classList.add("active");
}

function clearPickingData(actionType, schoolIds) {
  const isStationOnly = (actionType === "station");
  const stName = getActiveStationShortName();

  state.items.forEach(item => {
    if (!item.is_fruver) return;
    if (isStationOnly && !itemMatchesStation(item, state.active_station)) return;
    schoolIds.forEach(sId => {
      item.picks[String(sId)] = null;
    });
  });

  renderSchoolTabs();
  renderCurrentView();
  updateStats();
  updateTabBadges();
  updateStationBadges();
  updateAttentionFilterUI();

  const scopeLabel = schoolIds.length === 1 
    ? (state.schools.find(s => s.id === schoolIds[0])?.name || "la escuela seleccionada")
    : "todas las escuelas";

  if (isStationOnly) {
    showToast(`🧹 Se borraron las casillas de ${stName} en ${scopeLabel}.`, "warning");
  } else {
    showToast(`🗑️ Se borraron las casillas en ${scopeLabel}.`, "warning");
  }
}

// Item Filter based on Station
function itemMatchesStation(item, stationKey) {
  if (!item.is_fruver) return false;
  if (stationKey === "all") return true;
  const config = STATIONS[stationKey];
  if (!config) return true;
  const sub = (item.subgroup || "").toUpperCase();
  return config.categories.some(cat => sub.includes(cat));
}

// Clean route title helper
function getCleanRouteTitle(filename) {
  if (!filename) return "Ruta";
  let name = filename.replace(/\.(csv|xlsx|xls)$/i, "");
  name = name.replace(/_/g, " ").trim();
  name = name.replace(/^resumen\s+(de\s+)?entregas?\s*[-–—:]*\s*/i, "").trim();
  return name || "Ruta";
}

// Calculate route progress (percentage of fruver slots picked)
function getRouteProgress(route) {
  if (!route || !route.schools || route.schools.length === 0) return { percent: 0, picked: 0, total: 0, issues: 0 };
  let totalRequired = 0;
  let totalSatisfied = 0;

  route.schools.forEach(sch => {
    const sId = String(sch.id);
    const fruverItems = route.items.filter(i => i.is_fruver && (i.orders[sId] || 0) > 0);
    fruverItems.forEach(item => {
      totalRequired++;
      const attn = getItemAttentionInfo(item, sch.id, route);
      if (!attn.requiresAttention) {
        totalSatisfied++;
      }
    });
  });

  const validation = validateRouteReadiness(route);
  let percent = totalRequired > 0 ? Math.round((totalSatisfied / totalRequired) * 100) : 0;
  if (validation.totalIssues > 0 && percent === 100) {
    percent = 99;
  }

  return { percent, picked: totalSatisfied, total: totalRequired, issues: validation.totalIssues };
}

// Update active route badge in the tabs bar in real time
function updateActiveRouteBadge() {
  if (!activeRouteId || !routes.has(activeRouteId)) return;
  const route = routes.get(activeRouteId);
  const prog = getRouteProgress(route);
  const activeTab = routesTabs?.querySelector(`.route-tab.active`);
  if (activeTab) {
    const badge = activeTab.querySelector(".route-badge");
    if (badge) {
      let badgeClass = "route-badge";
      if (prog.percent === 100 && prog.issues === 0) badgeClass += " complete";
      else if (prog.percent > 0) badgeClass += " in-progress";
      badge.className = badgeClass;
      badge.textContent = `${prog.percent}%`;
    }
  }
}

// Helper to retrieve routes sorted in natural/numerical order
function getSortedRoutes() {
  return Array.from(routes.entries()).sort(([, a], [, b]) => {
    const titleA = getCleanRouteTitle(a.title || a.export_filename);
    const titleB = getCleanRouteTitle(b.title || b.export_filename);
    return titleA.localeCompare(titleB, undefined, { numeric: true, sensitivity: "base" });
  });
}

// Render Route Tabs
function renderRouteTabs() {
  if (!routesTabs) return;
  routesTabs.innerHTML = "";

  const sortedRoutes = getSortedRoutes();

  sortedRoutes.forEach(([id, route]) => {
    const tab = document.createElement("div");
    tab.className = `route-tab ${id === activeRouteId ? "active" : ""}`;
    tab.title = `${route.original_filename} (${route.schools.length} escuelas)`;

    const prog = getRouteProgress(route);
    let badgeClass = "route-badge";
    if (prog.percent === 100 && prog.issues === 0) badgeClass += " complete";
    else if (prog.percent > 0) badgeClass += " in-progress";

    const displayTitle = getCleanRouteTitle(route.title || route.export_filename);
    const titleSpan = document.createElement("span");
    titleSpan.className = "route-tab-name";
    titleSpan.textContent = displayTitle;

    const badgeSpan = document.createElement("span");
    badgeSpan.className = badgeClass;
    badgeSpan.textContent = `${prog.percent}%`;

    const closeBtn = document.createElement("button");
    closeBtn.className = "route-close-btn";
    closeBtn.innerHTML = "✕";
    closeBtn.title = `Cerrar ${route.title}`;
    closeBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      closeRoute(id);
    });

    tab.appendChild(titleSpan);
    tab.appendChild(badgeSpan);
    tab.appendChild(closeBtn);

    tab.addEventListener("click", () => {
      if (id !== activeRouteId) {
        switchRoute(id);
      }
    });

    routesTabs.appendChild(tab);
  });
}

// Switch Route On The Fly
function switchRoute(targetRouteId) {
  if (!routes.has(targetRouteId)) return;

  // 1. Silent auto-save draft of current route before switching
  if (activeRouteId && routes.has(activeRouteId)) {
    autoSaveRouteDraft(routes.get(activeRouteId));
  }

  // 2. Switch pointers
  activeRouteId = targetRouteId;
  state = routes.get(targetRouteId);

  // 3. Sync station pills to active route station
  stationPills.forEach(pill => {
    pill.classList.toggle("active", pill.dataset.station === state.active_station);
  });

  // 4. Sync view mode
  if (state.view_mode === "matrix") {
    btnModeMatrix.classList.add("active");
    btnModeSchool.classList.remove("active");
    schoolsBar.style.display = "none";
    if (schoolNavButtons) schoolNavButtons.style.display = "none";
    if (editorToolbar) editorToolbar.style.display = "none";
    singleTableContainer.style.display = "none";
    matrixTableContainer.style.display = "block";
    if (categorySummaryBar) categorySummaryBar.style.display = "none";
  } else {
    btnModeSchool.classList.add("active");
    btnModeMatrix.classList.remove("active");
    schoolsBar.style.display = "flex";
    if (schoolNavButtons) schoolNavButtons.style.display = "flex";
    if (editorToolbar) editorToolbar.style.display = "flex";
    singleTableContainer.style.display = "block";
    matrixTableContainer.style.display = "none";
    if (categorySummaryBar) categorySummaryBar.style.display = "flex";
  }

  // 5. Sync Action Dock filename
  if (statFilename) statFilename.textContent = state.export_filename;

  // 7. Render UI
  renderRouteTabs();
  renderSchoolTabs();
  renderCurrentView();
  updateStats();
  updateTabBadges();
  updateStationBadges();
  updateAttentionFilterUI();
}

// Close Route
function closeRoute(routeId) {
  const route = routes.get(routeId);
  if (!route) return;

  const prog = getRouteProgress(route);
  if (prog.percent > 0 && prog.percent < 100) {
    const confirmClose = confirm(`La ruta "${route.title}" tiene avances sin completar (${prog.percent}%).\n¿Estás seguro de que deseas cerrarla?`);
    if (!confirmClose) return;
  }

  routes.delete(routeId);

  if (routes.size === 0) {
    activeRouteId = null;
    state = {
      id: "",
      title: "",
      original_filename: "",
      export_filename: "",
      schools: [],
      items: [],
      raw_matrix: [],
      active_school_id: 0,
      active_station: "all",
      view_mode: "school",
      filter_attention: false
    };
    workspace.style.display = "none";
    actionDock.style.display = "none";
    uploadSection.style.display = "flex";
    showToast("Todas las rutas han sido cerradas", "info");
  } else {
    if (activeRouteId === routeId) {
      const sorted = getSortedRoutes();
      const nextId = sorted.length > 0 ? sorted[0][0] : routes.keys().next().value;
      switchRoute(nextId);
    } else {
      renderRouteTabs();
    }
    showToast(`Ruta "${route.title}" cerrada.`, "info");
  }
}

// Auto-save route draft silently
function autoSaveRouteDraft(route) {
  if (!route || !route.export_filename || !route.schools || route.schools.length === 0) return;
  const payload = {
    draft_id: route.export_filename,
    export_filename: route.export_filename,
    schools: route.schools,
    items: route.items,
    raw_matrix: route.raw_matrix
  };

  fetch("/api/save-draft", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  }).catch(() => {});
}

// Upload multiple files or single file
async function uploadFiles(fileList) {
  const allFiles = Array.from(fileList);
  if (allFiles.length === 0) return;

  const files = allFiles.filter(f => /\.(xlsx|xls|csv)$/i.test(f.name));
  if (files.length === 0) {
    showToast("Por favor selecciona archivos válidos de Excel (.xlsx, .xls) o CSV (.csv)", "warning");
    return;
  }

  showToast(`Analizando ${files.length} ruta(s)...`, "warning");
  let loadedCount = 0;
  let firstNewRouteId = null;

  for (const file of files) {
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/parse-template", {
        method: "POST",
        body: formData
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || `Error al procesar ${file.name}`);
      }

      const data = await res.json();
      const routeId = data.export_filename;

      const routeState = {
        id: routeId,
        title: getCleanRouteTitle(data.export_filename),
        original_filename: data.original_filename,
        export_filename: data.export_filename,
        schools: data.schools,
        items: data.items,
        raw_matrix: data.raw_matrix,
        active_school_id: 0,
        active_station: "all",
        view_mode: "school",
        filter_attention: false
      };

      routes.set(routeId, routeState);
      if (!firstNewRouteId) firstNewRouteId = routeId;
      loadedCount++;
    } catch (err) {
      showToast(`Error en ${file.name}: ${err.message}`, "error");
    }
  }

  if (loadedCount > 0) {
    uploadSection.style.display = "none";
    workspace.style.display = "grid";
    actionDock.style.display = "flex";

    if (!activeRouteId || !routes.has(activeRouteId)) {
      const sorted = getSortedRoutes();
      const targetId = sorted.length > 0 ? sorted[0][0] : firstNewRouteId;
      switchRoute(targetId);
    } else {
      renderRouteTabs();
    }
    showToast(`¡${loadedCount} ruta(s) cargada(s) con éxito!`, "success");
  }
}

// Render current view depending on mode
function renderCurrentView() {
  if (state.view_mode === "school") {
    renderSingleSchoolTable();
  } else {
    renderMatrixTable();
  }
  updateStationBadges();
  updateTabBadges();
}

// Category normalization helper
function getCategoryName(item) {
  const sub = (item.subgroup || item.group || "FRUVER").trim().toUpperCase();
  if (sub.includes("FRUTA")) return "Frutas";
  if (sub.includes("ALIÑO") || sub.includes("HORTALIZA")) return "Aliños y Hortalizas";
  if (sub.includes("TUBERCULO")) return "Tubérculos";
  if (sub.includes("VERDURA")) return "Verduras";
  return sub.charAt(0) + sub.slice(1).toLowerCase();
}

// Compute category weights and compensation balances for a given school
function getSchoolCategoryBalances(schoolId, stationKey = state.active_station, currentRoute = state) {
  const sId = String(schoolId);
  const fruverItems = currentRoute.items.filter(i => itemMatchesStation(i, stationKey) && (i.orders[sId] || 0) > 0);
  
  const categories = {};
  fruverItems.forEach(item => {
    const catName = getCategoryName(item);
    if (!categories[catName]) {
      categories[catName] = {
        name: catName,
        totalOrder: 0,
        totalPick: 0,
        itemsCount: 0,
        completedCount: 0,
        items: []
      };
    }
    const o = item.orders[sId] || 0;
    const p = item.picks[sId];
    categories[catName].totalOrder += o;
    categories[catName].itemsCount++;
    categories[catName].items.push(item);
    
    if (p !== null && p !== undefined) {
      categories[catName].completedCount++;
      // Si p es 0.01 (token de rubro faltante), aporta 0 al peso real de alimentos
      if (p > 0.01) {
        categories[catName].totalPick += p;
      }
    }
  });

  Object.values(categories).forEach(cat => {
    cat.isAllEntered = (cat.completedCount === cat.itemsCount);
    cat.pctFulfilled = cat.totalOrder > 0 ? (cat.totalPick / cat.totalOrder) * 100 : 100;
    cat.diffKg = cat.totalPick - cat.totalOrder;
    // Condición de categoría balanceada:
    // Requiere que el peso total cubra el 100% del pedido (tolerancia mínima de 0.05 kg por redondeo de balanza)
    const isWeightComplete = cat.totalPick >= (cat.totalOrder - 0.05);
    const maxBalancedPct = 100.0 + ANOMALY_THRESHOLDS.CAT_NET_EXCESS_PCT;
    cat.isBalanced = cat.isAllEntered && isWeightComplete && (cat.pctFulfilled <= maxBalancedPct);
    cat.hasDeficit = cat.isAllEntered && !isWeightComplete;
    cat.hasExcess = cat.isAllEntered && isWeightComplete && (cat.pctFulfilled > maxBalancedPct);
    cat.hasUncompensatedExcess = (cat.pctFulfilled > maxBalancedPct);
  });

  return categories;
}

// Determine if a specific item in a school requires attention or is incomplete
function getItemAttentionInfo(item, schoolId, currentRoute = state) {
  if (!item || !item.is_fruver) {
    return { requiresAttention: false, reasons: [], isMissing: false, isDeficit: false, isExcess: false };
  }

  const sId = String(schoolId);
  const orderVal = item.orders[sId] || 0;
  if (orderVal <= 0) {
    return { requiresAttention: false, reasons: [], isMissing: false, isDeficit: false, isExcess: false };
  }

  const pickVal = item.picks[sId];
  const reasons = [];
  let isMissing = false;
  let isDeficit = false;
  let isExcess = false;

  // 1. Incompleto: casilla vacía sin registrar
  if (pickVal === null || pickVal === undefined || isNaN(pickVal)) {
    isMissing = true;
    reasons.push("Casilla pendiente por registrar");
  } else {
    const balances = getSchoolCategoryBalances(schoolId, "all", currentRoute);
    const catName = getCategoryName(item);
    const cat = balances[catName];

    if (pickVal < (orderVal - 0.05)) {
      // 2. Registrado pero por debajo del pedido: solo requiere atención si la CATEGORÍA no está compensada!
      if (cat && cat.totalPick < (cat.totalOrder - 0.05)) {
        isDeficit = true;
        const missingKg = Math.abs(cat.diffKg);
        reasons.push(`Falta peso en ${cat.name} (-${fmt(missingKg)} kg no compensados)`);
      }
    } else {
      // 3. Exceso anómalo no compensado (error de digitación / bulto excesivo)
      const diff = pickVal - orderVal;
      const pct = (diff / orderVal) * 100;
      const isRelAnomaly = (pct > ANOMALY_THRESHOLDS.ITEM_REL_EXCESS_PCT) && (diff >= ANOMALY_THRESHOLDS.ITEM_MIN_ABS_EXCESS_KG);
      const isAbsAnomaly = (diff >= ANOMALY_THRESHOLDS.ITEM_MAX_ABS_CEILING_KG);

      if ((isRelAnomaly || isAbsAnomaly) && cat && cat.hasUncompensatedExcess) {
        isExcess = true;
        reasons.push(`Exceso no compensado en ${cat.name} (+${fmt(diff)} kg, +${pct.toFixed(0)}%)`);
      }
    }
  }

  const requiresAttention = isMissing || isDeficit || isExcess;

  return {
    requiresAttention,
    reasons,
    isMissing,
    isDeficit,
    isExcess,
    catName: getCategoryName(item),
    orderVal,
    pickVal
  };
}

// Calculate attention stats for a school in current route
function getSchoolAttentionStats(schoolId, stationKey = state.active_station, currentRoute = state) {
  const sId = String(schoolId);
  const items = currentRoute.items.filter(i => (stationKey === "all" || itemMatchesStation(i, stationKey)) && (i.orders[sId] || 0) > 0);
  let missingCount = 0;
  let deficitCount = 0;
  let excessCount = 0;
  const itemsList = [];

  items.forEach(item => {
    const info = getItemAttentionInfo(item, schoolId, currentRoute);
    if (info.requiresAttention) {
      if (info.isMissing) missingCount++;
      if (info.isDeficit) deficitCount++;
      if (info.isExcess) excessCount++;
      itemsList.push({ item, info });
    }
  });

  return { count: missingCount + deficitCount + excessCount, missingCount, deficitCount, excessCount, itemsList };
}

// Validate readiness of the active/selected route (strictly per-route)
function validateRouteReadiness(routeState = state) {
  if (!routeState || !routeState.schools || routeState.schools.length === 0) {
    return {
      isReady: false,
      totalIssues: 0,
      emptyPicksCount: 0,
      deficitItemsCount: 0,
      excessItemsCount: 0,
      schoolsWithIssues: []
    };
  }

  let totalEmpty = 0;
  let totalDeficits = 0;
  let totalExcess = 0;
  const schoolsWithIssues = [];

  routeState.schools.forEach(school => {
    const sId = String(school.id);
    const fruverItems = routeState.items.filter(i => i.is_fruver && (i.orders[sId] || 0) > 0);
    const emptySlots = [];
    const deficitSlots = [];
    const excessSlots = [];

    fruverItems.forEach(item => {
      const info = getItemAttentionInfo(item, school.id, routeState);
      if (info.isMissing) {
        emptySlots.push({
          itemName: item.name,
          category: info.catName,
          orderVal: item.orders[sId]
        });
      } else if (info.isDeficit) {
        deficitSlots.push({
          itemName: item.name,
          category: info.catName,
          orderVal: item.orders[sId],
          pickVal: item.picks[sId],
          reason: info.reasons[0] || "Déficit en categoría"
        });
      } else if (info.isExcess) {
        excessSlots.push({
          itemName: item.name,
          category: info.catName,
          orderVal: item.orders[sId],
          pickVal: item.picks[sId],
          reason: info.reasons[0] || "Exceso no compensado"
        });
      }
    });

    totalEmpty += emptySlots.length;
    totalDeficits += deficitSlots.length;
    totalExcess += excessSlots.length;

    if (emptySlots.length > 0 || deficitSlots.length > 0 || excessSlots.length > 0) {
      schoolsWithIssues.push({
        schoolId: school.id,
        schoolName: school.name,
        emptySlots,
        deficitSlots,
        excessSlots
      });
    }
  });

  const totalIssues = totalEmpty + totalDeficits + totalExcess;
  // Hard stop: Only blocked if there are empty picks / absolute zeros unaddressed
  const isReady = (totalEmpty === 0);

  return {
    isReady,
    totalIssues,
    emptyPicksCount: totalEmpty,
    deficitItemsCount: totalDeficits,
    excessItemsCount: totalExcess,
    schoolsWithIssues
  };
}

// Toggle Attention Filter
function toggleAttentionFilter(forcedValue) {
  if (forcedValue !== undefined) {
    state.filter_attention = Boolean(forcedValue);
  } else {
    state.filter_attention = !state.filter_attention;
  }
  updateAttentionFilterUI();
  renderCurrentView();
  updateStats();
}
window.toggleAttentionFilter = toggleAttentionFilter;

// Update UI elements for Attention Filter (Global Route Filter)
function updateAttentionFilterUI() {
  if (!btnToggleAttentionFilter || !attentionBadgeCount) return;

  const routeValidation = validateRouteReadiness(state);
  const routePendingCount = routeValidation.totalIssues;

  // The badge shows the global count of pending items for the entire active route
  attentionBadgeCount.textContent = routePendingCount;
  btnToggleAttentionFilter.classList.toggle("zero", routePendingCount === 0);
  const btnFilterIcon = btnToggleAttentionFilter.querySelector(".filter-icon");
  if (btnFilterIcon) {
    btnFilterIcon.textContent = routePendingCount === 0 ? "✓" : "⚠️";
  }

  if (routePendingCount === 0) {
    attentionBadgeCount.classList.add("zero");
    btnToggleAttentionFilter.title = "No hay rubros que requieran atención en esta ruta (100% completada)";
  } else {
    attentionBadgeCount.classList.remove("zero");
    btnToggleAttentionFilter.title = `${routePendingCount} rubro(s) requieren atención en esta ruta (clic para filtrar)`;
  }

  if (state.filter_attention) {
    btnToggleAttentionFilter.classList.add("active");
    btnToggleAttentionFilter.title = `Filtro de atención activo (${routePendingCount} pendientes). Clic para ver todos los rubros.`;

    if (filterActiveBanner) {
      filterActiveBanner.style.display = "flex";
      const bannerIcon = filterActiveBanner.querySelector(".filter-banner-icon");

      if (routePendingCount === 0) {
        filterActiveBanner.classList.add("all-clean");
        if (bannerIcon) bannerIcon.textContent = "✓";
        if (filterBannerScopeTitle) filterBannerScopeTitle.textContent = `Ruta: ${state.title} (100% Lista)`;
        if (filterBannerSubtitle) {
          filterBannerSubtitle.textContent = "¡Ruta al día! Todos los rubros están registrados y listos para enviar al ERP.";
        }
        if (filterBannerCount) {
          filterBannerCount.textContent = "0 pendientes ✓";
        }
      } else {
        filterActiveBanner.classList.remove("all-clean");
        if (bannerIcon) bannerIcon.textContent = "⚠️";
        if (filterBannerScopeTitle) filterBannerScopeTitle.textContent = `Ruta: ${state.title}`;
        if (filterBannerSubtitle) {
          if (state.view_mode === "matrix") {
            const matrixSchools = state.currentMatrixSchools || state.schools;
            filterBannerSubtitle.textContent = `Mostrando únicamente las ${matrixSchools.length} de ${state.schools.length} escuelas que tienen rubros pendientes en esta estación.`;
          } else {
            filterBannerSubtitle.textContent = "Mostrando rubros vacíos, faltantes de peso o con exceso anómalo no compensado.";
          }
        }
        if (filterBannerCount) {
          const details = [];
          if (routeValidation.emptyPicksCount > 0) details.push(`${routeValidation.emptyPicksCount} vacíos`);
          if (routeValidation.deficitItemsCount > 0) details.push(`${routeValidation.deficitItemsCount} con déficit`);
          if (routeValidation.excessItemsCount > 0) details.push(`${routeValidation.excessItemsCount} con exceso`);
          const detailStr = details.length > 0 ? ` (${details.join(", ")})` : "";
          const schoolScopeStr = (state.view_mode === "matrix" && state.currentMatrixSchools)
            ? ` · Mostrando ${state.currentMatrixSchools.length} de ${state.schools.length} escuelas`
            : "";
          filterBannerCount.textContent = `${routePendingCount} pendientes${detailStr}${schoolScopeStr}`;
        }
      }
    }
  } else {
    btnToggleAttentionFilter.classList.remove("active");

    if (filterActiveBanner) {
      filterActiveBanner.style.display = "none";
      filterActiveBanner.classList.remove("all-clean");
    }
  }
}

// Validate route and open send modal or validation warning
function handleOpenSendModal() {
  if (state.schools.length === 0) {
    showToast("No hay ninguna plantilla cargada.", "warning");
    return;
  }

  // Strictly per-route validation (only validates active route)
  const validation = validateRouteReadiness(state);

  // If there are issues (either hard blocking empty cells or soft warning deficits/excesses)
  if (validation.totalIssues > 0) {
    // 1. Activate attention filter so user immediately sees what is flagged
    toggleAttentionFilter(true);

    // 2. If current school has no issues, jump to first school with issues
    if (validation.schoolsWithIssues.length > 0) {
      const currentHasIssues = validation.schoolsWithIssues.some(s => s.schoolId === state.active_school_id);
      if (!currentHasIssues) {
        state.active_school_id = validation.schoolsWithIssues[0].schoolId;
        renderSchoolTabs();
        renderCurrentView();
      }
    }

    // 3. Show Route Validation Modal
    openRouteValidationModal(validation);

    if (validation.emptyPicksCount > 0) {
      showToast(`🛑 La ruta "${state.title}" tiene ${validation.emptyPicksCount} casillas vacías pendientes.`, "error");
    } else {
      showToast(`⚠️ La ruta "${state.title}" tiene observaciones de peso. Revisa y confirma el envío.`, "warning");
    }
    return;
  }

  // 100% Ready for this route! Open confirmation modal directly
  modalFilepath.textContent = state.export_filename;
  if (modalCntbReadyBox) modalCntbReadyBox.style.display = "flex";
  cntbModal.classList.add("active");
  checkCntbStatus(false);
}

function openRouteValidationModal(validation) {
  if (!routeValidationModal) return;

  if (valModalRouteName) valModalRouteName.textContent = state.title;
  if (valModalEmptyCount) valModalEmptyCount.textContent = validation.emptyPicksCount;
  if (valModalDeficitCount) {
    valModalDeficitCount.textContent = validation.deficitItemsCount;
    if (valModalDeficitCount.parentElement) {
      valModalDeficitCount.parentElement.style.display = "flex";
    }
  }
  if (valModalExcessCount) {
    valModalExcessCount.textContent = validation.excessItemsCount;
    if (valModalExcessCount.parentElement) {
      valModalExcessCount.parentElement.style.display = "flex";
    }
  }
  if (valModalSchoolsCount) valModalSchoolsCount.textContent = validation.schoolsWithIssues.length;

  const modalTitle = routeValidationModal.querySelector(".modal-title");
  if (modalTitle) {
    if (validation.emptyPicksCount > 0) {
      modalTitle.style.color = "#f87171";
      modalTitle.innerHTML = "<span>🛑</span> Ruta Incompleta: Casillas Vacías por Llenar";
    } else {
      modalTitle.style.color = "#fbbf24";
      modalTitle.innerHTML = "<span>⚠️</span> Advertencias de Despacho: Revisar antes de Exportar";
    }
  }

  if (valModalSchoolsList) {
    valModalSchoolsList.innerHTML = "";
    validation.schoolsWithIssues.forEach(s => {
      const card = document.createElement("div");
      card.className = "val-school-card";

      let detailsHtml = "";
      if (s.emptySlots && s.emptySlots.length > 0) {
        const names = s.emptySlots.slice(0, 3).map(it => it.itemName).join(", ");
        const extra = s.emptySlots.length > 3 ? ` +${s.emptySlots.length - 3} más` : "";
        detailsHtml += `<span class="val-detail-pill empty">${s.emptySlots.length} vacíos: ${names}${extra}</span>`;
      }
      if (s.deficitSlots && s.deficitSlots.length > 0) {
        s.deficitSlots.forEach(d => {
          detailsHtml += `<span class="val-detail-pill deficit">⚠️ ${d.itemName}: ${fmt(d.pickVal)} / ${fmt(d.orderVal)} kg (${d.reason})</span>`;
        });
      }
      if (s.excessSlots && s.excessSlots.length > 0) {
        s.excessSlots.forEach(ex => {
          detailsHtml += `<span class="val-detail-pill excess">⚠️ ${ex.itemName}: ${fmt(ex.pickVal)} / ${fmt(ex.orderVal)} kg (${ex.reason})</span>`;
        });
      }

      card.innerHTML = `
        <div class="val-school-header">
          <span class="val-school-name">
            <span>🏢</span> ${s.schoolName}
          </span>
          <button class="val-school-jump-btn" onclick="jumpToSchoolFromModal(${s.schoolId})">
            Ir a esta escuela ➔
          </button>
        </div>
        <div class="val-school-details">
          ${detailsHtml}
        </div>
      `;
      valModalSchoolsList.appendChild(card);
    });
  }

  if (btnValOverrideSend) {
    // Only permit override send if there are ZERO empty picks
    if (validation.emptyPicksCount === 0 && (validation.deficitItemsCount > 0 || validation.excessItemsCount > 0)) {
      btnValOverrideSend.style.display = "inline-block";
      btnValOverrideSend.textContent = "Confirmar y Continuar a Exportación ERP";
    } else {
      btnValOverrideSend.style.display = "none";
    }
  }

  routeValidationModal.classList.add("active");
}

window.jumpToSchool = function(schoolId) {
  state.active_school_id = schoolId;
  renderSchoolTabs();
  renderCurrentView();
  updateStats();
  updateAttentionFilterUI();
};

window.jumpToSchoolFromModal = function(schoolId) {
  if (routeValidationModal) routeValidationModal.classList.remove("active");
  window.jumpToSchool(schoolId);
  setTimeout(() => {
    const firstInput = document.querySelector("#single-table-container .input-picking:not(:disabled)");
    if (firstInput) {
      firstInput.focus();
      firstInput.select();
    }
  }, 100);
};

// Render dynamic category summary bar in Single School view
function renderCategorySummaryBar(schoolId) {
  if (!categorySummaryBar) return;
  if (state.view_mode !== "school") {
    categorySummaryBar.style.display = "none";
    return;
  }

  const categoryBalances = getSchoolCategoryBalances(schoolId);
  const catKeys = Object.keys(categoryBalances);

  if (catKeys.length === 0) {
    categorySummaryBar.style.display = "none";
    return;
  }

  categorySummaryBar.style.display = "flex";
  categorySummaryBar.innerHTML = "";

  catKeys.forEach(catName => {
    const cat = categoryBalances[catName];
    const card = document.createElement("div");
    
    const isWeightCovered = cat.totalPick >= (cat.totalOrder - 0.05);

    let statusClass = "missing";
    let badgeHtml = "";
    let weightClass = "empty";

    if (cat.totalPick === 0) {
      weightClass = "empty";
    } else if (isWeightCovered) {
      weightClass = (cat.pctFulfilled > (100.0 + ANOMALY_THRESHOLDS.CAT_NET_EXCESS_PCT)) ? "excess" : "covered";
    } else {
      weightClass = "deficit";
    }

    if (!cat.isAllEntered) {
      if (cat.completedCount > 0 && !isWeightCovered) {
        statusClass = "partial-deficit";
        badgeHtml = `<span class="cat-pill-badge warning">${cat.completedCount}/${cat.itemsCount} (-${fmt(Math.abs(cat.diffKg))}k)</span>`;
      } else if (cat.completedCount > 0 && isWeightCovered) {
        statusClass = "balanced";
        badgeHtml = `<span class="cat-pill-badge ok">✓ ${cat.completedCount}/${cat.itemsCount}</span>`;
      } else {
        statusClass = "missing";
        badgeHtml = `<span class="cat-pill-badge missing">${cat.completedCount}/${cat.itemsCount}</span>`;
      }
    } else if (cat.isBalanced) {
      statusClass = "balanced";
      badgeHtml = `<span class="cat-pill-badge ok">✓ ${cat.pctFulfilled.toFixed(0)}%</span>`;
    } else if (cat.hasDeficit) {
      statusClass = "deficit";
      badgeHtml = `<span class="cat-pill-badge alert">-${fmt(Math.abs(cat.diffKg))} kg ⚠️</span>`;
    } else {
      statusClass = "excess";
      badgeHtml = `<span class="cat-pill-badge warning">+${fmt(cat.diffKg)} kg ⚠️</span>`;
    }

    let icon = "📦";
    let shortName = cat.name;
    if (catName.includes("Fruta")) { icon = "🍎"; shortName = "Frutas"; }
    else if (catName.includes("Aliño") || catName.includes("Hortaliza")) { icon = "🌿"; shortName = "Aliños"; }
    else if (catName.includes("Tubérculo")) { icon = "🥔"; shortName = "Tubérculos"; }
    else if (catName.includes("Verdura")) { icon = "🥕"; shortName = "Verduras"; }

    card.className = `category-card ${statusClass}`;
    card.title = `${cat.name}: Pedido ${fmt(cat.totalOrder)} kg, Picking ${fmt(cat.totalPick)} kg (${cat.pctFulfilled.toFixed(1)}%). ${cat.completedCount}/${cat.itemsCount} rubros registrados.`;
    card.innerHTML = `
      <div class="category-card-name">
        <span>${icon}</span>
        <span>${shortName}:</span>
      </div>
      <div class="category-card-weight">
        <strong class="weight-current ${weightClass}">${fmt(cat.totalPick)}</strong>/${fmt(cat.totalOrder)} kg
      </div>
      ${badgeHtml}
    `;
    categorySummaryBar.appendChild(card);
  });
}

// Compute school completion status (checks empty picks and uncompensated category deficits)
function getSchoolStatus(schoolId) {
  const sId = String(schoolId);
  const fruverItems = state.items.filter(i => itemMatchesStation(i, state.active_station) && (i.orders[sId] || 0) > 0);

  if (fruverItems.length === 0) {
    return { state: "empty", label: "Sin pedido", countText: "0/0", warnings: [], tooltip: "Sin pedidos en esta estación" };
  }

  let totalCompleted = 0;
  fruverItems.forEach(item => {
    const p = item.picks[sId];
    if (p !== null && p !== undefined && !isNaN(p)) totalCompleted++;
  });

  const countText = `${totalCompleted}/${fruverItems.length}`;

  // 1. Incompleto si aún faltan rubros por registrar (casillas vacías)
  if (totalCompleted < fruverItems.length) {
    return {
      state: "incomplete",
      label: countText,
      countText,
      warnings: [],
      tooltip: `${totalCompleted} de ${fruverItems.length} rubros ingresados`
    };
  }

  // 2. Si todos los rubros están llenados, comprobar si hay déficit de peso no compensado en alguna categoría
  const categoryBalances = getSchoolCategoryBalances(schoolId, state.active_station, state);
  const deficitCats = Object.values(categoryBalances).filter(c => c.hasDeficit);

  if (deficitCats.length > 0) {
    const firstCat = deficitCats[0];
    const missingKg = Math.abs(firstCat.diffKg);
    return {
      state: "warning",
      label: "⚠️",
      countText,
      warnings: deficitCats.map(c => `${c.name}: Falta peso (-${fmt(Math.abs(c.diffKg))} kg)`),
      tooltip: deficitCats.map(c => `⚠️ ${c.name}: Falta peso (-${fmt(Math.abs(c.diffKg))} kg, ${c.pctFulfilled.toFixed(1)}% cubierto)`).join("\n")
    };
  }

  // 3. Comprobar si hay excesos anómalos no compensados en alguna categoría
  const excessCats = Object.values(categoryBalances).filter(c => c.hasUncompensatedExcess);
  if (excessCats.length > 0) {
    const attnStats = getSchoolAttentionStats(schoolId, state.active_station, state);
    if (attnStats.excessCount > 0) {
      return {
        state: "warning",
        label: "⚠️",
        countText,
        warnings: excessCats.map(c => `${c.name}: Exceso no compensado (+${fmt(c.diffKg)} kg)`),
        tooltip: excessCats.map(c => `⚠️ ${c.name}: Exceso no compensado (+${fmt(c.diffKg)} kg, ${c.pctFulfilled.toFixed(1)}%)`).join("\n")
      };
    }
  }

  // 4. Todas las categorías cubren su pedido (o están compensadas): ¡Completo!
  return {
    state: "complete",
    label: "✓",
    countText,
    warnings: [],
    tooltip: "Todos los rubros registrados y las categorías cubren el pedido."
  };
}

// Render school navigation tabs with Visual Cues
function renderSchoolTabs() {
  schoolsBar.innerHTML = "";
  state.schools.forEach((school) => {
    const status = getSchoolStatus(school.id);
    const tab = document.createElement("button");
    const activeClass = school.id === state.active_school_id ? "active" : "";
    const statusClass = status.state === "complete" ? "status-complete" : status.state === "warning" ? "status-warning" : "";

    tab.className = `school-tab ${activeClass} ${statusClass}`;
    tab.dataset.schoolId = school.id;
    tab.title = status.tooltip;
    tab.innerHTML = `
      <span>${school.name}</span>
      <span class="school-status-pill ${status.state}" id="tab-badge-${school.id}">${status.label}</span>
    `;
    tab.addEventListener("click", () => {
      state.active_school_id = school.id;
      renderSchoolTabs();
      renderCurrentView();
      updateStats();
      updateAttentionFilterUI();
    });
    schoolsBar.appendChild(tab);
  });
}

function getSchoolProgressText(schoolId) {
  const status = getSchoolStatus(schoolId);
  return status.label;
}

// Navigate schools
function navigateSchool(delta) {
  if (state.schools.length === 0) return;
  const currentIdx = state.schools.findIndex(s => s.id === state.active_school_id);
  let nextIdx = currentIdx + delta;
  if (nextIdx < 0) nextIdx = state.schools.length - 1;
  if (nextIdx >= state.schools.length) nextIdx = 0;
  state.active_school_id = state.schools[nextIdx].id;
  renderSchoolTabs();
  renderCurrentView();
  updateStats();
  updateAttentionFilterUI();

  setTimeout(() => {
    const firstInput = document.querySelector("#single-table-container .input-picking:not(:disabled)");
    if (firstInput) {
      firstInput.focus();
      firstInput.select();
    }
  }, 50);
}

// Format numbers
function fmt(val) {
  if (val === null || val === undefined || isNaN(val)) return "-";
  return val.toFixed(2).replace(".", ",");
}

function parseInputFloat(valStr) {
  if (!valStr) return null;
  const clean = valStr.trim().replace(/\s/g, "").replace(",", ".");
  const num = parseFloat(clean);
  if (isNaN(num)) return null;
  // El ERP destino no admite 0 absoluto: convertir automáticamente a token 0.01
  if (num === 0) return 0.01;
  return num;
}

// Update all diff badges in current single school view according to live category balances
function updateSingleTableDiffBadges() {
  const currentSchool = state.schools.find(s => s.id === state.active_school_id);
  if (!currentSchool) return;
  const sId = String(currentSchool.id);
  const balances = getSchoolCategoryBalances(currentSchool.id);

  const filteredItems = state.items.filter(item => {
    if (state.active_station === "all") return true;
    return itemMatchesStation(item, state.active_station);
  });

  filteredItems.forEach((item, fIdx) => {
    const diffCol = document.getElementById(`single-diff-col-${fIdx}`);
    if (diffCol) {
      const orderVal = item.orders[sId] || 0;
      const pickVal = item.picks[sId];
      const catName = getCategoryName(item);
      const cat = balances[catName];
      const isCatBalanced = cat ? cat.isBalanced : false;
      const isCatExcessAnomalous = cat ? Boolean(cat.hasUncompensatedExcess) : false;
      diffCol.innerHTML = renderDiffBadge(orderVal, pickVal, item.is_fruver, isCatBalanced, isCatExcessAnomalous);
    }
    const inputEl = document.getElementById(`single-input-${fIdx}`);
    if (inputEl) {
      const tr = inputEl.closest("tr");
      if (tr) {
        const attn = getItemAttentionInfo(item, currentSchool.id);
        const hasEnteredAnomaly = !attn.isMissing && attn.requiresAttention;
        const isAttention = state.filter_attention ? attn.requiresAttention : hasEnteredAnomaly;
        tr.classList.toggle("row-attention-highlight", isAttention);
        inputEl.classList.toggle("attention", isAttention);
        if (isAttention && attn.reasons.length > 0) {
          inputEl.title = attn.reasons.join(" | ");
        } else {
          inputEl.title = "";
        }
      }
    }
  });
}

// Render Single School Table (Modo por Escuela)
function renderSingleSchoolTable() {
  const currentSchool = state.schools.find(s => s.id === state.active_school_id);
  if (!currentSchool) return;

  if (activeSchoolName) {
    activeSchoolName.textContent = currentSchool.name;
    activeSchoolName.title = `${currentSchool.name} - Estación: ${state.active_station === "all" ? "Todas" : STATIONS[state.active_station].name}`;
  }
  const sId = String(currentSchool.id);

  const balances = getSchoolCategoryBalances(currentSchool.id);
  renderCategorySummaryBar(currentSchool.id);

  tableBody.innerHTML = "";

  const filteredItems = state.items.filter(item => {
    if (state.active_station !== "all" && !itemMatchesStation(item, state.active_station)) return false;
    if (state.filter_attention) {
      const attn = getItemAttentionInfo(item, state.active_school_id);
      return attn.requiresAttention;
    }
    return true;
  });

  if (state.filter_attention && filteredItems.length === 0) {
    const routeValidation = validateRouteReadiness(state);
    const otherSchoolsWithIssues = routeValidation.schoolsWithIssues.filter(s => s.schoolId !== state.active_school_id);

    let otherSchoolsHtml = "";
    if (otherSchoolsWithIssues.length > 0) {
      otherSchoolsHtml = `
        <div style="margin-top: 1rem; width: 100%; max-width: 500px; background: rgba(0,0,0,0.25); border: 1px solid var(--border-color); border-radius: var(--radius-md); padding: 0.85rem 1rem;">
          <div style="font-size: 0.82rem; font-weight: 700; color: #fbbf24; margin-bottom: 0.65rem; text-transform: uppercase; letter-spacing: 0.04em;">
            Escuelas con pendientes en esta ruta (${otherSchoolsWithIssues.length}):
          </div>
          <div style="display: flex; flex-wrap: wrap; gap: 0.5rem; justify-content: center;">
            ${otherSchoolsWithIssues.map(s => {
              const pendingCount = (s.emptySlots ? s.emptySlots.length : 0) + (s.deficitSlots ? s.deficitSlots.length : 0) + (s.excessSlots ? s.excessSlots.length : 0);
              return `
                <button class="btn btn-secondary" onclick="jumpToSchool(${s.schoolId})" style="padding: 0.35rem 0.75rem; font-size: 0.78rem; border-color: rgba(245, 158, 11, 0.4); color: #fbbf24;">
                  📍 ${s.schoolName} (${pendingCount} pendientes)
                </button>
              `;
            }).join("")}
          </div>
        </div>
      `;
    } else {
      otherSchoolsHtml = `
        <div style="margin-top: 1rem; padding: 0.75rem 1.25rem; border-radius: var(--radius-md); background: rgba(16, 185, 129, 0.15); border: 1px solid rgba(16, 185, 129, 0.4); color: #34d399; font-weight: 700; font-size: 0.9rem;">
          ✓ ¡Toda la ruta está 100% completada y lista para enviar al ERP!
        </div>
      `;
    }

    tableBody.innerHTML = `
      <tr>
        <td colspan="7" style="text-align: center; padding: 3.5rem 1rem;">
          <div style="display: flex; flex-direction: column; align-items: center; gap: 0.65rem;">
            <div style="font-size: 2.5rem;">🎉</div>
            <div style="font-size: 1.15rem; font-weight: 700; color: #34d399;">
              ¡Sin pendientes en ${currentSchool.name}!
            </div>
            <div style="font-size: 0.88rem; color: var(--text-muted); max-width: 480px; line-height: 1.45;">
              Todos los rubros de esta escuela están registrados.
            </div>
            ${otherSchoolsHtml}
            <div style="margin-top: 1rem; display: flex; gap: 0.75rem;">
              <button class="btn btn-secondary" onclick="toggleAttentionFilter(false)">
                ✕ Quitar filtro y ver todos los rubros
              </button>
            </div>
          </div>
        </td>
      </tr>
    `;
    return;
  }

  filteredItems.forEach((item, filteredIndex) => {
    const tr = document.createElement("tr");
    const orderVal = item.orders[sId] || 0;
    const pickVal = item.picks[sId];

    if (!item.is_fruver) {
      tr.classList.add("row-non-fruver");
    } else if (orderVal === 0) {
      tr.classList.add("row-empty-order");
    }

    const attn = getItemAttentionInfo(item, currentSchool.id);
    const hasEnteredAnomaly = !attn.isMissing && attn.requiresAttention;
    const isAttention = state.filter_attention ? attn.requiresAttention : hasEnteredAnomaly;

    if (isAttention) {
      tr.classList.add("row-attention-highlight");
    }

    const catClass = item.is_fruver ? "fruver" : "secos";
    const catName = getCategoryName(item);
    const cat = balances[catName];
    const isCatBalanced = cat ? cat.isBalanced : false;
    const isCatExcessAnomalous = cat ? Boolean(cat.hasUncompensatedExcess) : false;
    const attentionTitle = (isAttention && attn.reasons.length > 0) ? ` title="${attn.reasons.join(' | ')}"` : "";

    tr.innerHTML = `
      <td style="color: var(--text-dim);">${item.index}</td>
      <td>
        <span class="category-tag ${catClass}">${item.subgroup || item.group || "RUBRO"}</span>
      </td>
      <td>
        <div class="item-name">${item.name}</div>
      </td>
      <td style="text-align: right;">
        <span class="qty-ordered">${orderVal > 0 ? fmt(orderVal) : "<span style='color:var(--text-dim);'>0,00</span>"}</span>
      </td>
      <td style="text-align: right;">
        <input type="text"
               class="input-picking single-view-input${isAttention ? " attention" : ""}"
               id="single-input-${filteredIndex}"
               data-filtered-index="${filteredIndex}"
               data-row-idx="${item.row_idx}"
               value="${pickVal !== null && pickVal !== undefined ? fmt(pickVal) : ""}"
               placeholder="${item.is_fruver && orderVal > 0 ? "0,00" : "-"}"
               ${!item.is_fruver || orderVal === 0 ? "disabled" : ""}
               autocomplete="off"${attentionTitle} />
      </td>
      <td style="text-align: center;" id="single-diff-col-${filteredIndex}">
        ${renderDiffBadge(orderVal, pickVal, item.is_fruver, isCatBalanced, isCatExcessAnomalous)}
      </td>
      <td style="text-align: center;">
        ${item.is_fruver && orderVal > 0 ? `
          <div style="display: flex; gap: 0.25rem; justify-content: center;">
            <button class="btn btn-secondary" style="padding: 0.2rem 0.45rem; font-size: 0.72rem;" onclick="copyOrderToPickSingle(${item.row_idx})" title="Copiar cantidad exacta del pedido">
              = Pedido
            </button>
            <button class="btn btn-secondary" style="padding: 0.2rem 0.45rem; font-size: 0.72rem; color: #fbbf24; border-color: rgba(245, 158, 11, 0.4);" onclick="setZeroTokenSingle(${item.row_idx})" title="Marcar faltante con token 0,01 (el ERP no admite 0)">
              = 0,01
            </button>
          </div>
        ` : ""}
      </td>
    `;

    tableBody.appendChild(tr);

    // Event listener for inputs
    const inputEl = tr.querySelector(".single-view-input");
    if (inputEl && !inputEl.disabled) {
      inputEl.addEventListener("input", (e) => {
        const val = parseInputFloat(e.target.value);
        item.picks[sId] = val;
        updateStats();
        updateTabBadges();
        updateStationBadges();
        renderCategorySummaryBar(currentSchool.id);
        updateSingleTableDiffBadges();
        updateAttentionFilterUI();
      });

      inputEl.addEventListener("blur", (e) => {
        const val = parseInputFloat(e.target.value);
        if (val === 0.01) {
          e.target.value = "0,01";
          showToast("El ERP no admite 0: registrado como 0,01 (token de rubro faltante)", "warning");
        } else if (val !== null) {
          e.target.value = fmt(val);
        }
        updateSingleTableDiffBadges();
      });

      inputEl.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === "ArrowDown") {
          e.preventDefault();
          focusNextSingleInput(filteredIndex, 1, filteredItems.length);
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          focusNextSingleInput(filteredIndex, -1, filteredItems.length);
        }
      });
    }
  });
}

// Auto-advance across schools when Enter is pressed at the end of the station
function focusNextSingleInput(currentIndex, direction, totalFiltered) {
  let targetIdx = currentIndex + direction;

  // If going down beyond the last item of the station: AUTO-NEXT SCHOOL!
  if (targetIdx >= totalFiltered) {
    navigateSchool(1);
    return;
  }

  while (targetIdx >= 0 && targetIdx < totalFiltered) {
    const targetInput = document.getElementById(`single-input-${targetIdx}`);
    if (targetInput && !targetInput.disabled) {
      targetInput.focus();
      targetInput.select();
      return;
    }
    targetIdx += direction;
  }
}

// Quick action single view
window.copyOrderToPickSingle = function(rowIdx) {
  const item = state.items.find(i => i.row_idx === rowIdx);
  if (!item) return;
  const sId = String(state.active_school_id);
  const orderVal = item.orders[sId] || 0;
  item.picks[sId] = orderVal;

  renderSingleSchoolTable();
  updateStats();
  updateTabBadges();
  updateStationBadges();
  updateAttentionFilterUI();
};

window.setZeroTokenSingle = function(rowIdx) {
  const item = state.items.find(i => i.row_idx === rowIdx);
  if (!item) return;
  const sId = String(state.active_school_id);
  item.picks[sId] = 0.01;

  renderSingleSchoolTable();
  updateStats();
  updateTabBadges();
  updateStationBadges();
  updateAttentionFilterUI();
  showToast(`${item.name} registrado con token 0,01 (Faltante)`, "warning");
};

// Check if a specific school has any pending issues/anomalies in the target station
function schoolHasStationAnomalies(schoolId, stationKey = state.active_station, currentRoute = state) {
  return currentRoute.items.some(item => {
    if (!item.is_fruver) return false;
    if (stationKey !== "all" && !itemMatchesStation(item, stationKey)) return false;
    const o = item.orders[String(schoolId)] || 0;
    if (o <= 0) return false;
    const attn = getItemAttentionInfo(item, schoolId, currentRoute);
    return attn.requiresAttention;
  });
}

// Render Matrix Table (Modo Matriz de Estación)
function renderMatrixTable() {
  const stationTitle = state.active_station === "all" ? "Todo" : STATIONS[state.active_station].name;
  if (activeSchoolName) {
    activeSchoolName.textContent = `Matriz: ${stationTitle}`;
  }

  // Filtrar escuelas: en modo atención solo mostrar las escuelas con anomalías en la estación activa
  let matrixSchools = state.schools;
  if (state.filter_attention) {
    matrixSchools = state.schools.filter(school => schoolHasStationAnomalies(school.id, state.active_station));
  }
  state.currentMatrixSchools = matrixSchools;

  // Filtrar rubros en modo atención: solo los que requieran atención en al menos una de las escuelas visibles
  const filteredItems = state.items.filter(item => {
    if (state.active_station === "all" ? !item.is_fruver : !itemMatchesStation(item, state.active_station)) return false;
    if (state.filter_attention) {
      return matrixSchools.some(sch => {
        const o = item.orders[String(sch.id)] || 0;
        if (o <= 0) return false;
        return getItemAttentionInfo(item, sch.id, state).requiresAttention;
      });
    }
    return true;
  });

  state.currentMatrixItems = filteredItems;

  // Si no hay pendientes en modo atención (o ninguna escuela tiene anomalías):
  if (state.filter_attention && (matrixSchools.length === 0 || filteredItems.length === 0)) {
    matrixHead.innerHTML = "";
    matrixBody.innerHTML = `
      <tr>
        <td colspan="3" style="text-align: center; padding: 3.5rem 1rem;">
          <div style="display: flex; flex-direction: column; align-items: center; gap: 0.65rem;">
            <div style="font-size: 2.5rem;">🎉</div>
            <div style="font-size: 1.15rem; font-weight: 700; color: #34d399;">
              ¡Sin pendientes en la matriz para esta estación!
            </div>
            <div style="font-size: 0.88rem; color: var(--text-muted); max-width: 480px; line-height: 1.45;">
              Todos los rubros de todas las escuelas en esta estación están completados y balanceados.
            </div>
            <div style="margin-top: 1rem;">
              <button class="btn btn-secondary" onclick="toggleAttentionFilter(false)">
                ✕ Quitar filtro y ver matriz completa
              </button>
            </div>
          </div>
        </td>
      </tr>
    `;
    return;
  }

  // Build Head
  let headHtml = `
    <tr>
      <th rowspan="2" class="matrix-col-num">#</th>
      <th rowspan="2" class="matrix-col-cat">Categoría</th>
      <th rowspan="2" class="matrix-col-item">Artículo / Rubro</th>
  `;

  matrixSchools.forEach(school => {
    const status = getSchoolStatus(school.id);
    const statusClass = status.state === "complete" ? "status-complete" : status.state === "warning" ? "status-warning" : "";
    headHtml += `
      <th colspan="2" class="school-group-th ${statusClass}" id="matrix-th-school-${school.id}" title="${status.tooltip}">
        <div style="font-weight: 700; max-height: 42px; overflow: hidden; line-height: 1.25; margin-bottom: 2px;">
          ${school.name}
        </div>
        <div class="school-status-pill ${status.state}">
          ${status.label}
        </div>
      </th>
    `;
  });
  headHtml += `</tr><tr>`;

  matrixSchools.forEach(() => {
    headHtml += `
      <th class="matrix-col-order matrix-subth-order">Pedido</th>
      <th class="matrix-col-pick matrix-subth-pick">Picking Real</th>
    `;
  });
  headHtml += `</tr>`;
  matrixHead.innerHTML = headHtml;

  // Build Body
  matrixBody.innerHTML = "";

  filteredItems.forEach((item, rIdx) => {
    const tr = document.createElement("tr");

    let rowHtml = `
      <td class="matrix-col-num" style="color: var(--text-dim);">${item.index}</td>
      <td class="matrix-col-cat">
        <span class="category-tag fruver">${item.subgroup || item.group || "FRUVER"}</span>
      </td>
      <td class="matrix-col-item">
        <div class="item-name">${item.name}</div>
      </td>
    `;

    matrixSchools.forEach((school, cIdx) => {
      const sId = String(school.id);
      const orderVal = item.orders[sId] || 0;
      const pickVal = item.picks[sId];

      const attn = getItemAttentionInfo(item, school.id);
      const hasEnteredAnomaly = !attn.isMissing && attn.requiresAttention;
      const isAttention = state.filter_attention ? attn.requiresAttention : hasEnteredAnomaly;
      const tdClass = isAttention ? "matrix-col-pick matrix-cell-attention" : "matrix-col-pick";
      const inputClass = isAttention ? "input-picking input-matrix attention" : "input-picking input-matrix";
      const attentionTitle = (isAttention && attn.reasons.length > 0) ? ` title="${attn.reasons.join(' | ')}"` : "";

      rowHtml += `
        <td class="matrix-col-order">
          ${orderVal > 0 ? fmt(orderVal) : "<span style='color:var(--text-dim);'>-</span>"}
        </td>
        <td class="${tdClass}"${attentionTitle}>
          <input type="text"
                 class="${inputClass}"
                 id="matrix-input-${rIdx}-${cIdx}"
                 data-row="${rIdx}"
                 data-col="${cIdx}"
                 value="${pickVal !== null && pickVal !== undefined ? fmt(pickVal) : ""}"
                 placeholder="${orderVal > 0 ? "0,00" : "-"}"
                 ${orderVal === 0 ? "disabled" : ""}
                 autocomplete="off" />
        </td>
      `;
    });

    tr.innerHTML = rowHtml;
    matrixBody.appendChild(tr);

    // Event listeners for matrix inputs
    matrixSchools.forEach((school, cIdx) => {
      const sId = String(school.id);
      const orderVal = item.orders[sId] || 0;
      const inputEl = tr.querySelector(`#matrix-input-${rIdx}-${cIdx}`);
      if (inputEl && !inputEl.disabled) {
        inputEl.addEventListener("input", (e) => {
          const val = parseInputFloat(e.target.value);
          item.picks[sId] = val;
          updateStats();
          updateTabBadges();
          updateStationBadges();
          updateAttentionFilterUI();
          updateMatrixTableAttention(cIdx);
        });

        inputEl.addEventListener("blur", (e) => {
          const val = parseInputFloat(e.target.value);
          if (val === 0.01) {
            e.target.value = "0,01";
            showToast("El ERP no admite 0: registrado como 0,01", "warning");
          } else if (val !== null) {
            e.target.value = fmt(val);
          }
          updateMatrixTableAttention(cIdx);
        });

        inputEl.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === "ArrowDown") {
            e.preventDefault();
            focusMatrixCell(rIdx + 1, cIdx, filteredItems.length, matrixSchools.length);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            focusMatrixCell(rIdx - 1, cIdx, filteredItems.length, matrixSchools.length);
          } else if (e.key === "ArrowRight") {
            e.preventDefault();
            focusMatrixCell(rIdx, cIdx + 1, filteredItems.length, matrixSchools.length);
          } else if (e.key === "ArrowLeft") {
            e.preventDefault();
            focusMatrixCell(rIdx, cIdx - 1, filteredItems.length, matrixSchools.length);
          }
        });
      }
    });
  });
}

// Update attention classes and titles for cells in Matrix Table dynamically
function updateMatrixTableAttention(targetCIdx = null) {
  if (state.view_mode !== "matrix") return;
  const items = state.currentMatrixItems || [];
  const schools = state.currentMatrixSchools || state.schools || [];
  if (items.length === 0 || schools.length === 0) return;

  const colsToUpdate = targetCIdx !== null ? [targetCIdx] : schools.map((_, i) => i);

  colsToUpdate.forEach(cIdx => {
    const school = schools[cIdx];
    if (!school) return;

    // Actualizar el header de la escuela en la matriz en vivo
    const matrixTh = document.getElementById(`matrix-th-school-${school.id}`);
    if (matrixTh) {
      const status = getSchoolStatus(school.id);
      matrixTh.classList.remove("status-complete", "status-warning");
      if (status.state === "complete") matrixTh.classList.add("status-complete");
      else if (status.state === "warning") matrixTh.classList.add("status-warning");
      matrixTh.title = status.tooltip;
      const pill = matrixTh.querySelector(".school-status-pill");
      if (pill) {
        pill.className = `school-status-pill ${status.state}`;
        pill.textContent = status.label;
      }
    }

    items.forEach((item, rIdx) => {
      const inputEl = document.getElementById(`matrix-input-${rIdx}-${cIdx}`);
      if (!inputEl) return;
      const td = inputEl.closest("td");
      const attn = getItemAttentionInfo(item, school.id);
      const hasEnteredAnomaly = !attn.isMissing && attn.requiresAttention;
      const isAttention = state.filter_attention ? attn.requiresAttention : hasEnteredAnomaly;

      if (isAttention) {
        inputEl.classList.add("attention");
        if (td) {
          td.classList.add("matrix-cell-attention");
          td.title = attn.reasons.join(" | ");
        }
      } else {
        inputEl.classList.remove("attention");
        if (td) {
          td.classList.remove("matrix-cell-attention");
          td.title = "";
        }
      }
    });
  });
}

function focusMatrixCell(r, c, totalR, totalC) {
  if (r < 0 || r >= totalR || c < 0 || c >= totalC) return;
  const target = document.getElementById(`matrix-input-${r}-${c}`);
  if (target && !target.disabled) {
    target.focus();
    target.select();
  }
}

// Render difference pill (considers category compensation and nominal 0.01 token)
function renderDiffBadge(orderVal, pickVal, isFruver, isCategoryBalanced = false, isCategoryExcessAnomalous = false) {
  if (!isFruver || orderVal === 0) {
    return `<span class="diff-badge missing">-</span>`;
  }
  if (pickVal === null || pickVal === undefined) {
    return `<span class="diff-badge missing">Falta</span>`;
  }
  
  // Nominal zero token (0.01) - El ERP destino no admite 0 absoluto
  if (pickVal <= 0.01 && orderVal > 0) {
    if (isCategoryBalanced) {
      return `<span class="diff-badge compensated" title="Item con token 0,01 pero compensado por otros rubros de su categoría">0,01 (Sustituido)</span>`;
    } else {
      return `<span class="diff-badge alert" title="El ERP no admite 0: registrado 0,01 (Faltante sin compensar)">0,01 (Faltante)</span>`;
    }
  }

  const diff = pickVal - orderVal;
  const pct = (diff / orderVal) * 100;
  const sign = diff >= 0 ? "+" : "";

  // 1. Si iguala o supera el pedido (o tolerancia mínima de balanza -0.05 kg)
  if (diff >= -0.05) {
    const isRelAnomaly = (pct > ANOMALY_THRESHOLDS.ITEM_REL_EXCESS_PCT) && (diff >= ANOMALY_THRESHOLDS.ITEM_MIN_ABS_EXCESS_KG);
    const isAbsAnomaly = (diff >= ANOMALY_THRESHOLDS.ITEM_MAX_ABS_CEILING_KG);

    if ((isRelAnomaly || isAbsAnomaly) && isCategoryExcessAnomalous) {
      return `<span class="diff-badge anomaly" title="Exceso anómalo no compensado de ${sign}${fmt(diff)} kg (${sign}${pct.toFixed(1)}%) en categoría">${sign}${pct.toFixed(1)}% (Exceso) ⚠️</span>`;
    } else if (pct > 20 && isCategoryBalanced) {
      return `<span class="diff-badge compensated" title="Exceso compensado por otros rubros de su categoría">${sign}${pct.toFixed(1)}% (Compensado)</span>`;
    } else if (pct > 20) {
      return `<span class="diff-badge warning" title="Exceso de ${sign}${fmt(diff)} kg">${sign}${pct.toFixed(1)}% (Exceso)</span>`;
    } else {
      return `<span class="diff-badge ok">${sign}${pct.toFixed(1)}%</span>`;
    }
  }

  // 2. Si tiene déficit (diff < -0.05 kg) pero la categoría entera está balanceada por compensación:
  if (isCategoryBalanced) {
    return `<span class="diff-badge compensated" title="Diferencia compensada por otros rubros de la misma categoría (${sign}${pct.toFixed(1)}%)">${sign}${pct.toFixed(0)}% (Compensado)</span>`;
  }

  // 3. Déficit sin compensar: NUNCA en verde!
  if (Math.abs(pct) <= 15) {
    return `<span class="diff-badge warning" title="Faltante de ${fmt(Math.abs(diff))} kg">${sign}${pct.toFixed(1)}%</span>`;
  } else {
    return `<span class="diff-badge alert" title="Faltante severo de ${fmt(Math.abs(diff))} kg">${sign}${pct.toFixed(1)}% ⚠️</span>`;
  }
}

// Update statistics
function updateStats() {
  let totalOrder = 0;
  let totalPick = 0;
  let satisfiedCount = 0;
  let totalFruverCount = 0;

  const filteredItems = state.items.filter(i => (state.active_station === "all" ? i.is_fruver : itemMatchesStation(i, state.active_station)));

  if (state.view_mode === "school") {
    const sId = String(state.active_school_id);
    filteredItems.forEach(item => {
      const o = item.orders[sId] || 0;
      const p = item.picks[sId];
      if (o > 0) {
        totalFruverCount++;
        totalOrder += o;
        if (p !== null && p !== undefined && p > 0.01) {
          totalPick += p;
        }
        const attn = getItemAttentionInfo(item, state.active_school_id, state);
        if (!attn.requiresAttention) {
          satisfiedCount++;
        }
      }
    });
  } else {
    // In Matrix mode: calculate across all schools
    filteredItems.forEach(item => {
      state.schools.forEach(school => {
        const sId = String(school.id);
        const o = item.orders[sId] || 0;
        const p = item.picks[sId];
        if (o > 0) {
          totalFruverCount++;
          totalOrder += o;
          if (p !== null && p !== undefined && p > 0.01) {
            totalPick += p;
          }
          const attn = getItemAttentionInfo(item, school.id, state);
          if (!attn.requiresAttention) {
            satisfiedCount++;
          }
        }
      });
    });
  }

  statProgress.textContent = `${satisfiedCount} / ${totalFruverCount}`;
  statOrderWeight.textContent = `${fmt(totalOrder)} kg`;
  statPickWeight.textContent = `${fmt(totalPick)} kg`;

  if (statPickWeight) {
    if (totalPick === 0) {
      statPickWeight.style.color = "var(--text-muted)";
    } else if (totalPick >= (totalOrder - 0.05)) {
      statPickWeight.style.color = (totalPick > totalOrder * 1.20) ? "#f59e0b" : "#34d399";
    } else {
      statPickWeight.style.color = "#fbbf24";
    }
  }
  updateActiveRouteBadge();
}

function updateTabBadges() {
  state.schools.forEach(school => {
    const status = getSchoolStatus(school.id);
    const badge = document.getElementById(`tab-badge-${school.id}`);
    const tab = document.querySelector(`.school-tab[data-school-id="${school.id}"]`);
    if (badge) {
      badge.className = `school-status-pill ${status.state}`;
      badge.textContent = status.label;
    }
    if (tab) {
      tab.classList.remove("status-complete", "status-warning");
      if (status.state === "complete") tab.classList.add("status-complete");
      else if (status.state === "warning") tab.classList.add("status-warning");
      tab.title = status.tooltip;
    }

    const matrixTh = document.getElementById(`matrix-th-school-${school.id}`);
    if (matrixTh) {
      matrixTh.classList.remove("status-complete", "status-warning");
      if (status.state === "complete") matrixTh.classList.add("status-complete");
      else if (status.state === "warning") matrixTh.classList.add("status-warning");
      matrixTh.title = status.tooltip;
      const pill = matrixTh.querySelector(".school-status-pill");
      if (pill) {
        pill.className = `school-status-pill ${status.state}`;
        pill.textContent = status.label;
      }
    }
  });
  updateAttentionFilterUI();
}

function updateStationBadges() {
  // Calculate percentage completed for each station (only counts items without attention issues)
  ["all", "1", "2", "3"].forEach(stKey => {
    const badgeId = stKey === "all" ? "badge-all" : `badge-st${stKey}`;
    const badgeEl = document.getElementById(badgeId);
    if (!badgeEl) return;

    let itemsForSt = state.items.filter(i => (stKey === "all" ? i.is_fruver : itemMatchesStation(i, stKey)));
    let requiredSlots = 0;
    let satisfiedSlots = 0;
    let issuesCount = 0;

    itemsForSt.forEach(item => {
      state.schools.forEach(school => {
        const sId = String(school.id);
        const o = item.orders[sId] || 0;
        if (o > 0) {
          requiredSlots++;
          const attn = getItemAttentionInfo(item, school.id, state);
          if (attn.requiresAttention) {
            issuesCount++;
          } else {
            satisfiedSlots++;
          }
        }
      });
    });

    let pct = requiredSlots > 0 ? Math.round((satisfiedSlots / requiredSlots) * 100) : 0;
    if (issuesCount > 0 && pct === 100) {
      pct = 99;
    }

    badgeEl.textContent = `${pct}%`;
    if (pct === 100 && issuesCount === 0) {
      badgeEl.style.background = "rgba(16, 185, 129, 0.3)";
      badgeEl.style.color = "#34d399";
    } else if (pct > 0) {
      badgeEl.style.background = "rgba(245, 158, 11, 0.25)";
      badgeEl.style.color = "#fbbf24";
    } else {
      badgeEl.style.background = "rgba(255, 255, 255, 0.1)";
      badgeEl.style.color = "inherit";
    }
  });
}

// Save Progress (Local Draft)
async function saveDraft() {
  try {
    showToast("Guardando progreso...", "warning");
    const payload = {
      draft_id: state.export_filename,
      export_filename: state.export_filename,
      schools: state.schools,
      items: state.items,
      raw_matrix: state.raw_matrix
    };

    const res = await fetch("/api/save-draft", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || "Error al guardar");

    showToast("¡Progreso y archivo Excel guardados exitosamente!", "success");
  } catch (err) {
    showToast(err.message, "error");
  }
}

// Open Workbook in Microsoft Excel
async function openInExcel() {
  try {
    showToast("Sincronizando y abriendo en Microsoft Excel...", "warning");
    const payload = {
      export_filename: state.export_filename,
      schools: state.schools,
      items: state.items,
      raw_matrix: state.raw_matrix
    };

    const res = await fetch("/api/open-excel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || "Error al abrir Excel");

    // If Excel opened locally on user's desktop, notify with success
    if (data.launched) {
      showToast(`✓ Abierto en Microsoft Excel (${data.filename})`, "success");
    } else if (data.download_url) {
      // Fallback: download directly in browser
      window.location.href = data.download_url;
      showToast(`✓ Archivo Excel descargado (${data.filename})`, "info");
    } else {
      showToast(`✓ Archivo Excel listo (${data.filename})`, "success");
    }
  } catch (err) {
    showToast(err.message, "error");
  }
}

// Open Drafts Modal
async function openDraftsModal() {
  draftsModal.classList.add("active");
  draftsList.innerHTML = "<div style='color: var(--text-dim); text-align: center; padding: 1rem;'>Cargando borradores...</div>";
  try {
    const res = await fetch("/api/list-drafts");
    const list = await res.json();

    if (list.length === 0) {
      draftsList.innerHTML = "<div style='color: var(--text-dim); text-align: center; padding: 1rem;'>No hay borradores guardados aún.</div>";
      return;
    }

    draftsList.innerHTML = "";
    list.forEach(d => {
      const item = document.createElement("div");
      item.style.cssText = "background: var(--bg-card); border: 1px solid var(--border-color); border-radius: var(--radius-md); padding: 0.85rem; display: flex; justify-content: space-between; align-items: center; gap: 0.75rem;";
      
      const infoDiv = document.createElement("div");
      infoDiv.style.cssText = "flex: 1; min-width: 0; padding-right: 0.5rem;";
      infoDiv.innerHTML = `
        <div style="font-weight: 600; color: #fff; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${d.filename}</div>
        <div style="font-size: 0.75rem; color: var(--text-dim); margin-top: 0.2rem;">Actualizado: ${new Date(d.updated_at).toLocaleString()} | ${d.schools_count} escuelas | ${d.items_count} artículos</div>
      `;

      const actionsDiv = document.createElement("div");
      actionsDiv.style.cssText = "display: flex; gap: 0.5rem; align-items: center; flex-shrink: 0;";

      const btnLoad = document.createElement("button");
      btnLoad.className = "btn btn-secondary";
      btnLoad.style.cssText = "padding: 0.4rem 0.85rem;";
      btnLoad.textContent = "Cargar";
      btnLoad.addEventListener("click", () => loadDraft(d.draft_id));

      const btnDelete = document.createElement("button");
      btnDelete.className = "btn btn-danger";
      btnDelete.style.cssText = "padding: 0.4rem 0.65rem; background: rgba(239, 68, 68, 0.15); border-color: #f87171; color: #f87171; transition: all 0.2s ease; cursor: pointer;";
      btnDelete.title = "Eliminar borrador";
      btnDelete.textContent = "🗑️";

      let confirmTimeout = null;

      btnDelete.addEventListener("click", (e) => {
        e.stopPropagation();
        if (btnDelete.dataset.confirming === "true") {
          clearTimeout(confirmTimeout);
          btnDelete.disabled = true;
          btnDelete.textContent = "⏳";
          deleteDraft(d.draft_id);
        } else {
          btnDelete.dataset.confirming = "true";
          btnDelete.textContent = "¿Eliminar?";
          btnDelete.style.background = "#dc2626";
          btnDelete.style.color = "#ffffff";
          btnDelete.style.fontWeight = "700";

          confirmTimeout = setTimeout(() => {
            btnDelete.dataset.confirming = "false";
            btnDelete.textContent = "🗑️";
            btnDelete.style.background = "rgba(239, 68, 68, 0.15)";
            btnDelete.style.color = "#f87171";
            btnDelete.style.fontWeight = "normal";
          }, 3500);
        }
      });

      actionsDiv.appendChild(btnLoad);
      actionsDiv.appendChild(btnDelete);
      item.appendChild(infoDiv);
      item.appendChild(actionsDiv);
      draftsList.appendChild(item);
    });
  } catch (err) {
    draftsList.innerHTML = "<div style='color: var(--accent-red);'>Error al obtener borradores</div>";
  }
}

// Delete a specific draft
async function deleteDraft(draftId) {
  try {
    const safeId = encodeURIComponent(draftId);
    const res = await fetch(`/api/delete-draft/${safeId}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || "Error al eliminar");
    showToast("✓ Borrador eliminado", "success");
    openDraftsModal();
  } catch (err) {
    showToast(err.message, "error");
  }
}
window.deleteDraft = deleteDraft;

// Load a specific draft
window.loadDraft = async function(draftId) {
  try {
    showToast("Cargando borrador...", "warning");
    const res = await fetch(`/api/load-draft/${draftId}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || "Error al cargar");

    const routeId = data.export_filename;
    const routeState = {
      id: routeId,
      title: getCleanRouteTitle(data.export_filename),
      original_filename: data.export_filename,
      export_filename: data.export_filename,
      schools: data.schools,
      items: data.items,
      raw_matrix: data.raw_matrix,
      active_school_id: 0,
      active_station: "all",
      view_mode: "school",
      filter_attention: false
    };

    routes.set(routeId, routeState);
    uploadSection.style.display = "none";
    workspace.style.display = "grid";
    actionDock.style.display = "flex";

    draftsModal.classList.remove("active");
    switchRoute(routeId);
    showToast(`Borrador "${routeState.title}" cargado como ruta activa`, "success");
  } catch (err) {
    showToast(err.message, "error");
  }
};

// Export CSV locally
async function exportCsv() {
  try {
    showToast("Generando CSV local...", "warning");
    const payload = {
      export_filename: state.export_filename,
      schools: state.schools,
      items: state.items,
      raw_matrix: state.raw_matrix
    };

    const res = await fetch("/api/export-csv", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || "Error al exportar");

    navigator.clipboard.writeText(state.export_filename);
    showToast(`¡CSV generado en output/${state.export_filename}! Nombre copiado al portapapeles.`, "success");
  } catch (err) {
    showToast(err.message, "error");
  }
}

// Send to ERP export folder
async function sendToCntb() {
  try {
    const exportPayload = {
      export_filename: state.export_filename,
      schools: state.schools,
      items: state.items,
      raw_matrix: state.raw_matrix
    };

    await fetch("/api/export-csv", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(exportPayload)
    });

    const res = await fetch("/api/send-to-cntb", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ export_filename: state.export_filename })
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || "Error al enviar a carpeta ERP");

    cntbModal.classList.remove("active");
    navigator.clipboard.writeText(state.export_filename);
    showToast(`¡Éxito! Archivo copiado a ${data.destination_path}. Nombre copiado al portapapeles.`, "success");
  } catch (err) {
    showToast(err.message, "error");
  }
}

// Dynamically sync version metadata from centralized backend
async function syncAppVersion() {
  try {
    const res = await fetch("/api/version");
    if (!res.ok) return;
    const data = await res.json();
    if (data.version) {
      const badge = document.getElementById("app-version-badge");
      if (badge) {
        badge.textContent = `v${data.version}`;
        badge.title = `Versión del Sistema: ${data.version}`;
      }
      const helpVersion = document.getElementById("help-modal-version");
      if (helpVersion) {
        const erpLabel = data.erp_name || "ERP Demo";
        helpVersion.innerHTML = `${data.app_name} <strong style="color: var(--text-muted);">v${data.version}</strong> · ${erpLabel}`;
      }
      if (data.erp_name) {
        const uploadTitle = document.querySelector(".upload-title");
        if (uploadTitle) {
          uploadTitle.textContent = `Arrastra y suelta aquí las Plantillas de ${data.erp_name}`;
        }
      }
      if (data.app_title) {
        document.title = data.app_title;
      }
    }
  } catch (e) {
    // Silently maintain HTML fallback
  }
}

syncAppVersion();

