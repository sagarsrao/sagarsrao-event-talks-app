// App state variables
let releaseNotes = [];
let selectedUpdates = new Set();
let searchKeyword = "";
let categoryFilter = "all";

// DOM elements
const elRefreshBtn = document.getElementById("btn-refresh");
const elSearchInput = document.getElementById("search-input");
const elClearSearch = document.getElementById("clear-search");
const elTypeFilter = document.getElementById("type-filter");
const elSelectionBar = document.getElementById("selection-bar");
const elSelectedCount = document.getElementById("selected-count");
const elSelectAllVisible = document.getElementById("select-all-visible");
const elClearSelectionBtn = document.getElementById("btn-clear-selection");
const elTweetSelectedBtn = document.getElementById("btn-tweet-selected");
const elSkeletonContainer = document.getElementById("skeleton-container");
const elTimelineContainer = document.getElementById("timeline-container");
const elEmptyState = document.getElementById("empty-state");
const elResetFiltersBtn = document.getElementById("btn-reset-filters");
const elCacheIndicator = document.getElementById("cache-indicator");
const elLastUpdatedTime = document.getElementById("last-updated-time");

// Modal Elements
const elTweetModal = document.getElementById("tweet-modal");
const elCloseModalBtn = document.getElementById("btn-close-modal");
const elCancelTweetBtn = document.getElementById("btn-cancel-tweet");
const elPublishTweetBtn = document.getElementById("btn-publish-tweet");
const elTweetTextarea = document.getElementById("tweet-textarea");
const elCharCounter = document.getElementById("char-counter");
const elCharWarning = document.getElementById("char-warning");
const elXPreviewText = document.getElementById("x-preview-text");
const elShortenTweetBtn = document.getElementById("btn-shorten-tweet");
const elResetTweetBtn = document.getElementById("btn-reset-tweet");

// Modal State
let activeTweetData = {
    defaultText: "",
    currentText: "",
    sourceUrl: ""
};

// ----------------------------------------------------
// INITIALIZATION
// ----------------------------------------------------
document.addEventListener("DOMContentLoaded", () => {
    fetchReleaseNotes(false);
    setupEventListeners();
});

// Setup event handlers
function setupEventListeners() {
    // Refresh action
    elRefreshBtn.addEventListener("click", () => {
        fetchReleaseNotes(true);
    });

    // Search and filter triggers
    elSearchInput.addEventListener("input", (e) => {
        searchKeyword = e.target.value.toLowerCase();
        elClearSearch.style.display = searchKeyword ? "flex" : "none";
        renderTimeline();
    });

    elClearSearch.addEventListener("click", () => {
        elSearchInput.value = "";
        searchKeyword = "";
        elClearSearch.style.display = "none";
        renderTimeline();
    });

    elTypeFilter.addEventListener("change", (e) => {
        categoryFilter = e.target.value;
        renderTimeline();
    });

    elResetFiltersBtn.addEventListener("click", () => {
        elSearchInput.value = "";
        elClearSearch.style.display = "none";
        searchKeyword = "";
        elTypeFilter.value = "all";
        categoryFilter = "all";
        renderTimeline();
    });

    // Selection Bar Actions
    elClearSelectionBtn.addEventListener("click", clearSelection);
    
    elSelectAllVisible.addEventListener("change", (e) => {
        toggleSelectAllVisible(e.target.checked);
    });

    elTweetSelectedBtn.addEventListener("click", () => {
        openTweetModalForSelected();
    });

    // Modal close triggers
    elCloseModalBtn.addEventListener("click", closeTweetModal);
    elCancelTweetBtn.addEventListener("click", closeTweetModal);
    
    // Modal textarea live preview
    elTweetTextarea.addEventListener("input", (e) => {
        updateTweetText(e.target.value);
    });

    // Modal helper buttons
    elShortenTweetBtn.addEventListener("click", autoShortenTweet);
    elResetTweetBtn.addEventListener("click", () => {
        updateTweetText(activeTweetData.defaultText);
    });

    // Publish to Twitter/X
    elPublishTweetBtn.addEventListener("click", () => {
        const text = elTweetTextarea.value;
        const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
        window.open(twitterUrl, "_blank", "width=600,height=400");
        closeTweetModal();
        clearSelection();
    });

    // Close modal on background click
    elTweetModal.addEventListener("click", (e) => {
        if (e.target === elTweetModal) {
            closeTweetModal();
        }
    });
}

// ----------------------------------------------------
// API CLIENT
// ----------------------------------------------------
async function fetchReleaseNotes(forceRefresh = false) {
    // UI state loading
    elRefreshBtn.classList.add("loading");
    elRefreshBtn.disabled = true;
    elSkeletonContainer.style.display = "flex";
    elTimelineContainer.style.display = "none";
    elEmptyState.style.display = "none";
    
    try {
        const response = await fetch(`/api/release-notes?refresh=${forceRefresh}`);
        const result = await response.json();
        
        if (result.status === "success" || result.status === "warning") {
            releaseNotes = result.data.entries;
            
            // Set network vs cache indicator
            if (result.source === "network") {
                elCacheIndicator.textContent = "Live Feed";
                elCacheIndicator.className = "status-badge indicator-network";
            } else {
                elCacheIndicator.textContent = "Cached Feed";
                elCacheIndicator.className = "status-badge indicator-cache";
            }
            
            // Format cache date
            const date = new Date(result.cached_at * 1000);
            elLastUpdatedTime.textContent = `Last updated: ${date.toLocaleTimeString()}`;
            
            // Render
            clearSelection();
            renderTimeline();
        } else {
            alert(`Error: ${result.message}`);
            showEmptyState();
        }
    } catch (error) {
        console.error("Fetch error:", error);
        alert("Failed to load release notes. Please check that the backend is running.");
        showEmptyState();
    } finally {
        elRefreshBtn.classList.remove("loading");
        elRefreshBtn.disabled = false;
        elSkeletonContainer.style.display = "none";
    }
}

// ----------------------------------------------------
// FILTER & RENDER ENGINE
// ----------------------------------------------------
function getVisibleUpdates() {
    let filtered = [];
    
    releaseNotes.forEach(day => {
        const matchingUpdates = day.updates.filter(update => {
            // Category filter check
            let typeMatches = true;
            if (categoryFilter !== "all") {
                if (categoryFilter === "General") {
                    typeMatches = (update.type === "General" || update.type === "Update");
                } else {
                    typeMatches = (update.type === categoryFilter);
                }
            }
            
            // Text keyword search check
            let textMatches = true;
            if (searchKeyword) {
                const searchInType = update.type.toLowerCase().includes(searchKeyword);
                const searchInContent = update.content.toLowerCase().includes(searchKeyword);
                const searchInDate = day.date.toLowerCase().includes(searchKeyword);
                textMatches = (searchInType || searchInContent || searchInDate);
            }
            
            return typeMatches && textMatches;
        });
        
        if (matchingUpdates.length > 0) {
            filtered.push({
                ...day,
                updates: matchingUpdates
            });
        }
    });
    
    return filtered;
}

function renderTimeline() {
    const visibleData = getVisibleUpdates();
    elTimelineContainer.innerHTML = "";
    
    if (visibleData.length === 0) {
        showEmptyState();
        return;
    }
    
    elTimelineContainer.style.display = "flex";
    elEmptyState.style.display = "none";
    
    // Track total visible items to update the "Select All" checked state
    let totalVisibleItems = 0;
    let selectedVisibleCount = 0;
    
    visibleData.forEach(day => {
        // Timeline Day row
        const dayDiv = document.createElement("div");
        dayDiv.className = "timeline-day";
        
        // Left column: Sticky Date
        const dateMarker = document.createElement("div");
        dateMarker.className = "timeline-date-marker";
        
        const dateBadge = document.createElement("span");
        dateBadge.className = "date-badge";
        dateBadge.textContent = day.date;
        dateMarker.appendChild(dateBadge);
        dayDiv.appendChild(dateMarker);
        
        // Right column: Content (Multiple cards if multiple updates on that date)
        const contentDiv = document.createElement("div");
        contentDiv.className = "timeline-content";
        
        day.updates.forEach(update => {
            totalVisibleItems++;
            const isSelected = selectedUpdates.has(update.id);
            if (isSelected) selectedVisibleCount++;
            
            const card = document.createElement("div");
            card.className = `update-card selectable ${isSelected ? 'selected' : ''}`;
            card.setAttribute("data-id", update.id);
            
            // Get category badge class suffix
            const badgeClass = getBadgeClass(update.type);
            
            // Format card structure
            card.innerHTML = `
                <div class="card-header">
                    <div class="card-header-left">
                        <div class="card-selection-indicator">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
                                <polyline points="20 6 9 17 4 12"></polyline>
                            </svg>
                        </div>
                        <span class="category-badge ${badgeClass}">${update.type}</span>
                    </div>
                    <button class="btn-tweet-individual" data-tweet-id="${update.id}" title="Tweet this update">
                        <svg viewBox="0 0 24 24" fill="currentColor">
                            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                        </svg>
                        <span>Tweet</span>
                    </button>
                </div>
                <div class="card-body">
                    ${update.content}
                </div>
                <div class="card-footer">
                    <a href="${day.link}" target="_blank" rel="noopener noreferrer" class="card-link" title="Open source documentation">
                        <span>docs</span>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3"></path>
                        </svg>
                    </a>
                </div>
            `;
            
            // Card click handler (excluding links or tweet buttons)
            card.addEventListener("click", (e) => {
                if (e.target.closest('a') || e.target.closest('.btn-tweet-individual')) {
                    return;
                }
                toggleCardSelection(update.id);
            });
            
            // Individual Tweet button click handler
            const tweetBtn = card.querySelector(".btn-tweet-individual");
            tweetBtn.addEventListener("click", () => {
                openTweetModalForSingle(day.date, update);
            });
            
            contentDiv.appendChild(card);
        });
        
        dayDiv.appendChild(contentDiv);
        elTimelineContainer.appendChild(dayDiv);
    });
    
    // Sync Select All checkbox state
    if (totalVisibleItems > 0 && selectedVisibleCount === totalVisibleItems) {
        elSelectAllVisible.checked = true;
    } else {
        elSelectAllVisible.checked = false;
    }
}

function getBadgeClass(type) {
    const norm = type.toLowerCase();
    if (norm === "feature") return "badge-feature";
    if (norm === "announcement") return "badge-announcement";
    if (norm === "issue") return "badge-issue";
    if (norm === "deprecated") return "badge-deprecated";
    return "badge-general";
}

function showEmptyState() {
    elTimelineContainer.style.display = "none";
    elEmptyState.style.display = "flex";
}

// ----------------------------------------------------
// SELECTION MANAGEMENT
// ----------------------------------------------------
function toggleCardSelection(updateId) {
    if (selectedUpdates.has(updateId)) {
        selectedUpdates.delete(updateId);
    } else {
        selectedUpdates.add(updateId);
    }
    
    // Sync card UI class state directly
    const cards = elTimelineContainer.querySelectorAll(`.update-card[data-id="${updateId}"]`);
    cards.forEach(card => {
        if (selectedUpdates.has(updateId)) {
            card.classList.add("selected");
        } else {
            card.classList.remove("selected");
        }
    });
    
    updateSelectionBar();
}

function updateSelectionBar() {
    const count = selectedUpdates.size;
    elSelectedCount.textContent = count;
    
    if (count > 0) {
        elSelectionBar.classList.add("active");
        elSelectionBar.style.display = "flex";
    } else {
        elSelectionBar.classList.remove("active");
        setTimeout(() => {
            if (selectedUpdates.size === 0) {
                elSelectionBar.style.display = "none";
            }
        }, 300); // Wait for transition out
    }
    
    // Update Select All checkbox state
    const visibleData = getVisibleUpdates();
    let totalVisibleItems = 0;
    let selectedVisibleCount = 0;
    
    visibleData.forEach(day => {
        day.updates.forEach(update => {
            totalVisibleItems++;
            if (selectedUpdates.has(update.id)) {
                selectedVisibleCount++;
            }
        });
    });
    
    elSelectAllVisible.checked = totalVisibleItems > 0 && selectedVisibleCount === totalVisibleItems;
}

function toggleSelectAllVisible(checked) {
    const visibleData = getVisibleUpdates();
    
    visibleData.forEach(day => {
        day.updates.forEach(update => {
            if (checked) {
                selectedUpdates.add(update.id);
            } else {
                selectedUpdates.delete(update.id);
            }
            
            // Update UI class
            const cards = elTimelineContainer.querySelectorAll(`.update-card[data-id="${update.id}"]`);
            cards.forEach(card => {
                if (checked) {
                    card.classList.add("selected");
                } else {
                    card.classList.remove("selected");
                }
            });
        });
    });
    
    updateSelectionBar();
}

function clearSelection() {
    selectedUpdates.clear();
    const cards = elTimelineContainer.querySelectorAll(".update-card.selected");
    cards.forEach(card => card.classList.remove("selected"));
    updateSelectionBar();
}

// ----------------------------------------------------
// TWEET MODAL & PREVIEW SYNC
// ----------------------------------------------------
function openTweetModal() {
    elTweetModal.style.display = "flex";
    document.body.style.overflow = "hidden"; // Disable background scrolling
}

function closeTweetModal() {
    elTweetModal.style.display = "none";
    document.body.style.overflow = ""; // Enable background scrolling
}

// Single update tweet compose
function openTweetModalForSingle(date, update) {
    const headline = update.text_content.length > 150 
        ? `${update.text_content.substring(0, 147)}...` 
        : update.text_content;
        
    // Source URL anchor link if available
    const dayObj = releaseNotes.find(day => day.updates.some(u => u.id === update.id));
    const link = dayObj ? dayObj.link : "https://docs.cloud.google.com/bigquery/docs/release-notes";
    
    // Construct default template
    activeTweetData.defaultText = `BigQuery Update (${date}) - ${update.type}:\n${headline}\n\nRead details here: ${link}`;
    activeTweetData.sourceUrl = link;
    
    updateTweetText(activeTweetData.defaultText);
    openTweetModal();
}

// Bulk selected updates tweet compose
function openTweetModalForSelected() {
    if (selectedUpdates.size === 0) return;
    
    let textParts = [];
    textParts.push(`BigQuery Updates Tracker 🚀`);
    
    // Find all selected updates
    let selectedItems = [];
    releaseNotes.forEach(day => {
        day.updates.forEach(update => {
            if (selectedUpdates.has(update.id)) {
                selectedItems.push({
                    date: day.date,
                    type: update.type,
                    text: update.text_content
                });
            }
        });
    });
    
    // Aggregate them
    selectedItems.forEach(item => {
        const trimmedText = item.text.length > 70 
            ? `${item.text.substring(0, 67)}...` 
            : item.text;
        textParts.push(`• [${item.date}] ${item.type}: ${trimmedText}`);
    });
    
    const docLink = "https://docs.cloud.google.com/bigquery/docs/release-notes";
    textParts.push(`\nFull release notes here: ${docLink}`);
    
    activeTweetData.defaultText = textParts.join("\n");
    activeTweetData.sourceUrl = docLink;
    
    updateTweetText(activeTweetData.defaultText);
    openTweetModal();
}

function updateTweetText(text) {
    elTweetTextarea.value = text;
    activeTweetData.currentText = text;
    
    // Update live preview text (replacing newlines with html breaks)
    elXPreviewText.textContent = text;
    
    // Character limit calculation
    const len = text.length;
    elCharCounter.textContent = `${len} / 280`;
    
    // Update counter styling
    elCharCounter.className = "char-counter";
    if (len > 250 && len <= 280) {
        elCharCounter.classList.add("warning");
        elCharWarning.style.display = "none";
        elPublishTweetBtn.disabled = false;
    } else if (len > 280) {
        elCharCounter.classList.add("error");
        elCharWarning.style.display = "inline";
        elPublishTweetBtn.disabled = true;
    } else {
        elCharWarning.style.display = "none";
        elPublishTweetBtn.disabled = false;
    }
}

// Truncates text intelligently to fit under 280 chars
function autoShortenTweet() {
    let text = elTweetTextarea.value;
    if (text.length <= 280) return;
    
    // Keep link and hashtags at the end, truncate the center
    const linkSuffix = `\n\nRead details here: ${activeTweetData.sourceUrl}`;
    const bulkSuffix = `\nFull release notes here: ${activeTweetData.sourceUrl}`;
    
    const isSingle = text.includes("Read details here:");
    const suffix = isSingle ? linkSuffix : bulkSuffix;
    
    // Calculate space left for the summary part
    const allowedBodyLen = 280 - suffix.length;
    
    if (allowedBodyLen > 30) {
        const bodyText = text.substring(0, allowedBodyLen - 3);
        const shortenedText = `${bodyText}...${suffix}`;
        updateTweetText(shortenedText);
    } else {
        // Extreme fallback
        const shortenedText = `${text.substring(0, 277)}...`;
        updateTweetText(shortenedText);
    }
}
