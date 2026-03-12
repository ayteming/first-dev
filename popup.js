document.addEventListener('DOMContentLoaded', function() {
  // Get current tab URL
  chrome.tabs.query({active: true, currentWindow: true}, function(tabs) {
    const url = new URL(tabs[0].url);
    const domain = url.hostname;
    document.getElementById('currentSite').textContent = domain;
  });

  // Timer functionality
  let timer;
  let timeLeft = 0;
  const countdown = document.getElementById('countdown');
  const startBtn = document.getElementById('startBtn');
  const minutesInput = document.getElementById('minutes');

  // Load timer state from storage
  chrome.storage.local.get(['timeLeft', 'isRunning', 'endTime'], function(result) {
    if (result.timeLeft) {
      timeLeft = result.timeLeft;
      updateTimerDisplay(timeLeft);
      minutesInput.value = Math.ceil(timeLeft / 60);
    }

    if (result.isRunning && result.endTime) {
      const remaining = Math.ceil((result.endTime - Date.now()) / 1000);
      if (remaining > 0) {
        timeLeft = remaining;
        startTimer();
      } else {
        chrome.storage.local.remove(['timeLeft', 'isRunning', 'endTime']);
      }
    }
  });

  function updateTimerDisplay(seconds) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    countdown.textContent = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }

  function startTimer() {
    if (timer) {
      clearInterval(timer);
    }
    
    startBtn.textContent = 'Stop Timer';
    const endTime = Date.now() + timeLeft * 1000;
    
    chrome.storage.local.set({
      timeLeft: timeLeft,
      isRunning: true,
      endTime: endTime
    });

    timer = setInterval(function() {
      timeLeft--;
      updateTimerDisplay(timeLeft);
      chrome.storage.local.set({ timeLeft: timeLeft });

      if (timeLeft <= 0) {
        clearInterval(timer);
        timer = null;
        startBtn.textContent = 'Start Timer';
        chrome.storage.local.remove(['timeLeft', 'isRunning', 'endTime']);
        chrome.notifications.create({
          type: 'basic',
          iconUrl: 'icons8-blocked-access-48.png',
          title: 'StayFocusd',
          message: 'Timer has finished! Websites are now unblocked!'
        });
        
        // Clear all blocked sites when timer finishes
        chrome.storage.sync.set({ blockedSites: [] }, function() {
          renderBlockedSites([]);
          // Send message to background to unblock any active blocked pages
          chrome.runtime.sendMessage({action: "unblockAll"});
        });
      }
    }, 1000);
  }

  startBtn.addEventListener('click', function() {
    if (timer) {
      clearInterval(timer);
      timer = null;
      startBtn.textContent = 'Start Timer';
      chrome.storage.local.remove(['timeLeft', 'isRunning', 'endTime']);
      return;
    }

    const minutes = parseInt(minutesInput.value);
    if (isNaN(minutes) || minutes <= 0) return;

    timeLeft = minutes * 60;
    startTimer();
  });

  // Block site functionality
  const blockBtn = document.getElementById('blockBtn');
  const siteList = document.getElementById('siteList');
  const newSiteInput = document.getElementById('newSite');
  const addSiteBtn = document.getElementById('addSiteBtn');
  const toggleAdvanced = document.getElementById('toggleAdvanced');
  const advancedSection = document.getElementById('advancedSection');

  // Load blocked sites from storage
  function loadBlockedSites() {
    chrome.storage.sync.get(['blockedSites'], function(result) {
      const blockedSites = result.blockedSites || [];
      renderBlockedSites(blockedSites);
    });
  }

  function renderBlockedSites(sites) {
    siteList.innerHTML = '';
    sites.forEach(site => {
      const li = document.createElement('li');
      li.innerHTML = `${site} <span data-site="${site}">×</span>`;
      siteList.appendChild(li);
    });

    // Add event listeners to remove buttons
    document.querySelectorAll('#siteList li span').forEach(btn => {
      btn.addEventListener('click', function() {
        const siteToRemove = this.getAttribute('data-site');
        removeBlockedSite(siteToRemove);
      });
    });
  }

  function addBlockedSite(site) {
    chrome.storage.sync.get(['blockedSites'], function(result) {
      const blockedSites = result.blockedSites || [];
      if (!blockedSites.includes(site)) {
        blockedSites.push(site);
        chrome.storage.sync.set({ blockedSites }, function() {
          renderBlockedSites(blockedSites);
          newSiteInput.value = '';
        });
      }
    });
  }

  function removeBlockedSite(site) {
    chrome.storage.sync.get(['blockedSites'], function(result) {
      const blockedSites = result.blockedSites || [];
      const updatedSites = blockedSites.filter(s => s !== site);
      chrome.storage.sync.set({ blockedSites: updatedSites }, function() {
        renderBlockedSites(updatedSites);
      });
    });
  }

  blockBtn.addEventListener('click', function() {
    chrome.tabs.query({active: true, currentWindow: true}, function(tabs) {
      const url = new URL(tabs[0].url);
      const domain = url.hostname;
      addBlockedSite(domain);
    });
  });

  addSiteBtn.addEventListener('click', function() {
    const site = newSiteInput.value.trim();
    if (site) {
      addBlockedSite(site);
    }
  });

  toggleAdvanced.addEventListener('click', function() {
    if (advancedSection.style.display === 'none') {
      advancedSection.style.display = 'block';
      toggleAdvanced.textContent = 'Hide options';
      loadBlockedSites();
    } else {
      advancedSection.style.display = 'none';
      toggleAdvanced.textContent = 'Advanced options';
    }
  });
});