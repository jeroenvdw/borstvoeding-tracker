// --- CONSTANTS & STATE ---
const STORAGE_KEY = "koalavoeding_feeds";
const THEME_KEY = "koalavoeding_theme";
const ACTIVE_KEY = "koalavoeding_active";

let feeds = [];
let activeFeeding = null; // { side: 'Links' | 'Rechts', startTime: timestamp }
let activeTimerInterval = null;
let relativeTimeInterval = null;

// --- DOM ELEMENTS ---
const lastSideValue = document.getElementById("last-side-value");
const elapsedTimeValue = document.getElementById("elapsed-time-value");
const lastTimeDetail = document.getElementById("last-time-detail");
const visualLeft = document.getElementById("visual-left");
const visualRight = document.getElementById("visual-right");
const liveIndicator = document.getElementById("live-indicator");
const timerLabelText = document.getElementById("timer-label-text");

// Active Feeding Banner
const activeBanner = document.getElementById("active-banner");
const activeSideBadge = document.getElementById("active-side-badge");
const activeTimerVal = document.getElementById("active-timer-val");
const activeSwitchBtn = document.getElementById("active-switch-btn");
const activeStopBtn = document.getElementById("active-stop-btn");

// Control Buttons
const feedLeftBtn = document.getElementById("feed-left-btn");
const feedRightBtn = document.getElementById("feed-right-btn");
const quickLogBtn = document.getElementById("quick-log-btn");

// Stats Elements
const statTotalCount = document.getElementById("stat-total-count");
const statAvgDuration = document.getElementById("stat-avg-duration");
const statRatio = document.getElementById("stat-ratio");

// History
const historyContainer = document.getElementById("history-container");
const clearAllBtn = document.getElementById("clear-all-btn");

// Settings
const themeToggle = document.getElementById("theme-toggle");
const sunIcon = document.getElementById("sun-icon");
const moonIcon = document.getElementById("moon-icon");
const exportBtn = document.getElementById("export-btn");
const importFile = document.getElementById("import-file");
const installBtn = document.getElementById("install-btn");

// Modal
const manualModal = document.getElementById("manual-modal");
const closeBtn = document.getElementById("close-modal");
const cancelModal = document.getElementById("cancel-modal");
const manualForm = document.getElementById("manual-form");
const manualDateInput = document.getElementById("manual-date");
const manualTimeInput = document.getElementById("manual-time");
const modalTitle = document.getElementById("modal-title");
const manualIdInput = document.getElementById("manual-id");

// --- INITIALIZATION ---
document.addEventListener("DOMContentLoaded", () => {
  loadData();
  setupEventListeners();
  initTheme();
  registerServiceWorker();
  updateUI();
  
  // Start relative time ticker (updates display of "X minutes ago" every 10 seconds)
  relativeTimeInterval = setInterval(updateRelativeTimes, 10000);
});

// --- SERVICE WORKER ---
function registerServiceWorker() {
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker
        .register("./sw.js")
        .then((reg) => console.log("[Service Worker] Geregistreerd!", reg.scope))
        .catch((err) => console.error("[Service Worker] Registratie mislukt:", err));
    });
  }
}

// PWA Install Prompt Handler
let deferredPrompt;
window.addEventListener("beforeinstallprompt", (e) => {
  // Prevent Chrome 67 and earlier from automatically showing the prompt
  e.preventDefault();
  // Stash the event so it can be triggered later.
  deferredPrompt = e;
  // Update UI to show the install button
  installBtn.style.display = "flex";
});

installBtn.addEventListener("click", () => {
  if (!deferredPrompt) return;
  // Show the prompt
  deferredPrompt.prompt();
  // Wait for the user to respond to the prompt
  deferredPrompt.userChoice.then((choiceResult) => {
    if (choiceResult.outcome === "accepted") {
      console.log("Gebruiker heeft installatie geaccepteerd");
    } else {
      console.log("Gebruiker heeft installatie afgewezen");
    }
    deferredPrompt = null;
    installBtn.style.display = "none";
  });
});

// --- DATA MANAGEMENT (LOCALSTORAGE) ---
function loadData() {
  // Load feeds history
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored) {
    try {
      feeds = JSON.parse(stored);
      // Sort feeds descending by start time
      feeds.sort((a, b) => b.startTime - a.startTime);
    } catch (e) {
      console.error("Fout bij laden van geschiedenis:", e);
      feeds = [];
    }
  } else {
    feeds = [];
  }

  // Load active feeding state
  const storedActive = localStorage.getItem(ACTIVE_KEY);
  if (storedActive) {
    try {
      activeFeeding = JSON.parse(storedActive);
      startActiveTimer(false); // Resume active timer without resetting start time
    } catch (e) {
      console.error("Fout bij laden actieve voeding:", e);
      activeFeeding = null;
    }
  }
}

function saveFeeds() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(feeds));
}

function saveActiveFeeding() {
  if (activeFeeding) {
    localStorage.setItem(ACTIVE_KEY, JSON.stringify(activeFeeding));
  } else {
    localStorage.removeItem(ACTIVE_KEY);
  }
}

// --- UTILITIES & FORMATTING ---

// Format duration into nice human readable text: "15m 30s" or "45s"
function formatDuration(seconds) {
  if (!seconds || seconds <= 0) return "Snel ingevoerd";
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = seconds % 60;

  let result = [];
  if (hours > 0) result.push(`${hours}u`);
  if (minutes > 0) result.push(`${minutes}m`);
  if (remainingSeconds > 0 && hours === 0) result.push(`${remainingSeconds}s`);

  return result.join(" ");
}

// Get Dutch Month Name
function getDutchMonth(monthIndex) {
  const months = [
    "januari", "februari", "maart", "april", "mei", "juni",
    "juli", "augustus", "september", "oktober", "november", "december"
  ];
  return months[monthIndex];
}

// Format date into human-readable Dutch date
function formatDateDutch(timestamp) {
  const date = new Date(timestamp);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  const pad = (num) => String(num).padStart(2, "0");
  const timeStr = `${pad(date.getHours())}:${pad(date.getMinutes())}`;

  if (date.toDateString() === today.toDateString()) {
    return `Vandaag om ${timeStr}`;
  } else if (date.toDateString() === yesterday.toDateString()) {
    return `Gisteren om ${timeStr}`;
  } else {
    return `${date.getDate()} ${getDutchMonth(date.getMonth())} om ${timeStr}`;
  }
}

// Dutch relative time calculation ("hoelang geleden")
function formatRelativeTimeDutch(timestamp) {
  const now = Date.now();
  const diff = now - timestamp;

  if (diff < 0) return "in de toekomst";
  if (diff < 60000) return "zojuist"; // Less than 1 minute

  const diffMinutes = Math.floor(diff / 60000);
  if (diffMinutes < 60) {
    return diffMinutes === 1 ? "1 minuut geleden" : `${diffMinutes} minuten geleden`;
  }

  const diffHours = Math.floor(diffMinutes / 60);
  const remainingMinutes = diffMinutes % 60;

  if (diffHours < 24) {
    let hourText = diffHours === 1 ? "1 uur" : `${diffHours} uur`;
    if (remainingMinutes === 0) {
      return `${hourText} geleden`;
    }
    return `${hourText} en ${remainingMinutes} min. geleden`;
  }

  const diffDays = Math.floor(diffHours / 24);
  const remainingHours = diffHours % 24;

  let dayText = diffDays === 1 ? "1 dag" : `${diffDays} dagen`;
  if (remainingHours === 0) {
    return `${dayText} geleden`;
  }
  return `${dayText} en ${remainingHours} uur geleden`;
}

// Helper to format active stopwatch timer
function formatStopwatch(seconds) {
  const pad = (num) => String(num).padStart(2, "0");
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;

  if (hrs > 0) {
    return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

// --- CORE UI UPDATES ---
function updateUI() {
  updateDashboard();
  updateHistory();
  updateStats();
  updateControlButtons();
}

function updateControlButtons() {
  if (activeFeeding) {
    // Timer is running
    if (activeFeeding.side === "Links") {
      feedLeftBtn.classList.add("timing-active");
      feedLeftBtn.querySelector(".feed-btn-lbl").textContent = "Bezig...";
      feedLeftBtn.querySelector(".feed-btn-sub").textContent = "Tik om te stoppen";
      
      feedRightBtn.classList.remove("timing-active");
      feedRightBtn.querySelector(".feed-btn-lbl").textContent = "Rechts";
      feedRightBtn.querySelector(".feed-btn-sub").textContent = "Start rechts";
    } else {
      feedRightBtn.classList.add("timing-active");
      feedRightBtn.querySelector(".feed-btn-lbl").textContent = "Bezig...";
      feedRightBtn.querySelector(".feed-btn-sub").textContent = "Tik om te stoppen";
      
      feedLeftBtn.classList.remove("timing-active");
      feedLeftBtn.querySelector(".feed-btn-lbl").textContent = "Links";
      feedLeftBtn.querySelector(".feed-btn-sub").textContent = "Start links";
    }
  } else {
    // Reset buttons to initial state
    feedLeftBtn.classList.remove("timing-active");
    feedLeftBtn.querySelector(".feed-btn-lbl").textContent = "Links";
    feedLeftBtn.querySelector(".feed-btn-sub").textContent = "Start links";
    
    feedRightBtn.classList.remove("timing-active");
    feedRightBtn.querySelector(".feed-btn-lbl").textContent = "Rechts";
    feedRightBtn.querySelector(".feed-btn-sub").textContent = "Start rechts";
  }
}

function updateDashboard() {
  if (activeFeeding) {
    // If active, show active banner details in dashboard
    liveIndicator.style.display = "flex";
    timerLabelText.textContent = "Huidige duur";
    
    lastSideValue.textContent = activeFeeding.side;
    lastSideValue.className = `dashboard-side-value side-${activeFeeding.side.toLowerCase()}`;
    
    // Highlights in graphic
    if (activeFeeding.side === "Links") {
      visualLeft.classList.add("active");
      visualRight.classList.remove("active");
    } else {
      visualLeft.classList.remove("active");
      visualRight.classList.add("active");
    }

    lastTimeDetail.textContent = `Gestart om ${new Date(activeFeeding.startTime).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}`;
    activeBanner.style.display = "flex";
    activeSideBadge.textContent = activeFeeding.side.toUpperCase();
    activeSideBadge.className = `active-side-badge ${activeFeeding.side === "Links" ? "left-badge" : "right-badge"}`;
    
    // Trigger tick immediately
    const elapsedSeconds = Math.floor((Date.now() - activeFeeding.startTime) / 1000);
    activeTimerVal.textContent = formatStopwatch(elapsedSeconds);
    elapsedTimeValue.textContent = formatStopwatch(elapsedSeconds);
  } else {
    // Static display of last logged feeding
    liveIndicator.style.display = "none";
    timerLabelText.textContent = "Geleden";
    activeBanner.style.display = "none";
    
    if (feeds.length > 0) {
      const last = feeds[0];
      lastSideValue.textContent = last.side;
      lastSideValue.className = `dashboard-side-value side-${last.side.toLowerCase()}`;
      
      if (last.side === "Links") {
        visualLeft.classList.add("active");
        visualRight.classList.remove("active");
      } else {
        visualLeft.classList.remove("active");
        visualRight.classList.add("active");
      }
      
      elapsedTimeValue.textContent = formatRelativeTimeDutch(last.startTime);
      
      // Detail description
      const dateText = formatDateDutch(last.startTime);
      const durationText = last.duration ? ` (duur: ${formatDuration(last.duration)})` : " (snel ingevoerd)";
      lastTimeDetail.textContent = `${dateText}${durationText}`;
    } else {
      // Empty state dashboard
      lastSideValue.textContent = "-";
      lastSideValue.className = "dashboard-side-value";
      visualLeft.classList.remove("active");
      visualRight.classList.remove("active");
      elapsedTimeValue.textContent = "Geen data";
      lastTimeDetail.textContent = "Log een nieuwe voeding hieronder";
    }
  }
}

function updateRelativeTimes() {
  if (!activeFeeding && feeds.length > 0) {
    elapsedTimeValue.textContent = formatRelativeTimeDutch(feeds[0].startTime);
  }
}

function updateHistory() {
  historyContainer.innerHTML = "";
  
  if (feeds.length === 0) {
    historyContainer.innerHTML = `
      <div class="empty-state">
        <p>Nog geen voedingen geregistreerd.</p>
      </div>
    `;
    return;
  }
  
  feeds.forEach((feed) => {
    const item = document.createElement("div");
    item.className = "history-item";
    
    const durationLabel = feed.duration ? formatDuration(feed.duration) : "Snel ingevoerd";
    const sideLetter = feed.side.charAt(0);
    const sideClass = feed.side === "Links" ? "side-l" : "side-r";
    
    item.innerHTML = `
      <div class="history-item-left">
        <div class="history-badge ${sideClass}">${sideLetter}</div>
        <div class="history-details">
          <span class="history-time">${feed.side} - ${durationLabel}</span>
          <span class="history-meta">${formatDateDutch(feed.startTime)}</span>
        </div>
      </div>
      <div class="history-actions-row">
        <button class="delete-item-btn" data-id="${feed.id}" aria-label="Verwijder invoer">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="3 6 5 6 21 6"/>
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
            <line x1="10" y1="11" x2="10" y2="17"/>
            <line x1="14" y1="11" x2="14" y2="17"/>
          </svg>
        </button>
      </div>
    `;
    
    // Klikken op het geschiedenis-item opent de edit-modal
    item.addEventListener("click", () => {
      openEditModal(feed.id);
    });
    
    historyContainer.appendChild(item);
  });
  
  // Attach event listeners to delete buttons
  document.querySelectorAll(".delete-item-btn").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation(); // Voorkom dat de modal opent
      const id = e.currentTarget.getAttribute("data-id");
      deleteFeed(id);
    });
  });
}

function updateStats() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  // Filter today's feeds
  const todayFeeds = feeds.filter((feed) => feed.startTime >= today.getTime());
  
  // Total Count
  statTotalCount.textContent = todayFeeds.length;
  
  // Average Duration (exclude quickLogs / 0-duration feeds)
  const timedFeeds = todayFeeds.filter((feed) => feed.duration && feed.duration > 0);
  if (timedFeeds.length > 0) {
    const totalDurationSeconds = timedFeeds.reduce((sum, feed) => sum + feed.duration, 0);
    const avgSeconds = Math.round(totalDurationSeconds / timedFeeds.length);
    const avgMinutes = Math.round(avgSeconds / 60);
    statAvgDuration.textContent = `${avgMinutes}m`;
  } else {
    statAvgDuration.textContent = "0m";
  }
  
  // Ratio Left/Right
  const leftCount = todayFeeds.filter((feed) => feed.side === "Links").length;
  const rightCount = todayFeeds.filter((feed) => feed.side === "Rechts").length;
  statRatio.textContent = `L: ${leftCount} / R: ${rightCount}`;
}

// --- ACTIONS ---

function startActiveTimer(resetStartTime = true) {
  if (resetStartTime) {
    activeFeeding.startTime = Date.now();
  }
  
  saveActiveFeeding();
  
  // Clear any existing active timer interval
  if (activeTimerInterval) clearInterval(activeTimerInterval);
  
  activeTimerInterval = setInterval(() => {
    const elapsedSeconds = Math.floor((Date.now() - activeFeeding.startTime) / 1000);
    activeTimerVal.textContent = formatStopwatch(elapsedSeconds);
    
    // Also update elapsed display in dashboard to show current active feeding duration
    elapsedTimeValue.textContent = formatStopwatch(elapsedSeconds);
  }, 1000);
  
  updateUI();
}

function stopActiveTimerAndSave() {
  if (!activeFeeding) return;
  
  clearInterval(activeTimerInterval);
  activeTimerInterval = null;
  
  const endTime = Date.now();
  const durationSeconds = Math.floor((endTime - activeFeeding.startTime) / 1000);
  
  // Only save if it lasted at least 2 seconds (to prevent accidental taps)
  if (durationSeconds >= 2) {
    const newFeed = {
      id: generateId(),
      side: activeFeeding.side,
      startTime: activeFeeding.startTime,
      endTime: endTime,
      duration: durationSeconds,
      quickLog: false
    };
    
    feeds.unshift(newFeed);
    saveFeeds();
  }
  
  activeFeeding = null;
  saveActiveFeeding();
  updateUI();
}

function quickLog(side) {
  // If active timer is running on other side, save it first
  if (activeFeeding) {
    stopActiveTimerAndSave();
  }
  
  // Start active timer for this side
  activeFeeding = {
    side: side,
    startTime: Date.now()
  };
  startActiveTimer(true);
}

function handleSideBtnPress(side) {
  if (activeFeeding) {
    if (activeFeeding.side === side) {
      // Tapped the active side again -> Stop & Save
      stopActiveTimerAndSave();
    } else {
      // Tapped the other side -> Stop active and start new side
      stopActiveTimerAndSave();
      quickLog(side);
    }
  } else {
    // No active timer -> Start timing this side
    quickLog(side);
  }
}

function deleteFeed(id) {
  if (confirm("Weet je zeker dat je deze voeding wilt verwijderen?")) {
    feeds = feeds.filter((feed) => feed.id !== id);
    saveFeeds();
    updateUI();
  }
}

function clearAllData() {
  if (confirm("Weet je zeker dat je ALLE geschiedenis wilt wissen? Dit kan niet ongedaan worden gemaakt.")) {
    feeds = [];
    saveFeeds();
    
    if (activeFeeding) {
      clearInterval(activeTimerInterval);
      activeTimerInterval = null;
      activeFeeding = null;
      saveActiveFeeding();
    }
    
    updateUI();
  }
}

function generateId() {
  return "feed_" + Math.random().toString(36).substr(2, 9) + "_" + Date.now();
}

// --- EVENT LISTENERS setup ---
function setupEventListeners() {
  // Main feeding buttons
  feedLeftBtn.addEventListener("click", () => handleSideBtnPress("Links"));
  feedRightBtn.addEventListener("click", () => handleSideBtnPress("Rechts"));
  
  // Active banner controls
  activeStopBtn.addEventListener("click", stopActiveTimerAndSave);
  activeSwitchBtn.addEventListener("click", () => {
    if (!activeFeeding) return;
    const nextSide = activeFeeding.side === "Links" ? "Rechts" : "Links";
    stopActiveTimerAndSave();
    quickLog(nextSide);
  });
  
  // Clear all button
  clearAllBtn.addEventListener("click", clearAllData);
  
  // Quick manual log button
  quickLogBtn.addEventListener("click", openManualModal);
  closeBtn.addEventListener("click", closeManualModal);
  cancelModal.addEventListener("click", closeManualModal);
  
  // Manual modal submit
  manualForm.addEventListener("submit", handleManualSubmit);
  
  // Close modal when clicking background
  window.addEventListener("click", (e) => {
    if (e.target === manualModal) {
      closeManualModal();
    }
  });
  
  // Data Export/Import
  exportBtn.addEventListener("click", exportData);
  importFile.addEventListener("change", importData);
}

// --- MANUAL ENTRY MODAL ---
function openManualModal() {
  // Reset modal title and editing ID
  modalTitle.textContent = "Handmatige invoer";
  manualIdInput.value = "";
  
  // Default values for form
  const now = new Date();
  
  // Format local date YYYY-MM-DD
  const pad = (num) => String(num).padStart(2, "0");
  const localDate = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const localTime = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  
  manualDateInput.value = localDate;
  manualTimeInput.value = localTime;
  
  // Reset duration
  document.getElementById("manual-duration").value = "";
  
  manualModal.classList.add("show");
}

function openEditModal(id) {
  const feed = feeds.find((f) => f.id === id);
  if (!feed) return;
  
  // Set modal title and editing ID
  modalTitle.textContent = "Voeding bewerken";
  manualIdInput.value = feed.id;
  
  // Populate side
  document.querySelector(`input[name="manual-side"][value="${feed.side}"]`).checked = true;
  
  // Populate date and time
  const date = new Date(feed.startTime);
  const pad = (num) => String(num).padStart(2, "0");
  const localDate = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  const localTime = `${pad(date.getHours())}:${pad(date.getMinutes())}`;
  
  manualDateInput.value = localDate;
  manualTimeInput.value = localTime;
  
  // Populate duration (convert seconds to minutes)
  document.getElementById("manual-duration").value = feed.duration ? Math.round(feed.duration / 60) : "";
  
  manualModal.classList.add("show");
}

function closeManualModal() {
  manualModal.classList.remove("show");
}

function handleManualSubmit(e) {
  e.preventDefault();
  
  const side = document.querySelector('input[name="manual-side"]:checked').value;
  const dateVal = manualDateInput.value;
  const timeVal = manualTimeInput.value;
  const durationVal = document.getElementById("manual-duration").value;
  
  if (!dateVal || !timeVal) {
    alert("Vul a.b.v. datum en tijd in.");
    return;
  }
  
  // Construct timestamp
  const startTime = new Date(`${dateVal}T${timeVal}`).getTime();
  
  if (isNaN(startTime)) {
    alert("Ongeldige datum of tijd.");
    return;
  }
  
  const durationMinutes = durationVal ? parseInt(durationVal, 10) : 0;
  const durationSeconds = durationMinutes * 60;
  const endTime = startTime + (durationSeconds * 1000);
  
  const editId = manualIdInput.value;
  
  if (editId) {
    // Editing mode
    const index = feeds.findIndex((f) => f.id === editId);
    if (index !== -1) {
      feeds[index].side = side;
      feeds[index].startTime = startTime;
      feeds[index].endTime = endTime;
      feeds[index].duration = durationSeconds;
      feeds[index].quickLog = durationMinutes === 0;
    }
  } else {
    // Creating mode
    const newFeed = {
      id: generateId(),
      side: side,
      startTime: startTime,
      endTime: endTime,
      duration: durationSeconds,
      quickLog: durationMinutes === 0
    };
    feeds.unshift(newFeed);
  }
  
  // Sort list since user can enter/edit historical items out of order
  feeds.sort((a, b) => b.startTime - a.startTime);
  
  saveFeeds();
  closeManualModal();
  updateUI();
}

// --- DATA EXPORT/IMPORT ---
function exportData() {
  if (feeds.length === 0) {
    alert("Er is geen data om te exporteren.");
    return;
  }
  
  const dataStr = JSON.stringify(feeds, null, 2);
  const blob = new Blob([dataStr], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  
  const a = document.createElement("a");
  const today = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `koalavoeding-data-${today}.json`;
  document.body.appendChild(a);
  a.click();
  
  // Cleanup
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function importData(e) {
  const file = e.target.files[0];
  if (!file) return;
  
  const reader = new FileReader();
  reader.onload = function(evt) {
    try {
      const imported = JSON.parse(evt.target.result);
      
      if (!Array.isArray(imported)) {
        throw new Error("Gegevens moeten een lijst van voedingen zijn.");
      }
      
      // Simple validation of properties
      const isValid = imported.every(item => item.id && item.side && item.startTime);
      if (!isValid) {
        throw new Error("Ongeldige data structuur in bestand.");
      }
      
      if (confirm(`Weet je zeker dat je ${imported.length} voedingen wilt importeren? Dit overschrijft je huidige lokale data.`)) {
        feeds = imported;
        // Sort descending
        feeds.sort((a, b) => b.startTime - a.startTime);
        saveFeeds();
        updateUI();
        alert("Gegevens succesvol geïmporteerd!");
      }
    } catch (err) {
      alert("Fout bij importeren: " + err.message);
    }
    // Clear input value so same file can be re-uploaded
    importFile.value = "";
  };
  reader.readAsText(file);
}

// --- NIGHT MODE / THEME MANAGEMENT ---
function initTheme() {
  const savedTheme = localStorage.getItem(THEME_KEY);
  const userPrefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  
  if (savedTheme === "dark" || (!savedTheme && userPrefersDark)) {
    setTheme("dark");
  } else {
    setTheme("light");
  }
  
  themeToggle.addEventListener("click", () => {
    const currentTheme = document.documentElement.getAttribute("data-theme");
    if (currentTheme === "dark") {
      setTheme("light");
    } else {
      setTheme("dark");
    }
  });
}

function setTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem(THEME_KEY, theme);
  
  if (theme === "dark") {
    sunIcon.style.display = "block";
    moonIcon.style.display = "none";
  } else {
    sunIcon.style.display = "none";
    moonIcon.style.display = "block";
  }
}
