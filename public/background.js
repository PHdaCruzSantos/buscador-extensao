console.log("🧠 Background Worker started");

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "SEARCH_START") {
    handleSearchStart(message.sites, message.query);
  } else if (message.type === "SEARCH_RESULTS") {
    handleSearchResults(message);
  } else if (message.type === "SEARCH_COMPLETE") {
    handleSearchComplete(message);
  } else if (message.type === "SEARCH_ERROR") {
    handleSearchError(message);
  }
});

let currentResults = [];
let activeTabs = new Map();
let searchWindowId = null; // Store the ID of the dedicated search window 

const MAX_CONCURRENT_SEARCHES = 2;
let searchQueue = [];
let activeSearchCount = 0;

async function handleSearchStart(sites, query) {
  console.log("🔍 Starting search for:", query, "on", sites.length, "sites");

  currentResults = [];
  activeTabs.clear();
  searchQueue = [];
  activeSearchCount = 0;

  const initialStatuses = {};
  sites.forEach(s => {
    const domain = new URL(s.url).hostname;
    initialStatuses[domain] = 'searching';
  });

  await chrome.storage.local.set({
    searchResults: [],
    isSearching: true,
    searchStatuses: initialStatuses,
    errorLogs: {}
  });

  // Filter enabled sites and add to queue
  for (const site of sites) {
    if (site.enabled) {
      searchQueue.push({ site, query });
    }
  }

  // Create search window once
  if (!searchWindowId) {
    try {
      const win = await chrome.windows.create({
        url: 'about:blank',
        state: 'minimized',
        type: 'normal',
        focused: false
      });
      searchWindowId = win.id;
      console.log("🪟 Created search window:", searchWindowId);
    } catch (e) {
      console.warn("⚠️ Could not create search window:", e);
    }
  }

  // Start processing queue
  processQueue();
}

function processQueue() {
  if (activeSearchCount >= MAX_CONCURRENT_SEARCHES) return;

  if (searchQueue.length === 0 && activeSearchCount === 0) {
    console.log("✅ All searches in queue complete!");
    // Ensure final cleanup logic if needed
    return;
  }

  while (activeSearchCount < MAX_CONCURRENT_SEARCHES && searchQueue.length > 0) {
    const { site, query } = searchQueue.shift();
    startSingleSearch(site, query);
  }
}

function startSingleSearch(site, query) {
  activeSearchCount++;
  const domain = new URL(site.url).hostname;

  try {
    chrome.tabs.create({ url: site.url, active: false, windowId: searchWindowId }, (tab) => {
      if (chrome.runtime.lastError || !tab) {
        console.error(`❌ Error creating tab for ${site.url}:`, chrome.runtime.lastError);
        updateStatus(site.url, 'error');
        // Decrement and process next
        activeSearchCount--;
        processQueue();
        return;
      }

      activeTabs.set(domain, tab.id);

      const loadListener = (tabId, changeInfo, tabInfo) => {
        if (tabId === tab.id && changeInfo.status === 'complete') {
          chrome.tabs.onUpdated.removeListener(loadListener);

          console.log(`✅ Tab ${tabId} loaded for ${domain}`);

          // Timeout safety for this specific search
          setTimeout(() => {
            checkTimeout(site.url);
          }, 60000); // 60s hard timeout (failsafe)

          chrome.scripting.executeScript({
            target: { tabId: tab.id },
            files: ['src/scripts/telemetry.js', 'src/scripts/search_runner.js']
          }, () => {
            if (chrome.runtime.lastError) {
              console.error(`❌ Failed to inject search runner for ${domain}:`, chrome.runtime.lastError);
              updateStatus(site.url, 'error');
              return;
            }

            chrome.tabs.sendMessage(tab.id, {
              type: "PERFORM_SEARCH",
              query: query
            }, (response) => {
              if (chrome.runtime.lastError) {
                console.warn(`⚠️ Could not send message to ${domain}:`, chrome.runtime.lastError.message);
              }
            });

            setupResultListener(tab.id, site.url);
          });
        }
      };

      chrome.tabs.onUpdated.addListener(loadListener);
    });
  } catch (error) {
    console.error(`❌ Exception creating tab for ${site.url}:`, error);
    updateStatus(site.url, 'error');
    activeSearchCount--;
    processQueue();
  }
}

function setupResultListener(tabId, siteUrl) {
  const domain = new URL(siteUrl).hostname;
  let hasInjectedScraper = false;

  const resultListener = (tId, changeInfo, tInfo) => {
    if (tId === tabId) {
      if (changeInfo.status === 'complete' && !hasInjectedScraper) {
        hasInjectedScraper = true;
        chrome.tabs.onUpdated.removeListener(resultListener);

        console.log(`📄 Results page loaded for ${domain}, injecting scraper`);

        setTimeout(() => {
          chrome.scripting.executeScript({
            target: { tabId: tId },
            files: ['src/scripts/telemetry.js', 'src/scripts/scraper.js']
          }, () => {
            if (chrome.runtime.lastError) {
              console.error(`❌ Failed to inject scraper:`, chrome.runtime.lastError);
              updateStatus(siteUrl, 'error');
            } else {
              console.log(`✅ Scraper injected for ${domain}`);
            }
          });
        }, 15000);
      }
    }
  };

  chrome.tabs.onUpdated.addListener(resultListener);

  setTimeout(() => {
    chrome.tabs.onUpdated.removeListener(resultListener);
  }, 30000);
}

function checkTimeout(siteUrl) {
  const domain = new URL(siteUrl).hostname;
  chrome.storage.local.get(['searchStatuses', 'debugMode', 'errorLogs'], (data) => {
    const statuses = data.searchStatuses || {};
    const debugMode = data.debugMode || false;

    if (statuses[domain] === 'searching') {
      console.warn(`⏱️ Search timed out for ${domain}`);

      // Log error
      const errorMsg = "Timeout: A busca excedeu o tempo limite de espera.";
      const logs = data.errorLogs || {};
      logs[domain] = errorMsg;
      chrome.storage.local.set({ errorLogs: logs });

      updateStatus(siteUrl, 'error');

      // Only close tab if NOT in debug mode
      if (!debugMode) {
        const tabId = activeTabs.get(domain);
        if (tabId) {
          chrome.tabs.remove(tabId, () => {
            if (chrome.runtime.lastError) {
              console.warn(`Could not close tab ${tabId}`);
            }
          });
          activeTabs.delete(domain);
        }
      } else {
        console.log(`🐞 Debug Mode ON: Keeping tab open for ${domain}`);
      }
    }
  });
}

function updateStatus(url, status) {
  const domain = new URL(url).hostname;
  chrome.storage.local.get(['searchStatuses', 'isSearching'], (data) => {
    const statuses = data.searchStatuses || {};
    statuses[domain] = status;

    const allDone = Object.values(statuses).every(s => s !== 'searching');

    chrome.storage.local.set({
      searchStatuses: statuses,
      isSearching: !allDone
    });

    // If this search is finished (completed or error), process next in queue
    if (status !== 'searching') {
      // Only decrement if we actually had an active search for this domain
      // (Simple check, but robust enough for now)
      if (activeTabs.has(domain) || status === 'error') {
        activeSearchCount = Math.max(0, activeSearchCount - 1);
        processQueue();
      }
    }

    if (allDone) {
      console.log("✅ All searches complete!");
      closeAllSearchTabs();
    }
  });
}

function closeAllSearchTabs() {
  chrome.storage.local.get(['debugMode', 'searchStatuses'], (data) => {
    const debugMode = data.debugMode || false;
    const statuses = data.searchStatuses || {};

    activeTabs.forEach((tabId, domain) => {
      const status = statuses[domain];
      if (debugMode && status === 'error') {
        console.log(`🐞 Debug Mode ON: Keeping tab open for ${domain} (Error state)`);
        return;
      }

      chrome.tabs.remove(tabId, () => {
        if (chrome.runtime.lastError) {
          console.warn(`Could not close tab ${tabId} for ${domain}`);
        } else {
          console.log(`🗑️ Closed tab for ${domain}`);
        }
      });
    });

    if (!debugMode) {
      activeTabs.clear();
      // Close the dedicated window if it exists
      if (searchWindowId) {
        chrome.windows.remove(searchWindowId, () => {
          if (chrome.runtime.lastError) {
            console.warn("⚠️ Could not close search window:", chrome.runtime.lastError);
          } else {
            console.log("🪟 Closed search window");
          }
          searchWindowId = null;
        });
      }
    } else {
      activeTabs.clear();
    }
  });
}

function handleSearchResults(message) {
  const domain = new URL(message.url).hostname;
  console.log(`📦 Received ${message.results.length} results from ${domain}`);

  currentResults.push(...message.results);

  chrome.storage.local.get(['searchResults'], (data) => {
    const existing = data.searchResults || [];
    const updated = [...existing, ...message.results];
    chrome.storage.local.set({ searchResults: updated });
  });
}

function handleSearchComplete(message) {
  const domain = new URL(message.url).hostname;
  console.log(`✅ Search complete for ${domain}`);
  updateStatus(message.url, 'completed');
}

function handleSearchError(message) {
  const domain = new URL(message.url).hostname;
  console.error(`❌ Search error for ${domain}:`, message.error);

  // Save error log
  chrome.storage.local.get(['errorLogs'], (data) => {
    const logs = data.errorLogs || {};
    logs[domain] = message.error;
    chrome.storage.local.set({ errorLogs: logs });
  });

  updateStatus(message.url, 'error');
}

chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true })
  .catch((error) => console.error('Side panel error:', error));

chrome.runtime.onSuspend.addListener(() => {
  console.log("🔄 Extension suspending, cleaning up...");
  closeAllSearchTabs();
});