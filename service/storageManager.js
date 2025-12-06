/**
 * NovaControl - Storage Manager
 * 
 * chrome.storage.sync yönetimi, site profilleri, global ayarlar.
 * 
 * @module storageManager
 */

console.log('[NovaControl StorageManager] Modül yüklendi');

/**
 * Storage limits (chrome.storage.sync)
 * - Max items: 512
 * - Max bytes per item: 8,192
 * - Max total bytes: 102,400
 */
const STORAGE_LIMITS = {
  MAX_ITEMS: 512,
  MAX_BYTES_PER_ITEM: 8192,
  MAX_TOTAL_BYTES: 102400
};

/**
 * Varsayılan profil ayarları
 */
const DEFAULT_PROFILE = {
  speed: 1.0,
  volume: 1.0,
  bass: 0,
  treble: 0,
  brightness: 100,
  contrast: 100,
  saturation: 100,
  filters: {},
  timestamp: Date.now()
};

/**
 * Global ayarları alır
 * @returns {Promise<Object>} Global ayarlar objesi
 */
async function getGlobalSettings() {
  try {
    const result = await chrome.storage.sync.get('globalDefaults');
    return result.globalDefaults || { ...DEFAULT_PROFILE };
  } catch (error) {
    console.error('[NovaControl Storage] Global ayarlar alma hatası:', error);
    return { ...DEFAULT_PROFILE };
  }
}

/**
 * Global ayarları kaydeder
 * @param {Object} settings - Ayarlar objesi
 * @returns {Promise<boolean>} Başarılı olup olmadığı
 */
async function saveGlobalSettings(settings) {
  try {
    await chrome.storage.sync.set({ globalDefaults: settings });
    console.log('[NovaControl Storage] Global ayarlar kaydedildi');
    return true;
  } catch (error) {
    console.error('[NovaControl Storage] Global ayarlar kaydetme hatası:', error);
    return false;
  }
}

/**
 * Site profili alır
 * @param {string} hostname - Site hostname (örn: youtube.com)
 * @returns {Promise<Object|null>} Site profili veya null
 */
async function getSiteProfile(hostname) {
  try {
    const storageKey = `profile_${hostname}`;
    const result = await chrome.storage.sync.get(storageKey);
    
    if (result[storageKey]) {
      console.log(`[NovaControl Storage] Site profili bulundu: ${hostname}`);
      return result[storageKey];
    }
    
    console.log(`[NovaControl Storage] Site profili yok: ${hostname}`);
    return null;
  } catch (error) {
    console.error('[NovaControl Storage] Site profili alma hatası:', error);
    return null;
  }
}

/**
 * Site profili kaydeder
 * @param {string} hostname - Site hostname
 * @param {Object} profile - Profil ayarları
 * @returns {Promise<boolean>} Başarılı olup olmadığı
 */
async function saveSiteProfile(hostname, profile) {
  try {
    const storageKey = `profile_${hostname}`;
    
    // Timestamp ekle
    profile.timestamp = Date.now();
    
    // Storage size kontrolü (opsiyonel)
    const profileSize = JSON.stringify(profile).length;
    if (profileSize > STORAGE_LIMITS.MAX_BYTES_PER_ITEM) {
      console.warn(`[NovaControl Storage] Profil çok büyük: ${profileSize} bytes`);
      return false;
    }
    
    await chrome.storage.sync.set({ [storageKey]: profile });
    console.log(`[NovaControl Storage] Site profili kaydedildi: ${hostname}`);
    return true;
  } catch (error) {
    console.error('[NovaControl Storage] Site profili kaydetme hatası:', error);
    return false;
  }
}

/**
 * Site profilini siler
 * @param {string} hostname - Site hostname
 * @returns {Promise<boolean>} Başarılı olup olmadığı
 */
async function deleteSiteProfile(hostname) {
  try {
    const storageKey = `profile_${hostname}`;
    await chrome.storage.sync.remove(storageKey);
    console.log(`[NovaControl Storage] Site profili silindi: ${hostname}`);
    return true;
  } catch (error) {
    console.error('[NovaControl Storage] Site profili silme hatası:', error);
    return false;
  }
}

/**
 * Tüm site profillerini listeler
 * @returns {Promise<Array>} Site profil listesi
 */
async function listAllProfiles() {
  try {
    const allData = await chrome.storage.sync.get(null);
    const profiles = [];
    
    for (let key in allData) {
      if (key.startsWith('profile_')) {
        const hostname = key.replace('profile_', '');
        profiles.push({
          hostname: hostname,
          profile: allData[key]
        });
      }
    }
    
    console.log(`[NovaControl Storage] ${profiles.length} site profili bulundu`);
    return profiles;
  } catch (error) {
    console.error('[NovaControl Storage] Profil listeleme hatası:', error);
    return [];
  }
}

/**
 * Tema ayarını alır
 * @returns {Promise<string>} 'light' veya 'dark'
 */
async function getTheme() {
  try {
    const result = await chrome.storage.local.get('theme');
    return result.theme || 'dark';
  } catch (error) {
    console.error('[NovaControl Storage] Tema alma hatası:', error);
    return 'dark';
  }
}

/**
 * Tema ayarını kaydeder
 * @param {string} theme - 'light' veya 'dark'
 * @returns {Promise<boolean>} Başarılı olup olmadığı
 */
async function saveTheme(theme) {
  try {
    await chrome.storage.local.set({ theme: theme });
    console.log(`[NovaControl Storage] Tema kaydedildi: ${theme}`);
    return true;
  } catch (error) {
    console.error('[NovaControl Storage] Tema kaydetme hatası:', error);
    return false;
  }
}

/**
 * Hotkey ayarlarını alır
 * @returns {Promise<Object>} Hotkey mapping objesi
 */
async function getHotkeys() {
  try {
    const result = await chrome.storage.sync.get('hotkeys');
    return result.hotkeys || {
      speedDecrease: 's',
      speedIncrease: 'd',
      bassBoost: 'b',
      volumeBoost: 'v',
      brightnessUp: 'l',
      brightnessDown: 'k',
      resetAll: 'shift+r'
    };
  } catch (error) {
    console.error('[NovaControl Storage] Hotkey alma hatası:', error);
    return {};
  }
}

/**
 * Hotkey ayarlarını kaydeder
 * @param {Object} hotkeys - Hotkey mapping objesi
 * @returns {Promise<boolean>} Başarılı olup olmadığı
 */
async function saveHotkeys(hotkeys) {
  try {
    await chrome.storage.sync.set({ hotkeys: hotkeys });
    console.log('[NovaControl Storage] Hotkey ayarları kaydedildi');
    return true;
  } catch (error) {
    console.error('[NovaControl Storage] Hotkey kaydetme hatası:', error);
    return false;
  }
}

/**
 * Storage kullanım bilgisini alır
 * @returns {Promise<Object>} { bytesInUse, maxBytes, percentage }
 */
async function getStorageUsage() {
  try {
    const bytesInUse = await chrome.storage.sync.getBytesInUse();
    const maxBytes = STORAGE_LIMITS.MAX_TOTAL_BYTES;
    const percentage = (bytesInUse / maxBytes * 100).toFixed(2);
    
    return {
      bytesInUse: bytesInUse,
      maxBytes: maxBytes,
      percentage: percentage
    };
  } catch (error) {
    console.error('[NovaControl Storage] Storage usage alma hatası:', error);
    return { bytesInUse: 0, maxBytes: STORAGE_LIMITS.MAX_TOTAL_BYTES, percentage: 0 };
  }
}

/**
 * Tüm storage'ı temizler (factory reset)
 * @returns {Promise<boolean>} Başarılı olup olmadığı
 */
async function clearAllStorage() {
  try {
    await chrome.storage.sync.clear();
    await chrome.storage.local.clear();
    console.log('[NovaControl Storage] Tüm storage temizlendi');
    return true;
  } catch (error) {
    console.error('[NovaControl Storage] Storage temizleme hatası:', error);
    return false;
  }
}

/**
 * Storage değişikliklerini dinler
 * @param {Function} callback - (changes, areaName) => {}
 */
function onStorageChanged(callback) {
  chrome.storage.onChanged.addListener(callback);
}

/**
 * Export/Import için tüm verileri JSON olarak döndürür
 * @returns {Promise<Object>} Tüm storage verisi
 */
async function exportAllData() {
  try {
    const syncData = await chrome.storage.sync.get(null);
    const localData = await chrome.storage.local.get(null);
    
    return {
      sync: syncData,
      local: localData,
      exportDate: new Date().toISOString(),
      version: chrome.runtime.getManifest().version
    };
  } catch (error) {
    console.error('[NovaControl Storage] Export hatası:', error);
    return null;
  }
}

/**
 * JSON verisini import eder
 * @param {Object} data - Export edilmiş veri
 * @returns {Promise<boolean>} Başarılı olup olmadığı
 */
async function importAllData(data) {
  try {
    if (!data || !data.sync || !data.local) {
      console.error('[NovaControl Storage] Geçersiz import verisi');
      return false;
    }
    
    // Mevcut verileri temizle
    await clearAllStorage();
    
    // Yeni verileri yükle
    await chrome.storage.sync.set(data.sync);
    await chrome.storage.local.set(data.local);
    
    console.log('[NovaControl Storage] Veri import edildi');
    return true;
  } catch (error) {
    console.error('[NovaControl Storage] Import hatası:', error);
    return false;
  }
}

// Export
export {
  getGlobalSettings,
  saveGlobalSettings,
  getSiteProfile,
  saveSiteProfile,
  deleteSiteProfile,
  listAllProfiles,
  getTheme,
  saveTheme,
  getHotkeys,
  saveHotkeys,
  getStorageUsage,
  clearAllStorage,
  onStorageChanged,
  exportAllData,
  importAllData,
  DEFAULT_PROFILE,
  STORAGE_LIMITS
};

// Global namespace export (Chrome Extension compat)
window.NovaControl_StorageManager = {
  getSiteProfile,
  saveSiteProfile,
  deleteSiteProfile,
  getGlobalSettings,
  saveGlobalSettings,
  listAllProfiles,
  getTheme,
  saveTheme,
  getHotkeys,
  saveHotkeys,
  getStorageUsage,
  clearAllStorage,
  onStorageChanged,
  exportAllData,
  importAllData,
  DEFAULT_PROFILE,
  STORAGE_LIMITS
};
