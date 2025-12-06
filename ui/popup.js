/**
 * NovaControl - Popup Script
 * 
 * Popup UI'ın tüm etkileşimlerini yönetir.
 * Content script ile iletişim kurar.
 * 
 * @module popup
 */

// DOM elementleri
const elements = {
  // Sliders
  speedSlider: document.getElementById('speedSlider'),
  volumeSlider: document.getElementById('volumeSlider'),
  brightnessSlider: document.getElementById('brightnessSlider'),
  contrastSlider: document.getElementById('contrastSlider'),
  saturationSlider: document.getElementById('saturationSlider'),
  
  // Value displays
  speedValue: document.getElementById('speedValue'),
  volumeValue: document.getElementById('volumeValue'),
  brightnessValue: document.getElementById('brightnessValue'),
  contrastValue: document.getElementById('contrastValue'),
  saturationValue: document.getElementById('saturationValue'),
  
  // Buttons
  themeToggle: document.getElementById('themeToggle'),
  resetAllBtn: document.getElementById('resetAllBtn'),
  resetFiltersBtn: document.getElementById('resetFiltersBtn')
};

// Aktif tab ID
let activeTabId = null;

// Mevcut site hostname
let currentHostname = '';

/**
 * Popup başlatma
 */
async function initialize() {
  console.log('[NovaControl Popup] Başlatılıyor...');
  
  // Aktif tab'ı al
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tabs.length === 0) {
    console.error('[NovaControl Popup] Aktif tab bulunamadı');
    return;
  }
  
  activeTabId = tabs[0].id;
  
  // Hostname'i çıkar
  try {
    const url = new URL(tabs[0].url);
    currentHostname = url.hostname;
    // currentSite elementi kaldırıldı
  } catch (error) {
    console.error('[NovaControl Popup] URL parse hatası:', error);
  }
  
  // Event listener'ları kur
  setupEventListeners();
  
  // Tema yükle
  loadTheme();
  
  // Content script'ten mevcut durumu al
  // 100ms bekle (DOM hazır olsun diye) sonra state iste
  setTimeout(() => {
    checkContentScriptReady();
  }, 100);
  
  console.log('[NovaControl Popup] Hazır ✓');
}

/**
 * Event listener'ları kurar
 */
function setupEventListeners() {
  // Speed slider
  elements.speedSlider.addEventListener('input', (e) => {
    const speed = parseFloat(e.target.value);
    elements.speedValue.textContent = `${speed.toFixed(1)}x`;
    sendMessageToContentScript({ type: 'SET_SPEED', speed });
  });
  
  // Speed preset buttons
  document.querySelectorAll('.preset-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const speed = parseFloat(btn.dataset.speed);
      elements.speedSlider.value = speed;
      elements.speedValue.textContent = `${speed.toFixed(1)}x`;
      sendMessageToContentScript({ type: 'SET_SPEED', speed });
    });
  });
  
  // Volume slider
  elements.volumeSlider.addEventListener('input', (e) => {
    const percentage = parseInt(e.target.value);
    const volume = percentage / 100; // 100-1000% -> 1.0-10.0 çarpanı
    elements.volumeValue.textContent = `${percentage}%`;
    sendMessageToContentScript({ type: 'SET_VOLUME', volume });
  });
  
  // Brightness slider
  elements.brightnessSlider.addEventListener('input', (e) => {
    const brightness = parseInt(e.target.value);
    elements.brightnessValue.textContent = `${brightness}%`;
    sendMessageToContentScript({ type: 'SET_BRIGHTNESS', value: brightness });
  });
  
  // Contrast slider
  elements.contrastSlider.addEventListener('input', (e) => {
    const contrast = parseInt(e.target.value);
    elements.contrastValue.textContent = `${contrast}%`;
    sendMessageToContentScript({ type: 'SET_CONTRAST', value: contrast });
  });
  
  // Saturation slider
  elements.saturationSlider.addEventListener('input', (e) => {
    const saturation = parseInt(e.target.value);
    elements.saturationValue.textContent = `${saturation}%`;
    sendMessageToContentScript({ type: 'SET_SATURATION', value: saturation });
  });
  
  // Filter preset buttons
  document.querySelectorAll('.filter-preset-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      // Active class toggle
      document.querySelectorAll('.filter-preset-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      
      const preset = btn.dataset.preset;
      sendMessageToContentScript({ type: 'APPLY_FILTER_PRESET', preset });
    });
  });
  
  // Reset filters button
  elements.resetFiltersBtn.addEventListener('click', () => {
    sendMessageToContentScript({ type: 'RESET_FILTERS' });
    
    // UI'ı sıfırla
    elements.brightnessSlider.value = 100;
    elements.contrastSlider.value = 100;
    elements.saturationSlider.value = 100;
    elements.brightnessValue.textContent = '100%';
    elements.contrastValue.textContent = '100%';
    elements.saturationValue.textContent = '100%';
  });
  
  // Reset all button
  elements.resetAllBtn.addEventListener('click', () => {
    if (confirm('Tüm ayarları sıfırlamak istediğinize emin misiniz?')) {
      sendMessageToContentScript({ type: 'RESET_ALL' });
      resetUI();
    }
  });
  
  // Theme toggle
  elements.themeToggle.addEventListener('click', () => {
    toggleTheme();
  });
  
  // Settings button (şu an sadece bilgilendirme)
  const settingsBtn = document.getElementById('settingsBtn');
  if (settingsBtn) {
    settingsBtn.addEventListener('click', () => {
      alert('⚙️ Ayarlar\n\nNovaControl v2.0\n\nKontroller:\n• Hız: 0.1x - 10x\n• Ses: 100% - 1000%\n• Filtreler: 0% - 200%\n\nTüm ayarlar anlık olarak uygulanır.\n\n───────────────────\nDeveloped by yusuwyildirim\n🔗 github.com/yusuwyildirim');
    });
  }
  
  // Auto-save kaldırıldı - ayarlar sadece session boyunca geçerli
}

/**
 * Content script'e mesaj gönderir
 */
function sendMessageToContentScript(message) {
  if (!activeTabId) {
    console.error('[NovaControl Popup] Aktif tab ID yok');
    return;
  }
  
  chrome.tabs.sendMessage(activeTabId, message, (response) => {
    if (chrome.runtime.lastError) {
      // Content script henüz yüklenmemiş olabilir
      const errorMsg = chrome.runtime.lastError.message;
      if (errorMsg.includes('Could not establish connection') || 
          errorMsg.includes('Receiving end does not exist')) {
        // Sessizce ignore et - kullanıcı slider'ı hareket ettirirken normal
        console.log('[NovaControl Popup] Content script henüz yüklenmedi (normal)');
      } else {
        console.error('[NovaControl Popup] Mesaj gönderme hatası:', errorMsg);
      }
    } else if (response) {
      // Response geldi
      if (response.success && response.state) {
        // GET_CURRENT_STATE response'u geldi - UI'ı güncelle
        console.log('[NovaControl Popup] State alındı:', response.state);
        updateUIFromState(response.state);
      } else if (response.ready) {
        // Content script hazır mesajı
        console.log('[NovaControl Popup] Content script hazır ✓');
      }
    }
  });
}

/**
 * Content script state'inden UI'ı güncelle
 */
function updateUIFromState(state) {
  if (state.speed !== undefined) {
    elements.speedSlider.value = state.speed;
    elements.speedValue.textContent = `${state.speed.toFixed(1)}x`;
  }
  
  if (state.volume !== undefined) {
    const percentage = Math.round(state.volume * 100);
    elements.volumeSlider.value = percentage;
    elements.volumeValue.textContent = `${percentage}%`;
  }
  
  if (state.brightness !== undefined) {
    elements.brightnessSlider.value = state.brightness;
    elements.brightnessValue.textContent = `${state.brightness}%`;
  }
  
  if (state.contrast !== undefined) {
    elements.contrastSlider.value = state.contrast;
    elements.contrastValue.textContent = `${state.contrast}%`;
  }
  
  if (state.saturation !== undefined) {
    elements.saturationSlider.value = state.saturation;
    elements.saturationValue.textContent = `${state.saturation}%`;
  }
}

/**
 * Content script'in hazır olup olmadığını kontrol et
 */
function checkContentScriptReady() {
  chrome.tabs.sendMessage(activeTabId, { type: 'PING' }, (response) => {
    if (chrome.runtime.lastError) {
      console.log('[NovaControl Popup] Content script henüz hazır değil, retry...');
      // 200ms sonra tekrar dene (max 5 kez)
      if (window.retryCount === undefined) window.retryCount = 0;
      if (window.retryCount < 5) {
        window.retryCount++;
        setTimeout(checkContentScriptReady, 200);
      }
    } else if (response && response.ready) {
      console.log('[NovaControl Popup] Content script hazır! State isteniyor...');
      requestCurrentState();
    }
  });
}

/**
 * Content script'ten mevcut durumu ister
 */
function requestCurrentState() {
  sendMessageToContentScript({ type: 'GET_CURRENT_STATE' });
}

/**
 * UI'ı varsayılan değerlere sıfırlar
 */
function resetUI() {
  // Speed
  elements.speedSlider.value = 1.0;
  elements.speedValue.textContent = '1.0x';
  
  // Volume
  elements.volumeSlider.value = 100;
  elements.volumeValue.textContent = '100%';
  
  // Filters
  elements.brightnessSlider.value = 100;
  elements.brightnessValue.textContent = '100%';
  elements.contrastSlider.value = 100;
  elements.contrastValue.textContent = '100%';
  elements.saturationSlider.value = 100;
  elements.saturationValue.textContent = '100%';
  
  // Preset buttons
  document.querySelectorAll('.filter-preset-btn').forEach(b => b.classList.remove('active'));
  document.querySelector('[data-preset="none"]')?.classList.add('active');
}

// Site profili otomatik kaydetme özelliği kaldırıldı
// Ayarlar sadece session boyunca geçerli

/**
 * Tema toggle (dark/light)
 */
function toggleTheme() {
  const body = document.body;
  const isDark = body.classList.toggle('dark-theme');
  
  elements.themeToggle.querySelector('.icon').textContent = isDark ? '☀️' : '🌙';
  
  // Temayı kaydet
  chrome.storage.local.set({ theme: isDark ? 'dark' : 'light' });
}

/**
 * Temayı yükler
 */
async function loadTheme() {
  const result = await chrome.storage.local.get('theme');
  const isDark = result.theme === 'dark';
  
  if (isDark) {
    document.body.classList.add('dark-theme');
    elements.themeToggle.querySelector('.icon').textContent = '☀️';
  }
}

/**
 * Bildirim gösterir
 */
function showNotification(message) {
  // Basit toast notification
  const toast = document.createElement('div');
  toast.className = 'toast-notification';
  toast.textContent = message;
  document.body.appendChild(toast);
  
  setTimeout(() => {
    toast.classList.add('show');
  }, 10);
  
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 300);
  }, 2000);
}

// Content script'ten mesajları dinle
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'CURRENT_STATE' && message.state) {
    console.log('[NovaControl Popup] Mevcut durum alındı:', message.state);
    
    // UI'ı content script state'ine göre güncelle
    const state = message.state;
    
    if (state.speed !== undefined) {
      elements.speedSlider.value = state.speed;
      elements.speedValue.textContent = `${state.speed.toFixed(1)}x`;
    }
    
    if (state.volume !== undefined) {
      const percentage = Math.round(state.volume * 100);
      elements.volumeSlider.value = percentage;
      elements.volumeValue.textContent = `${percentage}%`;
    }
    
    if (state.brightness !== undefined) {
      elements.brightnessSlider.value = state.brightness;
      elements.brightnessValue.textContent = `${state.brightness}%`;
    }
    
    if (state.contrast !== undefined) {
      elements.contrastSlider.value = state.contrast;
      elements.contrastValue.textContent = `${state.contrast}%`;
    }
    
    if (state.saturation !== undefined) {
      elements.saturationSlider.value = state.saturation;
      elements.saturationValue.textContent = `${state.saturation}%`;
    }
  }
});

// Popup açıldığında başlat
initialize();
