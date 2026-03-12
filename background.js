// Timer management in background
let backgroundTimer;

function checkTimer() {
  chrome.storage.local.get(['endTime'], function(result) {
    if (result.endTime) {
      const remaining = Math.ceil((result.endTime - Date.now()) / 1000);
      
      if (remaining <= 0) {
        chrome.storage.local.remove(['timeLeft', 'isRunning', 'endTime']);
        chrome.notifications.create({
          type: 'basic',
          iconUrl: 'icons8-blocked-access-48.png',
          title: 'StayFocusd',
          message: 'Timer has finished! Websites are now unblocked!'
        });
        
        // Clear all blocked sites when timer finishes
        chrome.storage.sync.set({ blockedSites: [] }, function() {
          unblockAllSites();
        });
      } else {
        chrome.storage.local.set({ timeLeft: remaining });
      }
    }
  });
}

// Start background timer checker
backgroundTimer = setInterval(checkTimer, 1000);

// Handle unblocking all sites
function unblockAllSites() {
  // Reload any currently blocked tabs
  chrome.tabs.query({}, function(tabs) {
    tabs.forEach(tab => {
      if (tab.url && tab.url.startsWith(chrome.runtime.getURL('blocked.html'))) {
        chrome.tabs.goBack(tab.id);
      }
    });
  });
}

// Handle messages from popup
chrome.runtime.onMessage.addListener(function(request, sender, sendResponse) {
  if (request.action === "unblockAll") {
    unblockAllSites();
  }
});

// Block sites when navigation occurs
chrome.webNavigation.onBeforeNavigate.addListener(function(details) {
  chrome.storage.sync.get(['blockedSites'], function(result) {
    const blockedSites = result.blockedSites || [];
    const url = new URL(details.url);
    const domain = url.hostname;

    if (blockedSites.some(site => domain.includes(site))) {
      chrome.tabs.update(details.tabId, {
        url: chrome.runtime.getURL('blocked.html')
      });
    }
  });
});

// Check if the current tab is blocked when the extension is installed/updated
chrome.runtime.onInstalled.addListener(function() {
  chrome.tabs.query({active: true, currentWindow: true}, function(tabs) {
    if (tabs.length > 0) {
      checkAndBlockTab(tabs[0]);
    }
  });
});

chrome.tabs.onActivated.addListener(function(activeInfo) {
  chrome.tabs.get(activeInfo.tabId, function(tab) {
    checkAndBlockTab(tab);
  });
});

function checkAndBlockTab(tab) {
  if (!tab.url) return;
  
  chrome.storage.sync.get(['blockedSites'], function(result) {
    const blockedSites = result.blockedSites || [];
    const url = new URL(tab.url);
    const domain = url.hostname;

    if (blockedSites.some(site => domain.includes(site))) {
      chrome.tabs.update(tab.id, {
        url: chrome.runtime.getURL('blocked.html')
      });
    }
  });
}

// Clean up when extension is unloaded
chrome.runtime.onSuspend.addListener(function() {
  clearInterval(backgroundTimer);
});