/**
 * NovaControl - Service Worker (Background Script)
 * 
 * Manifest V3 service worker.
 * Message passing, storage senkronizasyonu, tab yönetimi.
 * 
 * @module background
 */

console.log('[NovaControl Background] Service worker başlatıldı');

/**
 * Extension yüklendiğinde
 */
chrome.runtime.onInstalled.addListener((details) => {
  console.log('[NovaControl Background] Extension yüklendi:', details.reason);
  
  if (details.reason === 'install') {
    // İlk yükleme - default ayarlar
    initializeDefaultSettings();
    
    // Welcome tab aç (opsiyonel)
    // chrome.tabs.create({ url: 'welcome.html' });
  } else if (details.reason === 'update') {
    console.log('[NovaControl Background] Extension güncellendi');
  }
});

/**
 * Varsayılan ayarları initialize eder
 */
async function initializeDefaultSettings() {
  const defaultSettings = {
    globalDefaults: {
      speed: 1.0,
      volume: 1.0,
      bass: 0,
      treble: 0,
      brightness: 100,
      contrast: 100,
      saturation: 100
    },
    theme: 'dark',
    enableHotkeys: true,
    hotkeys: {
      speedDecrease: 's',
      speedIncrease: 'd',
      bassBoost: 'b',
      volumeBoost: 'v',
      brightnessUp: 'l',
      brightnessDown: 'k',
      resetAll: 'shift+r'
    }
  };
  
  await chrome.storage.sync.set(defaultSettings);
  console.log('[NovaControl Background] Varsayılan ayarlar oluşturuldu');
}

/**
 * Mesaj dinleyici - popup ve content script arası iletişim
 */
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('[NovaControl Background] Mesaj alındı:', message.type);
  
  switch (message.type) {
    case 'GET_SETTINGS':
      handleGetSettings(message, sender, sendResponse);
      return true; // Async response için
      
    case 'SAVE_SETTINGS':
      handleSaveSettings(message, sender, sendResponse);
      return true;
      
    case 'GET_SITE_PROFILE':
      handleGetSiteProfile(message, sender, sendResponse);
      return true;
      
    case 'SAVE_SITE_PROFILE':
      handleSaveSiteProfile(message, sender, sendResponse);
      return true;
      
    case 'OPEN_POPUP':
      chrome.action.openPopup();
      sendResponse({ success: true });
      break;
      
    case 'NOTIFY':
      handleNotification(message);
      sendResponse({ success: true });
      break;
      
    default:
      console.warn('[NovaControl Background] Bilinmeyen mesaj tipi:', message.type);
  }
});

/**
 * Ayarları alma handler
 */
async function handleGetSettings(message, sender, sendResponse) {
  try {
    const result = await chrome.storage.sync.get('globalDefaults');
    sendResponse({ success: true, settings: result.globalDefaults });
  } catch (error) {
    console.error('[NovaControl Background] Ayar alma hatası:', error);
    sendResponse({ success: false, error: error.message });
  }
}

/**
 * Ayarları kaydetme handler
 */
async function handleSaveSettings(message, sender, sendResponse) {
  try {
    await chrome.storage.sync.set({ globalDefaults: message.settings });
    
    // Tüm aktif tab'lara bildir
    broadcastToAllTabs({ type: 'SETTINGS_UPDATED', settings: message.settings });
    
    sendResponse({ success: true });
  } catch (error) {
    console.error('[NovaControl Background] Ayar kaydetme hatası:', error);
    sendResponse({ success: false, error: error.message });
  }
}

/**
 * Site profili alma handler
 */
async function handleGetSiteProfile(message, sender, sendResponse) {
  try {
    const hostname = message.hostname;
    const storageKey = `profile_${hostname}`;
    const result = await chrome.storage.sync.get(storageKey);
    
    sendResponse({ 
      success: true, 
      profile: result[storageKey] || null,
      hostname: hostname
    });
  } catch (error) {
    console.error('[NovaControl Background] Profil alma hatası:', error);
    sendResponse({ success: false, error: error.message });
  }
}

/**
 * Site profili kaydetme handler
 */
async function handleSaveSiteProfile(message, sender, sendResponse) {
  try {
    const hostname = message.hostname;
    const profile = message.profile;
    const storageKey = `profile_${hostname}`;
    
    await chrome.storage.sync.set({ [storageKey]: profile });
    
    console.log(`[NovaControl Background] Site profili kaydedildi: ${hostname}`);
    sendResponse({ success: true });
  } catch (error) {
    console.error('[NovaControl Background] Profil kaydetme hatası:', error);
    sendResponse({ success: false, error: error.message });
  }
}

/**
 * Bildirim handler
 */
function handleNotification(message) {
  // Chrome notification API (opsiyonel)
  if (message.notification && chrome.notifications) {
    chrome.notifications.create({
      type: 'basic',
      iconUrl: 'assets/icon/icon48.png',
      title: 'NovaControl',
      message: message.notification.message
    });
  }
}

/**
 * Tüm aktif tab'lara mesaj broadcast eder
 */
async function broadcastToAllTabs(message) {
  try {
    const tabs = await chrome.tabs.query({});
    
    tabs.forEach(tab => {
      if (tab.id) {
        chrome.tabs.sendMessage(tab.id, message).catch(err => {
          // Content script yüklenmemiş olabilir, sessizce ignore et
          console.debug(`[NovaControl Background] Tab ${tab.id} mesaj alamadı`);
        });
      }
    });
  } catch (error) {
    console.error('[NovaControl Background] Broadcast hatası:', error);
  }
}

/**
 * Tab güncelleme dinleyici
 */
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  // Sayfa yüklendiğinde content script'e site profilini gönder
  if (changeInfo.status === 'complete' && tab.url) {
    try {
      const url = new URL(tab.url);
      const hostname = url.hostname;
      
      // Site profilini al ve gönder
      chrome.storage.sync.get(`profile_${hostname}`).then(result => {
        const profile = result[`profile_${hostname}`];
        
        if (profile) {
          chrome.tabs.sendMessage(tabId, {
            type: 'LOAD_SITE_PROFILE',
            profile: profile,
            hostname: hostname
          }).catch(() => {
            console.debug(`[NovaControl Background] Tab ${tabId} henüz hazır değil`);
          });
        }
      });
    } catch (error) {
      // URL parse hatası (chrome://, file:// vb.)
      console.debug('[NovaControl Background] URL parse edilemedi:', tab.url);
    }
  }
});

/**
 * Keyboard command dinleyici (opsiyonel - manifest'te tanımlanırsa aktif olur)
 */
if (chrome.commands && chrome.commands.onCommand) {
  chrome.commands.onCommand.addListener((command) => {
    console.log('[NovaControl Background] Keyboard command:', command);
    
    // Aktif tab'a command'ı ilet
    chrome.tabs.query({ active: true, currentWindow: true }).then(tabs => {
      if (tabs[0]?.id) {
        chrome.tabs.sendMessage(tabs[0].id, {
          type: 'KEYBOARD_COMMAND',
          command: command
        });
      }
    });
  });
}

/**
 * Storage değişikliği dinleyici
 */
chrome.storage.onChanged.addListener((changes, areaName) => {
  console.log('[NovaControl Background] Storage değişikliği:', areaName, Object.keys(changes));
  
  // Değişiklikleri tüm tab'lara bildir
  for (let key in changes) {
    if (key.startsWith('profile_')) {
      const hostname = key.replace('profile_', '');
      broadcastToAllTabs({
        type: 'PROFILE_UPDATED',
        hostname: hostname,
        profile: changes[key].newValue
      });
    }
  }
});

/**
 * Extension icon'a tıklandığında
 */
chrome.action.onClicked.addListener((tab) => {
  console.log('[NovaControl Background] Extension icon tıklandı, popup açılıyor');
  // Popup otomatik açılır (manifest.json'da tanımlı)
});

/**
 * Service worker keep-alive (Manifest V3'te gerekebilir)
 * Service worker 5 dakika sonra suspend olabilir, bu onu aktif tutar
 */
let keepAliveInterval = null;

function startKeepAlive() {
  if (!keepAliveInterval) {
    keepAliveInterval = setInterval(() => {
      chrome.runtime.getPlatformInfo(() => {
        // Basit bir API çağrısı ile service worker'ı aktif tut
        console.debug('[NovaControl Background] Keep-alive ping');
      });
    }, 4 * 60 * 1000); // Her 4 dakikada bir
  }
}

function stopKeepAlive() {
  if (keepAliveInterval) {
    clearInterval(keepAliveInterval);
    keepAliveInterval = null;
  }
}

// Keep-alive başlat
startKeepAlive();

// Service worker suspend olduğunda
self.addEventListener('suspend', () => {
  console.log('[NovaControl Background] Service worker suspending');
  stopKeepAlive();
});

// Service worker tekrar aktif olduğunda
self.addEventListener('activate', () => {
  console.log('[NovaControl Background] Service worker activated');
  startKeepAlive();
});

console.log('[NovaControl Background] Hazır ✓');
