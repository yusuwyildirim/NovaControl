/**
 * NovaControl - Content Script
 * 
 * Sayfadaki videoları yönetir, tüm engine modüllerini koordine eder.
 * Popup ve background script ile iletişim kurar.
 * Klavye kısayollarını dinler.
 * 
 * @module contentScript
 */

// NOT: Engine modülleri manifest.json'da sırayla yükleniyor
// videoDetector.js, speedController.js, audioController.js, filterController.js, storageManager.js
// Bu dosyadan önce yüklendikleri için window scope'unda mevcut

console.log('='.repeat(60));
console.log('[NovaControl ContentScript] ★ DOSYA YÜKLENDI ★');
console.log('[NovaControl ContentScript] URL:', window.location.href);
console.log('[NovaControl ContentScript] Başlatılıyor...');
console.log('='.repeat(60));

/**
 * Mevcut sayfa hostname
 */
let currentHostname = '';

/**
 * Floating panel element
 */
let floatingPanelFrame = null;

/**
 * Aktif video element
 */
let activeVideo = null;

/**
 * Hotkey mapping
 */
let hotkeyMap = {};

/**
 * Content script başlatma
 */
async function initialize() {
  try {
    console.log('[NovaControl ContentScript] Initialize() çağrıldı');
    
    // Engine modüllerinin yüklenmesini bekle
    console.log('[NovaControl ContentScript] Engine modülleri kontrol ediliyor...');
    console.log('  - VideoDetector:', typeof NovaControl_VideoDetector);
    console.log('  - SpeedController:', typeof NovaControl_SpeedController);
    console.log('  - AudioController:', typeof NovaControl_AudioController);
    console.log('  - FilterController:', typeof NovaControl_FilterController);
    console.log('  - StorageManager:', typeof NovaControl_StorageManager);
    
    if (typeof NovaControl_VideoDetector === 'undefined' ||
        typeof NovaControl_SpeedController === 'undefined' ||
        typeof NovaControl_AudioController === 'undefined' ||
        typeof NovaControl_FilterController === 'undefined' ||
        typeof NovaControl_StorageManager === 'undefined') {
      console.error('[NovaControl ContentScript] Engine modülleri yüklenmedi! 100ms sonra tekrar denenecek');
      // Kısa bir süre sonra tekrar dene
      setTimeout(initialize, 100);
      return;
    }
    
    console.log('[NovaControl ContentScript] ✓ Tüm engine modülleri yüklendi');
    
    // Hostname'i al
    currentHostname = window.location.hostname;
    console.log(`[NovaControl ContentScript] Site: ${currentHostname}`);
    
    // Video detection engine'i başlat
    console.log('[NovaControl ContentScript] VideoDetector başlatılıyor...');
    NovaControl_VideoDetector.initialize();
    console.log('[NovaControl ContentScript] ✓ VideoDetector başlatıldı');
    
    // Hotkey'leri yükle
    await loadHotkeys();
    
    // Klavye event listener'ı kur
    setupKeyboardShortcuts();
    
    // Mesaj dinleyicilerini kur
    setupMessageListeners();
    
    // Custom event dinleyicilerini kur
    setupCustomEventListeners();
    
    // Site profilini yükle
    await loadSiteProfile();
    
    console.log('[NovaControl ContentScript] Hazır ✓');
    
  } catch (error) {
    console.error('[NovaControl ContentScript] Başlatma hatası:', error);
  }
}

/**
async function loadHotkeys() {
  try {
    if (typeof NovaControl_StorageManager !== 'undefined') {
      hotkeyMap = await NovaControl_StorageManager.getHotkeys();
      console.log('[NovaControl ContentScript] Hotkey\'ler yüklendi:', hotkeyMap);
    } else {
      throw new Error('StorageManager yüklenmedi');
    }
  } catch (error) {
    console.error('[NovaControl ContentScript] Hotkey yükleme hatası:', error);
    // Varsayılan hotkey'ler
    hotkeyMap = {
      speedDecrease: 's',
      speedIncrease: 'd',
      bassBoost: 'b',
      volumeBoost: 'v',
      brightnessUp: 'l',
      brightnessDown: 'k',
      resetAll: 'shift+r'
    };
  }
}   };
  }
}

/**
 * Site profilini yükler ve uygular
 */
async function loadSiteProfile() {
  try {
    const profile = await NovaControl_StorageManager.getSiteProfile(currentHostname);
    
    if (profile) {
      console.log('[NovaControl ContentScript] Site profili bulundu, uygulanıyor...');
      await applyProfile(profile);
    } else {
      console.log('[NovaControl ContentScript] Site profili yok, varsayılan ayarlar kullanılıyor');
    }
  } catch (error) {
    console.error('[NovaControl ContentScript] Site profili yükleme hatası:', error);
  }
}

/**
 * Profil ayarlarını aktif videoya uygular
 */
async function applyProfile(profile) {
  const video = getActiveVideo();
  if (!video) {
    console.warn('[NovaControl ContentScript] Aktif video bulunamadı, profil uygulanamadı');
    return;
  }
  
  try {
    // Hız
    if (profile.speed !== undefined) {
      NovaControl_SpeedController.setPlaybackSpeed(video, profile.speed);
    }
    
    // Ses
    if (profile.volume !== undefined) {
      NovaControl_AudioController.setVolume(video, profile.volume);
    }
    
    // Bass/Treble
    if (profile.bass !== undefined) {
      NovaControl_AudioController.setBassBoost(video, profile.bass);
    }
    if (profile.treble !== undefined) {
      NovaControl_AudioController.setTrebleBoost(video, profile.treble);
    }
    
    // Filtreler
    if (profile.brightness !== undefined) {
      NovaControl_FilterController.setBrightness(video, profile.brightness);
    }
    if (profile.contrast !== undefined) {
      NovaControl_FilterController.setContrast(video, profile.contrast);
    }
    if (profile.saturation !== undefined) {
      NovaControl_FilterController.setSaturation(video, profile.saturation);
    }
    
    console.log('[NovaControl ContentScript] Profil uygulandı ✓');
    
  } catch (error) {
    console.error('[NovaControl ContentScript] Profil uygulama hatası:', error);
  }
}

/**
 * Aktif videoyu döndürür
 */
function getActiveVideo() {
  if (activeVideo && document.contains(activeVideo)) {
    return activeVideo;
  }
  
  // Video detector'dan al
  activeVideo = NovaControl_VideoDetector.getActiveVideo();
  return activeVideo;
}

/**
 * Klavye kısayollarını kurar
 */
function setupKeyboardShortcuts() {
  document.addEventListener('keydown', (e) => {
    // Input/textarea içindeyken kısayolları devre dışı bırak
    const tagName = e.target.tagName.toLowerCase();
    if (tagName === 'input' || tagName === 'textarea' || e.target.isContentEditable) {
      return;
    }
    
    const key = e.key.toLowerCase();
    const isShift = e.shiftKey;
    const isCtrl = e.ctrlKey;
    const isAlt = e.altKey;
    
    const video = getActiveVideo();
    if (!video) return;
    
    let handled = false;
    
    // Shift + R (Reset All)
    if (isShift && key === 'r') {
      handleResetAll(video);
      handled = true;
    }
    // S (Speed Decrease)
    else if (key === hotkeyMap.speedDecrease && !isShift && !isCtrl && !isAlt) {
      NovaControl_SpeedController.decreaseSpeed(video, 0.25);
      showNotification(`Hız: ${NovaControl_SpeedController.getCurrentSpeed(video).toFixed(1)}x`);
      handled = true;
    }
    // D (Speed Increase)
    else if (key === hotkeyMap.speedIncrease && !isShift && !isCtrl && !isAlt) {
      NovaControl_SpeedController.increaseSpeed(video, 0.25);
      showNotification(`Hız: ${NovaControl_SpeedController.getCurrentSpeed(video).toFixed(1)}x`);
      handled = true;
    }
    // V (Volume Boost)
    else if (key === hotkeyMap.volumeBoost && !isShift && !isCtrl && !isAlt) {
      NovaControl_AudioController.increaseVolume(video, 0.5);
      const volumePercent = Math.round(NovaControl_AudioController.getCurrentVolume(video) * 100);
      showNotification(`Ses: ${volumePercent}%`);
      handled = true;
    }
    // L (Brightness Up)
    else if (key === hotkeyMap.brightnessUp && !isShift && !isCtrl && !isAlt) {
      NovaControl_FilterController.increaseBrightness(video, 10);
      const filters = NovaControl_FilterController.getCurrentFilters(video);
      showNotification(`Parlaklık: ${filters.brightness}%`);
      handled = true;
    }
    // K (Brightness Down)
    else if (key === hotkeyMap.brightnessDown && !isShift && !isCtrl && !isAlt) {
      NovaControl_FilterController.decreaseBrightness(video, 10);
      const filters = NovaControl_FilterController.getCurrentFilters(video);
      showNotification(`Parlaklık: ${filters.brightness}%`);
      handled = true;
    }
    // B (Bass Boost) - Toggle
    else if (key === hotkeyMap.bassBoost && !isShift && !isCtrl && !isAlt) {
      // Toggle bass boost (0 <-> 12dB)
      const audioNodes = NovaControl_AudioController.createAudioPipeline(video);
      if (audioNodes) {
        const currentBass = audioNodes.bassBoost || 0;
        const newBass = currentBass > 0 ? 0 : 12;
        NovaControl_AudioController.setBassBoost(video, newBass);
        showNotification(`Bass Boost: ${newBass > 0 ? 'Açık' : 'Kapalı'}`);
      }
      handled = true;
    }
    
    if (handled) {
      e.preventDefault();
      e.stopPropagation();
    }
  });
  
  console.log('[NovaControl ContentScript] Klavye kısayolları kuruldu');
}

/**
 * Tüm ayarları sıfırlar
 */
function handleResetAll(video) {
  if (!video) return;
  
  try {
    NovaControl_SpeedController.resetSpeed(video);
    NovaControl_AudioController.resetVolume(video);
    NovaControl_AudioController.setBassBoost(video, 0);
    NovaControl_AudioController.setTrebleBoost(video, 0);
    NovaControl_FilterController.resetFilters(video);
    
    showNotification('Tüm ayarlar sıfırlandı! 🔄');
    console.log('[NovaControl ContentScript] Tüm ayarlar sıfırlandı');
    
  } catch (error) {
    console.error('[NovaControl ContentScript] Reset hatası:', error);
  }
}

/**
 * Mesaj dinleyicilerini kurar (popup ve background'dan gelen)
 */
function setupMessageListeners() {
  console.log('[NovaControl ContentScript] Message listener kuruluyor...');
  
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    console.log('[NovaControl ContentScript] ★ Mesaj alındı:', message.type);
    
    const video = getActiveVideo();
    
    switch (message.type) {
      case 'SET_SPEED':
        if (video) {
          NovaControl_SpeedController.setPlaybackSpeed(video, message.speed);
          sendResponse({ success: true });
        }
        break;
        
      case 'SET_VOLUME':
        if (video) {
          NovaControl_AudioController.setVolume(video, message.volume);
          sendResponse({ success: true });
        }
        break;
        
      case 'SET_BASS':
        if (video) {
          NovaControl_AudioController.setBassBoost(video, message.gain);
          sendResponse({ success: true });
        }
        break;
        
      case 'SET_TREBLE':
        if (video) {
          NovaControl_AudioController.setTrebleBoost(video, message.gain);
          sendResponse({ success: true });
        }
        break;
        
      case 'SET_BRIGHTNESS':
        if (video) {
          NovaControl_FilterController.setBrightness(video, message.value);
          sendResponse({ success: true });
        }
        break;
        
      case 'SET_CONTRAST':
        if (video) {
          NovaControl_FilterController.setContrast(video, message.value);
          sendResponse({ success: true });
        }
        break;
        
      case 'SET_SATURATION':
        if (video) {
          NovaControl_FilterController.setSaturation(video, message.value);
          sendResponse({ success: true });
        }
        break;
        
      case 'APPLY_FILTER_PRESET':
        if (video) {
          NovaControl_FilterController.applyPreset(video, message.preset);
          sendResponse({ success: true });
        }
        break;
        
      case 'RESET_FILTERS':
        if (video) {
          NovaControl_FilterController.resetFilters(video);
          sendResponse({ success: true });
        }
        break;
        
      case 'RESET_ALL':
        if (video) {
          handleResetAll(video);
          sendResponse({ success: true });
        }
        break;
        
      case 'APPLY_PROFILE':
        applyProfile(message.profile).then(() => {
          sendResponse({ success: true });
        });
        return true; // Async response
        
      case 'GET_CURRENT_STATE':
        if (video) {
          const state = getCurrentState(video);
          sendResponse({ success: true, state: state });
        }
        break;
        
      case 'TOGGLE_FLOATING_PANEL':
        toggleFloatingPanel();
        sendResponse({ success: true });
        break;
        
      case 'LOAD_SITE_PROFILE':
        applyProfile(message.profile).then(() => {
          sendResponse({ success: true });
        });
        return true;
        
      default:
        console.warn('[NovaControl ContentScript] Bilinmeyen mesaj tipi:', message.type);
    }
    
    return true; // Async response için gerekli
  });
  
  console.log('[NovaControl ContentScript] ✓ Message listener kuruldu');
}

/**
 * Mevcut durumu döndürür
 */
function getCurrentState(video) {
  return {
    speed: NovaControl_SpeedController.getCurrentSpeed(video),
    volume: NovaControl_AudioController.getCurrentVolume(video),
    filters: NovaControl_FilterController.getCurrentFilters(video),
    hasVideo: !!video
  };
}

/**
 * Custom event dinleyicilerini kurar
 */
function setupCustomEventListeners() {
  // Video algılandığında
  document.addEventListener('novacontrol:videoDetected', (e) => {
    const { video, controller } = e.detail;
    console.log('[NovaControl ContentScript] Yeni video algılandı');
    
    // Site profilini uygula
    loadSiteProfile();
  });
  
  // Hız değiştiğinde
  document.addEventListener('novacontrol:speedChanged', (e) => {
    const { video, speed } = e.detail;
    updateFloatingPanel({ speed });
  });
  
  // Ses değiştiğinde
  document.addEventListener('novacontrol:volumeChanged', (e) => {
    const { video, volume } = e.detail;
    updateFloatingPanel({ volume });
  });
  
  // Filtre değiştiğinde
  document.addEventListener('novacontrol:filterChanged', (e) => {
    const { video, filterName, value } = e.detail;
    const filters = NovaControl_FilterController.getCurrentFilters(video);
    updateFloatingPanel({ [filterName]: value });
  });
}

/**
 * Floating panel'i toggle eder
 */
function toggleFloatingPanel() {
  if (floatingPanelFrame) {
    // Zaten var, kaldır
    floatingPanelFrame.remove();
    floatingPanelFrame = null;
    console.log('[NovaControl ContentScript] Floating panel kapatıldı');
  } else {
    // Oluştur
    createFloatingPanel();
    console.log('[NovaControl ContentScript] Floating panel açıldı');
  }
}

/**
 * Floating panel iframe oluşturur
 */
function createFloatingPanel() {
  // iframe oluştur
  floatingPanelFrame = document.createElement('iframe');
  floatingPanelFrame.id = 'novacontrol-floating-panel-frame';
  floatingPanelFrame.src = chrome.runtime.getURL('ui/floatingPanel.html');
  
  // Stil
  floatingPanelFrame.style.cssText = `
    position: fixed !important;
    top: 20px !important;
    right: 20px !important;
    width: 280px !important;
    height: auto !important;
    border: none !important;
    z-index: 2147483647 !important;
    background: transparent !important;
  `;
  
  document.body.appendChild(floatingPanelFrame);
  
  // Floating panel'den gelen mesajları dinle
  window.addEventListener('message', (event) => {
    if (event.data.source === 'novacontrol-floating-panel') {
      const message = event.data;
      const video = getActiveVideo();
      
      if (!video) return;
      
      // Mesajı işle
      switch (message.type) {
        case 'SET_SPEED':
          NovaControl_SpeedController.setPlaybackSpeed(video, message.speed);
          break;
        case 'SET_VOLUME':
          NovaControl_AudioController.setVolume(video, message.volume);
          break;
        case 'SET_BRIGHTNESS':
          NovaControl_FilterController.setBrightness(video, message.value);
          break;
        case 'RESET_ALL':
          handleResetAll(video);
          break;
      }
    }
  });
}

/**
 * Floating panel'i günceller
 */
function updateFloatingPanel(state) {
  if (floatingPanelFrame && floatingPanelFrame.contentWindow) {
    floatingPanelFrame.contentWindow.postMessage({
      source: 'novacontrol-content-script',
      type: 'UPDATE_STATE',
      state: state
    }, '*');
  }
}

/**
 * Ekranda bildirim gösterir
 */
function showNotification(message) {
  // Mevcut notification varsa kaldır
  const existing = document.getElementById('novacontrol-notification');
  if (existing) {
    existing.remove();
  }
  
  // Yeni notification oluştur
  const notification = document.createElement('div');
  notification.id = 'novacontrol-notification';
  notification.textContent = message;
  
  // Stil
  notification.style.cssText = `
    position: fixed !important;
    top: 50% !important;
    left: 50% !important;
    transform: translate(-50%, -50%) !important;
    padding: 16px 24px !important;
    background: rgba(26, 32, 44, 0.95) !important;
    color: #f7fafc !important;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif !important;
    font-size: 18px !important;
    font-weight: 600 !important;
    border-radius: 12px !important;
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5) !important;
    z-index: 2147483647 !important;
    pointer-events: none !important;
    opacity: 0 !important;
    transition: opacity 0.2s ease !important;
  `;
  
  document.body.appendChild(notification);
  
  // Fade in
  setTimeout(() => {
    notification.style.opacity = '1';
  }, 10);
  
  // Fade out ve kaldır
  setTimeout(() => {
    notification.style.opacity = '0';
    setTimeout(() => {
      notification.remove();
    }, 200);
  }, 1500);
}

/**
 * Sayfa unload olduğunda cleanup
 */
window.addEventListener('beforeunload', () => {
  console.log('[NovaControl ContentScript] Sayfa unload, cleanup yapılıyor...');
  
  NovaControl_VideoDetector.cleanupAll();
  
  if (floatingPanelFrame) {
    floatingPanelFrame.remove();
  }
});

// Content script'i başlat
console.log('[NovaControl ContentScript] initialize() çağrılıyor...');
initialize();
