/**
 * NovaControl - Unified Content Script
 * 
 * Tüm video kontrollerini tek dosyada toplar.
 * Başarılı video-enhancement-suite projesinden esinlenildi.
 * 
 * @version 2.0 - Tek Dosya Yaklaşımı
 */

console.log('============================================================');
console.log('[NovaControl] ★ CONTENT SCRIPT BAŞLATILIYOR ★');
console.log('[NovaControl] URL:', window.location.href);
console.log('============================================================');

// ============================================================================
// VIDEO DETECTION MODULE
// ============================================================================

const VideoDetector = {
  detectedVideos: new Set(),
  observer: null,
  
  /**
   * Sayfadaki tüm videoları algılar
   */
  detectAllVideos() {
    const videos = document.querySelectorAll('video');
    console.log(`[NovaControl VideoDetector] ${videos.length} video elementi bulundu`);
    
    videos.forEach(video => {
      if (!this.detectedVideos.has(video)) {
        this.detectedVideos.add(video);
        console.log('[NovaControl VideoDetector] Yeni video algılandı:', video.src || video.currentSrc || 'unknown');
        
        // Video için event listener'lar ekle
        this.attachVideoListeners(video);
      }
    });
    
    return videos.length;
  },
  
  /**
   * Video event listener'larını ekler
   */
  attachVideoListeners(video) {
    video.addEventListener('loadedmetadata', () => {
      console.log('[NovaControl VideoDetector] Video metadata yüklendi:', video.duration + 's');
    });
    
    video.addEventListener('play', () => {
      console.log('[NovaControl VideoDetector] Video oynatılıyor');
    });
  },
  
  /**
   * MutationObserver ile dinamik videoları izler
   */
  startObserver() {
    if (this.observer) return;
    
    this.observer = new MutationObserver((mutations) => {
      mutations.forEach(mutation => {
        if (mutation.addedNodes.length) {
          const hasVideo = Array.from(mutation.addedNodes).some(
            node => node.nodeName === 'VIDEO' || (node.querySelectorAll && node.querySelectorAll('video').length > 0)
          );
          if (hasVideo) {
            console.log('[NovaControl VideoDetector] Yeni video DOM\'a eklendi');
            this.detectAllVideos();
          }
        }
      });
    });
    
    this.observer.observe(document.body, {
      childList: true,
      subtree: true
    });
    
    console.log('[NovaControl VideoDetector] MutationObserver başlatıldı ✓');
  },
  
  /**
   * Aktif (oynatılan) videoyu döndürür
   */
  getActiveVideo() {
    // Önce oynatılan video
    for (const video of this.detectedVideos) {
      if (!video.paused && !video.ended) {
        return video;
      }
    }
    
    // Yoksa en büyük video
    let largest = null;
    let maxArea = 0;
    for (const video of this.detectedVideos) {
      const area = video.offsetWidth * video.offsetHeight;
      if (area > maxArea) {
        maxArea = area;
        largest = video;
      }
    }
    
    return largest;
  },
  
  /**
   * Tüm algılanan videoları döndürür
   */
  getAllVideos() {
    return Array.from(this.detectedVideos);
  },
  
  /**
   * İlk video bulunana kadar retry yapar
   */
  retryDetection() {
    let attempts = 0;
    const maxAttempts = 10; // 5 saniye
    
    const interval = setInterval(() => {
      attempts++;
      const count = this.detectAllVideos();
      
      if (count > 0 || attempts >= maxAttempts) {
        clearInterval(interval);
        if (count > 0) {
          console.log(`[NovaControl VideoDetector] ✓ ${count} video ${attempts}. denemede bulundu`);
        } else {
          console.warn('[NovaControl VideoDetector] 5 saniye içinde video bulunamadı');
        }
      }
    }, 500);
  },
  
  /**
   * Modülü başlat
   */
  initialize() {
    console.log('[NovaControl VideoDetector] Başlatılıyor...');
    
    const count = this.detectAllVideos();
    if (count === 0) {
      console.warn('[NovaControl VideoDetector] İlk tespit boş - retry başlatılıyor');
      this.retryDetection();
    }
    
    this.startObserver();
    console.log('[NovaControl VideoDetector] ✓ Hazır');
  }
};

// ============================================================================
// SPEED CONTROLLER MODULE
// ============================================================================

const SpeedController = {
  videoSpeedMap: new WeakMap(),
  
  /**
   * Video hızını ayarlar (0.1x - 10x)
   */
  setPlaybackSpeed(video, speed) {
    if (!video) {
      console.warn('[NovaControl SpeedController] Video elementi yok');
      return;
    }
    
    // Hız sınırla
    speed = Math.max(0.1, Math.min(10.0, speed));
    
    video.playbackRate = speed;
    this.videoSpeedMap.set(video, speed);
    
    console.log(`[NovaControl SpeedController] Hız ayarlandı: ${speed}x`);
    
    // Site override'ı engelle
    this.monitorSpeed(video, speed);
  },
  
  /**
   * Site tarafından hız değişikliğini engeller
   */
  monitorSpeed(video, targetSpeed) {
    // Her 500ms kontrol et
    const checkInterval = setInterval(() => {
      if (!document.contains(video)) {
        clearInterval(checkInterval);
        return;
      }
      
      if (Math.abs(video.playbackRate - targetSpeed) > 0.01) {
        console.log(`[NovaControl SpeedController] Hız override edildi, geri alınıyor: ${targetSpeed}x`);
        video.playbackRate = targetSpeed;
      }
    }, 500);
    
    // 30 saniye sonra durdur
    setTimeout(() => clearInterval(checkInterval), 30000);
  },
  
  /**
   * Mevcut hızı döndürür
   */
  getCurrentSpeed(video) {
    return this.videoSpeedMap.get(video) || video.playbackRate || 1.0;
  }
};

// ============================================================================
// AUDIO CONTROLLER MODULE
// ============================================================================

const AudioController = {
  audioContexts: new WeakMap(),
  
  /**
   * WebAudio pipeline oluşturur
   */
  createAudioPipeline(video) {
    try {
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const source = audioCtx.createMediaElementSource(video);
      const gainNode = audioCtx.createGain();
      const compressor = audioCtx.createDynamicsCompressor();
      
      // Bass filter
      const bassFilter = audioCtx.createBiquadFilter();
      bassFilter.type = 'lowshelf';
      bassFilter.frequency.value = 200;
      bassFilter.gain.value = 0;
      
      // Treble filter
      const trebleFilter = audioCtx.createBiquadFilter();
      trebleFilter.type = 'highshelf';
      trebleFilter.frequency.value = 3000;
      trebleFilter.gain.value = 0;
      
      // Pipeline: source → gain → bass → treble → compressor → destination
      source.connect(gainNode);
      gainNode.connect(bassFilter);
      bassFilter.connect(trebleFilter);
      trebleFilter.connect(compressor);
      compressor.connect(audioCtx.destination);
      
      this.audioContexts.set(video, {
        context: audioCtx,
        source,
        gainNode,
        bassFilter,
        trebleFilter,
        compressor
      });
      
      console.log('[NovaControl AudioController] Audio pipeline oluşturuldu ✓');
      return true;
      
    } catch (error) {
      console.error('[NovaControl AudioController] Pipeline oluşturma hatası:', error);
      return false;
    }
  },
  
  /**
   * Volume ayarlar (1.0 = 100%, 10.0 = 1000%)
   */
  setVolume(video, volume) {
    if (!video) return;
    
    let pipeline = this.audioContexts.get(video);
    if (!pipeline) {
      if (!this.createAudioPipeline(video)) return;
      pipeline = this.audioContexts.get(video);
    }
    
    // Resume context if suspended
    if (pipeline.context.state === 'suspended') {
      pipeline.context.resume();
    }
    
    volume = Math.max(0, Math.min(10.0, volume));
    pipeline.gainNode.gain.value = volume;
    
    console.log(`[NovaControl AudioController] Volume ayarlandı: ${Math.round(volume * 100)}%`);
  },
  
  /**
   * Bass boost ayarlar (-20dB - +20dB)
   */
  setBassBoost(video, gain) {
    const pipeline = this.audioContexts.get(video);
    if (!pipeline) {
      this.createAudioPipeline(video);
      return this.setBassBoost(video, gain);
    }
    
    gain = Math.max(-20, Math.min(20, gain));
    pipeline.bassFilter.gain.value = gain;
    
    console.log(`[NovaControl AudioController] Bass: ${gain}dB`);
  },
  
  /**
   * Treble boost ayarlar (-20dB - +20dB)
   */
  setTrebleBoost(video, gain) {
    const pipeline = this.audioContexts.get(video);
    if (!pipeline) {
      this.createAudioPipeline(video);
      return this.setTrebleBoost(video, gain);
    }
    
    gain = Math.max(-20, Math.min(20, gain));
    pipeline.trebleFilter.gain.value = gain;
    
    console.log(`[NovaControl AudioController] Treble: ${gain}dB`);
  },
  
  /**
   * Mevcut volume'u döndürür
   */
  getCurrentVolume(video) {
    const pipeline = this.audioContexts.get(video);
    return pipeline ? pipeline.gainNode.gain.value : 1.0;
  }
};

// ============================================================================
// FILTER CONTROLLER MODULE
// ============================================================================

const FilterController = {
  videoFilters: new WeakMap(),
  
  /**
   * Brightness ayarlar (0% - 200%)
   */
  setBrightness(video, value) {
    if (!video) return;
    
    let filters = this.videoFilters.get(video) || {};
    filters.brightness = Math.max(0, Math.min(200, value));
    this.videoFilters.set(video, filters);
    
    this.applyFilters(video);
    console.log(`[NovaControl FilterController] Brightness: ${value}%`);
  },
  
  /**
   * Contrast ayarlar (0% - 200%)
   */
  setContrast(video, value) {
    if (!video) return;
    
    let filters = this.videoFilters.get(video) || {};
    filters.contrast = Math.max(0, Math.min(200, value));
    this.videoFilters.set(video, filters);
    
    this.applyFilters(video);
    console.log(`[NovaControl FilterController] Contrast: ${value}%`);
  },
  
  /**
   * Saturation ayarlar (0% - 200%)
   */
  setSaturation(video, value) {
    if (!video) return;
    
    let filters = this.videoFilters.get(video) || {};
    filters.saturation = Math.max(0, Math.min(200, value));
    this.videoFilters.set(video, filters);
    
    this.applyFilters(video);
    console.log(`[NovaControl FilterController] Saturation: ${value}%`);
  },
  
  /**
   * Filtreleri video elementine uygular
   */
  applyFilters(video) {
    const filters = this.videoFilters.get(video) || {};
    
    const filterString = `
      brightness(${filters.brightness || 100}%)
      contrast(${filters.contrast || 100}%)
      saturate(${filters.saturation || 100}%)
    `.trim();
    
    video.style.filter = filterString;
  },
  
  /**
   * Preset filtre uygular
   */
  applyPreset(video, preset) {
    const presets = {
      none: { brightness: 100, contrast: 100, saturation: 100 },
      vivid: { brightness: 110, contrast: 120, saturation: 130 },
      cool: { brightness: 95, contrast: 105, saturation: 90 },
      warm: { brightness: 105, contrast: 100, saturation: 110 },
      dark: { brightness: 70, contrast: 110, saturation: 100 },
      light: { brightness: 130, contrast: 90, saturation: 100 },
      grayscale: { brightness: 100, contrast: 100, saturation: 0 },
      sepia: { brightness: 110, contrast: 90, saturation: 70 },
      highContrast: { brightness: 100, contrast: 150, saturation: 100 }
    };
    
    const config = presets[preset] || presets.none;
    this.videoFilters.set(video, config);
    this.applyFilters(video);
    
    console.log(`[NovaControl FilterController] Preset uygulandı: ${preset}`);
  },
  
  /**
   * Filtreleri sıfırlar
   */
  resetFilters(video) {
    this.videoFilters.delete(video);
    if (video) {
      video.style.filter = '';
    }
    console.log('[NovaControl FilterController] Filtreler sıfırlandı');
  },
  
  /**
   * Mevcut filtreleri döndürür
   */
  getCurrentFilters(video) {
    return this.videoFilters.get(video) || { brightness: 100, contrast: 100, saturation: 100 };
  }
};

// ============================================================================
// STORAGE MANAGER
// ============================================================================

const StorageManager = {
  /**
   * Site profili kaydeder
   */
  async saveSiteProfile(hostname, profile) {
    const key = `profile_${hostname}`;
    await chrome.storage.local.set({ [key]: profile });
    console.log('[NovaControl Storage] Profil kaydedildi:', hostname);
  },
  
  /**
   * Site profilini yükler
   */
  async loadSiteProfile(hostname) {
    const key = `profile_${hostname}`;
    const result = await chrome.storage.local.get(key);
    return result[key] || null;
  },
  
  /**
   * Hotkey mapping
   */
  async getHotkeys() {
    const result = await chrome.storage.local.get('hotkeys');
    return result.hotkeys || {
      speedDecrease: 's',
      speedIncrease: 'd',
      bassBoost: 'b',
      volumeBoost: 'v',
      brightnessUp: 'l',
      brightnessDown: 'k',
      resetAll: 'shift+r'
    };
  }
};

// ============================================================================
// MAIN CONTROLLER
// ============================================================================

const NovaControl = {
  currentHostname: '',
  hotkeyMap: {},
  
  /**
   * Aktif videoyu döndürür
   */
  getActiveVideo() {
    return VideoDetector.getActiveVideo();
  },
  
  /**
   * Site profilini yükler ve uygular
   */
  async loadAndApplySiteProfile() {
    const profile = await StorageManager.loadSiteProfile(this.currentHostname);
    
    if (profile) {
      console.log('[NovaControl] Site profili yükleniyor:', this.currentHostname);
      
      const video = this.getActiveVideo();
      if (!video) {
        console.warn('[NovaControl] Video yok, profil uygulanamadı');
        return;
      }
      
      if (profile.speed) SpeedController.setPlaybackSpeed(video, profile.speed);
      if (profile.volume) AudioController.setVolume(video, profile.volume);
      if (profile.bass) AudioController.setBassBoost(video, profile.bass);
      if (profile.treble) AudioController.setTrebleBoost(video, profile.treble);
      if (profile.brightness) FilterController.setBrightness(video, profile.brightness);
      if (profile.contrast) FilterController.setContrast(video, profile.contrast);
      if (profile.saturation) FilterController.setSaturation(video, profile.saturation);
      
      console.log('[NovaControl] ✓ Profil uygulandı');
    }
  },
  
  /**
   * Klavye kısayollarını kurar
   */
  setupKeyboardShortcuts() {
    document.addEventListener('keydown', (e) => {
      const video = this.getActiveVideo();
      if (!video) return;
      
      const key = e.key.toLowerCase();
      const withShift = e.shiftKey;
      
      // S - Speed decrease
      if (key === this.hotkeyMap.speedDecrease) {
        const current = SpeedController.getCurrentSpeed(video);
        SpeedController.setPlaybackSpeed(video, Math.max(0.1, current - 0.1));
      }
      
      // D - Speed increase
      if (key === this.hotkeyMap.speedIncrease) {
        const current = SpeedController.getCurrentSpeed(video);
        SpeedController.setPlaybackSpeed(video, Math.min(10.0, current + 0.1));
      }
      
      // L - Brightness up
      if (key === this.hotkeyMap.brightnessUp) {
        const filters = FilterController.getCurrentFilters(video);
        FilterController.setBrightness(video, Math.min(200, filters.brightness + 10));
      }
      
      // K - Brightness down
      if (key === this.hotkeyMap.brightnessDown) {
        const filters = FilterController.getCurrentFilters(video);
        FilterController.setBrightness(video, Math.max(0, filters.brightness - 10));
      }
      
      // Shift+R - Reset all
      if (withShift && key === 'r') {
        SpeedController.setPlaybackSpeed(video, 1.0);
        AudioController.setVolume(video, 1.0);
        AudioController.setBassBoost(video, 0);
        AudioController.setTrebleBoost(video, 0);
        FilterController.resetFilters(video);
        console.log('[NovaControl] ✓ Tüm ayarlar sıfırlandı');
      }
    });
    
    console.log('[NovaControl] ✓ Klavye kısayolları kuruldu');
  },
  
  /**
   * Mesaj dinleyicilerini kurar
   */
  setupMessageListeners() {
    console.log('[NovaControl] Message listener kuruluyor...');
    
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      console.log('[NovaControl] ★ Mesaj alındı:', message.type);
      
      const video = this.getActiveVideo();
      
      switch (message.type) {
        case 'SET_SPEED':
          if (video) SpeedController.setPlaybackSpeed(video, message.speed);
          sendResponse({ success: true });
          break;
          
        case 'SET_VOLUME':
          if (video) AudioController.setVolume(video, message.volume);
          sendResponse({ success: true });
          break;
          
        case 'SET_BASS':
          if (video) AudioController.setBassBoost(video, message.gain);
          sendResponse({ success: true });
          break;
          
        case 'SET_TREBLE':
          if (video) AudioController.setTrebleBoost(video, message.gain);
          sendResponse({ success: true });
          break;
          
        case 'SET_BRIGHTNESS':
          if (video) FilterController.setBrightness(video, message.value);
          sendResponse({ success: true });
          break;
          
        case 'SET_CONTRAST':
          if (video) FilterController.setContrast(video, message.value);
          sendResponse({ success: true });
          break;
          
        case 'SET_SATURATION':
          if (video) FilterController.setSaturation(video, message.value);
          sendResponse({ success: true });
          break;
          
        case 'APPLY_FILTER_PRESET':
          if (video) FilterController.applyPreset(video, message.preset);
          sendResponse({ success: true });
          break;
          
        case 'RESET_FILTERS':
          if (video) FilterController.resetFilters(video);
          sendResponse({ success: true });
          break;
          
        case 'RESET_ALL':
          if (video) {
            SpeedController.setPlaybackSpeed(video, 1.0);
            AudioController.setVolume(video, 1.0);
            AudioController.setBassBoost(video, 0);
            AudioController.setTrebleBoost(video, 0);
            FilterController.resetFilters(video);
          }
          sendResponse({ success: true });
          break;
          
        case 'GET_CURRENT_STATE':
          if (video) {
            sendResponse({
              success: true,
              state: {
                speed: SpeedController.getCurrentSpeed(video),
                volume: AudioController.getCurrentVolume(video),
                filters: FilterController.getCurrentFilters(video),
                hasVideo: true
              }
            });
          } else {
            sendResponse({ success: false, hasVideo: false });
          }
          break;
          
        case 'APPLY_PROFILE':
          if (video && message.profile) {
            if (message.profile.speed) SpeedController.setPlaybackSpeed(video, message.profile.speed);
            if (message.profile.volume) AudioController.setVolume(video, message.profile.volume);
            if (message.profile.bass) AudioController.setBassBoost(video, message.profile.bass);
            if (message.profile.treble) AudioController.setTrebleBoost(video, message.profile.treble);
            if (message.profile.brightness) FilterController.setBrightness(video, message.profile.brightness);
            if (message.profile.contrast) FilterController.setContrast(video, message.profile.contrast);
            if (message.profile.saturation) FilterController.setSaturation(video, message.profile.saturation);
            sendResponse({ success: true });
          }
          break;
          
        default:
          console.warn('[NovaControl] Bilinmeyen mesaj tipi:', message.type);
      }
      
      return true; // Async response
    });
    
    console.log('[NovaControl] ✓ Message listener kuruldu');
  },
  
  /**
   * Ana başlatma fonksiyonu
   */
  async initialize() {
    console.log('[NovaControl] ═══════════════════════════════════════');
    console.log('[NovaControl] BAŞLATILIYOR...');
    console.log('[NovaControl] ═══════════════════════════════════════');
    
    try {
      // Hostname
      this.currentHostname = window.location.hostname;
      console.log('[NovaControl] Site:', this.currentHostname);
      
      // Hotkeys yükle
      this.hotkeyMap = await StorageManager.getHotkeys();
      console.log('[NovaControl] ✓ Hotkeys yüklendi');
      
      // Video detection başlat
      VideoDetector.initialize();
      
      // Klavye kısayolları
      this.setupKeyboardShortcuts();
      
      // Mesaj dinleyicileri
      this.setupMessageListeners();
      
      // Site profili yükle (2 saniye bekle ki video hazır olsun)
      setTimeout(() => {
        this.loadAndApplySiteProfile();
      }, 2000);
      
      console.log('[NovaControl] ═══════════════════════════════════════');
      console.log('[NovaControl] ✅ HAZIR - TÜM SİSTEMLER AKTİF');
      console.log('[NovaControl] ═══════════════════════════════════════');
      
    } catch (error) {
      console.error('[NovaControl] ❌ BAŞLATMA HATASI:', error);
    }
  }
};

// ============================================================================
// AUTO-START
// ============================================================================

// Sayfa yüklendiğinde başlat
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    NovaControl.initialize();
  });
} else {
  // Zaten yüklendiyse direkt başlat
  NovaControl.initialize();
}

console.log('[NovaControl] Script dosyası yüklendi - initialize() bekliyor...');
